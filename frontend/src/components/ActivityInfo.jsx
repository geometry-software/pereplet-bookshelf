import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {APPLICATION_ACTIVITY_TYPES} from '../lib/applicationActivity';
import Icon from './Icons';
export default function ActivityInfo(){
 const [open,setOpen]=useState(false),[pinned,setPinned]=useState(false);
 const id=useId(),button=useRef(null),panel=useRef(null),timer=useRef(null);
 const show=()=>{clearTimeout(timer.current);setOpen(true);};
 const close=()=>{if(!pinned)timer.current=setTimeout(()=>setOpen(false),120);};
 useLayoutEffect(()=>{
  if(!open)return;const node=panel.current;
  node.showPopover?.();const rect=button.current.getBoundingClientRect(),width=Math.min(280,window.innerWidth-32);
  node.style.left=Math.max(16,Math.min(rect.left,window.innerWidth-width-16))+'px';
  node.style.top=Math.max(16,Math.min(rect.bottom+6,window.innerHeight-node.getBoundingClientRect().height-16))+'px';
  return()=>node.hidePopover?.();
 },[open]);
 useEffect(()=>{
  if(!open)return;const dismiss=event=>{if(event.type==='keydown'&&event.key!=='Escape')return;if(event.type==='pointerdown'&&(button.current?.contains(event.target)||panel.current?.contains(event.target)))return;setPinned(false);setOpen(false);};
  document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',dismiss);
  return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',dismiss);};
 },[open]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 return <><button ref={button} type="button" className={`activity-info-button${open?' is-active':''}`} aria-label="Виды активности" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onMouseEnter={show} onMouseLeave={close} onFocus={show} onBlur={close} onClick={()=>{clearTimeout(timer.current);setPinned(!pinned);setOpen(!pinned);}}><Icon name="info"/></button>
 {open&&<div ref={panel} id={id} role="dialog" aria-label="Виды активности" className="activity-info-popover" popover={typeof HTMLElement.prototype.showPopover==='function'?'manual':undefined} onMouseEnter={()=>clearTimeout(timer.current)} onMouseLeave={close}><strong>Виды активности</strong><ul>{APPLICATION_ACTIVITY_TYPES.map(type=><li key={type.id} className={`tone-${type.tone}`}>{type.label}</li>)}</ul></div>}</>;
}
