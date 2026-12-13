import {useEffect,useRef,useState} from 'react';
import Dialog from './Dialog';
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
export default function MemberDialog({member:initialMember,onClose,onStatusChange}) {
 const [member,setMember]=useState(initialMember),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[actionError,setActionError]=useState(''),[notice,setNotice]=useState(''),[noticeType,setNoticeType]=useState('success');
 const lock=useRef(false);
 const archived=['blocked','archived'].includes(member.status);
 async function changeBlock(unblock=false){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try {
   const {data,error}=await supabase.rpc(unblock?'bookshelf_restore_member':'bookshelf_archive_member',{p_user_id:member.user_id});
   if(error||!data?.status||(unblock?['blocked','archived'].includes(data.status):data.status!=='archived'))throw new Error();
   const updated={...member,...data};if(unblock&&updated.registration_completed_at)updated.status=updated.approved_at?'active':'telegram_verified';setMember(updated);onStatusChange?.(updated);setConfirm(false);setNoticeType('success');setNotice(unblock?'Участник восстановлен':'Участник архивирован');
  }catch{setActionError(unblock?'Не удалось восстановить пользователя. Попробуйте ещё раз.':'Не удалось архивировать пользователя. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 async function approve(){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try{
   const {data,error}=await supabase.rpc('bookshelf_approve_member',{p_user_id:member.user_id});
   if(error||data?.status!=='active')throw new Error();
   const updated={...member,...data};setMember(updated);onStatusChange?.(updated);setNoticeType('success');setNotice('Участник подтверждён. Книги опубликованы');
  }catch{setActionError('Не удалось подтвердить участника. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 const [state,setState]=useState({books:[],loading:true,error:''});
 useEffect(()=>{
  let alive=true;
  supabase.rpc('bookshelf_member_books',{p_user_id:member.user_id}).then(({data,error})=>{
   if(!alive)return;if(error)throw error;setState({books:data||[],loading:false,error:''});
  }).catch(()=>{if(alive)setState({books:[],loading:false,error:'Не удалось загрузить книги участника.'});});
  return()=>{alive=false;};
 },[member.user_id]);
 const contact=normalizeTelegram(member.telegram_url||(member.username?'@'+member.username:''));
 const membership=(member.approved_at||['active','registered'].includes(member.status))?['Участник','registered']:member.registration_completed_at?['Ожидает подтверждения','pending']:member.status==='telegram_started'||member.status==='pending'?['Регистрация','pending']:['Посетитель','visitor'];
 const fields=[['ID',member.user_id],['Имя участника',member.display_name],['Местоположение по IP',[member.first_location?.city,member.first_location?.region,member.first_location?.country].filter((value,index,values)=>value&&values.indexOf(value)===index).join(', ')],['Имя из Telegram',member.telegram_first_name],['Фамилия из Telegram',member.telegram_last_name],['Telegram',contact?<a href={contact} rel="noreferrer">@{new URL(contact).pathname.replace(/\//g,'')}</a>:null],['Район',districtTitle(member.district_id,member.custom_district,member.district)],['Статус',<span className={'member-status '+member.status}>{memberStatusLabel(member.status)}</span>],['Членство',<span className={`membership-chip ${membership[1]}`}>{membership[0]}</span>]];
 const stages=readRegistrationActivity(member.timestamp);

 return <><Dialog busy={busy} titleId="member-title" title="Карточка участника" onClose={onClose} className="member-dialog">
  <dl className="member-details">{fields.map(([label,value])=><div key={label}><dt>{label}:</dt><dd title={typeof value==='string'?value:undefined}>{value||'—'}</dd></div>)}</dl>
  <ActivityTracker title="История регистрации" entries={stages.map((entry,index)=>({id:index,label:activityLabel(entry.status),date:entry.date,tone:entry.status.includes('failed')?'red':['blocked','unblocked'].includes(entry.status)?'gray':'green'}))}/>

  <DisclosureField className="member-books" defaultOpen label={`Книги участника${!state.loading?` (${state.books.length})`:''}`}><div className="member-accordion-content member-books-content">
   {state.loading?<p role="status">Загружаем книги…</p>:state.error?<p role="alert">{state.error}</p>:state.books.length?<ul>{state.books.map(book=><li key={book.id}><strong>{book.title}</strong><p>{[languages[book.language],bookAddedDate(book.created_at),bookTerms(book),districtTitle(book.district_id,book.custom_district,book.district)].filter(Boolean).join(' · ')}</p>{book.publication_status==='pre_published'&&<span className="shelf-state-chip awaiting-publication">Ожидает публикации</span>}{book.deleted_at&&<span className="registration-note">Снята с полки</span>}</li>)}</ul>:<p className="empty-books">ПОКА НЕТ ДОБАВЛЕННЫХ КНИГ</p>}
  </div></DisclosureField><div className="dialog-actions member-actions">{!archived&&member.status==='telegram_verified'&&member.registration_completed_at&&<button type="button" disabled={busy} onClick={approve}>подтвердить участника</button>}{!member.is_admin&&<button type="button" className={archived?'member-unblock':'profile-logout'} disabled={busy} onClick={()=>{setActionError('');if(archived)changeBlock(true);else setConfirm(true);}}>{archived?'восстановить':'архивировать'}</button>}<button type="button" className="secondary" disabled={busy} onClick={onClose}>закрыть</button></div>
  {notice&&<Snackbar key={notice} error={noticeType==='error'} onClose={()=>setNotice('')}>{notice}</Snackbar>}
  {!confirm&&actionError&&<Snackbar key={actionError} error>{actionError}</Snackbar>}
 </Dialog>
 {confirm&&<Dialog titleId="block-title" title="Архивировать пользователя?" onClose={()=>setConfirm(false)} busy={busy} className="block-member-dialog">
  <p>Вы уверены, что хотите архивировать пользователя?</p><p><strong>{member.display_name}</strong></p>
  {actionError&&<p role="alert" className="form-error">{actionError}</p>}
  <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setConfirm(false)}>закрыть</button><button type="button" className="profile-logout" disabled={busy} onClick={()=>changeBlock()}>архивировать</button></div>
 </Dialog>}
 <LoginLoader active={busy} label="Обновляем статус…"/></>;
}
