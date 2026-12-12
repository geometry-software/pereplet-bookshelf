-- Test real permissions and counts without retaining any fixture or activity.
begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('cccccca1-cccc-4ddd-8eee-0000000000a1','authenticated','authenticated','likes-owner-test@example.invalid',now(),now(),now()),
('cccccca2-cccc-4ddd-8eee-0000000000a2','authenticated','authenticated','likes-reader-test@example.invalid',now(),now(),now()),
('cccccca4-cccc-4ddd-8eee-0000000000a4','authenticated','authenticated','likes-reader-two-test@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('cccccca1-cccc-4ddd-8eee-0000000000a1',93000000000101,'likes_owner_test','Likes Owner','Likes','Owner');
select public.bookshelf_register_telegram('cccccca2-cccc-4ddd-8eee-0000000000a2',93000000000102,'likes_reader_test','Likes Reader','Likes','Reader');
select public.bookshelf_register_telegram('cccccca4-cccc-4ddd-8eee-0000000000a4',93000000000104,'likes_reader_two_test','Likes Reader 2','Likes','Reader 2');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"cccccca1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Likes Owner','centro');
select public.save_bookshelf_book_for_member('cccccca3-cccc-4ddd-8eee-0000000000a3','Book likes test',null,'отдам',null,null,'centro','ru',null);
select set_config('test.catalog_revision',(select version::text from public.bookshelf_catalog_revision where singleton),true);
do $$ begin
 begin perform public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true);raise exception 'Owner liked own book through old API' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true,'Comment');raise exception 'Owner liked own book through new API' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"cccccca2-cccc-4ddd-8eee-0000000000a2","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Likes Reader','centro');
select public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true,'  A thoughtful comment  ');
select public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true,'A thoughtful comment');
do $$ declare state jsonb;begin
 select b into state from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'id'='cccccca3-cccc-4ddd-8eee-0000000000a3';
 if (state->>'likes_count')::int<>1 or (state->>'liked_by_me')::boolean is not true then raise exception 'Initial or idempotent like failed';end if;
 begin insert into public.bookshelf_book_likes(book_id,user_id) values('cccccca3-cccc-4ddd-8eee-0000000000a3','cccccca2-cccc-4ddd-8eee-0000000000a2');raise exception 'Client can impersonate another liker' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select set_config('request.jwt.claims','{"sub":"cccccca4-cccc-4ddd-8eee-0000000000a4","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Likes Reader 2','centro');
select public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true);
do $$ declare people jsonb;begin
 people:=public.bookshelf_book_likers('cccccca3-cccc-4ddd-8eee-0000000000a3');
 if jsonb_array_length(people)<>2 or people->0->>'display_name'<>'Likes Reader' then raise exception 'Liker list incomplete or not sorted';end if;
 if people->0->>'comment'<>'A thoughtful comment' then raise exception 'Comment was not trimmed or returned';end if;
 if people->0 ? 'telegram_id' or people->0 ? 'telegram_url' then raise exception 'Liker list leaks unrelated profile details';end if;
end; $$;
select public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',false);
select public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',false);
do $$ declare state jsonb;begin
 select b into state from jsonb_array_elements(public.bookshelf_all_books()) b where b->>'id'='cccccca3-cccc-4ddd-8eee-0000000000a3';
 if (state->>'likes_count')::int<>1 or (state->>'liked_by_me')::boolean is not false then raise exception 'Unlike changed another reader like';end if;
 if (select version::text from public.bookshelf_catalog_revision where singleton)<>current_setting('test.catalog_revision') then raise exception 'Likes invalidated the catalog';end if;
end; $$;
reset role;
insert into public.bookshelf_blocks(user_id) values('cccccca4-cccc-4ddd-8eee-0000000000a4');
set local role authenticated;
do $$ begin
 begin perform public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true);raise exception 'Blocked reader liked a book' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
reset role;
delete from public.bookshelf_blocks where user_id='cccccca4-cccc-4ddd-8eee-0000000000a4';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"cccccca1-cccc-4ddd-8eee-0000000000a1","role":"authenticated"}',true);
select public.bookshelf_set_book_on_shelf('cccccca3-cccc-4ddd-8eee-0000000000a3',false);
select set_config('request.jwt.claims','{"sub":"cccccca4-cccc-4ddd-8eee-0000000000a4","role":"authenticated"}',true);
do $$ begin
 begin perform public.bookshelf_set_book_like('cccccca3-cccc-4ddd-8eee-0000000000a3',true);raise exception 'Reader liked an inaccessible book' using errcode='23514';exception when insufficient_privilege then null;end;
 begin perform public.bookshelf_book_likers('cccccca3-cccc-4ddd-8eee-0000000000a3');raise exception 'Reader listed likes of hidden book' using errcode='23514';exception when insufficient_privilege then null;end;
 if exists(select 1 from public.bookshelf_book_like_counts where book_id='cccccca3-cccc-4ddd-8eee-0000000000a3') then raise exception 'RLS leaked hidden book likes';end if;
end; $$;
reset role;
delete from public.bookshelf_profiles where user_id='cccccca2-cccc-4ddd-8eee-0000000000a2';
do $$ begin
 if (select likes_count from public.bookshelf_book_like_counts where book_id='cccccca3-cccc-4ddd-8eee-0000000000a3')<>0 then raise exception 'Profile cascade did not remove like';end if;
end; $$;
delete from public."книги" where id='cccccca3-cccc-4ddd-8eee-0000000000a3';
rollback;
select 'Idempotent likes, unlike, counts, liker list, RLS, blocks and cascades passed; all fixtures rolled back' as result;
