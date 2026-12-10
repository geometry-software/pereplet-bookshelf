import {beforeAll,beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClubRegistration from './ClubRegistration';
vi.mock('../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>vi.clearAllMocks());afterEach(cleanup);
const profile={user_id:'reader',display_name:'Telegram Name'};
const districts={items:[{id:'centro',title:'Центр (Centro)'}],loading:false,error:'',refresh:vi.fn().mockResolvedValue()};
it('can postpone registration and resume it without Telegram login',async()=>{
 const user=userEvent.setup();render(<ClubRegistration profile={profile} districts={districts} onComplete={vi.fn()}/>);
 expect(screen.getByRole('dialog')).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'позже'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.queryByText('Подключиться к Telegram')).toBeNull();
 await user.click(screen.getByRole('button',{name:'Зарегистрироваться в книжном клубе'}));
 expect(screen.getByRole('dialog')).toBeTruthy();
});
it('saves a single profile response before opening the catalog',async()=>{
 const saved={...profile,display_name:'Анна',district_id:'centro',registration_completed_at:'2026-12-10T00:00:00Z'};
 const single=vi.fn().mockResolvedValue({data:saved});supabase.rpc.mockReturnValue({single});
 const complete=vi.fn(),user=userEvent.setup();render(<ClubRegistration profile={profile} districts={districts} onComplete={complete}/>);
 await user.clear(screen.getByLabelText('Ваше имя'));await user.type(screen.getByLabelText('Ваше имя'),'Анна');
 await user.selectOptions(screen.getByRole('combobox',{name:'Район'}),'centro');
 await user.click(screen.getByRole('button',{name:'Завершить регистрацию'}));
 await waitFor(()=>expect(complete).toHaveBeenCalledWith(saved));
 expect(single).toHaveBeenCalledOnce();
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_complete_registration',{p_name:'Анна',p_district_id:'centro'});
});

it('keeps event pickup out of the home district choices',()=>{
 render(<ClubRegistration profile={profile} districts={{...districts,items:[...districts.items,{id:'new-year-event',title:'ОТДАМ НА НОВОМ ГОДУ',kind:'event'}]}} onComplete={vi.fn()}/>);
 expect(screen.queryByRole('option',{name:/ОТДАМ НА НОВОМ ГОДУ/})).toBeNull();
 expect(screen.getByRole('option',{name:'Центр (Centro)'})).toBeTruthy();
});
