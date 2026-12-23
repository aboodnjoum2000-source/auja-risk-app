import {useEffect,useId,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {ChevronDown,X} from 'lucide-react';
export default function HoverDock({label,children,className='',forceOpen=false}:{label:string;children:ReactNode;className?:string;forceOpen?:boolean}){
 const [pinned,setPinned]=useState(false);const id=useId(),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);const open=forceOpen||pinned;
 const close=()=>{setPinned(false)};
 const announce=()=>window.dispatchEvent(new CustomEvent('map:panel-open',{detail:id}));
 useEffect(()=>{const other=(e:Event)=>{if((e as CustomEvent).detail!==id)close()};const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))close()};window.addEventListener('map:panel-open',other);document.addEventListener('pointerdown',outside);return()=>{window.removeEventListener('map:panel-open',other);document.removeEventListener('pointerdown',outside)}},[id]);
 return <div ref={root} className={`hover-dock ${className}`} onKeyDown={e=>{if(e.key==='Escape'&&open&&!forceOpen){close();trigger.current?.focus();e.stopPropagation()}}}>
 <button ref={trigger} className="dock-trigger" aria-expanded={open} aria-controls={id} onClick={()=>{announce();setPinned(!pinned)}}>{label}<ChevronDown size={14}/></button>
 {open&&<div id={id} className="dock-panel" onClick={e=>{if((className==="more-tools-dock"||className==="base-dock")&&(e.target as Element).closest("button"))close()}}><button className="dock-close" aria-label={`إغلاق ${label}`} onClick={close}><X size={16}/></button>{children}</div>}
 </div>
}
