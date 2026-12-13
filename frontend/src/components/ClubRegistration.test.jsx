import {beforeAll,beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,cleanup,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClubRegistration from './ClubRegistration';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{rpc:vi.fn(),auth:{verifyOtp:vi.fn()}}}));
import {loginRequest,supabase} from '../lib/supabase';
const challenge={id:'challenge',secret:'private',bot_url:'https://t.me/pereplet_bookshelf_bot?start=challenge',expires_in:600};
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();loginRequest.mockImplementation(async action=>action==='verify'?{token_hash:'token'}:challenge);supabase.auth.verifyOtp.mockResolvedValue({data:{session:{user:{id:'reader'}}}});});afterEach(cleanup);
const profile={user_id:'reader',display_name:'Telegram Name'};
const districts={items:[{id:'centro',title:'Centro'}],loading:false,error:'',refresh:vi.fn().mockResolvedValue()};
it('cancels back to Telegram and code entry without completing registration',async()=>{
 const user=userEvent.setup(),complete=vi.fn();render(<ClubRegistration profile={profile} districts={districts} onComplete={complete}/>);
 expect(screen.getByRole('dialog',{name:'ура! вы попали в PEREPLET'})).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'закрыть'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 const link=await screen.findByRole('link',{name:'зайти через Telegram'});
 expect(screen.queryByRole('button',{name:'Зарегистрироваться в книжном клубе'})).toBeNull();
 expect(complete).not.toHaveBeenCalled();expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_complete_registration',expect.anything());
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_record_activity',{p_status:'registration_opened'});
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_record_activity',{p_status:'registration_cancelled'});
 link.addEventListener('click',event=>event.preventDefault());await user.click(link);
 await user.type(screen.getByLabelText('Введите код из Telegram'),'012345');
 await screen.findByRole('dialog',{name:'ура! вы попали в PEREPLET'});
 expect(complete).not.toHaveBeenCalled();
});
it('saves a single profile response before opening the catalog',async()=>{
 const saved={...profile,display_name:'Анна',district_id:'centro',registration_completed_at:'2026-12-10T00:00:00Z'};
 const single=vi.fn().mockResolvedValue({data:saved});supabase.rpc.mockReturnValue({single});
 const complete=vi.fn(),user=userEvent.setup();render(<ClubRegistration profile={profile} districts={districts} onComplete={complete}/>);
 await user.clear(screen.getByLabelText('Ваше имя'));await user.type(screen.getByLabelText('Ваше имя'),'Анна');
 await user.click(screen.getByRole('combobox',{name:'Район'}));await user.click(screen.getByRole('option',{name:'Centro'}));
 await user.click(screen.getByRole('button',{name:'Завершить регистрацию'}));
 await waitFor(()=>expect(complete).toHaveBeenCalledWith(saved));
 expect(single).toHaveBeenCalledOnce();
 expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_complete_registration',{p_name:'Анна',p_district_id:'centro',p_custom_district:null});
});
it('keeps event pickup out of home districts and closes with the corner icon',async()=>{
 const user=userEvent.setup();render(<ClubRegistration profile={profile} districts={{...districts,items:[...districts.items,{id:'new-year-event',title:'принесу на Новый год'}]}} onComplete={vi.fn()}/>);
 await user.click(screen.getByRole('combobox',{name:'Район'}));
 expect(screen.queryByRole('option',{name:/принесу на Новый год/})).toBeNull();
 expect(screen.getByRole('option',{name:'Centro'})).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Закрыть окно'}));
 expect(screen.queryByRole('dialog')).toBeNull();
});
