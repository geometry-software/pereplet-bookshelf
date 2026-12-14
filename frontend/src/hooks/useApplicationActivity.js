import {useEffect,useRef,useState} from 'react';
import {readActivity,subscribeActivity} from '../api/activities';
import {applicationActivityEntry as normalize} from '../models/activity';
const merge=(a,b)=>[...new Map([...a,...b].map(row=>[row.id,row])).values()].sort((x,y)=>BigInt(x.id)>BigInt(y.id)?-1:BigInt(x.id)<BigInt(y.id)?1:0);
export default function useApplicationActivity(){
 const [state,setState]=useState({entries:[],loading:true,error:'',hasMore:true,cursor:null});
 const alive=useRef(true),busy=useRef(false),cursor=useRef(null);
 async function load(){
  if(busy.current)return;busy.current=true;setState(current=>({...current,loading:true,error:''}));
  try{
   const {data,error}=await readActivity(cursor.current);
   if(error||!data||!Array.isArray(data.events))throw new Error();if(!alive.current)return;
   cursor.current=data.next_cursor;
   setState(current=>({...current,entries:merge(current.entries,data.events.map(normalize)),loading:false,hasMore:data.has_more,cursor:data.next_cursor,error:''}));
  }catch{if(alive.current)setState(current=>({...current,loading:false,error:'Не удалось загрузить активность. Попробуйте ещё раз.'}));}
  finally{busy.current=false;}
 }
 useEffect(()=>{
  alive.current=true;void load();
  const unsubscribe=subscribeActivity(row=>{if(alive.current)setState(current=>({...current,entries:merge(current.entries,[normalize(row)])}));});
  return()=>{alive.current=false;unsubscribe();};
 },[]);
 return {...state,load};
}
