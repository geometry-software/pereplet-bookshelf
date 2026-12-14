import {useEffect,useState,useSyncExternalStore} from 'react';
import InstallInstructions from '../../../features/pwa/InstallInstructions';
import {pwaInstall} from '../../../lib/pwaInstall';
import Icon from '../../../components/ui/Icons';
import {Copyright} from '../../../components/shared/Brand';
export default function CatalogFooter(){
 const installPrompt=useSyncExternalStore(pwaInstall.subscribe,pwaInstall.getSnapshot);
 const [instructions,setInstructions]=useState(false);
 const [installed,setInstalled]=useState(()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true);
 const apple=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
 const android=/Android/i.test(navigator.userAgent);
 const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
 useEffect(()=>{
  const complete=()=>{setInstalled(true);pwaInstall.clear();setInstructions(false);};
  window.addEventListener('appinstalled',complete);
  return()=>{window.removeEventListener('appinstalled',complete);};
 },[]);
 async function install(){
  if(!installPrompt){setInstructions(true);return;}
  try{await installPrompt.prompt();await installPrompt.userChoice;}catch{setInstructions(true);}
  finally{pwaInstall.clear();}
 }
 return <><footer className="catalog-footer"><p><Copyright/></p>{!installed&&<button type="button" className="install-app" onClick={()=>setInstructions(true)}><Icon name={apple?'apple':android?'android':'install'}/><span>установить приложение</span></button>}</footer>
 {instructions&&<InstallInstructions device={appleMobile?'apple-mobile':apple?'apple-desktop':'android'} onClose={()=>setInstructions(false)} onInstall={installPrompt&&!apple?install:undefined}/>}</>;
}
