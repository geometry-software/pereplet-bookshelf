import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {loaderState} from '../../lib/loaderState';
export default function Snackbar({children,error=false,duration=3000,onClose}){
 const loader=useSyncExternalStore(loaderState.subscribe,loaderState.getSnapshot);
 const [visible,setVisible]=useState(false),[done,setDone]=useState(false);
 const close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
  setVisible(false);if(loader.blocking||done)return;
  const timer=setTimeout(()=>setVisible(true),300);return()=>clearTimeout(timer);
 },[loader,done]);
 useEffect(()=>{
  if(!visible||loader.blocking)return;
  const timer=setTimeout(()=>{setVisible(false);setDone(true);close.current?.();},duration);
  return()=>clearTimeout(timer);
 },[visible,loader.blocking,duration]);
 if(!visible||loader.blocking||done)return null;
 return <div className={`snackbar${error?' snackbar-error':''}`} style={{'--notice-duration':`${duration}ms`}} role={error?'alert':'status'}>{children}</div>;
}
