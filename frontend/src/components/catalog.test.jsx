import {afterEach,beforeAll,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookForm from './BookForm';
import BookGrid from './BookGrid';
import LoginScreen from './LoginScreen';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{auth:{verifyOtp:vi.fn()}}}));
import {loginRequest,supabase} from '../lib/supabase';
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();});
afterEach(cleanup);
const book={id:'1',title:'Книга',language:'ru',owner_user_id:'other',owner_name:'Анна',available:true,created_at:'2026-12-01',telegram_url:'https://t.me/reader',district:'Centro',offer_type:'отдам'};
it('shows editing controls only to the owner or administrator',()=>{
 const props={books:[book],pending:new Set(),user:{id:'reader'}};
 const {rerender}=render(<BookGrid {...props}/>);
 expect(screen.queryByRole('button',{name:/редактировать/})).toBeNull();
 expect(screen.queryByRole('button',{name:/доступность/})).toBeNull();
 rerender(<BookGrid {...props} isAdmin/>);
 expect(screen.getByRole('button',{name:/редактировать/})).toBeTruthy();
 rerender(<BookGrid {...props} user={{id:'other'}}/>);
 expect(screen.getByRole('button',{name:/удалить/})).toBeTruthy();
});
const districts={items:[{id:'centro',title:'Центр (Centro)'},{id:'campeche',title:'Кампеше (Campeche)'},{id:'new-year-event',title:'принесу на Новый год',legacy_name:'принесу на Новый год',kind:'event'}],loading:false,error:''};
const profile={display_name:'Анна',username:'reader',district_id:'centro'};
it('defaults new books to event pickup and allows choosing another district',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockResolvedValue(),close=vi.fn();
 render(<BookForm user={{id:'reader'}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 const next=()=>user.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.getByRole('list',{name:'Шаги добавления книги'}).children).toHaveLength(3);
 await user.type(screen.getByLabelText('Название книги'),'Мастер и Маргарита');await next();
 expect(screen.getByRole('alert').textContent).toContain('Выберите язык');
 await user.click(screen.getByLabelText('русский'));await next();
 expect(screen.getByText('Книга').closest('li').className).toBe('completed');
 expect(screen.queryByLabelText('Меня зовут')).toBeNull();
 expect(screen.getByLabelText('Ссылка на мой Telegram').value).toBe('https://t.me/reader');
 await user.click(screen.getByLabelText('продам'));
 await user.type(screen.getByLabelText('Укажите стоимость в реалах'),'25');await next();
 expect(screen.getByRole('combobox',{name:'Район'}).value).toBe('new-year-event');
 await user.selectOptions(screen.getByRole('combobox',{name:'Район'}),'campeche');
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0]).toMatchObject({title:'Мастер и Маргарита',language:'ru',owner_name:'Анна',telegram_url:'https://t.me/reader',offer_type:'продам',price:'25',loan_term:null,district_id:'campeche'});
});
it('shows all edit fields without steps and retains them after a failed save',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockRejectedValue(new Error()),close=vi.fn();
 render(<BookForm book={{...book,district_id:'centro'}} user={{id:'other'}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 expect(screen.queryByRole('list',{name:'Шаги добавления книги'})).toBeNull();
 expect(screen.getByLabelText('Название книги')).toBeTruthy();
 expect(screen.getByLabelText('Ссылка на мой Telegram')).toBeTruthy();
 expect(screen.getByRole('combobox',{name:'Район'}).value).toBe('centro');
 expect(screen.queryByLabelText('Меня зовут')).toBeNull();
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 expect(await screen.findByRole('alert')).toBeTruthy();expect(close).not.toHaveBeenCalled();
 expect(save).toHaveBeenCalledOnce();
 expect(screen.getByRole('button',{name:'сохранить'}).disabled).toBe(false);
});

it('saves a loan without requiring a return period',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockResolvedValue(),close=vi.fn();
 render(<BookForm book={{...book,offer_type:'одолжу',loan_term:null,district_id:'centro'}} user={{id:'other'}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 expect(screen.getByLabelText(/Укажите срок/).required).toBe(false);
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0]).toMatchObject({offer_type:'одолжу',loan_term:null});
});

it('uses the same Latin district name for old and new cards',()=>{
 const items=[{id:'rio-tavares',title:'Рио-Таварес (Rio Tavares)',legacy_name:'Rio Tavares'}];
 render(<BookGrid books={[{...book,id:'old',district_id:'rio-tavares',district:'Rio-Tavares'},{...book,id:'new',district_id:'rio-tavares',district:'Рио-Таварес (Rio Tavares)'}]} districts={items} pending={new Set()} user={{id:'reader'}}/>);
 expect(screen.getAllByText('Rio Tavares')).toHaveLength(2);
 expect(screen.queryByText('Рио-Таварес (Rio Tavares)')).toBeNull();
});
it('offers event pickup first and saves its stable location ID',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockResolvedValue(),close=vi.fn();
 const locations=districts;
 render(<BookForm book={{...book,district_id:'centro'}} user={{id:'other'}} profile={profile} districts={locations} onSave={save} onClose={close}/>);
 const select=screen.getByRole('combobox',{name:'Район'});
 expect(select.options[1].value).toBe('new-year-event');
 await user.selectOptions(select,'new-year-event');
 expect(select.className).toBe('pickup-event-selected');
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0].district_id).toBe('new-year-event');
});

it('moves unavailable books below available ones and numbers the visible books',()=>{
 const rows=[{...book,id:'oldest',title:'Oldest',created_at:'2026-12-01',catalog_number:1},{...book,id:'middle',title:'Middle',created_at:'2026-12-02',available:false,catalog_number:2},{...book,id:'newest',title:'Newest',created_at:'2026-12-03',catalog_number:3}];
 const props={books:rows,pending:new Set(),user:{id:'reader'}};
 const {container,rerender}=render(<BookGrid {...props}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Newest','Oldest','Middle']);
 expect([...container.querySelectorAll('.catalog-number')].map(el=>el.textContent)).toEqual(['№ 003','№ 002','№ 001']);
 rerender(<BookGrid {...props} books={[rows[0],{...rows[2],available:false}]}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Oldest','Newest']);
 expect([...container.querySelectorAll('.catalog-number')].map(el=>el.textContent)).toEqual(['№ 002','№ 001']);
 rerender(<BookGrid {...props} books={rows.map(row=>({...row,available:true}))}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Newest','Middle','Oldest']);
});
