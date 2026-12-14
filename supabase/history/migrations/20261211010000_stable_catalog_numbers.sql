begin;
create sequence public.bookshelf_catalog_number_seq;
alter table public."книги" add column catalog_number bigint;
-- Preserve the current visible catalog's 1..N labels, from oldest to newest.
with numbered as (
 select id,row_number() over(order by created_at,id) as number from public."книги" where deleted_at is null
) update public."книги" b set catalog_number=n.number from numbered n where b.id=n.id;
select setval('public.bookshelf_catalog_number_seq',greatest(coalesce(max(catalog_number),0),1),max(catalog_number) is not null) from public."книги";
alter table public."книги" alter column catalog_number set default nextval('public.bookshelf_catalog_number_seq');
alter sequence public.bookshelf_catalog_number_seq owned by public."книги".catalog_number;
alter table public."книги" add constraint books_catalog_number_unique unique(catalog_number),add constraint books_catalog_number_positive check(catalog_number>0),add constraint books_catalog_number_visible check(deleted_at is not null or catalog_number is not null);
revoke all on sequence public.bookshelf_catalog_number_seq from public,anon,authenticated;
create or replace function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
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
 return query insert into public."книги" as b(id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,language,catalog_number)
 values(p_id,btrim(p_title),auth.uid(),member_owner_name,p_telegram_url,p_offer_type,p_price,p_loan_term,district_name,p_district_id,p_language,coalesce(old_book.catalog_number,nextval('public.bookshelf_catalog_number_seq')))
 on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,district_id=excluded.district_id,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
end; $$;
notify pgrst,'reload schema';
commit;
