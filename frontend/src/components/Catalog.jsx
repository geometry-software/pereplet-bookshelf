import {useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {Outlet,useLocation} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {createBookStore} from '../lib/bookStore';
import {createBookLikesStore} from '../lib/bookLikesStore';
import {canManageBook} from '../lib/books';
import {recordRegistrationActivity} from '../lib/registrationActivity';
import Brand from './Brand';
import Bookshelf from './Bookshelf';
import Icon from './Icons';
import BookGrid from './BookGrid';
import CatalogFooter from './CatalogFooter';
import BookForm from './BookForm';
import DeleteBookDialog from './DeleteBookDialog';
import ShelfBookDialog from './ShelfBookDialog';
import LoginLoader from './LoginLoader';
import ProfileDialog from './ProfileDialog';
import ToolbarButton from './ToolbarButton';
import Snackbar from './Snackbar';

export default function Catalog({user, profile, isAdmin, session, warning, districts,updateProfile}) {
  const [bookScope,setBookScope]=useState('all');
  const store = useMemo(() => createBookStore(supabase, user.id, isAdmin,bookScope), [user.id, isAdmin,bookScope]);
  const likesStore=useMemo(()=>createBookLikesStore(supabase,user.id),[user.id]);
  useEffect(()=>likesStore.start(),[likesStore]);
  const {books, pending, loading, error} = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [dialog, setDialog] = useState(null), [notice, setNotice] = useState(''), [signingOut, setSigningOut] = useState(false);
  const telegramName=profile.display_name?.trim().split(/\s+/)[0]||profile.telegram_first_name||'Профиль';
  const nameChars=Array.from(telegramName);
  const buttonName=nameChars.length>15?nameChars.slice(0,15).join('')+'...':telegramName;
  const location=useLocation();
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
  const [profileOpen,setProfileOpen]=useState(false);
  const addButton = useRef(null), trigger = useRef(null);
  // Refreshing an access token must keep the catalog and its open form in place.
  const token = useRef(session.access_token);
  token.current = session.access_token;
  useEffect(() => store.start(token.current), [store]);
  useEffect(() => {supabase.realtime.setAuth(session.access_token).catch(() => setNotice('Не удалось обновить подключение. Обновите страницу.'));}, [session.access_token]);
  useEffect(()=>{
    let alive=true,stopWaiting;
    const key=location.key;setRouteState({key,loading:true});
    (async()=>{
      if(adminPage)await adminRefresh.current?.();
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
    <Bookshelf books={books.filter(book=>book.available!==false)} loading={loading||districts.loading||routeLoading||Boolean(error||districts.error)}/>
    <section aria-labelledby="list-title">
      <div className="list-heading"><h2 id="list-title" aria-label={`${adminPage?'пользователей':bookScope==='mine'?'мои книги':'книг на полке'}: ${adminPage?adminInfo.total:books.length}`}><span>{adminPage?'пользователей: ':bookScope==='mine'?'мои книги: ':'книг на полке: '}</span><span>{adminPage?adminInfo.total:books.length}</span></h2><div className="catalog-heading-actions">
       <ToolbarButton label="Обновить список" icon="refresh" disabled={refreshing||(adminPage&&adminInfo.loading)} onClick={refresh}/>
       {adminPage?<ToolbarButton label="книги" icon="book" to="/"/>:<>{isAdmin&&<ToolbarButton label="пользователи" icon="users" to="/users"/>}<ToolbarButton label={bookScope==='all'?'мои книги':'все книги'} icon="book" onClick={()=>setBookScope(current=>current==='all'?'mine':'all')}/><ToolbarButton ref={addButton} id="open-add" primary label="добавить" icon="plus" aria-haspopup="dialog" onClick={() => open('form')}/></>}
      </div></div>
      {adminPage?<Outlet context={{setAdminInfo,registerRefresh}}/>:<>
      <p id="message" className={notice || error ? 'error' : ''} role="status" aria-live="polite">{notice || error || warning}</p>
      {error && <button className="secondary" onClick={store.load}>Обновить список</button>}
      <BookGrid {...{books, user, isAdmin, pending,likesStore}} districts={districts.items} onEdit={book => open('form', book)} onDelete={book => open('delete', book)} onShelf={book=>open('shelf',book)}/>
      {!books.length&&!loading&&!error&&<p id="empty" className="empty-books">ПОКА НЕТ ДОБАВЛЕННЫХ КНИГ</p>}
      </>}
    </section>
    <CatalogFooter/>
    {dialog?.kind === 'form' && <BookForm {...{user, profile, districts}} book={dialog.book} onSave={store.save} onClose={close} onOpenProfile={()=>setProfileOpen(true)}/>}
    {dialog?.kind === 'delete' && <DeleteBookDialog book={dialog.book} onDelete={store.remove} onClose={close}/>}
    {dialog?.kind === 'shelf' && <ShelfBookDialog book={dialog.book} onSave={store.setOnShelf} onClose={close}/>}
    <LoginLoader active={pending.size>0||signingOut||refreshing||routeLoading||(adminPage?adminInfo.loading:loading)} label={signingOut?'Выходим…':routeLoading||refreshing?'Загружаем список…':'Сохраняем изменения…'}/>
    {profileOpen&&<ProfileDialog {...{profile,districts}} onClose={()=>setProfileOpen(false)} onSave={async updated=>{updateProfile(updated);await store.load();}} onSignOut={signOut} signingOut={signingOut}/>}
    {toast&&<Snackbar key={toast} onClose={()=>setToast('')}>{toast}</Snackbar>}
  </>;
}
