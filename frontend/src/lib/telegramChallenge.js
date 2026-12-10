import {loginRequest} from './supabase';
const KEY='pereplet-pending-telegram-login';
let pending;
export function readTelegramChallenge() {
 try {
  const value=JSON.parse(sessionStorage.getItem(KEY)||'null');
  if(value?.id&&value?.secret&&value.expiresAt>Date.now()&&new URL(value.url).origin==='https://t.me'&&new URL(value.url).pathname==='/pereplet_bookshelf_bot')return value;
 }catch{}
 return null;
}
export function saveTelegramChallenge(value) {try{sessionStorage.setItem(KEY,JSON.stringify(value));}catch{}}
export function clearTelegramChallenge() {try{sessionStorage.removeItem(KEY);}catch{}}
export function prepareTelegramChallenge() {
 const saved=readTelegramChallenge();if(saved)return Promise.resolve(saved);
 if(pending)return pending;
 pending=(async()=>{
  const result=await loginRequest('start');
  const url=new URL(result.bot_url);
  if(url.protocol!=='https:'||url.hostname!=='t.me'||url.username||url.password||url.port||url.pathname!=='/pereplet_bookshelf_bot'||url.searchParams.get('start')!==result.id)throw new Error('Вход временно недоступен. Попробуйте ещё раз.');
  if(!result.id||!result.secret||!(result.expires_in>0))throw new Error('Не удалось подготовить вход. Попробуйте ещё раз.');
  const value={id:result.id,secret:result.secret,url:url.href,expiresAt:Date.now()+result.expires_in*1000,opened:false};
  saveTelegramChallenge(value);return value;
 })().finally(()=>{pending=null;});
 return pending;
}
