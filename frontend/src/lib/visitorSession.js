import {getSession,createGuestSession} from '../api/auth';
let starting;
export function getOrCreateVisitorSession(){
 if(starting)return starting;
 starting=(async()=>{
  const {data,error}=await getSession();
  if(error)throw error;
  if(data?.session)return data.session;
  const result=await createGuestSession();
  if(result.error||!result.data?.session)throw result.error||new Error('Не удалось открыть гостевой вход.');
  return result.data.session;
 })().finally(()=>{starting=null;});
 return starting;
}
