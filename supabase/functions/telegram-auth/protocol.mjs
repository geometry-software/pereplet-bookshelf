export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const HEX_SECRET = /^[0-9a-f]{64}$/;
export function randomHex(bytes = 32) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export async function hash(text) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(n => n.toString(16).padStart(2, '0')).join('');
}
export function otp() {
  const limit = Math.floor(2 ** 32 / 1_000_000) * 1_000_000;
  let number;
  do { number = crypto.getRandomValues(new Uint32Array(1))[0]; } while (number >= limit);
  return String(number % 1_000_000).padStart(6, '0');
}
export function equalSecret(a, b) {
  const left = new TextEncoder().encode(a || '');
  const right = new TextEncoder().encode(b || '');
  let difference = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) difference |= (left[i] || 0) ^ (right[i] || 0);
  return difference === 0;
}
export function privateTelegramSender(update) {
  const message = update?.message;
  return Boolean(message && message.chat?.type === 'private' && !message.from?.is_bot && Number.isSafeInteger(message.from?.id) && message.from.id > 0 && message.chat.id === message.from.id);
}
export function telegramStart(update) {
  const message = update?.message;
  if (!privateTelegramSender(update)) return null;
  const match = /^\/start(?:@[a-z0-9_]+)?\s+([0-9a-f-]+)\s*$/i.exec(message.text || '');
  if (!match || !UUID.test(match[1])) return null;
  return { last_name: String(message.from.last_name || '').slice(0,120), first_name: String(message.from.first_name || '').slice(0,120), id: match[1], telegram_id: message.from.id, username: String(message.from.username || '').slice(0,64), display_name: [message.from.first_name, message.from.last_name].filter(Boolean).join(' ').slice(0,120) || 'читатель' };
}
export function validVerification(body) {
  return body && UUID.test(body.id || '') && HEX_SECRET.test(body.secret || '') && /^\d{6}$/.test(body.code || '');
}
