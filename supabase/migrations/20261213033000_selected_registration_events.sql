begin;
-- Keep existing append-only history intact. All producers share this allowlist;
-- older clients may still send excluded events, which safely become no-ops.
create or replace function bookshelf_private.append_registration_event(p_user_id uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_status is null or p_status not in ('first_visit','telegram_requested','verification_failed','telegram_verified','registration_cancelled','registration_submitted','registration_completed','admin_verified','signed_out','blocked','unblocked') then return;end if;
 update public.bookshelf_visitors set "timestamp"=(("timestamp"::jsonb)||jsonb_build_array(jsonb_build_object('status',p_status,'date',clock_timestamp())))::text where auth_user_id=p_user_id;
 if not found then raise exception 'Visitor required';end if;
end; $$;
revoke all on function bookshelf_private.append_registration_event(uuid,text) from public,anon,authenticated;

create or replace function public.bookshelf_block_member(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result public.bookshelf_blocks; removed_books integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if p_user_id=auth.uid() or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=p_user_id)
 then raise exception 'Administrator cannot be blocked' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id)
 then raise exception 'Participant not found';end if;
 insert into public.bookshelf_blocks(user_id,blocked_by) values(p_user_id,auth.uid()) on conflict(user_id) do nothing;
 if found then perform bookshelf_private.append_registration_event(p_user_id,'blocked');end if;
 update public."книги" set available=false where owner_user_id=p_user_id and available is distinct from false;
 get diagnostics removed_books=row_count;
 select * into result from public.bookshelf_blocks where user_id=p_user_id;
 return jsonb_build_object('user_id',result.user_id,'status','blocked','blocked_at',result.blocked_at,'removed_books',removed_books,'timestamp',bookshelf_private.registration_history(p_user_id));
end; $$;
revoke all on function public.bookshelf_block_member(uuid) from public,anon;
grant execute on function public.bookshelf_block_member(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
