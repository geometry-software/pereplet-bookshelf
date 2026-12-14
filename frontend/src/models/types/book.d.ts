import type {UUID,ISODate} from './common';
export type PublicationStatus = 'pre_published' | 'published';
export type OfferType = 'отдам' | 'продам' | 'одолжу';
export type LanguageId = 'ru' | 'en' | 'pt';
export interface Book {
 id: UUID; title: string; author: string | null; language: LanguageId; offer_type: OfferType;
 owner_user_id: UUID | null; owner_name: string; telegram_url: string;
 district_id: string; custom_district: string | null; district?: string;
 price: string | null; loan_term: string | null;
 publication_status: PublicationStatus; available: boolean;
 created_at: ISODate; deleted_at: ISODate | null; catalog_number: number;
 likes_count?: number; likes_revision?: number; liked_by_me?: boolean;
}
