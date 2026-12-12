-- Always roll back. These fixtures must never remain in the live database.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeeee1-cccc-4ddd-8eee-000000000001','authenticated','authenticated','club-test-owner@example.invalid',now(),now(),now()),
('eeeeeee2-cccc-4ddd-8eee-000000000002','authenticated','authenticated','club-test-pending@example.invalid',now(),now(),now()),
('eeeeeee3-cccc-4ddd-8eee-000000000003','authenticated','authenticated','club-test-admin@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,display_name) values
('eeeeeee1-cccc-4ddd-8eee-000000000001',91000000000001,'Telegram Owner'),
('eeeeeee2-cccc-4ddd-8eee-000000000002',91000000000002,'Pending'),
('eeeeeee3-cccc-4ddd-8eee-000000000003',91000000000003,'Admin');
insert into public.bookshelf_admins(user_id) values('eeeeeee3-cccc-4ddd-8eee-000000000003');
update public.bookshelf_profiles set username='test_reader' where user_id::text like 'eeeeeee%' and username is null;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeee1-cccc-4ddd-8eee-000000000001","role":"authenticated"}',true);
do $$ declare p public.bookshelf_profiles; b public."книги";
begin
 if public.bookshelf_is_member() then raise exception 'Pending account accepted'; end if;
 if exists(select 1 from public."книги") then raise exception 'Pending account can read books'; end if;
 begin perform public.bookshelf_list_members(); raise exception 'Non-admin read members'; exception when insufficient_privilege then null; end;
 select * into p from public.bookshelf_complete_registration(' Club Name ','centro');
 if p.display_name<>'Club Name' or p.district_id<>'centro' or p.registration_completed_at is null then raise exception 'Registration not saved'; end if;
 if not public.bookshelf_is_member() then raise exception 'Member not recognized'; end if;
 select * into p from public.bookshelf_complete_registration('Changed','campeche');
 if p.display_name<>'Club Name' or p.district_id<>'centro' then raise exception 'Registration overwritten'; end if;
 if public.bookshelf_resolve_district('Centro')<>'centro' then raise exception 'Duplicate district'; end if;
 select * into b from public.save_bookshelf_book_for_member('eeeeeee4-cccc-4ddd-8eee-000000000004','Club test','https://t.me/test_owner','отдам',null,null,'campeche','ru');
 if b.owner_name<>'Club Name' or b.district_id<>'campeche' or b.owner_user_id<>auth.uid() then raise exception 'Book defaults incorrect'; end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"eeeeeee2-cccc-4ddd-8eee-000000000002","role":"authenticated"}',true);
do $$ begin
 if exists(select 1 from public.bookshelf_profiles where user_id='eeeeeee1-cccc-4ddd-8eee-000000000001') then raise exception 'Private profile exposed'; end if;
 perform public.bookshelf_complete_registration('Other Reader','centro');
 begin perform public.save_bookshelf_book_for_member('eeeeeee4-cccc-4ddd-8eee-000000000004','Hijacked','https://t.me/test_owner','отдам',null,null,'centro','ru'); raise exception 'Other reader edited book'; exception when insufficient_privilege then null; end;
end; $$;
select set_config('request.jwt.claims','{"sub":"eeeeeee3-cccc-4ddd-8eee-000000000003","role":"authenticated"}',true);
do $$ declare report jsonb; b public."книги";
begin
 report:=public.bookshelf_list_members(0,100);
 if not exists(select 1 from jsonb_array_elements(report->'users') u where u->>'user_id'='eeeeeee3-cccc-4ddd-8eee-000000000003' and u->>'status'='pending') then raise exception 'Pending admin not listed'; end if;
 if not exists(select 1 from jsonb_array_elements(report->'users') u where u->>'user_id'='eeeeeee1-cccc-4ddd-8eee-000000000001' and u->>'status'='registered') then raise exception 'Registered member not listed'; end if;
 perform public.bookshelf_complete_registration('Admin','centro');
 select * into b from public.save_bookshelf_book_for_member('eeeeeee4-cccc-4ddd-8eee-000000000004','Admin edit','https://t.me/test_owner','отдам',null,null,'centro','ru');
 if b.owner_name<>'Club Name' or b.owner_user_id<>'eeeeeee1-cccc-4ddd-8eee-000000000001' then raise exception 'Admin replaced owner'; end if;
end; $$;
reset role;
do $$ declare p public.bookshelf_profiles;
begin
 perform public.bookshelf_register_telegram('eeeeeee1-cccc-4ddd-8eee-000000000001',91000000000001,'test_owner','New Telegram Name');
 select * into p from public.bookshelf_profiles where user_id='eeeeeee1-cccc-4ddd-8eee-000000000001';
 if p.display_name<>'Club Name' then raise exception 'Telegram overwrote club name'; end if;
 if has_function_privilege('anon','public.bookshelf_list_members(integer,integer)','EXECUTE') then raise exception 'Anonymous member access'; end if;
end; $$;
rollback;
