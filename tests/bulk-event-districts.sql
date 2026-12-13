-- Run after 20261213030000. Every fixture and mutation is rolled back.
begin;
select set_config('bookshelf.test_admin',(select p.user_id::text from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id limit 1),true);
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
 ('aaaaaa51-cccc-4ddd-8eee-000000000051','authenticated','authenticated','bulk-one@example.invalid',now(),now(),now()),
 ('aaaaaa52-cccc-4ddd-8eee-000000000052','authenticated','authenticated','bulk-two@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('aaaaaa51-cccc-4ddd-8eee-000000000051',930000000051,'bulk_one','Bulk One','Bulk','One');
select public.bookshelf_register_telegram('aaaaaa52-cccc-4ddd-8eee-000000000052',930000000052,'bulk_two','Bulk Two','Bulk','Two');
select set_config('request.jwt.claims','{"sub":"aaaaaa51-cccc-4ddd-8eee-000000000051","role":"authenticated"}',true);
set local role authenticated;
select public.bookshelf_complete_registration('Bulk One','centro');
select public.bookshelf_save_book('aaaaaa61-cccc-4ddd-8eee-000000000061','Bulk event one',null,'отдам',null,null,'new-year-event','ru',null,null);
select public.bookshelf_save_book('aaaaaa62-cccc-4ddd-8eee-000000000062','Bulk unchanged',null,'отдам',null,null,'ingleses','ru',null,null);
do $$ begin
 begin perform public.bookshelf_reset_event_districts();raise exception 'Non-admin bulk action allowed' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaaa52-cccc-4ddd-8eee-000000000052","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Bulk Two','99','Personal district');
select public.bookshelf_save_book('aaaaaa63-cccc-4ddd-8eee-000000000063','Bulk event two',null,'продам','50',null,'new-year-event','en',null,null);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
do $$ begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator fixture missing';end if;
 perform public.bookshelf_reset_event_districts();
 if not exists(select 1 from public."книги" where id='aaaaaa61-cccc-4ddd-8eee-000000000061' and district_id='centro' and district='Centro' and publication_status='pre_published') then raise exception 'Standard home district or draft state lost';end if;
 if not exists(select 1 from public."книги" where id='aaaaaa63-cccc-4ddd-8eee-000000000063' and district_id='99' and district='Personal district' and custom_district='Personal district' and price='50' and offer_type='продам') then raise exception 'Personal district or book terms lost';end if;
 if not exists(select 1 from public."книги" where id='aaaaaa62-cccc-4ddd-8eee-000000000062' and district_id='ingleses') then raise exception 'Unrelated book changed';end if;
 if (public.bookshelf_reset_event_districts()->>'updated')::integer<>0 then raise exception 'Repeated action is not idempotent';end if;
end; $$;
rollback;
