begin;
-- Minimal access signals deliberately outlive a removed auth/profile row.
-- They contain only an account UUID and its access state, never personal data.
create table public.bookshelf_access_signals(
 user_id uuid primary key,
 status text not null check(status in ('active','archived','deleted')),
 changed_at timestamptz not null default clock_timestamp()
);
alter table public.bookshelf_access_signals enable row level security;
revoke all on public.bookshelf_access_signals from public,anon,authenticated;
grant select on public.bookshelf_access_signals to authenticated;
create policy bookshelf_own_access_signal on public.bookshelf_access_signals for select to authenticated using(user_id=(select auth.uid()));

create function bookshelf_private.signal_account_access() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid; state text;
begin
 if tg_table_name='bookshelf_profiles' then target:=old.user_id;state:='deleted';
 elsif tg_op='INSERT' then target:=new.user_id;state:='archived';
 else
  target:=old.user_id;
  state:=case when exists(select 1 from auth.users where id=target) then 'active' else 'deleted' end;
 end if;
 insert into public.bookshelf_access_signals(user_id,status) values(target,state)
 on conflict(user_id) do update set status=excluded.status,changed_at=clock_timestamp();
 return null;
end; $$;
revoke all on function bookshelf_private.signal_account_access() from public,anon,authenticated;
create trigger bookshelf_signal_profile_removal after delete on public.bookshelf_profiles for each row execute function bookshelf_private.signal_account_access();
create trigger bookshelf_signal_archive after insert or delete on public.bookshelf_blocks for each row execute function bookshelf_private.signal_account_access();

create function public.bookshelf_access_state() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); state text;
begin
 if actor is null then raise exception 'Session required' using errcode='42501';end if;
 if not exists(select 1 from auth.users where id=actor)
  or exists(select 1 from public.bookshelf_access_signals where user_id=actor and status='deleted') then state:='deleted';
 elsif public.bookshelf_is_user_blocked(actor) then state:='archived';
 else state:='active';end if;
 return jsonb_build_object('status',state);
end; $$;
revoke all on function public.bookshelf_access_state() from public,anon;
grant execute on function public.bookshelf_access_state() to authenticated;
alter publication supabase_realtime add table public.bookshelf_access_signals;
notify pgrst,'reload schema';
commit;
