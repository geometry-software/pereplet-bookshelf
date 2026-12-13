import {useEffect,useRef,useState} from 'react';
import {loginRequest,supabase} from '../lib/supabase';
import {hasTelegramActivity,recordRegistrationActivity} from '../lib/registrationActivity';
import {readTelegramChallenge,prepareTelegramChallenge,saveTelegramChallenge,clearTelegramChallenge} from '../lib/telegramChallenge';
const CODE_LENGTH=6;
export default function TelegramRegistration({loading,error,onVerifyingChange,visitor,forceCode=false,paused=false,onVerified}) {
 const [challenge,setChallenge]=useState(()=>readTelegramChallenge(visitor?.auth_user_id)),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[notice,setNotice]=useState(''),[invalid,setInvalid]=useState(''),[now,setNow]=useState(Date.now);
 const [focused,setFocused]=useState(false);
 const lock=useRef(false),input=useRef(null),mounted=useRef(true),signedIn=useRef(false);
 const expired=Boolean(challenge&&now>=challenge.expiresAt);
 const showCodeCard=Boolean(challenge?.opened||forceCode||invalid||error);
 const codeError=Boolean(invalid||error||expired);
 const message=error||invalid||(loading||busy?'Подождите…':preparing?'Подготавливаем вход…':notice);
 useEffect(()=>{if(paused)signedIn.current=false;},[paused]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(loading||paused||challenge||signedIn.current)return;
  let active=true;setPreparing(true);
  prepareTelegramChallenge(visitor?.auth_user_id).then(value=>{if(active){if(forceCode||hasTelegramActivity(visitor))value={...value,opened:true};setPreparing(false);setChallenge(value);setInvalid('');}}).catch(err=>{if(active)setInvalid(err.message);}).finally(()=>{if(active)setPreparing(false);});
  return()=>{active=false;};
 },[loading,paused,challenge,visitor?.auth_user_id,forceCode]);
 useEffect(()=>{if(!challenge)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[challenge]);
 useEffect(()=>{if(challenge?.opened&&!expired)input.current?.focus({preventScroll:true});},[challenge,expired]);
 async function prepare() {
  if(preparing||loading||busy)return;
  setPreparing(true);setInvalid('');setNotice('');
  clearTelegramChallenge(visitor?.auth_user_id);
  try {const value=await prepareTelegramChallenge(visitor?.auth_user_id);if(mounted.current){const next={...value,opened:forceCode||challenge?.opened||hasTelegramActivity(visitor)||false};saveTelegramChallenge(next,visitor?.auth_user_id);if(visitor?.auth_user_id)loginRequest('opened',{id:next.id,secret:next.secret}).catch(()=>{});setChallenge(next);setCode('');setNow(Date.now());}}
  catch(err){if(mounted.current)setInvalid(err.message);}
  finally{if(mounted.current)setPreparing(false);}
 }
 function openBot(event) {
  if(busy||loading||Date.now()>=challenge.expiresAt){event.preventDefault();return;}
  const value={...challenge,opened:true};saveTelegramChallenge(value,visitor?.auth_user_id);setChallenge(value);
  if(visitor?.auth_user_id)loginRequest('opened',{id:value.id,secret:value.secret}).catch(()=>{});
  setNotice('Нажмите «Старт» в боте. Затем вернитесь на сайт и вставьте код из Telegram.');
 }
 async function verify(value) {
  if(lock.current||loading||!challenge||expired||!/^\d{6}$/.test(value))return;
  lock.current=true;setBusy(true);setInvalid('');onVerifyingChange?.(true);
  try {
   const result=await loginRequest('verify',{id:challenge.id,secret:challenge.secret,code:value});
   const {data,error:authError}=await supabase.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
   if(authError||!data.session)throw new Error('Не удалось войти. Получите новый код в Telegram.');
   void recordRegistrationActivity('signed_in').catch(()=>{});
   signedIn.current=true;clearTelegramChallenge(visitor?.auth_user_id);onVerified?.();
   if(mounted.current){setCode('');setChallenge(null);setNotice('Открываем книги…');}
  }catch(err){if(mounted.current)setInvalid(err.message);}
  finally{lock.current=false;if(mounted.current){setBusy(false);onVerifyingChange?.(false);}}
 }
 return <div className="telegram-login">
  {challenge&&!expired&&!loading?<a className="telegram-connect" href={challenge.url} rel="noreferrer" onClick={openBot}><span className="telegram-button-label">зайти через Telegram</span></a>:<button className="telegram-connect" type="button" disabled={busy||loading||preparing||paused} onClick={prepare}><span className="telegram-button-label">зайти через Telegram</span></button>}
  {showCodeCard&&<div className="telegram-code-group"><label className="field-label" htmlFor="login-code">Введите код из Telegram</label><form className="login-code-card" noValidate onSubmit={event=>{event.preventDefault();if(code.length!==CODE_LENGTH){setInvalid('Введите все 6 цифр из Telegram.');return;}verify(code);}}>
   <div className="telegram-code-field">
    <input ref={input} className="input-field" id="login-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={CODE_LENGTH} placeholder="000000" value={code} disabled={busy||loading||expired||!challenge||paused} aria-describedby="code-hint auth-message" aria-invalid={codeError} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onChange={event=>{const value=event.target.value.replace(/\D/g,'').slice(0,CODE_LENGTH);setCode(value);setInvalid('');if(value.length===CODE_LENGTH)verify(value);}}/>
    <span className="telegram-code-digits" aria-hidden="true">{Array.from({length:CODE_LENGTH},(_,index)=><span key={index} className={`code-digit ${index<code.length?'filled':'empty'}${focused&&!busy&&index===Math.min(code.length,CODE_LENGTH-1)?' is-caret':''}`}>{code[index]||'0'}</span>)}</span>
   </div>
   <p id="code-hint" className={expired?'code-warning':undefined} role={expired?'status':undefined} aria-live="polite">{expired?'Время истекло. Нажмите «зайти через Telegram», чтобы получить новую ссылку.':'6 цифр. Вход произойдёт автоматически.'}</p>
   <p id="auth-message" className={invalid||error?'error':''} role="status" aria-live="polite">{message}</p>
  </form></div>}
 </div>;
}
