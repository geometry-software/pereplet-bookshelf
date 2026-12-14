import {watchBooks,stopRealtime} from '../api/realtime';
import {BOOK_FIELDS} from '../models/book';
import {listBooks,saveBook,deleteBook,setBookOnShelf} from '../api/books';
export const bookFields=BOOK_FIELDS;

// Revision counters keep a slow list request from replacing a newer live event.
export function createBookStore(client, userId, isAdmin = false, scope = 'all') {
  let rows = new Map(), revisions = new Map(), epoch = 0, request = 0;
  const listeners = new Set(), locks = new Set();
  let snapshot = {books: [], pending: new Set(), loading: true, error: ''};
  const matches=book=>!book.deleted_at&&(scope==='catalog'?(isAdmin||book.owner_user_id===userId||(book.publication_status!=='pre_published'&&book.available!==false)):scope==='mine'?book.owner_user_id===userId:book.publication_status!=='pre_published'&&book.available!==false);
  const emit = (patch = {}) => {
    snapshot = {...snapshot, books: [...rows.values()], pending: new Set(locks), ...patch};
    listeners.forEach(listener => listener());
  };
  const receive = book => {
    revisions.set(book.id, (revisions.get(book.id) || 0) + 1);
    if (!matches(book)) rows.delete(book.id);
    else rows.set(book.id, book);
  };
  const remove = id => {
    revisions.set(id, (revisions.get(id) || 0) + 1);
    rows.delete(id);
  };
  async function load() {
    const version = ++request, started = epoch, before = new Map(revisions);
    try {
      const {data, error} = await listBooks(client,scope);
      if (version !== request || started !== epoch) return;
      if (error) throw error;
      const filtered=data.filter(matches);
      const ids = new Set(filtered.map(book => book.id));
      for (const id of rows.keys()) {
        if (!ids.has(id) && revisions.get(id) === before.get(id)) rows.delete(id);
      }
      filtered.forEach(book => { if (revisions.get(book.id) === before.get(book.id)) rows.set(book.id, book); });
      emit({loading: false, error: ''});
      return true;
    } catch {
      if (started === epoch && version === request) emit({loading: false, error: 'Не удалось загрузить книги. Проверьте подключение и попробуйте ещё раз.'});
      return false;
    }
  }
  async function mutate(book, operation, reload=false) {
    if (locks.has(book.id)) throw new Error('Книга уже сохраняется.');
    const existing = rows.get(book.id);
    if (existing && !isAdmin && existing.owner_user_id !== userId) throw new Error('Изменять книгу может её владелец.');
    const started = epoch;
    locks.add(book.id); emit();
    try {
      const {data, error} = await operation();
      if (error) throw error;
      if (started !== epoch) return;
      if (data) receive(data); else remove(book.id);
      emit({error: ''});
      if(reload)await load();
    } finally {
      if (started === epoch) { locks.delete(book.id); emit(); }
    }
  }
  return {
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getSnapshot: () => snapshot,
    load,
    start(accessToken) {
      const started = ++epoch;
      let channel;
      rows = new Map(); revisions = new Map(); locks.clear(); emit({loading: true, error: ''});
      const online = () => load();
      const visible = () => { if (!document.hidden) load(); };
      window.addEventListener('online', online);
      document.addEventListener('visibilitychange', visible);
      (async () => {
        try {
          await client.realtime.setAuth(accessToken);
          if (started !== epoch) return;
          channel=watchBooks(client,userId,scope,{
            onBook:payload=>{if(started!==epoch)return;if(payload.eventType==='DELETE')remove(payload.old.id);else receive(payload.new);emit();},
            onRevision:()=>{if(started===epoch)load();},
            onStatus:status=>{
             if(started!==epoch)return;if(status==='SUBSCRIBED')load();
             if(rows.size===0&&['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))emit({error:'Обновления временно недоступны. Нажмите «Обновить список».'});
            },
          });
          await load();
        } catch {
          if (started === epoch) emit({loading: false, error: 'Не удалось подключиться. Попробуйте обновить список.'});
        }
      })();
      return () => {
        ++epoch; ++request;
        window.removeEventListener('online', online);
        document.removeEventListener('visibilitychange', visible);
        if (channel) stopRealtime(client,channel);
      };
    },
    save(book) {
      return mutate(book, () => saveBook(client,book));
    },
    remove(book) {
      return mutate(book,()=>deleteBook(client,book.id));
    },
    setOnShelf(book,available) {
      return mutate(book,()=>setBookOnShelf(client,book.id,available),true);
    },
  };
}
