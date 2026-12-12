begin;
alter table public.bookshelf_book_likes add column comment text check(comment is null or (char_length(comment)<=500 and comment=btrim(comment)));
create function public.bookshelf_set_book_like(p_book_id uuid,p_liked boolean,p_comment text) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;clean_comment text:=nullif(btrim(p_comment),'');
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 if p_liked is null then raise exception 'Like state required';end if;
 if p_liked and exists(select 1 from public."книги" where id=p_book_id and owner_user_id=auth.uid()) then raise exception 'Cannot like own book' using errcode='42501';end if;
 if char_length(clean_comment)>500 then raise exception 'Comment too long' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_book_id::text||auth.uid()::text,0));
 if p_liked then insert into public.bookshelf_book_likes(book_id,user_id,comment) values(p_book_id,auth.uid(),clean_comment) on conflict(book_id,user_id) do update set comment=excluded.comment;
 else delete from public.bookshelf_book_likes where book_id=p_book_id and user_id=auth.uid();end if;
 select jsonb_build_object('likes_count',coalesce(c.likes_count,0),'revision',coalesce(c.revision,0),'liked',l.user_id is not null,'comment',l.comment) into result
 from (select p_book_id as book_id) b left join public.bookshelf_book_like_counts c using(book_id) left join public.bookshelf_book_likes l on l.book_id=b.book_id and l.user_id=auth.uid();
 return result;
end; $$;
create or replace function public.bookshelf_set_book_like(p_book_id uuid,p_liked boolean) returns jsonb language sql security definer set search_path='' as $$ select public.bookshelf_set_book_like(p_book_id,p_liked,null); $$;
create or replace function public.bookshelf_book_likers(p_book_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,'comment',l.comment) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $$;
revoke all on function public.bookshelf_set_book_like(uuid,boolean,text) from public,anon;
grant execute on function public.bookshelf_set_book_like(uuid,boolean,text) to authenticated;
notify pgrst,'reload schema';
commit;
