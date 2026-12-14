begin;
-- Member additions belong to administrator approval, not self-registration.
create or replace function bookshelf_private.log_application_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();actor_title text;kind text;subject uuid;title text;
begin
 select display_name into actor_title from public.bookshelf_profiles where user_id=actor;
 if tg_table_name='книги' then
  if tg_op='INSERT' and new.publication_status='published' then kind:='book_added';subject:=new.id;title:=new.title;
  elsif tg_op='UPDATE' and old.publication_status='pre_published' and new.publication_status='published' and new.deleted_at is null then
   kind:='book_added';subject:=new.id;title:=new.title;actor:=new.owner_user_id;select display_name into actor_title from public.bookshelf_profiles where user_id=actor;
  elsif tg_op='UPDATE' and old.publication_status='published' and old.deleted_at is null and new.deleted_at is not null then kind:='book_deleted';subject:=new.id;title:=new.title;
  elsif tg_op='DELETE' and old.publication_status='published' and old.deleted_at is null then kind:='book_deleted';subject:=old.id;title:=old.title;
  else return null;end if;
 elsif tg_table_name='bookshelf_profiles' then
  if new.approved_at is null or (tg_op='UPDATE' and old.approved_at is not null) then return null;end if;
  if actor is null or actor=new.user_id or not public.bookshelf_is_admin() then return null;end if;
  kind:='member_added';subject:=new.user_id;title:=new.display_name;
 else
  kind:='member_archived';subject:=new.user_id;
  select display_name into title from public.bookshelf_profiles where user_id=subject;
 end if;
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values(kind,actor,coalesce(actor_title,'Система'),subject,title);
 return null;
end; $$;
drop trigger bookshelf_log_member_activity on public.bookshelf_profiles;
create trigger bookshelf_log_member_activity after insert or update of approved_at on public.bookshelf_profiles for each row execute function bookshelf_private.log_application_activity();
-- Preserve historical audit rows, but omit old self-registration entries from the feed.
create or replace function public.bookshelf_application_activity(p_before_id bigint default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 with page as materialized(
  select * from public.bookshelf_application_events
  where (p_before_id is null or id<p_before_id)
   and (event_type<>'member_added' or (actor_user_id is not null and actor_user_id is distinct from subject_id))
  order by id desc limit 6
 ),shown as(select * from page order by id desc limit 5)
 select jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object('id',id::text,'created_at',created_at,'event_type',event_type,'actor_name',actor_name,'subject_title',subject_title) order by id desc) from shown),'[]'::jsonb),'has_more',(select count(*) from page)>5,'next_cursor',(select min(id)::text from shown)) into result;
 return result;
end; $$;
notify pgrst,'reload schema';
commit;
