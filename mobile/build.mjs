import * as esbuild from 'esbuild'
import fs from 'node:fs'
import crypto from 'node:crypto'
const read=p=>fs.readFileSync(p,'utf8'),write=(p,s)=>fs.writeFileSync(p,s)
if(!fs.existsSync('sec/code'))write('sec/code',crypto.randomBytes(12).toString('hex'))
const salt=crypto.randomBytes(16),iv=crypto.randomBytes(12)
const cipher=crypto.createCipheriv('aes-256-gcm',crypto.pbkdf2Sync(read('sec/code'),salt,600000,32,'sha256'),iv)
const body=Buffer.concat([cipher.update(read('../data-source/auja-risk-2026-09-30.json')),cipher.final(),cipher.getAuthTag()])
write('assets/seed.json',JSON.stringify({iv:iv.toString('base64'),salt:salt.toString('base64'),body:body.toString('base64')}))
await esbuild.build({entryPoints:['vault.ts'],bundle:true,minify:true,outfile:'assets/engine.js',loader:{'.sql':'text'},external:['fs','path','crypto','node:*'],plugins:[{name:'mobile',setup(b){
 b.onResolve({filter:/^\.\.\/(db|config|auth)\.ts$/},()=>({path:process.cwd()+'/vault.ts'}))
 b.onLoad({filter:/import-original-map\.ts$/},a=>({contents:read(a.path).replace(/import \{ readFileSync \}[^\n]+\nconst sourceMap=[^\n]+/,'import {source} from "../db.ts";').replace('(sourceMap as any)','(source() as any)'),loader:'ts'}))
 b.onLoad({filter:/routes\/users\.ts$/},a=>({contents:read(a.path).replaceAll('hashPassword(password)','await hashPassword(password)').replace('if(!email||email===OWNER_EMAIL)','if(!email||email===OWNER_EMAIL||email===user.email)').replace('email===OWNER_EMAIL)return','email===OWNER_EMAIL||email===user.email)return'),loader:'ts'}))
}}]})
let main=read('../src/main.tsx')
main="import './adapter';\n"+main.replace("import './globals.css';","").replace("import './workspace-v3.css';","").replace("from './risk-workspace'","from './workspace'").replace("function App(){",`function App(){
 const [setup,init]=useState(false),[code,setCode]=useState(''),[again,repeat]=useState(''),[restore,file]=useState('');
 async function activate(e:any){
  e.preventDefault();setError('');
  if(password!==again&&!restore){setError('كلمتا المرور مختلفتان');return}
  setBusy(true)
  try{await request('/api/auth/setup',{code,password,restore});setCode('');setPassword('');repeat('');file('');init(false);setEmail('aboodnjoum2000@gmail.com')}
  catch(err:any){setError(err.message)}finally{setBusy(false)}
 }`).replace("setUser(j.user);","init(j.setup);setUser(j.user);").replace('const online=()=>location.reload()','const online=()=>{}')
main=main.replace('if(user||guest)',`if(setup)return <main className="gate"><div className="gate-card"><img width="64" src="/prcs.png" className="team-logo"/><h1>{restore?'استعادة نسخة الجهاز':'تفعيل خارطة العوجا'}</h1><p className="system-credit">وحدة الحد من المخاطر والكوارث – منطقة العوجا – أريحا والأغوار</p>
 <p className="tiny">{restore?'اكتب عبارة النسخ ثم ادخل بحسابك السابق.':'للمالك فقط • احتفظ بمفتاح التفعيل منفصلًا عن الهاتف.'}</p>
 <form onSubmit={activate}>
 {!restore&&<label className="field-label">مفتاح التفعيل<input type="password" dir="ltr" required value={code} onChange={e=>setCode(e.target.value)} autoComplete="off"/></label>}
 <label className="field-label">{restore?'عبارة النسخ الاحتياطي':'كلمة مرور المالك • 12 حرفًا على الأقل'}<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
 {!restore&&<label className="field-label">تأكيد كلمة المرور<input required type="password" autoComplete="new-password" value={again} onChange={e=>repeat(e.target.value)}/></label>}
 {error&&<p role="alert" className="form-error">{error}</p>}
 <button className="primary-button" disabled={busy}>{busy?'جارٍ التجهيز…':restore?'استعادة':'تفعيل الجهاز'}</button></form>
 {restore?<button className="secondary-button" onClick={()=>file('')}>رجوع</button>:<label className="secondary-button">استعادة ملف نسخة مشفّرة<input hidden type="file" onChange={async e=>{let f=e.target.files?.[0];if(f){if(f.size>40000000){setError('الملف كبير جدًا');return}file(await f.text());setPassword('');setError('')}}}/></label>}</div></main>
 if(user||guest)`)
main=main.replace(/<p className="tiny">التعديل حسب الدور.*?<\/div><\/main>/,'<p className="tiny">حسابات هذا الجهاز فقط • تُقفل الجلسة بعد 15 دقيقة من الخمول.</p></div></main>').replace('تعذّر الاتصال بالخادم','تعذر تشغيل التطبيق').replace('تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجددًا.','تعذر تشغيل التطبيق. حدّث Android System WebView.')
main=main.slice(0,main.indexOf('  const [saved,setSaved]'))+`
 const [backup,setBackup]=useState(false);
 const copy=async(e:any)=>{e.preventDefault();if(password!==confirmPassword){setMessage('العبارتان مختلفتان');return}setBusy(true);try{
 const copy=await request('/api/full',{password});window.Auja.save('auja-backup.json',JSON.stringify(copy));setPassword('');setConfirmPassword('');setBackup(false);setMessage('اختر مكانًا آمنًا خارج التطبيق لحفظ الملف.')
 }catch(e:any){setMessage(e.message)}finally{setBusy(false)}}
 `+main.slice(main.indexOf('  const change=async'),main.indexOf('  return <div className={`device-tools'))+`
 return <div className="device-tools"><p>حفظ محلي مشفّر • لا توجد مزامنة بين الأجهزة</p>
 <button className="secondary-button" onClick={()=>{setPasswordDialog(true);setMessage('')}}>تغيير كلمة المرور</button>
 {user.email==='aboodnjoum2000@gmail.com'&&<button className="secondary-button" onClick={()=>{setBackup(true);setMessage('')}}>نسخة جهاز مشفّرة</button>}
 {backup&&<div className="modal-backdrop"><form className="app-dialog" onSubmit={copy}><h2>نسخة كاملة</h2><p>احفظ عبارة النسخ منفصلة لاستعادة الحسابات والسجلات على جهاز جديد.</p>
 <label className="field-label">عبارة النسخ • 12 حرفًا على الأقل<input required type="password" minLength={12} maxLength={128} onChange={e=>setPassword(e.target.value)}/></label>
 <label className="field-label">التأكيد<input required type="password" onChange={e=>setConfirmPassword(e.target.value)}/></label>
 <p>{message}</p><button className="primary-button" disabled={busy}>حفظ ملف</button><button type="button" className="secondary-button" onClick={()=>{setBackup(false);setPassword('');setConfirmPassword('')}}>إلغاء</button></form></div>}
 `+main.slice(main.indexOf('{message&&<p className="device-help"')).replace(/if\('serviceWorker'.*\n/,'')
write('main.tsx',main)
let workspace=read('../src/risk-workspace.tsx')
 .replace(/  useEffect\(\(\)=>\{\s+if\(!role\|\|offlineMode\)return[\s\S]*?loadContexts,loadIncidents\]\)/,'')
 .replace(/from (["'])\.\//g,'from $1../src/')
 .replace(/if\(navigator.userAgent.includes\('AujaAndroid\/'.*?toast\('تم تصدير البيانات المصرح بها'\)/,`if(confirm("ملف GeoJSON غير مشفّر. هل تريد حفظه؟"))window.Auja.save("auja-risk.geojson",JSON.stringify(fc))`)
if(workspace.includes('/api/status')||!workspace.includes('Auja.save'))throw Error('device adaptation failed')
write('workspace.tsx',workspace.replace('"متصل"','"محلي"'))
await esbuild.build({entryPoints:['main.tsx'],bundle:true,jsx:'automatic',minify:true,outfile:'assets/mobile.js',loader:{'.png':'dataurl'},define:{'process.env.NODE_ENV':'"production"'}})
for(let f of ['prcs.png','auja-20261222.jpg'])fs.copyFileSync('../public/'+f,'assets/'+f)
fs.copyFileSync('../dist/assets/'+fs.readdirSync('../dist/assets').find(f=>f.endsWith('.css')),'assets/app.css')
write('assets/index.html',`<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self' 'wasm-unsafe-eval';style-src 'self' 'unsafe-inline';img-src 'self' data: blob: https://orthophotos.geomolg.ps https://server.arcgisonline.com https://*.tile.openstreetmap.org;connect-src 'self';worker-src 'self';base-uri 'none';form-action 'none'"><title>خارطة العوجا</title><link rel="stylesheet" href="/app.css"><style>.gate{height:100dvh;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}.gate-card{margin:auto;flex-shrink:0}.gate-card label.secondary-button{display:block;margin-top:14px}.gate-card input{font-size:16px}.device-tools button{margin:4px}.workspace-v3 .base-dock .base-switch{display:grid!important;grid-template-columns:1fr 1fr;gap:4px;width:100%}.workspace-v3 .base-switch button{font-size:12px;min-height:42px;padding:4px;white-space:normal}.workspace-v3 .base-dock .dock-panel{padding-top:40px}.leaflet-tile.auja-detail{border:0}</style><body><div id="root">جارٍ تشغيل خارطة العوجا…</div><script src="/mobile.js"></script></body></html>`)
