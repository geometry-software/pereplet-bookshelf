export const APP_UPDATE_REQUEST='pereplet:request-app-update';
export function requestAppUpdate(){window.dispatchEvent(new Event(APP_UPDATE_REQUEST));}
function waitForInstall(worker){
 if(!worker||worker.state==='installed')return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);worker.removeEventListener('statechange',changed);};
  const changed=()=>{if(worker.state==='installed'){cleanup();resolve();}else if(worker.state==='redundant'){cleanup();reject(new Error('Update failed'));}};
  const timer=setTimeout(()=>{cleanup();reject(new Error('Update timed out'));},15000);
  worker.addEventListener('statechange',changed);changed();
 });
}
export async function applyAppUpdate(updateServiceWorker,needsUpdate,{serviceWorker=navigator.serviceWorker}={}){
 if(needsUpdate){await updateServiceWorker(true);return {status:'updating'};}
 const registration=await serviceWorker?.getRegistration();
 if(!registration)return {status:'not_found'};
 if(!registration.waiting){await registration.update();await waitForInstall(registration.installing);}
 if(registration.waiting){await updateServiceWorker(true);return {status:'updating'};}
 return {status:'not_found'};
}
