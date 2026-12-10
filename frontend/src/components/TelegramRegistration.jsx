import {useEffect, useRef, useState} from 'react';
import {loginRequest, supabase} from '../lib/supabase';

const CODE_LENGTH = 6;
export default function TelegramRegistration({loading, error, onVerifyingChange}) {
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [invalid, setInvalid] = useState('');
  const [now, setNow] = useState(Date.now);
  const lock = useRef(false), input = useRef(null), mounted = useRef(true);
  const expired = Boolean(challenge && now >= challenge.expiresAt);
  useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);
  useEffect(() => {if (challenge && !expired) input.current?.focus();}, [challenge, expired]);

  async function connect() {
    if (lock.current || loading) return;
    lock.current = true; setBusy(true); setInvalid(''); setNotice('');
    // Open during the click so the browser can keep the site and bot open together.
    let popup;
    try {popup = window.open('about:blank', '_blank'); if (popup) popup.opener = null;} catch {}
    try {
      const result = await loginRequest('start');
      const url = new URL(result.bot_url);
      if (url.protocol !== 'https:' || url.hostname !== 't.me' || url.username || url.password || url.port || url.pathname !== '/pereplet_bookshelf_bot') {
        throw new Error('Вход временно недоступен. Попробуйте ещё раз.');
      }
      if (!result.id || !result.secret || !(result.expires_in > 0)) throw new Error('Не удалось получить код. Попробуйте ещё раз.');
      if (!mounted.current) {popup?.close(); return;}
      setNow(Date.now()); setCode('');
      setChallenge({id: result.id, secret: result.secret, url: url.href, expiresAt: Date.now() + result.expires_in * 1000});
      if (popup && !popup.closed) {
        popup.location.replace(url.href);
        setNotice('Нажмите «Старт» в боте. Затем скопируйте сюда код из Telegram.');
      } else {
        setNotice('Нажмите «Подключиться к Telegram» ещё раз, чтобы открыть бота.');
      }
    } catch (err) {
      popup?.close();
      if (mounted.current) setInvalid(err.message);
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  async function verify(value) {
    if (lock.current || loading || !challenge || expired || !/^\d{6}$/.test(value)) return;
    lock.current = true; setBusy(true); setInvalid('');
    onVerifyingChange?.(true);
    try {
      const result = await loginRequest('verify', {id: challenge.id, secret: challenge.secret, code: value});
      const {data, error: authError} = await supabase.auth.verifyOtp({token_hash: result.token_hash, type: 'magiclink'});
      if (authError || !data.session) throw new Error('Не удалось войти. Подключитесь к Telegram ещё раз и получите новый код.');
      if (mounted.current) {setCode(''); setChallenge(null); setNotice('Открываем книги…');}
    } catch (err) {
      if (mounted.current) setInvalid(err.message);
    } finally {
      lock.current = false;
      if (mounted.current) {setBusy(false); onVerifyingChange?.(false);}
    }
  }
  return <div className="telegram-login">
    {challenge && !expired ? <a className="telegram-connect" href={challenge.url} target="_blank" rel="noopener noreferrer">Подключиться к Telegram</a> :
      <button className="telegram-connect" type="button" disabled={busy || loading} onClick={connect}>Подключиться к Telegram</button>}
    {challenge && <form className="login-code-card" onSubmit={event => {event.preventDefault(); verify(code);}}>
      <label htmlFor="login-code">Код из Telegram</label>
      <input ref={input} id="login-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={CODE_LENGTH}
        placeholder="000000" value={code} disabled={busy || loading || expired} aria-describedby="code-hint" aria-invalid={Boolean(invalid)}
        onChange={event => {const value = event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH); setCode(value); setInvalid(''); if (value.length === CODE_LENGTH) verify(value);}}/>
      <p id="code-hint">{expired ? 'Время истекло. Подключитесь к Telegram ещё раз.' : '6 цифр. Вход произойдёт автоматически.'}</p>
    </form>}
    <p id="auth-message" className={invalid || error ? 'error' : ''} role="status" aria-live="polite">{error || invalid || (loading || busy ? 'Подождите…' : notice)}</p>
  </div>;
}
