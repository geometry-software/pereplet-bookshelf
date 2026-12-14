import InputField from '../../../components/ui/InputField';
import {useEffect,useRef,useState} from 'react';
import {createMemberProfile} from '../../../data/members';
import LoginScreen from '../LoginScreen';
import Dialog from '../../../components/ui/Dialog';
import DistrictSelect from '../../../components/shared/DistrictSelect';
import TelegramAvatar from '../../../components/shared/TelegramAvatar';
import LoginLoader from '../../../components/shared/LoginLoader';
import AccountInfoField from '../../../components/shared/AccountInfoField';
export default function ClubRegistration({profile,districts,onComplete,visitor}) {
 const [open,setOpen]=useState(true),[name,setName]=useState(profile.display_name||''),[district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState(profile.custom_district||''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [invalidFields,setInvalidFields]=useState({});
 const saving=useRef(false);
 const alive=useRef(true),delay=useRef(null),finishDelay=useRef(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clearTimeout(delay.current);finishDelay.current?.();};},[]);
 const cancel=()=>setOpen(false);
 async function submit(event) {
  event.preventDefault();if(saving.current)return;
  const invalid={name:!name.trim()?'введите имя участника':'',district:!district?'выберите район':'',customDistrict:district==='99'&&!custom.trim()?'введите название района':''};
  setInvalidFields(invalid);setError('');if(Object.values(invalid).some(Boolean)){return;}
  saving.current=true;setBusy(true);setError('');
  try {
   const data=await createMemberProfile(name,district,custom);
   if(!alive.current)return;
   const pause=new Promise(resolve=>{finishDelay.current=resolve;delay.current=setTimeout(resolve,2000);});
   await Promise.all([pause,Promise.resolve().then(()=>districts.refresh?.()).catch(()=>{})]);
   if(alive.current)onComplete(data);
  } catch {if(alive.current)setError('Не удалось завершить регистрацию. Ваш вход в Telegram сохранён. Попробуйте ещё раз.');}
  finally{saving.current=false;if(alive.current)setBusy(false);}
 }
 return <><LoginScreen visitor={visitor} forceCode paused={open} onVerified={()=>setOpen(true)}/>
  {open&&<Dialog className="club-registration-dialog" titleId="registration-title" title="ура! вы попали в PEREPLET" busy={busy} onClose={cancel}>
   
   <div className="profile-avatar-row"><TelegramAvatar profile={profile} size={92}/></div>
   <form onSubmit={submit} noValidate>
    <div className="form-stack">
    <InputField label="Имя участника" placeholder="Имя участника" id="member-name" error={invalidFields.name||''} value={name} onChange={event=>{setName(event.target.value);if(event.target.value.trim())setInvalidFields(current=>({...current,name:''}));}} maxLength={120} autoComplete="given-name" disabled={busy} required/>
    <div className="field"><DistrictSelect id="home-district" label="Байрру" placeholder="В каком районе вы живете" otherLabel="Другой" customLabel="Другой район" customPlaceholder="Введите название" items={districts.items} value={district} error={invalidFields.district||''} customError={invalidFields.customDistrict||''} onChange={value=>{setDistrict(value);setInvalidFields(current=>({...current,district:'',customDistrict:''}));}} customTitle={custom} onCustomChange={value=>{setCustom(value);if(value.trim())setInvalidFields(current=>({...current,customDistrict:''}));}} disabled={busy||districts.loading}/></div>
    <AccountInfoField/>
    </div>
    {districts.error&&<p className="form-error" role="alert">{districts.error} <button type="button" className="text-button" onClick={districts.refresh}>Повторить</button></p>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={cancel}>закрыть</button><button disabled={busy||districts.loading||Boolean(districts.error)}>{busy?'сохраняем…':'Создать профиль'}</button></div>
   </form>
  </Dialog>}
 <LoginLoader active={busy} label="Создаём профиль…"/></>;
}
