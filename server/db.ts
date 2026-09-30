import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { DATA_DIR } from './config.ts';

mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
export const sqlite = new DatabaseSync(resolve(DATA_DIR, 'risk.sqlite'));
sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

export class Statement {
  sql: string;
  params: any[];
  constructor(sql: string, params: any[] = []) { this.sql = sql; this.params = params; }
  bind(...params: any[]) { return new Statement(this.sql, params.map(v => v === undefined ? null : v)); }
  first<T = any>() { return sqlite.prepare(this.sql).get(...this.params) as T | undefined; }
  all<T = any>() { return { results: sqlite.prepare(this.sql).all(...this.params) as T[] }; }
  run() { const result = sqlite.prepare(this.sql).run(...this.params); return { success: true, meta: { changes: Number(result.changes) } }; }
}
export const db = {
  prepare(sql: string) { return new Statement(sql); },
  batch(statements: Statement[]) {
    sqlite.exec('BEGIN IMMEDIATE');
    try { const results = statements.map(s => s.run()); sqlite.exec('COMMIT'); return results; }
    catch (error) { sqlite.exec('ROLLBACK'); throw error; }
  }
};
export type AppDatabase = typeof db;
export const env = { DB: db };

export async function automaticBackup() {
  const folder = join(DATA_DIR, 'automatic-backups');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const path = join(folder, `risk-${new Date().toISOString().replaceAll(':', '-')}.sqlite`);
  await backup(sqlite, path);
  const items = readdirSync(folder).filter(n => n.endsWith('.sqlite')).sort().reverse();
  for (const item of items.slice(30)) unlinkSync(join(folder, item));
}
