import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import MemberDialog,{memberDate} from './MemberDialog';
vi.mock('../../../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../../../lib/supabase';
beforeEach(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
 supabase.rpc.mockResolvedValue({data:[]});
});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('renders the requested participant fields, colored membership and collapsed date tracker',async()=>{
 const member={user_id:'participant-1',display_name:'Hidden club name',telegram_first_name:'Анна',telegram_last_name:'Иванова',username:'reader',district:null,status:'active',approved_at:'2026-12-13',verified_at:'2026-12-13',is_admin:true,first_visit:'2026-12-13T10:00:00Z',timestamp:JSON.stringify([{status:'first_visit',date:'2026-12-13T10:00:00Z'},{status:'telegram_requested',date:'2026-12-13T10:05:00Z'},{status:'verification_failed',date:'2026-12-13T10:05:30Z'},{status:'telegram_verified',date:'2026-12-13T10:06:00Z'}])};
 const {container}=render(<MemberDialog member={member} onClose={vi.fn()}/>);
 expect([...container.querySelectorAll('.member-details dt')].map(node=>node.textContent)).toEqual(['ID','Имя участника','Местоположение по IP','Имя из Telegram','Фамилия из Telegram','Telegram','Район','Статус','Дата первого визита','Членство']);
 expect(screen.getByText('Hidden club name')).toBeTruthy();
 const firstVisit=screen.getByText('Дата первого визита').nextElementSibling;
 expect(firstVisit.textContent).toBe(memberDate(member.first_visit));
 expect(screen.queryByText('Роль:')).toBeNull();
 expect(screen.getByRole('link',{name:'@reader'}).getAttribute('href')).toBe('https://t.me/reader');
 expect(container.querySelector('.membership-chip.registered').textContent).toBe('Участник');
 expect(container.querySelector('.member-books').open).toBe(false);
 expect(container.querySelector('.member-personal').open).toBe(true);
 expect(screen.queryByRole('button',{name:'архивировать'})).toBeNull();
 expect(screen.queryByRole('button',{name:'удалить'})).toBeNull();
 const details=container.querySelector('.activity-tracker');
 expect(details.open).toBe(false);
 fireEvent.click(screen.getByRole('group',{name:/^История регистрации/}).querySelector('summary'));
 expect(details.open).toBe(true);
 expect(container.querySelector('.member-personal').open).toBe(false);
 fireEvent.click(screen.getByRole('group',{name:/Книги участника/}).querySelector('summary'));
 expect(details.open).toBe(false);expect(container.querySelector('.member-books').open).toBe(true);
 expect(details.querySelectorAll('li')).toHaveLength(4);
 expect([...details.querySelectorAll('time')].map(node=>node.dateTime)).toEqual(['2026-12-13T10:06:00Z','2026-12-13T10:05:30Z','2026-12-13T10:05:00Z','2026-12-13T10:00:00Z']);
 await waitFor(()=>expect(screen.getByText('Пока нет добавленных элементов')).toBeTruthy());
});


it('permanently deletes a member and their books only after explicit confirmation',async()=>{
 const onDeleted=vi.fn(),onClose=vi.fn();
 let complete;
 supabase.rpc.mockImplementation(name=>name==='bookshelf_delete_member'?new Promise(resolve=>{complete=resolve;}):Promise.resolve({data:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'active'}} onClose={onClose} onDeleted={onDeleted}/>);
 await screen.findByText('Пока нет добавленных элементов');
 expect(screen.getByRole('button',{name:'удалить'}).className).toContain('profile-logout');
 expect(screen.getByRole('button',{name:'архивировать'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'удалить'}));
 const dialog=screen.getByRole('dialog',{name:'Удалить участника?'});
 expect(within(dialog).getByText('Внимание! Все данные пользователя будут удалены. Это действие безвозвратно.')).toBeTruthy();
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

it.each(['telegram_verified','active','archived'])('shows archive or restore in the information card: %s',async status=>{
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status,registration_completed_at:'2026-12-12'}} onClose={vi.fn()}/>);
 await screen.findByText('Пока нет добавленных элементов');
 expect(screen.queryByRole('button',{name:'подтвердить'})).toBeNull();
 expect(screen.getByRole('button',{name:status==='archived'?'восстановить':'архивировать'})).toBeTruthy();
 expect(screen.getByRole('button',{name:'удалить'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
});

it('shows only ID, location and status for a guest without Telegram verification',async()=>{
 const {container}=render(<MemberDialog member={{user_id:'guest',display_name:'Гость',status:'visitor'}} onClose={vi.fn()}/>);
 expect([...container.querySelectorAll('.member-details dt')].map(node=>node.textContent)).toEqual(['ID','Местоположение по IP','Статус','Дата первого визита']);
 expect(screen.getByText('Первый визит')).toBeTruthy();
 await screen.findByText('Пока нет добавленных элементов');
});
it('hides membership before approval and lists exactly the nine tracked registration events',async()=>{
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'telegram_verified',verified_at:'2026-12-13',registration_completed_at:'2026-12-13'}} onClose={vi.fn()}/>);
 expect(screen.queryByText('Членство')).toBeNull();expect(screen.getByText('Имя из Telegram')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'События регистрации'}));
 const popup=screen.getByRole('dialog',{name:'События регистрации'});
 expect(popup.querySelectorAll('li')).toHaveLength(9);
 expect(within(popup).getByText('Первый визит').className).toContain('tone-green');
 expect(within(popup).getByText('Неверный код').className).toContain('tone-red');
 expect(within(popup).getByText('Участник архивирован').className).toContain('tone-gray');
 expect(within(popup).queryByText('Код отправлен')).toBeNull();
 await screen.findByText('Пока нет добавленных элементов');
});

it('archives from the card, then offers restoration immediately without closing the card',async()=>{
 const changed=vi.fn();
 supabase.rpc.mockImplementation(name=>Promise.resolve({data:name==='bookshelf_archive_member'?{status:'archived',blocked_at:'2026-12-14'}:name==='bookshelf_restore_member'?{status:'registered',blocked_at:null}:[]}));
 render(<MemberDialog member={{user_id:'reader',display_name:'Анна',status:'active',approved_at:'2026-12-12',registration_completed_at:'2026-12-11'}} onClose={vi.fn()} onStatusChange={changed}/>);
 await screen.findByText('Пока нет добавленных элементов');
 fireEvent.click(screen.getByRole('button',{name:'архивировать'}));
 let confirmation=screen.getByRole('dialog',{name:'Архивировать участника?'});
 expect(supabase.rpc.mock.calls.filter(([name])=>name==='bookshelf_archive_member')).toHaveLength(0);
 fireEvent.click(within(confirmation).getByRole('button',{name:'архивировать'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Архивировать участника?'})).toBeNull());
 expect(screen.getByText('Архивирован')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'восстановить'}));
 confirmation=screen.getByRole('dialog',{name:'Восстановить участника?'});
 expect(supabase.rpc.mock.calls.filter(([name])=>name==='bookshelf_restore_member')).toHaveLength(0);
 fireEvent.click(within(confirmation).getByRole('button',{name:'восстановить'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Восстановить участника?'})).toBeNull());
 expect(screen.getByText('Активный')).toBeTruthy();expect(screen.getByRole('button',{name:'архивировать'})).toBeTruthy();
 expect(changed).toHaveBeenCalledTimes(2);
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_delete_member',expect.anything());
});
