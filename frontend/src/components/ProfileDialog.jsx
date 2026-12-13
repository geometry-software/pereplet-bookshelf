import DistrictSelect from './DistrictSelect';
import {resolveDistrict} from '../lib/districts';
import InputField from './InputField';
import {useLayoutEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import Dialog from './Dialog';
import Icon from './Icons';
import LoginLoader from './LoginLoader';
import ButtonGroup from './ButtonGroup';
import TelegramProfileField from './TelegramProfileField';
import ApplicationActivity from './ApplicationActivity';
import ApplicationInfoField from './ApplicationInfoField';
import BulkActions from './BulkActions';

export default function ProfileDialog({profile,districts={items:[]},onClose,onSave,onSignOut,signingOut=false,isAdmin=false,onBooksChange}) {
 const [tab,setTab]=useState('profile');
 const profilePanel=useRef(null),[dialogHeight,setDialogHeight]=useState(0);
 useLayoutEffect(()=>{
  if(tab!=='profile'||!profilePanel.current)return;
  const measure=()=>{const dialog=profilePanel.current.closest('dialog');if(dialog){const style=getComputedStyle(dialog),height=dialog.scrollHeight+(parseFloat(style.borderTopWidth)||0)+(parseFloat(style.borderBottomWidth)||0);if(height)setDialogHeight(current=>Math.max(current,height));}};
  measure();const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;observer?.observe(profilePanel.current);return()=>observer?.disconnect();
 },[tab]);
 const [name,setName]=useState(profile.display_name||'');
 const [district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState(profile.custom_district||'');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [invalidFields,setInvalidFields]=useState({});
 const clearInvalid=(field,valid)=>{setError('');if(valid)setInvalidFields(current=>({...current,[field]:false}));};
 const lock=useRef(false);
 const blocked=busy||signingOut;
 async function logout(){if(await onSignOut?.()===false)setError('Не удалось выйти. Попробуйте ещё раз.');}
 async function submit(event){
  event.preventDefault();if(lock.current)return;
  const invalid={name:!name.trim()?'введите имя участника':'',district:!district?'выберите район':'',customDistrict:district==='99'&&!custom.trim()?'введите название района':''};
  setInvalidFields(invalid);setError('');
  if(Object.values(invalid).some(Boolean)){return;}

  lock.current=true;setBusy(true);setError('');
  try {
   const districtId=await resolveDistrict(district,custom);
   const {data,error}=await supabase.rpc('bookshelf_update_member_profile',{p_name:name.trim(),p_district_id:districtId,p_custom_district:districtId==='99'?custom.trim():null}).single();
   if(error||!data)throw new Error();
   if(district==='99')await districts.refresh?.();
   await onSave(data);onClose();
  }catch{setError('Не удалось сохранить профиль. Проверьте подключение и попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <><Dialog style={dialogHeight?{height:`${dialogHeight}px`}:undefined} className="profile-dialog" titleId="profile-title" title="Управление" busy={blocked} onClose={onClose}>


  <ButtonGroup label="Управление" id="management" variant="tabs" showLabels value={tab} onChange={setTab} items={[{id:'profile',label:'профиль',icon:'user',disabled:blocked},{id:'application',label:'приложение',icon:'application',disabled:blocked},...(isAdmin?[{id:'bulk',label:'массовые действия',icon:'settings',disabled:blocked}]:[])]}/>
  <section ref={profilePanel} role="tabpanel" id="management-profile-panel" aria-labelledby="management-profile-tab" hidden={tab!=='profile'} className="management-panel">
   <TelegramProfileField profile={profile}/>
  <form onSubmit={submit} noValidate>
   <div className="form-stack">
   <InputField label="Имя участника" id="profile-name" invalid={Boolean(invalidFields.name)} error={invalidFields.name||''} required value={name} onChange={event=>{setName(event.target.value);clearInvalid('name',Boolean(event.target.value.trim()));}} maxLength={120} autoComplete="given-name" disabled={blocked}/>
   <DistrictSelect id="profile-district" items={districts.items} value={district} invalid={Boolean(invalidFields.district)} customInvalid={Boolean(invalidFields.customDistrict)} error={invalidFields.district||''} customError={invalidFields.customDistrict||''} onChange={value=>{setDistrict(value);clearInvalid('district',Boolean(value));}} customTitle={custom} onCustomChange={value=>{setCustom(value);clearInvalid('customDistrict',Boolean(value.trim()));}} disabled={blocked}/>
   </div>
   {error&&<p className="form-error" role="alert">{error}</p>}
   <div className="dialog-actions profile-actions"><button type="button" className="secondary" disabled={blocked} onClick={onClose}>закрыть</button><div className="profile-save-actions">{onSignOut&&<button type="button" className="profile-logout" disabled={blocked} onClick={logout}><Icon name="logout"/>выйти</button>}<button disabled={blocked}>сохранить</button></div></div>
  </form></section>
  <section hidden={tab!=='application'} role="tabpanel" id="management-application-panel" aria-labelledby="management-application-tab" className="management-panel">
   {tab==='application'&&<ApplicationActivity/>}
   {error&&<p className="form-error" role="alert">{error}</p>}
   <ApplicationInfoField disabled={blocked}/>
   <div className="dialog-actions management-application-actions"><button type="button" className="secondary" disabled={blocked} onClick={onClose}>закрыть</button></div>
  </section>
  {isAdmin&&<section hidden={tab!=='bulk'} role="tabpanel" id="management-bulk-panel" aria-labelledby="management-bulk-tab" className="management-panel">
   {tab==='bulk'&&<BulkActions onBooksChange={onBooksChange}/>}
   <div className="dialog-actions management-application-actions"><button type="button" className="secondary" onClick={onClose}>закрыть</button></div>
  </section>}
 </Dialog><LoginLoader active={busy} label="Сохраняем профиль…"/></>;
}
