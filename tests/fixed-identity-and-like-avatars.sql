begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('aaaaa101-cccc-4ddd-8eee-000000000101','authenticated','authenticated','fixed-account-a@example.invalid',now(),now(),now()),
('aaaaa202-cccc-4ddd-8eee-000000000202','authenticated','authenticated','fixed-account-b@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('aaaaa101-cccc-4ddd-8eee-000000000101',96000000000101,'fixed_account_a','Original Name A','Original','Name A');
select public.bookshelf_register_telegram('aaaaa202-cccc-4ddd-8eee-000000000202',96000000000202,'fixed_account_b','Original Name B','Original','Name B');
-- These fixtures represent existing approved members.
update public.bookshelf_profiles set approved_at=now() where user_id in ('aaaaa101-cccc-4ddd-8eee-000000000101','aaaaa202-cccc-4ddd-8eee-000000000202');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaa101-cccc-4ddd-8eee-000000000101","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Editable Club A','centro');
select public.bookshelf_save_book('aaaaa303-cccc-4ddd-8eee-000000000303','Avatar permission test',null,'отдам',null,null,'centro','ru',null,null);
select public.bookshelf_update_member_profile('Changed Club A','campeche',null);
select public.bookshelf_update_contact('https://t.me/not_the_original_account');
do $$ begin
 if not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and display_name='Changed Club A' and telegram_username='fixed_account_a' and telegram_url='https://t.me/fixed_account_a' and telegram_first_name='Original') then raise exception 'Fixed identity or mutable alias failed';end if;
 if not exists(select 1 from public."книги" where id='aaaaa303-cccc-4ddd-8eee-000000000303' and owner_name='Changed Club A' and district_id='campeche' and telegram_url='https://t.me/fixed_account_a') then raise exception 'Book profile sync or contact guard failed';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaa202-cccc-4ddd-8eee-000000000202","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Editable Club B','centro');
select public.bookshelf_set_book_like('aaaaa303-cccc-4ddd-8eee-000000000303',true);
reset role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
update public.bookshelf_profiles set avatar_path=user_id::text||'/avatar.jpg',avatar_captured_at=now() where user_id in ('aaaaa101-cccc-4ddd-8eee-000000000101','aaaaa202-cccc-4ddd-8eee-000000000202');
insert into storage.objects(bucket_id,name) values('bookshelf-avatars','aaaaa101-cccc-4ddd-8eee-000000000101/avatar.jpg'),('bookshelf-avatars','aaaaa202-cccc-4ddd-8eee-000000000202/avatar.jpg');
select public.bookshelf_register_telegram('aaaaa101-cccc-4ddd-8eee-000000000101',96000000000101,'renamed_telegram_a','Different Name','Different','Name');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaa101-cccc-4ddd-8eee-000000000101","role":"authenticated"}',true);
do $$ declare people jsonb;
begin
 if not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and telegram_username='fixed_account_a' and username='fixed_account_a' and telegram_first_name='Original') then raise exception 'Repeat login overwrote fixed account';end if;
 people:=public.bookshelf_book_likers('aaaaa303-cccc-4ddd-8eee-000000000303');
 if people->0->>'avatar_path'<>'aaaaa202-cccc-4ddd-8eee-000000000202/avatar.jpg' then raise exception 'Liker avatar metadata missing';end if;
 if not public.bookshelf_can_view_avatar('aaaaa202-cccc-4ddd-8eee-000000000202/avatar.jpg') then raise exception 'Visible book liker avatar denied';end if;
 if not exists(select 1 from storage.objects where bucket_id='bookshelf-avatars' and name='aaaaa202-cccc-4ddd-8eee-000000000202/avatar.jpg') then raise exception 'Storage RLS denied visible liker avatar';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaa202-cccc-4ddd-8eee-000000000202","role":"authenticated"}',true);
do $$ begin
 if public.bookshelf_can_view_avatar('aaaaa101-cccc-4ddd-8eee-000000000101/avatar.jpg') then raise exception 'Unrelated nonliker avatar leaked';end if;
 if exists(select 1 from storage.objects where bucket_id='bookshelf-avatars' and name='aaaaa101-cccc-4ddd-8eee-000000000101/avatar.jpg') then raise exception 'Storage RLS leaked unrelated avatar';end if;
 begin insert into storage.objects(bucket_id,name) values('bookshelf-avatars','aaaaa202-cccc-4ddd-8eee-000000000202/replacement.jpg');raise exception 'Client can upload replacement avatar' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
rollback;
select 'Fixed Telegram identity, editable profile, book sync and private liker avatar permissions passed; fixtures rolled back' as result;
