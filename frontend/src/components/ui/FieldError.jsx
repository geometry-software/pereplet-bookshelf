import {useEffect,useState} from 'react';
export default function FieldError({id,message=''}){
 const [retained,setRetained]=useState(message);
 useEffect(()=>{
  if(message){setRetained(message);return;}
  const timer=setTimeout(()=>setRetained(''),200);return()=>clearTimeout(timer);
 },[message]);
 return <div id={id} className="field-error" data-visible={Boolean(message)} aria-live="polite" aria-hidden={!message||undefined} role={message?'alert':undefined}>{message||retained}</div>;
}
