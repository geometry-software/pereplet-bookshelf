export const normalizeMemberStatus=member=>['blocked','archived'].includes(member.status)?'archived':member.approved_at||['active','registered'].includes(member.status)?'active':member.status==='telegram_verified'&&!member.registration_completed_at?'telegram_confirmed':member.status;
export const canReviewMember=member=>!member.is_admin&&!member.approved_at&&member.status==='telegram_verified'&&Boolean(member.registration_completed_at);
export const memberStatusLabel=status=>({registered:'Активный',active:'Активный',telegram_verified:'Ожидание подтверждения',telegram_confirmed:'Telegram подтверждён',telegram_started:'Вход через Telegram',pending:'Регистрация',visitor:'Первый визит',blocked:'Архивирован',archived:'Архивирован'}[status]||'Первый визит');

export const canArchiveMember=member=>!member.is_admin&&normalizeMemberStatus(member)!=='archived'&&Boolean(member.registration_completed_at||member.approved_at||['active','registered'].includes(member.status));
export const canRestoreMember=member=>!member.is_admin&&normalizeMemberStatus(member)==='archived';

export const PROFILE_FIELDS='user_id,username,telegram_username,telegram_url,telegram_first_name,telegram_last_name,display_name,verified_at,district_id,custom_district,avatar_path,avatar_captured_at,registration_completed_at,approved_at,approved_by,role';
export const PROFILE_LIVE_FIELDS='approved_at,approved_by,role,display_name,district_id,custom_district';
