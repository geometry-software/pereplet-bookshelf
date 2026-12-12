begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeee71-cccc-4ddd-8eee-000000000071','authenticated','authenticated','author-test@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,username,display_name,district_id,registration_completed_at) values('eeeeee71-cccc-4ddd-8eee-000000000071',91000000000071,'author_test','Author Test','centro',now());
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee71-cccc-4ddd-8eee-000000000071","role":"authenticated"}',true);
do $$ declare b public."книги";
begin
 select * into b from public.save_bookshelf_book_for_member('eeeeee72-cccc-4ddd-8eee-000000000072','Book author test',null,'отдам',null,null,'centro','ru','  Михаил Булгаков  ');
 if b.author<>'Михаил Булгаков' then raise exception 'Author not saved';end if;
 select * into b from public.save_bookshelf_book_for_member(b.id,b.title,null,'отдам',null,null,'centro','ru');
 if b.author<>'Михаил Булгаков' then raise exception 'Legacy edit lost author';end if;
 select * into b from public.save_bookshelf_book_for_member(b.id,b.title,null,'отдам',null,null,'centro','ru','');
 if b.author is not null then raise exception 'Optional empty author not normalized';end if;
 begin
  perform public.save_bookshelf_book_for_member(b.id,b.title,null,'отдам',null,null,'centro','ru',repeat('x',161));
  raise exception 'Long author accepted' using errcode='23514';
 exception when raise_exception then null;end;
end; $$;
reset role;
rollback;
