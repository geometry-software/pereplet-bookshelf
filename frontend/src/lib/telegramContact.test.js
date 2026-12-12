import {expect,it} from 'vitest';
import {profileTelegramUrl} from './telegramContact';
it.each(['reader_name','@reader_name','https://t.me/reader_name','https://telegram.me/reader_name/','  @reader_name  '])('normalizes %s to a full Telegram link',input=>{
 expect(profileTelegramUrl(input)).toBe('https://t.me/reader_name');
});
it.each(['reader name','reader\tname','https://t.me/reader\nname','имя','reader-name','reader.name','reader!name','reader😀','https://t.me/reader?query=1','https://example.org/reader','https://t.me/reader/name','@',''])('rejects unsafe or invalid contact %s',input=>{
 expect(profileTelegramUrl(input)).toBeNull();
});
it('allows Latin letters, digits and underscores in the username',()=>{
 expect(profileTelegramUrl('Reader_123')).toBe('https://t.me/Reader_123');
});
