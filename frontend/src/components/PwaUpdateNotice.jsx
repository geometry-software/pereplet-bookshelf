import {useState} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
export default function PwaUpdateNotice(){
 const {needRefresh:[needsUpdate,setNeedsUpdate],updateServiceWorker}=useRegisterSW();
 const [updating,setUpdating]=useState(false),[error,setError]=useState('');
 async function update(){
  setUpdating(true);setError('');
  try{await updateServiceWorker(true);}
  catch{setError('Не удалось обновить. Попробуйте ещё раз.');setUpdating(false);}
 }
 if(!needsUpdate)return null;
 return <aside className="pwa-update" aria-label="Обновление приложения"><p role="status">{error||'Доступна новая версия приложения'}</p><div><button type="button" disabled={updating} onClick={update}>{updating?'обновляем…':'обновить'}</button><button type="button" className="secondary" disabled={updating} onClick={()=>setNeedsUpdate(false)}>позже</button></div></aside>;
}
