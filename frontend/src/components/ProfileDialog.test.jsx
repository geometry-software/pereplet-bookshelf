import {afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ProfileDialog from './ProfileDialog';
vi.mock('../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>vi.clearAllMocks());
afterEach(cleanup);
it('loads the saved contact and updates the account only after saving succeeds',async()=>{
 const profile={user_id:'reader',display_name:'Анна',username:'login_name',district_id:'centro',telegram_url:'https://t.me/contact_name'};
 const onSave=vi.fn(),onClose=vi.fn();
 let resolve;
 supabase.rpc.mockReturnValue({single:()=>new Promise(r=>{resolve=r;})});
 render(<ProfileDialog profile={profile} districts={{items:[{id:'centro',title:'Centro'},{id:'campeche',title:'Campeche'}]}} onSave={onSave} onClose={onClose}/>);
 const input=screen.getByLabelText('Мой Telegram');
 expect(input.value).toBe('contact_name');
 fireEvent.click(screen.getByRole('combobox',{name:'Район'}));
 fireEvent.click(screen.getByRole('option',{name:'Campeche'}));
 fireEvent.change(input,{target:{value:'new_contact'}});
 fireEvent.change(screen.getByLabelText('Имя участника'),{target:{value:'Мария'}});
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_update_profile',{p_name:'Мария',p_telegram_url:'https://t.me/new_contact',p_district_id:'campeche'}));
 expect(onSave).not.toHaveBeenCalled();
 expect(screen.getByRole('dialog',{name:'Сохраняем профиль…'})).toBeTruthy();
 resolve({data:{...profile,display_name:'Мария',telegram_url:'https://t.me/new_contact'}});
 await waitFor(()=>expect(onClose).toHaveBeenCalledOnce());
 expect(onSave.mock.calls[0][0].telegram_url).toBe('https://t.me/new_contact');
});

it('offers sign-out on the left of the profile actions without submitting changes',()=>{
 const logout=vi.fn().mockResolvedValue(true);
 render(<ProfileDialog profile={{display_name:'Анна',username:'reader'}} onSave={vi.fn()} onClose={vi.fn()} onSignOut={logout}/>);
 const button=screen.getByRole('button',{name:'выйти'});
 expect(button.closest('.profile-actions')).toBeTruthy();
 expect(button.className).toBe('profile-logout');
 fireEvent.click(button);expect(logout).toHaveBeenCalledOnce();expect(supabase.rpc).not.toHaveBeenCalled();
});

it('highlights empty name and Telegram together and does not send a profile request',async()=>{
 const onSave=vi.fn();render(<ProfileDialog profile={{display_name:'   ',username:'',district_id:'centro'}} onSave={onSave} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 const name=screen.getByLabelText('Имя участника'),telegram=screen.getByLabelText('Мой Telegram');
 expect(name.getAttribute('aria-invalid')).toBe('true');expect(telegram.getAttribute('aria-invalid')).toBe('true');
 expect(await screen.findByText('Ошибка валидации. Проверьте выделенные поля.')).toBeTruthy();
 expect(document.getElementById('profile-telegram-error').textContent).toBe('введите логин telegram');
 expect(supabase.rpc).not.toHaveBeenCalled();expect(onSave).not.toHaveBeenCalled();
 fireEvent.change(name,{target:{value:'Анна'}});
 expect(name.getAttribute('aria-invalid')).toBe('false');expect(telegram.getAttribute('aria-invalid')).toBe('true');
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));expect(supabase.rpc).not.toHaveBeenCalled();
 fireEvent.change(telegram,{target:{value:'anna_reader'}});
 expect(telegram.getAttribute('aria-invalid')).toBe('false');
});
it('rejects an invalid Telegram contact in the profile before saving',()=>{
 render(<ProfileDialog profile={{display_name:'Анна',telegram_url:'https://example.org/reader',district_id:'centro'}} onSave={vi.fn()} onClose={vi.fn()}/>);
 fireEvent.change(screen.getByLabelText('Мой Telegram'),{target:{value:'not a telegram login'}});
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 expect(screen.getByLabelText('Мой Telegram').getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByLabelText('Имя участника').getAttribute('aria-invalid')).toBe('false');
 expect(supabase.rpc).not.toHaveBeenCalled();
});

it('trims outer whitespace before saving a Telegram username',async()=>{
 const saved={display_name:'Анна',username:'reader',district_id:'centro'};
 supabase.rpc.mockReturnValue({single:()=>Promise.resolve({data:saved})});
 render(<ProfileDialog profile={saved} onSave={vi.fn()} onClose={vi.fn()}/>);
 fireEvent.change(screen.getByLabelText('Мой Telegram'),{target:{value:'   @reader_new   '}});
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_update_profile',expect.objectContaining({p_telegram_url:'https://t.me/reader_new'})));
 expect(screen.getByLabelText('Мой Telegram').value).toBe('@reader_new');
});
it('checks the current Telegram value with a gray shortcut without submitting the profile',()=>{
 render(<ProfileDialog profile={{display_name:'Анна',username:'reader',district_id:'centro'}} onSave={vi.fn()} onClose={vi.fn()}/>);
 const input=screen.getByLabelText('Мой Telegram'),shortcut=screen.getByRole('link',{name:'Открыть Telegram'});
 expect(input.parentElement.className).toBe('input-field-row');
 expect(shortcut.querySelector('.lucide-check')).toBeTruthy();
 fireEvent.change(input,{target:{value:'@another_reader'}});
 expect(shortcut.getAttribute('href')).toBe('https://t.me/another_reader');
 expect(shortcut.getAttribute('target')).toBeNull();
 fireEvent.change(input,{target:{value:'another reader'}});fireEvent.click(shortcut);
 expect(shortcut.getAttribute('href')).toBe('#');
 expect(input.getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByText('уберите пробелы внутри логина')).toBeTruthy();
 expect(supabase.rpc).not.toHaveBeenCalled();
});
