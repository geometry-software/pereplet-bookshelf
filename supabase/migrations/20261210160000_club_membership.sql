begin;
create table public.bookshelf_districts (
 id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
 title text not null check (char_length(btrim(title)) between 1 and 120),
 legacy_name text not null unique,
 created_at timestamptz not null default now()
);
create unique index bookshelf_district_title on public.bookshelf_districts(lower(btrim(title)));
alter table public.bookshelf_districts enable row level security;
revoke all on public.bookshelf_districts from public,anon,authenticated;
grant select on public.bookshelf_districts to authenticated;
create policy "Verified users read districts" on public.bookshelf_districts for select to authenticated using (exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid())));
insert into public.bookshelf_districts(id,title,legacy_name) values
('jurere','Журере (Jurerê)','Jurerê'),('canasvieiras','Канасвиейрас (Canasvieiras)','Canasvieiras'),('ingleses','Инглезес (Ingleses)','Ingleses'),('centro','Центр (Centro)','Centro'),('itacorubi','Итакоруби (Itacorubi)','Itacorubi'),('santa-monica','Санта-Моника (Santa Mônica)','Santa Mônica'),('trindade','Триндади (Trindade)','Trindade'),('lagoa-da-conceicao','Лагоа-да-Консейсан (Lagoa da Conceição)','Lagoa da Conceição'),('rio-tavares','Рио-Таварес (Rio Tavares)','Rio Tavares'),('campeche','Кампеше (Campeche)','Campeche'),('morro-das-pedras','Морро-дас-Педрас (Morro das Pedras)','Morro das Pedras');
-- Preserve existing book locations, including custom names.
insert into public.bookshelf_districts(id,title,legacy_name)
select 'legacy-'||md5(btrim(b.district)),btrim(b.district),btrim(b.district) from public."книги" b
where nullif(btrim(b.district),'') is not null and not exists(select 1 from public.bookshelf_districts d where lower(regexp_replace(d.legacy_name,'[[:space:]-]','','g'))=lower(regexp_replace(btrim(b.district),'[[:space:]-]','','g')))
on conflict do nothing;
alter table public.bookshelf_profiles add column district_id text references public.bookshelf_districts(id),add column registration_completed_at timestamptz;
alter table public."книги" add column district_id text references public.bookshelf_districts(id);
create index bookshelf_profiles_district on public.bookshelf_profiles(district_id);
create index books_district_id on public."книги"(district_id);
update public."книги" b set district_id=d.id from public.bookshelf_districts d where lower(regexp_replace(d.legacy_name,'[[:space:]-]','','g'))=lower(regexp_replace(btrim(b.district),'[[:space:]-]','','g'));
create function public.bookshelf_resolve_district(p_title text) returns text language plpgsql security definer set search_path='' as $$
declare actual_id text; clean text:=btrim(p_title);
begin
 if auth.uid() is null or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid()) then raise exception 'Sign in required' using errcode='42501'; end if;
 if clean is null or char_length(clean) not between 1 and 120 then raise exception 'Invalid district'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('district:'||lower(clean),0));
 select id into actual_id from public.bookshelf_districts where lower(btrim(title))=lower(clean) or lower(legacy_name)=lower(clean) limit 1;
 if actual_id is null then
  actual_id:='custom-'||md5(lower(clean));
  insert into public.bookshelf_districts(id,title,legacy_name) values(actual_id,clean,clean);
 end if;
 return actual_id;
end; $$;
create function public.bookshelf_complete_registration(p_name text,p_district_id text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 or not exists(select 1 from public.bookshelf_districts where id=p_district_id) then raise exception 'Name and district required'; end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),district_id=p_district_id,registration_completed_at=now() where user_id=auth.uid() and registration_completed_at is null returning * into result;
 if result.user_id is null then select * into result from public.bookshelf_profiles where user_id=auth.uid(); end if;
 if result.user_id is null then raise exception 'Verified profile required' using errcode='42501'; end if;
 return result;
end; $$;
-- Telegram supplies identity data, but must not overwrite the club name on later logins.
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_user uuid; settings bookshelf_private.auth_settings%rowtype;
begin
 insert into public.bookshelf_profiles as profile(user_id,telegram_id,username,display_name) values(p_user_id,p_telegram_id,p_username,coalesce(nullif(p_display_name,''),'читатель'))
 on conflict(telegram_id) do update set username=excluded.username,display_name=case when profile.registration_completed_at is null then excluded.display_name else profile.display_name end,last_login_at=now() returning user_id into actual_user;
 select * into settings from bookshelf_private.auth_settings where singleton for update;
 if settings.admin_telegram_id is null and lower(p_username)=lower(settings.bootstrap_username) then update bookshelf_private.auth_settings set admin_telegram_id=p_telegram_id where singleton; settings.admin_telegram_id:=p_telegram_id; end if;
 if settings.admin_telegram_id=p_telegram_id then insert into public.bookshelf_admins(user_id) values(actual_user) on conflict do nothing; end if;
 return actual_user;
end; $$;
create function public.bookshelf_list_members(p_offset integer default 0,p_limit integer default 50) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return jsonb_build_object('total',(select count(*) from public.bookshelf_profiles),'users',coalesce((select jsonb_agg(to_jsonb(u)) from (
 select p.user_id,p.display_name,p.username,p.created_at,p.registration_completed_at,p.last_login_at,d.title as district,
 case when p.registration_completed_at is null then 'pending' else 'registered' end as status,exists(select 1 from public.bookshelf_admins a where a.user_id=p.user_id) as is_admin
 from public.bookshelf_profiles p left join public.bookshelf_districts d on d.id=p.district_id order by p.created_at desc,p.user_id limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)) u),'[]'::jsonb));
end; $$;
create function public.bookshelf_is_member() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid()) and registration_completed_at is not null and district_id is not null);
$$;
alter policy "Verified readers can view books" on public."книги" using ((select public.bookshelf_is_member()));
alter policy "Verified readers create their own books" on public."книги" with check (owner_user_id=(select auth.uid()) and deleted_at is null and (select public.bookshelf_is_member()));
alter policy "Only creator or admin can change books" on public."книги" using ((select public.bookshelf_is_member()) and (owner_user_id=(select auth.uid()) or (select public.bookshelf_is_admin()))) with check ((select public.bookshelf_is_member()) and (owner_user_id=(select auth.uid()) or (select public.bookshelf_is_admin())));
create function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare member_owner_name text; district_name text; old_book public."книги";
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select legacy_name into district_name from public.bookshelf_districts where id=p_district_id;
 if district_name is null then raise exception 'District required'; end if;
 select * into old_book from public."книги" where id=p_id;
 if found then
  if old_book.deleted_at is not null or (old_book.owner_user_id is distinct from auth.uid() and not public.bookshelf_is_admin()) then raise exception 'Owner required' using errcode='42501'; end if;
  select p.display_name into member_owner_name from public.bookshelf_profiles p where p.user_id=old_book.owner_user_id;
  member_owner_name:=coalesce(member_owner_name,old_book.owner_name);
 else select p.display_name into member_owner_name from public.bookshelf_profiles p where p.user_id=auth.uid(); end if;
 return query insert into public."книги" as b(id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,language)
 values(p_id,btrim(p_title),auth.uid(),member_owner_name,p_telegram_url,p_offer_type,p_price,p_loan_term,district_name,p_district_id,p_language)
 on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,district_id=excluded.district_id,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
end; $$;
revoke all on function public.bookshelf_resolve_district(text),public.bookshelf_complete_registration(text,text),public.bookshelf_list_members(integer,integer),public.bookshelf_is_member(),public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.bookshelf_resolve_district(text),public.bookshelf_complete_registration(text,text),public.bookshelf_list_members(integer,integer),public.bookshelf_is_member(),public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text) to authenticated;
revoke execute on function public.save_bookshelf_book_for_user(uuid,text,text,text,text,text,text,text,text) from authenticated;
revoke insert(id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,language),update(title,owner_name,telegram_url,offer_type,price,loan_term,district,language) on public."книги" from authenticated;
commit;
