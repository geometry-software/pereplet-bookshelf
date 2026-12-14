begin;
-- Installing this function does not delete any existing member or book.
alter table public.bookshelf_application_events drop constraint bookshelf_application_events_event_type_check;
alter table public.bookshelf_application_events add constraint bookshelf_application_events_event_type_check
 check(event_type in ('book_added','book_deleted','member_added','member_archived','member_restored','member_deleted'));

create or replace function public.bookshelf_delete_member(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 target uuid; account_ids uuid[]; target_name text; actor_name text; deleted_books integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 select p.user_id into target from public.bookshelf_profiles p where p.user_id=p_user_id;
 if target is null then
  select coalesce(v.profile_user_id,v.auth_user_id) into target from public.bookshelf_visitors v where v.auth_user_id=p_user_id;
 end if;
 if target is null then raise exception 'Member not found' using errcode='P0002';end if;

 -- Keep linked visitor identities stable while the canonical profile is removed.
 perform p.user_id from public.bookshelf_profiles p where p.user_id=target for update;
 perform v.auth_user_id from public.bookshelf_visitors v
 where v.auth_user_id=target or v.profile_user_id=target order by v.auth_user_id for update;
 if not exists(select 1 from public.bookshelf_profiles p where p.user_id=target)
  and not exists(select 1 from public.bookshelf_visitors v where v.auth_user_id=target or v.profile_user_id=target)
 then raise exception 'Member not found' using errcode='P0002';end if;
 select array_agg(distinct id) into account_ids from (
  select target as id union all
  select v.auth_user_id from public.bookshelf_visitors v where v.auth_user_id=target or v.profile_user_id=target
 ) identities;
 if auth.uid()=any(account_ids)
  or exists(select 1 from public.bookshelf_admins a where a.user_id=any(account_ids))
  or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s
   on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=any(account_ids))
 then raise exception 'Administrator cannot be deleted' using errcode='42501';end if;

 select p.display_name into target_name from public.bookshelf_profiles p where p.user_id=target;
 select p.display_name into actor_name from public.bookshelf_profiles p where p.user_id=auth.uid();
 -- Delete books first: their owner FKs would otherwise SET NULL and leave orphan books.
 -- Like rows and counters cascade with each book. All publication states are included.
 delete from public."книги" b where b.owner_user_id=any(account_ids);
 get diagnostics deleted_books=row_count;
 -- Remove the profile before blocks cascade, so deletion does not log a restoration.
 delete from public.bookshelf_profiles p where p.user_id=any(account_ids);
 -- Auth cascades remove linked visitor rows, login challenges, identities and sessions.
 -- This is the account-deletion exception to the visitor history's append-only guard.
 delete from auth.users u where u.id=any(account_ids);
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values('member_deleted',auth.uid(),coalesce(actor_name,'Система'),target,coalesce(target_name,'Посетитель'));
 return jsonb_build_object('user_id',target,'deleted',true,'deleted_books',deleted_books);
end; $$;
revoke all on function public.bookshelf_delete_member(uuid) from public,anon;
grant execute on function public.bookshelf_delete_member(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
