import EmptyState from './EmptyState';
import {useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
import ActivityTracker from './ActivityTracker';
import ActivityInfo from './ActivityInfo';
import {applicationActivityEntry as normalize} from '../lib/applicationActivity';
const merge=(a,b)=>[...new Map([...a,...b].map(row=>[row.id,row])).values()].sort((x,y)=>BigInt(x.id)>BigInt(y.id)?-1:BigInt(x.id)<BigInt(y.id)?1:0);
export default function ApplicationActivity({open,onOpenChange,defaultOpen=true}){
 const [state,setState]=useState({entries:[],loading:true,error:'',hasMore:true,cursor:null});
 const alive=useRef(true),busy=useRef(false),cursor=useRef(null);
 async function load(){
  if(busy.current)return;busy.current=true;setState(current=>({...current,loading:true,error:''}));
  try{
   const {data,error}=await supabase.rpc('bookshelf_application_activity',{p_before_id:cursor.current});
   if(error||!data||!Array.isArray(data.events))throw new Error();if(!alive.current)return;
   cursor.current=data.next_cursor;
   setState(current=>({...current,entries:merge(current.entries,data.events.map(normalize)),loading:false,hasMore:data.has_more,cursor:data.next_cursor,error:''}));
  }catch{if(alive.current)setState(current=>({...current,loading:false,error:'Не удалось загрузить активность. Попробуйте ещё раз.'}));}
  finally{busy.current=false;}
 }
 useEffect(()=>{
  alive.current=true;void load();
  const channel=supabase.channel('application-activity').on('postgres_changes',{event:'INSERT',schema:'public',table:'bookshelf_application_events'},({new:row})=>{
   if(alive.current)setState(current=>({...current,entries:merge(current.entries,[normalize(row)])}));
  }).subscribe();
  return()=>{alive.current=false;supabase.removeChannel(channel);};
 },[]);
 return <ActivityTracker layout="application" title={<>Активность пользователей <ActivityInfo/></>} entries={state.entries} open={open} onOpenChange={onOpenChange} defaultOpen={defaultOpen} emptyText="">
  {state.error&&<p className="form-error" role="alert">{state.error}</p>}
  <div className="activity-pagination">{state.loading?<span className="inline-loading" role="status"><span className="inline-spinner" aria-hidden="true"/>загрузка…</span>:state.error||state.hasMore?<button type="button" className="secondary" onClick={load}>{state.error?'повторить':'загрузить ещё'}</button>:state.entries.length?<p className="registration-note">больше нет элементов</p>:<EmptyState/>}</div>
 </ActivityTracker>;
}
