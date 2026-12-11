import {useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import {resolveDistrict} from '../lib/districts';
import {BrandIdentity} from './Brand';
import Dialog from './Dialog';
import DistrictSelect from './DistrictSelect';
export default function ClubRegistration({profile,districts,onComplete}) {
 const [open,setOpen]=useState(true),[name,setName]=useState(profile.display_name||''),[district,setDistrict]=useState(profile.district_id||''),[custom,setCustom]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const saving=useRef(false);
 async function submit(event) {
  event.preventDefault();if(saving.current)return;
  if(!name.trim()||!district||(district==='__other'&&!custom.trim())){setError('Введите имя и выберите район.');return;}
  saving.current=true;setBusy(true);setError('');
  try {
   const id=await resolveDistrict(district,custom);
   const {data,error}=await supabase.rpc('bookshelf_complete_registration',{p_name:name.trim(),p_district_id:id}).single();
   if(error||!data?.registration_completed_at)throw new Error();
   await districts.refresh();onComplete(data);
  } catch {setError('Не удалось завершить регистрацию. Ваш вход в Telegram сохранён. Попробуйте ещё раз.');}
  finally{saving.current=false;setBusy(false);}
 }
 return <section className="auth-screen" aria-labelledby="club-welcome-title">
  <p className="welcome-caption"><span className="welcome-caption-text">Добро пожаловать в</span></p><BrandIdentity titleId="club-welcome-title"/>
  <button className="telegram-connect" onClick={()=>setOpen(true)}>Зарегистрироваться в книжном клубе</button>
  <p className="registration-note">Вход через Telegram выполнен. Осталось указать имя и район.</p>
  {open&&<Dialog titleId="registration-title" busy={busy} onClose={()=>setOpen(false)}>
   <h2 id="registration-title">Здравствуйте! Вы в «Переплёте»</h2>
   <p className="registration-note">Поздравляем с первым шагом! Введите имя и район, чтобы завершить регистрацию в книжном клубе.</p>
   <form onSubmit={submit} noValidate>
    <label htmlFor="member-name">Ваше имя</label><input id="member-name" value={name} onChange={event=>setName(event.target.value)} maxLength={120} autoComplete="given-name" disabled={busy} required/>
    <div className="field"><DistrictSelect id="home-district" items={districts.items} value={district} onChange={setDistrict} customTitle={custom} onCustomChange={setCustom} disabled={busy||districts.loading}/></div>
    {districts.error&&<p className="form-error" role="alert">{districts.error} <button type="button" className="text-button" onClick={districts.refresh}>Повторить</button></p>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setOpen(false)}>позже</button><button disabled={busy||districts.loading||Boolean(districts.error)}>{busy?'сохраняем…':'Завершить регистрацию'}</button></div>
   </form>
  </Dialog>}
 </section>;
}
