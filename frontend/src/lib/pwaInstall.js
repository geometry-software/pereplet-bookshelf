// Capture the browser's one-shot event even while authentication is still loading.
let pending=null;
const listeners=new Set();
const publish=()=>listeners.forEach(listener=>listener());
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event;publish();});
window.addEventListener('appinstalled',()=>{pending=null;publish();});
export const pwaInstall={subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},getSnapshot:()=>pending,clear(){pending=null;publish();}};
