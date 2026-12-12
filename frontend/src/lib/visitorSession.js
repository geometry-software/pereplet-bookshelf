import {supabase} from './supabase';
let starting;
export function getOrCreateVisitorSession(){
 if(starting)return starting;
 starting=(async()=>{
  const {data,error}=await supabase.auth.getSession();
  if(error)throw error;
  if(data?.session)return data.session;
  const result=await supabase.auth.signInAnonymously();
  if(result.error||!result.data?.session)throw result.error||new Error('Не удалось открыть гостевой вход.');
  return result.data.session;
 })().finally(()=>{starting=null;});
 return starting;
}
