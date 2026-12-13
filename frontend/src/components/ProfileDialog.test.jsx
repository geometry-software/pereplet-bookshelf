import {afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ProfileDialog from './ProfileDialog';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn().mockResolvedValue({}),supabase:{rpc:vi.fn(),channel:vi.fn(()=>{const c={on:vi.fn(()=>c),subscribe:vi.fn(()=>c)};return c;}),removeChannel:vi.fn()}}));
import {supabase} from '../lib/supabase';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
beforeEach(()=>vi.clearAllMocks());afterEach(cleanup);
it('shows fixed Telegram identity in a read-only field with a photo and saves only editable club fields',async()=>{
 const profile={display_name:'Анна',telegram_first_name:'Anna',telegram_last_name:'Reader',telegram_username:'anna_reader',district_id:'centro'};
 const onSave=vi.fn(),onClose=vi.fn();supabase.rpc.mockReturnValue({single:()=>Promise.resolve({data:{...profile,display_name:'Мария'}})});
 const {container}=render(<ProfileDialog profile={profile} districts={{items:[{id:'centro',title:'Centro'}]}} onSave={onSave} onClose={onClose}/>);
 expect(screen.getByRole('group',{name:'Профиль Telegram'})).toBeTruthy();expect(screen.getByText('Anna Reader')).toBeTruthy();expect(screen.getByText('@anna_reader')).toBeTruthy();
 expect(container.querySelector('.telegram-avatar').style.getPropertyValue('--avatar-size')).toBe('92px');expect(screen.queryByLabelText('Мой Telegram')).toBeNull();
 fireEvent.change(screen.getByLabelText('Имя участника Pereplet bookshelf'),{target:{value:'Мария'}});fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(onClose).toHaveBeenCalledOnce());expect(onSave).toHaveBeenCalled();
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_update_member_profile',{p_name:'Мария',p_district_id:'centro',p_custom_district:null});
});
it('validates editable name and district without a request',()=>{
 render(<ProfileDialog profile={{display_name:''}} onSave={vi.fn()} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));expect(screen.getByLabelText('Имя участника Pereplet bookshelf').getAttribute('aria-invalid')).toBe('true');expect(screen.getByRole('combobox',{name:'Район'}).getAttribute('aria-invalid')).toBe('true');expect(supabase.rpc).not.toHaveBeenCalled();
});
it('preserves edits, opens activity immediately and keeps logout only in the profile',async()=>{
 supabase.rpc.mockResolvedValue({data:{events:[],has_more:false}});const logout=vi.fn().mockResolvedValue(true);
 render(<ProfileDialog profile={{display_name:'Анна',district_id:'centro'}} onSave={vi.fn()} onClose={vi.fn()} onSignOut={logout}/>);
 expect(screen.getByRole('button',{name:'выйти'})).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Имя участника Pereplet bookshelf'),{target:{value:'Мария'}});fireEvent.click(screen.getByRole('tab',{name:'диагностика'}));await screen.findByText('Пока нет добавленных элементов');
 expect(screen.queryByRole('button',{name:'выйти'})).toBeNull();
 expect(screen.getByRole('group',{name:'Версия'}).querySelector('details').dataset.expanded).toBe('true');
 expect(document.querySelector('.application-name').textContent).toBe('pereplet_bookshelf');
 expect(document.querySelector('.application-version').textContent).toMatch(/^\d+\.\d+\.\d+$/);
 const activity=screen.getByRole('group',{name:/Активность пользователей/});expect(activity.querySelector('details').dataset.expanded).toBe('false');
 fireEvent.click(activity.querySelector('summary'));expect(activity.querySelector('details').dataset.expanded).toBe('true');expect(screen.getByRole('group',{name:'Версия'}).querySelector('details').dataset.expanded).toBe('false');
 fireEvent.click(screen.getByRole('group',{name:'Версия'}).querySelector('summary'));expect(activity.querySelector('details').dataset.expanded).toBe('false');expect(screen.queryByRole('combobox',{name:'Анимации'})).toBeNull();
 const manual=vi.fn();window.addEventListener('pereplet:request-app-update',manual,{once:true});fireEvent.click(screen.getByRole('button',{name:'обновить'}));expect(manual).toHaveBeenCalledOnce();expect(screen.queryByText('все участники')).toBeNull();
 fireEvent.click(screen.getByRole('tab',{name:'профиль'}));expect(screen.getByLabelText('Имя участника Pereplet bookshelf').value).toBe('Мария');
 fireEvent.click(screen.getByRole('button',{name:'выйти'}));expect(logout).toHaveBeenCalledOnce();
});

it('shows bulk actions only for the administrator',()=>{
 const {rerender}=render(<ProfileDialog profile={{display_name:'Анна'}} onClose={vi.fn()} onSave={vi.fn()}/>);
 expect(screen.queryByRole('tab',{name:'действия'})).toBeNull();
 rerender(<ProfileDialog profile={{display_name:'Анна'}} isAdmin onClose={vi.fn()} onSave={vi.fn()}/>);
 fireEvent.click(screen.getByRole('tab',{name:'действия'}));
 expect(screen.getByRole('button',{name:'изменить'})).toBeTruthy();
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 expect(supabase.rpc).not.toHaveBeenCalled();
});
