begin;
do $$ begin if not exists(select 1 from bookshelf_private.auth_settings where singleton and admin_telegram_id is not null) then raise exception 'Verified owner Telegram ID required'; end if; end; $$;
drop function if exists public.bookshelf_update_member(uuid,boolean,boolean);
create or replace function public.bookshelf_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.bookshelf_admins a join public.bookshelf_profiles p on p.user_id=a.user_id join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=(select auth.uid()));
$$;
create function bookshelf_private.enforce_owner_admin() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=new.user_id) then raise exception 'Only the verified owner can administer the club' using errcode='42501'; end if;
 return new;
end; $$;
revoke all on function bookshelf_private.enforce_owner_admin() from public,anon,authenticated;
create trigger bookshelf_owner_admin before insert or update on public.bookshelf_admins for each row execute function bookshelf_private.enforce_owner_admin();
create function public.bookshelf_member_books(p_user_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,coalesce(d.legacy_name,b.district) as district
 from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 ) b),'[]'::jsonb);
end; $$;
revoke all on function public.bookshelf_member_books(uuid) from public,anon;
grant execute on function public.bookshelf_member_books(uuid) to authenticated;
create or replace function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return jsonb_build_object('total',(select count(*) from public.bookshelf_profiles),'users',coalesce((select jsonb_agg(to_jsonb(u)) from (
 select p.user_id,p.telegram_first_name,p.telegram_id,p.display_name,p.username,p.telegram_url,p.district_id,p.created_at,p.verified_at,p.registration_completed_at,p.last_login_at,coalesce(d.legacy_name,d.title) as district,
 case when p.registration_completed_at is null then 'pending' else 'registered' end as status,exists(select 1 from public.bookshelf_admins a where a.user_id=p.user_id) as is_admin
 from public.bookshelf_profiles p left join public.bookshelf_districts d on d.id=p.district_id order by p.created_at desc,p.user_id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)) u),'[]'::jsonb));
end; $$;
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_user uuid; settings bookshelf_private.auth_settings%rowtype;
begin
 insert into public.bookshelf_profiles as profile(user_id,telegram_id,username,display_name) values(p_user_id,p_telegram_id,p_username,coalesce(nullif(p_display_name,''),'читатель'))
 on conflict(telegram_id) do update set username=excluded.username,display_name=case when profile.registration_completed_at is null then excluded.display_name else profile.display_name end,last_login_at=now() returning user_id into actual_user;
 select * into settings from bookshelf_private.auth_settings where singleton for update;
 if settings.admin_telegram_id=p_telegram_id then insert into public.bookshelf_admins(user_id) values(actual_user) on conflict do nothing; else delete from public.bookshelf_admins where user_id=actual_user; end if;
 return actual_user;
end; $$;
notify pgrst,'reload schema';
commit;
