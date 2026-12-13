import {expect,it,vi} from 'vitest';
vi.mock('./supabase',()=>({supabase:{rpc:vi.fn()}}));
import {readRegistrationActivity,activityLabel,hasTelegramActivity,recordRegistrationActivity,REGISTRATION_ACTIVITY_STATUSES} from './registrationActivity';
import {supabase} from './supabase';
it('parses a text timeline without collapsing repeated actions',()=>{
 const events=[{status:'first_visit',date:'2026-12-12T00:00:00Z'},{status:'telegram_requested',date:'2026-12-12T00:01:00Z'},{status:'telegram_requested',date:'2026-12-12T00:02:00Z'}];
 expect(readRegistrationActivity(JSON.stringify(events))).toEqual(events);
 expect(hasTelegramActivity({timestamp:JSON.stringify(events)})).toBe(true);
 expect(activityLabel('telegram_requested')).toBe('Запрос кода в Telegram');
});
it.each([undefined,'not json','{}','null','[{"status":"x","date":"bad"}]'])('handles missing or invalid activity safely: %s',value=>{
 expect(readRegistrationActivity(value)).toEqual([]);
});
it('treats unknown status names as plain text',()=>{
 expect(activityLabel('constructor')).toBe('constructor');
 expect(activityLabel('future_action')).toBe('future_action');
});
it('only sends an action name for the server to append, without replacing the timeline or supplying dates',async()=>{
 supabase.rpc.mockResolvedValue({data:null,error:null});
 await recordRegistrationActivity('signed_out');
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_record_activity',{p_status:'signed_out'});
});
it('keeps exactly the eleven selected events and hides excluded legacy entries',async()=>{
 expect(REGISTRATION_ACTIVITY_STATUSES).toEqual(['first_visit','telegram_requested','verification_failed','telegram_verified','registration_cancelled','registration_submitted','registration_completed','admin_verified','signed_out','blocked','unblocked']);
 const excluded=['page_visit','last_seen','telegram_login_started','telegram_code_sent','telegram_delivery_failed','verification_submitted','registration_opened','signed_in','future_action'];
 const events=[...REGISTRATION_ACTIVITY_STATUSES,...excluded].map(status=>({status,date:'2026-12-13T10:00:00Z'}));
 expect(readRegistrationActivity(JSON.stringify(events)).map(entry=>entry.status)).toEqual(REGISTRATION_ACTIVITY_STATUSES);
 supabase.rpc.mockClear();
 for(const status of excluded)await recordRegistrationActivity(status);
 expect(supabase.rpc).not.toHaveBeenCalled();
});
