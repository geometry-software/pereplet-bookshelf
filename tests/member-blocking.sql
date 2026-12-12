-- All accounts, books and blocks in this check are rolled back.
begin;
select set_config('bookshelf.test_admin',(select user_id::text from public.bookshelf_admins limit 1),true);
do $$ begin if nullif(current_setting('bookshelf.test_admin'),'') is null then raise exception 'Owner administrator is required';end if;end; $$;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeee71-cccc-4ddd-8eee-000000000071','authenticated','authenticated','blocking-test@example.invalid',now(),now(),now()),
('eeeeee72-cccc-4ddd-8eee-000000000072','authenticated','authenticated','pending-block-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('eeeeee71-cccc-4ddd-8eee-000000000071',91000000000071,'block_test_reader','Reader','Reader');
select public.bookshelf_register_telegram('eeeeee72-cccc-4ddd-8eee-000000000072',91000000000072,'block_test_pending','Pending','Pending');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee71-cccc-4ddd-8eee-000000000071","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Reader','centro');
select public.save_bookshelf_book_for_member('eeeeee73-cccc-4ddd-8eee-000000000073','Retained after block',null,'отдам',null,null,'centro','ru');
do $$ begin
 if not public.bookshelf_is_member() then raise exception 'Fixture must start active';end if;
 begin perform public.bookshelf_block_member('eeeeee72-cccc-4ddd-8eee-000000000072');raise exception 'Participant could block another user' using errcode='23514';exception when insufficient_privilege then null;end;
 begin insert into public.bookshelf_blocks(user_id) values('eeeeee72-cccc-4ddd-8eee-000000000072');raise exception 'Direct block write allowed' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_is_user_blocked('eeeeee72-cccc-4ddd-8eee-000000000072');raise exception 'Private access lookup exposed' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare first_block jsonb; second_block jsonb; members jsonb;
begin
 begin perform public.bookshelf_block_member(auth.uid());raise exception 'Administrator blocked self' using errcode='23514';exception when insufficient_privilege then null;end;
 first_block:=public.bookshelf_block_member('eeeeee71-cccc-4ddd-8eee-000000000071');
 second_block:=public.bookshelf_block_member('eeeeee71-cccc-4ddd-8eee-000000000071');
 if first_block->>'status'<>'blocked' or first_block->>'blocked_at'<>second_block->>'blocked_at' or jsonb_array_length((second_block->>'timestamp')::jsonb)<>jsonb_array_length((first_block->>'timestamp')::jsonb)+1 then raise exception 'Block must be persistent and idempotent';end if;
 perform public.bookshelf_block_member('eeeeee72-cccc-4ddd-8eee-000000000072');
 members:=public.bookshelf_all_members();
 if not exists(select 1 from jsonb_array_elements(members->'users') u where u->>'user_id'='eeeeee71-cccc-4ddd-8eee-000000000071' and u->>'status'='blocked' and u->>'blocked_at' is not null and u->>'registration_completed_at' is not null) then raise exception 'Blocked status missing or membership history removed';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_member_books('eeeeee71-cccc-4ddd-8eee-000000000071')) b where b->>'id'='eeeeee73-cccc-4ddd-8eee-000000000073') then raise exception 'Blocking removed participant books';end if;
end; $$;
reset role;
-- Keep the same JWT, simulating an already open participant session.
select set_config('request.jwt.claims','{"sub":"eeeeee71-cccc-4ddd-8eee-000000000071","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
 if not public.bookshelf_is_blocked() or public.bookshelf_is_member() or public.bookshelf_is_admin() then raise exception 'Existing session retained access';end if;
 if exists(select 1 from public."книги") then raise exception 'Direct catalog read bypasses blocking';end if;
 begin perform public.bookshelf_all_books();raise exception 'Catalog endpoint bypasses blocking' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.save_bookshelf_book_for_member('eeeeee74-cccc-4ddd-8eee-000000000074','Forbidden book',null,'отдам',null,null,'centro','ru');raise exception 'Blocked participant saved a book' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_update_profile('Forbidden name','https://t.me/forbidden_name');raise exception 'Legacy profile endpoint bypasses blocking' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_resolve_district('Blocking test custom district');raise exception 'Blocked participant created district' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_unblock_member(auth.uid());raise exception 'Participant unblocked self through endpoint' using errcode='23514';exception when insufficient_privilege then null;end;
 begin delete from public.bookshelf_blocks where user_id=auth.uid();raise exception 'Participant unblocked self' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
select set_config('request.jwt.claims','{"sub":"eeeeee72-cccc-4ddd-8eee-000000000072","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
 begin perform public.bookshelf_complete_registration('Pending','centro');raise exception 'Blocked pending user completed registration' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
do $$ begin
 if not public.bookshelf_is_user_blocked('eeeeee71-cccc-4ddd-8eee-000000000071') then raise exception 'Server login access check failed';end if;
 if not exists(select 1 from public."книги" where id='eeeeee73-cccc-4ddd-8eee-000000000073' and deleted_at is null) then raise exception 'Existing books were changed';end if;
end; $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare result jsonb;
begin
 result:=public.bookshelf_unblock_member('eeeeee71-cccc-4ddd-8eee-000000000071');
 if result->>'status'<>'registered' or result->>'blocked_at' is not null then raise exception 'Unblocking did not restore active status';end if;
 result:=public.bookshelf_unblock_member('eeeeee72-cccc-4ddd-8eee-000000000072');
 if result->>'status'<>'telegram_started' then raise exception 'Pending registration stage not restored';end if;
end; $$;
reset role;
select set_config('request.jwt.claims','{"sub":"eeeeee71-cccc-4ddd-8eee-000000000071","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
 if public.bookshelf_is_blocked() or not public.bookshelf_is_member() then raise exception 'Access not restored after unblock';end if;
 if not exists(select 1 from public."книги" where id='eeeeee73-cccc-4ddd-8eee-000000000073') then raise exception 'Catalog not restored';end if;
end; $$;
reset role;
rollback;
select 'All blocking and permission checks passed; fixtures rolled back' as result;
