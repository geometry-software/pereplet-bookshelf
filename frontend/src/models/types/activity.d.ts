import type {ISODate} from './common';
export type ApplicationEventType = 'book_added' | 'book_deleted' | 'member_added' | 'member_deleted' | 'member_archived' | 'member_restored';
export interface ApplicationEvent { id: string; created_at: ISODate; event_type: ApplicationEventType; actor_name: string; subject_title: string | null; }
export interface ActivityPage { events: ApplicationEvent[]; has_more: boolean; next_cursor: string | null; }
