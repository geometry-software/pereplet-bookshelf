import {describe, it, expect, vi, afterEach} from 'vitest';
import {createBookStore} from './bookStore';
const book = {id:'book-1',title:'Книга',owner_user_id:'reader',created_at:'2026-12-01',deleted_at:null};
const deferred = () => {let resolve; const promise=new Promise(r=>{resolve=r;}); return {promise,resolve};};
function setup(scope='all') {
  let event,invalidate;
  const reads=[], writes=[];
  const channel={on:vi.fn((_type,_filter,callback)=>{if(_filter.table==='книги')event=callback;else invalidate=callback;return channel;}),subscribe:vi.fn(()=>channel)};
  const client={
    rpc:vi.fn((name,args)=>{if(name==='bookshelf_delete_book'){const d=deferred();writes.push({...d,args});return d.promise;}expect(name).toBe(scope==='catalog'?'bookshelf_catalog':scope==='mine'?'bookshelf_my_books':'bookshelf_all_books');const d=deferred();reads.push(d);return d.promise;}),
    realtime:{setAuth:vi.fn().mockResolvedValue()},channel:vi.fn(()=>channel),removeChannel:vi.fn(),
    from:vi.fn(()=>({
      select:fields=>({is:()=>({order:()=>{const d=deferred(); reads.push(d); return d.promise.then(result=>({...result,data:result.data?.map(row=>Object.fromEntries(Object.entries(row).filter(([key])=>fields.split(',').includes(key))))}));}})}),
      update:vi.fn(patch=>({eq:()=>({is:()=>({select:()=>({
        single:()=>{const d=deferred();writes.push({...d,patch});return d.promise;},
        maybeSingle:()=>{const d=deferred();writes.push({...d,patch});return d.promise;},
      })})})})),
    })),
  };
  const store=createBookStore(client,'reader',false,scope);
  const stop=store.start('token');
  return {store,client,reads,writes,stop,event:payload=>event(payload),invalidate:()=>invalidate()};
}
const cleanups=[];
afterEach(()=>{cleanups.splice(0).forEach(fn=>fn());});
async function ready() {const s=setup();cleanups.push(s.stop);await vi.waitFor(()=>expect(s.reads).toHaveLength(1));return s;}
describe('catalog persistence and live updates',()=>{
 it('does not overwrite a live update with a delayed list',async()=>{
  const s=await ready();
  s.event({eventType:'UPDATE',new:{...book,title:'Новое название'}});
  s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().loading).toBe(false));
  expect(s.store.getSnapshot().books[0].title).toBe('Новое название');
 });
 it('does not resurrect a deleted book from a delayed list',async()=>{
  const s=await ready();s.event({eventType:'DELETE',old:{id:book.id}});
  s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().loading).toBe(false));
  expect(s.store.getSnapshot().books).toEqual([]);
 });
 it('blocks duplicate removals and removes the saved book',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.remove(book);
  expect(s.store.getSnapshot().pending.has(book.id)).toBe(true);
  await expect(s.store.remove(book)).rejects.toThrow();
  s.writes[0].resolve({data:null});await saving;
  expect(s.store.getSnapshot().books).toHaveLength(0);
  expect(s.store.getSnapshot().pending.size).toBe(0);
 });
 it('keeps a book and unlocks it after a failed change',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.remove(book),assertion=expect(saving).rejects.toThrow('offline');
  s.writes[0].resolve({error:new Error('offline')});await assertion;
  expect(s.store.getSnapshot().books[0].id).toBe(book.id);
  expect(s.store.getSnapshot().pending.size).toBe(0);
 });
 it('deletes a book through the owner-checked server endpoint',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.remove(book);expect(s.client.rpc).toHaveBeenCalledWith('bookshelf_delete_book',{p_id:book.id});
  s.writes[0].resolve({data:null});await saving;expect(s.store.getSnapshot().books).toEqual([]);
 });
 it('ignores pending results and events after leaving the catalog',async()=>{
  const s=await ready();s.stop();s.reads[0].resolve({data:[book]});
  s.event({eventType:'INSERT',new:book});await Promise.resolve();
  expect(s.store.getSnapshot().books).toEqual([]);expect(s.client.removeChannel).toHaveBeenCalledOnce();
 });
 it('retains existing books when a reload fails',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const loading=s.store.load();s.reads[1].resolve({error:new Error()});await loading;
  expect(s.store.getSnapshot().books).toEqual([book]);expect(s.store.getSnapshot().error).toContain('Не удалось');
 });
});

it('retains event pickup IDs after reloading the catalog',async()=>{
 const s=await ready();
 const eventBook={...book,district_id:'new-year-event',district:'принесу на Новый год',catalog_number:5};
 s.reads[0].resolve({data:[eventBook]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().books[0]?.district_id).toBe('new-year-event'));
 const reload=s.store.load();s.reads[1].resolve({data:[eventBook]});await reload;
 expect(s.store.getSnapshot().books[0].district_id).toBe('new-year-event');
 expect(s.store.getSnapshot().books[0].catalog_number).toBe(5);
});

it('derives owner name on the server instead of sending an editable label',async()=>{
 const saved={...book,owner_name:'Имя для книги'};
 const client={rpc:vi.fn(()=>({select:()=>({single:async()=>({data:saved})})}))};
 const store=createBookStore(client,'reader');
 await store.save({...saved,title:'Книга',author:null,offer_type:'отдам',district_id:'centro',language:'ru'});
 expect(client.rpc).toHaveBeenCalledWith('bookshelf_save_book',expect.objectContaining({p_id:book.id}));
 expect(client.rpc.mock.calls[0][1]).not.toHaveProperty('p_owner_name');
 expect(store.getSnapshot().books[0]).toMatchObject({owner_name:'Имя для книги',owner_user_id:'reader'});
});
it('requests only my books and retains removed books only for their owner',async()=>{
 const s=setup('mine');cleanups.push(s.stop);
 await vi.waitFor(()=>expect(s.reads).toHaveLength(1));
 expect(s.client.rpc).toHaveBeenCalledWith('bookshelf_my_books');
 s.reads[0].resolve({data:[{...book,available:false},{...book,id:'other-book',owner_user_id:'other'}]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().loading).toBe(false));
 expect(s.store.getSnapshot().books).toEqual([{...book,available:false}]);
 s.event({eventType:'INSERT',new:{...book,id:'another-owner',owner_user_id:'other'}});
 expect(s.store.getSnapshot().books).toHaveLength(1);
});
it('does not resurrect an off-shelf book with a stale all-books request',async()=>{
 const s=await ready();s.event({eventType:'UPDATE',new:{...book,available:false}});
 s.reads[0].resolve({data:[{...book,available:true}]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().loading).toBe(false));
 expect(s.store.getSnapshot().books).toEqual([]);
});
it('refreshes on content-free revision events when RLS hides another owner book',async()=>{
 const s=await ready();s.reads[0].resolve({data:[{...book,owner_user_id:'other',available:true}]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
 s.invalidate();expect(s.reads).toHaveLength(2);s.reads[1].resolve({data:[]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().books).toEqual([]));
});
it('saves shelf state and keeps the loader pending until the list has reloaded',async()=>{
 const s=await ready();s.reads[0].resolve({data:[{...book,available:true}]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
 const read=s.client.rpc.getMockImplementation();
 s.client.rpc.mockImplementation((name,args)=>name==='bookshelf_set_book_on_shelf'?{select:()=>({single:async()=>({data:{...book,available:false}})})}:read(name,args));
 const pending=s.store.setOnShelf(book,false);
 expect(s.store.getSnapshot().pending.has(book.id)).toBe(true);
 await vi.waitFor(()=>expect(s.reads).toHaveLength(2));
 expect(s.client.rpc).toHaveBeenCalledWith('bookshelf_set_book_on_shelf',{p_id:book.id,p_available:false});
 expect(s.store.getSnapshot().pending.has(book.id)).toBe(true);
 s.reads[1].resolve({data:[]});await pending;
 expect(s.store.getSnapshot().pending.size).toBe(0);expect(s.store.getSnapshot().books).toEqual([]);
});

it('uses independent realtime channel names for all and mine catalogs',async()=>{
 const all=setup('all'),mine=setup('mine');cleanups.push(all.stop,mine.stop);
 await vi.waitFor(()=>expect(all.client.channel).toHaveBeenCalled());await vi.waitFor(()=>expect(mine.client.channel).toHaveBeenCalled());
 expect(all.client.channel.mock.calls[0][0]).not.toBe(mine.client.channel.mock.calls[0][0]);
});

it('loads the shared catalog once and keeps private drafts only for their owner',async()=>{
 const s=setup('catalog');cleanups.push(s.stop);await vi.waitFor(()=>expect(s.reads).toHaveLength(1));
 s.reads[0].resolve({data:[{...book,id:'public',owner_user_id:'other',available:true,publication_status:'published'},{...book,id:'own-draft',publication_status:'pre_published'},{...book,id:'hidden',owner_user_id:'other',publication_status:'pre_published'}]});
 await vi.waitFor(()=>expect(s.store.getSnapshot().loading).toBe(false));expect(s.store.getSnapshot().books.map(row=>row.id)).toEqual(['public','own-draft']);
 s.event({eventType:'UPDATE',new:{...book,id:'public',owner_user_id:'other',publication_status:'pre_published'}});expect(s.store.getSnapshot().books.map(row=>row.id)).toEqual(['own-draft']);
});
