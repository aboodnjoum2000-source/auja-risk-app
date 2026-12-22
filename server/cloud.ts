// Single free instance. Keep an atomic, versioned copy off the ephemeral disk.
import {gzipSync,gunzipSync} from 'node:zlib';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const remote=process.env.AUJA_DATABASE_URL;
if(process.env.RENDER && !remote)throw Error('Durable database required on Render');
let revision=0,pool:any,filename='';
if(remote){
 const moduleName='pg';
 const {Pool}=await import(moduleName);
 const uri=new URL(remote);
 if(!uri.hostname.endsWith('.neon.tech'))throw Error('Unexpected storage host');
 uri.search='';
 pool=new Pool({connectionString:uri.toString(),ssl:{rejectUnauthorized:true},max:1,connectionTimeoutMillis:15000,query_timeout:20000,idleTimeoutMillis:5000});
 pool.on('error',()=>console.warn('Storage connection closed'));
 await pool.query('CREATE TABLE IF NOT EXISTS auja_state (id integer primary key, rev bigint not null, content bytea not null, saved timestamptz not null default now())');
 const {rows}=await pool.query('SELECT rev,content FROM auja_state WHERE id=1');
 process.env.DATA_DIR=mkdtempSync(join(tmpdir(),'auja-'));
 filename=join(process.env.DATA_DIR,'risk.sqlite');
 if(rows.length){
  revision=Number(rows[0].rev);
  writeFileSync(filename,gunzipSync(rows[0].content),{mode:0o600});
 }
}
let pending=Promise.resolve(),failed=false;
async function persist(sqlite:any,manual=false){
 const check=sqlite.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get();
 if(check.busy)throw Error('Storage busy');
 const bytes=gzipSync(readFileSync(filename));
 if(bytes.length>16*1024*1024)throw Error('Snapshot capacity exceeded');
 const result=revision
  ?await pool.query('UPDATE auja_state SET content=$1,rev=rev+1,saved=now() WHERE id=1 AND rev=$2 RETURNING rev',[bytes,revision])
  :await pool.query('INSERT INTO auja_state(id,rev,content) VALUES(1,1,$1) ON CONFLICT DO NOTHING RETURNING rev',[bytes]);
 if(!result.rowCount)throw Error('Concurrent deployment');
 revision=Number(result.rows[0].rev);
 const slot=manual?32:2+Math.floor(Date.now()/86400000)%14;
 await pool.query("INSERT INTO auja_state SELECT $1,rev,content,saved FROM auja_state WHERE id=1 ON CONFLICT(id) DO UPDATE SET content=excluded.content,rev=excluded.rev,saved=excluded.saved WHERE $1=32 OR auja_state.saved::date < current_date",[slot]);
}
export async function ready(sqlite:any){
 if(pool)await persist(sqlite);
}
export async function serialized(sqlite:any,run:()=>Promise<Response>,manual=false){
 if(!pool)return run();
 const work=pending.then(async()=>{
  if(failed)throw Error('Storage unavailable');
  const changes=()=>sqlite.prepare('SELECT total_changes() AS n').get().n;
  const before=changes();
  try{
   const response=await run();
   if(changes()!==before || (manual&&response.ok))await persist(sqlite,manual&&response.ok);
   return response;
  }catch(e){
   if(changes()===before&&!manual)throw e;
   failed=true;
   setTimeout(()=>process.exit(1),500);
   return Response.json({error:'تعذر تأكيد الحفظ. أعد تحميل الخريطة قبل المحاولة مجدداً.'},{status:503});
  }
 });
 pending=work.then(()=>{},()=>{});
 return work;
}
