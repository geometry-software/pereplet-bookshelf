begin;
-- Keep only the nine selected events. Form cancellation/submission attempts
-- are ignored for old clients as well; historical entries stay append-only.
create or replace function bookshelf_private.append_registration_event(p_user_id uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_status is null or p_status not in ('first_visit','telegram_requested','verification_failed','telegram_verified','registration_completed','admin_verified','signed_out','blocked','unblocked') then return;end if;
 update public.bookshelf_visitors set "timestamp"=(("timestamp"::jsonb)||jsonb_build_array(jsonb_build_object('status',p_status,'date',clock_timestamp())))::text where auth_user_id=p_user_id;
 if not found then raise exception 'Visitor required';end if;
end; $$;
revoke all on function bookshelf_private.append_registration_event(uuid,text) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
