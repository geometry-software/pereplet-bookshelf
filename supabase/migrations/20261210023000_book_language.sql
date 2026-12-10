begin;
alter table public."книги" add column language text check (language in ('ru', 'en', 'pt'));
-- Older entries have no inferred language. Existing callers preserve it when editing.
create function public.save_bookshelf_book(
  p_id uuid, p_edit_key text, p_title text, p_owner_name text,
  p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text
) returns setof public."книги"
language plpgsql security definer set search_path = '' as $function$
declare
  key_hash text;
begin
  if p_id is null or p_edit_key is null or p_edit_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid book edit key' using errcode = '42501';
  end if;
  if p_title is null or p_owner_name is null or p_telegram_url is null or p_offer_type is null then
    raise exception 'Required book details missing' using errcode = '23514';
  end if;
  key_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_edit_key, 'UTF8')), 'hex');
  return query
    insert into public."книги" as book
      (id, title, owner_name, telegram_url, offer_type, price, loan_term, edit_key_hash, district, language)
    values
      (p_id, p_title, p_owner_name, p_telegram_url, p_offer_type, p_price, p_loan_term, key_hash, p_district, p_language)
    on conflict (id) do update set
      title = excluded.title,
      owner_name = excluded.owner_name,
      telegram_url = excluded.telegram_url,
      offer_type = excluded.offer_type,
      price = excluded.price,
      loan_term = excluded.loan_term,
      district = coalesce(excluded.district, book.district),
      language = coalesce(excluded.language, book.language)
    where book.edit_key_hash = excluded.edit_key_hash and book.deleted_at is null
    returning book.*;
  if not found then
    raise exception 'This browser cannot edit this book' using errcode = '42501';
  end if;
end;
$function$;


revoke all on function public.save_bookshelf_book(uuid, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.save_bookshelf_book(uuid, text, text, text, text, text, text, text, text, text) to anon, authenticated;
create or replace function public.save_bookshelf_book(
  p_id uuid, p_edit_key text, p_title text, p_owner_name text,
  p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text
) returns setof public."книги"
language sql security invoker set search_path = '' as $function$
  select * from public.save_bookshelf_book(p_id, p_edit_key, p_title, p_owner_name,
    p_telegram_url, p_offer_type, p_price, p_loan_term, p_district, null::text);
$function$;
commit;
