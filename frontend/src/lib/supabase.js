import {createClient} from '@supabase/supabase-js';
export const SUPABASE_URL = 'https://cprluwubsbishqwexlso.supabase.co';
const publicKey = 'sb_publishable_N7kpNIs0MDJ_6iakg9nEPA_XABGbK7K';
export const supabase = createClient(SUPABASE_URL, publicKey, {
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'pereplet-telegram-auth-v2'},
});
const messages = {
  'Club access is blocked.':'Ваш аккаунт заархивирован. Обратитесь к администратору.',
  'Too many requests. Please try again in 10 minutes.': 'Слишком много запросов. Попробуйте через 10 минут.',
  'Enter the six-digit code.': 'Введите код из шести цифр.',
  'The code is incorrect or expired. Request a new code if needed.': 'Код неверный или устарел. Проверьте его или получите новый код.',
  'Too many requests. Please try again later.': 'Подождите перед повторным запросом кода.',
  'A visitor session is required. Reload the page.': 'Обновите страницу, чтобы восстановить гостевой вход.',
  'Telegram sign-in is not connected yet.': 'Вход через Telegram пока не подключён.',
};
export async function loginRequest(action, body = {}) {
  let response;
  const {data:sessionData}=await supabase.auth.getSession();
  const token=sessionData?.session?.access_token;
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/telegram-auth?action=${action}`, {
      method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),
      signal:AbortSignal.timeout(20000),keepalive:action==='opened'||action==='visit',
    });
  } catch {throw new Error('Не удалось связаться с сервером. Проверьте интернет и попробуйте ещё раз.');}
  const result = await response.json().catch(()=>({}));
  if (!response.ok) {
    const error = new Error(messages[result.error] || 'Вход временно недоступен. Попробуйте ещё раз.');
    if (response.status === 429) error.retryAfter = Math.min(600, Math.max(1, Number(result.retry_after) || 60));
    throw error;
  }
  return result;
}
