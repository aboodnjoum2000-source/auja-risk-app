"use client";
import { useEffect, useMemo, useRef } from "react";
import { CircleMarker, GeoJSON, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type F={id:string;kind:string;name:string;risk_level:string;geometry:any;category:string;subtype:string};
function Controls(){const map=useMap();useEffect(()=>{const plus=()=>map.zoomIn(),minus=()=>map.zoomOut();window.addEventListener("map:zoom-in",plus);window.addEventListener("map:zoom-out",minus);const locate=()=>{if(!navigator.geolocation){alert("تحديد الموقع غير متاح على هذا الجهاز");return}navigator.geolocation.getCurrentPosition(p=>{const coords:[number,number]=[p.coords.latitude,p.coords.longitude];map.setView(coords,16);L.circle(coords,{radius:p.coords.accuracy,color:"#247cd1",fillOpacity:.12}).addTo(map);L.circleMarker(coords,{radius:6,color:"white",fillColor:"#247cd1",fillOpacity:1}).addTo(map)},()=>alert("تعذر تحديد موقعك. فعّل إذن الموقع وحاول مجددًا."),{enableHighAccuracy:true,timeout:15000})};window.addEventListener("map:locate",locate);return()=>{window.removeEventListener("map:zoom-in",plus);window.removeEventListener("map:zoom-out",minus);window.removeEventListener("map:locate",locate)}},[map]);return null}
function Focus({features,selected}:{features:F[];selected:string|null}){const map=useMap();const fitted=useRef(false);useEffect(()=>{const list=selected?features.filter(f=>f.id===selected):features;if(!list.length||(!selected&&fitted.current))return;try{const collection={type:"FeatureCollection",features:list.map(f=>({type:"Feature",geometry:f.geometry,properties:{}}))};const bounds=L.geoJSON(collection as any).getBounds();if(bounds.isValid()){map.fitBounds(bounds,{padding:[28,28],maxZoom:selected?17:14});fitted.current=true}}catch{}},[map,features,selected]);return null}
function Clicks({active,onClick}:{active:boolean;onClick:(p:[number,number])=>void}){useMapEvents({click(e){if(active)onClick([e.latlng.lat,e.latlng.lng])}});return null}
export default function RiskMap({features,base,editable,draft,onMapClick,selected,onSelect}:{features:F[];base:string;editable:boolean;draft:any;onMapClick:(p:[number,number])=>void;selected:string|null;onSelect:(f:any)=>void}){
 const points=useMemo(()=>features.filter(f=>f.geometry?.type==="Point"),[features]);const shapes=useMemo(()=>features.filter(f=>f.geometry&&f.geometry.type!=="Point"),[features]);
 const onEach=(f:F,layer:L.Layer)=>{layer.on("click",()=>{if(!editable)onSelect(f)});if("bindTooltip" in layer){const label=document.createElement("span");label.textContent=f.name;(layer as any).bindTooltip(label,{direction:"top",sticky:true})}};
 return <MapContainer center={[31.73,35.46]} zoom={13} minZoom={8} maxZoom={19} scrollWheelZoom className="leaflet-map" zoomControl={false} attributionControl>
  {base==="satellite"?<TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" attribution="Tiles © Esri" maxZoom={19}/>:<TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap contributors" maxZoom={19}/>}
  <Controls/><Focus features={features} selected={selected}/><Clicks active={editable} onClick={onMapClick}/>
  {shapes.map(f=><GeoJSON key={f.id+JSON.stringify(f.geometry)+String(editable)} data={f.geometry as any} style={()=>({color:f.kind==="AREA"?(f.risk_level==="مرتفع"?"#e14c4c":f.risk_level==="متوسط"?"#e0a634":f.risk_level==="منخفض"?"#379b75":"#899aa6"):"#4d83c5",weight:selected===f.id?4:2,fillOpacity:f.kind==="AREA"?.22:.08,dashArray:f.kind==="LINE"?"":""})} onEachFeature={(_geo,layer)=>onEach(f,layer)}/>)}
  {points.map(f=><CircleMarker key={f.id} center={[f.geometry.coordinates[1],f.geometry.coordinates[0]]} radius={selected===f.id?9:7} pathOptions={{color:"#fff",weight:2,fillColor:f.kind==="RESOURCE"?"#7665b1":"#3c83c2",fillOpacity:1}} eventHandlers={{click:()=>{if(!editable)onSelect(f)}}}/>)}
  {draft?.type==="Point"&&<CircleMarker center={[draft.coordinates[1],draft.coordinates[0]]} radius={8} pathOptions={{color:"#fff",weight:2,fillColor:"#12a18e",fillOpacity:1}}/>}
  {draft?.type==="LineString"&&draft.coordinates.length>0&&<GeoJSON key={JSON.stringify(draft)} data={draft as any} style={{color:"#12a18e",weight:3,dashArray:"6 5"}}/>}
  {draft?.type==="Polygon"&&draft.coordinates?.[0]?.length>0&&<GeoJSON key={JSON.stringify(draft)} data={draft as any} style={{color:"#12a18e",weight:2,fillColor:"#12a18e",fillOpacity:.14,dashArray:"5 4"}}/>}
 </MapContainer>
}
