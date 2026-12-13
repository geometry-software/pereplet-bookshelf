begin;
-- This installs an explicit administrator action. It does not change any book on migration.
create function public.bookshelf_reset_event_districts() returns jsonb
language plpgsql security definer set search_path='' as $$
declare changed integer;remaining integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 -- Keep each home district stable while its books are updated, in a consistent order.
 perform p.user_id from public.bookshelf_profiles p
 where exists(select 1 from public."книги" b where b.owner_user_id=p.user_id and b.district_id='new-year-event' and b.deleted_at is null)
 order by p.user_id for share;
 update public."книги" b set district_id=p.district_id,
  custom_district=case when p.district_id='99' then p.custom_district else null end
 from public.bookshelf_profiles p
 where b.owner_user_id=p.user_id and b.district_id='new-year-event' and b.deleted_at is null
  and p.district_id is not null and p.district_id<>'new-year-event'
  and exists(select 1 from public.bookshelf_districts d where d.id=p.district_id and d.kind='district')
  and (p.district_id<>'99' or nullif(btrim(p.custom_district),'') is not null);
 get diagnostics changed=row_count;
 select count(*) into remaining from public."книги" where district_id='new-year-event' and deleted_at is null;
 return jsonb_build_object('updated',changed,'skipped',remaining);
end; $$;
revoke all on function public.bookshelf_reset_event_districts() from public,anon;
grant execute on function public.bookshelf_reset_event_districts() to authenticated;
notify pgrst,'reload schema';
commit;
