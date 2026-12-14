import {useEffect,useRef,useState} from 'react';
import {hasSeenApproval,markApprovalSeen} from '../lib/approvalNotice';
export default function useApprovalNotice(userId,approvedAt,isAdmin=false,enabled=true){
 const stamp=enabled&&userId&&approvedAt&&!isAdmin?`${userId}|${approvedAt}`:'';
 const active=useRef(null),[visibleStamp,setVisibleStamp]=useState('');
 useEffect(()=>{
  if(!stamp){active.current=null;setVisibleStamp('');return;}
  let current=active.current;
  if(current?.stamp!==stamp){
   if(hasSeenApproval(userId,approvedAt)){setVisibleStamp('');return;}
   current={stamp,expiresAt:Date.now()+20000};active.current=current;
   // Consume immediately: reloading must not show the same approval again.
   markApprovalSeen(userId,approvedAt);
  }
  // Retain the deadline across StrictMode's effect replay.
  const remaining=current.expiresAt-Date.now();
  if(remaining<=0){setVisibleStamp('');return;}
  setVisibleStamp(stamp);
  const timer=setTimeout(()=>setVisibleStamp(value=>value===stamp?'':value),remaining);
  return()=>clearTimeout(timer);
 },[stamp,userId,approvedAt]);
 return Boolean(stamp&&visibleStamp===stamp);
}
