import DistrictSelect from './DistrictSelect';
import {resolveDistrict} from '../lib/districts';
import InputField from './InputField';
import ValidationNotice from './ValidationNotice';
import {useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {profileTelegramUrl as telegramUrl,telegramContactError} from '../lib/telegramContact';
import Dialog from './Dialog';
import Icon from './Icons';
import LoginLoader from './LoginLoader';

export default function ProfileDialog({profile,districts={items:[]},onClose,onSave,onSignOut,signingOut=false}) {
 const [name,setName]=useState(profile.display_name||'');
 const [telegram,setTelegram]=useState((profile.telegram_url||profile.username||'').replace(/\/$/,'').split('/').at(-1));
 const [district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const [invalidFields,setInvalidFields]=useState({}),[validationNotice,setValidationNotice]=useState(0);
 const clearInvalid=(field,valid)=>{setError('');if(valid)setInvalidFields(current=>({...current,[field]:false}));};
 const changeTelegram=value=>{setTelegram(value);setError('');setInvalidFields(current=>current.telegram?{...current,telegram:telegramContactError(value)}:current);};
 const lock=useRef(false);
 const blocked=busy||signingOut;
 async function logout(){if(await onSignOut?.()===false)setError('Не удалось выйти. Попробуйте ещё раз.');}
 async function submit(event){
  event.preventDefault();if(lock.current)return;
  const cleanTelegram=telegram.trim();setTelegram(cleanTelegram);
  const url=telegramUrl(cleanTelegram);
  const invalid={name:!name.trim()?'введите имя участника':'',telegram:telegramContactError(cleanTelegram),district:!district?'выберите район':'',customDistrict:district==='__other'&&!custom.trim()?'введите название района':''};
  setInvalidFields(invalid);setError('');
  if(Object.values(invalid).some(Boolean)){setValidationNotice(current=>current+1);return;}
  setValidationNotice(0);
  lock.current=true;setBusy(true);setError('');
  try {
   const districtId=await resolveDistrict(district,custom);
   const {data,error}=await supabase.rpc('bookshelf_update_profile',{p_name:name.trim(),p_telegram_url:url,p_district_id:districtId}).single();
   if(error||!data)throw new Error();
   if(district==='__other')await districts.refresh?.();
   await onSave(data);onClose();
  }catch{setError('Не удалось сохранить профиль. Проверьте подключение и попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <><Dialog className="profile-dialog" titleId="profile-title" title="Профиль" busy={blocked} onClose={onClose}>
  
  
  <form onSubmit={submit} noValidate>
   <div className="form-stack">
   <InputField label="Имя участника" id="profile-name" invalid={Boolean(invalidFields.name)} error={invalidFields.name||''} required value={name} onChange={event=>{setName(event.target.value);clearInvalid('name',Boolean(event.target.value.trim()));}} maxLength={120} autoComplete="given-name" disabled={blocked}/>
   <DistrictSelect id="profile-district" items={districts.items} value={district} invalid={Boolean(invalidFields.district)} customInvalid={Boolean(invalidFields.customDistrict)} error={invalidFields.district||''} customError={invalidFields.customDistrict||''} onChange={value=>{setDistrict(value);clearInvalid('district',Boolean(value));}} customTitle={custom} onCustomChange={value=>{setCustom(value);clearInvalid('customDistrict',Boolean(value.trim()));}} disabled={blocked}/>
   <InputField label="Мой Telegram" id="profile-telegram" invalid={Boolean(invalidFields.telegram)} error={invalidFields.telegram||''} action={<a className="secondary telegram-field-action" href={telegramUrl(telegram)||'#'} aria-label="Открыть Telegram" title="Открыть Telegram" aria-disabled={blocked} onClick={event=>{if(blocked){event.preventDefault();return;}setTelegram(telegram.trim());if(!telegramUrl(telegram)){event.preventDefault();setInvalidFields(current=>({...current,telegram:telegramContactError(telegram)}));setValidationNotice(current=>current+1);}}}><Icon name="check"/></a>} required value={telegram} onChange={event=>changeTelegram(event.target.value)} placeholder="username" autoCapitalize="none" autoComplete="off" maxLength={300} disabled={blocked}/>
   </div><p className="registration-note">По этому контакту вам напишут читатели. Он автоматически используется в ваших книгах.</p>
   {error&&<p className="form-error" role="alert">{error}</p>}
   <div className="dialog-actions profile-actions">{onSignOut&&<button type="button" className="profile-logout" disabled={blocked} onClick={logout}><Icon name="logout"/>выйти</button>}<div className="profile-save-actions"><button type="button" className="secondary" disabled={blocked} onClick={onClose}>отмена</button><button disabled={blocked}>сохранить</button></div></div>
  </form>
  {validationNotice>0&&<ValidationNotice key={validationNotice}/>}
 </Dialog><LoginLoader active={busy} label="Сохраняем профиль…"/></>;
}
