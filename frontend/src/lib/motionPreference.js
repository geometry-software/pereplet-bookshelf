// One fixed policy for the app: follow the device's motion preference.
// Old locally saved overrides are deliberately ignored.
const media=typeof window!=='undefined'?window.matchMedia?.('(prefers-reduced-motion: reduce)'):null;
let snapshot=Object.freeze({reduced:Boolean(media?.matches)});
const listeners=new Set();
function publish(reduced){
 if(typeof document!=='undefined')document.documentElement.dataset.motion=reduced?'reduced':'full';
 if(snapshot.reduced===reduced)return;
 snapshot=Object.freeze({reduced});listeners.forEach(listener=>listener());
}
const systemChange=event=>publish(Boolean(event.matches));
if(media?.addEventListener)media.addEventListener('change',systemChange);else media?.addListener?.(systemChange);
publish(snapshot.reduced);
export const motionPreference={
 subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 getSnapshot:()=>snapshot,
};
export const prefersReducedMotion=()=>snapshot.reduced;
