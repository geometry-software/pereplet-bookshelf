import {useEffect, useRef, useState} from 'react';
import {supabase,loginRequest} from '../lib/supabase';
import {getOrCreateVisitorSession} from '../lib/visitorSession';
import {readLegacyClaims} from '../lib/books';

export default function useAccount() {
  const [session, setSession] = useState(null);
  const loadedUser = useRef(null);
  const [loginVersion, setLoginVersion] = useState(0);
  const [account, setAccount] = useState({loading: true, error: ''});
  const blockedRef=useRef(false);blockedRef.current=Boolean(account.blocked);
  useEffect(() => {
    let alive=true,initializing=true;
    const adopt=next=>{
      if(!alive)return;
      setSession(next);
      if(!next){loadedUser.current=null;setAccount({loading:false,error:''});}
      else if(loadedUser.current!==next.user.id)setAccount({loading:true,error:''});
    };
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
      if(!next&&initializing)return;
      adopt(next);
      if(next&&event==='SIGNED_IN'&&loadedUser.current!==next.user.id)setLoginVersion(v=>v+1);
      if(!next&&event==='SIGNED_OUT'){
        setAccount({loading:true,error:''});
        queueMicrotask(()=>getOrCreateVisitorSession().then(adopt).catch(()=>{if(alive)setAccount({loading:false,error:'Не удалось открыть гостевой вход. Обновите страницу.'});}));
      }
    });
    getOrCreateVisitorSession().then(next=>{initializing=false;adopt(next);}).catch(()=>{initializing=false;if(alive)setAccount({loading:false,error:'Не удалось восстановить вход. Попробуйте перезагрузить страницу.'});});
    return () => {alive = false; subscription.unsubscribe();};
  }, []);
  const userId = session?.user.id;
  const isAnonymous=Boolean(session?.user.is_anonymous);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    setAccount({loading: true, error: ''});
    (async () => {
      try {
        const blocked=await supabase.rpc('bookshelf_is_blocked');
        if(blocked.error)throw blocked.error;
        if(blocked.data===true){if(alive){loadedUser.current=userId;setAccount({loading:false,userId,blocked:true,isAdmin:false,error:'Ваш аккаунт заархивирован. Обратитесь к администратору.'});}return;}
        const visit=await supabase.rpc('bookshelf_touch_visit');
        if(visit.error)throw visit.error;
        if(visit.data&&!visit.data.location_checked_at)void loginRequest('visit').catch(()=>{});
        if(session.user.is_anonymous){
          if(alive){loadedUser.current=userId;setAccount(current=>current.userId===userId&&current.blocked?current:{loading:false,userId,visitor:visit.data,isAdmin:false,error:''});}
          return;
        }
        const [profile, admin] = await Promise.all([
          supabase.from('bookshelf_profiles').select('user_id,username,telegram_username,telegram_url,telegram_first_name,telegram_last_name,display_name,verified_at,district_id,custom_district,avatar_path,avatar_captured_at,registration_completed_at,approved_at,approved_by,role').eq('user_id', userId).single(),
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
          setAccount(current=>current.userId===userId&&current.blocked?current:{loading: false, userId, visitor:visit.data, profile: profile.data, isAdmin: admin.data === true, error: '', warning});
        }
      } catch {
        if (alive) setAccount(current=>current.userId===userId&&current.blocked?current:{loading: false, error: 'Не удалось восстановить вход. Попробуйте войти через Telegram ещё раз.'});
      }
    })();
    return () => {alive = false;};
  }, [userId,isAnonymous,loginVersion]);
  useEffect(()=>{
    if(!userId)return;
    let alive=true;
    const block=()=>{if(alive)setAccount(current=>({...current,loading:false,userId,blocked:true,isAdmin:false,error:'Ваш аккаунт заархивирован. Обратитесь к администратору.'}));};
    const check=()=>{supabase.rpc('bookshelf_is_blocked').then(({data,error})=>{if(error||!alive)return;if(data===true)block();else if(blockedRef.current)setLoginVersion(value=>value+1);else if(!isAnonymous){supabase.from('bookshelf_profiles').select('approved_at,approved_by,role,display_name,district_id,custom_district').eq('user_id',userId).single().then(({data})=>{if(alive&&data)setAccount(current=>({...current,profile:{...current.profile,...data}}));}).catch(()=>{});}}).catch(()=>{});};
    const visible=()=>{if(!document.hidden)check();};
    window.addEventListener('focus',check);document.addEventListener('visibilitychange',visible);
    const channel=supabase.channel?.('bookshelf-access-'+userId).on('postgres_changes',{event:'INSERT',schema:'public',table:'bookshelf_blocks',filter:'user_id=eq.'+userId},block).on('postgres_changes',{event:'UPDATE',schema:'public',table:'bookshelf_profiles',filter:'user_id=eq.'+userId},({new:updated})=>{if(alive)setAccount(current=>({...current,profile:{...current.profile,...updated}}));}).subscribe();
    return()=>{alive=false;window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',visible);if(channel)supabase.removeChannel(channel);};
  },[userId,isAnonymous]);
  const authenticated = Boolean(!account.blocked&&userId && account.userId === userId && Boolean(account.profile?.verified_at) && !account.loading);
  const ready = Boolean(authenticated && account.profile.registration_completed_at && account.profile.district_id);
  const updateProfile = profile => setAccount(current => current.userId === profile.user_id ? {...current, profile} : current);
  return {...account, session, authenticated, ready, updateProfile, user: session?.user||null};
}
