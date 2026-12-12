begin;
alter table public.bookshelf_profiles add column telegram_first_name text check (char_length(telegram_first_name)<=120);
alter table bookshelf_private.login_challenges add column telegram_first_name text;
-- Existing login records only retained the combined Telegram display name.
update public.bookshelf_profiles p set telegram_first_name=split_part(btrim(c.display_name),' ',1)
from (select distinct on (telegram_id) telegram_id,display_name from bookshelf_private.login_challenges where telegram_id is not null and nullif(btrim(display_name),'') is not null order by telegram_id,created_at desc) c
where p.telegram_id=c.telegram_id;
create function public.bookshelf_bind_login(p_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_code_hash text,p_first_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare accepted boolean;
begin
 accepted:=public.bookshelf_bind_login(p_id,p_telegram_id,p_username,p_display_name,p_code_hash);
 if accepted then update bookshelf_private.login_challenges set telegram_first_name=left(p_first_name,120) where id=p_id; end if;
 return accepted;
end; $$;
create function public.bookshelf_login_first_name(p_id uuid) returns text language sql stable security definer set search_path='' as $$
 select telegram_first_name from bookshelf_private.login_challenges where id=p_id and consumed_at is not null;
$$;
create function public.bookshelf_register_telegram(p_user_id uuid,p_telegram_id bigint,p_username text,p_display_name text,p_first_name text) returns uuid language plpgsql security definer set search_path='' as $$
declare actual_id uuid;
begin
 actual_id:=public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name);
 update public.bookshelf_profiles set telegram_first_name=coalesce(nullif(left(p_first_name,120),''),telegram_first_name) where user_id=actual_id;
 return actual_id;
end; $$;
revoke all on function public.bookshelf_bind_login(uuid,bigint,text,text,text,text),public.bookshelf_login_first_name(uuid),public.bookshelf_register_telegram(uuid,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.bookshelf_bind_login(uuid,bigint,text,text,text,text),public.bookshelf_login_first_name(uuid),public.bookshelf_register_telegram(uuid,bigint,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
