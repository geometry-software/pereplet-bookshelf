-- Every fixture, event and temporary storage row rolls back.
begin;
select set_config('bookshelf.test_admin',(select user_id::text from public.bookshelf_admins limit 1),true);
select set_config('bookshelf.test_baseline',coalesce((select max(id)::text from public.bookshelf_application_events),'0'),true);
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('aaaaaa11-cccc-4ddd-8eee-000000000011','authenticated','authenticated','management-activity-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('aaaaaa11-cccc-4ddd-8eee-000000000011',95000000000111,'activity_reader_test','Activity Reader','Activity','Reader');
-- These fixtures represent existing approved members.
update public.bookshelf_profiles set approved_at=now() where user_id in ('aaaaaa11-cccc-4ddd-8eee-000000000011');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa11-cccc-4ddd-8eee-000000000011","role":"authenticated"}',true);
do $$ begin
 begin perform public.bookshelf_application_activity(null);raise exception 'Visitor can read activity' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select public.bookshelf_complete_registration('Activity Reader','centro');
do $$ declare n int;book_id uuid;
begin
 for n in 1..7 loop
  book_id:=('aaaaaa'||lpad(n::text,2,'0')||'-cccc-4ddd-8eee-0000000000'||lpad(n::text,2,'0'))::uuid;
  perform public.bookshelf_save_book(book_id,'Activity book '||n,null,'отдам',null,null,'centro','ru',null,null);
 end loop;
end; $$;
do $$ declare first_page jsonb;second_page jsonb;expected bigint;
begin
 first_page:=public.bookshelf_application_activity(null);
 if jsonb_array_length(first_page->'events')<>5 or (first_page->>'has_more')::boolean is not true then raise exception 'First page must contain five and a cursor';end if;
 second_page:=public.bookshelf_application_activity((first_page->>'next_cursor')::bigint);
 if jsonb_array_length(second_page->'events')>5 then raise exception 'Page limit exceeded';end if;
 if exists(select 1 from jsonb_array_elements(first_page->'events') a join jsonb_array_elements(second_page->'events') b on a->>'id'=b->>'id') then raise exception 'Pagination duplicated entries';end if;
 if exists(select 1 from jsonb_array_elements(first_page->'events') e where e->>'actor_name'<>'Activity Reader') then raise exception 'Wrong actor name';end if;
 if (first_page->'events'->0->>'subject_title')<>'Activity book 7' then raise exception 'Newest event must be first';end if;
 begin insert into public.bookshelf_application_events(event_type,actor_name) values('book_added','Forged');raise exception 'Client can forge events' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select public.bookshelf_set_book_like('aaaaaa07-cccc-4ddd-8eee-000000000007',true);
select public.bookshelf_delete_book('aaaaaa07-cccc-4ddd-8eee-000000000007');
do $$ begin
 if exists(select 1 from public."книги" where id='aaaaaa07-cccc-4ddd-8eee-000000000007') then raise exception 'Book was not physically deleted';end if;
 if exists(select 1 from public.bookshelf_book_likes where book_id='aaaaaa07-cccc-4ddd-8eee-000000000007') then raise exception 'Book likes did not cascade';end if;
 if not exists(select 1 from public.bookshelf_application_events where subject_id='aaaaaa07-cccc-4ddd-8eee-000000000007' and event_type='book_deleted' and actor_name='Activity Reader') then raise exception 'Deletion audit missing';end if;
end; $$;
reset role;
-- Only the first service-side avatar snapshot may be stored.
select set_config('request.jwt.claims','{"sub":"aaaaaa11-cccc-4ddd-8eee-000000000011","role":"service_role"}',true);
update public.bookshelf_profiles set avatar_path='aaaaaa11-cccc-4ddd-8eee-000000000011/avatar.jpg',avatar_captured_at=now() where user_id='aaaaaa11-cccc-4ddd-8eee-000000000011';
update public.bookshelf_profiles set avatar_path='aaaaaa11-cccc-4ddd-8eee-000000000011/avatar.png' where user_id='aaaaaa11-cccc-4ddd-8eee-000000000011';
do $$ begin
 if not exists(select 1 from public.bookshelf_profiles where user_id='aaaaaa11-cccc-4ddd-8eee-000000000011' and avatar_path like '%/avatar.jpg') then raise exception 'Frozen avatar changed';end if;
 if (select public from storage.buckets where id='bookshelf-avatars') then raise exception 'Avatar bucket must be private';end if;
end; $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
set local role authenticated;
select public.bookshelf_archive_member('aaaaaa11-cccc-4ddd-8eee-000000000011');
do $$ begin
 if (select count(*) from public."книги" where owner_user_id='aaaaaa11-cccc-4ddd-8eee-000000000011')<>6 then raise exception 'Archiving removed member books';end if;
 if not exists(select 1 from public.bookshelf_application_events where subject_id='aaaaaa11-cccc-4ddd-8eee-000000000011' and event_type='member_archived' and actor_user_id=auth.uid()) then raise exception 'Archive actor audit missing';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaaa11-cccc-4ddd-8eee-000000000011","role":"authenticated"}',true);
do $$ begin
 if public.bookshelf_is_member() then raise exception 'Archived session kept access';end if;
 begin perform public.bookshelf_application_activity(null);raise exception 'Archived member can read activity' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
select public.bookshelf_restore_member('aaaaaa11-cccc-4ddd-8eee-000000000011');
select public.bookshelf_restore_member('aaaaaa11-cccc-4ddd-8eee-000000000011');
do $$ begin
 if (select count(*) from public.bookshelf_application_events where subject_id='aaaaaa11-cccc-4ddd-8eee-000000000011' and event_type='member_restored' and actor_user_id=auth.uid())<>1 then raise exception 'Restore must log once with its actor';end if;
end; $$;
reset role;
rollback;
select 'Activity pagination, actors, hard delete, private immutable avatar and archive access passed; fixtures rolled back' as result;
