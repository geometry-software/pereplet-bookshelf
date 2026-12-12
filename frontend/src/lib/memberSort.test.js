import {afterEach,expect,it,vi} from 'vitest';
import {readMemberSort,saveMemberSort} from './memberSort';
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();});
it('remembers only supported table columns and directions',()=>{
 saveMemberSort({key:'district',direction:'desc'});expect(readMemberSort()).toEqual({key:'district',direction:'desc'});
 saveMemberSort({key:'unknown',direction:'desc'});expect(readMemberSort()).toEqual({key:'display_name',direction:'asc'});
 localStorage.setItem('pereplet.members.sort','broken');expect(readMemberSort()).toEqual({key:'display_name',direction:'asc'});
});
it('continues sorting if browser storage is unavailable',()=>{
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});expect(()=>saveMemberSort({key:'status',direction:'asc'})).not.toThrow();
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error('blocked');});expect(readMemberSort()).toEqual({key:'display_name',direction:'asc'});
});
