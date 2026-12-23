import pg from 'pg'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {context} from './server/db.ts'
import {requestContext,getIdentity} from './server/auth.ts'
import {init,routes,securityHeaders,mime,limited,isSuper} from './server/routes.ts'
import schema from '../server/schema.sql'
import {extname} from 'node:path'
const base=new URL('./dist/',import.meta.url)
const release=readFileSync(new URL('index.html',base),'utf8').match(/src="(\/assets\/[^"]+js)"/)?.[1]
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,connectionTimeoutMillis:12000,idleTimeoutMillis:5000})
pool.on('error',()=>{})
const problem=(status,msg)=>Response.json({error:msg},{status})
async function api(req,path){
 const method=req.method
 if(method!=='GET'&&req.headers.get('origin')!=='https://br-purple-water-bgbygg5y-auja.compute.c-9.eu-central-1.aws.neon.tech')return problem(403,'مصدر غير مسموح')
 if(method!=='GET'&&(Number(req.headers.get('content-length'))>2000000||(await req.clone().arrayBuffer()).byteLength>2000000))return problem(413,'حجم الملف كبير')
 const login=path==='/api/auth/login'
 if(login&&limited('login',30,300000))return problem(429,'انتظر خمس دقائق')
 const manual=path==='/api/server-backup'&&method==='POST'
 const handler=routes[path]?.[method]
 if(path!=='/api/status'&&!manual&&typeof handler!=='function')return problem(404,'غير متاح')
 const c=await pool.connect()
 const folder=mkdtempSync('/tmp/auja-'),filename=folder+'/db'
 let db
 try{
  await c.query('BEGIN')
  const write=method!=='GET'||path==='/api/export'
  const {rows:[state]}=await c.query('SELECT rev,content FROM auja_state WHERE id=1'+(write?' FOR UPDATE':''))
  if(!state)throw Error('missing state')
  const fresh=state.content===null
  if(!fresh)writeFileSync(filename,gunzipSync(state.content),{mode:0o600})
  db=new DatabaseSync(filename)
  db.exec('PRAGMA journal_mode=DELETE; PRAGMA foreign_keys=ON;')
  const result=await context.run(db,()=>requestContext.run(req,async()=>{
   if(fresh){
    db.exec(schema)
    const {rows:[row]}=await c.query('SELECT hash FROM auja_bootstrap WHERE id=1')
    await init(row.hash)
   }
   if(path==='/api/status')return getIdentity()?Response.json({revision:state.rev,release}):problem(401,'سجّل الدخول')
   if(manual)return isSuper(getIdentity())?Response.json({ok:true}):problem(403,'للمالك فقط')
   return handler(req)
  }))
  const dirty=db.prepare('SELECT total_changes() AS n').get().n>0
  db.close();db=null
  if(dirty||manual&&result.ok){
   const data=gzipSync(readFileSync(filename))
   if(data.length>16*1024*1024)throw Error('size')
   let updated=await c.query('UPDATE auja_state SET content=$1,rev=rev+1,saved=now() WHERE id=1 AND rev=$2',[data,state.rev])
   if(updated.rowCount!==1)throw Error('conflict')
   if(fresh)await c.query('DELETE FROM auja_bootstrap WHERE id=1')
   const slot=manual?32:2+Math.floor(Date.now()/86400000)%14
   await c.query('INSERT INTO auja_state SELECT $1::int,rev,content,saved FROM auja_state WHERE id=1 ON CONFLICT(id) DO UPDATE SET content=excluded.content,rev=excluded.rev,saved=excluded.saved WHERE $1::int=32 OR auja_state.saved::date<current_date',[slot])
  }
  await c.query('COMMIT')
  return result
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}
 finally{db?.close();rmSync(folder,{recursive:true,force:true});c.release()}
}
async function serve(req){
 const path=new URL(req.url).pathname
 if(path==='/health'){await pool.query('SELECT rev FROM auja_state WHERE id=1');return Response.json({status:'ok'})}
 if(path.startsWith('/api/'))return api(req,path)
 const p=path==='/'?'/index.html':path
 if(!/^\/(assets\/|icons\/)?[a-zA-Z0-9_-]+\.[A-Za-z0-9]+$/.test(p))return problem(404,'غير متاح')
 let bytes
 try{bytes=readFileSync(new URL(p.slice(1),base))}catch{return problem(404,'غير متاح')}
 return new Response(req.method==='HEAD'?null:bytes,{headers:{'Content-Type':bytes[0]===255&&bytes[1]===216?'image/jpeg':mime[extname(p)]||'application/octet-stream','Cache-Control':p.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'}})
}
export default {async fetch(req){
 let response
 try{response=await serve(req)}catch(e){console.error('request',e.code||e.name);response=problem(503,'تعذّر إتمام الطلب. أعد المحاولة.')}
 for(const [k,v] of Object.entries(securityHeaders))response.headers.set(k,v)
 if(!response.headers.has('Cache-Control'))response.headers.set('Cache-Control','no-store')
 return response
}}
