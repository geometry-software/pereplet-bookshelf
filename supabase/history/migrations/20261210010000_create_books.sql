begin;
create table public."книги" (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 300 and title = btrim(title)),
  created_at timestamptz not null default now()
);
alter table public."книги" enable row level security;
revoke all on public."книги" from anon, authenticated;
grant select on public."книги" to anon, authenticated;
grant insert (title) on public."книги" to anon, authenticated;
create policy "Books are publicly readable" on public."книги" for select to anon, authenticated using (true);
create policy "Visitors can add books" on public."книги" for insert to anon, authenticated with check (char_length(btrim(title)) between 1 and 300 and title = btrim(title));
alter publication supabase_realtime add table public."книги";
commit;
