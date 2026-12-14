import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';
// Directory and member shelf requests stay inside their widget, without the page loader.
export default function useParticipantList(rpc,userId,enabled=true){
 const [attempt,retry]=useState(0),[state,setState]=useState({items:[],loading:true,error:false});
 useEffect(()=>{
  if(!enabled){setState({items:[],loading:false,error:false});return;}
  let alive=true;
  const controller=new AbortController();
  setState({items:[],loading:true,error:false});
  const timer=setTimeout(()=>{if(alive){alive=false;controller.abort();setState({items:[],loading:false,error:true});}},15000);
  (async()=>{
   try{
    const request=supabase.rpc(rpc,userId?{p_user_id:userId}:{});
    const {data,error}=await (request.abortSignal?request.abortSignal(controller.signal):request);
    if(alive)setState({items:Array.isArray(data)&&!error?data:[],loading:false,error:Boolean(error)||!Array.isArray(data)});
   }catch{if(alive)setState({items:[],loading:false,error:true});}
   finally{clearTimeout(timer);}
  })();
  return()=>{alive=false;clearTimeout(timer);controller.abort();};
 },[rpc,userId,enabled,attempt]);
 return {...state,retry:()=>retry(value=>value+1)};
}
