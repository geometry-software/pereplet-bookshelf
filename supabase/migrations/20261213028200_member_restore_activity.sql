begin;
alter table public.bookshelf_application_events drop constraint bookshelf_application_events_event_type_check;
alter table public.bookshelf_application_events add constraint bookshelf_application_events_event_type_check check(event_type in ('book_added','book_deleted','member_added','member_archived','member_restored'));
create function bookshelf_private.log_member_restore() returns trigger language plpgsql security definer set search_path='' as $$
declare actor_title text;subject_title text;
begin
 select display_name into actor_title from public.bookshelf_profiles where user_id=auth.uid();
 select display_name into subject_title from public.bookshelf_profiles where user_id=old.user_id;
 -- Cascaded deletion of an account is not a restoration.
 if subject_title is null then return null;end if;
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values('member_restored',auth.uid(),coalesce(actor_title,'Система'),old.user_id,subject_title);
 return null;
end; $$;
revoke all on function bookshelf_private.log_member_restore() from public,anon,authenticated;
create trigger bookshelf_log_restore_activity after delete on public.bookshelf_blocks for each row execute function bookshelf_private.log_member_restore();
notify pgrst,'reload schema';
commit;
