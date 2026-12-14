import EmptyState from './EmptyState';
import {useEffect,useRef,useState} from 'react';
import Dialog from './Dialog';
import MemberStatusDialog from './MemberStatusDialog';
import ConfirmationDialog from './ConfirmationDialog';
import {supabase} from '../lib/supabase';
import DisclosureField from './DisclosureField';
import LoginLoader from './LoginLoader';
import ActivityTracker from './ActivityTracker';
import ActivityInfo from './ActivityInfo';
import {districtTitle} from '../lib/districts';
import {readRegistrationActivity,activityLabel,registrationActivityTone,REGISTRATION_ACTIVITY_TYPES} from '../lib/registrationActivity';
import {activityDate} from '../lib/dates';
import {memberStatusLabel,canArchiveMember,canRestoreMember} from '../lib/memberStatus';
import {bookTerms,languages,normalizeTelegram,bookAddedDate} from '../lib/books';
export {activityDate as memberDate};
export default function MemberDialog({member:initialMember,onClose,onDeleted,onStatusChange}) {
 const [changedMember,setChangedMember]=useState(null);
 const member=changedMember?.user_id===initialMember.user_id?{...initialMember,...changedMember}:initialMember;
 const [statusAction,setStatusAction]=useState(null);
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[actionError,setActionError]=useState('');
 const lock=useRef(false);
 const [section,setSection]=useState('personal');
 const sectionProps=id=>({open:section===id,onOpenChange:open=>setSection(open?id:null)});
 async function remove(){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try{
   const {data,error}=await supabase.rpc('bookshelf_delete_member',{p_user_id:member.user_id});
   if(error||data?.deleted!==true)throw new Error();
   setConfirm(null);onDeleted?.({...data,user_id:member.user_id});onClose();
  }catch{setActionError('Не удалось удалить участника. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 const [state,setState]=useState({books:[],loading:true,error:''});
 useEffect(()=>{
  let alive=true;
  supabase.rpc('bookshelf_member_books',{p_user_id:member.user_id}).then(({data,error})=>{
   if(!alive)return;if(error)throw error;setState({books:data||[],loading:false,error:''});
  }).catch(()=>{if(alive)setState({books:[],loading:false,error:'Не удалось загрузить книги участника.'});});
  return()=>{alive=false;};
 },[member.user_id,member.approved_at]);
 const contact=normalizeTelegram(member.telegram_url||(member.username?'@'+member.username:''));
 const telegramVerified=Boolean(member.verified_at||member.telegram_verified_at||member.telegram_id||member.registration_completed_at||['telegram_verified','active','registered'].includes(member.status));
 const clubMember=Boolean(member.approved_at);
 const fields=[
  ['ID',member.user_id],
  ...(telegramVerified?[['Имя участника',member.display_name]]:[]),
  ['Местоположение по IP',[member.first_location?.city,member.first_location?.region,member.first_location?.country].filter((value,index,values)=>value&&values.indexOf(value)===index).join(', ')],
  ...(telegramVerified?[
   ['Имя из Telegram',member.telegram_first_name],['Фамилия из Telegram',member.telegram_last_name],
   ['Telegram',contact?<a href={contact} rel="noreferrer">@{new URL(contact).pathname.replace(/\//g,'')}</a>:null],
   ['Район',districtTitle(member.district_id,member.custom_district,member.district)],
  ]:[]),
  ['Статус',<span className={'member-status '+member.status}>{memberStatusLabel(member.status)}</span>],
  ['Дата первого визита',activityDate(member.first_visit||member.first_connected_at)],
  ...(clubMember?[['Членство',<span className="membership-chip registered">Участник</span>]]:[]),
 ];
 const stages=readRegistrationActivity(member.timestamp).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));

 return <><Dialog busy={busy} titleId="member-title" title="Карточка участника" onClose={onClose} className="member-dialog">
  <DisclosureField label="Личные данные" {...sectionProps('personal')} className="member-personal"><div className="member-accordion-content"><dl className="member-details">{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd title={typeof value==='string'?value:undefined}>{value||'—'}</dd></div>)}</dl></div></DisclosureField>
  <ActivityTracker {...sectionProps('history')} title={<>История регистрации <ActivityInfo title="События регистрации" items={REGISTRATION_ACTIVITY_TYPES}/></>} entries={stages.map((entry,index)=>({id:index,label:activityLabel(entry.status),date:entry.date,tone:registrationActivityTone(entry.status)}))}/>

  <DisclosureField className="member-books" {...sectionProps('books')} label={`Книги участника${!state.loading?` (${state.books.length})`:''}`}><div className="member-accordion-content member-books-content">
   {state.loading?<p role="status">Загружаем книги…</p>:state.error?<p role="alert">{state.error}</p>:state.books.length?<ul>{state.books.map(book=><li key={book.id}><strong>{book.title}</strong><p>{[languages[book.language],bookAddedDate(book.created_at),bookTerms(book),districtTitle(book.district_id,book.custom_district,book.district)].filter(Boolean).join(' · ')}</p>{book.publication_status==='pre_published'&&<span className="shelf-state-chip awaiting-publication">Ожидает публикации</span>}{(book.deleted_at||book.available===false)&&<span className="registration-note">Снята с полки</span>}</li>)}</ul>:<EmptyState/>}
  </div></DisclosureField>{!member.is_admin&&<div className="dialog-actions member-actions"><div className="member-action-controls">{canArchiveMember(member)&&<button type="button" className="member-unblock" disabled={busy} onClick={()=>setStatusAction('archive')}>архивировать</button>}{canRestoreMember(member)&&<button type="button" className="member-unblock" disabled={busy} onClick={()=>setStatusAction('restore')}>восстановить</button>}{!member.is_admin&&<button type="button" className="profile-logout member-delete" disabled={busy} onClick={()=>{setActionError('');setConfirm(true);}}>удалить</button>}</div></div>}
 </Dialog>
 {confirm&&<ConfirmationDialog titleId="member-confirm-title" title="Удалить участника?" onClose={()=>setConfirm(false)} busy={busy} className="block-member-dialog standard-padding" onConfirm={remove} destructive confirmLabel="удалить">
  <p>Вы уверены, что хотите удалить участника вместе со всеми его книгами?</p>
  <p className="confirmation-warning">Внимание! Все данные пользователя будут удалены. Это действие безвозвратно.</p>
  <p className="confirmation-book-title">{member.display_name||'—'}</p>
  {actionError&&<p role="alert" className="form-error">{actionError}</p>}
 </ConfirmationDialog>}
 {statusAction&&<MemberStatusDialog member={member} initialAction={statusAction} onClose={()=>setStatusAction(null)} onStatusChange={(updated,message)=>{setChangedMember(updated);setState(current=>({...current,books:current.books.map(book=>updated.status==='archived'?{...book,available:false}:book)}));onStatusChange?.(updated,message);}}/>}
 <LoginLoader active={busy} label="Удаляем участника и книги…"/></>;
}
