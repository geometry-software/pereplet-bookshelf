begin;
-- Reuse the existing availability flag; removing from the shelf never deletes a book.
create function public.bookshelf_list_books(p_mine boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select id,title,author,created_at,deleted_at,available,offer_type,owner_name,telegram_url,price,loan_term,district,language,owner_user_id,district_id,catalog_number
 from public."книги" where deleted_at is null and (case when p_mine then owner_user_id=auth.uid() else available end)
 ) b),'[]'::jsonb);
end; $$;
create or replace function public.bookshelf_all_books() returns jsonb language sql stable security definer set search_path='' as $$ select public.bookshelf_list_books(false); $$;
create function public.bookshelf_my_books() returns jsonb language sql stable security definer set search_path='' as $$ select public.bookshelf_list_books(true); $$;
create function public.bookshelf_set_book_on_shelf(p_id uuid,p_available boolean) returns setof public."книги" language plpgsql security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_available is null then raise exception 'Shelf state required';end if;
 return query update public."книги" b set available=p_available where b.id=p_id and b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $$;
revoke all on function public.bookshelf_list_books(boolean),public.bookshelf_my_books(),public.bookshelf_set_book_on_shelf(uuid,boolean) from public,anon;
grant execute on function public.bookshelf_list_books(boolean),public.bookshelf_my_books(),public.bookshelf_set_book_on_shelf(uuid,boolean) to authenticated;
alter policy "Verified readers can view books" on public."книги" using ((select public.bookshelf_is_member()) and ((available and deleted_at is null) or owner_user_id=(select auth.uid()) or (select public.bookshelf_is_admin())));
-- A content-free revision lets other clients refresh even after RLS hides the changed book.
create table public.bookshelf_catalog_revision(singleton boolean primary key default true check(singleton),version bigint not null default 0);
insert into public.bookshelf_catalog_revision values(true,0);
alter table public.bookshelf_catalog_revision enable row level security;
revoke all on public.bookshelf_catalog_revision from anon,authenticated;
grant select on public.bookshelf_catalog_revision to authenticated;
create policy bookshelf_catalog_revision_read on public.bookshelf_catalog_revision for select to authenticated using((select public.bookshelf_is_member()));
create function bookshelf_private.bump_catalog_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.bookshelf_catalog_revision set version=version+1 where singleton;return null;end; $$;
revoke all on function bookshelf_private.bump_catalog_revision() from public,anon,authenticated;
create trigger bookshelf_catalog_revision_changed after insert or update or delete on public."книги" for each statement execute function bookshelf_private.bump_catalog_revision();
alter publication supabase_realtime add table public.bookshelf_catalog_revision;
notify pgrst,'reload schema';
commit;
