import {afterEach,beforeAll,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginScreen from './LoginScreen';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{auth:{verifyOtp:vi.fn()}}}));
import {loginRequest,supabase} from '../lib/supabase';
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>vi.clearAllMocks());
afterEach(cleanup);
const challenge={id:'challenge',secret:'private',bot_url:'https://t.me/pereplet_bookshelf_bot?start=challenge',expires_in:600};
const connect=()=>screen.getByRole('button',{name:'Подключиться к Telegram'});
beforeEach(()=>vi.spyOn(window,'open').mockReturnValue(null));
describe('Telegram login',()=>{
 it('blocks the page throughout code verification and unlocks it on failure',async()=>{
  let finishCode,finishSession;
  loginRequest.mockImplementation(action=>action==='start'?Promise.resolve(challenge):new Promise(resolve=>{finishCode=resolve;}));
  supabase.auth.verifyOtp.mockImplementation(()=>new Promise(resolve=>{finishSession=resolve;}));
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  const input=screen.getByLabelText('Код из Telegram');await user.type(input,'012345');
  const loader=screen.getByRole('dialog',{name:'Проверяем код…'});
  expect(loader.open).toBe(true);expect(input.disabled).toBe(true);
  expect(document.body.style.overflow).toBe('hidden');
  expect(fireEvent(loader,new Event('cancel',{cancelable:true}))).toBe(false);
  await act(async()=>{finishCode({token_hash:'one-use'});});
  expect(screen.getByRole('dialog').open).toBe(true);
  await act(async()=>{finishSession({data:{},error:new Error('Rejected')});});
  expect(screen.queryByRole('dialog')).toBeNull();expect(input.disabled).toBe(false);
  expect(document.body.style.overflow).toBe('');
 });
 it('starts with a single button and no fields',()=>{
  render(<LoginScreen/>);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('tab')).toBeNull();
 });
 it('opens the bot and automatically exchanges six digits for a session',async()=>{
  const popup={opener:window,closed:false,location:{replace:vi.fn()},close:vi.fn()};
  window.open.mockReturnValue(popup);
  loginRequest.mockImplementation(async(action)=>action==='start'?challenge:{token_hash:'one-use'});
  supabase.auth.verifyOtp.mockResolvedValue({data:{session:{user:{id:'reader'}}}});
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  expect(popup.opener).toBeNull();
  expect(popup.location.replace).toHaveBeenCalledWith(challenge.bot_url);
  expect(screen.getByRole('link',{name:'Подключиться к Telegram'}).href).toBe(challenge.bot_url);
  const input=screen.getByLabelText('Код из Telegram');
  expect(input.maxLength).toBe(6);expect(input.inputMode).toBe('numeric');
  await user.type(input,'ab01234');
  expect(input.value).toBe('01234');expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  await user.type(input,'5');
  await waitFor(()=>expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({token_hash:'one-use',type:'magiclink'}));
  expect(loginRequest).toHaveBeenCalledWith('start');
  expect(loginRequest).toHaveBeenCalledWith('verify',{id:'challenge',secret:'private',code:'012345'});
 });
 it('lets the same action reopen the bot when a popup is blocked',async()=>{
  loginRequest.mockResolvedValue(challenge);
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  const link=await screen.findByRole('link',{name:'Подключиться к Telegram'});
  expect(link.href).toBe(challenge.bot_url);expect(link.target).toBe('_blank');
  expect(screen.getByText(/ещё раз, чтобы открыть бота/)).toBeTruthy();
 });
 it('keeps retry available after a server error',async()=>{
  loginRequest.mockRejectedValue(new Error('Нет подключения'));
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  expect(await screen.findByText('Нет подключения')).toBeTruthy();
  expect(connect().disabled).toBe(false);
 });
 it.each(['https://example.com/bot','https://t.me/another_bot'])('rejects an unexpected bot address %s',async(bot_url)=>{
  const popup={opener:null,closed:false,location:{replace:vi.fn()},close:vi.fn()};window.open.mockReturnValue(popup);
  loginRequest.mockResolvedValue({...challenge,bot_url});
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  expect(await screen.findByText(/временно недоступен/)).toBeTruthy();
  expect(popup.close).toHaveBeenCalled();expect(popup.location.replace).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Код из Telegram')).toBeNull();
 });
 it('accepts a pasted code and allows correcting an incorrect one',async()=>{
  loginRequest.mockImplementation(async(action)=>{if(action==='verify')throw new Error('Код неверный');return challenge;});
  const user=userEvent.setup();render(<LoginScreen/>);await user.click(connect());
  const input=screen.getByLabelText('Код из Telegram');
  await user.click(input);await user.paste('012345');
  expect(await screen.findByText('Код неверный')).toBeTruthy();expect(input.disabled).toBe(false);
  await user.clear(input);await user.type(input,'654321');
  await waitFor(()=>expect(loginRequest).toHaveBeenLastCalledWith('verify',{id:'challenge',secret:'private',code:'654321'}));
 });
 it('expires unanswered login and lets the same button request another code',async()=>{
  vi.useFakeTimers();
  try {
   loginRequest.mockResolvedValue(challenge);render(<LoginScreen/>);
   await act(async()=>{fireEvent.click(connect());});
   await act(async()=>{await vi.advanceTimersByTimeAsync(600000);});
   expect(screen.getByText('Время истекло. Подключитесь к Telegram ещё раз.')).toBeTruthy();
   expect(screen.getByLabelText('Код из Telegram').disabled).toBe(true);
   expect(connect().disabled).toBe(false);
  } finally {vi.useRealTimers();}
 });
});
