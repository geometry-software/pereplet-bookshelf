begin;
-- Keep legacy books with removed profiles intact; enforce profile links for new ownership.
alter table public."книги" add constraint books_owner_profile_fk foreign key(owner_user_id) references public.bookshelf_profiles(user_id) on delete set null not valid;
create function public.bookshelf_update_profile(p_name text,p_telegram_url text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'Name required'; end if;
 if p_telegram_url is null or p_telegram_url !~ '^https://t\.me/[A-Za-z0-9_]{1,64}/?$' then raise exception 'Telegram link required'; end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),telegram_url=p_telegram_url where user_id=auth.uid() returning * into result;
 if not found then raise exception 'Profile required' using errcode='42501'; end if;
 update public."книги" set owner_name=result.display_name,telegram_url=result.telegram_url where owner_user_id=auth.uid() and (owner_name is distinct from result.display_name or telegram_url is distinct from result.telegram_url);
 return result;
end; $$;
revoke all on function public.bookshelf_update_profile(text,text) from public,anon;
grant execute on function public.bookshelf_update_profile(text,text) to authenticated;
create or replace function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return jsonb_build_object('total',(select count(*) from public.bookshelf_profiles),'users',coalesce((select jsonb_agg(to_jsonb(u)) from (
 select p.user_id,p.telegram_id,p.display_name,p.username,p.telegram_url,p.district_id,p.created_at,p.verified_at,p.registration_completed_at,p.last_login_at,coalesce(d.legacy_name,d.title) as district,
 case when p.registration_completed_at is null then 'pending' else 'registered' end as status,exists(select 1 from public.bookshelf_admins a where a.user_id=p.user_id) as is_admin
 from public.bookshelf_profiles p left join public.bookshelf_districts d on d.id=p.district_id order by p.created_at desc,p.user_id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)) u),'[]'::jsonb));
end; $$;
create function public.bookshelf_update_member(p_user_id uuid,p_is_admin boolean,p_is_member boolean) returns void language plpgsql security definer set search_path='' as $$
declare member public.bookshelf_profiles;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('bookshelf_admin_roles',0));
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 if p_is_admin is null or p_is_member is null then raise exception 'Role and membership required'; end if;
 select * into member from public.bookshelf_profiles where user_id=p_user_id for update;
 if not found then raise exception 'User not found'; end if;
 if p_is_member and member.district_id is null then raise exception 'District required'; end if;
 if not p_is_admin and exists(select 1 from public.bookshelf_admins where user_id=p_user_id) and (select count(*) from public.bookshelf_admins)<=1 then raise exception 'Last administrator must remain'; end if;
 if p_is_admin then insert into public.bookshelf_admins(user_id) values(p_user_id) on conflict do nothing;
 else delete from public.bookshelf_admins where user_id=p_user_id; end if;
 update public.bookshelf_profiles set registration_completed_at=case when p_is_member then coalesce(registration_completed_at,now()) else null end where user_id=p_user_id;
end; $$;
revoke all on function public.bookshelf_update_member(uuid,boolean,boolean) from public,anon;
grant execute on function public.bookshelf_update_member(uuid,boolean,boolean) to authenticated;
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_user uuid; settings bookshelf_private.auth_settings%rowtype;
begin
 insert into public.bookshelf_profiles as profile(user_id,telegram_id,username,display_name) values(p_user_id,p_telegram_id,p_username,coalesce(nullif(p_display_name,''),'читатель'))
 on conflict(telegram_id) do update set username=excluded.username,display_name=case when profile.registration_completed_at is null then excluded.display_name else profile.display_name end,last_login_at=now() returning user_id into actual_user;
 select * into settings from bookshelf_private.auth_settings where singleton for update;
 if settings.admin_telegram_id is null and lower(p_username)=lower(settings.bootstrap_username) then update bookshelf_private.auth_settings set admin_telegram_id=p_telegram_id where singleton; settings.admin_telegram_id:=p_telegram_id; insert into public.bookshelf_admins(user_id) values(actual_user) on conflict do nothing; end if;
 return actual_user;
end; $$;
notify pgrst,'reload schema';
commit;
