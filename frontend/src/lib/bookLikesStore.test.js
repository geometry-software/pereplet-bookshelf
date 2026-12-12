import {expect,it,vi} from 'vitest';
import {createBookLikesStore} from './bookLikesStore';
const book={id:'book-1',likes_count:0,likes_revision:0,liked_by_me:false};
function setup(){
 let receive;const writes=[];
 const channel={on:vi.fn((_name,_filter,callback)=>{receive=callback;return channel;}),subscribe:vi.fn(()=>channel)};
 const client={rpc:vi.fn((name,args)=>{let resolve;const promise=new Promise(r=>{resolve=r;});writes.push({name,args,resolve});return promise;}),channel:vi.fn(()=>channel),removeChannel:vi.fn()};
 const store=createBookLikesStore(client,'reader');store.getSnapshot(book.id,book);const stop=store.start();
 return {store,client,writes,stop,snapshot:()=>store.getSnapshot(book.id),event:row=>receive({new:{book_id:book.id,...row}})};
}
it('updates immediately and only sends the like request, without reloading books',async()=>{
 const s=setup();s.store.toggle(book.id);
 expect(s.snapshot()).toMatchObject({count:1,liked:true,error:''});
 expect(s.client.rpc).toHaveBeenCalledWith('bookshelf_set_book_like',{p_book_id:book.id,p_liked:true,p_comment:null});
 s.writes[0].resolve({data:{likes_count:1,liked:true,revision:1}});
 await vi.waitFor(()=>expect(s.snapshot()).toMatchObject({count:1,liked:true}));
 expect(s.client.rpc).toHaveBeenCalledTimes(1);s.stop();
});
it('rolls back a failed request and permits a retry',async()=>{
 const s=setup();s.store.toggle(book.id);s.writes[0].resolve({error:new Error('offline')});
 await vi.waitFor(()=>expect(s.snapshot().error).toBeTruthy());
 expect(s.snapshot()).toMatchObject({count:0,liked:false});
 s.store.toggle(book.id);expect(s.snapshot()).toMatchObject({count:1,liked:true,error:''});
 s.writes[1].resolve({data:{likes_count:1,liked:true,revision:1}});s.stop();
});
it('serializes fast clicks and keeps the last selected state',async()=>{
 const s=setup();s.store.toggle(book.id);s.store.toggle(book.id);s.store.toggle(book.id);s.store.toggle(book.id);
 expect(s.snapshot()).toMatchObject({count:0,liked:false});expect(s.writes).toHaveLength(1);
 s.writes[0].resolve({data:{likes_count:1,liked:true,revision:1}});
 await vi.waitFor(()=>expect(s.writes).toHaveLength(2));
 expect(s.writes[1].args.p_liked).toBe(false);expect(s.snapshot()).toMatchObject({count:0,liked:false});
 s.writes[1].resolve({data:{likes_count:0,liked:false,revision:2}});
 await vi.waitFor(()=>expect(s.snapshot()).toMatchObject({count:0,liked:false,error:''}));s.stop();
});
it('does not double-count its own realtime event and retains concurrent likes',async()=>{
 const s=setup();s.store.toggle(book.id);
 s.event({likes_count:1,revision:1,last_actor:'reader',last_liked:true});
 expect(s.snapshot().count).toBe(1);
 s.event({likes_count:2,revision:2,last_actor:'other',last_liked:true});
 s.writes[0].resolve({data:{likes_count:1,liked:true,revision:1}});
 await vi.waitFor(()=>expect(s.snapshot()).toMatchObject({count:2,liked:true}));
 s.event({likes_count:1,revision:1,last_actor:'reader',last_liked:true});expect(s.snapshot().count).toBe(2);
 s.store.seed({...book,likes_count:0,likes_revision:0});expect(s.snapshot()).toMatchObject({count:2,liked:true});s.stop();
});
it('updates the same member heart after an action from another device',()=>{
 const s=setup();s.event({likes_count:1,revision:1,last_actor:'reader',last_liked:true});
 expect(s.snapshot()).toMatchObject({count:1,liked:true});
 s.event({likes_count:0,revision:2,last_actor:'reader',last_liked:false});
 expect(s.snapshot()).toMatchObject({count:0,liked:false});s.stop();
});
it('retains the latest comment through overlapping requests without changing the count twice',async()=>{
 const s=setup();s.store.setLiked(book.id,true,' First ');s.store.setLiked(book.id,true,'Final');
 expect(s.writes).toHaveLength(1);expect(s.writes[0].args.p_comment).toBe('First');
 s.writes[0].resolve({data:{likes_count:1,liked:true,revision:1,comment:'First'}});
 await vi.waitFor(()=>expect(s.writes).toHaveLength(2));expect(s.writes[1].args.p_comment).toBe('Final');
 s.writes[1].resolve({data:{likes_count:1,liked:true,revision:1,comment:'Final'}});
 await vi.waitFor(()=>expect(s.snapshot()).toMatchObject({count:1,liked:true}));s.stop();
});
it('does not send a like for your own book even if invoked outside the component',()=>{
 const client={rpc:vi.fn()},store=createBookLikesStore(client,'reader');
 store.getSnapshot('own',{owner_user_id:'reader'});store.setLiked('own',true,'Comment');
 expect(client.rpc).not.toHaveBeenCalled();expect(store.getSnapshot('own')).toMatchObject({liked:false,count:0});
});
