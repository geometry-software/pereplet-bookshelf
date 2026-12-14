import {BOOK_FIELDS} from '../models/book';
export const listBooks=(client,scope)=>client.rpc(scope==='catalog'?'bookshelf_catalog':scope==='mine'?'bookshelf_my_books':'bookshelf_all_books');
export const saveBook=(client,book)=>client.rpc('bookshelf_save_book',{
 p_id:book.id,p_title:book.title,p_author:book.author?.trim()||null,p_telegram_url:book.telegram_url,
 p_offer_type:book.offer_type,p_price:book.price,p_loan_term:book.loan_term,p_district_id:book.district_id,p_custom_district:book.custom_district||null,p_language:book.language,
}).select(BOOK_FIELDS).single();
export const deleteBook=(client,id)=>client.rpc('bookshelf_delete_book',{p_id:id});
export const setBookOnShelf=(client,id,available)=>client.rpc('bookshelf_set_book_on_shelf',{p_id:id,p_available:available}).select(BOOK_FIELDS).single();
export const claimBooks=(client,claims)=>client.rpc('claim_bookshelf_books',{p_claims:claims});
export const resetEventDistricts=client=>client.rpc('bookshelf_reset_event_districts');
export const setBookLike=(client,id,liked)=>client.rpc('bookshelf_set_book_like',{p_book_id:id,p_liked:liked});
export const bookLikers=(client,id)=>client.rpc('bookshelf_book_likers',{p_book_id:id});
