begin;
-- Keep all existing records valid; a loan may now have no fixed return period.
alter table public."книги" drop constraint books_offer_details_valid;
alter table public."книги" add constraint books_offer_details_valid check (
 offer_type is null or (
  owner_name is not null and telegram_url is not null and (
   (offer_type='отдам' and price is null and loan_term is null) or
   (offer_type='продам' and price is not null and loan_term is null) or
   (offer_type='одолжу' and price is null)
  )
 )
);
commit;
