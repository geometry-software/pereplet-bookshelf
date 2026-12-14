import {useCallback,useEffect,useRef,useState} from 'react';
import {loadMembers} from '../data/members';
import {districtTitle} from '../models/district';
import {memberStatusLabel,normalizeMemberStatus} from '../models/member';
import {readMemberSort,saveMemberSort} from '../lib/memberSort';
export default function useAdminMembers({setAdminInfo,registerRefresh,onMemberBooksChange}){
 const [state,setState]=useState({users:[],loading:true,error:''}),[selected,setSelected]=useState(null),[notice,setNotice]=useState(null),[statusMember,setStatusMember]=useState(null);
 const version=useRef(0);
 const [sort,setSort]=useState(readMemberSort);
 useEffect(()=>{saveMemberSort(sort);},[sort]);
 const statusLabel=member=>memberStatusLabel(member.status);
 const valueFor=member=>sort.key==='status'?statusLabel(member):member[sort.key]||'—';
 const sorted=[...state.users].sort((a,b)=>(String(valueFor(a)).localeCompare(String(valueFor(b)),'ru',{sensitivity:'base',numeric:true})||a.user_id.localeCompare(b.user_id))*(sort.direction==='asc'?1:-1));
 const sortBy=key=>setSort(current=>({key,direction:current.key===key&&current.direction==='asc'?'desc':'asc'}));
 const load=useCallback(async()=>{
  const request=++version.current;setState(s=>({...s,loading:true,error:''}));setAdminInfo(s=>({...s,loading:true}));
  try {
   const data=await loadMembers(AbortSignal.timeout(15000));
   if(request!==version.current)return false;
   setState({users:data.users.map(member=>({...member,status:normalizeMemberStatus(member),district:districtTitle(member.district_id,member.custom_district,member.district)})),loading:false,error:''});setAdminInfo({total:data.total,loading:false});return true;
  }catch{if(request===version.current){setState(s=>({...s,loading:false,error:'Не удалось загрузить участников. Попробуйте ещё раз.'}));setAdminInfo(s=>({...s,loading:false}));}return false;}
 },[setAdminInfo]);
 useEffect(()=>{registerRefresh(load);void load();return()=>{version.current++;registerRefresh(null);};},[load,registerRefresh]);
 const statusChanged=(updated,message)=>{version.current++;setState(current=>({...current,loading:false,error:'',users:current.users.map(member=>member.user_id===updated.user_id?updated:member)}));setSelected(current=>current?.user_id===updated.user_id?updated:current);setAdminInfo(current=>({...current,loading:false}));setNotice(message);onMemberBooksChange?.();};
 const onDeleted=removed=>{version.current++;setSelected(null);setState(current=>({...current,users:current.users.filter(member=>member.user_id!==removed.user_id),loading:false,error:''}));setAdminInfo(current=>({...current,total:typeof current.total==='number'?Math.max(0,current.total-1):current.total,loading:false}));setNotice({text:'Участник и его книги удалены',error:false});onMemberBooksChange?.();};
 return {state,selected,setSelected,notice,setNotice,statusMember,setStatusMember,sort,sorted,sortBy,statusLabel,statusChanged,onDeleted};
}
