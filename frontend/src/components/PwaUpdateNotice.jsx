import {useEffect,useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import Dialog from './Dialog';
import {APP_UPDATE_REQUEST,applyAppUpdate} from '../lib/appUpdate';
export default function PwaUpdateNotice(){
 const {needRefresh:[needsUpdate,setNeedsUpdate],updateServiceWorker}=useRegisterSW();
 const [requested,setRequested]=useState(false),[updating,setUpdating]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  const show=()=>{setError('');setRequested(true);};
  window.addEventListener(APP_UPDATE_REQUEST,show);return()=>window.removeEventListener(APP_UPDATE_REQUEST,show);
 },[]);
 function close(){if(updating)return;setNeedsUpdate(false);setRequested(false);setError('');}
 async function update(){
  if(updating)return;setUpdating(true);setError('');
  try{await applyAppUpdate(updateServiceWorker,needsUpdate);}
  catch{setError('Не удалось обновить. Попробуйте ещё раз.');setUpdating(false);}
 }
 if(!needsUpdate&&!requested)return null;
 return <Dialog titleId="app-update-title" title="Обновить приложение" onClose={close} busy={updating} className="app-update-dialog">
  <p className="app-update-description">{needsUpdate?'Доступна новая версия приложения.':'Проверим наличие новой версии и обновим приложение.'}</p>
  {error&&<p className="form-error" role="alert">{error}</p>}
  <div className="dialog-actions"><button type="button" disabled={updating} onClick={update}>{updating?'обновляем…':'обновить'}</button></div>
 </Dialog>;
}
