begin;
alter table public."книги"
  add column if not exists available boolean not null default true,
  add column if not exists deleted_at timestamptz;
grant update (available, deleted_at) on public."книги" to anon, authenticated;
create policy "Visitors can change availability or remove books"
  on public."книги" for update to anon, authenticated
  using (deleted_at is null)
  with check (true);
commit;
