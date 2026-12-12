begin;
alter table public."книги" add column author text check(author is null or char_length(btrim(author)) between 1 and 160);
create function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text,p_author text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare saved public."книги";
begin
 if p_author is not null and char_length(btrim(p_author))>160 then raise exception 'Author too long';end if;
 select * into saved from public.save_bookshelf_book_for_member(p_id,p_title,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district_id,p_language);
 if saved.id is null then raise exception 'Book not saved';end if;
 return query update public."книги" b set author=nullif(btrim(p_author),'') where b.id=saved.id returning b.*;
end; $$;
revoke all on function public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text,text) to authenticated;
create or replace function public.bookshelf_member_books(p_user_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.author,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,coalesce(d.legacy_name,b.district) as district
 from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 ) b),'[]'::jsonb);
end; $$;
notify pgrst,'reload schema';
commit;
