import { firstVisitLocation } from './visit-location.mjs';
import { captureTelegramAvatar } from './avatar.mjs';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { UUID, HEX_SECRET, randomHex, hash, otp, equalSecret, telegramStart, privateTelegramSender, validVerification } from './protocol.mjs';

const env = name => Deno.env.get(name) || '';
const origins = new Set(env('BOOKSHELF_ALLOWED_ORIGINS').split(',').map(value => value.trim()).filter(Boolean));
const botName = env('TELEGRAM_BOT_USERNAME').replace(/^@/, '');
const botToken = env('TELEGRAM_BOT_TOKEN');
const webhookSecret = env('TELEGRAM_WEBHOOK_SECRET');
const configured = Boolean(/^[a-z0-9_]{5,32}$/i.test(botName) && botToken && webhookSecret.length >= 32);
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
const json = (body, status = 200, origin = '') => new Response(JSON.stringify(body), { status, headers: {
  'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Vary': 'Origin',
  ...(origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'content-type, apikey, authorization', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS' } : {})
} });
async function telegramMessage(chatId, text, replyMarkup = undefined) {
  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, signal: AbortSignal.timeout(15000),
      body: JSON.stringify({chat_id: chatId, text, protect_content: true, ...(replyMarkup ? {reply_markup: replyMarkup} : {})}),
    });
    const result = await response.json().catch(() => ({}));
    return response.ok && result.ok ? 'sent' : result.error_code === 403 ? 'blocked' : 'failed';
  } catch {return 'failed';}
}
async function webhook(request) {
  if (!configured || !equalSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token'), webhookSecret)) return json({error: 'Unauthorized'}, 401);
  if (request.method !== 'POST') return json({error: 'Method not allowed'}, 405);
  const text = await request.text();
  if (text.length > 65536) return json({error: 'Request too large'}, 413);
  let update;
  try {update = JSON.parse(text);} catch {return json({error: 'Invalid JSON'}, 400);}
  const actor = telegramStart(update);
  if (!actor) {
    if (privateTelegramSender(update)) await telegramMessage(update.message.from.id, 'Для входа нажмите «Подключиться к Telegram» на сайте и «Старт» здесь. Затем скопируйте код на сайт.');
    return json({ok: true});
  }
  const code = otp();
  const {data: bound, error} = await admin.rpc('bookshelf_bind_login', {
    p_id: actor.id, p_telegram_id: actor.telegram_id, p_username: actor.username,
    p_display_name: actor.display_name, p_first_name: actor.first_name, p_last_name: actor.last_name, p_code_hash: await hash(`${actor.id}:${code}`),
  });
  if (error) throw new Error('Login binding failed');
  if (bound) {
    const delivery = await telegramMessage(actor.telegram_id, `Ваш код входа в pereplet bookshelf: ${code}\n\nКод действует 10 минут. Введите его на странице сайта. Никому не сообщайте код.`);
    await admin.rpc('bookshelf_record_login_event',{p_id:actor.id,p_status:delivery==='sent'?'telegram_code_sent':'telegram_delivery_failed'});
    console.info('telegram_login_delivery_' + delivery);
  } else {
    await telegramMessage(actor.telegram_id, 'Ссылка входа устарела или уже использована. Подключитесь к Telegram заново на сайте и нажмите «Старт» по новой ссылке.');
  }
  return json({ok: true});
}
async function requestUser(request) {
 const token=request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
 if(!token)return null;
 const {data,error}=await admin.auth.getUser(token);
 return error?null:data.user;
}
async function assertClubAccess(userId){
 const {data,error}=await admin.rpc('bookshelf_is_user_blocked',{p_user_id:userId});
 if(error)throw new Error('Access check failed');
 if(data===true)throw new Error('Club access is blocked.');
}
async function getOrCreateTelegramUser(actor,visitor) {
  const { data: existing, error: findError } = await admin.from('bookshelf_profiles').select('user_id').eq('telegram_id', actor.telegram_id).maybeSingle();
  if (findError) throw new Error('Profile lookup failed');
  let userId = existing?.user_id;
  if(userId)await assertClubAccess(userId);
  if (!userId) {
    const email=`tg-${actor.telegram_id}-${crypto.randomUUID()}@login.pereplet.invalid`;
    if(visitor.is_anonymous){
      const {data,error}=await admin.auth.admin.updateUserById(visitor.id,{email,password:randomHex(),email_confirm:true});
      if(error||!data.user)throw new Error('Guest account conversion failed');
      userId=data.user.id;
    }else{
      const {data,error}=await admin.auth.admin.createUser({email,password:randomHex(),email_confirm:true});
      if(error||!data.user)throw new Error('Account creation failed');
      userId=data.user.id;
    }
  }
  const { data: actualId, error: profileError } = await admin.rpc('bookshelf_register_telegram', {
    p_user_id: userId, p_telegram_id: actor.telegram_id, p_username: actor.username, p_display_name: actor.display_name, p_first_name: actor.first_name, p_last_name: actor.last_name
  });
  if (profileError || !actualId) throw new Error('Profile registration failed');
  await captureTelegramAvatar({admin,userId:actualId,telegramId:actor.telegram_id,botToken});
  const { data: userData, error: userError } = await admin.auth.admin.getUserById(actualId);
  if (userError || !userData.user?.email) throw new Error('Account lookup failed');
  const {error:visitError}=await admin.rpc('bookshelf_link_visit',{p_visitor_id:visitor.id,p_profile_id:actualId});
  if(visitError)throw new Error('Visitor linking failed');
  return userData.user;
}
Deno.serve(async request => {
  const action = new URL(request.url).searchParams.get('action');
  const origin = request.headers.get('Origin') || '';
  try {
    if (action === 'webhook') return await webhook(request);
    if (!origins.has(origin)) return json({ error: 'Origin not allowed' }, 403);
    if (request.method === 'OPTIONS') return json({ ok: true }, 200, origin);
    if (action === 'config' && request.method === 'GET') {
      let delivery = {};
      if (configured) {
        const response = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`, { signal: AbortSignal.timeout(10000) });
        const info = await response.json();
        const expectedUrl = env('SUPABASE_URL') + '/functions/v1/telegram-auth?action=webhook';
        delivery = { telegram_ok: info.ok === true, webhook_configured: Boolean(info.result?.url), webhook_matches: info.result?.url === expectedUrl, pending_updates: info.result?.pending_update_count || 0, delivery_error_present: Boolean(info.result?.last_error_message), delivery_error_http_status: Number(info.result?.last_error_message?.match(/\b([45][0-9]{2})\b/)?.[1]) || null };
      }
      return json({ configured, bot_username: configured ? botName : null, ...delivery }, 200, origin);
    }
    if (!configured) return json({ error: 'Telegram sign-in is not connected yet.' }, 503, origin);
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);
    const visitor=await requestUser(request);
    if(!visitor)return json({error:'A visitor session is required. Reload the page.'},401,origin);
    if(['start','opened','verify'].includes(action))await assertClubAccess(visitor.id);
    if(action==='avatar'){
      await assertClubAccess(visitor.id);
      const {data:profile,error}=await admin.from('bookshelf_profiles').select('telegram_id,verified_at,avatar_path,avatar_captured_at').eq('user_id',visitor.id).maybeSingle();
      if(error||!profile?.verified_at)return json({error:'Profile required'},403,origin);
      const avatar=profile.avatar_captured_at?profile:await captureTelegramAvatar({admin,userId:visitor.id,telegramId:profile.telegram_id,botToken});
      return json({avatar_path:avatar?.avatar_path||null,avatar_captured_at:avatar?.avatar_captured_at||null},200,origin);
    }
    if(action==='visit'){
      const {data:claimed,error}=await admin.rpc('bookshelf_claim_location',{p_user_id:visitor.id});
      if(error)throw new Error('Could not record first visit');
      if(claimed){
        const location=await firstVisitLocation(request.headers);
        if(location){const saved=await admin.rpc('bookshelf_save_location',{p_user_id:visitor.id,p_location:location});if(saved.error)throw new Error('Could not save first location');}
      }
      return json({ok:true},200,origin);
    }
    if (action === 'start') {
      const id = crypto.randomUUID(), secret = randomHex();
      const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
      const {data: accepted, error} = await admin.rpc('bookshelf_begin_login', {
        p_id: id, p_secret_hash: await hash(secret), p_ip_hash: await hash(`${webhookSecret}:${ip}`),
      });
      if (error) throw new Error('Could not start login');
      if (!accepted) return json({error: 'Too many requests. Please try again in 10 minutes.', retry_after: 600}, 429, origin);
      const {error:attachError}=await admin.rpc('bookshelf_attach_login_visitor',{p_id:id,p_user_id:visitor.id});
      if(attachError)throw new Error('Visitor login attachment failed');
      return json({id, secret, visitor_id:visitor.id, bot_url: `https://t.me/${botName}?start=${id}`, expires_in: 600}, 200, origin);
    }
    if(action==='opened'){
      const body=await request.json().catch(()=>null);
      if(!body||!UUID.test(body.id||'')||!HEX_SECRET.test(body.secret||''))return json({error:'Invalid request'},400,origin);
      const {data:accepted,error}=await admin.rpc('bookshelf_mark_telegram_requested',{p_id:body.id,p_secret_hash:await hash(body.secret),p_user_id:visitor.id});
      if(error)throw new Error('Could not record Telegram request');
      return json({recorded:accepted===true},200,origin);
    }
    if (action === 'verify') {
      const text = await request.text();
      if (text.length > 4096) return json({ error: 'Request too large' }, 413, origin);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'Invalid request' }, 400, origin); }
      if (!validVerification(body)){await admin.rpc('bookshelf_record_visit_event',{p_user_id:visitor.id,p_status:'verification_failed'});return json({ error: 'Enter the six-digit code.' }, 400, origin);}
      const {data:owns,error:ownsError}=await admin.rpc('bookshelf_visitor_owns_login',{p_id:body.id,p_user_id:visitor.id});
      if(ownsError||!owns)return json({error:'The code is incorrect or expired. Request a new code if needed.'},400,origin);
      const attempt=await admin.rpc('bookshelf_record_visit_event',{p_user_id:visitor.id,p_status:'verification_submitted'});
      if(attempt.error)throw new Error('Could not record verification');
      const { data: actors, error } = await admin.rpc('bookshelf_consume_login', { p_id: body.id, p_secret_hash: await hash(body.secret), p_code_hash: await hash(`${body.id}:${body.code}`) });
      if (error) throw new Error('Code verification failed');
      if (!actors?.length){await admin.rpc('bookshelf_record_visit_event',{p_user_id:visitor.id,p_status:'verification_failed'});return json({ error: 'The code is incorrect or expired. Request a new code if needed.' }, 400, origin);}
      const {data:identity,error:nameError}=await admin.rpc('bookshelf_login_identity',{p_id:body.id});
      if(nameError)throw new Error('Telegram name lookup failed');
      actors[0].first_name=identity?.first_name||'';
      actors[0].last_name=identity?.last_name||'';
      const user = await getOrCreateTelegramUser(actors[0],visitor);
      const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: user.email });
      if (linkError || !link.properties?.hashed_token) throw new Error('Session creation failed');
      return json({ token_hash: link.properties.hashed_token }, 200, origin);
    }
    return json({ error: 'Not found' }, 404, origin);
  } catch(error) {
    if(error?.message==='Club access is blocked.')return json({error:'Club access is blocked.'},403,origins.has(origin)?origin:'');
    // Never log codes, bot credentials, request bodies or session credentials.
    return json({ error: 'Sign-in is temporarily unavailable. Please request a new code.' }, 500, origins.has(origin) ? origin : '');
  }
});
