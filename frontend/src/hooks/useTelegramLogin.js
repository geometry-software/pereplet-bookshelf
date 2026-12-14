import {useEffect,useRef,useState} from 'react';
import {loginRequest,verifyTelegramSession} from '../api/auth';
import {hasTelegramActivity,recordRegistrationActivity} from '../lib/registrationActivity';
import {readTelegramChallenge,prepareTelegramChallenge,saveTelegramChallenge,clearTelegramChallenge} from '../lib/telegramChallenge';
import {navigateToTelegram} from '../lib/telegramNavigation';
const CODE_LENGTH=6;
export default function useTelegramLogin({loading,error,onVerifyingChange,onCodeVisibilityChange,visitor,forceCode=false,paused=false,onVerified}) {
 const [challenge,setChallenge]=useState(()=>readTelegramChallenge(visitor?.auth_user_id)),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false),[notice,setNotice]=useState(''),[invalid,setInvalid]=useState(''),[now,setNow]=useState(Date.now);
 const [focused,setFocused]=useState(false),[caret,setCaret]=useState(0);
 const digits=useRef(null);
 const syncCaret=event=>setCaret(event.target.selectionStart??code.length);
 const lock=useRef(false),input=useRef(null),mounted=useRef(true),signedIn=useRef(false);
 const expired=Boolean(challenge&&now>=challenge.expiresAt);
 const showCodeCard=Boolean(challenge?.opened||forceCode||invalid||error);
 const requested=Boolean(challenge?.opened||forceCode||hasTelegramActivity(visitor));
 const retrySeconds=Math.max(0,Math.ceil(((challenge?.resendAvailableAt||0)-now)/1000));
 const requestLabel=requested?`запросить код повторно${retrySeconds?` (${retrySeconds})`:''}`:'зайти через Telegram';
 const requestDisabled=Boolean(busy||loading||preparing||paused||retrySeconds>0);
 const nextRequestAt=useRef(challenge?.resendAvailableAt||0),preparingRequest=useRef(false);
 const codeError=Boolean(invalid||error||expired);
 const message=error||invalid||(loading||busy?'Подождите…':preparing?'Подготавливаем вход…':notice);
 useEffect(()=>{if(paused)signedIn.current=false;},[paused]);
 useEffect(()=>{onCodeVisibilityChange?.(showCodeCard);},[showCodeCard,onCodeVisibilityChange]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(loading||paused||challenge||signedIn.current)return;
  let active=true;setPreparing(true);
  prepareTelegramChallenge(visitor?.auth_user_id).then(value=>{if(active){if(forceCode||hasTelegramActivity(visitor))value={...value,opened:true};setPreparing(false);setChallenge(value);setInvalid('');}}).catch(err=>{if(active)setInvalid(err.message);}).finally(()=>{if(active)setPreparing(false);});
  return()=>{active=false;};
 },[loading,paused,challenge,visitor?.auth_user_id,forceCode]);
 useEffect(()=>{if(!challenge)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[challenge]);
 useEffect(()=>{if(challenge?.opened&&!expired)input.current?.focus({preventScroll:true});},[challenge,expired]);
 async function prepare(open=false) {
  if(preparing||loading||busy||preparingRequest.current||Date.now()<nextRequestAt.current)return;
  preparingRequest.current=true;
  setPreparing(true);setInvalid('');setNotice('');
  clearTelegramChallenge(visitor?.auth_user_id);
  try {const value=await prepareTelegramChallenge(visitor?.auth_user_id);if(mounted.current){const time=Date.now(),next={...value,opened:open||forceCode||challenge?.opened||hasTelegramActivity(visitor)||false,...(open?{resendAvailableAt:time+10000}:{})};nextRequestAt.current=next.resendAvailableAt||0;saveTelegramChallenge(next,visitor?.auth_user_id);if(open&&visitor?.auth_user_id)loginRequest('opened',{id:next.id,secret:next.secret}).catch(()=>{});setChallenge(next);setCode('');setNow(time);if(open)navigateToTelegram(next.url);}}
  catch(err){if(mounted.current)setInvalid(err.message);}
  finally{preparingRequest.current=false;if(mounted.current)setPreparing(false);}
 }
 function openBot(event) {
  const time=Date.now();
  if(busy||loading||paused||time<nextRequestAt.current||time>=challenge.expiresAt){event.preventDefault();return;}
  nextRequestAt.current=time+10000;
  const value={...challenge,opened:true,resendAvailableAt:nextRequestAt.current};saveTelegramChallenge(value,visitor?.auth_user_id);setChallenge(value);setNow(time);setCode('');setCaret(0);setInvalid('');
  if(visitor?.auth_user_id)loginRequest('opened',{id:value.id,secret:value.secret}).catch(()=>{});
  setNotice('Получите код в Telegram и введите его здесь — вход выполнится автоматически.');
 }
 async function verify(value) {
  if(lock.current||loading||!challenge||expired||!/^\d{6}$/.test(value))return;
  lock.current=true;setBusy(true);setInvalid('');onVerifyingChange?.(true);
  try {
   const result=await loginRequest('verify',{id:challenge.id,secret:challenge.secret,code:value});
   const {data,error:authError}=await verifyTelegramSession(result.token_hash);
   if(authError||!data.session)throw new Error('Не удалось войти. Получите новый код в Telegram.');
   void recordRegistrationActivity('signed_in').catch(()=>{});
   signedIn.current=true;clearTelegramChallenge(visitor?.auth_user_id);onVerified?.();
   if(mounted.current){setCode('');setChallenge(null);setNotice('Вход выполнен…');}
  }catch(err){if(mounted.current)setInvalid(err.message);}
  finally{lock.current=false;if(mounted.current){setBusy(false);onVerifyingChange?.(false);}}
 }
 return {signedIn,requested,challenge,expired,requestDisabled,requestLabel,showCodeCard,message,invalid,codeError,openBot,prepare,input,digits,code,busy,focused,caret,syncCaret,setFocused,setCaret,setCode,setInvalid,verify};
}
