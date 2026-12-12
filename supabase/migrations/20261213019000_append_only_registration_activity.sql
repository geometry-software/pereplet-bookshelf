begin;
alter table public.bookshelf_visitors rename column first_connected_at to first_visit;
alter table public.bookshelf_visitors add column "timestamp" text;
-- Preserve every known legacy date before removing the old activity columns.
update public.bookshelf_visitors v set "timestamp"=(
 select jsonb_agg(jsonb_build_object('status',e.status,'date',e.date) order by e.date,case when e.status='first_visit' then 0 else 1 end)::text
 from(values ('first_visit',v.first_visit),('telegram_requested',v.telegram_requested_at),('telegram_verified',v.telegram_verified_at),('registration_completed',v.registration_completed_at),('last_seen',case when v.last_seen_at>v.first_visit then v.last_seen_at end))e(status,date) where e.date is not null
);
alter table public.bookshelf_visitors alter column "timestamp" set not null,alter column "timestamp" set default '[]';
create function bookshelf_private.valid_activity_log(value text) returns boolean language plpgsql immutable set search_path='' as $$
declare events jsonb; entry jsonb;
begin
 events:=value::jsonb;
 if jsonb_typeof(events)<>'array' or jsonb_array_length(events)<1 then return false;end if;
 for entry in select * from jsonb_array_elements(events) loop
  if jsonb_typeof(entry)<>'object' or (select count(*) from jsonb_object_keys(entry))<>2 or jsonb_typeof(entry->'status')<>'string' or jsonb_typeof(entry->'date')<>'string' or entry->>'status' !~ '^[a-z][a-z0-9_]{0,63}$' or nullif(entry->>'date','') is null then return false;end if;
  perform (entry->>'date')::timestamptz;
 end loop;
 return events->0->>'status'='first_visit';
exception when others then return false;
end; $$;
revoke all on function bookshelf_private.valid_activity_log(text) from public,anon,authenticated;
create function bookshelf_private.protect_activity_log() returns trigger language plpgsql set search_path='' as $$
declare previous jsonb; incoming jsonb; i integer;
begin
 if tg_op='INSERT' then
  if new."timestamp" is null or new."timestamp"='[]' then new."timestamp":=jsonb_build_array(jsonb_build_object('status','first_visit','date',new.first_visit))::text;end if;
 elsif new.first_visit is distinct from old.first_visit then raise exception 'First visit is immutable';
 elsif new."timestamp" is distinct from old."timestamp" then
  previous:=old."timestamp"::jsonb;incoming:=new."timestamp"::jsonb;
  if jsonb_typeof(incoming)<>'array' or jsonb_array_length(incoming)<jsonb_array_length(previous) then raise exception 'Activity history is append-only';end if;
  for i in 0..jsonb_array_length(previous)-1 loop if previous->i is distinct from incoming->i then raise exception 'Activity history is append-only';end if;end loop;
 end if;
 if not bookshelf_private.valid_activity_log(new."timestamp") or ((new."timestamp"::jsonb)->0->>'date')::timestamptz is distinct from new.first_visit then raise exception 'Invalid activity history';end if;
 return new;
end; $$;
revoke all on function bookshelf_private.protect_activity_log() from public,anon,authenticated;
create trigger bookshelf_protect_activity_log before insert or update on public.bookshelf_visitors for each row execute function bookshelf_private.protect_activity_log();
create function bookshelf_private.protect_activity_delete() returns trigger language plpgsql set search_path='' as $$
begin
 if pg_trigger_depth()<=1 then raise exception 'Activity history cannot be deleted';end if;
 return old;
end; $$;
revoke all on function bookshelf_private.protect_activity_delete() from public,anon,authenticated;
create trigger bookshelf_protect_activity_delete before delete on public.bookshelf_visitors for each row execute function bookshelf_private.protect_activity_delete();
create function bookshelf_private.append_registration_event(p_user_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bookshelf_visitors set "timestamp"=(("timestamp"::jsonb)||jsonb_build_array(jsonb_build_object('status',p_status,'date',clock_timestamp())))::text where auth_user_id=p_user_id;
 if not found then raise exception 'Visitor required';end if;
end; $$;
revoke all on function bookshelf_private.append_registration_event(uuid,text) from public,anon,authenticated;
create function public.bookshelf_record_visit_event(p_user_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_status not in ('telegram_code_sent','telegram_delivery_failed','verification_submitted','verification_failed') then raise exception 'Invalid server activity';end if;
 perform bookshelf_private.append_registration_event(p_user_id,p_status);
end; $$;
create function public.bookshelf_record_login_event(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare visitor uuid;
begin
 select visitor_user_id into visitor from bookshelf_private.login_challenges where id=p_id;
 if visitor is not null then perform public.bookshelf_record_visit_event(visitor,p_status);end if;
end; $$;
revoke all on function public.bookshelf_record_visit_event(uuid,text),public.bookshelf_record_login_event(uuid,text) from public,anon,authenticated;
grant execute on function public.bookshelf_record_visit_event(uuid,text),public.bookshelf_record_login_event(uuid,text) to service_role;
create function public.bookshelf_record_activity(p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and verified_at is not null) then raise exception 'Sign in required' using errcode='42501';end if;
 if p_status not in ('registration_opened','registration_cancelled','registration_submitted','signed_in','signed_out') then raise exception 'Invalid client activity';end if;
 perform bookshelf_private.append_registration_event(auth.uid(),p_status);
end; $$;
revoke all on function public.bookshelf_record_activity(text) from public,anon;
grant execute on function public.bookshelf_record_activity(text) to authenticated;
create or replace function bookshelf_private.record_initial_visit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.is_anonymous then insert into public.bookshelf_visitors(auth_user_id,first_visit) values(new.id,coalesce(new.created_at,now())) on conflict do nothing;end if;
 return new;
end; $$;
create or replace function bookshelf_private.record_profile_stage() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id,first_visit) values(new.user_id,new.user_id,new.created_at) on conflict(auth_user_id) do update set profile_user_id=new.user_id;
 if new.registration_completed_at is not null and (tg_op='INSERT' or old.registration_completed_at is null) then perform bookshelf_private.append_registration_event(new.user_id,'registration_completed');end if;
 return new;
end; $$;
create or replace function public.bookshelf_touch_visit() returns public.bookshelf_visitors language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_visitors; profile_id uuid;
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501';end if;
 select user_id into profile_id from public.bookshelf_profiles where user_id=auth.uid();
 if profile_id is null and coalesce((auth.jwt()->>'is_anonymous')::boolean,false) is false then raise exception 'Guest or club profile required' using errcode='42501';end if;
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id) values(auth.uid(),profile_id) on conflict do nothing;
 perform bookshelf_private.append_registration_event(auth.uid(),'page_visit');
 select * into result from public.bookshelf_visitors where auth_user_id=auth.uid();return result;
end; $$;
create or replace function public.bookshelf_attach_login_visitor(p_id uuid,p_user_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) then raise exception 'Visitor required';end if;
 update bookshelf_private.login_challenges set visitor_user_id=p_user_id where id=p_id and consumed_at is null and visitor_user_id is null;
 if not found then raise exception 'Login unavailable';end if;
 perform bookshelf_private.append_registration_event(p_user_id,'telegram_login_started');
end; $$;
create or replace function public.bookshelf_mark_telegram_requested(p_id uuid,p_secret_hash text,p_user_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from bookshelf_private.login_challenges where id=p_id and visitor_user_id=p_user_id and secret_hash=p_secret_hash and consumed_at is null and expires_at>now()) then return false;end if;
 perform bookshelf_private.append_registration_event(p_user_id,'telegram_requested');return true;
end; $$;
create or replace function public.bookshelf_link_visit(p_visitor_id uuid,p_profile_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bookshelf_visitors v set profile_user_id=p.user_id from public.bookshelf_profiles p where v.auth_user_id=p_visitor_id and p.user_id=p_profile_id;
 if not found then raise exception 'Visitor or verified profile required';end if;
 perform bookshelf_private.append_registration_event(p_visitor_id,'telegram_verified');
end; $$;
create function bookshelf_private.registration_history(p_user_id uuid) returns text language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(e.entry order by (e.entry->>'date')::timestamptz,case when e.entry->>'status'='first_visit' then 0 else 1 end,v.first_visit,v.auth_user_id,e.seq),'[]'::jsonb)::text
 from public.bookshelf_visitors v cross join lateral jsonb_array_elements(v."timestamp"::jsonb) with ordinality e(entry,seq) where coalesce(v.profile_user_id,v.auth_user_id)=p_user_id;
$$;
revoke all on function bookshelf_private.registration_history(uuid) from public,anon,authenticated;
create or replace function public.bookshelf_all_members() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_visit) first_visit,(array_agg(first_location order by first_visit,auth_user_id))[1] first_location from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), logs as(select v.*,bookshelf_private.registration_history(v.user_id) "timestamp" from visits v), activity as(
 select l.*,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e where e->>'status'='telegram_requested') telegram_requested_at,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e where e->>'status'='telegram_verified') telegram_verified_at,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e) last_seen_at from logs l
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_visit) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.title district,b.blocked_at,v.first_location,v.first_visit,v."timestamp",
 v.first_visit first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when b.user_id is not null then 'blocked' when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from activity v left join public.bookshelf_blocks b on b.user_id=v.user_id left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u) order by u.first_visit desc,u.user_id) from members u),'[]'::jsonb)) into result;
 return result;
end; $$;
create or replace function public.bookshelf_claim_location(p_user_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare connected timestamptz;
begin
 update public.bookshelf_visitors set location_checked_at=now() where auth_user_id=p_user_id and location_checked_at is null returning first_visit into connected;
 return connected is not null and connected>=now()-interval '5 minutes';
end; $$;
create or replace function public.bookshelf_block_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_blocks;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if p_user_id=auth.uid() or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=p_user_id) then raise exception 'Administrator cannot be blocked' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id) then raise exception 'Participant not found';end if;
 insert into public.bookshelf_blocks(user_id,blocked_by) values(p_user_id,auth.uid()) on conflict(user_id) do nothing;
 perform bookshelf_private.append_registration_event(p_user_id,'blocked');
 select * into result from public.bookshelf_blocks where user_id=p_user_id;
 return jsonb_build_object('user_id',result.user_id,'status','blocked','blocked_at',result.blocked_at,'timestamp',bookshelf_private.registration_history(p_user_id));
end; $$;
create or replace function public.bookshelf_unblock_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare registration timestamptz; verified timestamptz; requested timestamptz;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id) then raise exception 'Participant not found';end if;
 delete from public.bookshelf_blocks where user_id=p_user_id;
 if found then perform bookshelf_private.append_registration_event(p_user_id,'unblocked');end if;
 select registration_completed_at,verified_at into registration,verified from public.bookshelf_profiles where user_id=p_user_id;
 select max((e->>'date')::timestamptz) into requested from jsonb_array_elements(bookshelf_private.registration_history(p_user_id)::jsonb)e where e->>'status'='telegram_requested';
 return jsonb_build_object('user_id',p_user_id,'blocked_at',null,'timestamp',bookshelf_private.registration_history(p_user_id),'status',case when registration is not null then 'registered' when verified is not null or requested is not null then 'telegram_started' else 'visitor' end);
end; $$;
alter table public.bookshelf_visitors drop column last_seen_at,drop column telegram_requested_at,drop column telegram_verified_at,drop column registration_completed_at;
create index bookshelf_visitors_first_visit on public.bookshelf_visitors(first_visit);
notify pgrst,'reload schema';
commit;
