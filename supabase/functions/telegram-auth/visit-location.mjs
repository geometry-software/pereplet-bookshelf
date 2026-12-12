// Coarse first-visit location only. Never store the IP or browser coordinates.
export async function firstVisitLocation(headers,fetcher=fetch) {
 const ip=(headers.get('cf-connecting-ip')||headers.get('x-forwarded-for')?.split(',')[0]||'').trim();
 if(!ip||ip.length>45||!/^[0-9a-f:.]+$/i.test(ip))return null;
 // The provider validates IPv4/IPv6 and rejects private/reserved addresses.
 try {
  const response=await fetcher('https://ipwho.is/'+encodeURIComponent(ip)+'?fields=success,country,region,city',{signal:AbortSignal.timeout(2500),redirect:'error'});
  if(!response.ok)return null;
  const data=await response.json();if(data.success!==true)return null;
  const location=Object.fromEntries(['city','region','country'].filter(key=>typeof data[key]==='string'&&data[key].trim()).map(key=>[key,data[key].trim().slice(0,120)]));
  return Object.keys(location).length?location:null;
 }catch{return null;}
}
