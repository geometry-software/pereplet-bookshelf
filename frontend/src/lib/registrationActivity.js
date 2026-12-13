import {supabase} from './supabase';
export function readRegistrationActivity(value){
 try{
  const entries=typeof value==='string'?JSON.parse(value):[];
  return Array.isArray(entries)?entries.filter(entry=>entry&&typeof entry.status==='string'&&typeof entry.date==='string'&&Number.isFinite(Date.parse(entry.date))):[];
 }catch{return [];}
}
const activityLabels={
 admin_verified:'Подтверждён администратором',first_visit:'Первый визит',page_visit:'Вход на сайт',last_seen:'Последняя активность',
 telegram_login_started:'Подготовка входа в Telegram',telegram_requested:'Запрос кода в Telegram',
 telegram_code_sent:'Код отправлен',telegram_delivery_failed:'Ошибка отправки кода',
 verification_submitted:'Ввод кода',verification_failed:'Неверный код',telegram_verified:'Telegram подтверждён',
 registration_opened:'Форма регистрации открыта',registration_cancelled:'Регистрация отменена',
 registration_submitted:'Отправка регистрации',registration_completed:'Регистрация завершена',
 signed_in:'Вход в клуб',signed_out:'Выход из аккаунта',blocked:'Участник архивирован',unblocked:'Участник восстановлен',
};
export const activityLabel=status=>Object.hasOwn(activityLabels,status)?activityLabels[status]:status;
export const hasTelegramActivity=visitor=>Boolean(visitor?.telegram_requested_at||visitor?.telegram_verified_at||readRegistrationActivity(visitor?.timestamp).some(entry=>['telegram_requested','telegram_verified'].includes(entry.status)));
export async function recordRegistrationActivity(status){
 const request=supabase.rpc('bookshelf_record_activity',{p_status:status});
 const {error}=await (request?.abortSignal?request.abortSignal(AbortSignal.timeout(4000)):request);
 if(error)throw error;
}
