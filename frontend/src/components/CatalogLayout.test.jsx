import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {StrictMode} from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import Catalog from './Catalog';
import AdminUsers from './AdminUsers';
const mocks=vi.hoisted(()=>{
 const snapshot={books:[],pending:new Set(),loading:false,error:''};
 return {store:{subscribe:()=>()=>{},getSnapshot:()=>snapshot,start:vi.fn(),load:vi.fn().mockResolvedValue(true)}};
});
vi.mock('../lib/bookStore',()=>({createBookStore:()=>mocks.store}));
vi.mock('../lib/supabase',()=>({supabase:{channel:vi.fn(()=>{const channel={on:vi.fn(()=>channel),subscribe:vi.fn(()=>channel)};return channel;}),removeChannel:vi.fn(),realtime:{setAuth:vi.fn().mockResolvedValue()},rpc:vi.fn(),auth:{signOut:vi.fn()}}}));
import {supabase} from '../lib/supabase';
beforeEach(()=>{
 vi.clearAllMocks();localStorage.clear();
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(cleanup);
it('keeps the header across nested pages, loads all users and refreshes with a snackbar',async()=>{
 const members=Array.from({length:101},(_,i)=>({user_id:String(i),display_name:`Читатель ${i}`,district:i===0?'Zulu':'Alpha',status:'registered'}));
 supabase.rpc.mockImplementation((name)=>Promise.resolve(name==='bookshelf_member_books'?{data:[{id:'book-1',title:'Книга участника',offer_type:'отдам',language:'ru'}]}:{data:{total:101,users:members}}));
 const props={user:{id:'admin'},profile:{display_name:'ОченьДлинноеИмяПользователя Фамилия',telegram_first_name:'ОченьДлинноеИмяПользователя'},session:{access_token:'token'},isAdmin:true,districts:{items:[],loading:false}};
 const {container}=render(<MemoryRouter><Routes><Route element={<Catalog {...props}/>}><Route index element={null}/><Route path="/users" element={<AdminUsers/>}/></Route></Routes></MemoryRouter>);
 const header=container.querySelector('header');
 expect(screen.getByRole('button',{name:Array.from('ОченьДлинноеИмяПользователя').slice(0,15).join('')+'...'})).toBeTruthy();
 expect(screen.queryByText('Другое имя Фамилия')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Пользователи'}));
 await screen.findByText('Читатель 100');
 expect(container.querySelector('header')).toBe(header);
 expect(screen.queryByRole('heading',{name:/пользователей:/})).toBeNull();
 expect(screen.getByRole('button',{name:'добавить'})).toBeTruthy();
 expect(screen.queryByRole('columnheader',{name:'Telegram'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Далее'})).toBeNull();
 expect(screen.getAllByRole('columnheader').map(node=>node.textContent)).toEqual(['Имя','Статус','Район']);
 fireEvent.click(screen.getByRole('button',{name:'Район'}));
 expect(screen.getByRole('columnheader',{name:'Район'}).getAttribute('aria-sort')).toBe('ascending');
 expect(screen.getAllByRole('row').at(-1).textContent).toContain('Читатель 0');
 fireEvent.click(screen.getByRole('button',{name:'Район'}));
 expect(screen.getByRole('columnheader',{name:'Район'}).getAttribute('aria-sort')).toBe('descending');
 expect(screen.getAllByRole('row')[1].textContent).toContain('Читатель 0');
 fireEvent.click(screen.getByRole('button',{name:'Имя'}));
 expect(screen.getAllByRole('row')[1].textContent).toContain('Читатель 0');
 fireEvent.click(screen.getByRole('button',{name:'Информация: Читатель 0'}).closest('tr').children[1]);
 expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Информация: Читатель 0'}));
 expect(screen.getByRole('dialog',{name:'Карточка участника'})).toBeTruthy();
 expect(screen.queryByRole('textbox')).toBeNull();
 expect(screen.queryByRole('checkbox')).toBeNull();
 expect(screen.queryByRole('radio')).toBeNull();
 await screen.findByText('Книга участника');
 fireEvent.click(screen.getByRole('button',{name:'закрыть'}));
 fireEvent.click(screen.getByRole('button',{name:'Обновить список'}));
 await screen.findByText('Список обновлён');
 fireEvent.click(screen.getByRole('button',{name:'Книги на полке: 0'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'добавить'})).toBeTruthy());
 expect(container.querySelector('header')).toBe(header);
});
it('keeps all and mine modes together on the left and shared actions on the right',async()=>{
 const props={user:{id:'reader'},profile:{display_name:'Анна'},session:{access_token:'token'},districts:{items:[],loading:false}};
 const {container}=render(<MemoryRouter><Routes><Route path="/" element={<Catalog {...props}/>}/></Routes></MemoryRouter>);
 const mine=await screen.findByRole('button',{name:'Мои книги: 0'}),all=screen.getByRole('button',{name:'Книги на полке: 0'});
 expect(all.getAttribute('aria-pressed')).toBe('true');
 fireEvent.click(mine);expect(mine.getAttribute('aria-pressed')).toBe('true');expect(all.getAttribute('aria-pressed')).toBe('false');
 fireEvent.click(all);expect(all.getAttribute('aria-pressed')).toBe('true');
 const toolbar=container.querySelector('.catalog-toolbar');
 expect(toolbar.firstElementChild.firstElementChild.classList.contains('catalog-modes')).toBe(true);
 expect(toolbar.firstElementChild.lastElementChild).toBe(screen.getByRole('button',{name:'Обновить список'}));
 expect(toolbar.lastElementChild.children[0]).toBe(screen.getByRole('button',{name:'добавить'}));
 expect(toolbar.lastElementChild.children).toHaveLength(1);
});

it('finishes initial users loading and repeated mine-to-users transitions including a failed request',async()=>{
 let pending=[];
 supabase.rpc.mockImplementation(name=>name==='bookshelf_all_members'?new Promise(resolve=>pending.push(resolve)):Promise.resolve({data:[]}));
 const props={user:{id:'admin'},profile:{display_name:'Вера'},session:{access_token:'token'},isAdmin:true,districts:{items:[],loading:false}};
 const {container}=render(<StrictMode><MemoryRouter initialEntries={['/users']}><Routes><Route element={<Catalog {...props}/>}><Route index element={null}/><Route path="/users" element={<AdminUsers/>}/></Route></Routes></MemoryRouter></StrictMode>);
 await waitFor(()=>expect(pending.length).toBeGreaterThan(0));
 pending.splice(0).forEach(resolve=>resolve({data:{users:[],total:0}}));
 await waitFor(()=>expect(container.querySelector('.login-loader[open]')).toBeNull());
 for(let i=0;i<3;i++){
  fireEvent.click(screen.getByRole('button',{name:'Мои книги: 0'}));
  await waitFor(()=>expect(container.querySelector('.login-loader[open]')).toBeNull());
  fireEvent.click(screen.getByRole('button',{name:'Пользователи'}));
  await waitFor(()=>expect(pending.length).toBeGreaterThan(0));
  pending.splice(0).forEach(resolve=>resolve(i===1?{error:new Error('offline')}:{data:{users:[],total:0}}));
  await waitFor(()=>expect(container.querySelector('.login-loader[open]')).toBeNull());
 }
});

it('restores the chosen sort after leaving and reopening users',async()=>{
 supabase.rpc.mockResolvedValue({data:{total:2,users:[{user_id:'1',display_name:'Анна',district:'Zulu',status:'registered'},{user_id:'2',display_name:'Вера',district:'Alpha',status:'registered'}]}});
 const props={user:{id:'admin'},profile:{display_name:'Вера'},session:{access_token:'token'},isAdmin:true,districts:{items:[],loading:false}};
 render(<MemoryRouter initialEntries={['/users']}><Routes><Route element={<Catalog {...props}/>}><Route index element={null}/><Route path="/users" element={<AdminUsers/>}/></Route></Routes></MemoryRouter>);
 await screen.findByText('Анна');fireEvent.click(screen.getByRole('button',{name:'Район'}));fireEvent.click(screen.getByRole('button',{name:'Район'}));
 expect(screen.getByRole('columnheader',{name:'Район'}).getAttribute('aria-sort')).toBe('descending');
 fireEvent.click(screen.getByRole('button',{name:'Мои книги: 0'}));fireEvent.click(screen.getByRole('button',{name:'Пользователи'}));
 await screen.findByText('Анна');expect(screen.getByRole('columnheader',{name:'Район'}).getAttribute('aria-sort')).toBe('descending');
 expect(screen.getAllByRole('row')[1].textContent).toContain('Анна');
});
