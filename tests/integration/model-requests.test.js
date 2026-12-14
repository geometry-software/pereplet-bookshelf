// Small client-layer integration suite. Only the Supabase transport is replaced;
// repositories, endpoint adapters and model transformations run together.
import {beforeEach,expect,it,vi} from 'vitest';
const transport=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('../../frontend/src/lib/supabase',()=>({supabase:transport}));
import {createBookStore} from '../../frontend/src/data/bookStore';
import {createBookLikesStore} from '../../frontend/src/data/bookLikesStore';
import {saveMemberProfile,createMemberProfile,mutateMember,loadParticipants,removeMember} from '../../frontend/src/data/members';
import {readActivity} from '../../frontend/src/api/activities';
const book={id:'own',owner_user_id:'reader',title:'Книга',author:null,created_at:'2026-12-14',publication_status:'published',available:true,offer_type:'отдам',language:'ru',district_id:'centro'};
beforeEach(()=>transport.rpc.mockReset());
it('loads the catalog model and persists an edited book through its API adapter',async()=>{
 const edited={...book,title:'Новое название'};
 const single=vi.fn().mockResolvedValue({data:edited}),select=vi.fn(()=>({single}));
 const client={rpc:vi.fn().mockResolvedValueOnce({data:[book,{...book,id:'public',owner_user_id:'other'},{...book,id:'draft',owner_user_id:'other',publication_status:'pre_published'},{...book,id:'removed',owner_user_id:'other',available:false}]}).mockReturnValueOnce({select})};
 const store=createBookStore(client,'reader',false,'catalog');
 expect(await store.load()).toBe(true);expect(store.getSnapshot().books.map(row=>row.id)).toEqual(['own','public']);
 await store.save(edited);
 expect(client.rpc).toHaveBeenNthCalledWith(2,'bookshelf_save_book',expect.objectContaining({p_id:'own',p_title:'Новое название',p_district_id:'centro'}));
 expect(select).toHaveBeenCalled();expect(store.getSnapshot().books.find(row=>row.id==='own').title).toBe('Новое название');
});
it('saves a custom district and creates a profile awaiting administrator approval',async()=>{
 const profile={user_id:'reader',display_name:'Анна',district_id:'99',custom_district:'Novo',registration_completed_at:'2026-12-14',approved_at:null};
 transport.rpc.mockImplementation(()=>({single:async()=>({data:profile})}));
 expect(await saveMemberProfile(' Анна ','99',' Novo ')).toEqual(profile);
 expect(transport.rpc).toHaveBeenCalledWith('bookshelf_update_member_profile',{p_name:'Анна',p_district_id:'99',p_custom_district:'Novo'});
 expect(await createMemberProfile(' Анна ','99',' Novo ')).toMatchObject({approved_at:null});
 expect(transport.rpc).toHaveBeenLastCalledWith('bookshelf_complete_registration',{p_name:'Анна',p_district_id:'99',p_custom_district:'Novo'});
});
it('archives and restores a member without turning an unapproved application into an active one',async()=>{
 const member={user_id:'reader',registration_completed_at:'2026-12-14',approved_at:null,status:'telegram_verified'};
 transport.rpc.mockResolvedValueOnce({data:{status:'archived',blocked_at:'2026-12-14'}}).mockResolvedValueOnce({data:{status:'registered',blocked_at:null}});
 const archived=await mutateMember(member,'archive');expect(archived.status).toBe('archived');
 const restored=await mutateMember(archived,'restore');expect(restored).toMatchObject({status:'telegram_verified',approved_at:null,blocked_at:null});
 expect(transport.rpc.mock.calls.map(([name])=>name)).toEqual(['bookshelf_archive_member','bookshelf_restore_member']);
});
it('loads participant models and propagates a failed delete instead of reporting success',async()=>{
 const participants=[{user_id:'reader',display_name:'Анна',district_id:'centro',avatar_path:'reader/avatar.png'}];
 const failure=new Error('offline');transport.rpc.mockResolvedValueOnce({data:participants}).mockResolvedValueOnce({error:failure});
 expect(await loadParticipants()).toEqual(participants);await expect(removeMember('reader')).rejects.toBe(failure);
 expect(transport.rpc.mock.calls.map(([name])=>name)).toEqual(['bookshelf_participants','bookshelf_delete_member']);
});
it('rolls back a rejected optimistic like and accepts the next saved model',async()=>{
 const client={rpc:vi.fn().mockResolvedValueOnce({error:new Error('offline')}).mockResolvedValueOnce({data:{liked:true,likes_count:1,revision:1}})};
 const store=createBookLikesStore(client,'reader');store.getSnapshot(book.id,book);store.toggle(book.id);
 expect(store.getSnapshot(book.id).liked).toBe(true);
 await vi.waitFor(()=>expect(store.getSnapshot(book.id).error).toBeTruthy());expect(store.getSnapshot(book.id)).toMatchObject({liked:false,count:0});
 store.toggle(book.id);await vi.waitFor(()=>expect(store.getSnapshot(book.id)).toMatchObject({liked:true,count:1,error:''}));
 expect(client.rpc).toHaveBeenLastCalledWith('bookshelf_set_book_like',{p_book_id:'own',p_liked:true});
});
it('passes the activity cursor and preserves the returned event page model',async()=>{
 const page={events:[{id:'41',event_type:'member_added',actor_name:'Вера',subject_title:'Анна'}],has_more:true,next_cursor:'37'};
 transport.rpc.mockResolvedValue({data:page});expect((await readActivity('42')).data).toEqual(page);
 expect(transport.rpc).toHaveBeenCalledExactlyOnceWith('bookshelf_application_activity',{p_before_id:'42'});
});
