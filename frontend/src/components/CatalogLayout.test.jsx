import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {StrictMode} from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import Catalog from './Catalog';
import AdminUsers from './AdminUsers';
const mocks=vi.hoisted(()=>{
 let snapshot={books:[],pending:new Set(),loading:false,error:''};
 return {setBooks:books=>{snapshot={...snapshot,books};},store:{subscribe:()=>()=>{},getSnapshot:()=>snapshot,start:vi.fn(),load:vi.fn().mockResolvedValue(true)}};
});
vi.mock('../lib/bookStore',()=>({createBookStore:()=>mocks.store}));
vi.mock('../lib/supabase',()=>({supabase:{channel:vi.fn(()=>{const c={on:vi.fn(()=>c),subscribe:vi.fn(()=>c)};return c;}),removeChannel:vi.fn(),realtime:{setAuth:vi.fn().mockResolvedValue()},rpc:vi.fn(),auth:{signOut:vi.fn()}}}));
import {supabase} from '../lib/supabase';
const base={user:{id:'reader'},profile:{display_name:'Анна',username:'reader',approved_at:'2026-12-01'},session:{access_token:'token'},districts:{items:[],loading:false}};
const row=(id,owner='reader',state='published')=>({id,title:'Книга '+id,owner_user_id:owner,owner_name:'Вера',telegram_url:'https://t.me/reader',language:'ru',offer_type:'отдам',created_at:'2026-12-01',available:true,publication_status:state});
function mount(props=base,path='/'){return render(<MemoryRouter initialEntries={[path]}><Routes><Route element={<Catalog {...props}/>}><Route index element={null}/><Route path="/users" element={<AdminUsers/>}/></Route></Routes></MemoryRouter>);}
beforeEach(()=>{vi.clearAllMocks();localStorage.clear();mocks.setBooks([]);supabase.rpc.mockResolvedValue({data:{total:0,users:[]}});HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(cleanup);
it('filters all and my books locally without any additional list loads',async()=>{
 mocks.setBooks([row('one'),row('two','other'),row('draft','reader','pre_published')]);mount();
 await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());
 const all=screen.getByRole('button',{name:'Книг на полке: 2'}),mine=screen.getByRole('button',{name:'Моё'});
 expect(screen.getAllByRole('heading',{level:3}).map(n=>n.textContent)).toEqual(['Книга two','Книга one']);
 const before=mocks.store.load.mock.calls.length;
 for(let i=0;i<3;i++){fireEvent.click(mine);expect(mine.getAttribute('aria-label')).toBe('Моё: 2');expect(all.getAttribute('aria-label')).toBe('Книг на полке');expect(screen.getByText('Ожидает публикации')).toBeTruthy();expect(screen.getByRole('img',{name:/Книжная полка:/}).getAttribute('aria-label')).not.toContain('Книга two');fireEvent.click(all);}
 expect(mocks.store.load).toHaveBeenCalledTimes(before);expect(mocks.store.start).toHaveBeenCalledOnce();
});
it('hides actions and contact footers in the pending public catalog but shows private drafts',async()=>{
 mocks.setBooks([row('public','other'),row('draft','reader','pre_published')]);mount({...base,profile:{...base.profile,approved_at:null}});
 expect(screen.queryByText('написать владельцу:')).toBeNull();expect(screen.queryByRole('button',{name:/Поставить лайк/})).toBeNull();expect(screen.queryByRole('button',{name:/Действия с книгой/})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Моё'}));expect(screen.getByText('Ожидает публикации')).toBeTruthy();expect(screen.getByRole('button',{name:/Действия с книгой/})).toBeTruthy();expect(screen.getByRole('button',{name:'добавить'})).toBeTruthy();
});
it('offers the first-book action in an empty personal catalog',()=>{
 mount({...base,profile:{...base.profile,approved_at:null}});fireEvent.click(screen.getByRole('button',{name:'Моё'}));fireEvent.click(screen.getByRole('button',{name:'добавить первую книгу'}));expect(screen.getByRole('dialog',{name:'Добавить книгу на полку'})).toBeTruthy();
});
it('gives the administrator settings on every book and no personal tab',()=>{
 mocks.setBooks([row('other','other')]);mount({...base,isAdmin:true});expect(screen.queryByRole('button',{name:/Моё/})).toBeNull();fireEvent.click(screen.getByRole('button',{name:/Действия с книгой/}));expect(screen.getByRole('menuitem',{name:'Редактировать книгу'})).toBeTruthy();expect(screen.getByRole('menuitem',{name:'Удалить книгу'})).toBeTruthy();
});
it('restores user sorting when reopening the users page',async()=>{
 supabase.rpc.mockResolvedValue({data:{total:2,users:[{user_id:'a',display_name:'Анна',district:'Zulu',status:'active'},{user_id:'b',display_name:'Вера',district:'Alpha',status:'active'}]}});
 mount({...base,isAdmin:true},'/users');await screen.findByText('Анна',{selector:'.member-name'});fireEvent.click(screen.getByRole('button',{name:'Район'}));fireEvent.click(screen.getByRole('button',{name:'Район'}));
 fireEvent.click(screen.getByRole('button',{name:'Книг на полке'}));fireEvent.click(screen.getByRole('button',{name:/^Пользователи/}));await screen.findByText('Анна',{selector:'.member-name'});expect(screen.getByRole('columnheader',{name:'Район'}).getAttribute('aria-sort')).toBe('descending');expect(screen.getAllByRole('row')[1].textContent).toContain('Анна');
});
it('finishes users loading even after a failed request and repeated navigation',async()=>{
 let requests=[];supabase.rpc.mockImplementation(name=>name==='bookshelf_all_members'?new Promise(resolve=>requests.push(resolve)):Promise.resolve({data:[]}));
 const props={...base,isAdmin:true};const {container}=render(<StrictMode><MemoryRouter initialEntries={['/users']}><Routes><Route element={<Catalog {...props}/>}><Route index element={null}/><Route path="/users" element={<AdminUsers/>}/></Route></Routes></MemoryRouter></StrictMode>);
 for(let i=0;i<3;i++){
  await waitFor(()=>expect(requests.length).toBeGreaterThan(0));requests.splice(0).forEach(resolve=>resolve(i===1?{error:new Error('offline')}:{data:{users:[],total:0}}));
  await waitFor(()=>expect(container.querySelector('.login-loader[open]')).toBeNull());
  if(i<2){fireEvent.click(screen.getByRole('button',{name:'Книг на полке'}));fireEvent.click(screen.getByRole('button',{name:/^Пользователи/}));}
 }
});
