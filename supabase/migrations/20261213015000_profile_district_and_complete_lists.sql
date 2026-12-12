begin;
create function public.bookshelf_update_profile(p_name text,p_telegram_url text,p_district_id text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles; home public.bookshelf_districts;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select * into home from public.bookshelf_districts where id=p_district_id and kind<>'event';
 if not found then raise exception 'Home district required'; end if;
 result:=public.bookshelf_update_profile(p_name,p_telegram_url);
 update public.bookshelf_profiles set district_id=home.id where user_id=auth.uid() returning * into result;
 update public."книги" set district_id=home.id,district=coalesce(home.legacy_name,home.title) where owner_user_id=auth.uid();
 return result;
end; $$;
revoke all on function public.bookshelf_update_profile(text,text,text) from public,anon;
grant execute on function public.bookshelf_update_profile(text,text,text) to authenticated;
create function public.bookshelf_all_books() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'title',b.title,'author',b.author,'created_at',b.created_at,'deleted_at',b.deleted_at,'offer_type',b.offer_type,'owner_name',b.owner_name,'telegram_url',b.telegram_url,'price',b.price,'loan_term',b.loan_term,'district',b.district,'language',b.language,'owner_user_id',b.owner_user_id,'district_id',b.district_id,'catalog_number',b.catalog_number) order by b.created_at desc,b.id) from public."книги" b where b.deleted_at is null),'[]'::jsonb);
end; $$;
revoke all on function public.bookshelf_all_books() from public,anon;
grant execute on function public.bookshelf_all_books() to authenticated;
alter table public.bookshelf_visitors add column first_location jsonb check(first_location is null or jsonb_typeof(first_location)='object'),add column location_checked_at timestamptz;
create function public.bookshelf_claim_location(p_user_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare connected timestamptz;
begin
 update public.bookshelf_visitors set location_checked_at=now() where auth_user_id=p_user_id and location_checked_at is null returning first_connected_at into connected;
 return connected is not null and connected>=now()-interval '5 minutes';
end; $$;
create function public.bookshelf_save_location(p_user_id uuid,p_location jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.bookshelf_visitors set first_location=jsonb_strip_nulls(jsonb_build_object('city',left(p_location->>'city',120),'region',left(p_location->>'region',120),'country',left(p_location->>'country',120))) where auth_user_id=p_user_id and location_checked_at is not null and first_location is null;
end; $$;
revoke all on function public.bookshelf_claim_location(uuid),public.bookshelf_save_location(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.bookshelf_claim_location(uuid),public.bookshelf_save_location(uuid,jsonb) to service_role;
create function public.bookshelf_all_members() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_connected_at) first_connected_at,max(last_seen_at) last_seen_at,max(telegram_requested_at) telegram_requested_at,max(telegram_verified_at) telegram_verified_at,(array_agg(first_location order by first_connected_at,auth_user_id))[1] first_location from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_connected_at) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.legacy_name district,v.first_location,v.first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from visits v left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u)) from(select * from members order by first_connected_at desc,user_id)u),'[]'::jsonb)) into result;
 return result;
end; $$;
revoke all on function public.bookshelf_all_members() from public,anon;
grant execute on function public.bookshelf_all_members() to authenticated;
notify pgrst,'reload schema';
commit;
