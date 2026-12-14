export const bookLanguages = [{id:'ru',title:'русский'},{id:'en',title:'английский'},{id:'pt',title:'порту'}];
export const languages = Object.fromEntries(bookLanguages.map(({id,title})=>[id,title]));
export const bookConditions = [
 {id:'отдам',title:'отдам',value:null},
 {id:'продам',title:'продам',value:{id:'price',title:'Укажите стоимость в реалах',unit:'BRL'}},
 {id:'одолжу',title:'одолжу',value:{id:'loan_term',title:'Укажите срок',optional:true}},
];

export const BOOK_FIELDS = 'id,title,author,created_at,deleted_at,available,offer_type,owner_name,telegram_url,price,loan_term,district,language,owner_user_id,district_id,custom_district,catalog_number,publication_status';
export const PUBLICATION_STATUS=Object.freeze({pending:'pre_published',published:'published'});
