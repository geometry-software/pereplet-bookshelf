import {beforeAll,beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,cleanup,waitFor,act,fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ClubRegistration from './ClubRegistration';
vi.mock('../../../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{rpc:vi.fn(),auth:{verifyOtp:vi.fn()}}}));
import {loginRequest,supabase} from '../../../lib/supabase';
const challenge={id:'challenge',secret:'private',bot_url:'https://t.me/pereplet_bookshelf_bot?start=challenge',expires_in:600};
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();loginRequest.mockImplementation(async action=>action==='verify'?{token_hash:'token'}:challenge);supabase.auth.verifyOtp.mockResolvedValue({data:{session:{user:{id:'reader'}}}});});afterEach(()=>{cleanup();vi.useRealTimers();});
const profile={user_id:'reader',display_name:'Telegram Name'};
const districts={items:[{id:'centro',title:'Centro'}],loading:false,error:'',refresh:vi.fn().mockResolvedValue()};
it('cancels back to Telegram and code entry without completing registration',async()=>{
 const user=userEvent.setup(),complete=vi.fn();render(<ClubRegistration profile={profile} districts={districts} onComplete={complete}/>);
 expect(screen.getByRole('dialog',{name:'ура! вы попали в PEREPLET'})).toBeTruthy();
 expect(screen.getByRole('dialog').querySelector('.form-stack > .account-info-field:last-child')).toBeTruthy();
 expect(document.querySelector('.auth-action-region .account-info-field')).toBeNull();
 expect(document.querySelector('.profile-avatar-row .telegram-avatar').style.getPropertyValue('--avatar-size')).toBe('92px');
 expect(screen.getByRole('combobox',{name:'Байрру'}).textContent).toBe('В каком районе вы живете');
 expect(screen.queryByText(/Введите имя и район, чтобы завершить регистрацию/)).toBeNull();
 await user.click(screen.getByRole('button',{name:'закрыть'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 const link=await screen.findByRole('link',{name:'запросить код повторно'});
 expect(screen.queryByRole('button',{name:'Зарегистрироваться в книжном клубе'})).toBeNull();
 expect(complete).not.toHaveBeenCalled();expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_complete_registration',expect.anything());
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_record_activity',{p_status:'registration_opened'});
 expect(supabase.rpc).not.toHaveBeenCalledWith('bookshelf_record_activity',{p_status:'registration_cancelled'});
 link.addEventListener('click',event=>event.preventDefault());await user.click(link);
 await user.type(screen.getByLabelText('Введите код из Telegram'),'012345');
 await screen.findByRole('dialog',{name:'ура! вы попали в PEREPLET'});
 expect(complete).not.toHaveBeenCalled();
});
it('keeps the book loader until two seconds after the profile response',async()=>{
 vi.useFakeTimers();
 try{
  const saved={...profile,display_name:'Анна',district_id:'centro',registration_completed_at:'2026-12-10T00:00:00Z'};
  let respond;const single=vi.fn(()=>new Promise(resolve=>{respond=resolve;}));supabase.rpc.mockReturnValue({single});
  const complete=vi.fn();render(<ClubRegistration profile={profile} districts={districts} onComplete={complete}/>);
  fireEvent.change(screen.getByLabelText('Имя участника'),{target:{value:'Анна'}});
  fireEvent.click(screen.getByRole('combobox',{name:'Байрру'}));fireEvent.click(screen.getByRole('option',{name:'Centro'}));
  fireEvent.click(screen.getByRole('button',{name:'Создать профиль'}));
  expect(screen.getByRole('dialog',{name:'Создаём профиль…'})).toBeTruthy();
  await act(async()=>{await vi.advanceTimersByTimeAsync(3000);});expect(complete).not.toHaveBeenCalled();
  await act(async()=>{respond({data:saved});});
  await act(async()=>{await vi.advanceTimersByTimeAsync(1999);});expect(complete).not.toHaveBeenCalled();
  await act(async()=>{await vi.advanceTimersByTimeAsync(1);});expect(complete).toHaveBeenCalledWith(saved);
  expect(single).toHaveBeenCalledOnce();
  expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_complete_registration',{p_name:'Анна',p_district_id:'centro',p_custom_district:null});
 }finally{vi.useRealTimers();}
});
it('keeps event pickup out of home districts and closes with the corner icon',async()=>{
 const user=userEvent.setup();render(<ClubRegistration profile={profile} districts={{...districts,items:[...districts.items,{id:'new-year-event',title:'принесу на Новый год'}]}} onComplete={vi.fn()}/>);
 await user.click(screen.getByRole('combobox',{name:'Байрру'}));
 expect(screen.queryByRole('option',{name:/принесу на Новый год/})).toBeNull();
 expect(screen.getByRole('option',{name:'Centro'})).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Закрыть окно'}));
 expect(screen.queryByRole('dialog')).toBeNull();
});
