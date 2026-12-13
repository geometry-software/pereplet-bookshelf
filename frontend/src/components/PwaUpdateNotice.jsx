import {useEffect,useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import ConfirmationDialog from './ConfirmationDialog';
import {APP_UPDATE_REQUEST,applyAppUpdate} from '../lib/appUpdate';
export default function PwaUpdateNotice(){
 const {needRefresh:[needsUpdate,setNeedsUpdate],updateServiceWorker}=useRegisterSW();
 const [requested,setRequested]=useState(false),[updating,setUpdating]=useState(false),[error,setError]=useState(''),[notFound,setNotFound]=useState(false);
 useEffect(()=>{
  const show=()=>{setError('');setNotFound(false);setRequested(true);};
  window.addEventListener(APP_UPDATE_REQUEST,show);return()=>window.removeEventListener(APP_UPDATE_REQUEST,show);
 },[]);
 useEffect(()=>{if(needsUpdate)setNotFound(false);},[needsUpdate]);
 function close(){if(updating)return;setNeedsUpdate(false);setRequested(false);setError('');setNotFound(false);}
 async function update(){
  if(updating)return;setUpdating(true);setError('');
  try{const result=await applyAppUpdate(updateServiceWorker,needsUpdate);if(result?.status==='not_found'){setNotFound(true);setUpdating(false);}}
  catch{setError('Не удалось обновить. Попробуйте ещё раз.');setUpdating(false);}
 }
 if(!needsUpdate&&!requested)return null;
 return <ConfirmationDialog titleId="app-update-title" title="Обновить приложение" onClose={close} busy={updating} className="app-update-dialog" onConfirm={update} confirmLabel={updating?'обновляем…':'обновить'} showClose={notFound} showConfirm={!notFound}>
  {notFound?<p className="app-update-warning" role="status">Новая версия не найдена.</p>:<p className="app-update-description">{needsUpdate?'Доступна новая версия приложения.':'Проверим наличие новой версии и обновим приложение.'}</p>}
  {error&&<p className="form-error" role="alert">{error}</p>}

 </ConfirmationDialog>;
}
