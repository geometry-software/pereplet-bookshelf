begin;
create table public.bookshelf_visitors (
 auth_user_id uuid primary key references auth.users(id) on delete cascade,
 profile_user_id uuid references public.bookshelf_profiles(user_id) on delete set null,
 first_connected_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 telegram_requested_at timestamptz,
 telegram_verified_at timestamptz,
 registration_completed_at timestamptz
);
create index bookshelf_visitors_profile on public.bookshelf_visitors(profile_user_id);
alter table public.bookshelf_visitors enable row level security;
revoke all on public.bookshelf_visitors from public,anon,authenticated;
grant select on public.bookshelf_visitors to authenticated;
create policy "Visitors read their own state" on public.bookshelf_visitors for select to authenticated using(auth_user_id=(select auth.uid()));
alter table bookshelf_private.login_challenges add column visitor_user_id uuid references auth.users(id) on delete cascade;
create function bookshelf_private.record_initial_visit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.is_anonymous then insert into public.bookshelf_visitors(auth_user_id,first_connected_at) values(new.id,coalesce(new.created_at,now())) on conflict do nothing; end if;
 return new;
end; $$;
revoke all on function bookshelf_private.record_initial_visit() from public,anon,authenticated;
create trigger bookshelf_record_initial_visit after insert on auth.users for each row execute function bookshelf_private.record_initial_visit();
create function bookshelf_private.record_profile_stage() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id,first_connected_at,telegram_verified_at,registration_completed_at)
 values(new.user_id,new.user_id,new.created_at,new.verified_at,new.registration_completed_at)
 on conflict(auth_user_id) do update set profile_user_id=new.user_id,telegram_verified_at=coalesce(public.bookshelf_visitors.telegram_verified_at,new.verified_at),registration_completed_at=new.registration_completed_at;
 update public.bookshelf_visitors set telegram_verified_at=coalesce(telegram_verified_at,new.verified_at),registration_completed_at=new.registration_completed_at where profile_user_id=new.user_id;
 return new;
end; $$;
revoke all on function bookshelf_private.record_profile_stage() from public,anon,authenticated;
create trigger bookshelf_record_profile_stage after insert or update of registration_completed_at on public.bookshelf_profiles for each row execute function bookshelf_private.record_profile_stage();
insert into public.bookshelf_visitors(auth_user_id,profile_user_id,first_connected_at,telegram_verified_at,registration_completed_at)
select user_id,user_id,created_at,verified_at,registration_completed_at from public.bookshelf_profiles;
create function public.bookshelf_touch_visit() returns public.bookshelf_visitors language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_visitors; profile_id uuid;
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501';end if;
 select user_id into profile_id from public.bookshelf_profiles where user_id=auth.uid();
 if profile_id is null and coalesce((auth.jwt()->>'is_anonymous')::boolean,false) is false then raise exception 'Guest or club profile required' using errcode='42501';end if;
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id) values(auth.uid(),profile_id)
 on conflict(auth_user_id) do update set last_seen_at=now() returning * into result;
 return result;
end; $$;
revoke all on function public.bookshelf_touch_visit() from public,anon;
grant execute on function public.bookshelf_touch_visit() to authenticated;
create function public.bookshelf_attach_login_visitor(p_id uuid,p_user_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) then raise exception 'Visitor required';end if;
 update bookshelf_private.login_challenges set visitor_user_id=p_user_id where id=p_id and consumed_at is null and visitor_user_id is null;
 if not found then raise exception 'Login unavailable';end if;
end; $$;
create function public.bookshelf_mark_telegram_requested(p_id uuid,p_secret_hash text,p_user_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from bookshelf_private.login_challenges where id=p_id and visitor_user_id=p_user_id and secret_hash=p_secret_hash and consumed_at is null and expires_at>now()) then return false;end if;
 update public.bookshelf_visitors set telegram_requested_at=now(),last_seen_at=now() where auth_user_id=p_user_id;
 return found;
end; $$;
create function public.bookshelf_visitor_owns_login(p_id uuid,p_user_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from bookshelf_private.login_challenges where id=p_id and visitor_user_id=p_user_id);
$$;
create function public.bookshelf_link_visit(p_visitor_id uuid,p_profile_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bookshelf_visitors v set profile_user_id=p.user_id,telegram_verified_at=coalesce(v.telegram_verified_at,now()),registration_completed_at=p.registration_completed_at,last_seen_at=now() from public.bookshelf_profiles p where v.auth_user_id=p_visitor_id and p.user_id=p_profile_id;
 if not found then raise exception 'Visitor or verified profile required';end if;
end; $$;
revoke all on function public.bookshelf_attach_login_visitor(uuid,uuid),public.bookshelf_mark_telegram_requested(uuid,text,uuid),public.bookshelf_visitor_owns_login(uuid,uuid),public.bookshelf_link_visit(uuid,uuid) from public,anon,authenticated;
grant execute on function public.bookshelf_attach_login_visitor(uuid,uuid),public.bookshelf_mark_telegram_requested(uuid,text,uuid),public.bookshelf_visitor_owns_login(uuid,uuid),public.bookshelf_link_visit(uuid,uuid) to service_role;
create or replace function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_connected_at) first_connected_at,max(last_seen_at) last_seen_at,max(telegram_requested_at) telegram_requested_at,max(telegram_verified_at) telegram_verified_at from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_connected_at) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.legacy_name district,v.first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from visits v left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u)) from(select * from members order by first_connected_at desc,user_id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))u),'[]'::jsonb)) into result;
 return result;
end; $$;
notify pgrst,'reload schema';
commit;
