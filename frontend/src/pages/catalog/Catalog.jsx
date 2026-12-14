import EmptyState from '../../components/ui/EmptyState';
import welcomeReader from '../../../../assets/welcome-reader.png';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Outlet,useLocation,useNavigate} from 'react-router-dom';
import useBookCatalog from '../../hooks/useBookCatalog';
import useApprovalNotice from '../../hooks/useApprovalNotice';
import {useAdminInfo,useCatalogRealtime,signOutMember} from '../../hooks/useCatalogSession';
import {canManageBook} from '../../lib/books';
import Brand from '../../components/shared/Brand';
import Bookshelf from './components/Bookshelf';
import BookshelfDialog from './components/BookshelfDialog';
import BookGrid from './components/BookGrid';
import CatalogFooter from './components/CatalogFooter';
import BookForm from './components/BookForm';
import DeleteBookDialog from './components/DeleteBookDialog';
import ShelfBookDialog from './components/ShelfBookDialog';
import LoginLoader from '../../components/shared/LoginLoader';
import ProfileDialog from '../management/ProfileDialog';
import ToolbarButton from '../../components/ui/ToolbarButton';
import ButtonGroup from '../../components/ui/ButtonGroup';
import Snackbar from '../../components/ui/Snackbar';

export default function Catalog({user, profile, isAdmin, session, warning, districts,updateProfile}) {
  const [bookScope,setBookScope]=useState('all');
  const approved=Boolean(isAdmin||profile.approved_at);
  const {store,catalog,pending,loading,error,likesStore}=useBookCatalog(user.id,isAdmin,session,approved);
  const myBooks=catalog.filter(book=>book.owner_user_id===user.id);
  const allBooks=isAdmin?catalog:catalog.filter(book=>book.available!==false&&book.publication_status!=='pre_published');
  const books=!isAdmin&&bookScope==='mine'?myBooks:allBooks;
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
  const showApproval=useApprovalNotice(user.id,profile.approved_at,isAdmin,!routeLoading&&!loading);
  const [adminInfo,setAdminInfo]=useAdminInfo(isAdmin,adminPage,user.id);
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
  useCatalogRealtime(session.access_token,setNotice);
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
    try {await signOutMember();return true;}
    catch {setNotice('Не удалось выйти. Попробуйте ещё раз.');return false;}
    finally {setSigningOut(false);}
  }
  return <><Brand><div className="header-account"><button className="secondary profile-button" title="Профиль" onClick={()=>setProfileOpen(true)}><span title={telegramName}>{buttonName}</span></button></div></Brand>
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
      {!isAdmin&&(!approved||showApproval)&&<aside className={`registration-preview-notice${approved?' is-approved':''}`} aria-labelledby="registration-preview-title">
       {!approved&&<img className="registration-preview-reader" src={welcomeReader} width="96" height="96" alt="Девушка читает книгу" decoding="async"/>}
       <div className="registration-preview-copy"><h3 id="registration-preview-title">{approved?'Администратор подтвердил регистрацию':<>Привет!<br/>Ты почти попала в pereplet bookshelf.</>}</h3>
       <p>{approved?'Вам доступны все функции приложения.':'Пока тебе доступен список книг в режиме просмотра. Но ты уже можешь добавлять свои книги — они попадут на полку, как только администратор подтвердит твою регистрацию!'}</p></div>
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
