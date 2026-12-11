import {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import {createBookStore} from '../lib/bookStore';
import {canManageBook} from '../lib/books';
import Brand from './Brand';
import Bookshelf from './Bookshelf';
import Icon from './Icons';
import BookGrid from './BookGrid';
import BookForm from './BookForm';
import DeleteBookDialog from './DeleteBookDialog';

export default function Catalog({user, profile, isAdmin, session, warning, districts}) {
  const store = useMemo(() => createBookStore(supabase, user.id, isAdmin), [user.id, isAdmin]);
  const {books, pending, loading, error} = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [dialog, setDialog] = useState(null), [notice, setNotice] = useState(''), [signingOut, setSigningOut] = useState(false);
  const addButton = useRef(null), trigger = useRef(null);
  // Refreshing an access token must keep the catalog and its open form in place.
  const token = useRef(session.access_token);
  token.current = session.access_token;
  useEffect(() => store.start(token.current), [store]);
  useEffect(() => {supabase.realtime.setAuth(session.access_token).catch(() => setNotice('Не удалось обновить подключение. Обновите страницу.'));}, [session.access_token]);
  const close = () => {setDialog(null); queueMicrotask(() => {const el = trigger.current; (el?.isConnected ? el : addButton.current)?.focus();});};
  const open = (kind, book = null) => {
    if (book && !canManageBook(book, user, isAdmin)) return;
    trigger.current = document.activeElement; setDialog({kind, book});
  };
  async function toggle(book) {
    try {await store.toggle(book); setNotice('');}
    catch {setNotice('Не удалось изменить доступность. Попробуйте ещё раз.');}
  }
  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {const {error} = await supabase.auth.signOut({scope: 'local'}); if (error) throw error;}
    catch {setNotice('Не удалось выйти. Попробуйте ещё раз.');}
    finally {setSigningOut(false);}
  }
  return <><Brand/>
    <Bookshelf books={books}/>
    <div className="account-bar"><span>{profile.display_name}</span>{isAdmin && <span className="role-label"><Icon name="admin"/> администратор</span>}{isAdmin&&<Link className="account-link" to="/admin">пользователи</Link>}<button className="secondary" onClick={signOut} disabled={signingOut}>выйти</button></div>
    <section aria-labelledby="list-title">
      <div className="list-heading"><h2 id="list-title">книг на полке: <span>{books.length}</span></h2><button ref={addButton} id="open-add" aria-haspopup="dialog" onClick={() => open('form')}>+ добавить</button></div>
      <p id="message" className={notice || error ? 'error' : ''} role="status" aria-live="polite">{notice || error || warning}</p>
      {error && <button className="secondary" onClick={store.load}>Обновить список</button>}
      <BookGrid {...{books, user, isAdmin, pending}} districts={districts.items} onEdit={book => open('form', book)} onDelete={book => open('delete', book)} onToggle={toggle}/>
      {!books.length && <p id="empty">{loading ? 'загружаем книги…' : error ? 'список пока недоступен.' : 'пока здесь пусто. добавьте первую книгу.'}</p>}
    </section>
    {dialog?.kind === 'form' && <BookForm {...{user, profile, districts}} book={dialog.book} onSave={store.save} onClose={close}/>}
    {dialog?.kind === 'delete' && <DeleteBookDialog book={dialog.book} onDelete={store.remove} onClose={close}/>}
  </>;
}
