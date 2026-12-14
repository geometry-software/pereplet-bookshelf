begin;
-- A member directory is deliberately separate from the administrator's full records.
create or replace function public.bookshelf_participants() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_approved() then raise exception 'Approved membership required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'user_id',p.user_id,'display_name',p.display_name,'telegram_username',p.telegram_username,
  'telegram_url',p.telegram_url,'district_id',p.district_id,'custom_district',p.custom_district,
  'avatar_path',p.avatar_path,'avatar_captured_at',p.avatar_captured_at)
  order by lower(p.display_name),p.user_id)
 from public.bookshelf_profiles p where p.registration_completed_at is not null
 and (p.approved_at is not null or p.role='administrator') and not public.bookshelf_is_user_blocked(p.user_id)), '[]'::jsonb);
end; $$;
revoke all on function public.bookshelf_participants() from public,anon;
grant execute on function public.bookshelf_participants() to authenticated;
-- Keep the existing self/admin/liker rules and permit directory avatars for approved readers.
create or replace function public.bookshelf_can_view_avatar(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 (storage.foldername(p_path))[1]=auth.uid()::text or public.bookshelf_is_admin() or
 (public.bookshelf_is_member() and exists(select 1 from public.bookshelf_profiles p
  join public.bookshelf_book_likes l on l.user_id=p.user_id
  where p.avatar_path=p_path and public.bookshelf_can_view_book(l.book_id))) or
 (public.bookshelf_is_approved() and exists(select 1 from public.bookshelf_profiles p
  where p.avatar_path=p_path and p.registration_completed_at is not null
  and (p.approved_at is not null or p.role='administrator') and not public.bookshelf_is_user_blocked(p.user_id)))
 );
$$;
notify pgrst,'reload schema';
commit;
