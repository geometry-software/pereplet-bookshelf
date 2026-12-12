export const bookLanguages = [{id:'ru',title:'русский'},{id:'en',title:'английский'},{id:'pt',title:'португальский'}];
export const languages = Object.fromEntries(bookLanguages.map(({id,title})=>[id,title]));
export const bookConditions = [
 {id:'отдам',title:'отдам',value:null},
 {id:'продам',title:'продам',value:{id:'price',title:'Укажите стоимость в реалах',unit:'BRL'}},
 {id:'одолжу',title:'одолжу',value:{id:'loan_term',title:'Укажите срок',optional:true}},
];
export function normalizeTelegram(value='') {
 let text=value.trim();
 if(/\s/.test(text))return null;
 if(text.startsWith('@'))text='https://t.me/'+text.slice(1);
 if(/^(t\.me|telegram\.me)\//i.test(text))text='https://'+text;
 try {const u=new URL(text);return u.protocol==='https:' && ['t.me','telegram.me'].includes(u.hostname.toLowerCase()) && !u.username && !u.password && !u.port && /^\/[a-z0-9_]+\/?$/i.test(u.pathname)?u.href:null;}catch{return null;}
}
export function bookTelegramChat(book) {
 const contact=normalizeTelegram(book.telegram_url);
 if(!contact)return null;
 const url=new URL(contact);
 url.hostname='t.me';url.search='';url.hash='';
 const name=book.owner_name?.trim().split(/\s+/)[0];
 const action=book.offer_type==='продам'?'купить':book.offer_type==='одолжу'?'одолжить':'взять';
 const term=book.offer_type==='одолжу'&&book.loan_term?.trim();
 const duration=term?' '+(/^на\s/i.test(term)?term:'на '+term):'';
 url.searchParams.set('text',`${name?'Привет, '+name+'!':'Привет!'} Я хотела бы ${action} у тебя книгу «${book.title}»${duration} 📚 `);
 return url.href;
}
export function formatPrice(value='') {
 const text=String(value).trim();
 if (/[€£₽]|\b(?:USD|EUR)\b/i.test(text)) return text;
 const amount=text.replace(/^R\$\s*/i,'').replace(/\s*(?:R\$|BRL|reais|real|реалов|реала|реал)$/i,'').trim();
 if (!amount) return '';
 const n=Number(amount.replace(/\s/g,'').replace(',','.'));let currency='реалов';
 if(Number.isFinite(n)){if(!Number.isInteger(n))currency='реала';else if(n%100<11||n%100>14){if(n%10===1)currency='реал';else if(n%10>=2&&n%10<=4)currency='реала';}}
 return `${amount} ${currency}`;
}
export function bookTerms(book) {
 if(book.offer_type==='продам'&&book.price)return 'продам за '+formatPrice(book.price);
 if(book.offer_type==='одолжу'&&book.loan_term){const term=book.loan_term.trim();return 'одолжу '+(/^на\s/i.test(term)?term:'на '+term);}
 return book.offer_type||'—';
}
export function sortBooks(books) {return [...books].sort((a,b)=>b.created_at.localeCompare(a.created_at)||((b.catalog_number||0)-(a.catalog_number||0))||b.id.localeCompare(a.id));}
export const canManageBook=(book,user,isAdmin)=>Boolean(user&&(isAdmin||book.owner_user_id===user.id));
export function readOwnerProfile(id) {
 try {
  const value=JSON.parse(localStorage.getItem('pereplet-owner-profile:'+id)||'{}');
  const result={};
  for (const [key,limit] of [['owner_name',120],['telegram_url',300],['district',120]]) {
   if (typeof value?.[key]==='string') result[key]=value[key].slice(0,limit);
  }
  return result;
 } catch {return {};}
}
export function readLegacyClaims() {
 try {
  const keys=JSON.parse(localStorage.getItem('pereplet-book-edit-keys')||'{}');
  if (!keys || typeof keys!=='object' || Array.isArray(keys)) return [];
  return Object.entries(keys).filter(([id,key])=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)&&/^[0-9a-f]{64}$/.test(key)).map(([id,key])=>({id,key}));
 } catch {return [];}
}

export function bookAddedDate(value){
 if(!value)return '—';
 const date=new Date(value);
 return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat('ru',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'America/Sao_Paulo'}).format(date);
}
