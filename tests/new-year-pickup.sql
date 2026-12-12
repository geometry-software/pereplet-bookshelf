begin;
insert into auth.users(id,aud,role,email,email_confirmed_at,created_at,updated_at) values('eeeeeee7-cccc-4ddd-8eee-000000000007','authenticated','authenticated','event-pickup-test@example.invalid',now(),now(),now());
insert into public.bookshelf_profiles(user_id,telegram_id,display_name) values('eeeeeee7-cccc-4ddd-8eee-000000000007',91000000000007,'Pickup Test');
update public.bookshelf_profiles set username='test_reader' where user_id::text like 'eeeeeee%' and username is null;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeeee7-cccc-4ddd-8eee-000000000007","role":"authenticated"}',true);
do $$ declare b public."книги";
begin
 begin
  perform public.bookshelf_complete_registration('Pickup Test','new-year-event');
  raise exception 'Event incorrectly accepted as home district' using errcode='23514';
 exception when raise_exception then null; end;
 perform public.bookshelf_complete_registration('Pickup Test','centro');
 select * into b from public.save_bookshelf_book_for_member('eeeeeee8-cccc-4ddd-8eee-000000000008','Event Pickup Test','https://t.me/test_reader','отдам',null,null,'new-year-event','ru');
 if b.district_id<>'new-year-event' or b.district<>'принесу на Новый год' then raise exception 'Event pickup not saved'; end if;
end; $$;
reset role;
rollback;
