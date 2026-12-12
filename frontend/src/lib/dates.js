export function activityDate(value){
 if(!value)return '—';const date=new Date(value);if(Number.isNaN(date.getTime()))return '—';
 return new Intl.DateTimeFormat('ru',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(date).replace(/\s*г\./u,'');
}
