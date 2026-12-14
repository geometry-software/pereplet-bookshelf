begin;
alter table public.bookshelf_profiles add column approved_at timestamptz,add column approved_by uuid references public.bookshelf_profiles(user_id) on delete set null,add column role text not null default 'participant' check(role in ('participant','administrator'));
-- Existing completed members keep their access; only new registrations require approval.
update public.bookshelf_profiles set approved_at=registration_completed_at where registration_completed_at is not null;
update public.bookshelf_profiles p set role='administrator' from bookshelf_private.auth_settings s where s.singleton and p.telegram_id=s.admin_telegram_id;
alter table public."книги" add column publication_status text not null default 'published' check(publication_status in ('pre_published','published'));
create index bookshelf_published_recent on public."книги"(publication_status,created_at desc) where deleted_at is null and available;
create function public.bookshelf_is_approved() returns boolean language sql stable security definer set search_path='' as $$
 select public.bookshelf_is_member() and (public.bookshelf_is_admin() or exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and approved_at is not null));
$$;
revoke all on function public.bookshelf_is_approved() from public,anon;
grant execute on function public.bookshelf_is_approved() to authenticated;
create function bookshelf_private.guard_member_approval() returns trigger language plpgsql security definer set search_path='' as $$
begin
 -- Role storage is reserved, but the only administrator remains the configured Telegram identity.
 new.role:=case when exists(select 1 from bookshelf_private.auth_settings where singleton and admin_telegram_id=new.telegram_id) then 'administrator' else 'participant' end;
 if auth.role()='authenticated' and not public.bookshelf_is_admin() then
  if tg_op='INSERT' then new.approved_at:=null;new.approved_by:=null;
  else new.approved_at:=old.approved_at;new.approved_by:=old.approved_by;end if;
 end if;
 if new.role='administrator' and new.registration_completed_at is not null then new.approved_at:=coalesce(new.approved_at,new.registration_completed_at);end if;
 return new;
end; $$;
revoke all on function bookshelf_private.guard_member_approval() from public,anon,authenticated;
create trigger bookshelf_guard_member_approval before insert or update on public.bookshelf_profiles for each row execute function bookshelf_private.guard_member_approval();
create function bookshelf_private.set_book_publication() returns trigger language plpgsql security definer set search_path='' as $$
declare approved timestamptz;
begin
 select approved_at into approved from public.bookshelf_profiles where user_id=new.owner_user_id for share;
 if found then new.publication_status:=case when approved is null then 'pre_published' else 'published' end;
 elsif tg_op='INSERT' then new.publication_status:='pre_published';end if;
 return new;
end; $$;
revoke all on function bookshelf_private.set_book_publication() from public,anon,authenticated;
create trigger bookshelf_set_book_publication before insert or update on public."книги" for each row execute function bookshelf_private.set_book_publication();
create function bookshelf_private.publish_approved_books() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.approved_at is null and new.approved_at is not null then
  update public."книги" set publication_status='published' where owner_user_id=new.user_id and publication_status='pre_published';
  perform bookshelf_private.append_registration_event(new.user_id,'admin_verified');
 end if;
 return null;
end; $$;
revoke all on function bookshelf_private.publish_approved_books() from public,anon,authenticated;
create trigger bookshelf_publish_approved_books after update of approved_at on public.bookshelf_profiles for each row execute function bookshelf_private.publish_approved_books();
create policy bookshelf_publication_visibility on public."книги" as restrictive for select to authenticated using(publication_status='published' or owner_user_id=auth.uid() or public.bookshelf_is_admin());
create or replace function public.bookshelf_can_view_book(p_book_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.bookshelf_is_member() and exists(select 1 from public."книги" b where b.id=p_book_id and b.deleted_at is null and (public.bookshelf_is_admin() or b.owner_user_id=auth.uid() or (b.available and b.publication_status='published')));
$$;
create function public.bookshelf_approve_member(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_profiles;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 select * into result from public.bookshelf_profiles where user_id=p_user_id for update;
 if not found or result.verified_at is null or result.registration_completed_at is null then raise exception 'Completed Telegram profile required';end if;
 if exists(select 1 from public.bookshelf_blocks where user_id=p_user_id) then raise exception 'Restore member before approval';end if;
 update public.bookshelf_profiles set approved_at=clock_timestamp(),approved_by=auth.uid() where user_id=p_user_id and approved_at is null returning * into result;
 if not found then select * into result from public.bookshelf_profiles where user_id=p_user_id;end if;
 return jsonb_build_object('user_id',result.user_id,'approved_at',result.approved_at,'approved_by',result.approved_by,'status','active','timestamp',bookshelf_private.registration_history(result.user_id));
end; $$;
revoke all on function public.bookshelf_approve_member(uuid) from public,anon;
grant execute on function public.bookshelf_approve_member(uuid) to authenticated;
-- Preserve the existing administrator response and enrich its statuses.
alter function public.bookshelf_all_members() rename to members_before_approval;
alter function public.members_before_approval() set schema bookshelf_private;
revoke all on function bookshelf_private.members_before_approval() from public,anon,authenticated;
create function public.bookshelf_all_members() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 result:=bookshelf_private.members_before_approval();
 return jsonb_set(result,'{users}',coalesce((select jsonb_agg(u||jsonb_build_object('approved_at',p.approved_at,'role',p.role,'status',case when u->>'status' in ('blocked','archived') then 'archived' when p.approved_at is not null and p.registration_completed_at is not null then 'active' when p.verified_at is not null then 'telegram_verified' else u->>'status' end)) from jsonb_array_elements(result->'users') u left join public.bookshelf_profiles p on p.user_id=(u->>'user_id')::uuid),'[]'::jsonb));
end; $$;
revoke all on function public.bookshelf_all_members() from public,anon;
grant execute on function public.bookshelf_all_members() to authenticated;
CREATE OR REPLACE FUNCTION public.bookshelf_list_books(p_mine boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.custom_district,b.catalog_number,b.publication_status,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (case when p_mine then b.owner_user_id=auth.uid() else (public.bookshelf_is_admin() or (b.available and b.publication_status='published')) end)
 ) b),'[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.bookshelf_catalog()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.custom_district,b.catalog_number,b.publication_status,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (public.bookshelf_is_admin() or b.owner_user_id=auth.uid() or (b.available and b.publication_status='published'))
 ) b),'[]'::jsonb);
end; $function$
;
revoke all on function public.bookshelf_catalog() from public,anon;grant execute on function public.bookshelf_catalog() to authenticated;
CREATE OR REPLACE FUNCTION public.bookshelf_set_book_like(p_book_id uuid, p_liked boolean, p_comment text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not public.bookshelf_is_approved() then raise exception 'Member approval required' using errcode='42501';end if;
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 if p_liked is null then raise exception 'Like state required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_book_id::text||auth.uid()::text,0));
 if p_liked then insert into public.bookshelf_book_likes(book_id,user_id) values(p_book_id,auth.uid()) on conflict do nothing;
 else delete from public.bookshelf_book_likes where book_id=p_book_id and user_id=auth.uid();end if;
 select jsonb_build_object('likes_count',coalesce(c.likes_count,0),'revision',coalesce(c.revision,0),'liked',exists(select 1 from public.bookshelf_book_likes l where l.book_id=p_book_id and l.user_id=auth.uid())) into result
 from(select p_book_id as book_id)b left join public.bookshelf_book_like_counts c using(book_id);
 return result;
end; $function$
;
CREATE OR REPLACE FUNCTION public.bookshelf_book_likers(p_book_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_approved() then raise exception 'Member approval required' using errcode='42501';end if;
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,'avatar_path',p.avatar_path,'avatar_captured_at',p.avatar_captured_at) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $function$
;
do $$ begin if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_profiles') then alter publication supabase_realtime add table public.bookshelf_profiles;end if;end; $$;

-- Draft titles do not appear in the public activity feed before publication.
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
drop trigger bookshelf_log_book_activity on public."книги";
create trigger bookshelf_log_book_activity after insert or update of deleted_at,publication_status or delete on public."книги" for each row execute function bookshelf_private.log_application_activity();
create or replace function public.bookshelf_member_books(p_user_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.author,b.district_id,b.custom_district,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,b.publication_status,coalesce(b.custom_district,d.title,b.district) district from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 )b),'[]'::jsonb);
end; $$;


create function public.bookshelf_member_count() returns bigint language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 return (select count(distinct coalesce(profile_user_id,auth_user_id)) from public.bookshelf_visitors);
end; $$;
revoke all on function public.bookshelf_member_count() from public,anon;
grant execute on function public.bookshelf_member_count() to authenticated;

notify pgrst,'reload schema';
commit;
