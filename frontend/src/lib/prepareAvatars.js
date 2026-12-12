// Decode photos before opening the list; unavailable photos use the same-size fallback.
const prepared=new Map();
function preparePhoto(url,signal){
 if(!url||signal?.aborted)return Promise.resolve('');
 if(prepared.has(url))return prepared.get(url);
 const promise=new Promise(resolve=>{
  const photo=new Image();let done=false;
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);photo.onload=null;photo.onerror=null;resolve(value);};
  const abort=()=>finish('');
  const timer=setTimeout(()=>finish(''),5000);
  photo.onload=async()=>{try{if(photo.decode)await photo.decode();finish(url);}catch{finish('');}};
  photo.onerror=()=>finish('');signal?.addEventListener('abort',abort,{once:true});photo.src=url;
 });
 prepared.set(url,promise);
 promise.then(value=>{if(!value)prepared.delete(url);});
 if(prepared.size>150)prepared.delete(prepared.keys().next().value);
 return promise;
}
export async function prepareAvatars(people,signal){
 return Promise.all(people.map(async person=>({...person,avatar_url:await preparePhoto(person.avatar_url,signal),avatar_ready:true})));
}
