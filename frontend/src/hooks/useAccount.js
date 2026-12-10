import {useEffect, useRef, useState} from 'react';
import {supabase} from '../lib/supabase';
import {readLegacyClaims} from '../lib/books';

export default function useAccount() {
  const [session, setSession] = useState(null);
  const loadedUser = useRef(null);
  const [loginVersion, setLoginVersion] = useState(0);
  const [account, setAccount] = useState({loading: true, error: ''});
  useEffect(() => {
    let alive = true, receivedEvent = false;
    const {data: {subscription}} = supabase.auth.onAuthStateChange((event, next) => {
      receivedEvent = true;
      if (alive) {
        setSession(next);
        if (!next) {loadedUser.current = null; setAccount({loading: false, error: ''});}
        else if (event === 'SIGNED_IN' && loadedUser.current !== next.user.id) setLoginVersion(v => v + 1);
      }
    });
    supabase.auth.getSession().then(({data, error}) => {
      if (!alive || receivedEvent) return;
      setSession(data?.session || null);
      if (error || !data?.session) setAccount({loading: false, error: error ? 'Не удалось восстановить вход. Войдите ещё раз.' : ''});
    }).catch(() => {if (alive) setAccount({loading: false, error: 'Не удалось восстановить вход. Войдите ещё раз.'});});
    return () => {alive = false; subscription.unsubscribe();};
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    setAccount({loading: true, error: ''});
    (async () => {
      try {
        const [profile, admin] = await Promise.all([
          supabase.from('bookshelf_profiles').select('user_id,username,display_name,verified_at,district_id,registration_completed_at').eq('user_id', userId).single(),
          supabase.rpc('bookshelf_is_admin'),
        ]);
        if (profile.error || admin.error || !profile.data?.verified_at) throw new Error();
        const claims = readLegacyClaims();
        let warning = '';
        for (let i = 0; i < claims.length && alive; i += 50) {
          const {error} = await supabase.rpc('claim_bookshelf_books', {p_claims: claims.slice(i, i + 50)});
          if (error) warning = 'Не удалось восстановить доступ к старым карточкам. Попробуйте войти ещё раз.';
        }
        if (alive) {
          loadedUser.current = userId;
          setAccount({loading: false, userId, profile: profile.data, isAdmin: admin.data === true, error: '', warning});
        }
      } catch {
        if (alive) setAccount({loading: false, error: 'Не удалось открыть книги. Войдите ещё раз.'});
      }
    })();
    return () => {alive = false;};
  }, [userId, loginVersion]);
  const authenticated = Boolean(userId && account.userId === userId && !account.loading);
  const ready = Boolean(authenticated && account.profile.registration_completed_at && account.profile.district_id);
  const updateProfile = profile => setAccount(current => current.userId === profile.user_id ? {...current, profile} : current);
  return {...account, session, authenticated, ready, updateProfile, user: authenticated ? session.user : null};
}
