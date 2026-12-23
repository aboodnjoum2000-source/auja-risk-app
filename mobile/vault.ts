import {get,set,setMany} from 'idb-keyval'
import init from 'sql.js/dist/sql-wasm-inline.js'
import schema from '../server/schema.sql'
import * as original from '../server/routes/import-original-map.ts'
import * as data from '../server/routes/data.ts'
import * as users from '../server/routes/users.ts'
import * as maps from '../server/routes/maps.ts'
import * as incidents from '../server/routes/incidents.ts'
import * as field from '../server/routes/field-context.ts'
import * as audit from '../server/routes/audit.ts'
import * as snapshots from '../server/routes/backups.ts'
import * as geo from '../server/routes/import-geojson.ts'
import * as output from '../server/routes/export.ts'
import {isSuper} from '../server/access.ts'
export const OWNER_EMAIL='aboodnjoum2000@gmail.com'
const routes={data,users,maps,incidents,'field-context':field,audit,backups:snapshots,'import-geojson':geo,export:output,'import-original-map':original}
let sqlite,key,who=null,dirty=false,sourceMap,lockedAt=0
export function getIdentity(){return who}
export function publicIdentity(){return null}
export function source(){return sourceMap}
class Stmt{
 constructor(public sql:string,public args:any[]=[]){}
 bind(...p){return new Stmt(this.sql,p.map(x=>x===undefined?null:x))}
 all(){let stmt=sqlite.prepare(this.sql),results=[];try{stmt.bind(this.args);while(stmt.step())results.push(stmt.getAsObject());return {results}}finally{stmt.free()}}
 first(){return this.all().results[0]}
 run(){sqlite.run(this.sql,this.args);dirty=true;return {success:true,meta:{changes:sqlite.getRowsModified()}}}
}
export const env={DB:{prepare:(q)=>new Stmt(q),batch(list){sqlite.run('BEGIN');try{let result=list.map(s=>s.run());sqlite.run('COMMIT');return result}catch(e){sqlite.run('ROLLBACK');throw e}}}}
const sql=(query,...args)=>new Stmt(query,args)
const rand=n=>crypto.getRandomValues(new Uint8Array(n))
const b64=b=>{let out='';for(let i=0;i<b.length;i+=16384)out+=String.fromCharCode(...b.subarray(i,i+16384));return btoa(out)}
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const encode=s=>new TextEncoder().encode(s)
const subtle=crypto.subtle
async function derive(password,salt){
 const material=await subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits'])
 return new Uint8Array(await subtle.deriveBits({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,256))
}
const wrap=async(p,s)=>subtle.importKey('raw',await derive(p,s),'AES-GCM',false,['encrypt','decrypt'])
async function seal(k,b){const iv=rand(12);return {iv,body:await subtle.encrypt({name:'AES-GCM',iv},k,b)}}
async function open(k,x){return new Uint8Array(await subtle.decrypt({name:'AES-GCM',iv:x.iv},k,x.body))}
export async function hashPassword(p){let salt=rand(16);return b64(salt)+':'+b64(await derive(p,salt))}
async function verify(p,stored){
 const [s,h]=stored?stored.split(':'):[b64(rand(16)),b64(rand(32))]
 const a=await derive(p,bytes(s)),b=bytes(h)
 let diff=0;for(let i=0;i<32;i++)diff|=a[i]^b[i]
 return !!stored&&diff===0
}
const SQL=init()
const msg=(error,status=400)=>Response.json({error},{status})
const ok=(o={})=>Response.json({ok:true,...o})
async function save(){
 const raw=sqlite.export();sqlite.run('PRAGMA foreign_keys=ON')
 const encrypted=await seal(key,raw)
 await setMany([['key',key],['store',encrypted],['copy'+Math.floor(Date.now()/86400000)%3,encrypted]])
 dirty=false
}
async function load(){
 if(sqlite)return
 const state=await get('store');if(!state)return
 key=await get('key')
 sqlite=new (await SQL).Database(await open(key,state))
 sqlite.run('PRAGMA foreign_keys=ON')
}
async function unpack(pack,p){
 const k=await wrap(p,bytes(pack.salt))
 return open(k,{iv:bytes(pack.iv),body:bytes(pack.body)})
}
async function setup(b){
 if(sqlite)return msg('الجهاز مفعّل مسبقًا')
 if(b.restore){
  let raw
  try{raw=await unpack(JSON.parse(b.restore),b.password)}catch{return msg('ملف النسخة أو عبارة الاستعادة غير صحيحة.')}
  sqlite=new (await SQL).Database(raw)
  if(sql('PRAGMA integrity_check').first().integrity_check!=='ok'||!sql('SELECT email FROM users WHERE email=?',OWNER_EMAIL).first())throw Error()
 }else{
  if(b.password.length<12||b.password.length>128||b.password===b.code)return msg('اختر كلمة مرور خاصة من 12 إلى 128 حرفًا مختلفة عن المفتاح.')
  const pack=await (await fetch('/seed.json')).json()
  try{sourceMap=JSON.parse(new TextDecoder().decode(await unpack(pack,b.code.trim())))}catch{return msg('مفتاح التفعيل غير صحيح.')}
  sqlite=new (await SQL).Database()
  sqlite.run(schema)
  let now=new Date().toISOString()
  sql('INSERT INTO users(email,display_name,role,created_at,password_hash,active) VALUES(?,?,?,?,?,1)',OWNER_EMAIL,'عبد الرحمن نجوم','admin',now,await hashPassword(b.password)).run()
  sql('INSERT INTO maps(id,name,description,region,visible,created_at,updated_at) VALUES(?,?,?,?,1,?,?)','auja','خريطة بلدة العوجا','إدارة المخاطر المجتمعية','العوجا – أريحا والأغوار',now,now).run()
  sql('INSERT INTO settings(key,value) VALUES(?,?)','original',JSON.stringify(sourceMap)).run()
  if(!(await original.importSource(OWNER_EMAIL)).ok)throw Error()
 }
 key=await subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 await save();return ok()
}
async function dispatch(path,method,body){
 await load()
 if(path==='/api/auth/me')return ok({user:who,setup:!sqlite,publicViewing:false})
 const b=body?JSON.parse(body):{}
 if(path==='/api/auth/setup'&&method==='POST')return setup(b)
 if(!sqlite)return msg('فعّل الجهاز أولاً',401)
 if(path==='/api/auth/logout'){who=null;return ok()}
 if(path==='/api/auth/login'&&method==='POST'){
  who=null
  const attempt=await get('attempt')||{n:0,until:0}
  if(Date.now()<attempt.until)return msg('محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.',429)
  const u=sql('SELECT * FROM users WHERE email=?',b.email.trim().toLowerCase()).first()
  if(!await verify(b.password,u?.password_hash)||!u.active){
   const n=attempt.n+1;await set('attempt',{n:n%5,until:n>=5?Date.now()+60000:0})
   return msg('البريد أو كلمة المرور غير صحيحين.',401)
  }
  await set('attempt',{n:0,until:0})
  const now=new Date().toISOString()
  sql('UPDATE users SET last_login_at=? WHERE email=?',now,u.email).run()
  sql('INSERT INTO audit_logs(id,actor_email,action,entity_type,created_at) VALUES(?,?,?,?,?)',crypto.randomUUID(),u.email,'login','session',now).run()
  who={email:u.email,name:u.display_name,role:u.role,map_scope:JSON.parse(u.map_scope)}
  lockedAt=Date.now()+900000
  return ok(who)
 }
 if(!who||Date.now()>lockedAt){who=null;return msg('سجّل الدخول مجددًا.',401)}
 lockedAt=Date.now()+900000
 if(path==='/api/auth/password'&&method==='POST'){
  if(!await verify(b.oldPassword,sql('SELECT password_hash FROM users WHERE email=?',who.email).first().password_hash))return msg('كلمة المرور الحالية غير صحيحة')
  if(b.password.length<12||b.password.length>128)return msg('كلمة المرور من 12 إلى 128 حرفًا')
  sql('UPDATE users SET password_hash=? WHERE email=?',await hashPassword(b.password),who.email).run()
  who=null;return ok()
 }
 if(path==='/api/full'&&method==='POST'){
  if(who.email!==OWNER_EMAIL||b.password.length<12)return msg('يلزم حساب المالك وعبارة نسخ من 12 حرفًا على الأقل',403)
  const salt=rand(16),copy=await seal(await wrap(b.password,salt),sqlite.export());sqlite.run('PRAGMA foreign_keys=ON')
  return ok({salt:b64(salt),iv:b64(copy.iv),body:b64(new Uint8Array(copy.body))})
 }
 const route=path.split('?')[0].slice(5)
 if(route==='import-original-map')sourceMap=JSON.parse(sql("SELECT value FROM settings WHERE key='original'").first().value)
 const handler=Object.hasOwn(routes,route)&&Object.hasOwn(routes[route],method)&&routes[route][method]
 if(!handler)return msg('مسار غير متاح',404)
 return handler(new Request(new URL(path,location.origin),{method,...(body?{body}: {})}))
}
let queue=Promise.resolve()
onmessage=({data:{id,path,method,body}})=>{queue=queue.then(async()=>{
 try{
  const res=await dispatch(path,method,body)
  if(dirty)await save()
  postMessage({id,status:res.status,result:await res.text()})
 }catch(e){
  console.error(e?.name||'Storage error')
  sqlite?.close();sqlite=null;who=null;dirty=false
  postMessage({id,status:500,result:JSON.stringify({error:'تعذّر إكمال العملية. تحقق من مساحة الجهاز وأعد فتح التطبيق.'})})
 }
})}
