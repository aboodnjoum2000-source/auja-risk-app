import L from 'leaflet'
import {useMap} from 'react-leaflet'
import {useEffect} from 'react'
const service='https://orthophotos.geomolg.ps/adaptor/rest/services/Orthophotos_WB_2024_15cm_tif_PG1923/MapServer/export'
class Aerial extends L.TileLayer {
 getTileUrl(c:L.Coords){
  const half=20037508.342789244, span=2*half/2**(c.z-1)
  const left=c.x*span-half,top=half-c.y*span
  const bbox=[left,top-span,left+span,top].map(v=>v.toFixed(4)).join(',')
  const size=c.z>=20||window.devicePixelRatio<=1?512:c.z===19?768:1024
  return service+'?bbox='+bbox+'&bboxSR=3857&imageSR=3857&size='+size+','+size+'&format=jpg&interpolation=RSP_BilinearInterpolation&f=image'
 }
}
export default function Detail(){
 const map=useMap()
 useEffect(()=>{
  const bounds=L.latLngBounds([31.82,35.23],[32.1,35.58])
  const layer=new Aerial(service,{tileSize:512,zIndex:5,updateWhenIdle:true,updateWhenZooming:false,minZoom:14,maxZoom:22,maxNativeZoom:20,keepBuffer:2,bounds,className:'auja-detail'})
  const fallback=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxNativeZoom:18,maxZoom:22,attribution:'Tiles © Esri',className:'auja-overview',zIndex:2,updateWhenZooming:false,updateWhenIdle:true})
  const control=new L.Control({position:'bottomright'})
  const tag=L.DomUtil.create('div','detail-source')
  tag.style.cssText='font:12px Arial;direction:rtl;border-radius:5px;color:#143949;background:#fffffff0;margin:0 6px 52px;padding:4px 6px;pointer-events:none'
  control.onAdd=()=>tag
  control.addTo(map)
  let slow=0
  const available=()=>map.getZoom()>=14&&bounds.intersects(map.getBounds())
  const showFallback=()=>{if(navigator.onLine&&!map.hasLayer(fallback))fallback.addTo(map)}
  const visible=(selector:string)=>{
   const r=map.getContainer().getBoundingClientRect()
   return Array.from(map.getContainer().querySelectorAll<HTMLImageElement>(selector)).filter(i=>{
    const b=i.getBoundingClientRect()
    return b.right>r.left&&b.left<r.right&&b.bottom>r.top&&b.top<r.bottom
   })
  }
  const status=()=>{
   const tiles=visible('.auja-detail img')
   const good=tiles.some(t=>t.naturalWidth>0),missing=tiles.some(t=>t.dataset.failed)
   const alt=visible('.auja-overview img').some(t=>t.naturalWidth>0)
   const z=map.getZoom()
   tag.textContent=!navigator.onLine?(good?'دون اتصال · تفاصيل 2024 المحمّلة':alt?'دون اتصال · آخر صور Esri':'دون اتصال · 22/12/2026 · 10 م'):
    available()&&good?'GeoMOLG 2024 · 15 سم'+(z>20?' · تكبير رقمي':'')+(missing?' · تغطية جزئية':''):
    alt?'Esri · تاريخ غير مؤكّد'+(z<14?' · كبّر للتفاصيل':''):
    missing?'التفاصيل غير متاحة · 22/12/2026 · 10 م':'تحميل الصور…'
  }
  const schedule=()=>{
   clearTimeout(slow)
   if(navigator.onLine){
    if(!available())showFallback()
    else if(layer.isLoading())slow=window.setTimeout(()=>{if(layer.isLoading())showFallback()},3500)
   }
   status()
  }
  const refresh=()=>{
   if(navigator.onLine){
    if(!map.hasLayer(layer))layer.addTo(map)
    else if(visible('.auja-detail img[data-failed]').length)layer.redraw()
   }
   schedule()
  }
  const zoomIn=()=>{if(map.getZoom()<18)map.setZoom(18);refresh()}
  layer.on('loading',schedule).on('load',()=>{if(available()&&bounds.contains(map.getBounds())&&visible('.auja-detail img').length&&visible('.auja-detail img').every(t=>t.naturalWidth>0))fallback.remove();status()}).on('tileload',status)
  layer.on('tileerror',(e:any)=>{e.tile.style.visibility='hidden';e.tile.dataset.failed='1';showFallback();status()})
  fallback.on('tileload load tileerror',status)
  map.on('moveend',schedule)
  window.addEventListener('auja:detail',zoomIn)
  window.addEventListener('online',refresh);window.addEventListener('offline',refresh)
  refresh()
  return ()=>{clearTimeout(slow);window.removeEventListener('auja:detail',zoomIn);window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);map.off('moveend',schedule);layer.off();fallback.off();layer.remove();fallback.remove();control.remove()}
 },[map])
 return null
}
