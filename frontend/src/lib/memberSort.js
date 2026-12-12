const storageKey='pereplet.members.sort';
const defaultSort={key:'display_name',direction:'asc'};
export function readMemberSort(){
 try{
  const value=JSON.parse(localStorage.getItem(storageKey));
  if(value&&['display_name','status','district'].includes(value.key)&&['asc','desc'].includes(value.direction))return {key:value.key,direction:value.direction};
 }catch{}
 return {...defaultSort};
}
export function saveMemberSort(value){try{localStorage.setItem(storageKey,JSON.stringify(value));}catch{}}
