begin;
-- No existing records change on installation. Books are hidden only by an archive action.
create or replace function public.bookshelf_block_member(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_blocks; removed_books integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if p_user_id=auth.uid() or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=p_user_id)
 then raise exception 'Administrator cannot be blocked' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id)
 then raise exception 'Participant not found';end if;
 insert into public.bookshelf_blocks(user_id,blocked_by) values(p_user_id,auth.uid()) on conflict(user_id) do nothing;
 update public."книги" set available=false where owner_user_id=p_user_id and available is distinct from false;
 get diagnostics removed_books=row_count;
 select * into result from public.bookshelf_blocks where user_id=p_user_id;
 return jsonb_build_object('user_id',result.user_id,'status','blocked','blocked_at',result.blocked_at,'removed_books',removed_books);
end; $$;
revoke all on function public.bookshelf_block_member(uuid) from public,anon;
grant execute on function public.bookshelf_block_member(uuid) to authenticated;
-- bookshelf_archive_member delegates to this function. Restoration intentionally
-- changes only the member's block record and never restores book availability.
notify pgrst,'reload schema';
commit;
