import {useEffect,useState} from 'react';
import {loginRequest,supabase} from '../lib/supabase';
import Icon from './Icons';
export default function TelegramAvatar({profile,size=72,captureOwn=true}){
 const [url,setUrl]=useState(profile.avatar_url||'');
 useEffect(()=>{
  let alive=true,timer;
  const load=async()=>{
   try{
    if(profile.avatar_ready&&!profile.avatar_url)return;
    if(profile.avatar_url){if(alive)setUrl(profile.avatar_url);return;}
    const avatar=profile.avatar_path||profile.avatar_captured_at||!captureOwn?profile:await loginRequest('avatar',{});
    if(!alive||!avatar?.avatar_path)return;
    const {data,error}=await supabase.storage.from('bookshelf-avatars').createSignedUrl(avatar.avatar_path,3600);
    if(alive&&!error&&data?.signedUrl){setUrl(data.signedUrl);timer=setTimeout(load,55*60*1000);}
   }catch{}
  };
  if(profile.user_id)void load();return()=>{alive=false;clearTimeout(timer);};
 },[profile.user_id,profile.avatar_path,profile.avatar_captured_at,profile.avatar_url,profile.avatar_ready,captureOwn]);
 return <span className="telegram-avatar" style={{'--avatar-size':`${size}px`}} title="Фото из Telegram">{url?<img src={url} alt="Фото профиля из Telegram" onError={()=>setUrl('')}/>:<Icon name="user"/>}</span>;
}
