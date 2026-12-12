begin;
-- Run inside a transaction; all fixtures must be rolled back by the caller.
insert into auth.users(id,aud,role,email,email_confirmed_at,is_anonymous,created_at,updated_at) values
('eeeeee91-cccc-4ddd-8eee-000000000091','authenticated','authenticated','activity-fixture@example.invalid',now(),true,clock_timestamp(),now());
do $$ declare initial jsonb; after_events jsonb; unchanged timestamptz;
begin
 select "timestamp"::jsonb,first_visit into initial,unchanged from public.bookshelf_visitors where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';
 if jsonb_array_length(initial)<>1 or initial->0->>'status'<>'first_visit' then raise exception 'First visit not initialized';end if;
 perform public.bookshelf_begin_login('eeeeee92-cccc-4ddd-8eee-000000000092',repeat('a',64),repeat('b',64));
 perform public.bookshelf_attach_login_visitor('eeeeee92-cccc-4ddd-8eee-000000000092','eeeeee91-cccc-4ddd-8eee-000000000091');
 if not public.bookshelf_mark_telegram_requested('eeeeee92-cccc-4ddd-8eee-000000000092',repeat('a',64),'eeeeee91-cccc-4ddd-8eee-000000000091') then raise exception 'Telegram request was not recorded';end if;
 perform public.bookshelf_mark_telegram_requested('eeeeee92-cccc-4ddd-8eee-000000000092',repeat('a',64),'eeeeee91-cccc-4ddd-8eee-000000000091');
 select "timestamp"::jsonb into after_events from public.bookshelf_visitors where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';
 if jsonb_array_length(after_events)<>4 or after_events->0<>initial->0 or after_events->2->>'status'<>'telegram_requested' or after_events->3->>'status'<>'telegram_requested' then raise exception 'Repeated actions overwritten';end if;
 begin update public.bookshelf_visitors set "timestamp"='[]' where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';raise exception 'History truncation allowed' using errcode='23514';exception when raise_exception then null;end;
 begin update public.bookshelf_visitors set "timestamp"=jsonb_set(after_events,'{1,status}','"signed_out"')::text where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';raise exception 'History rewriting allowed' using errcode='23514';exception when raise_exception then null;end;
 begin update public.bookshelf_visitors set first_visit=now()+interval '1 day' where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';raise exception 'First visit changed' using errcode='23514';exception when raise_exception then null;end;
 begin delete from public.bookshelf_visitors where auth_user_id='eeeeee91-cccc-4ddd-8eee-000000000091';raise exception 'History deletion allowed' using errcode='23514';exception when raise_exception then null;end;
end; $$;
select public.bookshelf_record_login_event('eeeeee92-cccc-4ddd-8eee-000000000092','telegram_code_sent');
select public.bookshelf_record_visit_event('eeeeee91-cccc-4ddd-8eee-000000000091','verification_submitted');
select public.bookshelf_record_visit_event('eeeeee91-cccc-4ddd-8eee-000000000091','verification_failed');
select public.bookshelf_register_telegram('eeeeee91-cccc-4ddd-8eee-000000000091',91000000000091,'activity_reader','Reader','Reader');
select public.bookshelf_link_visit('eeeeee91-cccc-4ddd-8eee-000000000091','eeeeee91-cccc-4ddd-8eee-000000000091');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee91-cccc-4ddd-8eee-000000000091","role":"authenticated"}',true);
select public.bookshelf_touch_visit();
select public.bookshelf_record_activity('signed_in');
select public.bookshelf_record_activity('registration_opened');
select public.bookshelf_record_activity('registration_cancelled');
select public.bookshelf_record_activity('registration_opened');
select public.bookshelf_record_activity('registration_submitted');
select public.bookshelf_complete_registration('Reader','centro');
select public.bookshelf_record_activity('signed_out');
do $$ begin
 begin perform public.bookshelf_record_activity('registration_completed');raise exception 'Client forged completion event' using errcode='23514';exception when raise_exception then null;end;
 begin update public.bookshelf_visitors set "timestamp"='[]' where auth_user_id=auth.uid();raise exception 'Client wrote activity directly' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from public.bookshelf_admins limit 1),'role','authenticated')::text,true);
set local role authenticated;
select public.bookshelf_block_member('eeeeee91-cccc-4ddd-8eee-000000000091');
select public.bookshelf_unblock_member('eeeeee91-cccc-4ddd-8eee-000000000091');
do $$ declare all_members jsonb; entry jsonb;
begin
 all_members:=public.bookshelf_all_members();
 select u into entry from jsonb_array_elements(all_members->'users')u where u->>'user_id'='eeeeee91-cccc-4ddd-8eee-000000000091';
 if entry->>'first_visit' is null or jsonb_typeof(entry->'timestamp')<>'string' then raise exception 'Activity contract missing';end if;
 if (select count(*) from jsonb_array_elements((entry->>'timestamp')::jsonb)e where e->>'status'='telegram_requested')<>2 then raise exception 'Repeated requests missing';end if;
 if not exists(select 1 from jsonb_array_elements((entry->>'timestamp')::jsonb)e where e->>'status'='registration_cancelled') then raise exception 'Cancellation missing';end if;
 if not exists(select 1 from jsonb_array_elements((entry->>'timestamp')::jsonb)e where e->>'status'='registration_completed') then raise exception 'Completion missing';end if;
 if not exists(select 1 from jsonb_array_elements((entry->>'timestamp')::jsonb)e where e->>'status'='blocked') or not exists(select 1 from jsonb_array_elements((entry->>'timestamp')::jsonb)e where e->>'status'='unblocked') then raise exception 'Administrative activity missing';end if;
end; $$;
reset role;

rollback;
select 'Append-only activity, repeated Telegram requests, confirmation, registration and block actions verified; fixtures rolled back' as result;
