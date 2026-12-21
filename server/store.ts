import { defaults, log, slots, type Choice, type Rules, type Shipment } from '../domain/model.ts';
import { remind, verified } from '../domain/agent.ts';
import { seed } from '../domain/samples.ts';
export class Problem extends Error {
  code: number;
  constructor(code: number, reason: string) {
    super(reason);
    this.code = code;
  }
}
export type Row = { tenant: string; revision: number; payload: string };
const uuid = () => crypto.randomUUID();
const wait = (n: number) => new Promise<void>((r) => setTimeout(r, n));
export const decode = (r: Row) => JSON.parse(r.payload) as Shipment;

export async function readWithBackoff<T>(read: () => Promise<T>, delay = wait) {
  for (let i = 0; ; i++) {
    try {
      return await read();
    } catch (e) {
      if (i === 3 || (e instanceof Problem && e.code < 500)) throw e;
      await delay((100 << i) + Math.floor(Math.random() * 100));
    }
  }
}
export async function pages<T>(load: (cursor: number) => Promise<{ items: T[]; next: number | null }>) {
  const all: T[] = [];
  let cursor: number | null = 0;
  while (cursor !== null) {
    const page: { items: T[]; next: number | null } = await load(cursor);
    if (page.next !== null && page.next <= cursor) throw new Problem(502, 'Invalid page cursor');
    all.push(...page.items);
    cursor = page.next;
  }
  return all;
}
export class Store {
  db: D1Database;
  constructor(db: D1Database) {
    this.db = db;
  }
  q(sql: string, ...args: (number | string)[]) {
    return this.db.prepare(sql).bind(...args);
  }
  insert(tenant: string, s: Shipment) {
    return this.q(
      'INSERT OR IGNORE INTO cases (id,tenant,awb,revision,payload,updated) VALUES (?,?,?,0,?,?)',
      s.id,
      tenant,
      s.awb,
      JSON.stringify(s),
      s.changed,
    );
  }
  apply(s: Shipment, at: number) {
    return this.q(
      'INSERT OR IGNORE INTO carrier (case_id,operation,outcome,at) VALUES (?,?,?,?)',
      s.id,
      s.id + '.' + s.signed,
      JSON.stringify(s.draft),
      at,
    );
  }
  async init(tenant: string, withExamples: boolean) {
    const rules = defaults();
    const cases = withExamples ? seed(rules, Date.now()) : [];
    const commands = [
      this.q(
        'INSERT OR IGNORE INTO workspaces(id,policies,created) VALUES(?,?,?)',
        tenant,
        JSON.stringify(rules),
        Date.now(),
      ),
    ];
    for (const s of cases) {
      commands.push(this.insert(tenant, s));
      if (s.verified) commands.push(this.apply(s, s.resultAt!));
    }
    await this.db.batch(commands);
  }
  async policies(tenant: string) {
    const row = await this.q('SELECT policies FROM workspaces WHERE id=?', tenant).first<{
      policies: string;
    }>();
    return row ? (JSON.parse(row.policies) as Rules) : null;
  }
  async row(id: string, tenant?: string) {
    const row = await (
      tenant
        ? this.q('SELECT * FROM cases WHERE id=? AND tenant=?', id, tenant)
        : this.q('SELECT * FROM cases WHERE id=?', id)
    ).first<Row>();
    if (!row) throw new Problem(404, 'Unknown conversation');
    return row;
  }
  async save(tenant: string, s: Shipment, rev: number) {
    const write = await this.q(
      'UPDATE cases SET payload=?, revision=revision+1, updated=? WHERE id=? AND tenant=? AND revision=?',
      JSON.stringify(s),
      s.changed,
      s.id,
      tenant,
      rev,
    ).run();
    if (!write.meta.changes)
      throw new Problem(409, 'Conversation changed. Refresh and check the latest proposal.');
  }
  // The quota is enforced atomically across workers, per simulator workspace.
  async permit(tenant: string) {
    const now = Date.now();
    const results = await this.db.batch([
      this.q('DELETE FROM calls WHERE tenant=? AND at <= ?', tenant, now - 60000),
      this.q(
        'INSERT INTO calls (id,tenant,at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM calls WHERE tenant=? AND at>?) < 30',
        uuid(),
        tenant,
        now,
        tenant,
        now - 60000,
      ),
    ]);
    if (!results[1].meta.changes)
      throw new Problem(429, 'Simulator quota reached. Retry in one minute.');
  }
  // A checkpoint is durable before the simulated transport can mutate.
  // Revisiting an uncertain write reads the receipt, never resends the mutation.
  async reconcile(tenant: string, s: Shipment, rev: number, send = false, fault?: 'lost' | 'wrong') {
    if (s.status !== 'Verifying' || s.signed !== s.version || !s.draft) return s;
    if (send) {
      await this.permit(tenant);
      log(s, Date.now(), 'Write submitted', 'v' + s.signed + ' · simulator');
      s.withheld = fault === 'lost';
      await this.save(tenant, s, rev++);
      try {
        // Inject faults only into the isolated carrier fixture, never into the signed draft.
        const submitted =
          fault === 'wrong' && s.kind === 'replay'
            ? {
                ...s,
                draft: { ...s.draft, slot: slots[0], detail: s.draft.day + ' · ' + slots[0] + ' IST' },
              }
            : s;
        await this.apply(submitted, Date.now()).run();
        if (fault === 'lost') throw new Error('Injected response loss');
      } catch {
        log(s, Date.now(), 'Response lost', 'Check the record before retrying');
      }
    }
    const record = await readWithBackoff(async () => {
      await this.permit(tenant);
      return this.q('SELECT operation,outcome FROM carrier WHERE case_id=?', s.id).first<{
        operation: string;
        outcome: string;
      }>();
    });
    if (!record) {
      if (Date.now() - s.changed < 15000) return s;
      s.status = 'Review';
      log(s, Date.now(), 'Write unresolved', 'No matching carrier record. Needs an operator.');
    } else if (record.operation !== s.id + '.' + s.version) {
      s.status = 'Review';
      log(s, Date.now(), 'Different operation found', 'Inspect before changing shipment');
    } else {
      log(s, Date.now(), 'Operation ID matched', 'v' + s.version + ' · checking saved fields');
      verified(s, JSON.parse(record.outcome) as Choice, Date.now());
    }
    await this.save(tenant, s, rev);
    return s;
  }
  async list(tenant: string) {
    const rows = await this.q(
      "SELECT * FROM cases WHERE tenant=? AND awb NOT LIKE 'LAB%' ORDER BY updated DESC LIMIT 120",
      tenant,
    ).all<Row>();
    const results: Shipment[] = [];
    for (const row of rows.results) {
      let s = decode(row);
      if (s.kind) continue;
      try {
        if (remind(s, Date.now())) await this.save(tenant, s, row.revision);
        else if (s.status === 'Verifying') s = await this.reconcile(tenant, s, row.revision);
      } catch (e) {
        if (e instanceof Problem && (e.code === 409 || e.code === 429))
          s = decode(await this.row(s.id, tenant));
        else throw e;
      }
      results.push(s);
    }
    return results;
  }
}
