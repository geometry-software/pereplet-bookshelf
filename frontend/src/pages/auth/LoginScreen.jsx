import {useLayoutEffect,useRef,useState} from 'react';
import {BrandIdentity,Footer} from '../../components/shared/Brand';
import TelegramRegistration from './components/TelegramRegistration';
import LoginLoader from '../../components/shared/LoginLoader';
export default function LoginScreen({loading,error,notice,visitor,forceCode=false,paused=false,onVerified}) {
 const [verifying,setVerifying]=useState(false),[codeVisible,setCodeVisible]=useState(false);
 const brandRegion=useRef(null),actions=useRef(null),screen=useRef(null);
 useLayoutEffect(()=>{
  const region=brandRegion.current,brand=region.querySelector('.brand-identity'),viewport=window.visualViewport;let alive=true;
  const fit=()=>{
   if(!alive||!region.clientWidth||!brand.offsetWidth||!brand.offsetHeight)return;
   const body=getComputedStyle(document.body),height=viewport?.height||window.innerHeight;
   const available=Math.max(100,height-(parseFloat(body.paddingTop)||0)-(parseFloat(body.paddingBottom)||0));
   screen.current.style.setProperty('--auth-viewport-height',`${available}px`);
   document.body.style.setProperty('--auth-flow-height',`${available}px`);
   const room=Math.max(24,Math.min(available*(codeVisible ? .24 : .75),available-actions.current.scrollHeight-(codeVisible?32:12)));
   const scale=Math.max(.05,Math.min(region.clientWidth/brand.offsetWidth,room/brand.offsetHeight));
   const rendered=brand.offsetHeight*scale;
   region.style.height=`${codeVisible?rendered:room}px`;
   region.style.setProperty('--brand-scale',String(scale));region.style.setProperty('--brand-rendered-height',`${rendered}px`);
  };
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  observer?.observe(region);observer?.observe(actions.current);window.addEventListener('resize',fit);viewport?.addEventListener('resize',fit);fit();
  document.fonts?.ready.then(fit);
  return()=>{alive=false;document.body.style.removeProperty('--auth-flow-height');observer?.disconnect();window.removeEventListener('resize',fit);viewport?.removeEventListener('resize',fit);};
 },[codeVisible]);
 return <><section ref={screen} className={`auth-screen auth-flow${codeVisible?' has-code':''}`} aria-labelledby="welcome-title">

  <div className="auth-brand-region" ref={brandRegion}><div className="auth-brand-content"><div className="auth-brand-frame"><BrandIdentity titleId="welcome-title"/></div></div></div>
  <div className="auth-action-region" ref={actions}>{notice&&<p className="blocked-access" role="status">{notice}</p>}<TelegramRegistration {...{visitor,forceCode,paused,onVerified}} loading={loading} error={error} onVerifyingChange={setVerifying} onCodeVisibilityChange={setCodeVisible}/><Footer/></div>
 </section><LoginLoader active={verifying||loading} verifying={verifying}/></>;
}
