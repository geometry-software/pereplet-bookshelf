import {useEffect,useState} from 'react';
import {cachedTelegramAvatar,loadTelegramAvatar} from '../../lib/telegramAvatarCache';
import Icon from '../ui/Icons';
export default function TelegramAvatar({profile,size=72,captureOwn=true}){
 const [url,setUrl]=useState(()=>cachedTelegramAvatar(profile));
 useEffect(()=>{
  let alive=true;setUrl(cachedTelegramAvatar(profile));
  void loadTelegramAvatar(profile,{captureOwn}).then(value=>{if(alive)setUrl(value);});
  return()=>{alive=false;};
 },[profile.user_id,profile.avatar_path,profile.avatar_captured_at,profile.avatar_url,profile.avatar_ready,captureOwn]);
 return <span className="telegram-avatar" style={{'--avatar-size':`${size}px`}} title="Фото из Telegram">{url?<img src={url} alt="Фото профиля из Telegram" onError={()=>setUrl('')}/>:<Icon name="user"/>}</span>;
}
