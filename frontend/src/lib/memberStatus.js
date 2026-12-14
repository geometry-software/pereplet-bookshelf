export const normalizeMemberStatus=member=>['blocked','archived'].includes(member.status)?'archived':member.approved_at||['active','registered'].includes(member.status)?'active':member.status==='telegram_verified'&&!member.registration_completed_at?'telegram_confirmed':member.status;
export const canReviewMember=member=>!member.is_admin&&!member.approved_at&&member.status==='telegram_verified'&&Boolean(member.registration_completed_at);
export const memberStatusLabel=status=>({registered:'Активный',active:'Активный',telegram_verified:'Ожидание подтверждения',telegram_confirmed:'Telegram подтверждён',telegram_started:'Вход через Telegram',pending:'Регистрация',visitor:'Первый визит',blocked:'Архивирован',archived:'Архивирован'}[status]||'Первый визит');

export const canArchiveMember=member=>!member.is_admin&&normalizeMemberStatus(member)!=='archived'&&Boolean(member.registration_completed_at||member.approved_at||['active','registered'].includes(member.status));
export const canRestoreMember=member=>!member.is_admin&&normalizeMemberStatus(member)==='archived';
