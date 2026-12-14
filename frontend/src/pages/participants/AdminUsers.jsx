import EmptyState from '../../components/ui/EmptyState';
import {useOutletContext} from 'react-router-dom';
import MemberDialog from './components/MemberDialog';
import MemberStatusDialog from './components/MemberStatusDialog';
import Snackbar from '../../components/ui/Snackbar';
import Icon from '../../components/ui/Icons';
import {canReviewMember} from '../../models/member';
import useAdminMembers from '../../hooks/useAdminMembers';
export default function AdminUsers(){
 const context=useOutletContext();
 const {state,selected,setSelected,notice,setNotice,statusMember,setStatusMember,sort,sorted,sortBy,statusLabel,statusChanged,onDeleted}=useAdminMembers(context);
 return <>
  {state.error&&<p role="alert" className="form-error">{state.error}</p>}
  <div className="members-table-wrap" aria-busy={state.loading}><table className="members-table"><caption className="sr-only">Участники клуба</caption><thead><tr>{[['display_name','Имя'],['status','Статус'],['district','Район']].map(([key,label])=><th key={key} aria-sort={sort.key===key?(sort.direction==='asc'?'ascending':'descending'):'none'}><button type="button" className="member-sort" onClick={()=>sortBy(key)}>{label}<Icon name={sort.key===key?(sort.direction==='asc'?'chevronUp':'chevronDown'):'sort'}/></button></th>)}</tr></thead>
   <tbody>{sorted.map(member=><tr key={member.user_id}><td><button type="button" className="member-name" aria-haspopup="dialog" aria-label={`Информация: ${member.display_name}`} onClick={()=>setSelected(member)}>{member.display_name}</button></td><td>{!canReviewMember(member)?<span className={'member-status '+member.status}>{statusLabel(member)}</span>:<button type="button" className={'member-status member-status-button '+member.status} aria-haspopup="dialog" aria-label={`Статус: ${member.display_name} — ${statusLabel(member)}`} onClick={()=>setStatusMember(member)}>{statusLabel(member)}</button>}</td><td>{member.district||'—'}</td></tr>)}</tbody>
  </table></div>
  {!state.users.length&&!state.error&&!state.loading&&<EmptyState/>}
  {selected&&<MemberDialog member={selected} onStatusChange={statusChanged} onDeleted={onDeleted} onClose={()=>setSelected(null)}/>}
  {statusMember&&<MemberStatusDialog member={statusMember} onClose={()=>setStatusMember(null)} onStatusChange={statusChanged}/>}
  {notice&&<Snackbar key={notice.text} error={notice.error} onClose={()=>setNotice(null)}>{notice.text}</Snackbar>}
 </>;
}
