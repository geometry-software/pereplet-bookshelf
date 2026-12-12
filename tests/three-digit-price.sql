begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeee61-cccc-4ddd-8eee-000000000061','authenticated','authenticated','price-test@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,username,display_name,district_id,registration_completed_at) values('eeeeee61-cccc-4ddd-8eee-000000000061',91000000000061,'price_test','Price Test','centro',now());
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee61-cccc-4ddd-8eee-000000000061","role":"authenticated"}',true);
do $$ declare b public."книги"; bad text;
begin
 select * into b from public.save_bookshelf_book_for_member('eeeeee62-cccc-4ddd-8eee-000000000062','Price test',null,'продам','999',null,'centro','ru');
 if b.price<>'999' then raise exception 'Valid price rejected';end if;
 foreach bad in array array['1000','12.5','12,5','abc','-1',''] loop
  begin
   perform public.save_bookshelf_book_for_member(b.id,b.title,null,'продам',bad,null,'centro','ru');
   raise exception 'Invalid price accepted' using errcode='23514';
  exception when raise_exception then null; end;
 end loop;
end; $$;
reset role;
rollback;
