import {supabase} from '../lib/supabase';
export const readActivity=cursor=>supabase.rpc('bookshelf_application_activity',{p_before_id:cursor});
export const recordActivity=status=>supabase.rpc('bookshelf_record_activity',{p_status:status});
export function subscribeActivity(receive){
 const channel=supabase.channel('application-activity').on('postgres_changes',{event:'INSERT',schema:'public',table:'bookshelf_application_events'},({new:row})=>receive(row)).subscribe();
 return()=>supabase.removeChannel(channel);
}
