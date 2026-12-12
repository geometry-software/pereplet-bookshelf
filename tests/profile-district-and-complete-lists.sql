-- Isolated fixtures: no changes survive this transaction.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('eeeeee61-cccc-4ddd-8eee-000000000061','authenticated','authenticated','district-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('eeeeee61-cccc-4ddd-8eee-000000000061',91000000000061,'district_reader','Reader','Reader');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee61-cccc-4ddd-8eee-000000000061","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Reader','centro');
select public.save_bookshelf_book_for_member('eeeeee62-cccc-4ddd-8eee-000000000062','Active test',null,'отдам',null,null,'new-year-event','ru');
select public.save_bookshelf_book_for_member('eeeeee63-cccc-4ddd-8eee-000000000063','Removed test',null,'отдам',null,null,'centro','ru');
update public."книги" set deleted_at=now() where id='eeeeee63-cccc-4ddd-8eee-000000000063';
do $$ declare district_id text; updated public.bookshelf_profiles; books jsonb;
begin
 select id into district_id from public.bookshelf_districts where id<>'centro' and kind<>'event' order by id limit 1;
 updated:=public.bookshelf_update_profile('New Name','https://t.me/new_contact',district_id);
 if updated.district_id<>district_id then raise exception 'Profile district not saved';end if;
 if (select count(*) from public."книги" where owner_user_id=auth.uid() and owner_name='New Name' and telegram_url='https://t.me/new_contact' and "книги".district_id=updated.district_id)<>2 then raise exception 'All owned books must be synchronized, including removed';end if;
 begin perform public.bookshelf_update_profile('Other','https://t.me/other','new-year-event');raise exception 'Event accepted as home';exception when raise_exception then if sqlerrm='Event accepted as home' then raise;end if;end;
 books:=public.bookshelf_all_books();
 if exists(select 1 from jsonb_array_elements(books) b where b->>'id'='eeeeee63-cccc-4ddd-8eee-000000000063') then raise exception 'Removed book leaked into catalog';end if;
 begin perform public.bookshelf_all_members();raise exception 'Non-admin read members' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_claim_location(auth.uid());raise exception 'Client claimed location' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
do $$ declare first_claim boolean; second_claim boolean; location jsonb;
begin
 first_claim:=public.bookshelf_claim_location('eeeeee61-cccc-4ddd-8eee-000000000061');
 second_claim:=public.bookshelf_claim_location('eeeeee61-cccc-4ddd-8eee-000000000061');
 if not first_claim or second_claim then raise exception 'Location must be requested only once';end if;
 perform public.bookshelf_save_location('eeeeee61-cccc-4ddd-8eee-000000000061','{"city":"First city","country":"Brazil","ip":"discard"}');
 perform public.bookshelf_save_location('eeeeee61-cccc-4ddd-8eee-000000000061','{"city":"Changed city"}');
 select first_location into location from public.bookshelf_visitors where auth_user_id='eeeeee61-cccc-4ddd-8eee-000000000061';
 if location->>'city'<>'First city' or location ? 'ip' then raise exception 'First location overwritten or raw IP retained';end if;
end; $$;
-- Exercise a list larger than the PostgREST row cap.
insert into public."книги"(id,title,owner_name,owner_user_id,telegram_url,offer_type,district_id,district,language)
select gen_random_uuid(),'List fixture '||i,'New Name','eeeeee61-cccc-4ddd-8eee-000000000061','https://t.me/new_contact','отдам','centro','Centro','ru' from generate_series(1,1005)i;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee61-cccc-4ddd-8eee-000000000061","role":"authenticated"}',true);
do $$ begin
 if (select count(*) from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'owner_user_id'=auth.uid()::text)<>1006 then raise exception 'Books truncated';end if;
end; $$;
reset role;
-- Use the configured owner without changing their live data.
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from public.bookshelf_admins limit 1),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare result jsonb;
begin
 if public.bookshelf_is_admin() then
 result:=public.bookshelf_all_members();
 if jsonb_array_length(result->'users')<>(result->>'total')::integer then raise exception 'Members truncated';end if;
 if not exists(select 1 from jsonb_array_elements(result->'users') u where u->>'user_id'='eeeeee61-cccc-4ddd-8eee-000000000061' and u->'first_location'->>'city'='First city') then raise exception 'Member location missing';end if;
 end if;
end; $$;
reset role;
rollback;
