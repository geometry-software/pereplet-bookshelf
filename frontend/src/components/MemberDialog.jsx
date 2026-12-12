import {useEffect,useRef,useState} from 'react';
import Dialog from './Dialog';
import {supabase} from '../lib/supabase';
import Icon from './Icons';
import AnimatedDetails from './AnimatedDetails';
import LoginLoader from './LoginLoader';
import Snackbar from './Snackbar';
import {readRegistrationActivity,activityLabel} from '../lib/registrationActivity';
import {memberStatusLabel} from '../lib/memberStatus';
import {bookTerms,languages,normalizeTelegram,bookAddedDate} from '../lib/books';
export const memberDate=value=>value?new Intl.DateTimeFormat('ru',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value)).replace(/\s*\u0433\./u,''):'—';
export default function MemberDialog({member:initialMember,onClose,onStatusChange}) {
 const [member,setMember]=useState(initialMember),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[actionError,setActionError]=useState(''),[notice,setNotice]=useState(''),[noticeType,setNoticeType]=useState('success');
 const lock=useRef(false);
 async function changeBlock(unblock=false){
  if(lock.current)return;lock.current=true;setBusy(true);setActionError('');
  try {
   const {data,error}=await supabase.rpc(unblock?'bookshelf_unblock_member':'bookshelf_block_member',{p_user_id:member.user_id});
   if(error||!data?.status||(unblock?data.status==='blocked':data.status!=='blocked'))throw new Error();
   const updated={...member,...data};setMember(updated);onStatusChange?.(updated);setConfirm(false);setNoticeType(unblock?'success':'error');setNotice(unblock?'Пользователь разблокирован':'Пользователь заблокирован');
  }catch{setActionError(unblock?'Не удалось разблокировать пользователя. Попробуйте ещё раз.':'Не удалось заблокировать пользователя. Попробуйте ещё раз.');}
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
 const membership=(member.registration_completed_at||member.status==='registered')?['Участник','registered']:member.status==='telegram_started'||member.status==='pending'?['Регистрация','pending']:['Посетитель','visitor'];
 const fields=[['ID',member.user_id],['Имя участника',member.display_name],['Местоположение по IP',[member.first_location?.city,member.first_location?.region,member.first_location?.country].filter((value,index,values)=>value&&values.indexOf(value)===index).join(', ')],['Имя из Telegram',member.telegram_first_name],['Фамилия из Telegram',member.telegram_last_name],['Telegram',contact?<a href={contact} rel="noreferrer">@{new URL(contact).pathname.replace(/\//g,'')}</a>:null],['Район',member.district],['Статус',<span className={'member-status '+member.status}>{memberStatusLabel(member.status)}</span>],['Членство',<span className={`membership-chip ${membership[1]}`}>{membership[0]}</span>]];
 const stages=readRegistrationActivity(member.timestamp);

 return <><Dialog busy={busy} titleId="member-title" title="Карточка участника" onClose={onClose} className="member-dialog">
  <dl className="member-details">{fields.map(([label,value])=><div key={label}><dt>{label}:</dt><dd>{value||'—'}</dd></div>)}</dl>
  <AnimatedDetails className="member-tracker" summary={<>История регистрации<Icon name="chevronDown"/></>}><div className="member-accordion-content"><ol>{stages.map((entry,index)=><li key={index} className={entry.status.includes('failed')||entry.status==='blocked'?'activity-failed':'completed'}><span>{activityLabel(entry.status)}</span><time dateTime={entry.date}>{memberDate(entry.date)}</time></li>)}</ol>{!stages.length&&<p className="registration-note">История пока пуста</p>}</div></AnimatedDetails>
  <AnimatedDetails className="member-tracker member-books" defaultOpen summary={<>Книги участника{!state.loading&&` (${state.books.length})`}<Icon name="chevronDown"/></>}><div className="member-accordion-content member-books-content">
   {state.loading?<p role="status">Загружаем книги…</p>:state.error?<p role="alert">{state.error}</p>:state.books.length?<ul>{state.books.map(book=><li key={book.id}><strong>{book.title}</strong><p>{[languages[book.language],bookAddedDate(book.created_at),bookTerms(book),book.district].filter(Boolean).join(' · ')}</p>{book.deleted_at&&<span className="registration-note">Снята с полки</span>}</li>)}</ul>:<p className="empty-books">ПОКА НЕТ ДОБАВЛЕННЫХ КНИГ</p>}
  </div></AnimatedDetails><div className="dialog-actions member-actions">{!member.is_admin&&<button type="button" className={member.status==='blocked'?'member-unblock':'profile-logout'} disabled={busy} onClick={()=>{setActionError('');if(member.status==='blocked')changeBlock(true);else setConfirm(true);}}>{member.status==='blocked'?'разблокировать':'блокировать'}</button>}<button type="button" className="secondary" disabled={busy} onClick={onClose}>закрыть</button></div>
  {notice&&<Snackbar key={notice} error={noticeType==='error'} onClose={()=>setNotice('')}>{notice}</Snackbar>}
  {!confirm&&actionError&&<Snackbar key={actionError} error>{actionError}</Snackbar>}
 </Dialog>
 {confirm&&<Dialog titleId="block-title" title="Заблокировать пользователя?" onClose={()=>setConfirm(false)} busy={busy} className="block-member-dialog">
  <p>Вы уверены, что хотите заблокировать пользователя?</p><p><strong>{member.display_name}</strong></p>
  {actionError&&<p role="alert" className="form-error">{actionError}</p>}
  <div className="dialog-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setConfirm(false)}>отмена</button><button type="button" className="profile-logout" disabled={busy} onClick={()=>changeBlock()}>блокировать</button></div>
 </Dialog>}
 <LoginLoader active={busy} label="Обновляем статус…"/></>;
}
