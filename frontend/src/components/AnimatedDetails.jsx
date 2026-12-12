import {useEffect,useRef,useState} from 'react';

export default function AnimatedDetails({summary,children,className='',defaultOpen=false}){
 const [isExpanded,setIsExpanded]=useState(defaultOpen);
 const root=useRef(null),animation=useRef(null),expanded=useRef(defaultOpen);
 useEffect(()=>()=>animation.current?.cancel(),[]);
 function toggle(event){
  event.preventDefault();
  const el=root.current,next=!expanded.current;
  expanded.current=next;setIsExpanded(next);el.dataset.expanded=String(next);
  const startHeight=el.getBoundingClientRect().height,startPadding=getComputedStyle(el).padding;
  animation.current?.cancel();
  if(!el.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){el.open=next;el.style.height='';el.style.overflow='';return;}
  // Measure both natural states; animate the box while keeping its contents mounted.
  el.style.height='auto';el.open=next;
  const endHeight=el.getBoundingClientRect().height,endPadding=getComputedStyle(el).padding;
  el.open=true;el.style.height=startHeight+'px';el.style.overflow='hidden';
  const motion=el.animate([{height:startHeight+'px',padding:startPadding},{height:endHeight+'px',padding:endPadding}],{duration:220,easing:'ease-in-out'});
  animation.current=motion;
  motion.onfinish=()=>{el.open=next;el.style.height='';el.style.overflow='';animation.current=null;};
 }
 return <details ref={root} className={className} open={defaultOpen} data-expanded={isExpanded}><summary onClick={toggle} aria-expanded={isExpanded}>{typeof summary==='function'?summary(isExpanded):summary}</summary>{children}</details>;
}
