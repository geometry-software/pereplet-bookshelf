import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import {version} from '../../../../package.json';
import ConfirmationDialog from '../../components/ui/ConfirmationDialog';
import Icon from '../../components/ui/Icons';
import VersionTrack from './VersionTrack';
import {APP_UPDATE_REQUEST,applyAppUpdate,checkAppUpdate} from '../../lib/appUpdate';
import {loaderState} from '../../lib/loaderState';
import {beginAppUpdate,clearAppUpdateAttempt,consumeAppUpdateReceipt} from '../../lib/appUpdateReceipt';
export default function PwaUpdateNotice(){
 const {needRefresh:[needsUpdate,setNeedsUpdate],updateServiceWorker}=useRegisterSW();
 const [requested,setRequested]=useState(false),[phase,setPhase]=useState('intro'),[result,setResult]=useState(null),[error,setError]=useState(''),[report,setReport]=useState(null);
 const [checkingReport,setCheckingReport]=useState(false);
 const lock=useRef(false),generation=useRef(0),startupRead=useRef(false);
 const loader=useSyncExternalStore(loaderState.subscribe,loaderState.getSnapshot);
 const busy=phase==='checking'||phase==='updating';
 useEffect(()=>{
  if(loaderState.getSnapshot().blocking||startupRead.current)return;startupRead.current=true;
  const outcome=consumeAppUpdateReceipt(version);
  if(outcome){setReport(outcome);setCheckingReport(true);setPhase('report');setRequested(true);}
 },[loader.blocking]);
 useEffect(()=>{
  if(!report)return;let alive=true;setCheckingReport(true);
  checkAppUpdate(version,{needsUpdate}).then(found=>{if(alive)setResult(found);}).catch(()=>{if(alive)setResult(null);}).finally(()=>{if(alive)setCheckingReport(false);});
  return()=>{alive=false;};
 },[report,needsUpdate]);
 useEffect(()=>{
  const show=()=>{if(lock.current)return;generation.current++;setError('');setResult(null);setReport(null);setPhase('intro');setRequested(true);};
  window.addEventListener(APP_UPDATE_REQUEST,show);return()=>{generation.current++;window.removeEventListener(APP_UPDATE_REQUEST,show);};
 },[]);
 function close(){if(lock.current)return;generation.current++;setNeedsUpdate(false);setRequested(false);setError('');setResult(null);setReport(null);setPhase('intro');}
 async function confirm(){
  if(lock.current)return;lock.current=true;setError('');const request=generation.current;
  if(phase==='intro'){
   setPhase('checking');
   try{const found=await checkAppUpdate(version,{needsUpdate});if(request===generation.current){setResult(found);setPhase('result');}}
   catch{if(request===generation.current){setError('Не удалось проверить версию. Проверьте подключение и попробуйте ещё раз.');setPhase('intro');}}
   finally{lock.current=false;}
  }else{
   const previousPhase=phase,attempt=beginAppUpdate(version,result?.availableVersion||report?.expectedVersion||version);
   setPhase('updating');
   try{await applyAppUpdate(updateServiceWorker,needsUpdate,{force:true});}
   catch{clearAppUpdateAttempt(attempt);if(request===generation.current){setError('Не удалось обновить. Попробуйте ещё раз.');setPhase(previousPhase);}}
   finally{lock.current=false;}
  }
 }
 if(loader.blocking||(!needsUpdate&&!requested))return null;
 const label=phase==='checking'?'проверяем…':phase==='updating'?'обновляем…':phase==='intro'?'проверить':report?'обновить опять':result?.available?'обновить':'обновить принудительно';
 const unchangedUpdate=Boolean(report&&!report.changed&&report.expectedVersion!==report.actualVersion);
 const dialogTitle=report?(report.changed?'Обновление завершено':unchangedUpdate?'Обновление не завершено':'Приложение перезагружено'):result?(result.available?'Доступно обновление':'Обновление не требуется'):'Обновить приложение';
 const latestInstalled=Boolean(report&&!checkingReport&&result?.available===false&&result?.availableVersion===version);
 return <ConfirmationDialog titleId="app-update-title" title={dialogTitle} onClose={close} busy={busy} className="app-update-dialog standard-padding" onConfirm={confirm} confirmLabel={label} showConfirm={!report||(!checkingReport&&!latestInstalled)} secondaryAction={report?{label:'закрыть',onClick:close}:null}>
  {report?<div className={`app-update-result ${report.changed?'is-success':unchangedUpdate?'is-warning':'is-current'}`} role="status">
   <div className="app-update-state"><Icon name={unchangedUpdate?'info':'check'}/><p>{report.changed?'Обновление завершено. Можно продолжать пользоваться приложением.':unchangedUpdate?'Новая версия не установилась. Попробуйте обновить приложение ещё раз.':'Перезагрузка завершена. Версия приложения осталась прежней.'}</p></div>
   <VersionTrack from={report.fromVersion} to={report.changed?report.actualVersion:unchangedUpdate?report.expectedVersion:null} label={report.changed?'Результат обновления версии':unchangedUpdate?'Установленная и ожидаемая версии':'Установленная версия'}/>
  </div>:!result?<div className="app-update-result is-current">
   <p className="app-update-description">Проверьте наличие новой версии приложения.</p>
   <VersionTrack from={version} label="Установленная версия"/>
  </div>:result.available?<div className="app-update-result is-available" role="status">
   <div className="app-update-state"><Icon name="cloudUpdate"/><p>Доступна новая версия приложения. Нажмите «обновить», чтобы установить её.</p></div>
   <VersionTrack from={result.currentVersion} to={result.availableVersion} label="Обновление версии"/>
   {result.currentVersion===result.availableVersion&&<p className="app-update-build-note">Новая сборка той же версии</p>}
  </div>:<div className="app-update-result is-current" role="status">
   <div className="app-update-state"><Icon name="check"/><p>У вас установлена актуальная версия приложения. Обновление не требуется.</p></div>
   <VersionTrack from={result.currentVersion} label="Установленная версия"/>
  </div>}
  {error&&<p className="form-error" role="alert">{error}</p>}
 </ConfirmationDialog>;
}
