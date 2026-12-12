begin;
create function public.bookshelf_unblock_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare registration timestamptz; verified timestamptz; requested timestamptz;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id) then raise exception 'Participant not found';end if;
 delete from public.bookshelf_blocks where user_id=p_user_id;
 select registration_completed_at,verified_at into registration,verified from public.bookshelf_profiles where user_id=p_user_id;
 select max(telegram_requested_at) into requested from public.bookshelf_visitors where coalesce(profile_user_id,auth_user_id)=p_user_id;
 return jsonb_build_object('user_id',p_user_id,'blocked_at',null,'status',case when registration is not null then 'registered' when verified is not null or requested is not null then 'telegram_started' else 'visitor' end);
end; $$;
revoke all on function public.bookshelf_unblock_member(uuid) from public,anon;
grant execute on function public.bookshelf_unblock_member(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
