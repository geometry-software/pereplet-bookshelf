import {useEffect,useState} from 'react';
import {loadParticipants} from '../data/members';
// Directory and member shelf requests stay inside their widget, without the page loader.
export default function useParticipantList(enabled=true){
 const [attempt,retry]=useState(0),[state,setState]=useState({items:[],loading:true,error:false});
 useEffect(()=>{
  if(!enabled){setState({items:[],loading:false,error:false});return;}
  let alive=true;
  const controller=new AbortController();
  setState({items:[],loading:true,error:false});
  const timer=setTimeout(()=>{if(alive){alive=false;controller.abort();setState({items:[],loading:false,error:true});}},15000);
  (async()=>{
   try{
    const data=await loadParticipants(controller.signal);
    if(alive)setState({items:Array.isArray(data)?data:[],loading:false,error:!Array.isArray(data)});
   }catch{if(alive)setState({items:[],loading:false,error:true});}
   finally{clearTimeout(timer);}
  })();
  return()=>{alive=false;clearTimeout(timer);controller.abort();};
 },[enabled,attempt]);
 return {...state,retry:()=>retry(value=>value+1)};
}
