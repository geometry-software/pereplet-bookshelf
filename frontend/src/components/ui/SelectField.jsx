import FieldError from './FieldError';
import Icon from './Icons';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
export default function SelectField({id,label,options,value,onChange,disabled=false,invalid=false,error='',placeholder='Выберите значение'}) {
 const message=String(error||(invalid?'выберите значение':'')).toLowerCase();
 const [open,setOpen]=useState(false),[active,setActive]=useState(0);
 const root=useRef(null),button=useRef(null),list=useRef(null);
 useLayoutEffect(()=>{
  if(!open)return;
  const menu=list.current;
  const position=()=>{
   const rect=button.current.getBoundingClientRect(),height=window.visualViewport?.height||window.innerHeight;
   const below=height-rect.bottom-10,above=rect.top-10,up=below<160&&above>below;
   const maxHeight=Math.max(60,Math.min(220,up?above:below));
   Object.assign(menu.style,{left:rect.left+'px',width:rect.width+'px',maxHeight:maxHeight+'px',top:(up?Math.max(8,rect.top-Math.min(menu.scrollHeight||220,maxHeight)-5):rect.bottom+5)+'px'});
  };
  menu.showPopover?.();position();
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  return()=>{menu.hidePopover?.();window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);};
 },[open]);
 useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false);};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);},[open]);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 const selected=options.find(option=>option.id===value);
 const choose=index=>{onChange(options[index].id);setOpen(false);button.current?.focus();};
 const show=()=>{setActive(Math.max(0,options.findIndex(option=>option.id===value)));setOpen(true);};
 function keyDown(event){
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();if(!open){show();return;}
   setActive(i=>event.key==='Home'?0:event.key==='End'?options.length-1:Math.max(0,Math.min(options.length-1,i+(event.key==='ArrowDown'?1:-1))));
  }else if(event.key==='Enter'||event.key===' '){event.preventDefault();if(open)choose(active);else show();}
  else if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false);}
  else if(event.key==='Tab')setOpen(false);
 }
 useEffect(()=>{if(open)document.getElementById(`${id}-option-${active}`)?.scrollIntoView?.({block:'nearest'});},[open,active,id]);
 return <div className="select-field" ref={root}><label id={`${id}-label`} htmlFor={id}>{label}</label>
  <button ref={button} id={id} type="button" role="combobox" value={value||''} aria-labelledby={`${id}-label`} aria-haspopup="listbox" aria-invalid={Boolean(invalid||error)} aria-expanded={open} aria-controls={`${id}-options`} aria-activedescendant={open?`${id}-option-${active}`:undefined} disabled={disabled} className={`select-trigger${!selected?' is-placeholder':''}${selected?.kind==='event'?' pickup-event-selected':''}`} onClick={()=>open?setOpen(false):show()} onKeyDown={keyDown}>
   <span id={`${id}-value`}>{selected?.label||placeholder}</span><Icon name="chevronDown"/>
  </button>
  <FieldError id={`${id}-error`} message={message}/>
  {open&&<ul ref={list} popover={typeof HTMLElement.prototype.showPopover==='function'?'manual':undefined} role="listbox" id={`${id}-options`} aria-labelledby={`${id}-label`} className="select-options">{options.map((option,index)=><li key={option.id} id={`${id}-option-${index}`} role="option" aria-selected={option.id===value} className={`${index===active?'active ':''}${option.kind==='event'?'pickup-event-option':option.kind==='other'?'other-district-option':''}`} onPointerMove={()=>setActive(index)} onMouseDown={event=>event.preventDefault()} onClick={()=>choose(index)}>{option.label}</li>)}</ul>}
 </div>;
}
