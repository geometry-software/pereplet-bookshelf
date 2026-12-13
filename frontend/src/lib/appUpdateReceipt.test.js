import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {APP_UPDATE_RECEIPT,beginAppUpdate,clearAppUpdateAttempt,consumeAppUpdateReceipt} from './appUpdateReceipt';
beforeEach(()=>localStorage.clear());afterEach(()=>vi.restoreAllMocks());
it('consumes a pending report once and records the actual loaded version',()=>{
 beginAppUpdate('0.3.3','0.3.4');expect(consumeAppUpdateReceipt('0.3.4')).toMatchObject({status:'reported',changed:true,fromVersion:'0.3.3',actualVersion:'0.3.4'});
 expect(consumeAppUpdateReceipt('0.3.4')).toBeNull();expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).status).toBe('reported');
});
it('does not claim success just because a newer version was expected',()=>{
 beginAppUpdate('0.3.3','0.3.4');expect(consumeAppUpdateReceipt('0.3.3')).toMatchObject({changed:false,actualVersion:'0.3.3',expectedVersion:'0.3.4'});
});
it('clears only the failed attempt and does not remove a newer pending update',()=>{
 const first=beginAppUpdate('0.3.3','0.3.4');const second=beginAppUpdate('0.3.3','0.3.5');clearAppUpdateAttempt(first);expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).id).toBe(second);
 clearAppUpdateAttempt(second);expect(localStorage.getItem(APP_UPDATE_RECEIPT)).toBeNull();
});
it('handles invalid records and denied storage without breaking startup or updating',()=>{
 localStorage.setItem(APP_UPDATE_RECEIPT,'invalid');expect(consumeAppUpdateReceipt('0.3.3')).toBeNull();
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});expect(beginAppUpdate('0.3.3')).toBeNull();expect(()=>consumeAppUpdateReceipt('0.3.3')).not.toThrow();
});
