import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import useMotionPreference from '../hooks/useMotionPreference';

export default function AnimatedDetails({summary,children,className='',defaultOpen=false,open,onOpenChange}){
 const {reduced}=useMotionPreference();
 const [internalOpen,setInternalOpen]=useState(defaultOpen);
 const isExpanded=open??internalOpen;
 const initialOpen=useRef(isExpanded),root=useRef(null),animation=useRef(null),expanded=useRef(isExpanded);
 useEffect(()=>()=>animation.current?.cancel(),[]);
 useLayoutEffect(()=>{
  const el=root.current;
  if(reduced&&animation.current){animation.current.onfinish=null;animation.current.cancel();animation.current=null;el.open=isExpanded;el.style.height='';el.style.overflow='';}
  if(expanded.current===isExpanded)return;
  expanded.current=isExpanded;
  const startHeight=el.getBoundingClientRect().height,startPadding=getComputedStyle(el).padding;
  if(animation.current){animation.current.onfinish=null;animation.current.cancel();}
  if(!el.animate||reduced){animation.current=null;el.open=isExpanded;el.style.height='';el.style.overflow='';return;}
  el.style.height='auto';el.open=isExpanded;
  const endHeight=el.getBoundingClientRect().height,endPadding=getComputedStyle(el).padding;
  el.open=true;el.style.height=startHeight+'px';el.style.overflow='hidden';
  const motion=el.animate([{height:startHeight+'px',padding:startPadding},{height:endHeight+'px',padding:endPadding}],{duration:220,easing:'ease-in-out'});
  animation.current=motion;
  motion.onfinish=()=>{el.open=isExpanded;el.style.height='';el.style.overflow='';animation.current=null;};
 },[isExpanded,reduced]);
 function toggle(event){event.preventDefault();if(open===undefined)setInternalOpen(!isExpanded);onOpenChange?.(!isExpanded);}
 return <details ref={root} className={className} open={initialOpen.current} data-expanded={isExpanded}><summary onClick={toggle} aria-expanded={isExpanded}>{typeof summary==='function'?summary(isExpanded):summary}</summary>{children}</details>;
}
