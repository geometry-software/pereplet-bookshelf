import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captureTelegramAvatar} from '../supabase/functions/telegram-auth/avatar.mjs';
function setup(initial={avatar_path:null,avatar_captured_at:null}){
 let profile={...initial},uploads=0;
 const admin={
  storage:{from:()=>({upload:async()=>{uploads++;return {error:null};}})},
  from:()=>{
   let patch=null;
   const query={
    select:()=>query,eq:()=>query,is:()=>query,
    update:value=>{patch=value;return query;},
    single:async()=>({data:{...profile}}),
    maybeSingle:async()=>{if(patch&&!profile.avatar_captured_at)profile={...patch};return {data:{...profile}};},
   };
   return query;
  },
 };
 return {admin,profile:()=>profile,uploads:()=>uploads};
}
test('captures a small real image once and returns only a storage path',async()=>{
 const s=setup(),calls=[];
 const fetchImpl=async(url,options)=>{calls.push({url,options});return calls.length===1?Response.json({ok:true,result:{photos:[[{file_id:'small',width:160}]]}}):calls.length===2?Response.json({ok:true,result:{file_path:'photos/avatar.jpg',file_size:4}}):new Response(new Uint8Array([255,216,255,0]),{headers:{'Content-Type':'image/jpeg'}});};
 const args={admin:s.admin,userId:'user-id',telegramId:42,botToken:'private-test-token',fetchImpl};
 const avatar=await captureTelegramAvatar(args);assert.equal(avatar.avatar_path,'user-id/avatar.jpg');assert.ok(avatar.avatar_captured_at);assert.equal(s.uploads(),1);assert.equal(calls.length,3);
 await captureTelegramAvatar(args);assert.equal(calls.length,3);assert.equal(JSON.stringify(avatar).includes('private-test-token'),false);
});
test('records an absent photo once so repeat logins do not change the avatar',async()=>{
 const s=setup();let calls=0;
 const args={admin:s.admin,userId:'user-id',telegramId:42,botToken:'private',fetchImpl:async()=>{calls++;return Response.json({ok:true,result:{photos:[]}});}};
 const avatar=await captureTelegramAvatar(args);assert.equal(avatar.avatar_path,null);assert.ok(avatar.avatar_captured_at);await captureTelegramAvatar(args);assert.equal(calls,1);assert.equal(s.uploads(),0);
});
test('photo failures do not fail login or permanently freeze a transient failure',async()=>{
 const s=setup();const result=await captureTelegramAvatar({admin:s.admin,userId:'user-id',telegramId:42,botToken:'private',fetchImpl:async()=>{throw new Error('Offline');}});
 assert.equal(result,null);assert.equal(s.profile().avatar_captured_at,null);
});
