begin;
create table public.bookshelf_blocks(
 user_id uuid primary key references auth.users(id) on delete cascade,
 blocked_at timestamptz not null default now(),
 blocked_by uuid references auth.users(id) on delete set null
);
alter table public.bookshelf_blocks enable row level security;
revoke all on public.bookshelf_blocks from public,anon,authenticated;
grant select on public.bookshelf_blocks to authenticated;
grant all on public.bookshelf_blocks to service_role;
create policy "Read own block state" on public.bookshelf_blocks for select to authenticated using(user_id=(select auth.uid()));
create function public.bookshelf_is_user_blocked(p_user_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.bookshelf_blocks b where b.user_id=p_user_id or b.user_id in(select profile_user_id from public.bookshelf_visitors where auth_user_id=p_user_id));
$$;
revoke all on function public.bookshelf_is_user_blocked(uuid) from public,anon,authenticated;
grant execute on function public.bookshelf_is_user_blocked(uuid) to service_role;
create function public.bookshelf_is_blocked() returns boolean language sql stable security definer set search_path='' as $$
 select public.bookshelf_is_user_blocked((select auth.uid()));
$$;
revoke all on function public.bookshelf_is_blocked() from public,anon;
grant execute on function public.bookshelf_is_blocked() to authenticated;
create or replace function public.bookshelf_is_member() returns boolean language sql stable security definer set search_path='' as $$
 select not public.bookshelf_is_blocked() and exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid()) and registration_completed_at is not null and district_id is not null);
$$;
create or replace function public.bookshelf_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select not public.bookshelf_is_blocked() and exists(select 1 from public.bookshelf_admins a join public.bookshelf_profiles p on p.user_id=a.user_id join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=(select auth.uid()));
$$;
-- Cover older security-definer mutation endpoints as well as the current ones.
create function bookshelf_private.deny_blocked_writes() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.role()='authenticated' and public.bookshelf_is_blocked() then raise exception 'Club access is blocked' using errcode='42501';end if;
 return new;
end; $$;
revoke all on function bookshelf_private.deny_blocked_writes() from public,anon,authenticated;
create trigger bookshelf_deny_blocked_profile before insert or update on public.bookshelf_profiles for each row execute function bookshelf_private.deny_blocked_writes();
create trigger bookshelf_deny_blocked_book before insert or update on public."книги" for each row execute function bookshelf_private.deny_blocked_writes();
create trigger bookshelf_deny_blocked_district before insert or update on public.bookshelf_districts for each row execute function bookshelf_private.deny_blocked_writes();
create function public.bookshelf_block_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_blocks;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if p_user_id=auth.uid() or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=p_user_id) then raise exception 'Administrator cannot be blocked' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id) then raise exception 'Participant not found';end if;
 insert into public.bookshelf_blocks(user_id,blocked_by) values(p_user_id,auth.uid()) on conflict(user_id) do nothing;
 select * into result from public.bookshelf_blocks where user_id=p_user_id;
 return jsonb_build_object('user_id',result.user_id,'status','blocked','blocked_at',result.blocked_at);
end; $$;
revoke all on function public.bookshelf_block_member(uuid) from public,anon;
grant execute on function public.bookshelf_block_member(uuid) to authenticated;
create or replace function public.bookshelf_all_members() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_connected_at) first_connected_at,max(last_seen_at) last_seen_at,max(telegram_requested_at) telegram_requested_at,max(telegram_verified_at) telegram_verified_at,(array_agg(first_location order by first_connected_at,auth_user_id))[1] first_location from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_connected_at) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.legacy_name district,b.blocked_at,v.first_location,v.first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when b.user_id is not null then 'blocked' when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from visits v left join public.bookshelf_blocks b on b.user_id=v.user_id left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u)) from(select * from members order by first_connected_at desc,user_id)u),'[]'::jsonb)) into result;
 return result;
end; $$;
create or replace function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare all_members jsonb;
begin
 all_members:=public.bookshelf_all_members();
 return jsonb_build_object('total',all_members->'total','users',coalesce((select jsonb_agg(u.value order by u.ordinality) from(select * from jsonb_array_elements(all_members->'users') with ordinality limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))u),'[]'::jsonb));
end; $$;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_blocks') then alter publication supabase_realtime add table public.bookshelf_blocks;end if;
end; $$;
notify pgrst,'reload schema';
commit;
