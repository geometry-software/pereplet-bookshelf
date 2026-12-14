begin;
-- Keep avatar privacy even if another application has permissive bucket policies.
create policy bookshelf_avatar_authenticated_read_guard on storage.objects as restrictive for select to authenticated using(bucket_id<>'bookshelf-avatars' or (storage.foldername(name))[1]=auth.uid()::text or public.bookshelf_is_admin());
create policy bookshelf_avatar_anonymous_read_guard on storage.objects as restrictive for select to anon using(bucket_id<>'bookshelf-avatars');
create policy bookshelf_avatar_insert_guard on storage.objects as restrictive for insert to authenticated,anon with check(bucket_id<>'bookshelf-avatars');
create policy bookshelf_avatar_update_guard on storage.objects as restrictive for update to authenticated,anon using(bucket_id<>'bookshelf-avatars') with check(bucket_id<>'bookshelf-avatars');
create policy bookshelf_avatar_delete_guard on storage.objects as restrictive for delete to authenticated,anon using(bucket_id<>'bookshelf-avatars');
commit;
