import {supabase} from './supabase';
export const REGISTRATION_ACTIVITY_STATUSES=Object.freeze(['first_visit','telegram_requested','verification_failed','telegram_verified','registration_cancelled','registration_submitted','registration_completed','admin_verified','signed_out','blocked','unblocked']);
const trackedStatuses=new Set(REGISTRATION_ACTIVITY_STATUSES);
export function readRegistrationActivity(value){
 try{
  const entries=typeof value==='string'?JSON.parse(value):[];
  return Array.isArray(entries)?entries.filter(entry=>entry&&trackedStatuses.has(entry.status)&&typeof entry.date==='string'&&Number.isFinite(Date.parse(entry.date))):[];
 }catch{return [];}
}
const activityLabels={
 admin_verified:'Подтверждён администратором',first_visit:'Первый визит',
 telegram_requested:'Запрос кода в Telegram',
 verification_failed:'Неверный код',telegram_verified:'Telegram подтверждён',
 registration_cancelled:'Регистрация отменена',
 registration_submitted:'Отправка регистрации',registration_completed:'Регистрация завершена',
 signed_out:'Выход из аккаунта',blocked:'Участник архивирован',unblocked:'Участник восстановлен',
};
export const activityLabel=status=>Object.hasOwn(activityLabels,status)?activityLabels[status]:status;
export const hasTelegramActivity=visitor=>Boolean(visitor?.telegram_requested_at||visitor?.telegram_verified_at||readRegistrationActivity(visitor?.timestamp).some(entry=>['telegram_requested','telegram_verified'].includes(entry.status)));
export async function recordRegistrationActivity(status){
 if(!trackedStatuses.has(status))return;
 const request=supabase.rpc('bookshelf_record_activity',{p_status:status});
 const {error}=await (request?.abortSignal?request.abortSignal(AbortSignal.timeout(4000)):request);
 if(error)throw error;
}
