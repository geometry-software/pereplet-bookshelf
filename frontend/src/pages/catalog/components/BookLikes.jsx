import EmptyState from '../../../components/ui/EmptyState';
import {useCallback,useEffect,useId,useRef,useSyncExternalStore} from 'react';
import AnchoredPopover from '../../../components/ui/AnchoredPopover';
import Icon from '../../../components/ui/Icons';
import Snackbar from '../../../components/ui/Snackbar';
import TelegramAvatar from '../../../components/shared/TelegramAvatar';
import useBookLikers from '../../../hooks/useBookLikers';
export function BookLikersPopover({people,anchorRef,id,onClose}){
 return <AnchoredPopover anchorRef={anchorRef} id={id} title="Кому понравилось" onClose={onClose} className="book-likers-popover" maxHeight={200}>
  {people.length?<ul className="book-likers-list">{people.map(person=><li key={person.user_id}><TelegramAvatar profile={person} size={40} captureOwn={false}/><span>{person.display_name||'Участник'}</span></li>)}</ul>:<EmptyState/>}
 </AnchoredPopover>;
}
export default function BookLikes({book,store}){
 const subscribe=useCallback(listener=>store.subscribe(book.id,listener),[store,book.id]);
 const snapshot=useCallback(()=>store.getSnapshot(book.id,book),[store,book]);
 const {count,liked,error}=useSyncExternalStore(subscribe,snapshot);
 const {people,loading,listError,showPeople,close,clearError}=useBookLikers(book.id);
 const countButton=useRef(null),popoverId=useId();
 useEffect(()=>{store.seed(book);},[store,book]);
 return <><div className="book-likes"><button type="button" className={`card-icon-button book-like-heart${liked?' is-liked':''}`} title={liked?'Убрать лайк':'Поставить лайк'} aria-label={`${liked?'Убрать лайк':'Поставить лайк'} книге «${book.title}»`} aria-pressed={liked} onClick={()=>store.toggle(book.id)}><Icon name="heart"/></button><button ref={countButton} type="button" aria-haspopup="dialog" aria-expanded={people!==null} aria-controls={popoverId} className="book-like-count" title="Кому понравилось" aria-label={`Кому понравилась книга «${book.title}»: ${count}`} aria-busy={loading} disabled={loading} onClick={showPeople}>{loading?<span className="inline-spinner" role="status" aria-label="Загружаем лайки"/>:count}</button></div>
  {people!==null&&<BookLikersPopover people={people} anchorRef={countButton} id={popoverId} onClose={close}/>}
  {(error||listError)&&<Snackbar key={error||listError} error duration={4000} onClose={()=>{store.clearError(book.id);clearError();}}>{error||listError}</Snackbar>}
 </>;
}
