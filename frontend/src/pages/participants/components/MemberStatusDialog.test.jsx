import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import MemberStatusDialog from './MemberStatusDialog';
vi.mock('../../../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../../../lib/supabase';
const pending={user_id:'reader',display_name:'Анна',status:'telegram_verified',registration_completed_at:'2026-12-11'};
const active={...pending,status:'active',approved_at:'2026-12-12'};
beforeEach(()=>{
 vi.clearAllMocks();
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(cleanup);
it('requires a separate confirmation after choosing approval and returns published membership',async()=>{
 const changed=vi.fn(),close=vi.fn();
 supabase.rpc.mockResolvedValue({data:{user_id:'reader',approved_at:'2026-12-13',status:'active'}});
 render(<MemberStatusDialog member={pending} onStatusChange={changed} onClose={close}/>);
 expect(screen.getByRole('dialog',{name:'Статус участника'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'подтвердить'}));
 expect(screen.getByRole('dialog',{name:'Подтвердить участника?'})).toBeTruthy();
 expect(screen.getByText(/Все его книги, ожидающие публикации/)).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'подтвердить'}));
 await waitFor(()=>expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'active',approved_at:'2026-12-13'}),{text:'Участник подтверждён. Книги опубликованы',error:false}));
 expect(close).toHaveBeenCalledOnce();
 expect(supabase.rpc).toHaveBeenCalledExactlyOnceWith('bookshelf_approve_member',{p_user_id:'reader'});
});
it('uses red archive actions, requires two steps and prevents duplicate requests',async()=>{
 let complete;const changed=vi.fn(),close=vi.fn();
 supabase.rpc.mockImplementation(()=>new Promise(resolve=>{complete=resolve;}));
 render(<MemberStatusDialog member={pending} onStatusChange={changed} onClose={close}/>);
 expect(screen.getByRole('button',{name:'подтвердить'}).disabled).toBe(false);
 expect(screen.getByRole('button',{name:'архивировать'}).className).toContain('profile-logout');
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 const confirmation=screen.getByRole('dialog',{name:'Архивировать участника?'});
 expect(within(confirmation).getByText(/Все его книги будут сняты с полки/)).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalled();
 const archive=within(confirmation).getByRole('button',{name:'архивировать'});
 expect(archive.className).toContain('profile-logout');fireEvent.click(archive);fireEvent.click(archive);
 expect(supabase.rpc).toHaveBeenCalledExactlyOnceWith('bookshelf_archive_member',{p_user_id:'reader'});
 complete({data:{status:'archived',blocked_at:'2026-12-13'}});
 await waitFor(()=>expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'archived'}),{text:'Участник архивирован',error:true}));
 expect(close).toHaveBeenCalledOnce();
});
it('keeps the second confirmation open on failure and allows retry',async()=>{
 const changed=vi.fn(),close=vi.fn();supabase.rpc.mockResolvedValue({error:new Error('offline')});
 render(<MemberStatusDialog member={pending} onStatusChange={changed} onClose={close}/>);
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 await screen.findByRole('alert');
 expect(screen.getByRole('button',{name:'архивировать'}).disabled).toBe(false);
 expect(changed).not.toHaveBeenCalled();expect(close).not.toHaveBeenCalled();
 supabase.rpc.mockResolvedValue({data:{status:'archived'}});
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 await waitFor(()=>expect(changed).toHaveBeenCalledOnce());
});
it('can dismiss either step without changing a participant',()=>{
 const close=vi.fn();render(<MemberStatusDialog member={pending} onStatusChange={vi.fn()} onClose={close}/>);
 fireEvent.click(screen.getByRole('button',{name:'подтвердить'}));
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));
 expect(close).toHaveBeenCalledOnce();expect(supabase.rpc).not.toHaveBeenCalled();
});
it.each([
 {...active,is_admin:true},active,{...active,status:'archived'},
 {user_id:'guest',display_name:'Гость',status:'visitor'},
 {...pending,registration_completed_at:null},
])('offers no status controls outside completed pending applications: %j',member=>{
 render(<MemberStatusDialog member={member} onStatusChange={vi.fn()} onClose={vi.fn()}/>);
 expect(screen.queryByRole('dialog')).toBeNull();expect(supabase.rpc).not.toHaveBeenCalled();
});

it('restores a pending application without granting administrator approval',async()=>{
 const changed=vi.fn(),close=vi.fn();supabase.rpc.mockResolvedValue({data:{status:'registered',blocked_at:null}});
 render(<MemberStatusDialog member={{...pending,status:'archived'}} initialAction="restore" onStatusChange={changed} onClose={close}/>);
 expect(screen.getByRole('dialog',{name:'Восстановить участника?'})).toBeTruthy();expect(supabase.rpc).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'восстановить'}));
 await waitFor(()=>expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'telegram_verified',blocked_at:null}),{text:'Участник восстановлен',error:false}));expect(close).toHaveBeenCalledOnce();
 expect(supabase.rpc).toHaveBeenCalledExactlyOnceWith('bookshelf_restore_member',{p_user_id:'reader'});
});
