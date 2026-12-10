begin;
-- Add to existing profiles and challenges; never recreate users or books.
alter table public.bookshelf_profiles
  add column verified_at timestamptz not null default now(),
  add column last_login_at timestamptz not null default now(),
  add column phone_identity_hash text check (phone_identity_hash ~ '^[0-9a-f]{64}$');
alter table bookshelf_private.login_challenges
  add column requested_method text check (requested_method in ('username','phone')),
  add column identity_hash text check (identity_hash ~ '^[0-9a-f]{64}$'),
  add column bound_at timestamptz,
  add column delivery_status text check (delivery_status in ('pending','contact','sending','sent','blocked','failed')),
  add column delivered_at timestamptz;
create index login_challenges_identity_time on bookshelf_private.login_challenges(identity_hash,created_at);
create index login_challenges_pending_contact on bookshelf_private.login_challenges(telegram_id,bound_at desc) where requested_method='phone' and delivery_status='contact';

create function public.bookshelf_begin_requested_login(p_id uuid,p_secret_hash text,p_ip_hash text,p_method text,p_identity_hash text) returns text
language plpgsql security definer set search_path='' as $$
begin
  if p_method not in ('username','phone') or p_identity_hash is null or p_identity_hash !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('identity:'||p_identity_hash,0));
  if exists(select 1 from bookshelf_private.login_challenges where identity_hash=p_identity_hash and created_at>now()-interval '60 seconds') then return 'cooldown'; end if;
  if not public.bookshelf_begin_login(p_id,p_secret_hash,p_ip_hash) then return 'limited'; end if;
  update bookshelf_private.login_challenges set requested_method=p_method,identity_hash=p_identity_hash,delivery_status='pending' where id=p_id;
  return 'created';
end; $$;

create function public.bookshelf_bind_requested_login(p_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_identity_hash text,p_code_hash text,p_contact boolean default false) returns text
language plpgsql security definer set search_path='' as $$
declare c bookshelf_private.login_challenges%rowtype;
begin
  if p_telegram_id is null or p_telegram_id<=0 or p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$' then return 'unavailable'; end if;
  select * into c from bookshelf_private.login_challenges where id=p_id for update;
  if not found or c.expires_at<=now() or c.consumed_at is not null or c.attempts>=5 then return 'unavailable'; end if;
  if c.requested_method is null then return 'legacy'; end if;
  if c.telegram_id is not null and c.telegram_id<>p_telegram_id then return 'mismatch'; end if;
  if c.sent_at is not null then return 'already_sent'; end if;
  if c.requested_method='username' then
    if p_contact or p_identity_hash is null or c.identity_hash is distinct from p_identity_hash then return 'mismatch'; end if;
  elsif not p_contact then
    update bookshelf_private.login_challenges set telegram_id=p_telegram_id,username=left(p_username,64),display_name=left(p_display_name,120),bound_at=now(),delivery_status='contact' where id=p_id;
    return 'contact';
  elsif c.telegram_id is distinct from p_telegram_id or c.delivery_status<>'contact' or p_identity_hash is null or c.identity_hash is distinct from p_identity_hash then
    return 'mismatch';
  end if;
  update bookshelf_private.login_challenges set telegram_id=p_telegram_id,username=left(p_username,64),display_name=left(p_display_name,120),bound_at=now(),code_hash=p_code_hash,sent_at=now(),delivery_status='sending' where id=p_id;
  return 'send';
end; $$;

create function public.bookshelf_pending_phone_login(p_telegram_id bigint) returns uuid
language sql stable security definer set search_path='' as $$
  select id from bookshelf_private.login_challenges where telegram_id=p_telegram_id and requested_method='phone' and delivery_status='contact' and consumed_at is null and expires_at>now() and attempts<5 order by bound_at desc limit 1;
$$;

create function public.bookshelf_record_login_delivery(p_id uuid,p_code_hash text,p_state text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_state not in ('sent','blocked','failed') then return; end if;
  update bookshelf_private.login_challenges set delivery_status=p_state,
    delivered_at=case when p_state='sent' then now() else null end,
    code_hash=case when p_state='sent' then code_hash else null end
    where id=p_id and code_hash=p_code_hash and delivery_status='sending';
end; $$;

create function public.bookshelf_requested_login_status(p_id uuid,p_secret_hash text)
returns table(status text,retry_after integer) language sql stable security definer set search_path='' as $$
  select case when consumed_at is not null then 'used' when expires_at<=now() then 'expired' when attempts>=5 then 'locked' else coalesce(delivery_status,'pending') end,
    greatest(0,ceil(extract(epoch from (coalesce(sent_at,created_at)+interval '60 seconds'-now())))::integer)
  from bookshelf_private.login_challenges where id=p_id and secret_hash=p_secret_hash;
$$;

create function public.bookshelf_consume_requested_login(p_id uuid,p_secret_hash text,p_code_hash text)
returns table(telegram_id bigint,username text,display_name text,phone_identity_hash text)
language plpgsql security definer set search_path='' as $$
declare c bookshelf_private.login_challenges%rowtype;
begin
  select * into c from bookshelf_private.login_challenges where id=p_id for update;
  if not found or (c.requested_method is not null and c.delivery_status is distinct from 'sent') then return; end if;
  return query select a.telegram_id,a.username,a.display_name,case when c.requested_method='phone' then c.identity_hash else null::text end
    from public.bookshelf_consume_login(p_id,p_secret_hash,p_code_hash) a;
end; $$;

create function public.bookshelf_record_verified_login(p_user_id uuid,p_phone_hash text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_phone_hash is not null and p_phone_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid identity proof'; end if;
  update public.bookshelf_profiles set last_login_at=now(),phone_identity_hash=coalesce(p_phone_hash,phone_identity_hash) where user_id=p_user_id;
end; $$;

-- New operations are available only to the existing server function.
revoke all on function public.bookshelf_begin_requested_login(uuid,text,text,text,text),public.bookshelf_bind_requested_login(uuid,bigint,text,text,text,text,boolean),public.bookshelf_pending_phone_login(bigint),public.bookshelf_record_login_delivery(uuid,text,text),public.bookshelf_requested_login_status(uuid,text),public.bookshelf_consume_requested_login(uuid,text,text),public.bookshelf_record_verified_login(uuid,text) from public,anon,authenticated;
grant execute on function public.bookshelf_begin_requested_login(uuid,text,text,text,text),public.bookshelf_bind_requested_login(uuid,bigint,text,text,text,text,boolean),public.bookshelf_pending_phone_login(bigint),public.bookshelf_record_login_delivery(uuid,text,text),public.bookshelf_requested_login_status(uuid,text),public.bookshelf_consume_requested_login(uuid,text,text),public.bookshelf_record_verified_login(uuid,text) to service_role;
-- Existing own-profile RLS remains in force. Readers cannot set verification flags.
commit;
