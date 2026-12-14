import {supabase,loginRequest} from '../lib/supabase';
export {loginRequest};
export const getSession=()=>supabase.auth.getSession();
export const createGuestSession=()=>supabase.auth.signInAnonymously();
export const signOut=()=>supabase.auth.signOut({scope:'local'});
export const observeAuth=callback=>supabase.auth.onAuthStateChange(callback);
export const verifyTelegramSession=token=>supabase.auth.verifyOtp({token_hash:token,type:'magiclink'});
export const setRealtimeAuth=token=>supabase.realtime.setAuth(token);
