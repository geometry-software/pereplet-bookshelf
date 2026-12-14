// Isolated PostgreSQL contract test; never connects to the live database.
// Optional runner dependency: @electric-sql/pglite (or set PGLITE_MODULE to its entrypoint).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const migration=await readFile(new URL('../supabase/history/migrations/20261213031000_delete_member_and_books.sql',import.meta.url),'utf8');
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
async function fixture(){
 const db=new PGlite();
 await db.exec(`
 create role anon; create role authenticated;
 create schema auth; create schema bookshelf_private;
 create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
 create table auth.users(id uuid primary key);
 create table public.bookshelf_profiles(user_id uuid primary key references auth.users on delete cascade,display_name text,telegram_id bigint);
 create table public.bookshelf_admins(user_id uuid primary key references public.bookshelf_profiles on delete cascade);
 create table bookshelf_private.auth_settings(singleton boolean,admin_telegram_id bigint);
 create function public.bookshelf_is_admin() returns boolean language sql as $$select exists(select 1 from public.bookshelf_admins where user_id=auth.uid())$$;
 create table public.bookshelf_visitors(auth_user_id uuid primary key references auth.users on delete cascade,profile_user_id uuid references public.bookshelf_profiles on delete set null);
 create table auth.sessions(user_id uuid references auth.users on delete cascade);
 create table public.bookshelf_blocks(user_id uuid primary key references auth.users on delete cascade);
 create table public."книги"(id uuid primary key,owner_user_id uuid references auth.users on delete set null references public.bookshelf_profiles on delete set null,publication_status text,deleted_at timestamptz);
 create table public.bookshelf_book_likes(book_id uuid references public."книги" on delete cascade,user_id uuid references public.bookshelf_profiles on delete cascade);
 create table public.bookshelf_book_like_counts(book_id uuid references public."книги" on delete cascade);
 create table public.bookshelf_application_events(event_type text constraint bookshelf_application_events_event_type_check check(event_type in ('book_added','book_deleted','member_added','member_archived','member_restored')),actor_user_id uuid references public.bookshelf_profiles on delete set null,actor_name text,subject_id uuid,subject_title text);
 create function bookshelf_private.protect_activity_delete() returns trigger language plpgsql as $$begin if pg_trigger_depth()<=1 then raise exception 'Activity history cannot be deleted';end if;return old;end;$$;
 create trigger protect_history before delete on public.bookshelf_visitors for each row execute function bookshelf_private.protect_activity_delete();
 insert into auth.users values('${id(1)}'),('${id(2)}'),('${id(3)}'),('${id(4)}'),('${id(5)}');
 insert into public.bookshelf_profiles values('${id(1)}','Admin',1),('${id(2)}','Target',2),('${id(4)}','Other',4);
 insert into public.bookshelf_admins values('${id(1)}');
 insert into bookshelf_private.auth_settings values(true,1);
 insert into public.bookshelf_visitors values('${id(1)}','${id(1)}'),('${id(2)}','${id(2)}'),('${id(3)}','${id(2)}'),('${id(4)}','${id(4)}'),('${id(5)}',null);
 insert into auth.sessions select id from auth.users;
 insert into public.bookshelf_blocks values('${id(2)}');
 insert into public."книги" values('${id(11)}','${id(2)}','published',null),('${id(12)}','${id(2)}','pre_published',null),('${id(13)}','${id(2)}','published',now()),('${id(14)}','${id(4)}','published',null);
 insert into public.bookshelf_book_likes values('${id(11)}','${id(4)}'),('${id(14)}','${id(2)}');
 insert into public.bookshelf_book_like_counts select id from public."книги";
 select set_config('test.actor','${id(1)}',false);
 `);
 await db.exec(migration);
 return db;
}
async function count(db,table){return Number((await db.query(`select count(*) as n from ${table}`)).rows[0].n);}
test('deletes all target books and linked identities while preserving another member',async()=>{
 const db=await fixture();try{
  const {rows}=await db.query('select public.bookshelf_delete_member($1) as result',[id(2)]);
  assert.deepEqual(rows[0].result,{user_id:id(2),deleted:true,deleted_books:3});
  assert.equal(await count(db,'public.bookshelf_profiles'),2);
  assert.equal(await count(db,'auth.users'),3);assert.equal(await count(db,'auth.sessions'),3);
  assert.equal(await count(db,'public.bookshelf_visitors'),3);
  assert.equal(await count(db,'public."книги"'),1);
  assert.equal(await count(db,'public.bookshelf_book_likes'),0);
  assert.equal(await count(db,'public.bookshelf_book_like_counts'),1);
  assert.equal(await count(db,'public.bookshelf_blocks'),0);
  assert.equal((await db.query('select subject_title from public.bookshelf_application_events')).rows[0].subject_title,'Target');
  await assert.rejects(db.query('select public.bookshelf_delete_member($1)',[id(2)]),/Member not found/);
 }finally{await db.close();}
});
test('rejects non-admin, self and configured administrator deletion',async()=>{
 const db=await fixture();try{
  await db.query("select set_config('test.actor',$1,false)",[id(4)]);
  await assert.rejects(db.query('select public.bookshelf_delete_member($1)',[id(2)]),/Administrator required/);
  await db.query("select set_config('test.actor',$1,false)",[id(1)]);
  await assert.rejects(db.query('select public.bookshelf_delete_member($1)',[id(1)]),/Administrator cannot be deleted/);
  // Configured owner is protected even independently of the admins join table.
  await db.exec(`delete from public.bookshelf_admins;insert into public.bookshelf_admins values('${id(4)}');select set_config('test.actor','${id(4)}',false);`);
  await assert.rejects(db.query('select public.bookshelf_delete_member($1)',[id(1)]),/Administrator cannot be deleted/);
  assert.equal(await count(db,'auth.users'),5);assert.equal(await count(db,'public."книги"'),4);
 }finally{await db.close();}
});
test('resolves a linked visitor to their profile and can remove a visitor without a profile',async()=>{
 const db=await fixture();try{
  const linked=await db.query('select public.bookshelf_delete_member($1) as result',[id(3)]);
  assert.equal(linked.rows[0].result.user_id,id(2));
  const guest=await db.query('select public.bookshelf_delete_member($1) as result',[id(5)]);
  assert.equal(guest.rows[0].result.deleted_books,0);
  assert.equal(await count(db,'public.bookshelf_visitors'),2);
 }finally{await db.close();}
});
test('rolls back every deletion if the operation fails and does not grant anonymous execution',async()=>{
 const db=await fixture();try{
  const rights=await db.query("select has_function_privilege('anon','public.bookshelf_delete_member(uuid)','execute') as anon,has_function_privilege('authenticated','public.bookshelf_delete_member(uuid)','execute') as signed_in");
  assert.deepEqual(rights.rows[0],{anon:false,signed_in:true});
  await db.exec("alter table public.bookshelf_application_events add constraint reject_delete check(event_type<>'member_deleted')");
  await assert.rejects(db.query('select public.bookshelf_delete_member($1)',[id(2)]),/reject_delete/);
  assert.equal(await count(db,'auth.users'),5);assert.equal(await count(db,'public.bookshelf_profiles'),3);
  assert.equal(await count(db,'public.bookshelf_visitors'),5);assert.equal(await count(db,'public."книги"'),4);
  assert.equal(await count(db,'public.bookshelf_book_likes'),2);
 }finally{await db.close();}
});

test('archiving removes every owned book from the shelf and restoring never puts them back',async()=>{
 const db=await fixture();try{
  await db.exec(`
   alter table public."книги" add available boolean default true;
   alter table public.bookshelf_blocks add blocked_at timestamptz default now(),add blocked_by uuid;
   alter table public.bookshelf_profiles add registration_completed_at timestamptz,add verified_at timestamptz;
   alter table public.bookshelf_visitors add telegram_requested_at timestamptz,add "timestamp" text default '[]';
   create function bookshelf_private.registration_history(p_user_id uuid) returns text language sql as $$select "timestamp" from public.bookshelf_visitors where auth_user_id=p_user_id$$;
   delete from public.bookshelf_blocks;
  `);
  const management=await readFile(new URL('../supabase/history/migrations/20261213027000_management_activity_and_avatars.sql',import.meta.url),'utf8');
  await db.exec(management.match(/create function public\.bookshelf_archive_member[\s\S]*?\$\$;/)[0]);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213017000_member_unblocking.sql',import.meta.url),'utf8'));
  await db.exec(management.match(/create function public\.bookshelf_restore_member[\s\S]*?\$\$;/)[0]);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213032000_archive_member_books.sql',import.meta.url),'utf8'));
  const activity=await readFile(new URL('../supabase/history/migrations/20261213019000_append_only_registration_activity.sql',import.meta.url),'utf8');
  await db.exec(activity.match(/create or replace function public\.bookshelf_unblock_member[\s\S]*?\$\$;/)[0]);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213033000_selected_registration_events.sql',import.meta.url),'utf8'));
  await db.query("select set_config('test.actor',$1,false)",[id(4)]);
  await assert.rejects(db.query('select public.bookshelf_archive_member($1)',[id(2)]),/Administrator required/);
  assert.equal(await count(db,'public.bookshelf_blocks'),0);
  await db.query("select set_config('test.actor',$1,false)",[id(1)]);
  const archived=await db.query('select public.bookshelf_archive_member($1) as result',[id(2)]);
  assert.equal(archived.rows[0].result.status,'archived');assert.equal(archived.rows[0].result.removed_books,3);
  assert.deepEqual(JSON.parse(archived.rows[0].result.timestamp).map(event=>event.status),['blocked']);
  await db.query('select public.bookshelf_archive_member($1)',[id(2)]);
  assert.equal(JSON.parse((await db.query('select bookshelf_private.registration_history($1) as history',[id(2)])).rows[0].history).length,1);
  assert.equal(await count(db,'public."книги" where available'),1);
  assert.equal(await count(db,'public."книги"'),4);
  await db.query('select public.bookshelf_restore_member($1)',[id(2)]);
  assert.deepEqual(JSON.parse((await db.query('select bookshelf_private.registration_history($1) as history',[id(2)])).rows[0].history).map(event=>event.status),['blocked','unblocked']);
  assert.equal(await count(db,'public.bookshelf_blocks'),0);
  assert.equal(await count(db,'public."книги" where available'),1);
  const repeated=await db.query('select public.bookshelf_archive_member($1) as result',[id(2)]);
  assert.equal(repeated.rows[0].result.removed_books,0);
 }finally{await db.close();}
});

test('the server logs only the nine chosen events, preserves past entries and ignores excluded calls',async()=>{
 const db=await fixture();try{
  await db.exec(`alter table public.bookshelf_visitors add "timestamp" text default '[]';`);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213033000_selected_registration_events.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213035000_drop_registration_submit_event.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213036000_pending_approval_activity.sql',import.meta.url),'utf8'));
  const kept=['first_visit','telegram_requested','verification_failed','telegram_verified','registration_completed','admin_verified','signed_out','blocked','unblocked'];
  const excluded=['registration_cancelled','registration_submitted','page_visit','last_seen','telegram_login_started','telegram_code_sent','telegram_delivery_failed','verification_submitted','registration_opened','signed_in',null,'unknown'];
  const old=[{status:'page_visit',date:'2026-12-12T00:00:00Z'}];
  await db.query('update public.bookshelf_visitors set "timestamp"=$1 where auth_user_id=$2',[JSON.stringify(old),id(2)]);
  for(const status of [...kept,...excluded])await db.query('select bookshelf_private.append_registration_event($1,$2)',[id(2),status]);
  const events=JSON.parse((await db.query('select "timestamp" from public.bookshelf_visitors where auth_user_id=$1',[id(2)])).rows[0].timestamp);
  assert.deepEqual(events[0],old[0]);assert.deepEqual(events.slice(1).map(event=>event.status),kept);
  assert.ok(events.slice(1).every(event=>Number.isFinite(Date.parse(event.date))));
 }finally{await db.close();}
});

test('access signals survive account deletion and expose only the current account state',async()=>{
 const db=await fixture();try{
  await db.exec(`
   create publication supabase_realtime;
   grant usage on schema auth to authenticated;
   create function public.bookshelf_is_user_blocked(p_user_id uuid) returns boolean language sql as $$select exists(select 1 from public.bookshelf_blocks where user_id=p_user_id)$$;
  `);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213034000_live_account_access.sql',import.meta.url),'utf8'));
  await db.query("select set_config('test.actor',$1,false)",[id(2)]);
  assert.equal((await db.query('select public.bookshelf_access_state() as state')).rows[0].state.status,'archived');
  await db.exec(`delete from public.bookshelf_blocks where user_id='${id(2)}'`);
  assert.equal((await db.query('select public.bookshelf_access_state() as state')).rows[0].state.status,'active');
  await db.exec(`insert into public.bookshelf_blocks(user_id) values('${id(2)}'),('${id(4)}')`);
  assert.equal((await db.query('select status from public.bookshelf_access_signals where user_id=$1',[id(2)])).rows[0].status,'archived');
  await db.exec('set role authenticated');
  assert.equal(await count(db,'public.bookshelf_access_signals'),1);
  await assert.rejects(db.query("update public.bookshelf_access_signals set status='active'"),/permission denied/);
  await db.exec('reset role');
  await db.exec(`delete from public.bookshelf_profiles where user_id='${id(2)}';delete from auth.users where id='${id(2)}'`);
  await db.exec('set role authenticated');
  assert.equal((await db.query('select status from public.bookshelf_access_signals')).rows[0].status,'deleted');
  assert.equal((await db.query('select public.bookshelf_access_state() as state')).rows[0].state.status,'deleted');
  assert.equal((await db.query("select has_function_privilege('anon','public.bookshelf_access_state()','execute') as allowed")).rows[0].allowed,false);
 }finally{await db.close();}
});

test('application activity records an administrator adding a member, not self-registration',async()=>{
 const db=await fixture();try{
  await db.exec(`
   alter table public.bookshelf_profiles add approved_at timestamptz,add registration_completed_at timestamptz;
   alter table public.bookshelf_application_events add id bigint generated always as identity,add created_at timestamptz default clock_timestamp();
   alter table public."книги" add title text;
   create function public.bookshelf_is_member() returns boolean language sql as $$select true$$;
   create function bookshelf_private.log_application_activity() returns trigger language plpgsql as $$begin return null;end;$$;
   create trigger bookshelf_log_member_activity after insert or update of registration_completed_at on public.bookshelf_profiles for each row execute function bookshelf_private.log_application_activity();
  `);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213037000_admin_member_addition_activity.sql',import.meta.url),'utf8'));
  await db.query("select set_config('test.actor',$1,false)",[id(2)]);
  await db.exec(`update public.bookshelf_profiles set registration_completed_at=now() where user_id='${id(2)}';update public.bookshelf_profiles set approved_at=now() where user_id='${id(2)}';`);
  assert.equal(await count(db,'public.bookshelf_application_events'),0);
  await db.exec(`update public.bookshelf_profiles set approved_at=null where user_id='${id(2)}'`);
  await db.query("select set_config('test.actor',$1,false)",[id(1)]);
  await db.exec(`update public.bookshelf_profiles set approved_at=now() where user_id='${id(2)}'`);
  const event=(await db.query('select * from public.bookshelf_application_events')).rows[0];
  assert.equal(event.event_type,'member_added');assert.equal(event.actor_name,'Admin');assert.equal(event.subject_title,'Target');
  assert.equal(event.actor_user_id,id(1));assert.equal(event.subject_id,id(2));
  await db.exec(`update public.bookshelf_profiles set approved_at=clock_timestamp() where user_id='${id(2)}'`);
  assert.equal(await count(db,'public.bookshelf_application_events'),1);
  await db.exec(`insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title) values('member_added','${id(2)}','Target','${id(2)}','Target')`);
  const feed=(await db.query('select public.bookshelf_application_activity() as page')).rows[0].page;
  assert.equal(feed.events.length,1);assert.equal(feed.events[0].actor_name,'Admin');
  // Existing book activity still uses its original rules after replacing the shared trigger.
  await db.exec(`create trigger bookshelf_log_book_activity after insert on public."книги" for each row execute function bookshelf_private.log_application_activity();`);
  await db.query("select set_config('test.actor',$1,false)",[id(2)]);
  await db.exec(`insert into public."книги"(id,owner_user_id,publication_status,title) values('${id(15)}','${id(2)}','published','New book')`);
  assert.equal(await count(db,"public.bookshelf_application_events where event_type='book_added'"),1);
 }finally{await db.close();}
});

test('member directory exposes only approved active members and preserves avatar access rules',async()=>{
 const db=await fixture();try{
  await db.exec(`
   alter table public.bookshelf_profiles add registration_completed_at timestamptz,add approved_at timestamptz,
    add role text default 'participant',add telegram_username text,add telegram_url text,add district_id text,
    add custom_district text,add avatar_path text,add avatar_captured_at timestamptz;
   alter table public."книги" add title text default 'Book',add author text,add offer_type text default 'отдам',
    add price text,add loan_term text,add created_at timestamptz default now(),add available boolean default true;
   update public.bookshelf_profiles set registration_completed_at=now(),approved_at=now(),avatar_path=user_id::text||'/avatar.png';
   update public.bookshelf_profiles set role='administrator' where user_id='${id(1)}';
   create function public.bookshelf_is_approved() returns boolean language sql as $$select exists(select 1 from public.bookshelf_profiles p where p.user_id=auth.uid() and p.approved_at is not null and not exists(select 1 from public.bookshelf_blocks b where b.user_id=p.user_id))$$;
   create function public.bookshelf_is_member() returns boolean language sql as $$select exists(select 1 from public.bookshelf_profiles where user_id=auth.uid())$$;
   create function public.bookshelf_is_user_blocked(target uuid) returns boolean language sql as $$select exists(select 1 from public.bookshelf_blocks where user_id=target)$$;
   create function public.bookshelf_can_view_book(target uuid) returns boolean language sql as $$select exists(select 1 from public."книги" where id=target and available and publication_status='published' and deleted_at is null)$$;
   create schema storage;
   create function storage.foldername(path text) returns text[] language sql as $$select string_to_array(path,'/')$$;
  `);
  await db.exec(await readFile(new URL('../supabase/history/migrations/20261213038000_participant_directory.sql',import.meta.url),'utf8'));
  const directory=async()=> (await db.query('select public.bookshelf_participants() as data')).rows[0].data;
  assert.deepEqual((await directory()).map(row=>row.display_name),['Admin','Other']);
  const canAvatar=async user=>(await db.query('select public.bookshelf_can_view_avatar($1) as ok',[user+'/avatar.png'])).rows[0].ok;
  // Switch away from admin so the directory-avatar grant itself is exercised.
  await db.exec(`select set_config('test.actor','${id(4)}',false);`);
  assert.equal(await canAvatar(id(1)),true);assert.equal(await canAvatar(id(2)),true); // Existing liker access remains intact.
  await db.exec(`delete from public.bookshelf_book_likes where user_id='${id(2)}';`);
  assert.equal(await canAvatar(id(2)),false);
  await db.exec(`update public.bookshelf_profiles set approved_at=null where user_id='${id(4)}';`);
  await assert.rejects(directory,/Approved membership required/);
  assert.equal(await canAvatar(id(1)),false);assert.equal(await canAvatar(id(4)),true);
 }finally{await db.close();}
});
