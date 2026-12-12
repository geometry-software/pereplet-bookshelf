import {useCallback,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import Dialog from './Dialog';
import NoticePanel from './NoticePanel';
import Icon from './Icons';
import Snackbar from './Snackbar';
import TelegramAvatar from './TelegramAvatar';
import {supabase} from '../lib/supabase';
import {prepareAvatars} from '../lib/prepareAvatars';
export function BookLikersDialog({book,people,onClose}){
 return <Dialog titleId="book-likers-title" title="Кому понравилось" onClose={onClose} className="notice-dialog"><NoticePanel>
  {people.length?<ul className="book-likers-list">{people.map(person=><li key={person.user_id}><TelegramAvatar profile={person} size={50} captureOwn={false}/><span>{person.display_name||'Участник'}</span></li>)}</ul>:<p className="book-likes-empty">Пока никто не поставил лайк</p>}
 </NoticePanel></Dialog>;
}
export default function BookLikes({book,store}){
 const subscribe=useCallback(listener=>store.subscribe(book.id,listener),[store,book.id]);
 const snapshot=useCallback(()=>store.getSnapshot(book.id,book),[store,book]);
 const {count,liked,error}=useSyncExternalStore(subscribe,snapshot);
 const [people,setPeople]=useState(null),[loading,setLoading]=useState(false),[listError,setListError]=useState('');
 const request=useRef(null),alive=useRef(true);
 useEffect(()=>{store.seed(book);},[store,book]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current?.abort();};},[]);
 async function showPeople(){
  if(request.current)return;const controller=new AbortController();request.current=controller;setLoading(true);setListError('');
  try{
   const query=supabase.rpc('bookshelf_book_likers',{p_book_id:book.id});
   const {data,error}=await (query.abortSignal?query.abortSignal(controller.signal):query);if(error||!Array.isArray(data))throw new Error();
   let rows=data;const paths=[...new Set(data.map(person=>person.avatar_path).filter(Boolean))];
   if(paths.length){
    try{const signed=await supabase.storage.from('bookshelf-avatars').createSignedUrls(paths,3600);const urls=new Map((signed.data||[]).map(file=>[file.path,file.signedUrl]));rows=data.map(person=>({...person,avatar_url:urls.get(person.avatar_path)}));}catch{}
   }
   rows=await prepareAvatars(rows,controller.signal);
   if(alive.current&&!controller.signal.aborted)setPeople(rows);
  }catch{if(alive.current)setListError('Не удалось загрузить список. Попробуйте ещё раз.');}
  finally{request.current=null;if(alive.current)setLoading(false);}
 }
 return <><div className="book-likes"><button type="button" className="book-like-count" title="Кому понравилось" aria-label={`Кому понравилась книга «${book.title}»: ${count}`} aria-busy={loading} disabled={loading} onClick={showPeople}>{loading?<span className="inline-spinner" role="status" aria-label="Загружаем лайки"/>:count}</button><button type="button" className={`card-icon-button book-like-heart${liked?' is-liked':''}`} title={liked?'Убрать лайк':'Поставить лайк'} aria-label={`${liked?'Убрать лайк':'Поставить лайк'} книге «${book.title}»`} aria-pressed={liked} onClick={()=>store.toggle(book.id)}><Icon name="heart"/></button></div>
  {people!==null&&<BookLikersDialog book={book} people={people} onClose={()=>setPeople(null)}/>}
  {(error||listError)&&<Snackbar key={error||listError} error duration={4000} onClose={()=>{store.clearError(book.id);setListError('');}}>{error||listError}</Snackbar>}
 </>;
}
