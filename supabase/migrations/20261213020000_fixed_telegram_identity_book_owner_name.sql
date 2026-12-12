begin;
-- Telegram identity is captured once; display_name is the editable club name.
create function bookshelf_private.preserve_telegram_identity() returns trigger language plpgsql set search_path='' as $$
begin
 if nullif(old.telegram_first_name,'') is not null then
  new.telegram_first_name:=old.telegram_first_name;new.telegram_last_name:=old.telegram_last_name;
 end if;
 return new;
end; $$;
revoke all on function bookshelf_private.preserve_telegram_identity() from public,anon,authenticated;
create trigger bookshelf_preserve_telegram_identity before update of telegram_first_name,telegram_last_name on public.bookshelf_profiles for each row execute function bookshelf_private.preserve_telegram_identity();
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_first_name text,p_last_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_id uuid; settings bookshelf_private.auth_settings%rowtype; initial_name text;
begin
 initial_name:=left(coalesce(nullif(btrim(p_display_name),''),nullif(btrim(concat_ws(' ',p_first_name,p_last_name)),''),'читатель'),120);
 insert into public.bookshelf_profiles as profile(user_id,telegram_id,username,display_name,telegram_first_name,telegram_last_name)
 values(p_user_id,p_telegram_id,p_username,initial_name,nullif(left(p_first_name,120),''),nullif(left(p_last_name,120),''))
 on conflict(telegram_id) do update set username=excluded.username,last_login_at=now(),
 telegram_first_name=coalesce(nullif(profile.telegram_first_name,''),excluded.telegram_first_name),
 telegram_last_name=case when nullif(profile.telegram_first_name,'') is null then excluded.telegram_last_name else profile.telegram_last_name end
 returning user_id into actual_id;
 select * into settings from bookshelf_private.auth_settings where singleton for update;
 if settings.admin_telegram_id=p_telegram_id then insert into public.bookshelf_admins(user_id) values(actual_id) on conflict do nothing;
 else delete from public.bookshelf_admins where user_id=actual_id;end if;
 return actual_id;
end; $$;
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_first_name text) returns uuid language sql security definer set search_path='' as $$
 select public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name,p_first_name,null);
$$;
create or replace function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text) returns uuid language sql security definer set search_path='' as $$
 select public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name,null,null);
$$;
revoke all on function public.bookshelf_register_telegram(uuid,bigint,text,text),public.bookshelf_register_telegram(uuid,bigint,text,text,text),public.bookshelf_register_telegram(uuid,bigint,text,text,text,text) from public,anon,authenticated;
grant execute on function public.bookshelf_register_telegram(uuid,bigint,text,text),public.bookshelf_register_telegram(uuid,bigint,text,text,text),public.bookshelf_register_telegram(uuid,bigint,text,text,text,text) to service_role;
create function public.save_bookshelf_book_for_member(p_id uuid,p_title text,p_telegram_url text,p_offer_type text,p_price text,p_loan_term text,p_district_id text,p_language text,p_author text,p_owner_name text) returns setof public."книги" language plpgsql security definer set search_path='' as $$
declare saved public."книги";
begin
 if p_owner_name is null or char_length(btrim(p_owner_name)) not between 1 and 120 then raise exception 'Owner name required';end if;
 select * into saved from public.save_bookshelf_book_for_member(p_id,p_title,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district_id,p_language,p_author);
 return query update public."книги" b set owner_name=btrim(p_owner_name) where b.id=saved.id returning b.*;
end; $$;
revoke all on function public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text,text,text) from public,anon;
grant execute on function public.save_bookshelf_book_for_member(uuid,text,text,text,text,text,text,text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
