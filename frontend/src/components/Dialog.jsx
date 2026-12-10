import {useEffect,useRef} from 'react';
export default function Dialog({titleId,children,onClose,busy=false,className=''}) {
 const ref=useRef(null),startedOutside=useRef(false);
 useEffect(()=>{const el=ref.current;el.showModal();return()=>el.close();},[]);
 const outside=e=>{const r=e.currentTarget.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
 return <dialog ref={ref} className={className} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}
 onPointerDown={e=>{startedOutside.current=e.target===e.currentTarget&&outside(e);}}
 onClick={e=>{if(!busy&&startedOutside.current&&e.target===e.currentTarget&&outside(e))onClose();startedOutside.current=false;}}>{children}</dialog>;
}
