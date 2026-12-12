begin;
alter table public.bookshelf_profiles add column telegram_username text check(telegram_username is null or telegram_username ~ '^[A-Za-z0-9_]{1,64}$');
update public.bookshelf_profiles set telegram_username=username where username ~ '^[A-Za-z0-9_]{1,64}$';
update public.bookshelf_profiles set telegram_url='https://t.me/'||telegram_username where telegram_username is not null and telegram_url is distinct from 'https://t.me/'||telegram_username;
update public."книги" b set telegram_url=p.telegram_url from public.bookshelf_profiles p where b.owner_user_id=p.user_id and p.telegram_username is not null and b.telegram_url is distinct from p.telegram_url;
create function bookshelf_private.freeze_telegram_account() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' and old.telegram_username is not null then
  new.telegram_username:=old.telegram_username;new.username:=old.telegram_username;new.telegram_url:='https://t.me/'||old.telegram_username;
 else
  new.telegram_username:=case when new.username ~ '^[A-Za-z0-9_]{1,64}$' then new.username else null end;
  if new.telegram_username is not null then new.telegram_url:='https://t.me/'||new.telegram_username;end if;
 end if;
 return new;
end; $$;
revoke all on function bookshelf_private.freeze_telegram_account() from public,anon,authenticated;
create trigger bookshelf_freeze_telegram_account before insert or update of username,telegram_username,telegram_url on public.bookshelf_profiles for each row execute function bookshelf_private.freeze_telegram_account();
create function public.bookshelf_update_member_profile(p_name text,p_district_id text,p_custom_district text) returns public.bookshelf_profiles language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'Name required';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and custom_name is null) then raise exception 'Home district required';end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),district_id=p_district_id,custom_district=custom_name where user_id=auth.uid() returning * into result;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 update public."книги" set owner_name=result.display_name,telegram_url=result.telegram_url,district_id=result.district_id,custom_district=result.custom_district where owner_user_id=auth.uid();
 return result;
end; $$;
revoke all on function public.bookshelf_update_member_profile(text,text,text) from public,anon;
grant execute on function public.bookshelf_update_member_profile(text,text,text) to authenticated;
create function public.bookshelf_can_view_avatar(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 (storage.foldername(p_path))[1]=auth.uid()::text or public.bookshelf_is_admin() or
 (public.bookshelf_is_member() and exists(select 1 from public.bookshelf_profiles p join public.bookshelf_book_likes l on l.user_id=p.user_id where p.avatar_path=p_path and public.bookshelf_can_view_book(l.book_id)))
 );
$$;
revoke all on function public.bookshelf_can_view_avatar(text) from public,anon;
grant execute on function public.bookshelf_can_view_avatar(text) to authenticated;
alter policy bookshelf_avatar_read on storage.objects using(bucket_id='bookshelf-avatars' and public.bookshelf_can_view_avatar(name));
alter policy bookshelf_avatar_authenticated_read_guard on storage.objects using(bucket_id<>'bookshelf-avatars' or public.bookshelf_can_view_avatar(name));
create or replace function public.bookshelf_book_likers(p_book_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,'avatar_path',p.avatar_path,'avatar_captured_at',p.avatar_captured_at) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $$;
notify pgrst,'reload schema';
commit;
