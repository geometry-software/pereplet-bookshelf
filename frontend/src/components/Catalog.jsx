import EmptyState from './EmptyState';
import welcomeReader from '../../../assets/welcome-reader.png';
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
  const store=useMemo(()=>createBookStore(supabase,user.id,isAdmin,'catalog'),[user.id,isAdmin]);
  const {books:catalog,pending,loading,error}=useSyncExternalStore(store.subscribe,store.getSnapshot);
  const approved=Boolean(isAdmin||profile.approved_at);
  const myBooks=catalog.filter(book=>book.owner_user_id===user.id);
  const allBooks=isAdmin?catalog:catalog.filter(book=>book.available!==false&&book.publication_status!=='pre_published');
  const books=!isAdmin&&bookScope==='mine'?myBooks:allBooks;
  const likesStore=useMemo(()=>createBookLikesStore(supabase,user.id),[user.id]);
  useEffect(()=>approved?likesStore.start():undefined,[likesStore,approved]);
  const [dialog, setDialog] = useState(null), [notice, setNotice] = useState(''), [signingOut, setSigningOut] = useState(false);
  const telegramName=profile.display_name?.trim()||profile.telegram_first_name||'Профиль';
  const nameChars=Array.from(telegramName);
  const buttonName=nameChars.length>15?nameChars.slice(0,15).join('')+'...':telegramName;
  const location=useLocation(),navigate=useNavigate();
  const adminPage=location.pathname==='/users';
  const activeMode=adminPage?'users':isAdmin?'all':bookScope;
  const modeLabel=(title,mode,count)=>mode==='users'?(activeMode===mode?`${title} ${count}`:title):`${title}: ${count}`;
  const [routeState,setRouteState]=useState({key:null,loading:true});
  const routeLoading=routeState.key!==location.key||routeState.loading;
  const [adminInfo,setAdminInfo]=useState({total:null,loading:true});
  useEffect(()=>{
   if(!isAdmin||adminPage)return;let alive=true;
   (async()=>{try{const {data,error}=await supabase.rpc('bookshelf_member_count');const total=Number(data);if(alive&&!error&&Number.isSafeInteger(total))setAdminInfo(current=>({...current,total}));}catch{}})();
   return()=>{alive=false;};
  },[isAdmin,adminPage,user.id]);
  const [refreshing,setRefreshing]=useState(false),[toast,setToast]=useState('');
  const adminRefresh=useRef(null);
  const registerRefresh=useCallback(fn=>{adminRefresh.current=fn;},[]);
  async function refresh(){
   if(refreshing)return;setRefreshing(true);setToast('');
   try {const ok=adminPage?await adminRefresh.current?.():await store.load();if(ok)setToast('Список обновлён');}
   finally{setRefreshing(false);}
  }
  const [profileOpen,setProfileOpen]=useState(false),[shelfOpen,setShelfOpen]=useState(false);
  const shelfBooks=(adminPage?allBooks:books).filter(book=>book.available!==false&&book.publication_status!=='pre_published');
  const addButton = useRef(null), trigger = useRef(null);
  // Refreshing an access token must keep the catalog and its open form in place.
  const token = useRef(session.access_token);
  token.current = session.access_token;
  useEffect(()=>store.start(token.current),[store]);
  useEffect(() => {supabase.realtime.setAuth(session.access_token).catch(() => setNotice('Не удалось обновить подключение. Обновите страницу.'));}, [session.access_token]);
  useEffect(()=>{
    let alive=true,stopWaiting;
    const key=location.key;setRouteState({key,loading:true});
    (async()=>{
      if(adminPage){if(alive)setRouteState({key,loading:false});return;}
      else if(store.getSnapshot().loading){
        await new Promise(resolve=>{stopWaiting=store.subscribe(()=>{if(!store.getSnapshot().loading){stopWaiting?.();resolve();}});});
      }
      if(alive)setRouteState({key,loading:false});
    })();
    return()=>{alive=false;stopWaiting?.();};
  },[location.key,adminPage,store]);
  const close = () => setDialog(null);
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
    <Bookshelf onOpen={()=>setShelfOpen(true)} books={shelfBooks} loading={loading||districts.loading||routeLoading}/>
    <section aria-label={adminPage?'Участники':'Каталог книг'}>
      <div className="catalog-toolbar">
       <div className="catalog-toolbar-start"><ButtonGroup label="Разделы" className="catalog-modes" showLabels value={activeMode} onChange={mode=>{if(mode==='users')navigate('/users');else{setBookScope(mode);if(adminPage)navigate('/');}}} items={[{id:'all',label:modeLabel('Книг на полке','all',allBooks.length)},...(!isAdmin?[{id:'mine',label:modeLabel('Мои','mine',myBooks.length)}]:[]),...(isAdmin?[{id:'users',label:modeLabel('Пользователи','users',adminInfo.total??'…'),displayLabel:adminPage?String(adminInfo.total??'…'):'',hideLabel:!adminPage,icon:'users',iconAfter:true}]:[])]}/>
        <ToolbarButton label="Обновить список" icon="refresh" disabled={refreshing||(adminPage&&adminInfo.loading)} onClick={refresh}/>
       </div>
       <div className="catalog-heading-actions">
        <ToolbarButton ref={addButton} id="open-add" primary label="добавить" icon="plus" aria-haspopup="dialog" onClick={()=>open('form')}/>
       </div>
      </div>
      {adminPage?<Outlet context={{setAdminInfo,registerRefresh,onMemberBooksChange:()=>{void store.load();}}}/>:<>
      {!approved&&<aside className="registration-preview-notice" aria-labelledby="registration-preview-title">
       <div className="registration-preview-heading"><img src={welcomeReader} width="160" height="160" alt="Девушка читает книгу" decoding="async"/><h3 id="registration-preview-title">Здравствуйте!<br/>Добро пожаловать в PEREPLET</h3></div>
       <p>Вы прошли регистрацию. Сейчас вам доступны просмотр книг участников и добавление своих книг в режиме предпросмотра. Вы уже можете начинать добавлять книги: до подтверждения они видны только вам и администратору. Когда администратор подтвердит ваше участие, вам станут доступны все функции, а ваши книги появятся на общей полке.</p>
      </aside>}
      <BookGrid {...{books, user, isAdmin, pending,likesStore}} canInteract={approved} mine={!isAdmin&&bookScope==='mine'} districts={districts.items} onEdit={book => open('form', book)} onDelete={book => open('delete', book)} onShelf={book=>open('shelf',book)}/>
      {!books.length&&!loading&&!error&&<EmptyState id="empty"/>}
      {!isAdmin&&bookScope==='mine'&&<button type="button" className="first-book-button" onClick={()=>open('form')}>добавить книгу</button>}
      </>}
    </section>
    <CatalogFooter/>
    {shelfOpen&&<BookshelfDialog books={shelfBooks} onClose={()=>setShelfOpen(false)}/>}
    {dialog?.kind === 'form' && <BookForm {...{user, profile, districts}} book={dialog.book} onSave={store.save} onClose={close} onOpenProfile={()=>setProfileOpen(true)}/>}
    {dialog?.kind === 'delete' && <DeleteBookDialog book={dialog.book} onDelete={store.remove} onClose={close}/>}
    {dialog?.kind === 'shelf' && <ShelfBookDialog book={dialog.book} onSave={store.setOnShelf} onClose={close}/>}
    <LoginLoader active={pending.size>0||signingOut||refreshing||routeLoading||(adminPage?adminInfo.loading:loading)} label={signingOut?'Выходим…':routeLoading||refreshing?'Загружаем список…':'Сохраняем изменения…'}/>
    {profileOpen&&<ProfileDialog {...{profile,districts,isAdmin}} books={catalog} onBooksChange={async()=>{if(!await store.load())throw new Error('Refresh failed');}} onClose={()=>setProfileOpen(false)} onSave={async updated=>{updateProfile(updated);await store.load();}} onSignOut={signOut} signingOut={signingOut}/>}
    {toast&&<Snackbar key={toast} onClose={()=>setToast('')}>{toast}</Snackbar>}
  </>;
}
