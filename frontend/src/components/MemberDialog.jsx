import EmptyState from './EmptyState';
import {useEffect,useRef,useState} from 'react';
import Dialog from './Dialog';
import ConfirmationDialog from './ConfirmationDialog';
import Icon from './Icons';
import {supabase} from '../lib/supabase';
import DisclosureField from './DisclosureField';
import LoginLoader from './LoginLoader';
import Snackbar from './Snackbar';
import ActivityTracker from './ActivityTracker';
import {districtTitle} from '../lib/districts';
import {readRegistrationActivity,activityLabel} from '../lib/registrationActivity';
import {memberStatusLabel} from '../lib/memberStatus';
import {bookTerms,languages,normalizeTelegram,bookAddedDate} from '../lib/books';
export {activityDate as memberDate} from '../lib/dates';
export default function MemberDialog({member:initialMember,onClose,onStatusChange,onDeleted}) {
 const [member,setMember]=useState(initialMember),[confirm,setConfirm]=useState(null),[busy,setBusy]=useState(false),[actionError,setActionError]=useState(''),[notice,setNotice]=useState(''),[noticeType,setNoticeType]=useState('success');
 const lock=useRef(false);
 const [section,setSection]=useState('personal');
 const sectionProps=id=>({open:section===id,onOpenChange:open=>setSection(open?id:null)});
 const pending=member.status==='telegram_verified'&&Boolean(member.registration_completed_at)&&!member.approved_at;
 const archived=['blocked','archived'].includes(member.status);
 async function changeBlock(unblock=false){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try {
   const {data,error}=await supabase.rpc(unblock?'bookshelf_restore_member':'bookshelf_archive_member',{p_user_id:member.user_id});
   if(error||!data?.status||(unblock?['blocked','archived'].includes(data.status):data.status!=='archived'))throw new Error();
   const updated={...member,...data};if(unblock&&updated.registration_completed_at)updated.status=updated.approved_at?'active':'telegram_verified';setMember(updated);onStatusChange?.(updated);setConfirm(null);setNoticeType('success');setNotice(unblock?'Участник восстановлен':'Участник архивирован');
  }catch{setActionError(unblock?'Не удалось восстановить пользователя. Попробуйте ещё раз.':'Не удалось архивировать пользователя. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function approve(){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try{
   const {data,error}=await supabase.rpc('bookshelf_approve_member',{p_user_id:member.user_id});
   if(error||data?.status!=='active')throw new Error();
   const updated={...member,...data};setMember(updated);onStatusChange?.(updated);setConfirm(null);setNoticeType('success');setNotice('Участник подтверждён. Книги опубликованы');
  }catch{setActionError('Не удалось подтвердить участника. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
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
 const membership=(member.approved_at||['active','registered'].includes(member.status))?['Участник','registered']:member.registration_completed_at?['Ожидает подтверждения','pending']:member.status==='telegram_started'||member.status==='pending'?['Регистрация','pending']:['Посетитель','visitor'];
 const fields=[['ID',member.user_id],['Имя участника',member.display_name],['Местоположение по IP',[member.first_location?.city,member.first_location?.region,member.first_location?.country].filter((value,index,values)=>value&&values.indexOf(value)===index).join(', ')],['Имя из Telegram',member.telegram_first_name],['Фамилия из Telegram',member.telegram_last_name],['Telegram',contact?<a href={contact} rel="noreferrer">@{new URL(contact).pathname.replace(/\//g,'')}</a>:null],['Район',districtTitle(member.district_id,member.custom_district,member.district)],['Статус',<div className="member-status-controls"><span className={'member-status '+member.status}>{memberStatusLabel(member.status)}</span>{pending&&!member.is_admin&&<div className="member-review-actions"><button type="button" disabled={busy} title="Подтвердить участника" aria-label="подтвердить участника" onClick={()=>{setActionError('');setConfirm('approve');}}><Icon name="check"/></button><button type="button" className="member-unblock" disabled={busy} title="Архивировать участника" aria-label="архивировать" onClick={()=>{setActionError('');setConfirm('archive');}}><Icon name="archive"/></button></div>}</div>],['Членство',<span className={`membership-chip ${membership[1]}`}>{membership[0]}</span>]];
 const stages=readRegistrationActivity(member.timestamp).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));

 return <><Dialog busy={busy} titleId="member-title" title="Карточка участника" onClose={onClose} className="member-dialog">
  <DisclosureField label="Личные данные" {...sectionProps('personal')} className="member-personal"><div className="member-accordion-content"><dl className="member-details">{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd title={typeof value==='string'?value:undefined}>{value||'—'}</dd></div>)}</dl></div></DisclosureField>
  <ActivityTracker {...sectionProps('history')} title="История регистрации" entries={stages.map((entry,index)=>({id:index,label:activityLabel(entry.status),date:entry.date,tone:entry.status.includes('failed')?'red':['blocked','unblocked'].includes(entry.status)?'gray':'green'}))}/>

  <DisclosureField className="member-books" {...sectionProps('books')} label={`Книги участника${!state.loading?` (${state.books.length})`:''}`}><div className="member-accordion-content member-books-content">
   {state.loading?<p role="status">Загружаем книги…</p>:state.error?<p role="alert">{state.error}</p>:state.books.length?<ul>{state.books.map(book=><li key={book.id}><strong>{book.title}</strong><p>{[languages[book.language],bookAddedDate(book.created_at),bookTerms(book),districtTitle(book.district_id,book.custom_district,book.district)].filter(Boolean).join(' · ')}</p>{book.publication_status==='pre_published'&&<span className="shelf-state-chip awaiting-publication">Ожидает публикации</span>}{book.deleted_at&&<span className="registration-note">Снята с полки</span>}</li>)}</ul>:<EmptyState/>}
  </div></DisclosureField><div className="dialog-actions member-actions"><button type="button" className="secondary" disabled={busy} onClick={onClose}>закрыть</button><div className="member-action-controls">{!member.is_admin&&<button type="button" className="profile-logout member-delete" disabled={busy} onClick={()=>{setActionError('');setConfirm('delete');}}>удалить</button>}{!member.is_admin&&!pending&&<button type="button" className="member-unblock" disabled={busy} onClick={()=>{setActionError('');setConfirm(archived?'restore':'archive');}}>{archived?'восстановить':'архивировать'}</button>}</div></div>
  {notice&&<Snackbar key={notice} error={noticeType==='error'} onClose={()=>setNotice('')}>{notice}</Snackbar>}
  {!confirm&&actionError&&<Snackbar key={actionError} error>{actionError}</Snackbar>}
 </Dialog>
 {confirm&&<ConfirmationDialog titleId="member-confirm-title" title={confirm==='delete'?'Удалить участника?':confirm==='approve'?'Подтвердить участника?':confirm==='restore'?'Восстановить участника?':'Архивировать пользователя?'} onClose={()=>setConfirm(null)} busy={busy} className="block-member-dialog standard-padding" onConfirm={()=>confirm==='delete'?remove():confirm==='approve'?approve():changeBlock(confirm==='restore')} destructive={confirm==='delete'} confirmLabel={confirm==='delete'?'удалить':confirm==='approve'?'подтвердить':confirm==='restore'?'восстановить':'архивировать'}>
  <p>{confirm==='delete'?'Вы уверены, что хотите удалить участника? Его профиль и все его книги будут удалены без возможности восстановления.':confirm==='approve'?'Вы уверены, что хотите добавить пользователя в клуб? Все его книги, ожидающие публикации, появятся на общей полке.':confirm==='restore'?'Вы уверены, что хотите восстановить участника? Его книги останутся снятыми с полки.':pending?'Вы уверены, что хотите архивировать пользователя? Все его книги будут сняты с полки. Его заявка будет отклонена, а книги, ожидающие публикации, не появятся на общей полке.':'Вы уверены, что хотите архивировать пользователя? Все его книги будут сняты с полки. При восстановлении участника они останутся снятыми.'}</p><p className="confirmation-book-title">{member.display_name||'—'}</p>
  {actionError&&<p role="alert" className="form-error">{actionError}</p>}
 </ConfirmationDialog>}
 <LoginLoader active={busy} label={confirm==='delete'?'Удаляем участника и книги…':'Обновляем статус…'}/></>;
}
