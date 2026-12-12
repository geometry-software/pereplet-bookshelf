begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeee21-cccc-4ddd-8eee-000000000021','authenticated','authenticated','contact-test@example.invalid',now(),now(),now()),
('eeeeee22-cccc-4ddd-8eee-000000000022','authenticated','authenticated','contact-other@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,username,display_name,district_id,registration_completed_at) values
('eeeeee21-cccc-4ddd-8eee-000000000021',91000000000021,'test_contact','Contact test','centro',now()),
('eeeeee22-cccc-4ddd-8eee-000000000022',91000000000022,'test_other','Other test','centro',now());
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee21-cccc-4ddd-8eee-000000000021","role":"authenticated"}',true);
do $$ declare b public."книги"; p public.bookshelf_profiles;
begin
 select * into b from public.save_bookshelf_book_for_member('eeeeee23-cccc-4ddd-8eee-000000000023','Contact test','https://t.me/injected','отдам',null,null,'centro','ru');
 if b.telegram_url<>'https://t.me/test_contact' then raise exception 'Profile contact not used'; end if;
 p:=public.bookshelf_update_contact('https://t.me/updated_contact');
 if p.telegram_url<>'https://t.me/updated_contact' then raise exception 'Profile contact not saved'; end if;
 if (select telegram_url from public."книги" where id=b.id)<>'https://t.me/updated_contact' then raise exception 'Existing book contact not updated'; end if;
 begin
  perform public.bookshelf_update_contact('javascript:alert(1)');
  raise exception 'Invalid contact accepted' using errcode='23514';
 exception when raise_exception then null; end;
end; $$;
reset role;
do $$ begin
 if (select telegram_url from public.bookshelf_profiles where user_id='eeeeee22-cccc-4ddd-8eee-000000000022')<>'https://t.me/test_other' then raise exception 'Other profile changed'; end if;
end; $$;
update public.bookshelf_profiles set username='new_identity_name' where user_id='eeeeee21-cccc-4ddd-8eee-000000000021';
do $$ begin
 if (select telegram_url from public.bookshelf_profiles where user_id='eeeeee21-cccc-4ddd-8eee-000000000021')<>'https://t.me/updated_contact' then raise exception 'Login overwrote custom contact'; end if;
end; $$;
rollback;
