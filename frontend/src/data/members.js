import * as api from '../api/members';
import {resolveDistrict} from '../models/district';
import {normalizeMemberStatus} from '../models/member';
import {unwrap,withSignal} from './result';
/** @typedef {import('../models/types').Member} Member */
export async function saveMemberProfile(name,district,custom){
 const id=await resolveDistrict(district,custom);
 const data=unwrap(await api.updateProfile({p_name:name.trim(),p_district_id:id,p_custom_district:id==='99'?custom.trim():null}));
 if(!data)throw new Error('Profile missing');return data;
}
export async function createMemberProfile(name,district,custom){
 const id=await resolveDistrict(district,custom);
 const data=unwrap(await api.completeRegistration({p_name:name.trim(),p_district_id:id,p_custom_district:id==='99'?custom.trim():null}));
 if(!data?.registration_completed_at)throw new Error('Registration incomplete');return data;
}
export async function removeMember(userId){const data=unwrap(await api.changeMember('delete',userId));if(data?.deleted!==true)throw new Error('Deletion incomplete');return data;}
/**
 * @param {import('../models/types').Member} member
 * @returns {Promise<import('../models/types').Member>}
 */
export async function mutateMember(member,action){
 const data=unwrap(await api.changeMember(action,member.user_id));
 if(!data?.status||(action==='approve'&&data.status!=='active')||(action==='archive'&&data.status!=='archived')||(action==='restore'&&['blocked','archived','deleted'].includes(data.status)))throw new Error('Invalid member response');
 const updated={...member,...data};
 if(action==='restore'){
  updated.status=updated.approved_at?'active':updated.registration_completed_at?'telegram_verified':updated.verified_at?'telegram_confirmed':'visitor';
  updated.blocked_at=null;updated.archived_at=null;
 }
 updated.status=normalizeMemberStatus(updated);return updated;
}
/** @returns {Promise<import('../models/types').Book[]>} */
export async function loadMemberBooks(userId){return unwrap(await api.memberBooks(userId))||[];}
/** @returns {Promise<import('../models/types').MemberList>} */
export async function loadMembers(signal){return unwrap(await withSignal(api.listMembers(),signal));}
/** @returns {Promise<import('../models/types').Participant[]>} */
export async function loadParticipants(signal){return unwrap(await withSignal(api.listParticipants(),signal));}
export async function loadMemberCount(){const data=unwrap(await api.countMembers());const total=Number(data);if(!Number.isSafeInteger(total))throw new Error('Invalid member count');return total;}
