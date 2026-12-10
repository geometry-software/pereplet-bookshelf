begin;
alter table public.bookshelf_districts add column kind text not null default 'district' check (kind in ('district','event'));
insert into public.bookshelf_districts(id,title,legacy_name,kind) values('new-year-event','ОТДАМ НА НОВОМ ГОДУ','ОТДАМ НА НОВОМ ГОДУ','event');
-- Event pickup is available for books; home registration still requires a district.
create or replace function public.bookshelf_complete_registration(p_name text,p_district_id text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 or not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') then raise exception 'Name and district required'; end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),district_id=p_district_id,registration_completed_at=now() where user_id=auth.uid() and registration_completed_at is null returning * into result;
 if result.user_id is null then select * into result from public.bookshelf_profiles where user_id=auth.uid(); end if;
 if result.user_id is null then raise exception 'Verified profile required' using errcode='42501'; end if;
 return result;
end; $$;
commit;
