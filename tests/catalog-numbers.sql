begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeeee9-cccc-4ddd-8eee-000000000009','authenticated','authenticated','catalog-number-test@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,display_name,district_id,registration_completed_at) values('eeeeeee9-cccc-4ddd-8eee-000000000009',91000000000009,'Catalog test','centro',now());
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeee9-cccc-4ddd-8eee-000000000009","role":"authenticated"}',true);
do $$ declare b public."книги"; old_number bigint; previous_max bigint;
begin
 select coalesce(max(catalog_number),0) into previous_max from public."книги";
 select * into b from public.save_bookshelf_book_for_member('eeeeee10-cccc-4ddd-8eee-000000000010','Number test','https://t.me/test_reader','отдам',null,null,'centro','ru');
 if b.catalog_number<=previous_max then raise exception 'New number not increasing'; end if;
 old_number:=b.catalog_number;

 select * into b from public.save_bookshelf_book_for_member(b.id,'Edited number test',b.telegram_url,'отдам',null,null,'centro','ru');
 if b.catalog_number<>old_number then raise exception 'Editing changed catalog number'; end if;
 update public."книги" set available=false where id=b.id;
 if (select catalog_number from public."книги" where id=b.id)<>old_number then raise exception 'Availability changed number'; end if;
end; $$;
reset role;
rollback;
