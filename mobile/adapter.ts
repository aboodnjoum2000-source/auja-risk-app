const engine=new Worker('/engine.js')
let seq=0,requests=new Map(),failure=false
engine.onmessage=e=>{const {id,status,result}=e.data;requests.get(id)?.(new Response(result,{status,headers:{'Content-Type':'application/json'}}));requests.delete(id)}
engine.onerror=()=>{failure=true;for(const resolve of requests.values())resolve(new Response('{}',{status:500}));requests.clear()}
const realFetch=window.fetch.bind(window)
window.fetch=(url,options={})=>{
 if(typeof url!=='string'||!url.startsWith('/api/'))return realFetch(url,options)
 if(failure)return Promise.reject(Error('تعذر تشغيل قاعدة البيانات. حدّث Android System WebView.'))
 return new Promise(resolve=>{let id=++seq;requests.set(id,resolve);engine.postMessage({id,path:url,method:options.method||'GET',body:options.body})})
}
let idle
function reset(){clearTimeout(idle);idle=setTimeout(()=>location.reload(),900000)}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,reset)
reset()
