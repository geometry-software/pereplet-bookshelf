import {loginRequest} from '../api/auth';
const KEY='pereplet-pending-telegram-login-v3';
const pending=new Map();
const keyFor=visitorId=>KEY+':'+(visitorId||'default');
export function readTelegramChallenge(visitorId) {
 try {
  const value=JSON.parse(localStorage.getItem(keyFor(visitorId))||'null');
  if(value?.id&&value?.secret&&value.expiresAt&&new URL(value.url).origin==='https://t.me'&&new URL(value.url).pathname==='/pereplet_bookshelf_bot')return value;
 }catch{}
 return null;
}
export function saveTelegramChallenge(value,visitorId) {try{localStorage.setItem(keyFor(visitorId),JSON.stringify(value));}catch{}}
export function clearTelegramChallenge(visitorId) {try{localStorage.removeItem(keyFor(visitorId));}catch{}}
export function prepareTelegramChallenge(visitorId) {
 const saved=readTelegramChallenge(visitorId);if(saved?.expiresAt>Date.now())return Promise.resolve(saved);
 const key=keyFor(visitorId);if(pending.has(key))return pending.get(key);
 const request=(async()=>{
  const result=await loginRequest('start');
  const url=new URL(result.bot_url);
  if(url.protocol!=='https:'||url.hostname!=='t.me'||url.username||url.password||url.port||url.pathname!=='/pereplet_bookshelf_bot'||url.searchParams.get('start')!==result.id)throw new Error('Вход временно недоступен. Попробуйте ещё раз.');
  if(!result.id||!result.secret||!(result.expires_in>0))throw new Error('Не удалось подготовить вход в Telegram.');
  const value={id:result.id,secret:result.secret,url:url.href,expiresAt:Date.now()+result.expires_in*1000,opened:saved?.opened||false};
  saveTelegramChallenge(value,visitorId);return value;
 })().finally(()=>pending.delete(key));
 pending.set(key,request);return request;
}
