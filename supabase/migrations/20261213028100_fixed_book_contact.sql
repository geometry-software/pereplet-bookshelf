begin;
create function bookshelf_private.book_profile_contact() returns trigger language plpgsql security definer set search_path='' as $$
declare contact text;
begin
 select telegram_url into contact from public.bookshelf_profiles where user_id=new.owner_user_id;
 if contact is not null then new.telegram_url:=contact;end if;
 return new;
end; $$;
revoke all on function bookshelf_private.book_profile_contact() from public,anon,authenticated;
create trigger bookshelf_book_profile_contact before insert or update of telegram_url,owner_user_id on public."книги" for each row execute function bookshelf_private.book_profile_contact();
commit;
