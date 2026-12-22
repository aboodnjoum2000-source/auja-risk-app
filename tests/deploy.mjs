import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
const folder=mkdtempSync(join(tmpdir(),'auja-test-'));
const email='test@example.org',password=randomUUID(),origin='https://map.example.org';
let child,cookie='';
async function call(path,status=200,body,from=origin){
 const r=await fetch('http://127.0.0.1:17983'+path,{headers:{cookie,origin:from,'content-type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal(r.status,status,path);
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
 return r;
}
async function start(view){
 child=spawn(process.execPath,['server/index.ts'],{env:{...process.env,PORT:'17983',DATA_DIR:folder,NODE_ENV:'production',RAILWAY_PUBLIC_DOMAIN:'map.example.org',ADMIN_EMAIL:email,ADMIN_PASSWORD:password,PUBLIC_VIEWING:view},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('server stopped')})]);
 await call('/health');
}
async function stop(){if(child?.exitCode===null && !child.signalCode){child.kill();await once(child,'exit')}}
try{
 await start('false');
 for(const path of JSON.parse(readFileSync('dist/sw.js','utf8').split('ASSETS=')[1].split(';')[0]))await call(path);
 await call('/api/data',401);
 await call('/api/auth/login',403,{email,password},'https://wrong.example');
 await call('/api/auth/login',200,{email,password});
 const data=await (await call('/api/data')).json();
 assert.equal(data.features.length,40);
 assert.ok(data.permissions.security);
 for(const path of ['incidents','maps','field-context','audit','users','backups'])await call('/api/'+path);
 assert.equal((await (await call('/api/export')).json()).features.length,40);
 const snapshot=await (await call('/api/backups',200,{action:'create'})).json();
 assert.equal(snapshot.item_count,40);
 await call('/api/server-backup',200,{});
 await stop();
 await start('true');
 assert.equal((await (await call('/api/backups')).json()).backups[0].id,snapshot.id);
 await call('/api/auth/logout',200,{});
 cookie='';
 const guest=await (await call('/api/data')).json();
 assert.equal(guest.permissions.write,false);
 assert.equal(guest.features.length,40);
 await call('/api/maps',403,{name:'test'});
 await call('/api/backups',401);
 console.log('PASS: shell, health, auth, 40 records, export, backups, restart, guest');
}finally{await stop();rmSync(folder,{recursive:true,force:true})}
