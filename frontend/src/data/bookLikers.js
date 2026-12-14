import {supabase} from '../lib/supabase';
import {bookLikers} from '../api/books';
import {signAvatars} from '../api/avatars';
import {prepareAvatars} from '../lib/prepareAvatars';
import {unwrap,withSignal} from './result';
export async function loadBookLikers(bookId,signal){
 const data=unwrap(await withSignal(bookLikers(supabase,bookId),signal));if(!Array.isArray(data))throw new Error('Invalid liker list');
 let rows=data;const paths=[...new Set(data.map(person=>person.avatar_path).filter(Boolean))];
 if(paths.length){try{const signed=await signAvatars(paths);const urls=new Map((signed.data||[]).map(file=>[file.path,file.signedUrl]));rows=data.map(person=>({...person,avatar_url:urls.get(person.avatar_path)}));}catch{}}
 return prepareAvatars(rows,signal);
}
