begin;
create schema if not exists bookshelf_private;
revoke all on schema bookshelf_private from public, anon, authenticated;
create table public.bookshelf_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_id bigint not null unique,
  username text,
  display_name text not null,
  created_at timestamptz not null default now()
);
create table public.bookshelf_admins (
  user_id uuid primary key references public.bookshelf_profiles(user_id) on delete cascade
);
create table bookshelf_private.auth_settings (
  singleton boolean primary key default true check (singleton),
  bootstrap_username text not null,
  admin_telegram_id bigint
);
insert into bookshelf_private.auth_settings (bootstrap_username) values ('vera_slastenova');
create table bookshelf_private.login_challenges (
  id uuid primary key,
  secret_hash text not null,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  telegram_id bigint,
  username text,
  display_name text,
  code_hash text,
  sent_at timestamptz,
  attempts integer not null default 0,
  consumed_at timestamptz
);
create index login_challenges_ip_time on bookshelf_private.login_challenges(ip_hash, created_at);
revoke all on all tables in schema bookshelf_private from public, anon, authenticated;
alter table bookshelf_private.auth_settings enable row level security;
alter table bookshelf_private.login_challenges enable row level security;
alter table public.bookshelf_profiles enable row level security;
alter table public.bookshelf_admins enable row level security;
revoke all on public.bookshelf_profiles, public.bookshelf_admins from public, anon, authenticated;
grant select on public.bookshelf_profiles to authenticated;
create policy "Read own verified Telegram profile" on public.bookshelf_profiles for select to authenticated using (user_id = (select auth.uid()));

create function public.bookshelf_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.bookshelf_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.bookshelf_is_admin() from public, anon;
grant execute on function public.bookshelf_is_admin() to authenticated;

create function public.bookshelf_begin_login(p_id uuid, p_secret_hash text, p_ip_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_secret_hash !~ '^[0-9a-f]{64}$' or p_ip_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_ip_hash, 0));
  if (select count(*) from bookshelf_private.login_challenges where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes') >= 10 then return false; end if;
  delete from bookshelf_private.login_challenges where expires_at < now() - interval '1 day';
  insert into bookshelf_private.login_challenges(id, secret_hash, ip_hash) values(p_id, p_secret_hash, p_ip_hash);
  return true;
end; $$;

create function public.bookshelf_bind_login(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare challenge bookshelf_private.login_challenges%rowtype;
begin
  if p_telegram_id <= 0 or p_code_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  select * into challenge from bookshelf_private.login_challenges where id = p_id for update;
  if not found or challenge.expires_at <= now() or challenge.consumed_at is not null or challenge.attempts >= 5 then return false; end if;
  if challenge.telegram_id is not null and challenge.telegram_id <> p_telegram_id then return false; end if;
  if challenge.sent_at > now() - interval '60 seconds' then return false; end if;
  update bookshelf_private.login_challenges set telegram_id = p_telegram_id, username = left(p_username, 64), display_name = left(p_display_name, 120), code_hash = p_code_hash, sent_at = now(), expires_at = now() + interval '10 minutes' where id = p_id;
  return true;
end; $$;

create function public.bookshelf_consume_login(p_id uuid, p_secret_hash text, p_code_hash text)
returns table(telegram_id bigint, username text, display_name text)
language plpgsql security definer set search_path = '' as $$
declare challenge bookshelf_private.login_challenges%rowtype;
begin
  select * into challenge from bookshelf_private.login_challenges where id = p_id for update;
  if not found or challenge.expires_at <= now() or challenge.consumed_at is not null or challenge.attempts >= 5 or challenge.secret_hash <> p_secret_hash then return; end if;
  if challenge.code_hash is null or challenge.code_hash <> p_code_hash then
    update bookshelf_private.login_challenges set attempts = attempts + 1 where id = p_id;
    return;
  end if;
  update bookshelf_private.login_challenges set consumed_at = now() where id = p_id;
  return query select challenge.telegram_id, challenge.username, challenge.display_name;
end; $$;

create function public.bookshelf_register_telegram(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actual_user uuid; settings bookshelf_private.auth_settings%rowtype;
begin
  insert into public.bookshelf_profiles(user_id, telegram_id, username, display_name)
    values(p_user_id, p_telegram_id, p_username, coalesce(nullif(p_display_name,''), 'читатель'))
    on conflict (telegram_id) do update set username = excluded.username, display_name = excluded.display_name
    returning user_id into actual_user;
  select * into settings from bookshelf_private.auth_settings where singleton for update;
  if settings.admin_telegram_id is null and lower(p_username) = lower(settings.bootstrap_username) then
    update bookshelf_private.auth_settings set admin_telegram_id = p_telegram_id where singleton;
    settings.admin_telegram_id := p_telegram_id;
  end if;
  if settings.admin_telegram_id = p_telegram_id then
    insert into public.bookshelf_admins(user_id) values(actual_user) on conflict do nothing;
  end if;
  return actual_user;
end; $$;

-- Login bridge operations are callable by the Edge Function only, never browsers.
revoke all on function public.bookshelf_begin_login(uuid,text,text) from public,anon,authenticated;
revoke all on function public.bookshelf_bind_login(uuid,bigint,text,text,text) from public,anon,authenticated;
revoke all on function public.bookshelf_consume_login(uuid,text,text) from public,anon,authenticated;
revoke all on function public.bookshelf_register_telegram(uuid,bigint,text,text) from public,anon,authenticated;
grant execute on function public.bookshelf_begin_login(uuid,text,text), public.bookshelf_bind_login(uuid,bigint,text,text,text), public.bookshelf_consume_login(uuid,text,text), public.bookshelf_register_telegram(uuid,bigint,text,text) to service_role;
grant all on public.bookshelf_profiles, public.bookshelf_admins to service_role;

alter table public."книги" add column owner_user_id uuid references auth.users(id) on delete set null;
create index books_owner_user_id on public."книги"(owner_user_id);
-- Revoke legacy table AND column grants, including every token-based save overload.
revoke all on public."книги" from public,anon,authenticated;
do $$ declare cols text; f record;
begin
  select string_agg(quote_ident(attname), ',') into cols from pg_attribute where attrelid = 'public."книги"'::regclass and attnum > 0 and not attisdropped;
  execute format('revoke select (%1$s), insert (%1$s), update (%1$s), references (%1$s) on public."книги" from public, anon, authenticated', cols);
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on p.pronamespace=n.oid where n.nspname='public' and p.proname='save_bookshelf_book' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.signature);
  end loop;
end; $$;
drop policy "Books are publicly readable" on public."книги";
drop policy "Visitors can add books" on public."книги";
drop policy "Visitors can change availability or remove books" on public."книги";
grant select on public."книги" to authenticated;
grant insert (id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,language) on public."книги" to authenticated;
grant update (title,owner_name,telegram_url,offer_type,price,loan_term,district,language,available,deleted_at) on public."книги" to authenticated;
create policy "Verified readers can view books" on public."книги" for select to authenticated using (exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid())));
create policy "Verified readers create their own books" on public."книги" for insert to authenticated with check (owner_user_id=(select auth.uid()) and deleted_at is null and exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid())));
create policy "Only creator or admin can change books" on public."книги" for update to authenticated
using (exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid())) and (owner_user_id=(select auth.uid()) or (select public.bookshelf_is_admin())))
with check (exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid())) and (owner_user_id=(select auth.uid()) or (select public.bookshelf_is_admin())));

create function public.save_bookshelf_book_for_user(
  p_id uuid, p_title text, p_owner_name text, p_telegram_url text,
  p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text
) returns setof public."книги" language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
  return query insert into public."книги" as book
    (id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,language)
    values(p_id,p_title,auth.uid(),p_owner_name,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district,p_language)
    on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,
      offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,language=excluded.language
    where book.deleted_at is null returning book.*;
end; $$;
revoke all on function public.save_bookshelf_book_for_user(uuid,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.save_bookshelf_book_for_user(uuid,text,text,text,text,text,text,text,text) to authenticated;

create function public.claim_bookshelf_books(p_claims jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare entry jsonb; claimed integer := 0; changed integer;
begin
  if auth.uid() is null or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid()) then raise exception 'Sign in required' using errcode='42501'; end if;
  if jsonb_typeof(p_claims) <> 'array' or jsonb_array_length(p_claims) > 50 then return 0; end if;
  for entry in select value from jsonb_array_elements(p_claims) loop
    if (entry->>'id') ~ '^[0-9a-f-]{36}$' and (entry->>'key') ~ '^[0-9a-f]{64}$' then
      update public."книги" set owner_user_id=auth.uid()
        where id=(entry->>'id')::uuid and owner_user_id is null and deleted_at is null
          and edit_key_hash=encode(sha256(convert_to(entry->>'key','UTF8')),'hex');
      get diagnostics changed = row_count;
      claimed := claimed + changed;
    end if;
  end loop;
  return claimed;
end; $$;
revoke all on function public.claim_bookshelf_books(jsonb) from public,anon;
grant execute on function public.claim_bookshelf_books(jsonb) to authenticated;
commit;
