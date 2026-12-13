import {loginRequest,supabase} from './supabase';
// Session memory only: one download per immutable avatar, shared by app startup and dialogs.
const records=new Map();let owner;
export function setAvatarOwner(userId){
 if(owner===userId)return;owner=userId;
 for(const record of records.values())if(record.url?.startsWith('blob:'))URL.revokeObjectURL(record.url);
 records.clear();
}
export function cachedTelegramAvatar(profile){return profile.avatar_url||records.get(profile.user_id)?.url||'';}
export function loadTelegramAvatar(profile,{captureOwn=true}={}){
 if(profile.avatar_url||profile.avatar_ready)return Promise.resolve(profile.avatar_url||'');
 const id=profile.user_id;if(!id)return Promise.resolve('');
 const previous=records.get(id);
 if(previous&&(!profile.avatar_path||!previous.path||previous.path===profile.avatar_path))return previous.promise;
 if(previous?.url?.startsWith('blob:'))URL.revokeObjectURL(previous.url);
 if(!profile.avatar_path&&!profile.avatar_captured_at&&!captureOwn)return Promise.resolve('');
 const record={path:profile.avatar_path,url:'',promise:null};records.set(id,record);
 record.promise=(async()=>{
  const avatar=profile.avatar_path||profile.avatar_captured_at||!captureOwn?profile:await loginRequest('avatar',{});
  if(!avatar?.avatar_path)return '';
  record.path=avatar.avatar_path;
  const {data,error}=await supabase.storage.from('bookshelf-avatars').createSignedUrl(avatar.avatar_path,3600);
  if(error||!data?.signedUrl)throw new Error('Avatar unavailable');
  const response=await fetch(data.signedUrl);if(!response.ok)throw new Error('Avatar download failed');
  const photo=await response.blob();
  if(records.get(id)!==record)return '';
  record.url=URL.createObjectURL(photo);return record.url;
 })().catch(()=>{if(records.get(id)===record)records.delete(id);return '';});
 return record.promise;
}
