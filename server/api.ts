import { z } from 'zod';
import { begin, turn, takeover } from '../domain/agent.ts';
import { mask, blocked, abusive, yes, stop, clean } from '../domain/intent.ts';
import {
  log,
  say,
  defaults,
  finished,
  brands,
  languages,
  actions,
  reasons,
  type Rules,
  type Shipment,
} from '../domain/model.ts';
import { origin, catalog } from '../domain/samples.ts';
import { Store, decode, pages, Problem, readWithBackoff } from './store.ts';

const policy = z.object({
  tone: z.enum(['Direct', 'Friendly']),
  actions: z.array(z.enum(actions)).min(1).max(5),
  languages: z.array(z.enum(languages)).min(1).max(4),
  reminder: z.number().int().min(1).max(1440),
});
const message = z.string().trim().min(1).max(500);
const uuid = z.string().uuid();
const token = z.string().regex(/^sim_[\da-f-]{36}$/i);
const scenario = z.enum(['lost', 'wrong', 'change', 'stop', 'takeover']);
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      ...(status === 429 ? { 'Retry-After': '60' } : {}),
    },
  });
async function fingerprint(key: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
}
const agentOnly = (s: Shipment, from: number) =>
  s.messages
    .slice(from)
    .filter((m) => m.role === 'agent')
    .map((m) => ({ text: m.text }));

async function send(
  store: Store,
  id: string,
  text: string,
  tenant?: string,
  version?: number,
  fault?: 'lost' | 'wrong',
) {
  for (let retry = 0; retry < 3; retry++) {
    const row = await store.row(id, tenant);
    const s = decode(row);
    if (!tenant && !s.awb.startsWith('SIM')) throw new Problem(404, 'Unknown conversation');
    if (s.status === 'Verifying' && !stop(clean(text))) {
      const from = s.messages.length;
      await store.reconcile(row.tenant, s, row.revision);
      return { s, messages: agentOnly(s, from) };
    }
    if (yes(clean(text)) && version != null && s.version !== version)
      throw new Problem(409, 'That proposal changed. Check the new details.');
    const rules = s.kind ? defaults() : (await store.policies(row.tenant)) || defaults();
    // Never insert a backdated reminder ahead of a new reply or STOP.
    const offset = s.messages.length;
    if (offset > 100 && !stop(clean(text))) throw new Problem(422, 'Demo transcript limit reached');
    turn(s, text, rules[s.brand], Date.now());
    try {
      if (s.status === 'Verifying' && !s.optedOut)
        await store.reconcile(row.tenant, s, row.revision, true, fault);
      else await store.save(row.tenant, s, row.revision);
      return { s, messages: agentOnly(s, offset) };
    } catch (e) {
      if (!(e instanceof Problem && e.code === 409) || retry === 2) throw e;
      // Never apply the same affirmative to a newer proposal after a race.
      if (s.signed != null) version = s.signed;
    }
  }
  throw new Problem(409, 'Please check the current conversation.');
}
async function replay(store: Store, tenant: string, which: z.infer<typeof scenario>) {
  const rule = defaults().Northstar;
  const base = begin(
    { ...origin(0), awb: 'LAB' + crypto.randomUUID().slice(0, 8), lang: 'Hinglish' },
    rule,
    Date.now(),
  );
  base.kind = 'replay';
  await store.insert(tenant, base).run();
  const submit = async (t: string, fault?: 'lost' | 'wrong') =>
    send(store, base.id, t, tenant, undefined, fault);
  await submit('Kal subah');
  if (['change', 'lost', 'wrong'].includes(which)) await submit('Subah nahi, shaam ko');
  if (which === 'takeover') {
    const row = await store.row(base.id, tenant);
    const s = decode(row);
    takeover(s, Date.now());
    await store.save(tenant, s, row.revision);
  }
  if (which === 'stop') await submit('STOP');
  await submit('Haan', which === 'lost' || which === 'wrong' ? which : undefined);
  if (which === 'lost') await submit('Haan');
  const final = decode(await store.row(base.id, tenant));
  const receipts = await store
    .q('SELECT operation,outcome FROM carrier WHERE case_id=?', base.id)
    .all<{ operation: string; outcome: string }>();
  const writes = receipts.results.length;
  const expected = ['lost', 'change', 'wrong'].includes(which) ? 1 : 0;
  const carrier = receipts.results.length ? JSON.parse(receipts.results[0].outcome) : null;
  const ok =
    which === 'wrong'
      ? final.status === 'Review' &&
        !final.verified &&
        final.draft?.slot?.startsWith('Evening') &&
        carrier?.slot.startsWith('Morning')
      : expected === 1
        ? final.verified?.slot?.startsWith('Evening') &&
          final.signed === 2 &&
          receipts.results[0]?.outcome === JSON.stringify(final.verified) &&
          (which !== 'lost' ||
            ['Duplicate ignored', 'Response lost'].every((label) =>
              final.events.some((e) => e.label === label),
            ))
        : which === 'stop'
          ? final.status === 'Stopped' && !final.nextReminder
          : final.status === 'Human' && final.messages.at(-1)?.role === 'customer';
  return {
    s: final,
    writes,
    passed: writes === expected && !!ok,
    expected,
    scenario: which,
    carrier,
  };
}
async function evaluation(store: Store, path: string, body: unknown) {
  if (path === '/api/eval/conversations') {
    const data = z
      .object({ awb: z.string().min(1).max(64), tms_api_key: z.string().max(512) })
      .parse(body);
    if (!token.safeParse(data.tms_api_key).success)
      throw new Problem(503, 'Simulator only. External TMS keys are not accepted.');
    const tenant = await fingerprint(data.tms_api_key);
    const rules = await store.policies(tenant);
    if (!rules) throw new Problem(403, 'Create a simulator workspace first.');
    const fixtures = catalog().map((c, i) => ({ ...c, awb: 'SIM' + (1001 + i) }));
    const rows = await pages(async (cursor) =>
      readWithBackoff(async () => {
        await store.permit(tenant);
        return {
          items: fixtures.slice(cursor, cursor + 8),
          next: cursor + 8 < fixtures.length ? cursor + 8 : null,
        };
      }),
    );
    const shipment = rows.find((e) => e.awb === data.awb);
    if (!shipment) throw new Problem(404, 'Unknown simulator AWB. Use SIM1001 to SIM1018.');
    const fresh = begin(shipment, rules[shipment.brand], Date.now());
    await store.insert(tenant, fresh).run();
    const r = await store
      .q('SELECT * FROM cases WHERE tenant=? AND awb=?', tenant, data.awb)
      .first<{ payload: string }>();
    const s = JSON.parse(r!.payload) as Shipment;
    return json({ conversation_id: s.id, messages: agentOnly(s, 0).slice(0, 1) });
  }
  const match = path.match(/^\/api\/eval\/conversations\/([^/]+)\/messages$/);
  if (!match) throw new Problem(404, 'Unknown route');
  const { messages } = await send(
    store,
    uuid.parse(match[1]),
    z.object({ text: message }).parse(body).text,
  );
  return json({ messages });
}
export async function api(request: Request, env: Cloudflare.Env) {
  try {
    const path = new URL(request.url).pathname;
    if (path === '/api/health')
      return json({
        mode: 'simulator',
        external_tms: false,
        eval_enabled: env.ENABLE_EVAL_API === 'true',
      });
    if (request.method !== 'POST') throw new Problem(405, 'Use POST');
    if (!request.headers.get('content-type')?.includes('application/json'))
      throw new Problem(415, 'Use JSON');
    const raw = await request.text();
    if (raw.length > 6000) throw new Problem(413, 'Request too large');
    const body = JSON.parse(raw);
    const store = new Store(env.DB);
    if (path.startsWith('/api/eval/')) {
      if (env.ENABLE_EVAL_API !== 'true') throw new Problem(404, 'Disabled');
      return await evaluation(store, path, body);
    }
    if (path === '/api/demo') {
      const key = 'sim_' + crypto.randomUUID();
      const tenant = await fingerprint(key);
      await store.init(tenant, body.empty !== true);
      return json({ key });
    }
    const key = request.headers.get('Authorization')?.replace(/^Bearer /, '') || '';
    if (!token.safeParse(key).success) throw new Problem(401, 'Missing demo workspace');
    const tenant = await fingerprint(key);
    const policies = await store.policies(tenant);
    if (!policies) throw new Problem(401, 'Unknown workspace');
    if (path === '/api/inbox') return json({ cases: await store.list(tenant), policies });
    if (path === '/api/replay')
      return json(await replay(store, tenant, scenario.parse(body.scenario)));
    if (path === '/api/rules') {
      const rules: Rules = z
        .object({ Northstar: policy, 'Bloom & Co': policy, 'Studio Nine': policy })
        .parse(body.rules);
      await store
        .q('UPDATE workspaces SET policies=? WHERE id=?', JSON.stringify(rules), tenant)
        .run();
      return json({ policies: rules });
    }
    if (path === '/api/new') {
      const v = z
        .object({ brand: z.enum(brands), reason: z.enum(reasons), lang: z.enum(languages) })
        .parse(body);
      const sample = origin(Math.floor(Math.random() * 18));
      const s = begin(
        {
          ...sample,
          ...v,
          awb: 'DL' + (1000000000 + crypto.getRandomValues(new Uint32Array(1))[0]),
        },
        policies[v.brand],
        Date.now(),
      );
      await store.insert(tenant, s).run();
      return json({ s });
    }
    if (path === '/api/chat') {
      const d = z.object({ id: uuid, text: message, version: z.number().int().min(0) }).parse(body);
      return json(await send(store, d.id, d.text, tenant, d.version));
    }
    if (path === '/api/operator') {
      const d = z
        .object({ id: uuid, action: z.enum(['toggle', 'reply', 'scan']), text: message.optional() })
        .parse(body);
      const row = await store.row(d.id, tenant);
      const s = decode(row);
      const now = Date.now();
      if (d.action === 'scan') {
        if (s.status !== 'Updated' || s.delivered) throw new Problem(409, 'No eligible shipment');
        s.delivered = now;
        log(s, now, 'Delivery scan received', 'Simulated final delivery');
      } else if (d.action === 'toggle') {
        if (finished(s) || s.status === 'Verifying')
          throw new Problem(409, 'Conversation is locked');
        takeover(s, now);
      } else {
        if (s.status !== 'Human' || !d.text) throw new Problem(409, 'Take over first');
        if (blocked(d.text) || abusive(d.text))
          throw new Problem(422, 'Operator policy blocks this message.');
        say(s, now, mask(d.text), 'operator');
      }
      await store.save(tenant, s, row.revision);
      return json({ s });
    }
    throw new Problem(404, 'Unknown route');
  } catch (e) {
    if (e instanceof Problem) return json({ error: e.message }, e.code);
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return json({ error: 'Check your request fields.' }, 400);
    return json({ error: 'Unable to verify this request. Refresh before trying again.' }, 503);
  }
}
