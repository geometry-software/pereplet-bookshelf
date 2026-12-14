import EmptyState from './EmptyState';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useOutletContext} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import MemberDialog from './MemberDialog';
import MemberStatusDialog from './MemberStatusDialog';
import Snackbar from './Snackbar';
import Icon from './Icons';
import {districtTitle} from '../lib/districts';
import {memberStatusLabel,normalizeMemberStatus,canReviewMember} from '../lib/memberStatus';
import {readMemberSort,saveMemberSort} from '../lib/memberSort';
export default function AdminUsers() {
 const {setAdminInfo,registerRefresh,onMemberBooksChange}=useOutletContext();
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
   const query=supabase.rpc('bookshelf_all_members');
   const {data,error}=await (query.abortSignal?query.abortSignal(AbortSignal.timeout(15000)):query);
   if(error)throw error;if(request!==version.current)return false;
   setState({users:data.users.map(member=>({...member,status:normalizeMemberStatus(member),district:districtTitle(member.district_id,member.custom_district,member.district)})),loading:false,error:''});setAdminInfo({total:data.total,loading:false});return true;
  }catch{if(request===version.current){setState(s=>({...s,loading:false,error:'Не удалось загрузить участников. Попробуйте ещё раз.'}));setAdminInfo(s=>({...s,loading:false}));}return false;}
 },[setAdminInfo]);
 useEffect(()=>{registerRefresh(load);void load();return()=>{version.current++;registerRefresh(null);};},[load,registerRefresh]);
 const statusChanged=(updated,message)=>{version.current++;setState(current=>({...current,loading:false,error:'',users:current.users.map(member=>member.user_id===updated.user_id?updated:member)}));setSelected(current=>current?.user_id===updated.user_id?updated:current);setAdminInfo(current=>({...current,loading:false}));setNotice(message);onMemberBooksChange?.();};
 return <>
  {state.error&&<p role="alert" className="form-error">{state.error}</p>}
  <div className="members-table-wrap" aria-busy={state.loading}><table className="members-table"><caption className="sr-only">Участники клуба</caption><thead><tr>{[['display_name','Имя'],['status','Статус'],['district','Район']].map(([key,label])=><th key={key} aria-sort={sort.key===key?(sort.direction==='asc'?'ascending':'descending'):'none'}><button type="button" className="member-sort" onClick={()=>sortBy(key)}>{label}<Icon name={sort.key===key?(sort.direction==='asc'?'chevronUp':'chevronDown'):'sort'}/></button></th>)}</tr></thead>
   <tbody>{sorted.map(member=><tr key={member.user_id}><td><button type="button" className="member-name" aria-haspopup="dialog" aria-label={`Информация: ${member.display_name}`} onClick={()=>setSelected(member)}>{member.display_name}</button></td><td>{!canReviewMember(member)?<span className={'member-status '+member.status}>{statusLabel(member)}</span>:<button type="button" className={'member-status member-status-button '+member.status} aria-haspopup="dialog" aria-label={`Статус: ${member.display_name} — ${statusLabel(member)}`} onClick={()=>setStatusMember(member)}>{statusLabel(member)}</button>}</td><td>{member.district||'—'}</td></tr>)}</tbody>
  </table></div>
  {!state.users.length&&!state.error&&!state.loading&&<EmptyState/>}
  {selected&&<MemberDialog member={selected} onStatusChange={statusChanged} onDeleted={removed=>{version.current++;setSelected(null);setState(current=>({...current,users:current.users.filter(member=>member.user_id!==removed.user_id),loading:false,error:''}));setAdminInfo(current=>({...current,total:typeof current.total==='number'?Math.max(0,current.total-1):current.total,loading:false}));setNotice({text:'Участник и его книги удалены',error:false});onMemberBooksChange?.();}} onClose={()=>setSelected(null)}/>}
  {statusMember&&<MemberStatusDialog member={statusMember} onClose={()=>setStatusMember(null)} onStatusChange={statusChanged}/>}
  {notice&&<Snackbar key={notice.text} error={notice.error} onClose={()=>setNotice(null)}>{notice.text}</Snackbar>}
 </>;
}
