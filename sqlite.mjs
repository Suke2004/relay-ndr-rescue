import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Isolate storage details here. The same business logic runs on the hosted
// database and on a single local SQLite process for the walkthrough.
export function localStore(filename) {
  mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3500');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version === 0) {
    const migration = readFileSync(
      new URL('./drizzle/0000_military_nemesis.sql', import.meta.url),
      'utf8',
    );
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migration);
      db.exec('PRAGMA user_version=1;COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } else if (version !== 1) throw Error('Incompatible database version');
  return {
    prepare(query) {
      const st = db.prepare(query);
      return {
        bind(...args) {
          return {
            first: () => st.get(...args) ?? null,
            run: () => ({ meta: st.run(...args) }),
            all: () => ({ results: st.all(...args) }),
          };
        },
      };
    },
    batch(statements) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map((s) => s.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
