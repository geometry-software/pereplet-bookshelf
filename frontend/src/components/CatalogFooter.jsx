import {useEffect,useState,useSyncExternalStore} from 'react';
import Dialog from './Dialog';
import {pwaInstall} from '../lib/pwaInstall';
import Icon from './Icons';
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
 return <><footer className="catalog-footer"><p>pereplet © {new Date().getFullYear()}</p>{!installed&&<button type="button" className="install-app" onClick={install}><Icon name={apple?'apple':android?'android':'install'}/><span>установить приложение</span></button>}</footer>
 {instructions&&<Dialog titleId="install-title" title="Установить приложение" onClose={()=>setInstructions(false)}><p className="install-instructions">{appleMobile?'Safari не позволяет установить приложение кнопкой на сайте. Нажмите «Поделиться» → «На экран Домой» → «Добавить». Переходить на другой сайт не нужно.':apple?'Safari не позволяет установить приложение кнопкой на сайте. Выберите «Файл» → «Добавить в Dock».':'Откройте меню браузера и выберите «Установить приложение» или «Добавить на главный экран». Если такого пункта нет, откройте сайт в браузере с поддержкой установки приложений.'}</p><div className="dialog-actions"><button onClick={()=>setInstructions(false)}>закрыть</button></div></Dialog>}</>;
}
