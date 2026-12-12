-- Current model: only the configured, verified Telegram owner administers the club.
-- All fixtures and assertions are rolled back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeee51-cccc-4ddd-8eee-000000000051','authenticated','authenticated','owner-test@example.invalid',now(),now(),now()),
('eeeeee52-cccc-4ddd-8eee-000000000052','authenticated','authenticated','ordinary-test@example.invalid',now(),now(),now());
do $$ declare owner_id bigint;
begin
 select admin_telegram_id into owner_id from bookshelf_private.auth_settings where singleton;
 perform public.bookshelf_register_telegram('eeeeee51-cccc-4ddd-8eee-000000000051',owner_id,'vera_slastenova','Vera Owner','Vera');
 perform public.bookshelf_register_telegram('eeeeee52-cccc-4ddd-8eee-000000000052',91000000000052,'vera_slastenova','Different person','Different');
 if not exists(select 1 from public.bookshelf_admins where user_id='eeeeee51-cccc-4ddd-8eee-000000000051') then raise exception 'Verified owner not administrator';end if;
 if exists(select 1 from public.bookshelf_admins where user_id='eeeeee52-cccc-4ddd-8eee-000000000052') then raise exception 'Username impersonation granted administrator';end if;
 begin insert into public.bookshelf_admins(user_id) values('eeeeee52-cccc-4ddd-8eee-000000000052');raise exception 'Admin guard bypassed' using errcode='23514';exception when insufficient_privilege then null;end;
 if to_regprocedure('public.bookshelf_update_member(uuid,boolean,boolean)') is not null then raise exception 'Editable member role endpoint remains';end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee52-cccc-4ddd-8eee-000000000052","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Reader','centro');
select public.save_bookshelf_book_for_member('eeeeee53-cccc-4ddd-8eee-000000000053','Profile test A',null,'отдам',null,null,'centro','ru');
select public.save_bookshelf_book_for_member('eeeeee54-cccc-4ddd-8eee-000000000054','Profile test B',null,'отдам',null,null,'centro','ru');
update public."книги" set deleted_at=now() where id='eeeeee54-cccc-4ddd-8eee-000000000054';
select public.bookshelf_update_profile('Updated reader','https://t.me/updated_reader');
do $$ begin
 if public.bookshelf_is_admin() then raise exception 'Ordinary participant is administrator';end if;
 begin perform public.bookshelf_member_books('eeeeee52-cccc-4ddd-8eee-000000000052');raise exception 'Non-admin read member detail' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
do $$ begin
 if (select count(*) from public."книги" where owner_user_id='eeeeee52-cccc-4ddd-8eee-000000000052' and owner_name='Updated reader' and telegram_url='https://t.me/updated_reader')<>2 then raise exception 'Profile not synced to all books';end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee51-cccc-4ddd-8eee-000000000051","role":"authenticated"}',true);
do $$ declare books jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Owner lost administrator access';end if;
 books:=public.bookshelf_member_books('eeeeee52-cccc-4ddd-8eee-000000000052');
 if jsonb_array_length(books)<>2 then raise exception 'Member books missing';end if;
 if books->0->>'district'<>'Centro' then raise exception 'District not in Latin script';end if;
end; $$;
reset role;
rollback;
