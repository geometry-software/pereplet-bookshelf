import {describe, it, expect, vi, afterEach} from 'vitest';
import {createBookStore} from './bookStore';
const book = {id:'book-1',title:'Книга',owner_user_id:'reader',created_at:'2026-12-01',available:true,deleted_at:null};
const deferred = () => {let resolve; const promise=new Promise(r=>{resolve=r;}); return {promise,resolve};};
function setup() {
  let event;
  const reads=[], writes=[];
  const channel={on:vi.fn((_type,_filter,callback)=>{event=callback;return channel;}),subscribe:vi.fn(()=>channel)};
  const client={
    realtime:{setAuth:vi.fn().mockResolvedValue()},channel:vi.fn(()=>channel),removeChannel:vi.fn(),
    from:vi.fn(()=>({
      select:fields=>({is:()=>({order:()=>{const d=deferred(); reads.push(d); return d.promise.then(result=>({...result,data:result.data?.map(row=>Object.fromEntries(Object.entries(row).filter(([key])=>fields.split(',').includes(key))))}));}})}),
      update:vi.fn(patch=>({eq:()=>({is:()=>({select:()=>({
        single:()=>{const d=deferred();writes.push({...d,patch});return d.promise;},
        maybeSingle:()=>{const d=deferred();writes.push({...d,patch});return d.promise;},
      })})})})),
    })),
  };
  const store=createBookStore(client,'reader');
  const stop=store.start('token');
  return {store,client,reads,writes,stop,event:payload=>event(payload)};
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
 it('blocks duplicate changes and shows the saved availability',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.toggle(book);
  expect(s.store.getSnapshot().pending.has(book.id)).toBe(true);
  await expect(s.store.toggle(book)).rejects.toThrow();
  s.writes[0].resolve({data:{...book,available:false}});await saving;
  expect(s.store.getSnapshot().books[0].available).toBe(false);
  expect(s.store.getSnapshot().pending.size).toBe(0);
 });
 it('keeps a book and unlocks it after a failed change',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.toggle(book),assertion=expect(saving).rejects.toThrow('offline');
  s.writes[0].resolve({error:new Error('offline')});await assertion;
  expect(s.store.getSnapshot().books[0].available).toBe(true);
  expect(s.store.getSnapshot().pending.size).toBe(0);
 });
 it('removes an already deleted book without a physical delete',async()=>{
  const s=await ready();s.reads[0].resolve({data:[book]});
  await vi.waitFor(()=>expect(s.store.getSnapshot().books).toHaveLength(1));
  const saving=s.store.remove(book);expect(s.writes[0].patch.deleted_at).toBeTruthy();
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
