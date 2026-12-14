import type {UUID,ISODate} from './common';
export type MemberRole = 'participant' | 'administrator';
export type MemberStatus = 'visitor' | 'telegram_started' | 'telegram_confirmed' | 'telegram_verified' | 'active' | 'archived';
export type RegistrationEventType = 'first_visit' | 'telegram_requested' | 'verification_failed' | 'telegram_verified' | 'registration_completed' | 'admin_verified' | 'signed_out' | 'blocked' | 'unblocked';
export interface RegistrationEvent { status: RegistrationEventType; date: ISODate; }
export interface TelegramIdentity {
 /** Legacy captured handle, retained for existing records. */
 username?: string | null;
 telegram_first_name: string | null; telegram_last_name: string | null;
 telegram_username: string | null; telegram_url: string | null;
 avatar_path: string | null; avatar_captured_at: ISODate | null;
}
export interface Profile extends TelegramIdentity {
 user_id: UUID; display_name: string; district_id: string | null; custom_district: string | null;
 verified_at: ISODate | null; registration_completed_at: ISODate | null;
 approved_at: ISODate | null; approved_by: UUID | null; role: MemberRole;
}
export interface Member extends Profile {
 status: MemberStatus; is_admin: boolean; first_visit: ISODate; timestamp: string;
 first_location: {city?: string; region?: string; country?: string} | null;
 blocked_at?: ISODate | null; archived_at?: ISODate | null;
}
export interface Visitor { auth_user_id: UUID; first_visit: ISODate; timestamp: string; location_checked_at?: ISODate | null; }
export interface Participant extends TelegramIdentity { user_id: UUID; display_name: string; district_id: string; custom_district: string | null; }
export interface MemberList { users: Member[]; total: number; }

export interface MemberMutation { user_id: UUID; status?: MemberStatus; deleted?: boolean; deleted_books?: number; }
