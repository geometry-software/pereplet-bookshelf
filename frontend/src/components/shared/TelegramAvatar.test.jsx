import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,waitFor} from '@testing-library/react';
import TelegramAvatar from './TelegramAvatar';
vi.mock('../../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{storage:{from:vi.fn(()=>({createSignedUrl:vi.fn().mockResolvedValue({data:{signedUrl:'https://example.invalid/private-avatar'}})}))}}}));
import {loginRequest,supabase} from '../../lib/supabase';
import {setAvatarOwner} from '../../lib/telegramAvatarCache';
const NativeURL=URL;let sequence=0;
beforeEach(()=>{vi.stubGlobal('URL',class extends NativeURL {static createObjectURL=()=> 'blob:photo';static revokeObjectURL=vi.fn();});setAvatarOwner('test-'+(++sequence));vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,blob:async()=>new Blob(['photo'])}));});
afterEach(()=>{cleanup();setAvatarOwner(null);vi.clearAllMocks();vi.unstubAllGlobals();});
it('shows a frozen private avatar without edit controls or requesting a new Telegram photo',async()=>{
 const profile={user_id:'reader',avatar_path:'reader/avatar.jpg',avatar_captured_at:'2026-12-12T00:00:00Z'};
 const {rerender,container,unmount}=render(<TelegramAvatar profile={profile}/>);await screen.findByAltText('Фото профиля из Telegram');
 expect(loginRequest).not.toHaveBeenCalled();expect(container.querySelector('button,input')).toBeNull();
 rerender(<TelegramAvatar profile={{...profile,display_name:'New name'}}/>);expect(supabase.storage.from).toHaveBeenCalledTimes(1);
 unmount();render(<TelegramAvatar profile={profile}/>);expect(screen.getByAltText('Фото профиля из Telegram').getAttribute('src')).toBe('blob:photo');expect(fetch).toHaveBeenCalledOnce();
});
it('keeps a user icon if Telegram has no accessible photo',async()=>{
 loginRequest.mockResolvedValue({avatar_path:null,avatar_captured_at:'2026-12-12T00:00:00Z'});
 const {container}=render(<TelegramAvatar profile={{user_id:'reader'}}/>);
 await waitFor(()=>expect(loginRequest).toHaveBeenCalledWith('avatar',{}));expect(container.querySelector('.lucide-user-round')).toBeTruthy();expect(container.querySelector('img')).toBeNull();
});
