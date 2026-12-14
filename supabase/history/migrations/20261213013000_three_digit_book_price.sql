begin;
create or replace function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare member_owner_name text; district_name text; old_book public."книги"; member_telegram text;
begin
 if p_offer_type='продам' and (p_price is null or p_price !~ '^[0-9]{1,3}$') then raise exception 'Price must contain one to three digits';end if;
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select legacy_name into district_name from public.bookshelf_districts where id=p_district_id;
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
notify pgrst,'reload schema';
commit;
