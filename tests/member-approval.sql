begin;
select set_config('bookshelf.test_admin',(select p.user_id::text from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id limit 1),true);
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
 ('aaaaaa31-cccc-4ddd-8eee-000000000031','authenticated','authenticated','approval-one@example.invalid',now(),now(),now()),
 ('aaaaaa32-cccc-4ddd-8eee-000000000032','authenticated','authenticated','approval-two@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('aaaaaa31-cccc-4ddd-8eee-000000000031',930000000031,'approval_one','First Reader','First','Reader');
select public.bookshelf_register_telegram('aaaaaa32-cccc-4ddd-8eee-000000000032',930000000032,'approval_two','Second Reader','Second','Reader');
select set_config('request.jwt.claims','{"sub":"aaaaaa31-cccc-4ddd-8eee-000000000031","role":"authenticated"}',true);
set local role authenticated;
select public.bookshelf_complete_registration('First Reader','centro');
select public.bookshelf_save_book('aaaaaa41-cccc-4ddd-8eee-000000000041','Private draft',null,'отдам',null,null,'centro','ru',null,null);
select public.bookshelf_save_book('aaaaaa42-cccc-4ddd-8eee-000000000042','Another draft',null,'отдам',null,null,'centro','ru',null,null);
do $$ begin
 if public.bookshelf_is_approved() then raise exception 'Registration approved itself';end if;
 if not exists(select 1 from public."книги" where id='aaaaaa41-cccc-4ddd-8eee-000000000041' and publication_status='pre_published') then raise exception 'Draft missing';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_catalog()) b where b->>'title'='Private draft') then raise exception 'Owner cannot see draft';end if;
 begin update public."книги" set publication_status='published' where id='aaaaaa41-cccc-4ddd-8eee-000000000041';exception when insufficient_privilege then null;end;
 if exists(select 1 from public."книги" where id='aaaaaa41-cccc-4ddd-8eee-000000000041' and publication_status='published') then raise exception 'Owner forged publication';end if;
 begin perform public.bookshelf_approve_member(auth.uid());raise exception 'Self approval allowed' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_set_book_like('aaaaaa41-cccc-4ddd-8eee-000000000041',true);raise exception 'Pending member liked' using errcode='23514';exception when insufficient_privilege then null;end;
 begin update public.bookshelf_profiles set approved_at=now() where user_id=auth.uid();raise exception 'Approval write allowed' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-cccc-4ddd-8eee-000000000032","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Second Reader','centro');
do $$ begin
 if exists(select 1 from public."книги" where id='aaaaaa41-cccc-4ddd-8eee-000000000041') then raise exception 'RLS leaks draft';end if;
 if exists(select 1 from jsonb_array_elements(public.bookshelf_application_activity(null)->'events') e where e->>'subject_title'='Private draft') then raise exception 'Activity leaks draft title';end if;
 if public.bookshelf_can_view_book('aaaaaa41-cccc-4ddd-8eee-000000000041') then raise exception 'Helper leaks draft';end if;
 if exists(select 1 from jsonb_array_elements(public.bookshelf_catalog()) b where b->>'title'='Private draft') then raise exception 'Catalog leaks draft';end if;
 if exists(select 1 from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'title'='Private draft') then raise exception 'Legacy catalog leaks draft';end if;
end; $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('bookshelf.test_admin'),'role','authenticated')::text,true);
do $$ begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator unavailable';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_all_members()->'users') u where u->>'user_id'='aaaaaa31-cccc-4ddd-8eee-000000000031' and u->>'status'='telegram_verified') then raise exception 'Pending status missing';end if;
end; $$;
select public.bookshelf_approve_member('aaaaaa31-cccc-4ddd-8eee-000000000031');
select public.bookshelf_approve_member('aaaaaa31-cccc-4ddd-8eee-000000000031');
do $$ begin
 if (select count(*) from public.bookshelf_application_events where event_type='book_added' and subject_id='aaaaaa41-cccc-4ddd-8eee-000000000041')<>1 then raise exception 'Publish activity missing or duplicated';end if;
 if (select count(*) from public."книги" where owner_user_id='aaaaaa31-cccc-4ddd-8eee-000000000031' and publication_status='published')<>2 then raise exception 'Approval did not publish all drafts';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_all_members()->'users') u where u->>'user_id'='aaaaaa31-cccc-4ddd-8eee-000000000031' and u->>'status'='active') then raise exception 'Active status missing';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaaa32-cccc-4ddd-8eee-000000000032","role":"authenticated"}',true);
do $$ begin
 if not exists(select 1 from public."книги" where id='aaaaaa41-cccc-4ddd-8eee-000000000041') then raise exception 'Published draft not visible';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"aaaaaa31-cccc-4ddd-8eee-000000000031","role":"authenticated"}',true);
select public.bookshelf_save_book('aaaaaa43-cccc-4ddd-8eee-000000000043','Published immediately',null,'отдам',null,null,'centro','ru',null,null);
select public.bookshelf_set_book_like('aaaaaa41-cccc-4ddd-8eee-000000000041',true);
do $$ begin
 if not exists(select 1 from public."книги" where id='aaaaaa43-cccc-4ddd-8eee-000000000043' and publication_status='published') then raise exception 'Approved book not published';end if;
end; $$;
reset role;
do $$ begin
 if (select count(*) from jsonb_array_elements(bookshelf_private.registration_history('aaaaaa31-cccc-4ddd-8eee-000000000031')::jsonb) e where e->>'status'='admin_verified')<>1 then raise exception 'Approval history duplicated';end if;
end; $$;
rollback;
select 'Approval, idempotency, publication and access restrictions passed; fixtures rolled back' result;
