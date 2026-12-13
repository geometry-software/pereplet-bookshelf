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
export async function applyAppUpdate(updateServiceWorker,needsUpdate,{serviceWorker=navigator.serviceWorker,force=false,reload=()=>window.location.reload()}={}){
 if(needsUpdate){await updateServiceWorker(true);return {status:'updating'};}
 const registration=await serviceWorker?.getRegistration();
 if(!registration){if(force){reload();return {status:'reloading'};}return {status:'not_found'};}
 if(!registration.waiting){await registration.update();await waitForInstall(registration.installing);}
 if(registration.waiting){await updateServiceWorker(true);return {status:'updating'};}
 if(force){reload();return {status:'reloading'};}
 return {status:'not_found'};
}

// Checking never activates a worker or reloads the page. version.json stays outside precache.
export async function checkAppUpdate(currentVersion,{serviceWorker=navigator.serviceWorker,fetcher=fetch,baseURL=import.meta.env.BASE_URL,needsUpdate=false}={}){
 const url=new URL('version.json',new URL(baseURL,window.location.origin));url.searchParams.set('check',String(Date.now()));
 const metadata=fetcher(url.href,{cache:'no-store',signal:AbortSignal.timeout(15000)}).then(async response=>{
  if(!response.ok)throw new Error('Version check failed');
  const result=await response.json();if(!/^\d+\.\d+\.\d+$/.test(result?.version||''))throw new Error('Invalid application version');return result.version;
 });
 const worker=(async()=>{
  const registration=await serviceWorker?.getRegistration();if(!registration)return false;
  await registration.update();await waitForInstall(registration.installing);return Boolean(registration.waiting);
 })();
 let timer,availableVersion,waiting;
 try{[availableVersion,waiting]=await Promise.race([Promise.all([metadata,worker]),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Version check timed out')),20000);})]);}
 finally{clearTimeout(timer);}
 const a=availableVersion.split('.').map(Number),b=currentVersion.split('.').map(Number);
 const difference=a.findIndex((part,index)=>part!==b[index]);
 const newer=difference>=0&&a[difference]>b[difference];
 return {currentVersion,availableVersion,available:Boolean(waiting||needsUpdate||newer)};
}
