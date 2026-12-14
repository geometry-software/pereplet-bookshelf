import {afterEach,beforeAll,beforeEach,describe,it,expect,vi} from 'vitest';
import {StrictMode} from 'react';
import {render,screen,cleanup,fireEvent,waitFor,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginScreen from '../LoginScreen';
vi.mock('../../../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{auth:{verifyOtp:vi.fn()}}}));
import {loginRequest,supabase} from '../../../lib/supabase';
vi.mock('../../../lib/telegramNavigation',()=>({navigateToTelegram:vi.fn()}));
import {navigateToTelegram} from '../../../lib/telegramNavigation';
const challenge={id:'challenge',secret:'private',bot_url:'https://t.me/pereplet_bookshelf_bot?start=challenge',expires_in:600};
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>{sessionStorage.clear();localStorage.clear();vi.clearAllMocks();loginRequest.mockReset();supabase.auth.verifyOtp.mockReset();loginRequest.mockResolvedValue(challenge);vi.spyOn(window,'open').mockReturnValue(null);});
afterEach(cleanup);
async function openLogin(user) {
 const link=await screen.findByRole('link',{name:'зайти через Telegram'});
 link.addEventListener('click',event=>event.preventDefault());
 await user.click(link);return link;
}
describe('Telegram login',()=>{
 it('prepares a direct link without displaying code fields before the click',async()=>{
  render(<LoginScreen/>);
  const link=await screen.findByRole('link',{name:'зайти через Telegram'});
  expect(link.href).toBe(challenge.bot_url);expect(link.getAttribute('target')).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();expect(screen.queryByRole('tab')).toBeNull();
  expect(window.open).not.toHaveBeenCalled();
 });
 it('does not request duplicate challenges under StrictMode',async()=>{
  render(<StrictMode><LoginScreen/></StrictMode>);
  await screen.findByRole('link',{name:'зайти через Telegram'});
  expect(loginRequest).toHaveBeenCalledTimes(1);
 });
 it('waits for session restoration before preparing Telegram login',async()=>{
  const {rerender}=render(<LoginScreen loading/>);
  expect(loginRequest).not.toHaveBeenCalled();
  rerender(<LoginScreen loading={false}/>);
  await screen.findByRole('link',{name:'зайти через Telegram'});
  expect(loginRequest).toHaveBeenCalledOnce();
 });
 it('uses a normal link without opening a blank tab and verifies six digits',async()=>{
  loginRequest.mockImplementation(async action=>action==='start'?challenge:{token_hash:'one-use'});
  supabase.auth.verifyOtp.mockResolvedValue({data:{session:{user:{id:'reader'}}}});
  const user=userEvent.setup();render(<LoginScreen/>);await openLogin(user);
  expect(window.open).not.toHaveBeenCalled();
  const input=screen.getByLabelText('Введите код из Telegram');
  expect(input.maxLength).toBe(6);expect(input.inputMode).toBe('numeric');
  await user.type(input,'ab01234');expect(input.value).toBe('01234');expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  await user.type(input,'5');
  await waitFor(()=>expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({token_hash:'one-use',type:'magiclink'}));
  expect(loginRequest).toHaveBeenCalledWith('verify',{id:'challenge',secret:'private',code:'012345'});
  expect(localStorage.getItem('pereplet-pending-telegram-login-v3:default')).toBeNull();
 });
 it('restores the code entry after returning from the bot page',async()=>{
  const user=userEvent.setup();const {unmount}=render(<LoginScreen/>);await openLogin(user);
  unmount();render(<LoginScreen/>);
  expect(screen.getByLabelText('Введите код из Telegram')).toBeTruthy();
  expect(screen.getByRole('button',{name:/запросить код повторно \(10\)/}).disabled).toBe(true);
  expect(loginRequest).toHaveBeenCalledOnce();
 });
 it('keeps retry available after a preparation error',async()=>{
  loginRequest.mockRejectedValueOnce(new Error('Нет подключения'));
  const user=userEvent.setup();render(<LoginScreen/>);
  expect(await screen.findByText('Нет подключения')).toBeTruthy();
  loginRequest.mockResolvedValue(challenge);
  await user.click(screen.getByRole('button',{name:'зайти через Telegram'}));
  expect(await screen.findByRole('link',{name:'зайти через Telegram'})).toBeTruthy();
 });
 it.each(['https://example.com/bot','https://t.me/another_bot'])('rejects an unexpected bot address %s',async bot_url=>{
  loginRequest.mockResolvedValue({...challenge,bot_url});render(<LoginScreen/>);
  expect(await screen.findByText(/временно недоступен/)).toBeTruthy();
  expect(screen.queryByRole('link',{name:'зайти через Telegram'})).toBeNull();
  expect(document.querySelector(`a[href="${bot_url}"]`)).toBeNull();expect(window.open).not.toHaveBeenCalled();
 });
 it('accepts a pasted code and allows correction after failure',async()=>{
  loginRequest.mockImplementation(async action=>{if(action==='verify')throw new Error('Код неверный');return challenge;});
  const user=userEvent.setup();render(<LoginScreen/>);await openLogin(user);
  const input=screen.getByLabelText('Введите код из Telegram');await user.click(input);await user.paste('012345');
  expect(await screen.findByText('Код неверный')).toBeTruthy();expect(input.disabled).toBe(false);
  await user.clear(input);await user.type(input,'654321');
  await waitFor(()=>expect(loginRequest).toHaveBeenLastCalledWith('verify',{id:'challenge',secret:'private',code:'654321'}));
 });
 it('blocks the whole page until both verification requests finish',async()=>{
  let finishCode,finishSession;
  loginRequest.mockImplementation(action=>action==='start'?Promise.resolve(challenge):new Promise(resolve=>{finishCode=resolve;}));
  supabase.auth.verifyOtp.mockImplementation(()=>new Promise(resolve=>{finishSession=resolve;}));
  const user=userEvent.setup();render(<LoginScreen/>);await openLogin(user);
  const input=screen.getByLabelText('Введите код из Telegram');await user.type(input,'012345');
  const loader=screen.getByRole('dialog',{name:'Проверяем код…'});
  expect(loader.open).toBe(true);expect(input.disabled).toBe(true);expect(document.body.style.overflow).toBe('hidden');
  expect(fireEvent(loader,new Event('cancel',{cancelable:true}))).toBe(false);
  await act(async()=>{finishCode({token_hash:'one-use'});});expect(screen.getByRole('dialog').open).toBe(true);
  await act(async()=>{finishSession({data:{},error:new Error('Rejected')});});
  expect(screen.queryByRole('dialog')).toBeNull();expect(input.disabled).toBe(false);expect(document.body.style.overflow).toBe('');
 });
 it('expires a pending code and allows preparing a fresh link',async()=>{
  vi.useFakeTimers();
  try {
   render(<LoginScreen/>);
   await act(async()=>{});
   const link=screen.getByRole('link',{name:'зайти через Telegram'});link.addEventListener('click',event=>event.preventDefault());
   await act(async()=>{fireEvent.click(link);});
   await act(async()=>{await vi.advanceTimersByTimeAsync(600000);});
   expect(screen.getByLabelText('Введите код из Telegram').disabled).toBe(true);
   expect(screen.getByRole('button',{name:'запросить код повторно'}).disabled).toBe(false);
  }finally{vi.useRealTimers();}
 });
});

it('records each Telegram click and restores code entry for the same visitor',async()=>{
 const visitor={auth_user_id:'visitor-1',first_visit:'2026-12-13T00:00:00Z',timestamp:'[{"status":"first_visit","date":"2026-12-13T00:00:00Z"}]'};
 const user=userEvent.setup();const {unmount}=render(<LoginScreen visitor={visitor}/>);
 const link=await screen.findByRole('link',{name:'зайти через Telegram'});
 link.addEventListener('click',event=>event.preventDefault());
 await user.click(link);await user.click(link);
 expect(loginRequest.mock.calls.filter(([action])=>action==='opened')).toHaveLength(1);
 unmount();render(<LoginScreen visitor={visitor}/>);
 expect(screen.getByLabelText('Введите код из Telegram')).toBeTruthy();
 expect(loginRequest.mock.calls.filter(([action])=>action==='start')).toHaveLength(1);
});
it('keeps missing code positions as gray zeros without submitting those placeholders',async()=>{
 const user=userEvent.setup();render(<LoginScreen/>);await openLogin(user);
 const input=screen.getByLabelText('Введите код из Telegram');await user.type(input,'0012');
 const card=input.closest('.login-code-card'),digits=[...card.querySelectorAll('.code-digit')];
 expect(input.value).toBe('0012');expect(digits.map(node=>node.textContent).join('')).toBe('001200');
 expect(digits.slice(0,4).every(node=>node.classList.contains('filled'))).toBe(true);
 expect(digits.slice(4).every(node=>node.classList.contains('empty'))).toBe(true);
 expect(card.querySelector('.telegram-code-digits').getAttribute('aria-hidden')).toBe('true');
 expect(screen.getByText(/Получите код в Telegram/).closest('.auth-feedback')).toBeTruthy();
 expect(card.contains(screen.getByText(/Получите код в Telegram/))).toBe(false);
 expect(screen.queryByText(/6 цифр/)).toBeNull();
 expect(loginRequest.mock.calls.filter(([action])=>action==='verify')).toHaveLength(0);
});
it('keeps validation as plain feedback after the code widget',async()=>{
 loginRequest.mockImplementation(async action=>{if(action==='verify')throw new Error('Код неверный');return challenge;});
 const user=userEvent.setup();render(<LoginScreen/>);await openLogin(user);
 const input=screen.getByLabelText('Введите код из Telegram'),card=input.closest('form');
 fireEvent.change(input,{target:{value:'1234'}});fireEvent.submit(card);
 expect(screen.getByText('Введите код полностью.').closest('.auth-feedback')).toBe(card.parentElement.nextElementSibling);
 expect(input.getAttribute('aria-invalid')).toBe('true');expect(card.classList.contains('has-error')).toBe(false);
 fireEvent.change(input,{target:{value:'123456'}});
 expect((await screen.findByText('Код неверный')).closest('.auth-feedback')).toBe(card.parentElement.nextElementSibling);
 expect(document.getElementById('auth-message').closest('form')).toBeNull();
});
it('places preparation errors after the Telegram widget even before the bot is opened',async()=>{
 loginRequest.mockRejectedValue(new Error('Нет подключения'));
 render(<LoginScreen/>);const message=await screen.findByText('Нет подключения');
 expect(message.closest('.auth-feedback')).toBeTruthy();
 expect(screen.getByLabelText('Введите код из Telegram').disabled).toBe(true);
});

it('places the caret after the sixth digit and follows editing selection after a rejected code',async()=>{
 loginRequest.mockImplementation(async action=>{if(action==='verify')throw new Error('Код неверный');return challenge;});
 const user=userEvent.setup();const {container}=render(<LoginScreen/>);await openLogin(user);
 const input=screen.getByLabelText('Введите код из Telegram');await user.type(input,'123456');await screen.findByText('Код неверный');
 fireEvent.focus(input);input.setSelectionRange(6,6);fireEvent.select(input);
 expect(container.querySelector('.telegram-code-caret').style.getPropertyValue('--code-caret')).toBe('6');
 input.setSelectionRange(2,2);fireEvent.select(input);
 expect(container.querySelector('.telegram-code-caret').style.getPropertyValue('--code-caret')).toBe('2');
 fireEvent.blur(input);expect(container.querySelector('.telegram-code-caret')).toBeNull();
});

it('disables resending for ten seconds, counts down and preserves the deadline after remount',async()=>{
 vi.useFakeTimers();
 try{
  const visitor={auth_user_id:'visitor-countdown'};
  const {unmount,container}=render(<LoginScreen visitor={visitor}/>);await act(async()=>{});
  const link=screen.getByRole('link',{name:'зайти через Telegram'});link.addEventListener('click',event=>event.preventDefault());
  fireEvent.click(link);
  expect(screen.getByRole('button',{name:'запросить код повторно (10)'}).disabled).toBe(true);
  expect(container.querySelector('.auth-screen').classList.contains('has-code')).toBe(true);
  await act(async()=>{await vi.advanceTimersByTimeAsync(3000);});
  expect(screen.getByRole('button',{name:'запросить код повторно (7)'}).disabled).toBe(true);
  unmount();render(<LoginScreen visitor={visitor}/>);
  expect(screen.getByRole('button',{name:'запросить код повторно (7)'}).disabled).toBe(true);
  await act(async()=>{await vi.advanceTimersByTimeAsync(7000);});
  fireEvent.change(screen.getByLabelText('Введите код из Telegram'),{target:{value:'12'}});
  const retry=screen.getByRole('link',{name:'запросить код повторно'});retry.addEventListener('click',event=>event.preventDefault());
  fireEvent.click(retry);fireEvent.click(retry);
  expect(screen.getByRole('button',{name:'запросить код повторно (10)'}).disabled).toBe(true);
  expect(screen.getByLabelText('Введите код из Telegram').value).toBe('');
  expect(loginRequest.mock.calls.filter(([action])=>action==='opened')).toHaveLength(2);
  expect(window.open).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('prepares and opens a fresh Telegram link in one click after expiration',async()=>{
 vi.useFakeTimers();
 try{
  let requests=0;
  loginRequest.mockImplementation(async action=>action==='start'?{...challenge,id:++requests===1?'challenge':'fresh',bot_url:`https://t.me/pereplet_bookshelf_bot?start=${requests===1?'challenge':'fresh'}`}:{ok:true});
  render(<LoginScreen/>);await act(async()=>{});
  const first=screen.getByRole('link',{name:'зайти через Telegram'});first.addEventListener('click',event=>event.preventDefault());fireEvent.click(first);
  await act(async()=>{await vi.advanceTimersByTimeAsync(600000);});
  await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'запросить код повторно'}));});
  expect(navigateToTelegram).toHaveBeenCalledWith('https://t.me/pereplet_bookshelf_bot?start=fresh');
  expect(screen.getByRole('button',{name:'запросить код повторно (10)'}).disabled).toBe(true);
  expect(screen.getByLabelText('Введите код из Telegram').disabled).toBe(false);
 }finally{vi.useRealTimers();}
});

it('fits the logo into the remaining mobile height and compacts it when code entry appears',async()=>{
 const originalHeight=window.innerHeight,originalPadding=document.body.style.padding;
 const width=vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockImplementation(function(){return this.classList.contains('auth-brand-region')?327:0;});
 const brandWidth=vi.spyOn(HTMLElement.prototype,'offsetWidth','get').mockImplementation(function(){return this.classList.contains('brand-identity')?400:0;});
 const brandHeight=vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockImplementation(function(){return this.classList.contains('brand-identity')?120:0;});
 const contentHeight=vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockImplementation(function(){return this.classList.contains('auth-action-region')?400:0;});
 let unmount;
 try{
  window.innerHeight=740;document.body.style.padding='24px';
  const view=render(<LoginScreen/>);unmount=view.unmount;
  const region=view.container.querySelector('.auth-brand-region'),screenNode=view.container.querySelector('.auth-screen');
  const before=parseFloat(region.style.height);
  await openLogin(userEvent.setup());
  expect(screenNode.style.getPropertyValue('--auth-viewport-height')).toBe('692px');
  expect(parseFloat(region.style.height)).toBeLessThan(before);
  expect(parseFloat(region.style.height)+400+32).toBeLessThanOrEqual(692);
 }finally{unmount?.();width.mockRestore();brandWidth.mockRestore();brandHeight.mockRestore();contentHeight.mockRestore();window.innerHeight=originalHeight;document.body.style.padding=originalPadding;}
});
