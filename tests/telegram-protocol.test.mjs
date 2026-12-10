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
