// Capture one immutable, small avatar. Telegram file URLs never leave the server.
export async function captureTelegramAvatar({admin,userId,telegramId,botToken,fetchImpl=fetch}){
 try{
  const {data:profile,error}=await admin.from('bookshelf_profiles').select('avatar_path,avatar_captured_at').eq('user_id',userId).single();
  if(error||profile?.avatar_captured_at)return profile||null;
  const signal=AbortSignal.timeout(4000);
  const api=async(method,body)=>{
   const response=await fetchImpl(`https://api.telegram.org/bot${botToken}/${method}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
   const data=await response.json();if(!response.ok||!data.ok)throw new Error('Avatar unavailable');return data.result;
  };
  const photos=await api('getUserProfilePhotos',{user_id:telegramId,limit:1});
  let path=null;
  if(photos.photos?.[0]?.length){
   const sizes=[...photos.photos[0]].sort((a,b)=>a.width-b.width),photo=sizes.find(size=>size.width>=160)||sizes.at(-1);
   const file=await api('getFile',{file_id:photo.file_id});
   if(!file.file_path||file.file_size>2097152)throw new Error('Avatar unavailable');
   const response=await fetchImpl(`https://api.telegram.org/file/bot${botToken}/${file.file_path}`,{signal});
   if(!response.ok||Number(response.headers.get('Content-Length'))>2097152)throw new Error('Avatar unavailable');
   const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>2097152)throw new Error('Avatar unavailable');
   const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
   const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
   if(!jpg&&!png&&!webp)throw new Error('Avatar unavailable');
   const extension=jpg?'jpg':png?'png':'webp',contentType=jpg?'image/jpeg':png?'image/png':'image/webp';path=`${userId}/avatar.${extension}`;
   const upload=await admin.storage.from('bookshelf-avatars').upload(path,bytes,{contentType,upsert:false,cacheControl:'31536000'});
   if(upload.error&&String(upload.error.statusCode)!=='409'&&!/already exists/i.test(upload.error.message||''))throw new Error('Avatar unavailable');
  }
  const saved=await admin.from('bookshelf_profiles').update({avatar_path:path,avatar_captured_at:new Date().toISOString()}).eq('user_id',userId).is('avatar_captured_at',null).select('avatar_path,avatar_captured_at').maybeSingle();
  if(saved.data)return saved.data;
  const current=await admin.from('bookshelf_profiles').select('avatar_path,avatar_captured_at').eq('user_id',userId).single();
  return current.data||profile;
 }catch{return null;}
}
