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
 fireEvent.change(screen.getByLabelText('Имя участника'),{target:{value:'Мария'}});fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(onClose).toHaveBeenCalledOnce());expect(onSave).toHaveBeenCalled();
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_update_member_profile',{p_name:'Мария',p_district_id:'centro',p_custom_district:null});
});
it('validates editable name and district without a request',()=>{
 render(<ProfileDialog profile={{display_name:''}} onSave={vi.fn()} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));expect(screen.getByLabelText('Имя участника').getAttribute('aria-invalid')).toBe('true');expect(screen.getByRole('combobox',{name:'Район'}).getAttribute('aria-invalid')).toBe('true');expect(supabase.rpc).not.toHaveBeenCalled();
});
it('preserves edits between tabs and places logout on a separate row',async()=>{
 supabase.rpc.mockResolvedValue({data:{events:[],has_more:false}});const logout=vi.fn().mockResolvedValue(true);
 render(<ProfileDialog profile={{display_name:'Анна',district_id:'centro'}} onSave={vi.fn()} onClose={vi.fn()} onSignOut={logout}/>);
 fireEvent.change(screen.getByLabelText('Имя участника'),{target:{value:'Мария'}});fireEvent.click(screen.getByRole('tab',{name:'приложение'}));await screen.findByText('больше нет элементов');
 const button=screen.getByRole('button',{name:'выйти из приложения'});
 const manual=vi.fn();window.addEventListener('pereplet:request-app-update',manual,{once:true});fireEvent.click(screen.getByRole('button',{name:'обновить приложение'}));expect(manual).toHaveBeenCalledOnce();expect(button.previousElementSibling.textContent).toBe('закрытьобновить приложение');expect(screen.queryByText('все участники')).toBeNull();
 fireEvent.click(button);expect(logout).toHaveBeenCalledOnce();fireEvent.click(screen.getByRole('tab',{name:'профиль'}));expect(screen.getByLabelText('Имя участника').value).toBe('Мария');
});
