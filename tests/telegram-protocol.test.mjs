import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, otp, randomHex, equalSecret, telegramStart, privateTelegramSender, validVerification } from '../supabase/functions/telegram-auth/protocol.mjs';
const id = '123e4567-e89b-42d3-a456-426614174000';
const secret = 'a'.repeat(64);
test('only a real private sender can bind a login', () => {
  const valid = { message: { text: `/start ${id}`, chat: { type: 'private', id: 123 }, from: { id: 123, first_name: 'Reader', username: 'reader' } } };
  assert.equal(telegramStart(valid).telegram_id, 123);
  assert.equal(telegramStart({ message: { ...valid.message, chat: { type: 'group', id: 123 } } }), null);
  assert.equal(telegramStart({ message: { ...valid.message, from: { ...valid.message.from, id: 456 } } }), null);
  assert.equal(telegramStart({ message: { ...valid.message, from: { ...valid.message.from, is_bot: true } } }), null);
  assert.equal(telegramStart({ message: { ...valid.message, text: '/start arbitrary' } }), null);
});
test('verification requires both a private browser secret and six digits', () => {
  assert.ok(validVerification({ id, secret, code: '012345' }));
  for (const patch of [{secret:''}, {id:'bad'}, {code:'12345'}, {code:'1234567'}, {code:'abcdef'}]) assert.ok(!validVerification({ id, secret, code:'012345', ...patch }));
});
test('secret comparison does not accept prefixes or different values', () => {
  assert.ok(equalSecret(secret, secret));
  assert.ok(!equalSecret(secret, secret.slice(1)));
  assert.ok(!equalSecret(secret, 'b'.repeat(64)));
  assert.ok(!equalSecret('', secret));
});
test('proofs are session-bound; generated codes keep leading zeros', async () => {
  assert.notEqual(await hash(`${id}:012345`), await hash('another-session:012345'));
  assert.match(randomHex(), /^[0-9a-f]{64}$/);
  for (let i=0; i<100; i++) assert.match(otp(), /^\d{6}$/);
});

test('plain start identifies the sender but never binds a browser session', () => {
  const update = {message:{text:'/start',chat:{type:'private',id:123},from:{id:123}}};
  assert.equal(privateTelegramSender(update), true);
  assert.equal(telegramStart(update), null);
  assert.equal(privateTelegramSender({message:{...update.message,chat:{type:'group',id:123}}}), false);
  assert.equal(telegramStart({message:{...update.message,text:`/start@pereplet_bookshelf_bot ${id}`}}).id,id);
});

test('retains the exact Telegram first name separately from the surname',()=>{
 const actor=telegramStart({message:{text:`/start ${id}`,chat:{type:'private',id:123},from:{id:123,first_name:'Mary Jane',last_name:'Smith'}}});
 assert.equal(actor.first_name,'Mary Jane');
 assert.equal(actor.last_name,'Smith');
 assert.equal(actor.display_name,'Mary Jane Smith');
});

import {firstVisitLocation} from '../supabase/functions/telegram-auth/visit-location.mjs';
test('first-visit location requests only coarse fields and ignores extra provider data',async()=>{
 let requested;
 const result=await firstVisitLocation(new Headers({'x-forwarded-for':'8.8.4.4, 127.0.0.1'}),async url=>{
  requested=url;return {ok:true,json:async()=>({success:true,city:'City',region:'Region',country:'Country',latitude:12,ip:'8.8.4.4'})};
 });
 assert.equal(requested,'https://ipwho.is/8.8.4.4?fields=success,country,region,city');
 assert.deepEqual(result,{city:'City',region:'Region',country:'Country'});
});
test('location lookup fails quietly without blocking registration',async()=>{
 assert.equal(await firstVisitLocation(new Headers(),()=>{throw Error('must not call');}),null);
 assert.equal(await firstVisitLocation(new Headers({'x-forwarded-for':'https://example.invalid'}),()=>{throw Error('must not call');}),null);
 assert.equal(await firstVisitLocation(new Headers({'x-forwarded-for':'8.8.4.4'}),async()=>{throw Error('offline');}),null);
});
