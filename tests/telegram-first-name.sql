begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeee41-cccc-4ddd-8eee-000000000041','authenticated','authenticated','first-name-test@example.invalid',now(),now(),now());
do $$ declare accepted boolean; name text; actual uuid;
begin
 accepted:=public.bookshelf_begin_login('eeeeee42-cccc-4ddd-8eee-000000000042',repeat('a',64),repeat('b',64));
 if not accepted then raise exception 'Login rejected'; end if;
 accepted:=public.bookshelf_bind_login('eeeeee42-cccc-4ddd-8eee-000000000042',91000000000041,'test_first_name','Mary Jane Smith',repeat('c',64),'Mary Jane');
 if not accepted then raise exception 'Binding rejected'; end if;
 perform public.bookshelf_consume_login('eeeeee42-cccc-4ddd-8eee-000000000042',repeat('a',64),repeat('c',64));
 name:=public.bookshelf_login_first_name('eeeeee42-cccc-4ddd-8eee-000000000042');
 if name<>'Mary Jane' then raise exception 'Separate first name lost'; end if;
 actual:=public.bookshelf_register_telegram('eeeeee41-cccc-4ddd-8eee-000000000041',91000000000041,'test_first_name','Mary Jane Smith',name);
 if (select telegram_first_name from public.bookshelf_profiles where user_id=actual)<>'Mary Jane' then raise exception 'First name not saved'; end if;
 if has_column_privilege('authenticated','public."книги"','available','UPDATE') then raise exception 'Legacy book status can still be changed'; end if;
end; $$;
rollback;
