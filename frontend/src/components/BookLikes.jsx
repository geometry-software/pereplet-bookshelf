import {useCallback,useEffect,useState,useSyncExternalStore} from 'react';
import Dialog from './Dialog';
import NoticePanel from './NoticePanel';
import Icon from './Icons';
import InputField from './InputField';
import Snackbar from './Snackbar';
import {supabase} from '../lib/supabase';
export function BookLikersDialog({book,onClose}){
 const [state,setState]=useState({loading:true,people:[],error:''});
 useEffect(()=>{
  let alive=true;const controller=new AbortController();
  setState(current=>({...current,loading:true,error:''}));
  const request=supabase.rpc('bookshelf_book_likers',{p_book_id:book.id});
  Promise.resolve(request.abortSignal?request.abortSignal(controller.signal):request).then(({data,error})=>{
   if(!alive)return;if(error)throw error;setState({loading:false,people:data||[],error:''});
  }).catch(()=>{if(alive)setState(current=>({...current,loading:false,error:'Не удалось загрузить список. Попробуйте ещё раз.'}));});
  return()=>{alive=false;controller.abort();};
 },[book.id]);
 return <Dialog titleId="book-likers-title" title="Кому понравилось" onClose={onClose} className="notice-dialog">
  <NoticePanel>
   {state.loading?<p role="status">Загружаем список…</p>:state.error?<p role="alert" className="form-error">{state.error}</p>:state.people.length?<ul className="book-likers-list">{state.people.map(person=><li key={person.user_id}><strong>{person.display_name||'Участник'}</strong>{person.comment&&<p className="book-like-comment">{person.comment}</p>}</li>)}</ul>:<p className="book-likes-empty">Пока никто не поставил лайк</p>}
  </NoticePanel>
 </Dialog>;
}
function BookLikeActionDialog({liked,onConfirm,onClose}){
 const [comment,setComment]=useState('');
 const actions=<><button type="button" className="secondary" onClick={onClose}>отмена</button><button type="submit">{liked?'убрать':'понравилась'}</button></>;
 return <Dialog titleId="like-action-title" title={liked?'Вы хотите убрать ваш лайк?':'Понравилась книга?'} onClose={onClose} className="notice-dialog">
  <form onSubmit={event=>{event.preventDefault();onConfirm(comment.trim());}}><NoticePanel actionsClassName="dialog-actions" actions={actions}>{!liked&&<InputField id="like-comment" label="Хотите добавить комментарий?" value={comment} onChange={event=>setComment(event.target.value)} maxLength={500} placeholder="Необязательно"/>}</NoticePanel></form>
 </Dialog>;
}
export default function BookLikes({book,store}){
 const subscribe=useCallback(listener=>store.subscribe(book.id,listener),[store,book.id]);
 const snapshot=useCallback(()=>store.getSnapshot(book.id,book),[store,book]);
 const {count,liked,error}=useSyncExternalStore(subscribe,snapshot);
 const [open,setOpen]=useState(false),[actionOpen,setActionOpen]=useState(false);
 const ownBook=book.owner_user_id===store.userId;
 useEffect(()=>{store.seed(book);},[store,book]);
 return <><div className="book-likes"><button type="button" className="book-like-count" aria-label={`Кому понравилась книга «${book.title}»: ${count}`} onClick={()=>setOpen(true)}>{count}</button><button type="button" className={`card-icon-button book-like-heart${liked?' is-liked':''}`} disabled={ownBook} title={ownBook?'Нельзя поставить лайк своей книге':liked?'Убрать лайк':'Поставить лайк'} aria-label={ownBook?'Нельзя поставить лайк своей книге':`${liked?'Убрать лайк':'Поставить лайк'} книге «${book.title}»`} aria-pressed={liked} onClick={()=>setActionOpen(true)}><Icon name="heart"/></button></div>
  {open&&<BookLikersDialog {...{book}} onClose={()=>setOpen(false)}/>}
  {actionOpen&&<BookLikeActionDialog liked={liked} onClose={()=>setActionOpen(false)} onConfirm={comment=>{store.setLiked(book.id,!liked,comment);setActionOpen(false);}}/>}
  {error&&<Snackbar key={error} error duration={4000} onClose={()=>store.clearError(book.id)}>{error}</Snackbar>}
 </>;
}
