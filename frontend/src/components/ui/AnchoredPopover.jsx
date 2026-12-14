import {useId,useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
export default function AnchoredPopover({anchorRef,title,children,onClose,className='',role='dialog',id:providedId,onMouseEnter,onMouseLeave,maxHeight=Infinity}){
 const generated=useId(),id=providedId||generated,panel=useRef(null),close=useRef(onClose);close.current=onClose;
 useLayoutEffect(()=>{
  const node=panel.current,anchor=anchorRef.current;if(!node||!anchor)return;
  const position=()=>{
   const viewport=window.visualViewport,left=viewport?.offsetLeft||0,top=viewport?.offsetTop||0,width=viewport?.width||window.innerWidth,height=viewport?.height||window.innerHeight;
   node.style.width=Math.min(300,width-24)+'px';node.style.maxHeight=Math.min(maxHeight,Math.max(100,height-24))+'px';
   const rect=anchor.getBoundingClientRect(),box=node.getBoundingClientRect();
   const below=rect.bottom+6,y=below+box.height<=top+height-12?below:rect.top-box.height-6;
   node.style.left=Math.max(left+12,Math.min(rect.right-box.width,left+width-box.width-12))+'px';node.style.top=Math.max(top+12,Math.min(y,top+height-box.height-12))+'px';
  };
  try{node.showPopover?.();}catch{}position();
  const dismiss=event=>{
   if(event.type==='keydown'){
    if(event.key!=='Escape')return;event.preventDefault();event.stopPropagation();close.current();if(role==='menu')anchor.focus({preventScroll:true});
   }else if(!anchor.contains(event.target)&&!node.contains(event.target))close.current();
  };
  document.addEventListener('pointerdown',dismiss,true);document.addEventListener('keydown',dismiss,true);
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);window.visualViewport?.addEventListener('resize',position);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(position):null;observer?.observe(node);
  if(role==='menu')node.querySelector('[role=menuitem]:not(:disabled)')?.focus({preventScroll:true});
  return()=>{try{node.hidePopover?.();}catch{}observer?.disconnect();document.removeEventListener('pointerdown',dismiss,true);document.removeEventListener('keydown',dismiss,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position);};
 },[anchorRef,role,maxHeight]);
 function keyboard(event){
  if(role!=='menu')return;
  const items=[...panel.current.querySelectorAll('[role=menuitem]:not(:disabled)')],current=items.indexOf(document.activeElement);
  if(event.key==='Tab'){onClose();return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key)||!items.length)return;
  event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?items.length-1:(current+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[index].focus();
 }
 return createPortal(<div ref={panel} id={id} role={role} aria-labelledby={title?id+'-title':undefined} className={`anchored-popover ${className}`.trim()} popover={typeof HTMLElement.prototype.showPopover==='function'?'manual':undefined} onKeyDown={keyboard} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
  {title&&<div className="popover-title" id={id+'-title'}>{title}</div>}{children}
 </div>,anchorRef.current?.closest('dialog')||document.body);
}
