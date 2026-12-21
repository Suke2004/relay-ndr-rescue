// The Node service can run while no browser is open. Deadlines live
// in SQLite so a restart never creates a second schedule or loses the first.
import { remind } from '../domain/agent.ts';
import { Store, decode, Problem } from './store.ts';

export async function processDue(db, now = Date.now()) {
  const store = new Store(db);
  const rows = await store
    .q(
      `SELECT tenant, revision, payload FROM cases
     WHERE json_extract(payload, '$.nextReminder') <= ?
       AND json_extract(payload, '$.status') = 'Waiting'
       AND awb NOT LIKE 'LAB%'
     ORDER BY json_extract(payload, '$.nextReminder') LIMIT 100`,
      now,
    )
    .all();
  let count = 0;
  for (const row of rows.results) {
    const s = decode(row);
    if (!remind(s, now)) continue;
    try {
      // The same revision guard protects updates by the inbox or a second worker.
      await store.save(row.tenant, s, row.revision);
      count++;
    } catch (err) {
      if (!(err instanceof Problem) || err.code !== 409) throw err;
    }
  }
  return count;
}

export function startReminders(db) {
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      await processDue(db);
    } catch {
      console.error('Reminder check failed. Will recheck on the next interval.');
    } finally {
      busy = false;
    }
  }
  void tick();
  const timer = setInterval(tick, 15000);
  timer.unref();
  return () => clearInterval(timer);
}
