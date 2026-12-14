begin;
-- Stable existing IDs keep all saved books and older clients compatible.
create table public.bookshelf_languages(id text primary key,title text not null);
create table public.bookshelf_conditions(id text primary key,title text not null,value jsonb);
insert into public.bookshelf_languages values('ru','рус'),('en','англ'),('pt','порт');
insert into public.bookshelf_conditions values
 ('отдам','отдам',null),
 ('продам','продам','{"id":"price","title":"Укажите стоимость в реалах","unit":"BRL"}'),
 ('одолжу','одолжу','{"id":"loan_term","title":"Укажите срок","optional":true}');
alter table public.bookshelf_languages enable row level security;
alter table public.bookshelf_conditions enable row level security;
revoke all on public.bookshelf_languages,public.bookshelf_conditions from anon,authenticated;
grant select on public.bookshelf_languages,public.bookshelf_conditions to authenticated;
create policy bookshelf_languages_read on public.bookshelf_languages for select to authenticated using(true);
create policy bookshelf_conditions_read on public.bookshelf_conditions for select to authenticated using(true);
alter table public."книги" add constraint bookshelf_book_language_fk foreign key(language) references public.bookshelf_languages(id);
alter table public."книги" add constraint bookshelf_book_condition_fk foreign key(offer_type) references public.bookshelf_conditions(id);
-- Owner labels are always derived from the actual owner's editable club profile.
create function bookshelf_private.book_profile_owner_name() returns trigger language plpgsql security definer set search_path='' as $$
declare profile_name text;
begin
 select display_name into profile_name from public.bookshelf_profiles where user_id=new.owner_user_id;
 if profile_name is not null then new.owner_name:=profile_name;end if;
 return new;
end; $$;
revoke all on function bookshelf_private.book_profile_owner_name() from public,anon,authenticated;
create trigger bookshelf_book_profile_owner_name before insert or update of owner_name,owner_user_id on public."книги" for each row execute function bookshelf_private.book_profile_owner_name();
update public."книги" b set owner_name=p.display_name from public.bookshelf_profiles p where b.owner_user_id=p.user_id and b.owner_name is distinct from p.display_name;
-- Keep the former overload callable, but ignore its obsolete editable owner label.
create or replace function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text,p_author text,p_owner_name text) returns setof public."книги" language sql security definer set search_path='' as $$
 select * from public.save_bookshelf_book_for_member(p_id,p_title,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district_id,p_language,p_author);
$$;
notify pgrst,'reload schema';
commit;
