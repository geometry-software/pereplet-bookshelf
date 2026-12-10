import {useLayoutEffect} from 'react';

// Fit the two surrounding phrases to the actual button label after fonts load.
export default function useWelcomeTextAlignment(active) {
 useLayoutEffect(()=>{
  if(!active)return;
  const root=document.getElementById('root');
  if(!root)return;
  const media=window.matchMedia('(max-width: 640px)');
  const adjusted=new Set();let frame=0,alive=true;
  const reset=()=>{for(const element of adjusted)element.style.removeProperty('font-size');adjusted.clear();};
  function update() {
   if(!alive)return;
   reset();if(!media.matches)return;
   const label=root.querySelector('.telegram-button-label');
   const width=label?.getBoundingClientRect().width;
   if(!width)return;
   for(const [selector,size] of [['.welcome-caption-text',18],['.site-credit-text',12]]) {
    const element=root.querySelector(selector);if(!element)continue;
    element.style.fontSize=size+'px';
    const natural=element.getBoundingClientRect().width;
    if(natural)element.style.fontSize=(size*width/natural)+'px';
    adjusted.add(element);
   }
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(update);};
  const changes=new MutationObserver(schedule);changes.observe(root,{childList:true,subtree:true});
  window.addEventListener('resize',schedule);
  document.fonts?.addEventListener?.('loadingdone',schedule);
  document.fonts?.ready?.then(()=>{if(alive)schedule();});
  update();
  return()=>{alive=false;cancelAnimationFrame(frame);changes.disconnect();window.removeEventListener('resize',schedule);document.fonts?.removeEventListener?.('loadingdone',schedule);reset();};
 },[active]);
}
