begin;
update public.bookshelf_languages set title=case id when 'ru' then 'русский' when 'en' then 'английский' when 'pt' then 'португальский' end where id in ('ru','en','pt');
commit;
