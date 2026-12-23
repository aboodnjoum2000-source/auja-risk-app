import {ready,serialized} from './cloud.ts';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { getIdentity, initializeOwner, requestContext, login, logout, me, changePassword } from './auth.ts';
import { automaticBackup, sqlite } from './db.ts';
import { PORT, APP_ORIGIN, IS_PRODUCTION } from './config.ts';
import * as data from './routes/data.ts';
import * as users from './routes/users.ts';
import * as backups from './routes/backups.ts';
import * as geojson from './routes/import-geojson.ts';
import * as maps from './routes/maps.ts';
import * as incidents from './routes/incidents.ts';
import * as fieldContext from './routes/field-context.ts';
import * as audit from './routes/audit.ts';
import * as exports from './routes/export.ts';
import {isSuper} from './access.ts';
import { OWNER_EMAIL } from './config.ts';
import { db } from './db.ts';
import * as original from './routes/import-original-map.ts';

initializeOwner();
const stamp=new Date().toISOString();
db.prepare("INSERT OR IGNORE INTO maps(id,name,description,region,visible,created_at,updated_at) VALUES(?,?,?, ?,1,?,?)").bind('auja','خريطة بلدة العوجا','خريطة إدارة وتحليل المخاطر المجتمعية','العوجا – أريحا والأغوار – فلسطين',stamp,stamp).run();
if(!db.prepare("SELECT value FROM settings WHERE key='source_imported'").first()){
 const result=await original.importSource(OWNER_EMAIL);if(result.status!==200&&result.status!==409)throw new Error('Could not import source map');
 db.prepare("INSERT INTO settings(key,value) VALUES('source_imported',?)").bind(stamp).run();
}

await ready(sqlite);
const root=resolve('dist');
const routes: Record<string, any> = { '/api/export':exports, '/api/field-context':fieldContext, '/api/audit':audit, '/api/incidents':incidents, '/api/data':data, '/api/maps':maps, '/api/import-geojson':geojson, '/api/users':users, '/api/backups':backups, '/api/import-original-map':original, '/api/auth/login':{POST:login}, '/api/auth/logout':{POST:logout}, '/api/auth/me':{GET:me}, '/api/auth/password':{POST:changePassword} };
const rates=new Map<string,{count:number;reset:number}>();
function limited(key:string,limit:number,windowMs:number){const now=Date.now();const item=rates.get(key);if(!item||item.reset<now){rates.set(key,{count:1,reset:now+windowMs});return false}item.count++;return item.count>limit}
const mime:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json','.json':'application/json','.ico':'image/x-icon'};
const securityHeaders={
  'X-Robots-Tag':'noindex, nofollow', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'strict-origin-when-cross-origin', 'X-Frame-Options':'DENY',
  'Permissions-Policy':'geolocation=(self), camera=(), microphone=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://orthophotos.geomolg.ps https://server.arcgisonline.com https://*.tile.openstreetmap.org; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
};
async function send(response:Response,res:any){res.writeHead(response.status,{...securityHeaders,'Cache-Control':'no-store',...Object.fromEntries(response.headers.entries())});res.end(Buffer.from(await response.arrayBuffer()))}
const server=createServer(async(req,res)=>{
  try{
    const ip=process.env.TRUST_PROXY==='true'?String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0].trim():req.socket.remoteAddress||'local';
    if(limited(`all:${ip}`,600,60_000))return send(Response.json({error:'طلبات كثيرة؛ حاول بعد قليل.'},{status:429}),res);
    const path=new URL(req.url||'/',APP_ORIGIN).pathname;const method=req.method||'GET';
    if(path==='/health' && (method==='GET'||method==='HEAD')){
      const ready=sqlite.prepare("SELECT 1 FROM settings WHERE key='source_imported'").get();
      return send(Response.json({status:ready?'ok':'unavailable'},{status:ready?200:503}),res);
    }
    if(path.startsWith('/api/')){
      if(!['GET','HEAD'].includes(method)){
        const origin=req.headers.origin;
        if(origin!==new URL(APP_ORIGIN).origin)return send(Response.json({error:'مصدر الطلب غير مسموح.'},{status:403}),res);
      }
      if(path==='/api/auth/login'&&limited(`login:${ip}`,30,300_000))return send(Response.json({error:'محاولات دخول كثيرة؛ انتظر خمس دقائق.'},{status:429}),res);
      let total=0;const chunks=[];
      for await(const chunk of req){total+=chunk.length;if(total>2_000_000){req.resume();return send(Response.json({error:'الطلب أكبر من الحد المسموح.'},{status:413}),res)}chunks.push(chunk)}
      const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(value)headers.set(key,Array.isArray(value)?value.join(','):value);
      const body=Buffer.concat(chunks);
      const request=new Request(new URL(req.url||'/',APP_ORIGIN),{method,headers,...(body.length&&!['GET','HEAD'].includes(method)?{body}: {})});
      return send(await serialized(sqlite,()=>requestContext.run(request,async()=>{
        if(path==='/api/status'&&method==='GET'){
          if(!getIdentity())return Response.json({error:'سجّل الدخول'},{status:401});
          return Response.json(sqlite.prepare("SELECT total_changes() AS revision").get(),{headers:{'cache-control':'no-store'}});
        }
        if(path==='/api/server-backup'&&method==='POST'){
          if(!isSuper(getIdentity()))return Response.json({error:'صلاحية المالك مطلوبة.'},{status:403});
          await automaticBackup();return Response.json({ok:true});
        }
        const handler=routes[path]?.[method];if(!handler)return Response.json({error:'المسار غير متاح.'},{status:404});
        return handler(request);
      }),path==='/api/server-backup'&&method==='POST'),res);
    }
    if(!['GET','HEAD'].includes(method))return send(new Response('Method not allowed',{status:405}),res);
    let filename=resolve(root,`.${decodeURIComponent(path)}`);
    if(!filename.startsWith(root+sep))filename=resolve(root,'index.html');
    try{if((await stat(filename)).isDirectory())filename=resolve(filename,'index.html')}catch{if(extname(path))return send(new Response('Not found',{status:404}),res);filename=resolve(root,'index.html')}
    const file=await readFile(filename);const isAsset=path.startsWith('/assets/');
    res.writeHead(200,{...securityHeaders,'Content-Type':file[0]===255&&file[1]===216?'image/jpeg':mime[extname(filename)]||'application/octet-stream','Cache-Control':isAsset?'public,max-age=31536000,immutable':'no-cache',...(path==='/sw.js'?{'Service-Worker-Allowed':'/'}:{})});res.end(method==='HEAD'?undefined:file);
  }catch(error){console.error('Request failed',error);if(!res.headersSent)await send(Response.json({error:'تعذر إتمام الطلب.'},{status:500}),res)}
});
server.listen(PORT,'0.0.0.0',()=>console.log(`Risk app server ready on port ${PORT}.`));
server.requestTimeout=30_000;
const rateCleanup=setInterval(()=>{for(const[key,value]of rates)if(value.reset<Date.now())rates.delete(key)},60_000);rateCleanup.unref();
const backupTimer=setInterval(()=>void automaticBackup().catch(console.error),24*60*60*1000);backupTimer.unref();
void automaticBackup().catch(console.error);
function shutdown(){server.close(()=>{sqlite.close();process.exit(0)});setTimeout(()=>process.exit(0),10_000).unref()}
process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
