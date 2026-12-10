begin;
-- Existing rows keep NULL contact/offer details; new wizard entries provide them together.
alter table public."книги"
  add column if not exists offer_type text check (offer_type in ('отдам', 'продам', 'одолжу')),
  add column if not exists owner_name text check (char_length(btrim(owner_name)) between 1 and 120),
  add column if not exists telegram_url text check (char_length(telegram_url) between 1 and 300),
  add column if not exists price text check (char_length(btrim(price)) between 1 and 80),
  add column if not exists loan_term text check (char_length(btrim(loan_term)) between 1 and 120);
alter table public."книги" add constraint books_offer_details_valid check (
  offer_type is null or (
    owner_name is not null and telegram_url is not null and (
      (offer_type = 'отдам' and price is null and loan_term is null) or
      (offer_type = 'продам' and price is not null and loan_term is null) or
      (offer_type = 'одолжу' and price is null and loan_term is not null)
    )
  )
);
grant insert (offer_type, owner_name, telegram_url, price, loan_term)
  on public."книги" to anon, authenticated;
commit;
