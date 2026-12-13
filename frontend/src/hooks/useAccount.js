import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase,loginRequest} from '../lib/supabase';
import {getOrCreateVisitorSession} from '../lib/visitorSession';
import {readLegacyClaims} from '../lib/books';

export default function useAccount() {
  const [session, setSession] = useState(null);
  const loadedUser = useRef(null);
  const [loginVersion, setLoginVersion] = useState(0);
  const [account, setAccount] = useState({loading: true, error: ''});
  const accessVersion=useRef(0),removedUser=useRef(null);
  const [accessNotice,setAccessNotice]=useState(()=>{try{return sessionStorage.getItem('pereplet.removed-account-notice')||'';}catch{return '';}});
  const revoke=useCallback((status,id)=>{
    if(status==='deleted'&&removedUser.current===id)return;
    accessVersion.current++;
    setAccount({loading:false,userId:id,blocked:status==='archived',deleted:status==='deleted',isAdmin:false,error:''});
    if(status==='deleted'){
      removedUser.current=id;
      const message='Ваш аккаунт удалён администратором. Вы можете войти через Telegram заново.';
      setAccessNotice(message);try{sessionStorage.setItem('pereplet.removed-account-notice',message);}catch{}
      queueMicrotask(()=>{void supabase.auth.signOut({scope:'local'}).catch(()=>{});});
    }
  },[]);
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
    const started=accessVersion.current;
    setAccount({loading: true, error: ''});
    (async () => {
      try {
        const access=await supabase.rpc('bookshelf_access_state');
        if(access.error||!['active','archived','deleted'].includes(access.data?.status))throw new Error();
        if(!alive||started!==accessVersion.current)return;
        if(access.data.status!=='active'){loadedUser.current=userId;revoke(access.data.status,userId);return;}
        const visit=await supabase.rpc('bookshelf_touch_visit');
        if(visit.error)throw visit.error;
        if(visit.data&&!visit.data.location_checked_at)void loginRequest('visit').catch(()=>{});
        if(session.user.is_anonymous){
          if(alive&&started===accessVersion.current){loadedUser.current=userId;setAccount(current=>current.userId===userId&&current.blocked?current:{loading:false,userId,visitor:visit.data,isAdmin:false,error:''});}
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
        if (alive&&started===accessVersion.current) {
          removedUser.current=null;setAccessNotice('');try{sessionStorage.removeItem('pereplet.removed-account-notice');}catch{}
          loadedUser.current = userId;
          setAccount(current=>current.userId===userId&&current.blocked?current:{loading: false, userId, visitor:visit.data, profile: profile.data, isAdmin: admin.data === true, error: '', warning});
        }
      } catch {
        if (alive&&started===accessVersion.current) setAccount(current=>current.userId===userId&&current.blocked?current:{loading: false, error: 'Не удалось восстановить вход. Попробуйте войти через Telegram ещё раз.'});
      }
    })();
    return () => {alive = false;};
  }, [userId,isAnonymous,loginVersion,revoke]);
  useEffect(()=>{
    if(!userId)return;
    let alive=true,request=0;
    const check=async()=>{
      const current=++request,started=accessVersion.current;
      try{
        const {data,error}=await supabase.rpc('bookshelf_access_state');
        if(error||!alive||current!==request||started!==accessVersion.current)return;
        if(['archived','deleted'].includes(data?.status)){revoke(data.status,userId);return;}
        if(data?.status!=='active')return;
        if(blockedRef.current){setLoginVersion(value=>value+1);return;}
        if(!isAnonymous&&removedUser.current!==userId){
          const profile=await supabase.from('bookshelf_profiles').select('approved_at,approved_by,role,display_name,district_id,custom_district').eq('user_id',userId).single();
          if(alive&&current===request&&started===accessVersion.current&&profile.data)setAccount(account=>account.userId===userId&&account.profile&&!account.blocked&&!account.deleted?{...account,profile:{...account.profile,...profile.data}}:account);
        }
      }catch{}
    };
    const visible=()=>{if(!document.hidden)void check();};
    window.addEventListener('focus',check);window.addEventListener('online',check);document.addEventListener('visibilitychange',visible);
    const timer=setInterval(visible,10000);
    const signal=({new:row})=>{if(!alive)return;if(['archived','deleted'].includes(row?.status))revoke(row.status,userId);else void check();};
    const channel=supabase.channel?.('bookshelf-access-'+userId)
      .on('postgres_changes',{event:'*',schema:'public',table:'bookshelf_access_signals',filter:'user_id=eq.'+userId},signal)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'bookshelf_blocks',filter:'user_id=eq.'+userId},()=>{if(alive)revoke('archived',userId);})
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'bookshelf_profiles',filter:'user_id=eq.'+userId},()=>{void check();})
      .subscribe(status=>{if(status==='SUBSCRIBED')void check();});
    return()=>{alive=false;clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',visible);if(channel)supabase.removeChannel(channel);};
  },[userId,isAnonymous,revoke]);
  const authenticated = Boolean(!account.blocked&&!account.deleted&&userId && account.userId === userId && Boolean(account.profile?.verified_at) && !account.loading);
  const ready = Boolean(authenticated && account.profile.registration_completed_at && account.profile.district_id);
  const updateProfile = profile => setAccount(current => current.userId === profile.user_id ? {...current, profile} : current);
  return {...account, accessNotice, session, authenticated, ready, updateProfile, user: session?.user||null};
}
