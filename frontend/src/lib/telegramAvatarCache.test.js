import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('./supabase',()=>({loginRequest:vi.fn(),supabase:{storage:{from:vi.fn()}}}));
import {loginRequest,supabase} from './supabase';
import {loadTelegramAvatar,cachedTelegramAvatar,setAvatarOwner} from './telegramAvatarCache';
const NativeURL=URL;let sequence=0;const sign=vi.fn();
beforeEach(()=>{
 vi.clearAllMocks();vi.stubGlobal('URL',class extends NativeURL {static createObjectURL=vi.fn(()=>`blob:avatar-${sequence}`);static revokeObjectURL=vi.fn();});
 setAvatarOwner(`test-${++sequence}`);supabase.storage.from.mockReturnValue({createSignedUrl:sign});sign.mockResolvedValue({data:{signedUrl:'https://example.invalid/avatar'}});
 vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,blob:async()=>new Blob(['photo'],{type:'image/jpeg'})}));
});
afterEach(()=>{setAvatarOwner(null);vi.unstubAllGlobals();});
it('shares startup, concurrent and later requests and keeps the downloaded image in memory',async()=>{
 const profile={user_id:'reader',avatar_path:'reader/photo.jpg'};
 const [first,second]=await Promise.all([loadTelegramAvatar(profile),loadTelegramAvatar(profile)]);expect(first).toBe(second);expect(first.startsWith('blob:')).toBe(true);
 expect(await loadTelegramAvatar({...profile,display_name:'New name'})).toBe(first);expect(cachedTelegramAvatar(profile)).toBe(first);
 expect(sign).toHaveBeenCalledOnce();expect(fetch).toHaveBeenCalledOnce();expect(loginRequest).not.toHaveBeenCalled();
});
it('captures a missing own photo only once and remembers that Telegram supplied no photo',async()=>{
 loginRequest.mockResolvedValue({avatar_path:null,avatar_captured_at:'2026-12-13'});const profile={user_id:'reader'};
 await Promise.all([loadTelegramAvatar(profile),loadTelegramAvatar(profile)]);await loadTelegramAvatar(profile);
 expect(loginRequest).toHaveBeenCalledOnce();expect(fetch).not.toHaveBeenCalled();
});
it('does not retain a previous account image when a download finishes after sign-out',async()=>{
 let finish;fetch.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const profile={user_id:'reader',avatar_path:'reader/photo.jpg'};
 const result=loadTelegramAvatar(profile);await vi.waitFor(()=>expect(finish).toBeTypeOf('function'));setAvatarOwner('other');finish({ok:true,blob:async()=>new Blob(['photo'])});
 expect(await result).toBe('');expect(cachedTelegramAvatar(profile)).toBe('');expect(URL.createObjectURL).not.toHaveBeenCalled();
});
