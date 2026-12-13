import {useEffect,useRef} from 'react';
import DialogHeader from './DialogHeader';
export default function Dialog({titleId,title,children,onClose,busy=false,className='',style,confirmation=false}) {
 const ref=useRef(null),startedOutside=useRef(false);
 useEffect(()=>{
  const el=ref.current,viewport=window.visualViewport;
  const center=()=>{
   const width=viewport?.width??window.innerWidth,height=viewport?.height??window.innerHeight;
   el.style.setProperty('--dialog-center-x',`${(viewport?.offsetLeft??0)+width/2}px`);
   el.style.setProperty('--dialog-center-y',`${(viewport?.offsetTop??0)+height/2}px`);
   el.style.setProperty('--dialog-viewport-width',`${width}px`);
   el.style.setProperty('--dialog-viewport-height',`${height}px`);
  };
  center();el.showModal();el.focus({preventScroll:true});
  window.addEventListener('resize',center);viewport?.addEventListener('resize',center);viewport?.addEventListener('scroll',center);
  return()=>{window.removeEventListener('resize',center);viewport?.removeEventListener('resize',center);viewport?.removeEventListener('scroll',center);el.close();};
 },[]);
 const outside=e=>{const r=e.currentTarget.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
 return <dialog ref={ref} style={style} tabIndex={-1} autoFocus className={`app-dialog${confirmation?' confirmation-dialog':''} ${className}`.trim()} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}
 onPointerDown={e=>{startedOutside.current=e.target===e.currentTarget&&outside(e);}}
 onClick={e=>{if(!busy&&startedOutside.current&&e.target===e.currentTarget&&outside(e))onClose();startedOutside.current=false;}}><DialogHeader {...{titleId,title,busy,onClose}}/>{children}</dialog>;
}
