-- Verify immutable Telegram names, editable club names and book owner labels; rollback every fixture.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeeea1-cccc-4ddd-8eee-0000000000a1','authenticated','authenticated','identity-label-test@example.invalid',now(),now(),now()),
('eeeeeea2-cccc-4ddd-8eee-0000000000a2','authenticated','authenticated','identity-other-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('eeeeeea1-cccc-4ddd-8eee-0000000000a1',91000000000101,'identity_test','Анна Иванова','Анна','Иванова');
select public.bookshelf_register_telegram('eeeeeea2-cccc-4ddd-8eee-0000000000a2',91000000000102,'identity_other','Reader','Reader',null);
do $$ begin
 if not exists(select 1 from public.bookshelf_profiles where user_id='eeeeeea1-cccc-4ddd-8eee-0000000000a1' and display_name='Анна Иванова' and telegram_first_name='Анна' and telegram_last_name='Иванова') then raise exception 'Initial Telegram identity or default club name missing';end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeea1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Имя в клубе','centro');
select public.save_bookshelf_book_for_member('eeeeeea3-cccc-4ddd-8eee-0000000000a3','Identity book',null,'отдам',null,null,'centro','ru',null,'Имя для книги');
do $$ begin
 if not exists(select 1 from public."книги" where id='eeeeeea3-cccc-4ddd-8eee-0000000000a3' and owner_user_id=auth.uid() and owner_name='Имя в клубе') then raise exception 'Book owner name must come from its profile';end if;
 perform public.save_bookshelf_book_for_member('eeeeeea3-cccc-4ddd-8eee-0000000000a3','Identity book',null,'отдам',null,null,'centro','ru',null,'   ');
 if (select owner_name from public."книги" where id='eeeeeea3-cccc-4ddd-8eee-0000000000a3') <> 'Имя в клубе' then raise exception 'Legacy owner label overrode profile';end if;
end; $$;
reset role;
select public.bookshelf_register_telegram('eeeeeea1-cccc-4ddd-8eee-0000000000a1',91000000000101,'identity_test_updated','Другое Имя','Другое','Имя');
select public.bookshelf_register_telegram('eeeeeea2-cccc-4ddd-8eee-0000000000a2',91000000000102,'identity_other','Reader Changed','Reader','Changed');
update public.bookshelf_profiles set telegram_first_name='Подмена',telegram_last_name='Подмена' where user_id='eeeeeea1-cccc-4ddd-8eee-0000000000a1';
do $$ begin
 if not exists(select 1 from public.bookshelf_profiles where user_id='eeeeeea1-cccc-4ddd-8eee-0000000000a1' and display_name='Имя в клубе' and telegram_first_name='Анна' and telegram_last_name='Иванова') then raise exception 'Repeat login changed fixed identity or editable club name';end if;
 if (select telegram_last_name from public.bookshelf_profiles where user_id='eeeeeea2-cccc-4ddd-8eee-0000000000a2') is not null then raise exception 'Original absent Telegram surname was overwritten';end if;
end; $$;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeea2-cccc-4ddd-8eee-0000000000a2","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Other','centro');
do $$ begin
 begin perform public.save_bookshelf_book_for_member('eeeeeea3-cccc-4ddd-8eee-0000000000a3','Forbidden',null,'отдам',null,null,'centro','ru',null,'Forbidden');raise exception 'Other user changed book owner label' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeea1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_update_profile('Новое имя участника','https://t.me/identity_test','centro');
do $$ begin
 if not exists(select 1 from public."книги" where id='eeeeeea3-cccc-4ddd-8eee-0000000000a3' and owner_name='Новое имя участника' and owner_user_id=auth.uid()) then raise exception 'Profile update did not synchronize owned books';end if;
end; $$;
reset role;
rollback;
select 'Fixed Telegram identity, profile-derived book names and ownership checks passed; fixtures rolled back' as result;
