import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import App from './App';
import useAccount from './hooks/useAccount';
import {loadTelegramAvatar} from './lib/telegramAvatarCache';
vi.mock('./lib/telegramAvatarCache',()=>({loadTelegramAvatar:vi.fn(),setAvatarOwner:vi.fn()}));
vi.mock('./hooks/useAccount',()=>({default:vi.fn()}));
vi.mock('./hooks/useDistricts',()=>({default:()=>({items:[],loading:false})}));
vi.mock('./pages/auth/LoginScreen',()=>({default:({notice})=> <div>Страница входа{notice&&<p role="status">{notice}</p>}</div>}));
vi.mock('./pages/catalog/Catalog',()=>({default:()=> <div>Каталог</div>}));
vi.mock('./pages/auth/components/ClubRegistration',()=>({default:()=> <div>Регистрация клуба</div>}));
vi.mock('./pages/participants/AdminUsers',()=>({default:()=>null}));
beforeEach(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(()=>{cleanup();vi.clearAllMocks();});
it('shows only the blocking loader until the session and profile are resolved',()=>{
 useAccount.mockReturnValue({loading:true,ready:false,authenticated:false});
 const {container,rerender}=render(<App/>);
 expect(screen.getByRole('dialog',{name:'Проверяем вход…'})).toBeTruthy();
 expect(screen.queryByText('Страница входа')).toBeNull();
 expect(container.querySelector('footer')).toBeNull();
 expect(document.body.style.overflow).toBe('hidden');
 useAccount.mockReturnValue({loading:false,ready:true,authenticated:true,user:{id:'reader'}});
 rerender(<App/>);
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.getByText('Каталог')).toBeTruthy();
 expect(screen.queryByText('Страница входа')).toBeNull();
 expect(document.body.style.overflow).not.toBe('hidden');
});
it('shows login only after confirming there is no active session',()=>{
 useAccount.mockReturnValue({loading:true,ready:false,authenticated:false});
 const {rerender}=render(<App/>);
 expect(screen.queryByText('Страница входа')).toBeNull();
 useAccount.mockReturnValue({loading:false,ready:false,authenticated:false});
 rerender(<App/>);
 expect(screen.getByText('Страница входа')).toBeTruthy();
});

it('shows archived access as a neutral notice followed by a page refresh button',()=>{
 useAccount.mockReturnValue({loading:false,ready:false,authenticated:false,blocked:true});
 render(<App/>);
 const notice=screen.getByRole('status');
 expect(notice.textContent).toContain('Ваш аккаунт заархивирован');
 expect(screen.queryByRole('alert')).toBeNull();
 expect(notice.nextElementSibling).toBe(screen.getByRole('button',{name:'обновить'}));
 expect(screen.queryByText('Регистрация клуба')).toBeNull();
});
it('unmounts the catalog after deletion and explains the reason on guest login',()=>{
 useAccount.mockReturnValue({loading:false,ready:true,authenticated:true,user:{id:'reader'}});
 const {rerender}=render(<App/>);expect(screen.getByText('Каталог')).toBeTruthy();
 useAccount.mockReturnValue({loading:false,ready:false,authenticated:false,deleted:true,user:{id:'reader'}});
 rerender(<App/>);expect(screen.queryByText('Каталог')).toBeNull();
 expect(screen.getByRole('status').textContent).toContain('удалён администратором');
 useAccount.mockReturnValue({loading:false,ready:false,authenticated:false,user:{id:'guest',is_anonymous:true},accessNotice:'Ваш аккаунт удалён администратором.'});
 rerender(<App/>);expect(screen.getByRole('status').textContent).toContain('удалён администратором');
 expect(screen.queryByText('Каталог')).toBeNull();
});

it('warms the avatar at initialization and does not reload it for ordinary profile edits',()=>{
 const account={loading:false,ready:true,authenticated:true,user:{id:'reader'},profile:{user_id:'reader',avatar_path:'reader/photo.jpg'}};useAccount.mockReturnValue(account);
 const {rerender}=render(<App/>);expect(loadTelegramAvatar).toHaveBeenCalledOnce();
 useAccount.mockReturnValue({...account,profile:{...account.profile,display_name:'New name'}});rerender(<App/>);expect(loadTelegramAvatar).toHaveBeenCalledOnce();
});
