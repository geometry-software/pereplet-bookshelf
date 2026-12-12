begin;
alter table public.bookshelf_profiles add column avatar_path text check(avatar_path is null or avatar_path ~ ('^'||user_id::text||'/avatar\.(jpg|png|webp)$')),add column avatar_captured_at timestamptz;
create function bookshelf_private.preserve_avatar() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  if auth.role()='authenticated' then new.avatar_path:=null;new.avatar_captured_at:=null;end if;
 elsif old.avatar_captured_at is not null or auth.role()='authenticated' then new.avatar_path:=old.avatar_path;new.avatar_captured_at:=old.avatar_captured_at;
 end if;
 return new;
end; $$;
revoke all on function bookshelf_private.preserve_avatar() from public,anon,authenticated;
create trigger bookshelf_preserve_avatar before insert or update of avatar_path,avatar_captured_at on public.bookshelf_profiles for each row execute function bookshelf_private.preserve_avatar();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('bookshelf-avatars','bookshelf-avatars',false,2097152,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy bookshelf_avatar_read on storage.objects for select to authenticated using(bucket_id='bookshelf-avatars' and ((storage.foldername(name))[1]=auth.uid()::text or public.bookshelf_is_admin()));
create table public.bookshelf_application_events(
 id bigint generated always as identity primary key,created_at timestamptz not null default clock_timestamp(),
 event_type text not null check(event_type in ('book_added','book_deleted','member_added','member_archived')),
 actor_user_id uuid references public.bookshelf_profiles(user_id) on delete set null,
 actor_name text not null,subject_id uuid,subject_title text
);
create index bookshelf_application_events_recent on public.bookshelf_application_events(id desc);
alter table public.bookshelf_application_events enable row level security;
revoke all on public.bookshelf_application_events from public,anon,authenticated;
grant select on public.bookshelf_application_events to authenticated;
create policy bookshelf_application_events_read on public.bookshelf_application_events for select to authenticated using((select public.bookshelf_is_member()));
create function bookshelf_private.log_application_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();actor_title text;kind text;subject uuid;title text;
begin
 select display_name into actor_title from public.bookshelf_profiles where user_id=actor;
 if tg_table_name='книги' then
  if tg_op='INSERT' then kind:='book_added';subject:=new.id;title:=new.title;
  elsif tg_op='UPDATE' and old.deleted_at is null and new.deleted_at is not null then kind:='book_deleted';subject:=new.id;title:=new.title;
  elsif tg_op='DELETE' and old.deleted_at is null then kind:='book_deleted';subject:=old.id;title:=old.title;
  else return null;end if;
 elsif tg_table_name='bookshelf_profiles' then
  if new.registration_completed_at is null or (tg_op='UPDATE' and old.registration_completed_at is not null) then return null;end if;
  kind:='member_added';subject:=new.user_id;title:=new.display_name;
  actor:=coalesce(actor,new.user_id);actor_title:=coalesce(actor_title,new.display_name);
 else
  kind:='member_archived';subject:=new.user_id;
  select display_name into title from public.bookshelf_profiles where user_id=subject;
 end if;
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values(kind,actor,coalesce(actor_title,'Система'),subject,title);
 return null;
end; $$;
revoke all on function bookshelf_private.log_application_activity() from public,anon,authenticated;
create trigger bookshelf_log_book_activity after insert or update of deleted_at or delete on public."книги" for each row execute function bookshelf_private.log_application_activity();
create trigger bookshelf_log_member_activity after insert or update of registration_completed_at on public.bookshelf_profiles for each row execute function bookshelf_private.log_application_activity();
create trigger bookshelf_log_archive_activity after insert on public.bookshelf_blocks for each row execute function bookshelf_private.log_application_activity();
create function public.bookshelf_application_activity(p_before_id bigint default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 with page as materialized(select * from public.bookshelf_application_events where p_before_id is null or id<p_before_id order by id desc limit 6),shown as(select * from page order by id desc limit 5)
 select jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object('id',id::text,'created_at',created_at,'event_type',event_type,'actor_name',actor_name,'subject_title',subject_title) order by id desc) from shown),'[]'::jsonb),'has_more',(select count(*) from page)>5,'next_cursor',(select min(id)::text from shown)) into result;
 return result;
end; $$;
create function public.bookshelf_delete_book(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 delete from public."книги" b where b.id=p_id and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin());
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $$;
create function public.bookshelf_archive_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin result:=public.bookshelf_block_member(p_user_id);return result||jsonb_build_object('status','archived','archived_at',result->'blocked_at');end; $$;
create function public.bookshelf_restore_member(p_user_id uuid) returns jsonb language sql security definer set search_path='' as $$ select public.bookshelf_unblock_member(p_user_id); $$;
revoke all on function public.bookshelf_application_activity(bigint),public.bookshelf_delete_book(uuid),public.bookshelf_archive_member(uuid),public.bookshelf_restore_member(uuid) from public,anon;
grant execute on function public.bookshelf_application_activity(bigint),public.bookshelf_delete_book(uuid),public.bookshelf_archive_member(uuid),public.bookshelf_restore_member(uuid) to authenticated;
alter publication supabase_realtime add table public.bookshelf_application_events;
notify pgrst,'reload schema';
commit;
