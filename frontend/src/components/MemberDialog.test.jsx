import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import MemberDialog,{memberDate} from './MemberDialog';
vi.mock('../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
beforeEach(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 supabase.rpc.mockResolvedValue({data:[]});
});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('renders the requested participant fields, colored membership and collapsed date tracker',async()=>{
 const member={user_id:'participant-1',display_name:'Hidden club name',telegram_first_name:'Анна',telegram_last_name:'Иванова',username:'reader',district:null,status:'telegram_started',is_admin:true,first_visit:'2026-12-13T10:00:00Z',timestamp:JSON.stringify([{status:'first_visit',date:'2026-12-13T10:00:00Z'},{status:'telegram_requested',date:'2026-12-13T10:05:00Z'},{status:'verification_failed',date:'2026-12-13T10:05:30Z'},{status:'telegram_verified',date:'2026-12-13T10:06:00Z'}])};
 const {container}=render(<MemberDialog member={member} onClose={vi.fn()}/>);
 expect([...container.querySelectorAll('.member-details dt')].map(node=>node.textContent)).toEqual(['ID','Имя участника','Местоположение по IP','Имя из Telegram','Фамилия из Telegram','Telegram','Район','Статус','Членство']);
 expect(screen.getByText('Hidden club name')).toBeTruthy();
 expect(screen.queryByText('Роль:')).toBeNull();
 expect(screen.getByRole('link',{name:'@reader'}).getAttribute('href')).toBe('https://t.me/reader');
 expect(container.querySelector('.membership-chip.pending').textContent).toBe('Регистрация');
 expect(container.querySelector('.member-books').open).toBe(false);
 expect(container.querySelector('.member-personal').open).toBe(true);
 expect(screen.queryByRole('button',{name:'архивировать'})).toBeNull();
 expect(screen.queryByRole('button',{name:'удалить'})).toBeNull();
 const details=container.querySelector('.activity-tracker');
 expect(details.open).toBe(false);
 fireEvent.click(screen.getByRole('group',{name:'История регистрации'}).querySelector('summary'));
 expect(details.open).toBe(true);
 expect(container.querySelector('.member-personal').open).toBe(false);
 fireEvent.click(screen.getByRole('group',{name:/Книги участника/}).querySelector('summary'));
 expect(details.open).toBe(false);expect(container.querySelector('.member-books').open).toBe(true);
 expect(details.querySelectorAll('li')).toHaveLength(4);
 expect([...details.querySelectorAll('time')].map(node=>node.dateTime)).toEqual(['2026-12-13T10:06:00Z','2026-12-13T10:05:30Z','2026-12-13T10:05:00Z','2026-12-13T10:00:00Z']);
 await waitFor(()=>expect(screen.getByText('Пока нет добавленных элементов')).toBeTruthy());
});

it('requires confirmation, preserves membership and reports a successful block',async()=>{
 const onStatusChange=vi.fn();
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_archive_member'?{data:{user_id:'reader',status:'archived',blocked_at:'2026-12-12T10:00:00Z'}}:{data:[]}));
 const {container}=render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'registered',registration_completed_at:'2026-12-01T10:00:00Z',approved_at:'2026-12-01T11:00:00Z'}} onClose={vi.fn()} onStatusChange={onStatusChange}/>);
 await screen.findByText('Пока нет добавленных элементов');
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 let confirmation=screen.getByRole('dialog',{name:'Архивировать пользователя?'});
 expect(within(confirmation).getByRole('button',{name:'архивировать'}).className).not.toContain('profile-logout');
 expect(within(confirmation).getByText(/Вы уверены, что хотите архивировать пользователя\? Все его книги будут сняты/)).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_archive_member',expect.anything());
 fireEvent.click(within(confirmation).getByRole('button',{name:'Закрыть окно'}));
 expect(screen.queryByRole('dialog',{name:'Архивировать пользователя?'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 confirmation=screen.getByRole('dialog',{name:'Архивировать пользователя?'});
 fireEvent.click(within(confirmation).getByRole('button',{name:'архивировать'}));
 expect((await screen.findByText('Участник архивирован')).className).not.toContain('snackbar-error');
 expect(onStatusChange).toHaveBeenCalledWith(expect.objectContaining({user_id:'reader',status:'archived'}));
 expect(screen.getByText('Архивирован')).toBeTruthy();
 expect(container.querySelector('.membership-chip.registered').textContent).toBe('Участник');
 expect(screen.getByRole('button',{name:'восстановить'}).className).toBe('member-unblock');
});

it('permanently deletes a member and their books only after explicit confirmation',async()=>{
 const onDeleted=vi.fn(),onClose=vi.fn();
 let complete;
 supabase.rpc.mockImplementation(name=>name==='bookshelf_delete_member'?new Promise(resolve=>{complete=resolve;}):Promise.resolve({data:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'active'}} onClose={onClose} onDeleted={onDeleted}/>);
 await screen.findByText('Пока нет добавленных элементов');
 expect(screen.getByRole('button',{name:'удалить'}).className).toContain('profile-logout');
 expect(screen.getByRole('button',{name:'архивировать'}).className).toContain('member-unblock');
 fireEvent.click(screen.getByRole('button',{name:'удалить'}));
 const dialog=screen.getByRole('dialog',{name:'Удалить участника?'});
 expect(within(dialog).getByText(/все его книги будут удалены без возможности восстановления/)).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_delete_member',expect.anything());
 const remove=within(dialog).getByRole('button',{name:'удалить'});
 expect(remove.className).toContain('profile-logout');
 fireEvent.click(remove);fireEvent.click(remove);
 expect(remove.disabled).toBe(true);
 expect(supabase.rpc.mock.calls.filter(([name])=>name==='bookshelf_delete_member')).toEqual([['bookshelf_delete_member',{p_user_id:'reader'}]]);
 complete({data:{deleted:true,user_id:'reader',deleted_books:3}});
 await waitFor(()=>expect(onDeleted).toHaveBeenCalledWith({deleted:true,user_id:'reader',deleted_books:3}));
 expect(onClose).toHaveBeenCalledOnce();
});

it('keeps the member and permits retry when deletion fails',async()=>{
 const onDeleted=vi.fn(),onClose=vi.fn();
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_delete_member'?{error:new Error('offline')}:{data:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'active'}} onClose={onClose} onDeleted={onDeleted}/>);
 await screen.findByText('Пока нет добавленных элементов');
 fireEvent.click(screen.getByRole('button',{name:'удалить'}));
 const dialog=screen.getByRole('dialog',{name:'Удалить участника?'});
 fireEvent.click(within(dialog).getByRole('button',{name:'удалить'}));
 await screen.findByText('Не удалось удалить участника. Попробуйте ещё раз.');
 expect(within(dialog).getByRole('button',{name:'удалить'}).disabled).toBe(false);
 expect(onDeleted).not.toHaveBeenCalled();expect(onClose).not.toHaveBeenCalled();
});
it('keeps the confirmation open after a failed block so it can be retried',async()=>{
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_archive_member'?{error:new Error('offline')}:{data:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'registered'}} onClose={vi.fn()}/>);
 await screen.findByText('Пока нет добавленных элементов');
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 const confirmation=screen.getByRole('dialog',{name:'Архивировать пользователя?'});
 fireEvent.click(within(confirmation).getByRole('button',{name:'архивировать'}));
 await screen.findByText('Не удалось архивировать пользователя. Попробуйте ещё раз.');
 expect(within(confirmation).getByRole('button',{name:'архивировать'}).disabled).toBe(false);
 expect(screen.queryByText('Заблокирован')).toBeNull();
});

it('unblocks a participant and restores the active status in the card and parent list',async()=>{
 const changed=vi.fn();
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_restore_member'?{data:{user_id:'reader',status:'registered',blocked_at:null}}:{data:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'archived',registration_completed_at:'2026-12-01',approved_at:'2026-12-01'}} onClose={vi.fn()} onStatusChange={changed}/>);
 await screen.findByText('Пока нет добавленных элементов');
 fireEvent.click(screen.getByRole('button',{name:'восстановить'}));
 const confirmation=screen.getByRole('dialog',{name:'Восстановить участника?'});
 expect(confirmation.classList.contains('standard-padding')).toBe(true);
 expect(within(confirmation).getByText(/Его книги останутся снятыми с полки/)).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_restore_member',expect.anything());
 fireEvent.click(within(confirmation).getByRole('button',{name:'восстановить'}));
 expect((await screen.findByText('Участник восстановлен')).className).not.toContain('snackbar-error');
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_restore_member',{p_user_id:'reader'});
 expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'active',blocked_at:null}));
 expect(screen.getByRole('button',{name:'архивировать'})).toBeTruthy();
 expect(screen.queryByText('Заблокирован')).toBeNull();
});

it('shows four book characteristics as text with the saved creation date',async()=>{
 supabase.rpc.mockResolvedValue({data:[{id:'book',title:'Длинное название книги',language:'pt',created_at:'2026-12-12T12:00:00Z',offer_type:'продам',price:'50',district:'Lagoa da Conceição'}]});
 const {container}=render(<MemberDialog member={{user_id:'reader',display_name:'Участник',telegram_first_name:'Анна',telegram_last_name:'Иванова',status:'registered'}} onClose={vi.fn()}/>);
 await screen.findByText('Длинное название книги');
 const text=container.querySelector('.member-books li p');
 expect(text.textContent.split(' · ')).toHaveLength(4);
 expect(text.textContent).toContain('12.12.26');expect(text.textContent).toContain('Lagoa da Conceição');
 expect(text.querySelector('svg')).toBeNull();
 expect(screen.getByText('ID')).toBeTruthy();expect(screen.getByText('Местоположение по IP')).toBeTruthy();
});

it('keeps the full year and time without the Russian year abbreviation',()=>{
 const date=memberDate('2026-12-13T10:05:00Z');
 expect(date).toContain('2026, 07:05');
 expect(date).not.toMatch(/\u0433\./u);
 expect(memberDate(null)).toBe('\u2014');
});
it('approves a completed pending member and updates the parent record',async()=>{
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_approve_member'?{data:{user_id:'reader',approved_at:'2026-12-12',status:'active'}}:{data:[]}));
 const changed=vi.fn();render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'telegram_verified',registration_completed_at:'2026-12-11',approved_at:null}} onClose={vi.fn()} onStatusChange={changed}/>);
 fireEvent.click(screen.getByRole('button',{name:'подтвердить участника'}));
 const dialog=screen.getByRole('dialog',{name:'Подтвердить участника?'});
 expect(dialog.classList.contains('standard-padding')).toBe(true);
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_approve_member',expect.anything());
 expect(within(dialog).getByText(/Все его книги/)).toBeTruthy();
 fireEvent.click(within(dialog).getByRole('button',{name:'подтвердить'}));await screen.findByText('Участник подтверждён. Книги опубликованы');expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'active',approved_at:'2026-12-12'}));expect(screen.queryByRole('button',{name:'подтвердить участника'})).toBeNull();
});

it('archives a pending application only after confirmation and keeps its drafts unpublished',async()=>{
 supabase.rpc.mockImplementation(name=>Promise.resolve(name==='bookshelf_archive_member'?{data:{user_id:'reader',status:'archived'}}:{data:[{id:'draft',title:'Черновик',publication_status:'pre_published'}]}));
 const changed=vi.fn();render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'telegram_verified',registration_completed_at:'2026-12-11'}} onClose={vi.fn()} onStatusChange={changed}/>);
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));const dialog=screen.getByRole('dialog',{name:'Архивировать пользователя?'});
 expect(dialog.classList.contains('standard-padding')).toBe(true);
 expect(within(dialog).getByText(/книги, ожидающие публикации, не появятся/)).toBeTruthy();expect(changed).not.toHaveBeenCalled();
 fireEvent.click(within(dialog).getByRole('button',{name:'архивировать'}));await waitFor(()=>expect(changed).toHaveBeenCalledWith(expect.objectContaining({status:'archived'})));
 expect(supabase.rpc.mock.calls.some(([name])=>name==='bookshelf_approve_member')).toBe(false);expect(screen.getByText('Ожидает публикации')).toBeTruthy();
});
