-- Every fixture and mutation is rolled back, including the catalog revision.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('dddddda1-cccc-4ddd-8eee-0000000000a1','authenticated','authenticated','shelf-owner-test@example.invalid',now(),now(),now()),
('dddddda2-cccc-4ddd-8eee-0000000000a2','authenticated','authenticated','shelf-reader-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('dddddda1-cccc-4ddd-8eee-0000000000a1',92000000000101,'shelf_owner_test','Shelf Owner','Shelf','Owner');
select public.bookshelf_register_telegram('dddddda2-cccc-4ddd-8eee-0000000000a2',92000000000102,'shelf_reader_test','Shelf Reader','Shelf','Reader');
-- These fixtures represent existing approved members.
update public.bookshelf_profiles set approved_at=now() where user_id in ('dddddda1-cccc-4ddd-8eee-0000000000a1','dddddda2-cccc-4ddd-8eee-0000000000a2');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dddddda1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Shelf Owner','centro');
select public.save_bookshelf_book_for_member('dddddda3-cccc-4ddd-8eee-0000000000a3','Shelf visibility test',null,'отдам',null,null,'centro','ru',null);
select public.bookshelf_set_book_on_shelf('dddddda3-cccc-4ddd-8eee-0000000000a3',false);
do $$ begin
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_my_books()) b where b->>'id'='dddddda3-cccc-4ddd-8eee-0000000000a3' and b->>'available'='false') then raise exception 'Owner lost removed book';end if;
 if exists(select 1 from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'id'='dddddda3-cccc-4ddd-8eee-0000000000a3') then raise exception 'All books includes removed book';end if;
 if (select version from public.bookshelf_catalog_revision where singleton)<2 then raise exception 'Missing catalog invalidation';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"dddddda2-cccc-4ddd-8eee-0000000000a2","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Shelf Reader','centro');
do $$ begin
 if exists(select 1 from public."книги" where id='dddddda3-cccc-4ddd-8eee-0000000000a3') then raise exception 'RLS exposes removed book to another reader';end if;
 if exists(select 1 from jsonb_array_elements(public.bookshelf_my_books()) b where b->>'id'='dddddda3-cccc-4ddd-8eee-0000000000a3') then raise exception 'My books includes another owner';end if;
 begin perform public.bookshelf_set_book_on_shelf('dddddda3-cccc-4ddd-8eee-0000000000a3',true);raise exception 'Nonowner changed availability' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"dddddda1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_set_book_on_shelf('dddddda3-cccc-4ddd-8eee-0000000000a3',true);
select set_config('request.jwt.claims','{"sub":"dddddda2-cccc-4ddd-8eee-0000000000a2","role":"authenticated"}',true);
do $$ begin
 if not exists(select 1 from public."книги" where id='dddddda3-cccc-4ddd-8eee-0000000000a3' and available) then raise exception 'Returned book remains hidden';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'id'='dddddda3-cccc-4ddd-8eee-0000000000a3') then raise exception 'Returned book missing from all list';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"dddddda1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
update public."книги" set deleted_at=now() where id='dddddda3-cccc-4ddd-8eee-0000000000a3';
do $$ begin
 if exists(select 1 from jsonb_array_elements(public.bookshelf_my_books()) b where b->>'id'='dddddda3-cccc-4ddd-8eee-0000000000a3') then raise exception 'Deleted book remains in my list';end if;
 begin perform public.bookshelf_set_book_on_shelf('dddddda3-cccc-4ddd-8eee-0000000000a3',true);raise exception 'Deleted book was restored' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
rollback;
select 'Shelf visibility, owner isolation, restore, deletion and catalog revision passed; fixtures rolled back' as result;
