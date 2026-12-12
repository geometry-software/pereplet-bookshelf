import {useEffect,useRef,useState} from 'react';
import {BrandIdentity,Footer} from './Brand';
import TelegramRegistration from './TelegramRegistration';
import LoginLoader from './LoginLoader';
export default function LoginScreen({loading,error,visitor,forceCode=false,paused=false,onVerified}) {
 const [verifying,setVerifying]=useState(false);
 const brandRegion=useRef(null);
 useEffect(()=>{
  const region=brandRegion.current,brand=region.querySelector('.brand-identity');let alive=true;
  const fit=()=>{
   if(!alive||!region.clientWidth||!region.clientHeight||!brand.offsetWidth||!brand.offsetHeight)return;
   region.style.setProperty('--brand-scale',String(Math.min(region.clientWidth/brand.offsetWidth,region.clientHeight/brand.offsetHeight)));
  };
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  observer?.observe(region);window.addEventListener('resize',fit);fit();
  document.fonts?.ready.then(fit);
  return()=>{alive=false;observer?.disconnect();window.removeEventListener('resize',fit);};
 },[]);
 return <><section className="auth-screen" aria-labelledby="welcome-title">

  <div className="auth-brand-region" ref={brandRegion}><BrandIdentity titleId="welcome-title"/></div>
  <div className="auth-action-region"><TelegramRegistration {...{visitor,forceCode,paused,onVerified}} loading={loading} error={error} onVerifyingChange={setVerifying}/><Footer/></div>
 </section><LoginLoader active={verifying||loading} verifying={verifying}/></>;
}
