import InputField from './InputField';
import {recordRegistrationActivity} from '../lib/registrationActivity';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {resolveDistrict} from '../lib/districts';
import LoginScreen from './LoginScreen';
import Dialog from './Dialog';
import DistrictSelect from './DistrictSelect';
import ValidationNotice from './ValidationNotice';
export default function ClubRegistration({profile,districts,onComplete,visitor}) {
 const [open,setOpen]=useState(true),[name,setName]=useState(profile.display_name||''),[district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [invalidFields,setInvalidFields]=useState({}),[validationNotice,setValidationNotice]=useState(0);
 const saving=useRef(false);
 useEffect(()=>{if(open)void recordRegistrationActivity('registration_opened').catch(()=>{});},[open]);
 const cancel=()=>{void recordRegistrationActivity('registration_cancelled').catch(()=>{});setOpen(false);};
 async function submit(event) {
  event.preventDefault();if(saving.current)return;
  void recordRegistrationActivity('registration_submitted').catch(()=>{});
  const invalid={name:!name.trim()?'введите имя участника':'',district:!district?'выберите район':'',customDistrict:district==='__other'&&!custom.trim()?'введите название района':''};
  setInvalidFields(invalid);setError('');if(Object.values(invalid).some(Boolean)){setValidationNotice(value=>value+1);return;}setValidationNotice(0);
  saving.current=true;setBusy(true);setError('');
  try {
   const id=await resolveDistrict(district,custom);
   const {data,error}=await supabase.rpc('bookshelf_complete_registration',{p_name:name.trim(),p_district_id:id}).single();
   if(error||!data?.registration_completed_at)throw new Error();
   await districts.refresh();onComplete(data);
  } catch {setError('Не удалось завершить регистрацию. Ваш вход в Telegram сохранён. Попробуйте ещё раз.');}
  finally{saving.current=false;setBusy(false);}
 }
 return <><LoginScreen visitor={visitor} forceCode paused={open} onVerified={()=>setOpen(true)}/>
  {open&&<Dialog titleId="registration-title" title="ура! вы попали в PEREPLET" busy={busy} onClose={cancel}>
   
   <p className="registration-note">Введите имя и район, чтобы завершить регистрацию в PEREPLET BOOKSHELF.</p>
   <form onSubmit={submit} noValidate>
    <div className="form-stack">
    <InputField label="Ваше имя" id="member-name" error={invalidFields.name||''} value={name} onChange={event=>{setName(event.target.value);if(event.target.value.trim())setInvalidFields(current=>({...current,name:''}));}} maxLength={120} autoComplete="given-name" disabled={busy} required/>
    <div className="field"><DistrictSelect id="home-district" items={districts.items} value={district} error={invalidFields.district||''} customError={invalidFields.customDistrict||''} onChange={value=>{setDistrict(value);setInvalidFields(current=>({...current,district:'',customDistrict:''}));}} customTitle={custom} onCustomChange={value=>{setCustom(value);if(value.trim())setInvalidFields(current=>({...current,customDistrict:''}));}} disabled={busy||districts.loading}/></div>
    </div>
    {districts.error&&<p className="form-error" role="alert">{districts.error} <button type="button" className="text-button" onClick={districts.refresh}>Повторить</button></p>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={cancel}>отмена</button><button disabled={busy||districts.loading||Boolean(districts.error)}>{busy?'сохраняем…':'Завершить регистрацию'}</button></div>
   </form>
   {validationNotice>0&&<ValidationNotice key={validationNotice}/>}
  </Dialog>}
 </>;
}
