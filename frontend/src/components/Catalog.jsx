import {useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {Outlet,useLocation,useNavigate} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {createBookStore} from '../lib/bookStore';
import {createBookLikesStore} from '../lib/bookLikesStore';
import {canManageBook} from '../lib/books';
import {recordRegistrationActivity} from '../lib/registrationActivity';
import Brand from './Brand';
import Bookshelf from './Bookshelf';
import BookshelfDialog from './BookshelfDialog';
import Icon from './Icons';
import BookGrid from './BookGrid';
import CatalogFooter from './CatalogFooter';
import BookForm from './BookForm';
import DeleteBookDialog from './DeleteBookDialog';
import ShelfBookDialog from './ShelfBookDialog';
import LoginLoader from './LoginLoader';
import ProfileDialog from './ProfileDialog';
import ToolbarButton from './ToolbarButton';
import ButtonGroup from './ButtonGroup';
import Snackbar from './Snackbar';

export default function Catalog({user, profile, isAdmin, session, warning, districts,updateProfile}) {
  const [bookScope,setBookScope]=useState('all');
  const allStore=useMemo(()=>createBookStore(supabase,user.id,isAdmin,'all'),[user.id,isAdmin]);
  const mineStore=useMemo(()=>createBookStore(supabase,user.id,isAdmin,'mine'),[user.id,isAdmin]);
  const store=bookScope==='mine'?mineStore:allStore;
  const {books:allBooks,loading:allLoading}=useSyncExternalStore(allStore.subscribe,allStore.getSnapshot);
  const myBooks=useSyncExternalStore(mineStore.subscribe,mineStore.getSnapshot).books;
  const likesStore=useMemo(()=>createBookLikesStore(supabase,user.id),[user.id]);
  useEffect(()=>likesStore.start(),[likesStore]);
  const {books, pending, loading, error} = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [dialog, setDialog] = useState(null), [notice, setNotice] = useState(''), [signingOut, setSigningOut] = useState(false);
  const telegramName=profile.display_name?.trim()||profile.telegram_first_name||'Профиль';
  const nameChars=Array.from(telegramName);
  const buttonName=nameChars.length>15?nameChars.slice(0,15).join('')+'...':telegramName;
  const location=useLocation(),navigate=useNavigate();
  const adminPage=location.pathname==='/users';
  const [routeState,setRouteState]=useState({key:null,loading:true});
  const routeLoading=routeState.key!==location.key||routeState.loading;
  const [adminInfo,setAdminInfo]=useState({total:0,loading:true});
  const [refreshing,setRefreshing]=useState(false),[toast,setToast]=useState('');
  const adminRefresh=useRef(null);
  const registerRefresh=useCallback(fn=>{adminRefresh.current=fn;},[]);
  async function refresh(){
   if(refreshing)return;setRefreshing(true);setToast('');
   try {const ok=adminPage?await adminRefresh.current?.():await store.load();if(ok)setToast('Список обновлён');}
   finally{setRefreshing(false);}
  }
  const [profileOpen,setProfileOpen]=useState(false),[shelfOpen,setShelfOpen]=useState(false);
  const shelfBooks=(adminPage?allBooks:books).filter(book=>book.available!==false);
  const addButton = useRef(null), trigger = useRef(null);
  // Refreshing an access token must keep the catalog and its open form in place.
  const token = useRef(session.access_token);
  token.current = session.access_token;
  useEffect(()=>allStore.start(token.current),[allStore]);
  useEffect(()=>mineStore.start(token.current),[mineStore]);
  useEffect(() => {supabase.realtime.setAuth(session.access_token).catch(() => setNotice('Не удалось обновить подключение. Обновите страницу.'));}, [session.access_token]);
  useEffect(()=>{
    let alive=true,stopWaiting;
    const key=location.key;setRouteState({key,loading:true});
    (async()=>{
      if(adminPage){if(alive)setRouteState({key,loading:false});return;}
      else if(store.getSnapshot().loading){
        await new Promise(resolve=>{stopWaiting=store.subscribe(()=>{if(!store.getSnapshot().loading){stopWaiting?.();resolve();}});});
      }else await store.load();
      if(alive)setRouteState({key,loading:false});
    })();
    return()=>{alive=false;stopWaiting?.();};
  },[location.key,adminPage,store]);
  const close = () => {setDialog(null); queueMicrotask(() => {const el = trigger.current; (el?.isConnected ? el : addButton.current)?.focus();});};
  const open = (kind, book = null) => {
    if (book && !canManageBook(book, user, isAdmin)) return;
    trigger.current = document.activeElement; setDialog({kind, book});
  };
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {await recordRegistrationActivity('signed_out').catch(()=>{});const {error} = await supabase.auth.signOut({scope: 'local'}); if (error) throw error;return true;}
    catch {setNotice('Не удалось выйти. Попробуйте ещё раз.');return false;}
    finally {setSigningOut(false);}
  }
  return <><Brand><div className="header-account"><button className="secondary profile-button" title="Профиль" onClick={()=>setProfileOpen(true)}><Icon name="user"/><span title={telegramName}>{buttonName}</span></button></div></Brand>
    <Bookshelf onOpen={()=>setShelfOpen(true)} books={shelfBooks} loading={(adminPage?allLoading:loading)||districts.loading||routeLoading}/>
    <section aria-label={adminPage?'Участники':'Каталог книг'}>
      <div className="catalog-toolbar">
       <div className="catalog-toolbar-start"><ButtonGroup label="Разделы" className="catalog-modes" showLabels value={adminPage?'users':bookScope} onChange={mode=>{if(mode==='users')navigate('/users');else{setBookScope(mode);if(adminPage)navigate('/');}}} items={[{id:'all',label:`Книги на полке: ${allBooks.length}`},{id:'mine',label:`Мои книги: ${myBooks.length}`},...(isAdmin?[{id:'users',label:'Пользователи',icon:'users',hideLabel:true}]:[])]}/>
        <ToolbarButton label="Обновить список" icon="refresh" disabled={refreshing||(adminPage&&adminInfo.loading)} onClick={refresh}/>
       </div>
       <div className="catalog-heading-actions">
        <ToolbarButton ref={addButton} id="open-add" primary label="добавить" icon="plus" aria-haspopup="dialog" onClick={()=>open('form')}/>
       </div>
      </div>
      {adminPage?<Outlet context={{setAdminInfo,registerRefresh}}/>:<>
      <BookGrid {...{books, user, isAdmin, pending,likesStore}} mine={bookScope==='mine'} districts={districts.items} onEdit={book => open('form', book)} onDelete={book => open('delete', book)} onShelf={book=>open('shelf',book)}/>
      {!books.length&&!loading&&!error&&<p id="empty" className="empty-books">ПОКА НЕТ ДОБАВЛЕННЫХ КНИГ</p>}
      </>}
    </section>
    <CatalogFooter/>
    {shelfOpen&&<BookshelfDialog books={shelfBooks} onClose={()=>setShelfOpen(false)}/>}
    {dialog?.kind === 'form' && <BookForm {...{user, profile, districts}} book={dialog.book} onSave={store.save} onClose={close} onOpenProfile={()=>setProfileOpen(true)}/>}
    {dialog?.kind === 'delete' && <DeleteBookDialog book={dialog.book} onDelete={store.remove} onClose={close}/>}
    {dialog?.kind === 'shelf' && <ShelfBookDialog book={dialog.book} onSave={store.setOnShelf} onClose={close}/>}
    <LoginLoader active={pending.size>0||signingOut||refreshing||routeLoading||(adminPage?adminInfo.loading:loading)} label={signingOut?'Выходим…':routeLoading||refreshing?'Загружаем список…':'Сохраняем изменения…'}/>
    {profileOpen&&<ProfileDialog {...{profile,districts}} onClose={()=>setProfileOpen(false)} onSave={async updated=>{updateProfile(updated);await store.load();}} onSignOut={signOut} signingOut={signingOut}/>}
    {toast&&<Snackbar key={toast} onClose={()=>setToast('')}>{toast}</Snackbar>}
  </>;
}
