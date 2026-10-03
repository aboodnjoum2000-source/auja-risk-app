import {useId,useState} from 'react';
import type {ReactNode} from 'react';
import {ChevronDown,X} from 'lucide-react';
export default function HoverDock({label,children,className='',forceOpen=false}:{label:string;children:ReactNode;className?:string;forceOpen?:boolean}){
 const [hover,setHover]=useState(false),[pinned,setPinned]=useState(false);const id=useId();const open=forceOpen||hover||pinned;
 return <div className={`hover-dock ${className}`} onPointerEnter={e=>{if(e.pointerType==='mouse')setHover(true)}} onPointerLeave={()=>setHover(false)} onKeyDown={e=>{if(e.key==='Escape'){setHover(false);setPinned(false);e.stopPropagation()}}}>
 <button className="dock-trigger" aria-expanded={open} aria-controls={id} onClick={()=>{setPinned(!pinned);setHover(false)}}>{label}<ChevronDown size={14}/></button>
 {open&&<div id={id} className="dock-panel"><button className="dock-close" aria-label={`إغلاق ${label}`} onClick={()=>{setPinned(false);setHover(false)}}><X size={16}/></button>{children}</div>}
 </div>
}
