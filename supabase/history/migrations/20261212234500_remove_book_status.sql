begin;
-- The legacy stored value is retained for compatibility, but the app no longer reads or changes it.
revoke update(available) on public."книги" from anon,authenticated;
commit;
