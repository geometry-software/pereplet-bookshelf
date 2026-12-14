begin;
-- The canonical district contract is {id,title}; existing foreign keys stay intact.
-- Keep the previous column mirrored for already published clients.
update public.bookshelf_districts set title=legacy_name where kind='district' and title is distinct from legacy_name;
create function bookshelf_private.mirror_district_title() returns trigger language plpgsql set search_path='' as $$
begin new.legacy_name:=new.title;return new;end; $$;
revoke all on function bookshelf_private.mirror_district_title() from public,anon,authenticated;
create trigger bookshelf_mirror_district_title before insert or update of title on public.bookshelf_districts for each row execute function bookshelf_private.mirror_district_title();
create function bookshelf_private.set_book_district_title() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.district_id is not null then select title into new.district from public.bookshelf_districts where id=new.district_id;end if;
 return new;
end; $$;
revoke all on function bookshelf_private.set_book_district_title() from public,anon,authenticated;
create trigger bookshelf_set_book_district_title before insert or update of district_id,district on public."книги" for each row execute function bookshelf_private.set_book_district_title();
create function bookshelf_private.sync_district_title() returns trigger language plpgsql security definer set search_path='' as $$
begin update public."книги" set district=new.title where district_id=new.id and district is distinct from new.title;return new;end; $$;
revoke all on function bookshelf_private.sync_district_title() from public,anon,authenticated;
create trigger bookshelf_sync_district_title after update of title on public.bookshelf_districts for each row when(old.title is distinct from new.title) execute function bookshelf_private.sync_district_title();
update public."книги" b set district=d.title from public.bookshelf_districts d where b.district_id=d.id and b.district is distinct from d.title;
create or replace function public.bookshelf_resolve_district(p_title text) returns text language plpgsql security definer set search_path='' as $$
declare actual_id text; clean text:=btrim(p_title);
begin
 if auth.uid() is null or public.bookshelf_is_blocked() or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid()) then raise exception 'Sign in required' using errcode='42501';end if;
 if clean is null or char_length(clean) not between 1 and 120 then raise exception 'Invalid district';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('district:'||lower(clean),0));
 select id into actual_id from public.bookshelf_districts where kind='district' and lower(btrim(title))=lower(clean) limit 1;
 if actual_id is null then actual_id:='custom-'||md5(lower(clean));insert into public.bookshelf_districts(id,title) values(actual_id,clean);end if;
 return actual_id;
end; $$;
create or replace function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare member_owner_name text; district_name text; old_book public."книги"; member_telegram text;
begin
 if p_offer_type='продам' and (p_price is null or p_price !~ '^[0-9]{1,3}$') then raise exception 'Price must contain one to three digits';end if;
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select title into district_name from public.bookshelf_districts where id=p_district_id;
 if district_name is null then raise exception 'District required'; end if;
 select * into old_book from public."книги" where id=p_id;
 if found then
  if old_book.deleted_at is not null or (old_book.owner_user_id is distinct from auth.uid() and not public.bookshelf_is_admin()) then raise exception 'Owner required' using errcode='42501'; end if;
  select p.display_name,p.telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles p where p.user_id=old_book.owner_user_id;
  member_owner_name:=coalesce(member_owner_name,old_book.owner_name);
  member_telegram:=coalesce(member_telegram,old_book.telegram_url);
 else select p.display_name,p.telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles p where p.user_id=auth.uid(); end if;
 if member_telegram is null then raise exception 'Set Telegram in profile first'; end if;
 return query insert into public."книги" as b(id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,language,catalog_number)
 values(p_id,btrim(p_title),auth.uid(),member_owner_name,member_telegram,p_offer_type,p_price,p_loan_term,district_name,p_district_id,p_language,coalesce(old_book.catalog_number,nextval('public.bookshelf_catalog_number_seq')))
 on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,district_id=excluded.district_id,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
end; $$;
create or replace function public.bookshelf_member_books(p_user_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.author,b.district_id,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,coalesce(d.title,b.district) as district
 from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 ) b),'[]'::jsonb);
end; $$;
create or replace function public.bookshelf_all_members() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_connected_at) first_connected_at,max(last_seen_at) last_seen_at,max(telegram_requested_at) telegram_requested_at,max(telegram_verified_at) telegram_verified_at,(array_agg(first_location order by first_connected_at,auth_user_id))[1] first_location from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,coalesce(p.created_at,v.first_connected_at) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,d.title district,b.blocked_at,v.first_location,v.first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when b.user_id is not null then 'blocked' when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from visits v left join public.bookshelf_blocks b on b.user_id=v.user_id left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u)) from(select * from members order by first_connected_at desc,user_id)u),'[]'::jsonb)) into result;
 return result;
end; $$;
create or replace function public.bookshelf_update_profile(p_name text,p_telegram_url text,p_district_id text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles; home public.bookshelf_districts;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select * into home from public.bookshelf_districts where id=p_district_id and kind<>'event';
 if not found then raise exception 'Home district required'; end if;
 result:=public.bookshelf_update_profile(p_name,p_telegram_url);
 update public.bookshelf_profiles set district_id=home.id where user_id=auth.uid() returning * into result;
 update public."книги" set district_id=home.id,district=home.title where owner_user_id=auth.uid();
 return result;
end; $$;
revoke all on function public.bookshelf_update_profile(text,text,text) from public,anon;
grant execute on function public.bookshelf_update_profile(text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
