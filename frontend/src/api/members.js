import {supabase} from '../lib/supabase';
import {PROFILE_FIELDS,PROFILE_LIVE_FIELDS} from '../models/member';
export const listMembers=()=>supabase.rpc('bookshelf_all_members');
export const listParticipants=()=>supabase.rpc('bookshelf_participants',{});
export const countMembers=()=>supabase.rpc('bookshelf_member_count');
export const memberBooks=userId=>supabase.rpc('bookshelf_member_books',{p_user_id:userId});
export const readProfile=userId=>supabase.from('bookshelf_profiles').select(PROFILE_FIELDS).eq('user_id',userId).single();
export const readLiveProfile=userId=>supabase.from('bookshelf_profiles').select(PROFILE_LIVE_FIELDS).eq('user_id',userId).single();
export const readAccess=()=>supabase.rpc('bookshelf_access_state');
export const touchVisit=()=>supabase.rpc('bookshelf_touch_visit');
export const isAdministrator=()=>supabase.rpc('bookshelf_is_admin');
export const updateProfile=values=>supabase.rpc('bookshelf_update_member_profile',values).single();
export const completeRegistration=values=>supabase.rpc('bookshelf_complete_registration',values).single();
const memberEndpoints=Object.freeze({approve:'bookshelf_approve_member',archive:'bookshelf_archive_member',restore:'bookshelf_restore_member',delete:'bookshelf_delete_member'});
export function changeMember(action,userId){
 if(!Object.hasOwn(memberEndpoints,action))throw new Error('Unknown member action');
 return supabase.rpc(memberEndpoints[action],{p_user_id:userId});
}
