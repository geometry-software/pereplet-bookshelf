-- Read-only post-install checks; no profiles, books or private settings are returned.
select jsonb_build_object(
 'directory_exists',to_regprocedure('public.bookshelf_participants()') is not null,
 'directory_anonymous',has_function_privilege('anon','public.bookshelf_participants()','execute'),
 'directory_authenticated',has_function_privilege('authenticated','public.bookshelf_participants()','execute'),
 'avatar_anonymous',has_function_privilege('anon','public.bookshelf_can_view_avatar(text)','execute'),
 'avatar_authenticated',has_function_privilege('authenticated','public.bookshelf_can_view_avatar(text)','execute'),
 'requires_approval',position('bookshelf_is_approved()' in pg_get_functiondef('public.bookshelf_participants()'::regprocedure))>0,
 'excludes_archived',position('bookshelf_is_user_blocked' in pg_get_functiondef('public.bookshelf_participants()'::regprocedure))>0,
 'separate_member_shelf_endpoint',to_regprocedure('public.bookshelf_participant_shelf(uuid)') is not null
) as checks;
