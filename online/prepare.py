import shutil,pathlib
P=pathlib.Path
for p in P('server').glob('*.ts'):
 if p.name not in ('cloud.ts','index.ts','db.ts'):shutil.copy(p,'online/server')
shutil.copytree('server/routes','online/server/routes',dirs_exist_ok=True)
p=P('online/server/routes/import-original-map.ts')
s=p.read_text()
p.write_text(s[:s.index('import { readFileSync')]+"import sourceMap from '../../../data-source/auja-risk-2026-09-30.json';\n"+s[s.index('export async'):])
p=P('online/server/config.ts')
p.write_text("export const OWNER_EMAIL='aboodnjoum2000@gmail.com', PUBLIC_VIEWING=false,IS_PRODUCTION=true;")
s=P('server/db.ts').read_text()
P('online/server/db.ts').write_text("""import {AsyncLocalStorage} from 'node:async_hooks'
export const context=new AsyncLocalStorage<any>();
export const sqlite={prepare:(q:string)=>context.getStore().prepare(q),exec:(q:string)=>context.getStore().exec(q)}
"""+s[s.index('export class Statement'):s.index('export async function automaticBackup')])
s=P('server/index.ts').read_text()
P('online/server/routes.ts').write_text(s[s.index('import * as data'):s.index('initializeOwner();')]+"""
import {login,me,logout,changePassword} from './auth.ts'
export async function init(hash){
 db.prepare("INSERT INTO users(email,display_name,role,active,created_at,password_hash) VALUES(?,?,'admin',1,?,?)").bind(OWNER_EMAIL,'عبد الرحمن نجوم',new Date().toISOString(),hash).run();
"""+s[s.index('const stamp='):s.index('await ready(sqlite)')]+"}\nexport "+s[s.index('const routes:'):s.index('async function send')].replace('https://server.arcgisonline.com','https://orthophotos.geomolg.ps https://server.arcgisonline.com')+'\nexport {mime,securityHeaders,limited,isSuper}')
