import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { DATA_DIR } from './config.ts';

mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
export const sqlite = new DatabaseSync(resolve(DATA_DIR, 'risk.sqlite'));
sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
const tableExists=(name:string)=>!!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name);
const hasColumn=(table:string,column:string)=>tableExists(table)&&sqlite.prepare(`PRAGMA table_info(${table})`).all().some((r:any)=>r.name===column);
const additions=[['features','metadata',"TEXT NOT NULL DEFAULT '{}'"],['features','revision','INTEGER NOT NULL DEFAULT 1'],['users','map_scope',"TEXT NOT NULL DEFAULT '[]'"]].filter(([t,c])=>tableExists(t)&&!hasColumn(t,c));
if(additions.length){const folder=join(DATA_DIR,'migration-backups');mkdirSync(folder,{recursive:true,mode:0o700});await backup(sqlite,join(folder,`before-core-v2-${Date.now()}.sqlite`));}
sqlite.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
if(additions.length){sqlite.exec('BEGIN IMMEDIATE');try{for(const [table,column,type] of additions)sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);sqlite.prepare("INSERT OR IGNORE INTO schema_migrations(version,applied_at) VALUES('002-professional-core',?)").run(new Date().toISOString());sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}}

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
