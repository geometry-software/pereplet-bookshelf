-- Verify the canonical ID/title contract and all its links without persisting fixtures.
begin;
do $$ begin
 if exists(select 1 from public.bookshelf_districts where kind='district' and title ~ '[А-Яа-я]') then raise exception 'Russian district title remains';end if;
 if (select title from public.bookshelf_districts where id='rio-tavares')<>'Rio Tavares' then raise exception 'Portuguese title missing';end if;
 if exists(select 1 from public."книги" b join public.bookshelf_districts d on d.id=b.district_id where b.district is distinct from d.title) then raise exception 'Existing book label not synchronized';end if;
end; $$;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeee81-cccc-4ddd-8eee-000000000081','authenticated','authenticated','district-contract@example.invalid',now(),now(),now());
select public.bookshelf_register_telegram('eeeeee81-cccc-4ddd-8eee-000000000081',91000000000081,'district_contract','Reader','Reader');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee81-cccc-4ddd-8eee-000000000081","role":"authenticated"}',true);
select public.bookshelf_complete_registration('Reader','centro');
select public.save_bookshelf_book_for_member('eeeeee82-cccc-4ddd-8eee-000000000082','District contract',null,'отдам',null,null,'campeche','ru');
do $$ declare selected_id text; duplicate_id text;
begin
 if (select district_id from public.bookshelf_profiles where user_id=auth.uid())<>'centro' then raise exception 'Registration did not store ID';end if;
 if not exists(select 1 from public."книги" where id='eeeeee82-cccc-4ddd-8eee-000000000082' and district_id='campeche' and district='Campeche') then raise exception 'Book did not use ID and canonical Portuguese title';end if;
 selected_id:=public.bookshelf_resolve_district('  Bairro Teste Contrato  ');
 duplicate_id:=public.bookshelf_resolve_district('Bairro Teste Contrato');
 if selected_id<>duplicate_id then raise exception 'Custom district duplicated';end if;
 if not exists(select 1 from public.bookshelf_districts where id=selected_id and title='Bairro Teste Contrato') then raise exception 'Custom title not saved';end if;
 perform public.save_bookshelf_book_for_member('eeeeee82-cccc-4ddd-8eee-000000000082','District contract',null,'отдам',null,null,selected_id,'ru');
 perform public.bookshelf_update_profile('Reader','https://t.me/district_contract',selected_id);
end; $$;
reset role;
do $$ declare selected_id text;
begin
 select district_id into selected_id from public.bookshelf_profiles where user_id='eeeeee81-cccc-4ddd-8eee-000000000081';
 update public.bookshelf_districts set title='Bairro Atualizado Contrato' where id=selected_id;
 if not exists(select 1 from public."книги" where id='eeeeee82-cccc-4ddd-8eee-000000000082' and district_id=selected_id and district='Bairro Atualizado Contrato') then raise exception 'Renaming broke ID links or left a stale label';end if;
end; $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',(select user_id from public.bookshelf_admins limit 1),'role','authenticated')::text,true);
set local role authenticated;
do $$ declare users jsonb; books jsonb;
begin
 users:=public.bookshelf_all_members();books:=public.bookshelf_member_books('eeeeee81-cccc-4ddd-8eee-000000000081');
 if not exists(select 1 from jsonb_array_elements(users->'users') u where u->>'user_id'='eeeeee81-cccc-4ddd-8eee-000000000081' and u->>'district'='Bairro Atualizado Contrato' and u->>'district_id' is not null) then raise exception 'Member district not resolved by ID';end if;
 if books->0->>'district'<>'Bairro Atualizado Contrato' or books->0->>'district_id' is null then raise exception 'Member book district not resolved by ID';end if;
end; $$;
reset role;
rollback;
select 'District IDs, Portuguese titles, registration, editing and label synchronization verified; fixtures rolled back' as result;
