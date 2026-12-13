import {expect,it} from 'vitest';
import {memberStatusLabel,normalizeMemberStatus,canReviewMember} from './memberStatus';
it('shows admin-approved members as active while retaining archive precedence',()=>{
 expect(normalizeMemberStatus({status:'telegram_verified',approved_at:'2026-12-13'})).toBe('active');
 expect(memberStatusLabel('active')).toBe('Активный');
 expect(normalizeMemberStatus({status:'archived',approved_at:'2026-12-13'})).toBe('archived');
 expect(normalizeMemberStatus({status:'telegram_verified',approved_at:null,registration_completed_at:'2026-12-13'})).toBe('telegram_verified');
});
it('allows review only for completed applications awaiting admin approval',()=>{
 const application={status:'telegram_verified',registration_completed_at:'2026-12-13'};
 expect(canReviewMember(application)).toBe(true);
 for(const status of ['visitor','telegram_started','active','registered','archived'])expect(canReviewMember({...application,status})).toBe(false);
 expect(canReviewMember({...application,registration_completed_at:null})).toBe(false);
 expect(canReviewMember({...application,approved_at:'2026-12-13'})).toBe(false);
 expect(canReviewMember({...application,is_admin:true})).toBe(false);
 expect(memberStatusLabel('visitor')).toBe('Первый визит');
});

it('shows pending approval only after the questionnaire is saved',()=>{
 expect(normalizeMemberStatus({status:'telegram_verified',verified_at:'2026-12-13'})).toBe('telegram_confirmed');
 expect(memberStatusLabel('telegram_verified')).toBe('Ожидание подтверждения');
});
