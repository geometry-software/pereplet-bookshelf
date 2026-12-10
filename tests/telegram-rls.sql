-- Run only against a database where 20261210030000_telegram_accounts.sql is applied.
-- All accounts and records seeded here are rolled back.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('11111111-1111-4111-8111-111111111111','authenticated','authenticated','bookshelf-test-owner@example.invalid',now(),now(),now()),
('22222222-2222-4222-8222-222222222222','authenticated','authenticated','bookshelf-test-reader@example.invalid',now(),now(),now()),
('33333333-3333-4333-8333-333333333333','authenticated','authenticated','bookshelf-test-admin@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,display_name) values
('11111111-1111-4111-8111-111111111111',90000000000001,'test owner'),
('22222222-2222-4222-8222-222222222222',90000000000002,'test reader'),
('33333333-3333-4333-8333-333333333333',90000000000003,'test admin');
insert into public.bookshelf_admins(user_id) values('33333333-3333-4333-8333-333333333333');

do $$ declare f record;
begin
  if has_table_privilege('anon','public."книги"','SELECT') or has_column_privilege('anon','public."книги"','title','INSERT') or has_column_privilege('anon','public."книги"','available','UPDATE') then raise exception 'Anonymous legacy grants remain'; end if;
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='save_bookshelf_book' loop
    if has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') then raise exception 'Legacy save RPC is still callable'; end if;
  end loop;
  if has_function_privilege('authenticated','public.bookshelf_register_telegram(uuid,bigint,text,text)','EXECUTE') then raise exception 'Profile registration is exposed'; end if;
end; $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
select * from public.save_bookshelf_book_for_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','RLS test','owner','https://t.me/test_owner','отдам',null,null,'Campeche','ru');
do $$ declare changed integer;
begin
  if public.bookshelf_is_admin() then raise exception 'Owner became admin'; end if;
  update public."книги" set title='Owner edited', available=false where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Owner update rejected'; end if;
  begin
    insert into public.bookshelf_admins(user_id) values(auth.uid());
    raise exception 'User could promote themselves';
  exception when insufficient_privilege then null; end;
  begin
    update public.bookshelf_profiles set telegram_id=1 where user_id=auth.uid();
    raise exception 'User could spoof Telegram identity';
  exception when insufficient_privilege then null; end;
end; $$;

select set_config('request.jwt.claims','{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',true);
do $$ declare changed integer;
begin
  if not exists(select 1 from public."книги" where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') then raise exception 'Reader cannot see card'; end if;
  update public."книги" set available=true, deleted_at=now() where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Reader modified another owner card'; end if;
  begin
    perform public.save_bookshelf_book_for_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Hijacked','reader','https://t.me/test_reader','отдам',null,null,'Campeche','ru');
    raise exception 'Reader bypassed ownership through RPC';
  exception when insufficient_privilege then null; end;
end; $$;

select set_config('request.jwt.claims','{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}',true);
do $$ declare changed integer;
begin
  if not public.bookshelf_is_admin() then raise exception 'Admin not recognized'; end if;
  update public."книги" set title='Admin edited',available=true,deleted_at=now() where id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Admin update rejected'; end if;
end; $$;
reset role;

do $$ declare n integer; accepted boolean;
begin
  accepted := public.bookshelf_begin_login('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repeat('a',64),repeat('b',64));
  if not accepted then raise exception 'Challenge not created'; end if;
  accepted := public.bookshelf_bind_login('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',90000000000001,'test_owner','test owner',repeat('c',64));
  if not accepted then raise exception 'Private challenge not bound'; end if;
  select count(*) into n from public.bookshelf_consume_login('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repeat('d',64),repeat('c',64));
  if n <> 0 then raise exception 'Wrong browser secret accepted'; end if;
  select count(*) into n from public.bookshelf_consume_login('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repeat('a',64),repeat('c',64));
  if n <> 1 then raise exception 'Valid code rejected'; end if;
  select count(*) into n from public.bookshelf_consume_login('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repeat('a',64),repeat('c',64));
  if n <> 0 then raise exception 'Code replay accepted'; end if;
  accepted := public.bookshelf_begin_login('cccccccc-cccc-4ccc-8ccc-cccccccccccc',repeat('a',64),repeat('b',64));
  accepted := public.bookshelf_bind_login('cccccccc-cccc-4ccc-8ccc-cccccccccccc',90000000000001,'test_owner','test owner',repeat('c',64));
  for i in 1..5 loop perform public.bookshelf_consume_login('cccccccc-cccc-4ccc-8ccc-cccccccccccc',repeat('a',64),repeat('d',64)); end loop;
  select count(*) into n from public.bookshelf_consume_login('cccccccc-cccc-4ccc-8ccc-cccccccccccc',repeat('a',64),repeat('c',64));
  if n <> 0 then raise exception 'Attempt cap bypassed'; end if;
end; $$;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('44444444-4444-4444-8444-444444444444','authenticated','authenticated','bookshelf-test-bootstrap@example.invalid',now(),now(),now()),
('55555555-5555-4555-8555-555555555555','authenticated','authenticated','bookshelf-test-newusername@example.invalid',now(),now(),now());
do $$ declare pinned bigint;
begin
  perform public.bookshelf_register_telegram('44444444-4444-4444-8444-444444444444',90000000000004,'vera_slastenova','admin');
  select admin_telegram_id into pinned from bookshelf_private.auth_settings where singleton;
  if pinned <> 90000000000004 or not exists(select 1 from public.bookshelf_admins where user_id='44444444-4444-4444-8444-444444444444') then raise exception 'Verified admin was not pinned'; end if;
  perform public.bookshelf_register_telegram('44444444-4444-4444-8444-444444444444',90000000000004,'changed_username','admin');
  perform public.bookshelf_register_telegram('55555555-5555-4555-8555-555555555555',90000000000005,'vera_slastenova','another user');
  if exists(select 1 from public.bookshelf_admins where user_id='55555555-5555-4555-8555-555555555555') then raise exception 'Username reassignment transferred admin'; end if;
end; $$;
rollback;
