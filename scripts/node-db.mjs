import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const path = resolve(process.env.ANYMA_DB_PATH || './data/rooms.sqlite');
mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
const database = new DatabaseSync(path);
database.exec(`PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS rooms (
 id TEXT PRIMARY KEY NOT NULL, host_hash TEXT NOT NULL,
 guest_token TEXT NOT NULL, state TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL
);`);

class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return database.prepare(this.sql).get(...this.args) ?? null; }
  async run() {
    const result = database.prepare(this.sql).run(...this.args);
    return { meta: { changes: Number(result.changes) } };
  }
}

export const env = { DB: {
  prepare(sql) { return new Statement(sql); },
  async batch(statements) {
    database.exec('BEGIN IMMEDIATE');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      database.exec('COMMIT');
      return results;
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  },
} };
