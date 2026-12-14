import DistrictSelect from '../../components/shared/DistrictSelect';
import InputField from '../../components/ui/InputField';
import {useLayoutEffect,useRef,useState} from 'react';
import {saveMemberProfile} from '../../data/members';
import Dialog from '../../components/ui/Dialog';
import Icon from '../../components/ui/Icons';
import LoginLoader from '../../components/shared/LoginLoader';
import ButtonGroup from '../../components/ui/ButtonGroup';
import TelegramProfileField from '../../components/shared/TelegramProfileField';
import ApplicationActivity from './components/ApplicationActivity';
import ApplicationInfoField from './components/ApplicationInfoField';
import BulkActions from './components/BulkActions';
import ParticipantDirectory from './components/ParticipantDirectory';
import AccountInfoField from '../../components/shared/AccountInfoField';

export default function ProfileDialog({profile,books=[],districts={items:[]},onClose,onSave,onSignOut,signingOut=false,isAdmin=false,onBooksChange}) {
 const [tab,setTab]=useState('profile'),[diagnosticSection,setDiagnosticSection]=useState('activity');
 const profilePanel=useRef(null),diagnosticsPanel=useRef(null),[dialogHeight,setDialogHeight]=useState(0);
 const [name,setName]=useState(profile.display_name||'');
 const [district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState(profile.custom_district||'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [invalidFields,setInvalidFields]=useState({});
 const clearInvalid=(field,valid)=>{setError('');if(valid)setInvalidFields(current=>({...current,[field]:false}));};
 const lock=useRef(false);
 const blocked=busy||signingOut;
 // Measure the natural profile, without feeding the previous fixed height back into it.
 useLayoutEffect(()=>{
  if(tab!=='profile'||!profilePanel.current)return;
  const panel=profilePanel.current,dialog=panel.closest('dialog');
  const measure=()=>{
   const previous=dialog.style.height,previousFlex=panel.style.flex;
   panel.style.flex='0 0 auto';dialog.style.height='auto';
   const style=getComputedStyle(dialog),height=Math.ceil(dialog.scrollHeight+(parseFloat(style.borderTopWidth)||0)+(parseFloat(style.borderBottomWidth)||0));
   dialog.style.height=previous;panel.style.flex=previousFlex;if(height)setDialogHeight(height);
  };
  measure();const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  observer?.observe(panel);for(const child of panel.children)observer?.observe(child);
  window.addEventListener('resize',measure);
  return()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
 },[tab,district,error]);
 useLayoutEffect(()=>{
  if(tab!=='participants'||!diagnosticsPanel.current)return;
  const panel=diagnosticsPanel.current,activity=panel.querySelector('.application-activity');
  const content=activity?.querySelector('.member-accordion-content'),details=activity?.querySelector('details'),footer=panel.querySelector('.dialog-actions');
  if(!content||!details)return;
  const measure=()=>{
   if(!details.open||details.dataset.expanded==='false')return;
   const panelRect=panel.getBoundingClientRect();if(!panelRect.height)return;
   const style=getComputedStyle(details),bottomInset=(parseFloat(style.paddingBottom)||0)+(parseFloat(style.borderBottomWidth)||0);
   const following=[...panel.children].filter(child=>activity.compareDocumentPosition(child)&Node.DOCUMENT_POSITION_FOLLOWING).reduce((sum,child)=>sum+child.getBoundingClientRect().height+(parseFloat(getComputedStyle(child).marginTop)||0),0);
   const available=Math.max(0,Math.floor(panelRect.bottom-following-(footer?.getBoundingClientRect().height||0)-content.getBoundingClientRect().top-bottomInset));
   activity.style.setProperty('--activity-scroll-height',available+'px');
  };
  measure();const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  observer?.observe(panel);observer?.observe(details);if(footer)observer?.observe(footer);
  for(const child of panel.children)observer?.observe(child);
  const mutations=new MutationObserver(measure);mutations.observe(details,{attributes:true,attributeFilter:['open','data-expanded']});
  window.addEventListener('resize',measure);
  return()=>{observer?.disconnect();mutations.disconnect();window.removeEventListener('resize',measure);};
 },[tab,dialogHeight,diagnosticSection]);
 async function logout(){if(await onSignOut?.()===false)setError('Не удалось выйти. Попробуйте ещё раз.');}
 async function submit(event){
  event.preventDefault();if(lock.current)return;
  const invalid={name:!name.trim()?'введите имя участника':'',district:!district?'выберите район':'',customDistrict:district==='99'&&!custom.trim()?'введите название района':''};
  setInvalidFields(invalid);setError('');
  if(Object.values(invalid).some(Boolean)){return;}

  lock.current=true;setBusy(true);setError('');
  try {
   const data=await saveMemberProfile(name,district,custom);
   if(district==='99')await districts.refresh?.();
   await onSave(data);onClose();
  }catch{setError('Не удалось сохранить профиль. Проверьте подключение и попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <><Dialog style={dialogHeight?{height:`${dialogHeight}px`}:undefined} className="profile-dialog" titleId="profile-title" title="Управление" busy={blocked} onClose={onClose}>


  <ButtonGroup label="Управление" id="management" variant="tabs" showLabels value={tab} onChange={setTab} items={[{id:'profile',label:'профиль',icon:'smile',disabled:blocked},{id:'participants',label:'участники',icon:'users',disabled:blocked},...(isAdmin?[{id:'bulk',label:'действия',icon:'check',disabled:blocked}]:[])]}/>
  <section ref={profilePanel} role="tabpanel" id="management-profile-panel" aria-labelledby="management-profile-tab" hidden={tab!=='profile'} className="management-panel">
   <TelegramProfileField profile={profile}/>
  <form onSubmit={submit} noValidate>
   <div className="form-stack">
   <InputField label="Имя участника клуба" id="profile-name" invalid={Boolean(invalidFields.name)} error={invalidFields.name||''} required value={name} onChange={event=>{setName(event.target.value);clearInvalid('name',Boolean(event.target.value.trim()));}} maxLength={120} autoComplete="given-name" disabled={blocked}/>
   <DistrictSelect id="profile-district" label="Байрру" placeholder="В каком районе вы живете" otherLabel="Другой" customLabel="Другой район" customPlaceholder="Введите название" items={districts.items} value={district} invalid={Boolean(invalidFields.district)} customInvalid={Boolean(invalidFields.customDistrict)} error={invalidFields.district||''} customError={invalidFields.customDistrict||''} onChange={value=>{setDistrict(value);clearInvalid('district',Boolean(value));}} customTitle={custom} onCustomChange={value=>{setCustom(value);clearInvalid('customDistrict',Boolean(value.trim()));}} disabled={blocked}/>
   </div>
   {error&&<p className="form-error" role="alert">{error}</p>}
   <ApplicationInfoField disabled={blocked}/>
   <div className="dialog-actions profile-actions">{onSignOut&&<button type="button" className="profile-logout" disabled={blocked} onClick={logout}><Icon name="logout"/>выйти</button>}<div className="profile-save-actions"><button disabled={blocked}>сохранить</button></div></div>
  </form></section>
  <section ref={diagnosticsPanel} hidden={tab!=='participants'} role="tabpanel" id="management-participants-panel" aria-labelledby="management-participants-tab" className="management-panel">
   {error&&<p className="form-error" role="alert">{error}</p>}
   {tab==='participants'&&<ApplicationActivity open={diagnosticSection==='activity'} onOpenChange={open=>setDiagnosticSection(open?'activity':null)}/>}
   {tab==='participants'&&<ParticipantDirectory books={books} canView={Boolean(isAdmin||profile.approved_at)} open={diagnosticSection==='directory'} onOpenChange={open=>setDiagnosticSection(open?'directory':null)}/>}
   <AccountInfoField open={diagnosticSection==='privacy'} onOpenChange={open=>setDiagnosticSection(open?'privacy':null)}/>
  </section>
  {isAdmin&&<section hidden={tab!=='bulk'} role="tabpanel" id="management-bulk-panel" aria-labelledby="management-bulk-tab" className="management-panel">
   {tab==='bulk'&&<BulkActions onBooksChange={onBooksChange}/>}
  </section>}
 </Dialog><LoginLoader active={busy} label="Сохраняем профиль…"/></>;
}
