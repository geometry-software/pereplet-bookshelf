begin;
alter table public.bookshelf_profiles add column custom_district text check(custom_district is null or char_length(btrim(custom_district)) between 1 and 120);
alter table public."книги" add column custom_district text check(custom_district is null or char_length(btrim(custom_district)) between 1 and 120);
drop trigger bookshelf_set_book_district_title on public."книги";
-- Preserve personal labels before normalizing old custom IDs.
update public.bookshelf_profiles p set custom_district=d.title from public.bookshelf_districts d where p.district_id=d.id and d.id not in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade');
update public."книги" b set custom_district=coalesce(nullif(b.district,''),d.title) from public.bookshelf_districts d where b.district_id=d.id and d.id not in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade');
do $$ declare c record;begin
 for c in select conrelid::regclass as relation,conname from pg_constraint where contype='f' and confrelid='public.bookshelf_districts'::regclass loop execute format('alter table %s drop constraint %I',c.relation,c.conname);end loop;
end; $$;
update public.bookshelf_profiles set district_id='99' where district_id is not null and district_id not in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade');
update public."книги" set district_id='99' where district_id is not null and district_id not in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade');
-- A read-only VALUES view keeps already published clients working, without storing districts.
drop table public.bookshelf_districts;
create view public.bookshelf_districts as select * from (values ('campeche','Campeche','Campeche','district'),('canasvieiras','Canasvieiras','Canasvieiras','district'),('centro','Centro','Centro','district'),('ingleses','Ingleses','Ingleses','district'),('itacorubi','Itacorubi','Itacorubi','district'),('jurere','Jurerê','Jurerê','district'),('lagoa-da-conceicao','Lagoa da Conceição','Lagoa da Conceição','district'),('morro-das-pedras','Morro das Pedras','Morro das Pedras','district'),('new-year-event','Принесу на НГ','Принесу на НГ','event'),('rio-tavares','Rio Tavares','Rio Tavares','district'),('santa-monica','Santa Mônica','Santa Mônica','district'),('trindade','Trindade','Trindade','district'),('99','Другой район','Другой район','district')) d(id,title,legacy_name,kind);
revoke all on public.bookshelf_districts from public,anon;
grant select on public.bookshelf_districts to authenticated;
alter table public.bookshelf_profiles add constraint bookshelf_profile_district_known check(district_id is null or district_id in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade','99'));
alter table public."книги" add constraint bookshelf_book_district_known check(district_id is null or district_id in ('campeche','canasvieiras','centro','ingleses','itacorubi','jurere','lagoa-da-conceicao','morro-das-pedras','new-year-event','rio-tavares','santa-monica','trindade','99'));
create or replace function bookshelf_private.set_book_district_title() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.district_id='99' then
  new.custom_district:=nullif(btrim(coalesce(new.custom_district,(select custom_district from public.bookshelf_profiles where user_id=new.owner_user_id))), '');
  if new.custom_district is null then raise exception 'Custom district required';end if;
  new.district:=new.custom_district;
 elsif new.district_id is not null then
  new.custom_district:=null;select title into new.district from public.bookshelf_districts where id=new.district_id;
 end if;
 return new;
end; $$;
create trigger bookshelf_set_book_district_title before insert or update of district_id,district,custom_district on public."книги" for each row execute function bookshelf_private.set_book_district_title();
update public."книги" b set district=d.title from public.bookshelf_districts d where b.district_id=d.id and b.district_id<>'99' and b.district is distinct from d.title;
alter table public.bookshelf_profiles add constraint bookshelf_profile_custom_district_required check(district_id is distinct from '99' or custom_district is not null);
alter table public."книги" add constraint bookshelf_book_custom_district_required check(district_id is distinct from '99' or custom_district is not null);
create or replace function public.bookshelf_resolve_district(p_title text) returns text language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() then raise exception 'Sign in required' using errcode='42501';end if;
 if char_length(btrim(p_title)) not between 1 and 120 or p_title is null then raise exception 'Custom district required';end if;
 update public.bookshelf_profiles set custom_district=btrim(p_title) where user_id=auth.uid();
 return '99';
end; $$;
create function public.bookshelf_update_profile(p_name text,p_telegram_url text,p_district_id text,p_custom_district text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and custom_name is null) then raise exception 'Home district required';end if;
 result:=public.bookshelf_update_profile(p_name,p_telegram_url);
 update public.bookshelf_profiles set district_id=p_district_id,custom_district=custom_name where user_id=auth.uid() returning * into result;
 update public."книги" set district_id=p_district_id,custom_district=custom_name where owner_user_id=auth.uid();
 return result;
end; $$;
create or replace function public.bookshelf_update_profile(p_name text,p_telegram_url text,p_district_id text) returns public.bookshelf_profiles language sql security definer set search_path='' as $$
 select public.bookshelf_update_profile(p_name,p_telegram_url,p_district_id,case when p_district_id='99' then (select custom_district from public.bookshelf_profiles where user_id=auth.uid()) end);
$$;
create function public.bookshelf_complete_registration(p_name text,p_district_id text,p_custom_district text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() then raise exception 'Sign in required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and nullif(btrim(p_custom_district),'') is null) then raise exception 'Home district required';end if;
 update public.bookshelf_profiles set district_id=p_district_id,custom_district=case when p_district_id='99' then btrim(p_custom_district) end where user_id=auth.uid() and registration_completed_at is null;
 return public.bookshelf_complete_registration(p_name,p_district_id);
end; $$;
create function public.bookshelf_save_book(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text,p_author text,p_custom_district text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare old_book public."книги";member_owner_name text;member_telegram text;district_name text;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_offer_type='продам' and (p_price is null or p_price !~ '^[0-9]{1,3}$') then raise exception 'Price must contain one to three digits';end if;
 if p_author is not null and char_length(btrim(p_author))>160 then raise exception 'Author too long';end if;
 select title into district_name from public.bookshelf_districts where id=p_district_id;
 if district_name is null or (p_district_id='99' and custom_name is null) then raise exception 'District required';end if;
 select * into old_book from public."книги" where id=p_id;
 if found then
  if old_book.deleted_at is not null or (old_book.owner_user_id is distinct from auth.uid() and not public.bookshelf_is_admin()) then raise exception 'Owner required' using errcode='42501';end if;
  select display_name,telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles where user_id=old_book.owner_user_id;
 else select display_name,telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles where user_id=auth.uid();end if;
 if member_telegram is null then raise exception 'Set Telegram in profile first';end if;
 return query insert into public."книги" as b(id,title,author,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,custom_district,language,catalog_number)
 values(p_id,btrim(p_title),nullif(btrim(p_author),''),auth.uid(),member_owner_name,member_telegram,p_offer_type,p_price,p_loan_term,coalesce(custom_name,district_name),p_district_id,custom_name,p_language,coalesce(old_book.catalog_number,nextval('public.bookshelf_catalog_number_seq')))
 on conflict(id) do update set title=excluded.title,author=excluded.author,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district_id=excluded.district_id,custom_district=excluded.custom_district,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $$;
revoke all on function public.bookshelf_update_profile(text,text,text,text),public.bookshelf_complete_registration(text,text,text),public.bookshelf_save_book(uuid,text,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.bookshelf_update_profile(text,text,text,text),public.bookshelf_complete_registration(text,text,text),public.bookshelf_save_book(uuid,text,text,text,text,text,text,text,text,text) to authenticated;
-- Old clients may still send the former comment parameter; preserve stored text but ignore new comments.
create or replace function public.bookshelf_set_book_like(p_book_id uuid,p_liked boolean,p_comment text) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 if p_liked is null then raise exception 'Like state required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_book_id::text||auth.uid()::text,0));
 if p_liked then insert into public.bookshelf_book_likes(book_id,user_id) values(p_book_id,auth.uid()) on conflict do nothing;
 else delete from public.bookshelf_book_likes where book_id=p_book_id and user_id=auth.uid();end if;
 select jsonb_build_object('likes_count',coalesce(c.likes_count,0),'revision',coalesce(c.revision,0),'liked',exists(select 1 from public.bookshelf_book_likes l where l.book_id=p_book_id and l.user_id=auth.uid())) into result
 from(select p_book_id as book_id)b left join public.bookshelf_book_like_counts c using(book_id);
 return result;
end; $$;
create or replace function public.bookshelf_book_likers(p_book_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $$;

CREATE OR REPLACE FUNCTION public.bookshelf_member_books(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.author,b.district_id,b.custom_district,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,coalesce(b.custom_district,d.title,b.district) as district
 from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 ) b),'[]'::jsonb);
end; $function$
;

CREATE OR REPLACE FUNCTION public.bookshelf_all_members()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,p.custom_district,coalesce(p.created_at,v.first_visit) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,coalesce(p.custom_district,d.title) district,b.blocked_at,v.first_location,v.first_visit,v."timestamp",
 v.first_visit first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when b.user_id is not null then 'blocked' when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from activity v left join public.bookshelf_blocks b on b.user_id=v.user_id left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u) order by u.first_visit desc,u.user_id) from members u),'[]'::jsonb)) into result;
 return result;
end; $function$
;
create or replace function public.bookshelf_list_books(p_mine boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.custom_district,b.catalog_number,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (case when p_mine then b.owner_user_id=auth.uid() else b.available end)
 ) b),'[]'::jsonb);
end; $$;

notify pgrst,'reload schema';
commit;
