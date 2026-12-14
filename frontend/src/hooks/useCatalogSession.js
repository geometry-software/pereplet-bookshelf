import {useEffect,useState} from 'react';
import {loadMemberCount} from '../data/members';
import {signOut,setRealtimeAuth} from '../api/auth';
import {recordRegistrationActivity} from '../lib/registrationActivity';
export function useAdminInfo(isAdmin,adminPage,userId){
 const [adminInfo,setAdminInfo]=useState({total:null,loading:true});
 useEffect(()=>{
  if(!isAdmin||adminPage)return;let alive=true;
  loadMemberCount().then(total=>{if(alive)setAdminInfo(current=>({...current,total}));}).catch(()=>{});
  return()=>{alive=false;};
 },[isAdmin,adminPage,userId]);
 return [adminInfo,setAdminInfo];
}
export function useCatalogRealtime(token,onError){
 useEffect(()=>{setRealtimeAuth(token).catch(()=>onError('Не удалось обновить подключение. Обновите страницу.'));},[token,onError]);
}
export async function signOutMember(){await recordRegistrationActivity('signed_out').catch(()=>{});const {error}=await signOut();if(error)throw error;}
