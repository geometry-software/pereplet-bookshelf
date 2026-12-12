begin;
create function public.bookshelf_can_view_book(p_book_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.bookshelf_is_member() and exists(select 1 from public."книги" b where b.id=p_book_id and b.deleted_at is null and (b.available or b.owner_user_id=auth.uid() or public.bookshelf_is_admin()));
$$;
revoke all on function public.bookshelf_can_view_book(uuid) from public,anon;
grant execute on function public.bookshelf_can_view_book(uuid) to authenticated;
create table public.bookshelf_book_likes(
 book_id uuid not null references public."книги"(id) on delete cascade,
 user_id uuid not null references public.bookshelf_profiles(user_id) on delete cascade,
 created_at timestamptz not null default now(),primary key(book_id,user_id)
);
create index bookshelf_book_likes_user_idx on public.bookshelf_book_likes(user_id,book_id);
create table public.bookshelf_book_like_counts(
 book_id uuid primary key references public."книги"(id) on delete cascade,
 likes_count bigint not null default 0 check(likes_count>=0),revision bigint not null default 0,
 last_actor uuid,last_liked boolean
);
alter table public.bookshelf_book_likes enable row level security;
alter table public.bookshelf_book_like_counts enable row level security;
revoke all on public.bookshelf_book_likes,public.bookshelf_book_like_counts from anon,authenticated;
grant select on public.bookshelf_book_likes,public.bookshelf_book_like_counts to authenticated;
create policy bookshelf_book_likes_read on public.bookshelf_book_likes for select to authenticated using(public.bookshelf_can_view_book(book_id));
create policy bookshelf_book_like_counts_read on public.bookshelf_book_like_counts for select to authenticated using(public.bookshelf_can_view_book(book_id));
create function bookshelf_private.update_book_like_count() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into public.bookshelf_book_like_counts as c(book_id,likes_count,revision,last_actor,last_liked) values(new.book_id,1,1,new.user_id,true)
  on conflict(book_id) do update set likes_count=c.likes_count+1,revision=c.revision+1,last_actor=new.user_id,last_liked=true;
  return new;
 end if;
 update public.bookshelf_book_like_counts set likes_count=greatest(0,likes_count-1),revision=revision+1,last_actor=old.user_id,last_liked=false where book_id=old.book_id;
 return old;
end; $$;
revoke all on function bookshelf_private.update_book_like_count() from public,anon,authenticated;
create trigger bookshelf_book_like_count_changed after insert or delete on public.bookshelf_book_likes for each row execute function bookshelf_private.update_book_like_count();
create function public.bookshelf_set_book_like(p_book_id uuid,p_liked boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 if p_liked is null then raise exception 'Like state required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_book_id::text||auth.uid()::text,0));
 if p_liked then insert into public.bookshelf_book_likes(book_id,user_id) values(p_book_id,auth.uid()) on conflict do nothing;
 else delete from public.bookshelf_book_likes where book_id=p_book_id and user_id=auth.uid();end if;
 select jsonb_build_object('likes_count',coalesce(c.likes_count,0),'revision',coalesce(c.revision,0),'liked',exists(select 1 from public.bookshelf_book_likes l where l.book_id=p_book_id and l.user_id=auth.uid())) into result
 from (select p_book_id as book_id) b left join public.bookshelf_book_like_counts c using(book_id);
 return result;
end; $$;
create function public.bookshelf_book_likers(p_book_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $$;
revoke all on function public.bookshelf_set_book_like(uuid,boolean),public.bookshelf_book_likers(uuid) from public,anon;
grant execute on function public.bookshelf_set_book_like(uuid,boolean),public.bookshelf_book_likers(uuid) to authenticated;
create or replace function public.bookshelf_list_books(p_mine boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.catalog_number,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (case when p_mine then b.owner_user_id=auth.uid() else b.available end)
 ) b),'[]'::jsonb);
end; $$;
alter publication supabase_realtime add table public.bookshelf_book_like_counts;
notify pgrst,'reload schema';
commit;
