-- Temporary fixtures; always roll back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeeee5-cccc-4ddd-8eee-000000000005','authenticated','authenticated','optional-loan-test@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,display_name,district_id,registration_completed_at) values
('eeeeeee5-cccc-4ddd-8eee-000000000005',91000000000005,'Loan test','centro',now());
update public.bookshelf_profiles set username='test_reader' where user_id::text like 'eeeeeee%' and username is null;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeee5-cccc-4ddd-8eee-000000000005","role":"authenticated"}',true);
do $$ declare b public."книги";
begin
 select * into b from public.save_bookshelf_book_for_member('eeeeeee6-cccc-4ddd-8eee-000000000006','Optional loan test','https://t.me/test_reader','одолжу',null,null,'centro','ru');
 if b.loan_term is not null or b.offer_type<>'одолжу' then raise exception 'Empty loan term rejected'; end if;
 select * into b from public.save_bookshelf_book_for_member(b.id,b.title,b.telegram_url,'одолжу',null,'2 недели','centro','ru');
 if b.loan_term<>'2 недели' then raise exception 'Specified loan term lost'; end if;
 select * into b from public.save_bookshelf_book_for_member(b.id,b.title,b.telegram_url,'одолжу',null,null,'centro','ru');
 if b.loan_term is not null then raise exception 'Cannot clear loan term'; end if;
 begin
  perform public.save_bookshelf_book_for_member(b.id,b.title,b.telegram_url,'продам',null,null,'centro','ru');
  raise exception 'Sale without price accepted';
 exception when check_violation then null; end;
end; $$;
reset role;
rollback;
