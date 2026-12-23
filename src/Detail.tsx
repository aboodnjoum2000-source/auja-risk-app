import L from 'leaflet'
import {useMap} from 'react-leaflet'
import {useEffect} from 'react'
const service='https://orthophotos.geomolg.ps/adaptor/rest/services/Orthophotos_WB_2024_15cm_tif_PG1923/MapServer/export'
class Aerial extends L.TileLayer {
 getTileUrl(c:L.Coords){
  const half=20037508.342789244, span=2*half*512/(256*2**c.z)
  const left=c.x*span-half,top=half-c.y*span
  const bbox=[left,top-span,left+span,top].map(v=>v.toFixed(4)).join(',')
  const size=c.z<20?1024:512
  return service+'?bbox='+bbox+'&bboxSR=3857&imageSR=3857&size='+size+','+size+'&format=jpg&f=image'
 }
}
export default function Detail(){
 const map=useMap()
 useEffect(()=>{
  let misses=0,ok=0,loading=false
  const layer=new Aerial(service,{tileSize:512,pane:'tilePane',zIndex:5,updateWhenIdle:true,updateWhenZooming:false,minZoom:15,maxZoom:22,maxNativeZoom:20,keepBuffer:1,bounds:[[31.82,35.23],[32.1,35.58]],className:'auja-detail'})
  const control=new L.Control({position:'bottomright'})
  const tag=L.DomUtil.create('div','detail-source')
  tag.style.cssText='font:11px Arial;direction:rtl;border-radius:5px;color:#143949;background:#fffffff0;margin:0 6px 52px;padding:4px 6px;pointer-events:none'
  control.onAdd=()=>tag
  control.addTo(map)
  const status=()=>{
   const z=map.getZoom()
   tag.textContent=!navigator.onLine?'بلا اتصال · صورة 2026 · 10 م':z<15?'صورة 2026 · كبّر لعرض تفاصيل 2024':loading?'تحميل تفاصيل 2024…':misses?'تغطية ناقصة · تظهر صورة 2026 في الفراغات':ok?'GeoMOLG 2024 · 15 سم'+(z>20?' · تقريب رقمي':''):'تحميل تفاصيل 2024…'
  }
  const zoomIn=()=>{if(map.getZoom()<17)map.setZoom(17)}
  window.addEventListener('auja:detail',zoomIn)
  const refresh=()=>{
   if(navigator.onLine&&!map.hasLayer(layer))layer.addTo(map)
   else if(!navigator.onLine&&map.hasLayer(layer))layer.remove()
   status()
  }
  layer.on('loading',()=>{loading=true;ok=misses=0;status()})
  layer.on('load',()=>{loading=false;status()})
  layer.on('tileload',()=>{ok++;status()})
  layer.on('tileerror',(e:any)=>{e.tile.style.visibility='hidden';misses++;status()})
  map.on('zoomend',status)
  window.addEventListener('online',refresh);window.addEventListener('offline',refresh)
  refresh()
  return ()=>{window.removeEventListener('auja:detail',zoomIn);window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);map.off('zoomend',status);layer.remove();layer.off();control.remove()}
 },[map])
 return null
}
