begin;
alter table public.bookshelf_profiles add column telegram_last_name text check(char_length(telegram_last_name)<=120);
alter table bookshelf_private.login_challenges add column telegram_last_name text;
create function public.bookshelf_bind_login(p_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_code_hash text,p_first_name text,p_last_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare accepted boolean;
begin
 accepted:=public.bookshelf_bind_login(p_id,p_telegram_id,p_username,p_display_name,p_code_hash,p_first_name);
 if accepted then update bookshelf_private.login_challenges set telegram_last_name=left(p_last_name,120) where id=p_id;end if;
 return accepted;
end; $$;
create function public.bookshelf_login_identity(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('first_name',telegram_first_name,'last_name',telegram_last_name) from bookshelf_private.login_challenges where id=p_id and consumed_at is not null;
$$;
create function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_first_name text,p_last_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_id uuid;
begin
 actual_id:=public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name,p_first_name);
 update public.bookshelf_profiles set telegram_last_name=left(p_last_name,120) where user_id=actual_id;
 return actual_id;
end; $$;
revoke all on function public.bookshelf_bind_login(uuid,bigint,text,text,text,text,text),public.bookshelf_login_identity(uuid),public.bookshelf_register_telegram(uuid,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.bookshelf_bind_login(uuid,bigint,text,text,text,text,text),public.bookshelf_login_identity(uuid),public.bookshelf_register_telegram(uuid,bigint,text,text,text,text) to service_role;
create or replace function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_connected_at) first_connected_at,max(last_seen_at) last_seen_at,max(telegram_requested_at) telegram_requested_at,max(telegram_verified_at) telegram_verified_at from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_connected_at) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.legacy_name district,v.first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from visits v left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u)) from(select * from members order by first_connected_at desc,user_id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))u),'[]'::jsonb)) into result;
 return result;
end; $$;
notify pgrst,'reload schema';
commit;
