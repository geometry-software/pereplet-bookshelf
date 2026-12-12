begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values
('bbbbbb11-cccc-4ddd-8eee-000000000011','authenticated','authenticated','personal-district-one@example.invalid',now(),now(),now()),
('bbbbbb22-cccc-4ddd-8eee-000000000022','authenticated','authenticated','personal-district-two@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('bbbbbb11-cccc-4ddd-8eee-000000000011',94000000000111,'personal_one','Personal One','Personal','One');
select public.bookshelf_register_telegram('bbbbbb22-cccc-4ddd-8eee-000000000022',94000000000222,'personal_two','Personal Two','Personal','Two');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"bbbbbb11-cccc-4ddd-8eee-000000000011","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Personal One','99','Private home A');
select public.bookshelf_save_book('bbbbbb33-cccc-4ddd-8eee-000000000033','Personal pickup',null,'отдам',null,null,'99','ru',null,'Private pickup A');
select public.bookshelf_set_book_like('bbbbbb33-cccc-4ddd-8eee-000000000033',true);
select public.bookshelf_set_book_like('bbbbbb33-cccc-4ddd-8eee-000000000033',false);
do $$ begin
 if not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and district_id='99' and custom_district='Private home A') then raise exception 'Personal home not saved';end if;
 if not exists(select 1 from jsonb_array_elements(public.bookshelf_my_books()) b where b->>'id'='bbbbbb33-cccc-4ddd-8eee-000000000033' and b->>'district_id'='99' and b->>'custom_district'='Private pickup A' and b->>'district'='Private pickup A') then raise exception 'Personal pickup not saved separately';end if;
 if exists(select 1 from public.bookshelf_districts where title like 'Private%') then raise exception 'Personal label was shared in directory';end if;
end; $$;
select set_config('request.jwt.claims','{"sub":"bbbbbb22-cccc-4ddd-8eee-000000000022","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Personal Two','99','Private home B');
select public.bookshelf_save_book('bbbbbb44-cccc-4ddd-8eee-000000000044','Second pickup',null,'отдам',null,null,'99','en',null,'Private pickup B');
select set_config('request.jwt.claims','{"sub":"bbbbbb11-cccc-4ddd-8eee-000000000011","role":"authenticated"}',true);
select public.bookshelf_update_profile('Renamed Personal One','https://t.me/personal_one','99','Updated personal home');
do $$ begin
 if not exists(select 1 from public."книги" where id='bbbbbb33-cccc-4ddd-8eee-000000000033' and owner_name='Renamed Personal One' and district_id='99' and custom_district='Updated personal home') then raise exception 'Profile did not synchronize owned books';end if;
 if not exists(select 1 from public."книги" where id='bbbbbb44-cccc-4ddd-8eee-000000000044' and custom_district='Private pickup B') then raise exception 'Profile changed another owner pickup';end if;
 begin perform public.bookshelf_save_book('bbbbbb55-cccc-4ddd-8eee-000000000055','Missing custom',null,'отдам',null,null,'99','ru',null,null);raise exception 'Missing custom accepted' using errcode='23514';exception when raise_exception then null;end;
 begin perform public.bookshelf_save_book('bbbbbb44-cccc-4ddd-8eee-000000000044','Forbidden',null,'отдам',null,null,'centro','en',null,null);raise exception 'Wrong owner accepted' using errcode='23514';exception when insufficient_privilege then null;end;
end; $$;
select public.bookshelf_update_profile('Renamed Personal One','https://t.me/personal_one','centro',null);
do $$ begin
 if exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and custom_district is not null) then raise exception 'Predefined home retained custom';end if;
 if not exists(select 1 from public."книги" where id='bbbbbb33-cccc-4ddd-8eee-000000000033' and district_id='centro' and custom_district is null and district='Centro') then raise exception 'Predefined home not synchronized';end if;
end; $$;
-- Backward compatibility for the already published client.
select public.bookshelf_resolve_district('Legacy personal label');
select public.bookshelf_update_profile('Renamed Personal One','https://t.me/personal_one','99');
select public.save_bookshelf_book_for_member('bbbbbb66-cccc-4ddd-8eee-000000000066','Legacy personal book',null,'отдам',null,null,'99','ru',null);
do $$ begin
 if not exists(select 1 from public."книги" where id='bbbbbb66-cccc-4ddd-8eee-000000000066' and custom_district='Legacy personal label') then raise exception 'Published client compatibility failed';end if;
end; $$;
reset role;
do $$ begin
 if (select relkind from pg_class where oid='public.bookshelf_districts'::regclass)<>'v' then raise exception 'Districts are still stored as table';end if;
end; $$;
rollback;
select 'Personal districts, independent labels, profile synchronization, self likes and permissions passed; fixtures rolled back' as result;
