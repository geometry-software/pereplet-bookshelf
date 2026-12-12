import {useEffect,useId,useRef,useState} from 'react';
import {APPLICATION_ACTIVITY_TYPES} from '../lib/applicationActivity';
import Icon from './Icons';
import AnchoredPopover from './AnchoredPopover';
export default function ActivityInfo(){
 const [open,setOpen]=useState(false),[pinned,setPinned]=useState(false);
 const id=useId(),button=useRef(null),timer=useRef(null);
 const show=()=>{clearTimeout(timer.current);setOpen(true);};
 const leave=()=>{if(!pinned)timer.current=setTimeout(()=>setOpen(false),120);};
 const dismiss=()=>{clearTimeout(timer.current);setOpen(false);setPinned(false);};
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 return <><button ref={button} type="button" className={`activity-info-button${open?' is-active':''}`} aria-label="Виды активности" aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onMouseEnter={show} onMouseLeave={leave} onFocus={show} onBlur={leave} onClick={()=>{clearTimeout(timer.current);setPinned(!pinned);setOpen(!pinned);}}><Icon name="info"/></button>
 {open&&<AnchoredPopover anchorRef={button} id={id} title="Виды активности" className="activity-info-popover" onClose={dismiss} onMouseEnter={()=>clearTimeout(timer.current)} onMouseLeave={leave}><ul>{APPLICATION_ACTIVITY_TYPES.map(type=><li key={type.id} className={`tone-${type.tone}`}>{type.label}</li>)}</ul></AnchoredPopover>}</>;
}
