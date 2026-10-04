import {useEffect,useId,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {ChevronDown,X} from 'lucide-react';
export default function HoverDock({label,children,className='',forceOpen=false}:{label:string;children:ReactNode;className?:string;forceOpen?:boolean}){
 const [hover,setHover]=useState(false),[pinned,setPinned]=useState(false);const id=useId(),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);const open=forceOpen||hover||pinned;
 const close=()=>{setHover(false);setPinned(false)};
 const announce=()=>window.dispatchEvent(new CustomEvent('map:panel-open',{detail:id}));
 useEffect(()=>{const other=(e:Event)=>{if((e as CustomEvent).detail!==id)close()};const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))close()};window.addEventListener('map:panel-open',other);document.addEventListener('pointerdown',outside);return()=>{window.removeEventListener('map:panel-open',other);document.removeEventListener('pointerdown',outside)}},[id]);
 return <div ref={root} className={`hover-dock ${className}`} onPointerEnter={e=>{if(e.pointerType==='mouse'){announce();setHover(true)}}} onPointerLeave={()=>{if(!root.current?.contains(document.activeElement))setHover(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHover(false)}} onKeyDown={e=>{if(e.key==='Escape'&&open&&!forceOpen){close();trigger.current?.focus();e.stopPropagation()}}}>
 <button ref={trigger} className="dock-trigger" aria-expanded={open} aria-controls={id} onClick={()=>{announce();setPinned(!pinned);setHover(false)}}>{label}<ChevronDown size={14}/></button>
 {open&&<div id={id} className="dock-panel"><button className="dock-close" aria-label={`إغلاق ${label}`} onClick={close}><X size={16}/></button>{children}</div>}
 </div>
}
