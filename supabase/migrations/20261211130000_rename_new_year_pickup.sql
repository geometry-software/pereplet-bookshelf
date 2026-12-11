begin;
update public.bookshelf_districts
set title = 'принесу на Новый год', legacy_name = 'принесу на Новый год'
where id = 'new-year-event';
update public."книги"
set district = 'принесу на Новый год'
where district_id = 'new-year-event';
commit;
