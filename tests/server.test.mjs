import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
const folder=mkdtempSync(join(tmpdir(),'risk-tests-'));
const base='http://localhost:8097',adminEmail='aboodnjoum2000@gmail.com',password=randomBytes(20).toString('hex');
const env={...process.env,PORT:'8097',APP_ORIGIN:base,ADMIN_EMAIL:adminEmail,ADMIN_PASSWORD:password,NODE_ENV:'development',DATA_DIR:folder,PUBLIC_VIEWING:'true'};
let child,logs='',count=0;const results=[];
const ok=(name,check)=>{assert.ok(check,name);count++;results.push(name)};
async function start(){child=spawn(process.execPath,['server/index.ts'],{cwd:resolve('.'),env,stdio:['ignore','pipe','pipe']});child.stdout.on('data',d=>logs+=d);child.stderr.on('data',d=>logs+=d);for(let i=0;i<80;i++){try{if((await fetch(base+'/health')).ok)return}catch{}await new Promise(r=>setTimeout(r,100))}throw new Error(logs)}
async function stop(){const p=child;await new Promise(r=>{p.once('exit',r);p.kill('SIGTERM')})}
async function api(path,method='GET',body,token,headers={}){const r=await fetch(base+path,{method,headers:{Origin:base,...(body?{'Content-Type':'application/json'}:{}),...(token?{Cookie:token}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0],headers:r.headers}}
try{
 await start();let response=await api('/api/data');ok('Original 40 features imported on first boot',response.status===200&&response.body.features.length===40);ok('Visitors receive no administration data',response.body.role==='viewer'&&response.body.users.length===0&&response.body.logs.length===0);
 const source=JSON.parse(readFileSync('data-source/auja-risk-2026-09-30.json','utf8'));const saved=response.body.features;
 ok('Original geometry and properties preserved',source.features.every((f,i)=>{const r=saved.find(x=>x.id===`src-${String(i+1).padStart(3,'0')}`);return r&&JSON.stringify(r.geometry)===JSON.stringify(f.geometry)&&r.name===(f.properties.name?.trim()||"غير مسمى")&&JSON.stringify(Object.fromEntries(Object.entries(r.properties).filter(([k])=>k!=='deleted_at')))===JSON.stringify(f.properties)}));
 response=await api('/api/data','GET',undefined,undefined,{'oai-authenticated-user-email':adminEmail,'oai-authenticated-user-id':'spoof'});ok('ChatGPT headers cannot grant administrator access',response.body.role==='viewer');
 ok('Guest feature writes blocked',(await api('/api/data','POST',{name:'attempt',kind:'POINT',geometry:{type:'Point',coordinates:[35,31]}})).status===403);
 ok('Incorrect password rejected',(await api('/api/auth/login','POST',{email:adminEmail,password:'incorrect'})).status===401);
 response=await api('/api/auth/login','POST',{email:adminEmail,password});const admin=response.cookie;ok('Independent admin login works',response.status===200&&response.body.role==='admin'&&admin);ok('Session is HttpOnly and SameSite',response.headers.get('set-cookie').includes('HttpOnly')&&response.headers.get('set-cookie').includes('SameSite=Lax'));
 const vpassword=randomBytes(18).toString('hex');ok('Owner can create a read-only user',(await api('/api/users','POST',{email:'viewer@example.test',password:vpassword,role:'admin'},admin)).status===200);
 response=await api('/api/auth/login','POST',{email:'viewer@example.test',password:vpassword});const viewer=response.cookie;ok('Submitted role escalation ignored',response.body.role==='viewer');
 for(const path of ['/api/data','/api/users','/api/maps','/api/backups','/api/import-original-map','/api/import-geojson'])ok(`Viewer writes denied at ${path}`,(await api(path,'POST',{},viewer)).status===403);
 ok('Viewer DELETE denied',(await api('/api/data?id=src-001','DELETE',undefined,viewer)).status===403);ok('Viewer PATCH denied',(await api('/api/data?id=src-001','PATCH',{visible:false},viewer)).status===403);
 const polygon={type:'Polygon',coordinates:[[[35,31],[35.01,31],[35.01,31.01],[35,31]]]};
 response=await api('/api/data','POST',{name:'test-area',kind:'AREA',risk_type:'السيول',likelihood:4,impact:5,risk_score:999,geometry:polygon},admin);const feature=response.body.id;ok('Administrator can create an area',response.status===200);
 response=await api('/api/data','GET',undefined,admin);ok('Risk calculated by server as 4×5=20',response.body.features.find(f=>f.id===feature)?.risk_score===20);
 ok('Unclosed polygon rejected',(await api('/api/data','POST',{name:'bad',kind:'AREA',risk_type:'السيول',likelihood:3,impact:3,geometry:{...polygon,coordinates:[[[35,31],[35.01,31],[35.01,31.01],[36,32]]]}},admin)).status===400);
 ok('Invalid coordinate rejected',(await api('/api/data','POST',{name:'bad',kind:'POINT',geometry:{type:'Point',coordinates:[999,31]}},admin)).status===400);
 ok('Owner can change visibility',(await api(`/api/data?id=${feature}`,'PATCH',{visible:false},admin)).status===200);response=await api('/api/data');ok('Hidden feature filtered on server',!response.body.features.some(f=>f.id===feature));
 ok('Owner can edit geometry',(await api(`/api/data?id=${feature}`,'PATCH',{geometry:{...polygon,coordinates:[[[35.1,31],[35.2,31],[35.2,31.1],[35.1,31]]]}},admin)).status===200);
 response=await api('/api/maps','POST',{name:'اختبار خريطة مستقلة',region:'منطقة اختبار',visible:false},admin);const map=response.body.id;ok('Owner can create a separate map',response.status===200&&map);ok('Private map cannot be read by visitors',(await api(`/api/data?map_id=${map}`)).status===404);
 const fc={type:'FeatureCollection',features:[{type:'Feature',geometry:polygon,properties:{name:'imported area',kind:'AREA',likelihood:2,impact:4,risk_type:'السيول'}},{type:'Feature',geometry:{type:'Point',coordinates:[36,32]},properties:{name:'imported site',kind:'POINT'}}]};
 response=await api('/api/import-geojson','POST',{map_id:map,collection:fc},admin);ok('GeoJSON import handles areas and points',response.status===200&&response.body.count===2);
 const invalid=structuredClone(fc);invalid.features[1].geometry.coordinates=[999,99];ok('Invalid import rejected as a whole',(await api('/api/import-geojson','POST',{map_id:map,collection:invalid},admin)).status===400);
 response=await api(`/api/data?map_id=${map}`,'GET',undefined,admin);ok('Invalid batch caused no partial writes',response.body.features.length===2);
 const mid=response.body.features[0].id;response=await api('/api/backups','POST',{action:'create',map_id:map},admin);const backup=response.body.id;ok('Manual map backup works',response.status===200&&response.body.item_count===2);
 ok('Soft delete works',(await api(`/api/data?id=${mid}`,'DELETE',undefined,admin)).status===200);response=await api(`/api/data?map_id=${map}`,'GET',undefined,admin);ok('Deleted item retained for recovery',response.body.features.some(f=>f.id===mid&&f.properties.deleted_at));
 ok('Backup restore works',(await api('/api/backups','POST',{action:'restore',map_id:map,id:backup},admin)).status===200);response=await api(`/api/data?map_id=${map}`,'GET',undefined,admin);ok('Restore recovers deleted map features',response.body.features.length===2&&response.body.features.every(f=>!f.properties.deleted_at));
 response=await api('/api/data','GET',undefined,admin);ok('Restoring a second map does not alter original map',response.body.features.length===41);
 ok('Unassessed source metadata editable without invented score',(await api('/api/data?id=src-001','PATCH',{notes:'metadata test'},admin)).status===200);
 ok('Viewer can be disabled',(await api('/api/users?email=viewer%40example.test','DELETE',undefined,admin)).status===200);response=await api('/api/auth/me','GET',undefined,viewer);ok('Disabled user session revoked',response.body.user===null);
 ok('Forged session cannot authenticate',(await api('/api/auth/me','GET',undefined,'risk_session='+'a'.repeat(64))).body.user===null);
 ok('Cross-origin writes rejected',(await api('/api/data','POST',{},admin,{Origin:'https://attacker.example'})).status===403);
 const direct=await fetch(base+'/api/data',{method:'POST',headers:{Cookie:admin,'Content-Type':'application/json'},body:'{}'});ok('Missing-origin writes rejected',direct.status===403);
 ok('Automatic full database backup exists',readdirSync(join(folder,'automatic-backups')).some(n=>n.endsWith('.sqlite')));
 await stop();await start();response=await api('/api/data','GET',undefined,admin);ok('Data and session persist after server restart',response.status===200&&response.body.features.length===41&&response.body.role==='admin');
 response=await api(`/api/data?map_id=${map}`,'GET',undefined,admin);ok('Second map persists after restart',response.body.features.length===2);
 ok('PWA manifest served',(await fetch(base+'/manifest.webmanifest')).ok);const sw=await(await fetch(base+'/sw.js')).text();ok('Service worker built with static assets and excludes API cache',sw.includes('/assets/')&&sw.includes("url.pathname.startsWith('/api/')")&&!sw.includes('__ASSETS__'));
 console.log(`${count} backend and persistence checks passed.`);
 const report={date:new Date().toISOString(),status:'passed',checks:count,results};writeFileSync('docs/backend-test-results.json',JSON.stringify(report,null,2));
 if(process.env.BROWSER_QA==='true'){
  const {createRequire}=await import('node:module');const require=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json');const {chromium,webkit}=require('playwright');
  for(const [name,browserType,options]of [['android-chrome',chromium,{viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1}],['iphone-webkit',webkit,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}]]){
   const browser=await browserType.launch({headless:true});const context=await browser.newContext(options);const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(base);await page.getByRole('button',{name:'فتح الخريطة للمشاهدة'}).waitFor();await page.screenshot({path:`docs/${name}-login.png`});
   await page.locator('input[type=email]').fill(adminEmail);await page.locator('input[type=password]').fill(password);await page.getByRole('button',{name:'تسجيل الدخول',exact:true}).click();await page.getByRole('button',{name:'حفظ للميدان'}).waitFor();await page.screenshot({path:`docs/${name}-dashboard.png`,fullPage:true});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No horizontal overflow');
   await page.getByRole('button',{name:'حفظ للميدان'}).click();await page.getByText('حُفظت نسخة للقراءة على هذا الجهاز لمدة 24 ساعة. صور الأقمار الصناعية تحتاج إنترنت.').waitFor();
   await page.locator('input[aria-label="بحث في الخريطة"]').fill('لا يوجد تطابق');await page.locator('input[aria-label="بحث في الخريطة"]').fill('');
   const controlled=await page.evaluate(async()=>{await navigator.serviceWorker.ready;return Boolean(navigator.serviceWorker.controller)});if(!controlled)await page.reload();
   await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await page.getByText('نسخة محفوظة · للقراءة فقط',{exact:true}).waitFor();await page.screenshot({path:`docs/${name}-offline.png`,fullPage:true});await context.setOffline(false);
   ok(`${name}: responsive login, admin dashboard, offline snapshot`,errors.length===0);await browser.close();
  }
 }
}catch(error){console.error(error);console.error(logs);process.exitCode=1}
finally{if(child?.exitCode===null)await stop();rmSync(folder,{recursive:true,force:true})}
