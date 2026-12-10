import {useEffect,useRef,useState} from 'react';
import {loginRequest,supabase} from '../lib/supabase';
import {readTelegramChallenge,prepareTelegramChallenge,saveTelegramChallenge,clearTelegramChallenge} from '../lib/telegramChallenge';
const CODE_LENGTH=6;
export default function TelegramRegistration({loading,error,onVerifyingChange}) {
 const [challenge,setChallenge]=useState(readTelegramChallenge),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[notice,setNotice]=useState(''),[invalid,setInvalid]=useState(''),[now,setNow]=useState(Date.now);
 const lock=useRef(false),input=useRef(null),mounted=useRef(true),signedIn=useRef(false);
 const expired=Boolean(challenge&&now>=challenge.expiresAt);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(loading||challenge||signedIn.current)return;
  let active=true;setPreparing(true);
  prepareTelegramChallenge().then(value=>{if(active){setPreparing(false);setChallenge(value);setInvalid('');}}).catch(err=>{if(active)setInvalid(err.message);}).finally(()=>{if(active)setPreparing(false);});
  return()=>{active=false;};
 },[loading,challenge]);
 useEffect(()=>{if(!challenge)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[challenge]);
 useEffect(()=>{if(challenge?.opened&&!expired)input.current?.focus({preventScroll:true});},[challenge,expired]);
 async function prepare() {
  if(preparing||loading||busy)return;
  setPreparing(true);setInvalid('');setNotice('');
  clearTelegramChallenge();
  try {const value=await prepareTelegramChallenge();if(mounted.current){setChallenge(value);setCode('');setNow(Date.now());}}
  catch(err){if(mounted.current)setInvalid(err.message);}
  finally{if(mounted.current)setPreparing(false);}
 }
 function openBot(event) {
  if(busy||loading||Date.now()>=challenge.expiresAt){event.preventDefault();return;}
  const value={...challenge,opened:true};saveTelegramChallenge(value);setChallenge(value);
  setNotice('Нажмите «Старт» в боте. Затем вернитесь на сайт и вставьте код из Telegram.');
 }
 async function verify(value) {
  if(lock.current||loading||!challenge||expired||!/^\d{6}$/.test(value))return;
  lock.current=true;setBusy(true);setInvalid('');onVerifyingChange?.(true);
  try {
   const result=await loginRequest('verify',{id:challenge.id,secret:challenge.secret,code:value});
   const {data,error:authError}=await supabase.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
   if(authError||!data.session)throw new Error('Не удалось войти. Получите новый код в Telegram.');
   signedIn.current=true;clearTelegramChallenge();
   if(mounted.current){setCode('');setChallenge(null);setNotice('Открываем книги…');}
  }catch(err){if(mounted.current)setInvalid(err.message);}
  finally{lock.current=false;if(mounted.current){setBusy(false);onVerifyingChange?.(false);}}
 }
 return <div className="telegram-login">
  {challenge&&!expired&&!loading?<a className="telegram-connect" href={challenge.url} rel="noreferrer" onClick={openBot}><span className="telegram-button-label">Зайти через Telegram</span></a>:<button className="telegram-connect" type="button" disabled={busy||loading||preparing} onClick={prepare}><span className="telegram-button-label">Зайти через Telegram</span></button>}
  {challenge?.opened&&<form className="login-code-card" onSubmit={event=>{event.preventDefault();verify(code);}}>
   <label htmlFor="login-code">Код из Telegram</label>
   <input ref={input} id="login-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={CODE_LENGTH} placeholder="000000" value={code} disabled={busy||loading||expired} aria-describedby="code-hint" aria-invalid={Boolean(invalid)} onChange={event=>{const value=event.target.value.replace(/\D/g,'').slice(0,CODE_LENGTH);setCode(value);setInvalid('');if(value.length===CODE_LENGTH)verify(value);}}/>
   <p id="code-hint">{expired?'Время истекло. Нажмите «Зайти через Telegram», чтобы получить новую ссылку.':'6 цифр. Вход произойдёт автоматически.'}</p>
  </form>}
  <p id="auth-message" className={invalid||error?'error':''} role="status" aria-live="polite">{error||invalid||(loading||busy?'Подождите…':preparing?'Подготавливаем вход…':notice)}</p>
 </div>;
}
