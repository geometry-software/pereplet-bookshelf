import {afterEach,beforeAll,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup,fireEvent,waitFor,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BookForm from './BookForm';
import BookGrid from './BookGrid';
import LoginScreen from './LoginScreen';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn(),supabase:{rpc:vi.fn(),auth:{verifyOtp:vi.fn()}}}));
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
 expect(screen.queryByRole('button',{name:/редактировать/})).toBeNull();
 rerender(<BookGrid {...props} isAdmin mine/>);
 expect(screen.getByRole('button',{name:/редактировать/})).toBeTruthy();
 rerender(<BookGrid {...props} mine user={{id:'other'}}/>);
 expect(screen.getByRole('button',{name:/удалить/})).toBeTruthy();
});
const districts={items:[{id:'centro',title:'Centro'},{id:'campeche',title:'Campeche'},{id:'new-year-event',title:'принесу на Новый год'}],loading:false,error:''};
const profile={display_name:'Анна',username:'reader',district_id:'centro'};
it('defaults new books to event pickup and allows choosing another district',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockResolvedValue(),close=vi.fn();
 render(<BookForm user={{id:'reader'}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 const next=()=>user.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.queryByLabelText('Имя владельца')).toBeNull();
 expect(screen.getByRole('list',{name:'Шаги добавления книги'}).children).toHaveLength(3);
 await user.type(screen.getByLabelText('Название книги'),'Мастер и Маргарита');
 expect(screen.getByLabelText(/Автор книги/).required).toBe(false);
 await user.type(screen.getByLabelText(/Автор книги/),'Михаил Булгаков');await next();
 expect(screen.queryByText('Ошибка валидации. Проверьте выделенные поля.')).toBeNull();
 expect(screen.getByRole('group',{name:'Язык книги'}).getAttribute('aria-invalid')).toBe('true');
 await user.click(screen.getByLabelText('русский'));await next();
 expect(screen.getByText('Книга').closest('li').className).toBe('completed');
 expect(screen.queryByLabelText('Меня зовут')).toBeNull();
 expect(screen.queryByLabelText('Ссылка на мой Telegram')).toBeNull();
 await user.click(screen.getByLabelText('продам'));
 await user.type(screen.getByLabelText('Укажите стоимость в реалах'),'25');await next();
 expect(screen.getByRole('combobox',{name:'Район'}).value).toBe('new-year-event');
 await user.click(screen.getByRole('combobox',{name:'Район'}));await user.click(screen.getByRole('option',{name:'Campeche'}));
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0]).toMatchObject({title:'Мастер и Маргарита',author:'Михаил Булгаков',language:'ru',owner_name:'Анна',telegram_url:'https://t.me/reader',offer_type:'продам',price:'25',loan_term:null,district_id:'campeche'});
});
it('shows all edit fields without steps and retains them after a failed save',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockRejectedValue(new Error()),close=vi.fn();
 render(<BookForm book={{...book,district_id:'centro'}} user={{id:'other'}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 expect(screen.queryByRole('list',{name:'Шаги добавления книги'})).toBeNull();
 expect(screen.getByLabelText('Название книги')).toBeTruthy();
 expect(screen.queryByText('Можно передать книгу на Новом году или выбрать другой район.')).toBeNull();
 expect(screen.queryByLabelText('Ссылка на мой Telegram')).toBeNull();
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
 const items=[{id:'rio-tavares',title:'Rio Tavares'}];
 render(<BookGrid books={[{...book,id:'old',district_id:'rio-tavares',district:'Rio-Tavares'},{...book,id:'new',district_id:'rio-tavares',district:'Рио-Таварес (Rio Tavares)'}]} districts={items} pending={new Set()} user={{id:'reader'}}/>);
 expect(screen.getAllByText('Rio Tavares')).toHaveLength(2);
 expect(screen.queryByText('Рио-Таварес (Rio Tavares)')).toBeNull();
});
it('offers event pickup first and saves its stable location ID',async()=>{
 const user=userEvent.setup(),save=vi.fn().mockResolvedValue(),close=vi.fn();
 const locations=districts;
 render(<BookForm book={{...book,district_id:'centro'}} user={{id:'other'}} profile={profile} districts={locations} onSave={save} onClose={close}/>);
 const select=screen.getByRole('combobox',{name:'Район'});
 await user.click(select);
 expect(screen.getAllByRole('option')[0].textContent).toContain('Принесу на НГ');
 await user.click(screen.getByRole('option',{name:/Принесу на НГ/}));
 expect(select.className).toContain('pickup-event-selected');
 await user.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0].district_id).toBe('new-year-event');
});

it('shows newest books first regardless of legacy availability and numbers the visible books',()=>{
 const rows=[{...book,id:'oldest',title:'Oldest',created_at:'2026-12-01',catalog_number:1},{...book,id:'middle',title:'Middle',created_at:'2026-12-02',available:false,catalog_number:2},{...book,id:'newest',title:'Newest',created_at:'2026-12-03',catalog_number:3}];
 const props={books:rows,pending:new Set(),user:{id:'reader'}};
 const {container,rerender}=render(<BookGrid {...props}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Newest','Middle','Oldest']);
 expect([...container.querySelectorAll('.catalog-number')].map(el=>el.textContent)).toEqual(['№ 003','№ 002','№ 001']);
 rerender(<BookGrid {...props} books={[rows[0],{...rows[2],available:false}]}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Newest','Oldest']);
 expect([...container.querySelectorAll('.catalog-number')].map(el=>el.textContent)).toEqual(['№ 002','№ 001']);
 rerender(<BookGrid {...props} books={rows.map(row=>({...row,available:true}))}/>);
 expect(screen.getAllByRole('heading',{level:3}).map(h=>h.textContent)).toEqual(['Newest','Middle','Oldest']);
});

it('uses four outlined metadata icons in two rows and keeps edit actions at the top without a status control',()=>{
 const {container}=render(<BookGrid mine books={[{...book,available:false}]} user={{id:'other'}} pending={new Set()}/>);
 expect(container.querySelector('.card-details').children).toHaveLength(4);
 expect(container.querySelector('.lucide-globe')).toBeTruthy();
 expect(container.querySelector('.lucide-hand-helping')).toBeTruthy();
 expect(container.querySelector('.lucide-map-pin')).toBeTruthy();
 expect(container.querySelector('.lucide-calendar-days')).toBeTruthy();
 expect([...container.querySelectorAll('.card-details dt')].map(node=>node.textContent)).toEqual(['Язык','Дата добавления','Условия','Район']);
 for(const icon of container.querySelectorAll('.card-details svg')){expect(icon.getAttribute('fill')).toBe('none');expect(icon.getAttribute('stroke-width')).toBe('1.8');}
 expect(screen.queryByText('на руках')).toBeNull();
 expect(screen.queryByText('доступно')).toBeNull();
 expect(screen.getByRole('button',{name:/редактировать/}).closest('.card-top')).toBeTruthy();
 expect(screen.getByRole('button',{name:/удалить/}).closest('.card-top')).toBeTruthy();
 expect(container.querySelector('.card-footer .card-actions')).toBeNull();
});

it('rejects price characters inline, keeps at most three digits and preserves a valid value',async()=>{
 const user=userEvent.setup();
 render(<BookForm book={{...book,offer_type:'продам',price:''}} user={{id:'other'}} profile={profile} districts={districts} onSave={vi.fn()} onClose={vi.fn()}/>);
 const input=screen.getByLabelText('Укажите стоимость в реалах');
 expect(input.maxLength).toBe(3);expect(input.inputMode).toBe('numeric');
 await user.type(input,'a');
 expect(input.value).toBe('');
 expect(screen.getByText('допустимы только цифры').id).toBe('price-error');
 expect(input.getAttribute('aria-invalid')).toBe('true');
 await user.type(input,'1234');
 expect(input.value).toBe('123');
 expect(input.getAttribute('aria-invalid')).toBe('false');
 await user.clear(input);await user.click(input);await user.paste('9,5');
 expect(input.value).toBe('95');expect(input.getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByText('допустимы только цифры')).toBeTruthy();
});

it.each([['одолжу','handshake'],['продам','dollar-sign'],['отдам','hand-helping']])('shows the matching condition icon for %s',(offer_type,icon)=>{
 const {container}=render(<BookGrid books={[{...book,offer_type}]} user={{id:'reader'}} pending={new Set()}/>);
 expect(container.querySelector('.lucide-'+icon)).toBeTruthy();
});


it('marks every missing edit field at once, clears corrected fields and never sends invalid data',async()=>{
 const save=vi.fn().mockResolvedValue(),close=vi.fn();
 render(<BookForm book={{...book,title:'   ',language:'',offer_type:'продам',price:'',district_id:null}} profile={profile} districts={districts} onSave={save} onClose={close}/>);
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 const title=screen.getByLabelText('Название книги'),price=screen.getByLabelText('Укажите стоимость в реалах');
 const language=screen.getByRole('group',{name:'Язык книги'}),district=screen.getByRole('combobox',{name:'Район'});
 for(const field of [title,price,language,district])expect(field.getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByLabelText(/Автор книги/).getAttribute('aria-invalid')).toBe('false');
 expect(screen.getByText('введите название книги')).toBeTruthy();
 expect(screen.getByText('выберите язык книги')).toBeTruthy();
 expect(screen.getByText('укажите стоимость в реалах')).toBeTruthy();
 expect(screen.getByText('выберите район')).toBeTruthy();
 expect(screen.queryByText('Ошибка валидации. Проверьте выделенные поля.')).toBeNull();
 expect(screen.queryByText('Введите название книги.')).toBeNull();
 expect(save).not.toHaveBeenCalled();
 fireEvent.change(title,{target:{value:'Исправленная книга'}});
 expect(title.getAttribute('aria-invalid')).toBe('false');expect(price.getAttribute('aria-invalid')).toBe('true');
 fireEvent.click(screen.getByLabelText('русский'));
 fireEvent.change(price,{target:{value:'50'}});
 fireEvent.click(district);fireEvent.click(screen.getByRole('option',{name:'Centro'}));
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(save).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0]).toMatchObject({title:'Исправленная книга',language:'ru',price:'50',district_id:'centro'});
});
it('validates only the active creation step and blocks advancing until it is complete',()=>{
 const save=vi.fn();render(<BookForm profile={profile} districts={districts} onSave={save} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.getByLabelText('Название книги').getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByRole('group',{name:'Язык книги'}).getAttribute('aria-invalid')).toBe('true');
 expect(screen.queryByRole('group',{name:'Условия'})).toBeNull();
 fireEvent.change(screen.getByLabelText('Название книги'),{target:{value:'Новая книга'}});
 fireEvent.click(screen.getByLabelText('русский'));fireEvent.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.queryByRole('alert')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.getByRole('group',{name:'Условия'}).getAttribute('aria-invalid')).toBe('true');
 fireEvent.click(screen.getByLabelText('продам'));fireEvent.click(screen.getByRole('button',{name:'далее'}));
 expect(screen.getByLabelText('Укажите стоимость в реалах').getAttribute('aria-invalid')).toBe('true');
 expect(screen.queryByRole('combobox',{name:'Район'})).toBeNull();expect(save).not.toHaveBeenCalled();
});
it('highlights a missing custom district name without rejecting a chosen district',()=>{
 const save=vi.fn();render(<BookForm book={{...book,district_id:'99'}} profile={profile} districts={districts} onSave={save} onClose={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 expect(screen.getByLabelText('Название района').getAttribute('aria-invalid')).toBe('true');
 expect(screen.getByRole('combobox',{name:'Район'}).getAttribute('aria-invalid')).toBe('false');
 expect(save).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Название района'),{target:{value:'Другой квартал'}});
 expect(screen.getByLabelText('Название района').getAttribute('aria-invalid')).toBe('false');
});

it('shows the book creation date next to language in the metadata',()=>{
 const {container}=render(<BookGrid books={[{...book,created_at:'2026-12-12T15:00:00Z'}]} pending={new Set()} user={{id:'reader'}}/>);
 const date=container.querySelector('.card-details .card-date .book-added-date');
 expect(date.textContent).toBe('12.12.26');
 expect(date.getAttribute('datetime')).toBe('2026-12-12T15:00:00Z');
 expect(container.querySelector('.card-footer .book-added-date')).toBeNull();
});

it('keeps book field markup the same between editing and creation',()=>{
 const {container,unmount}=render(<BookForm book={{...book,district_id:'centro'}} profile={profile} districts={districts} onSave={vi.fn()} onClose={vi.fn()}/>);
 const fields=[...container.querySelectorAll('section[aria-label="Книга"] input:not([type="radio"])')].map(input=>({id:input.id,className:input.className}));
 expect(screen.queryByText(/Укажите название и язык книги/)).toBeNull();unmount();
 const add=render(<BookForm profile={profile} districts={districts} onSave={vi.fn()} onClose={vi.fn()}/>);
 expect([...add.container.querySelectorAll('section[aria-label="Книга"] input:not([type="radio"])')].map(input=>({id:input.id,className:input.className}))).toEqual(fields);
 expect(screen.getByText(/Укажите название и язык книги/)).toBeTruthy();
 fireEvent.change(screen.getByLabelText('Название книги'),{target:{value:'Новая книга'}});fireEvent.click(screen.getByLabelText('русский'));fireEvent.click(screen.getByRole('button',{name:'далее'}));
 const back=screen.getByRole('button',{name:'назад'}),next=screen.getByRole('button',{name:'далее'}),cancel=screen.getByRole('button',{name:'закрыть'});
 expect(back.parentElement).toBe(next.parentElement);expect(cancel.parentElement).not.toBe(next.parentElement);
 expect(screen.getByText(/Выберите условия передачи\./)).toBeTruthy();
});
it('hides owner inputs and preserves owner identity when an administrator edits a book',async()=>{
 const save=vi.fn().mockResolvedValue();render(<BookForm book={{...book,district_id:'centro'}} profile={profile} districts={districts} onSave={save} onClose={vi.fn()}/>);
 expect(screen.queryByLabelText('Имя владельца')).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(save).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0]).toMatchObject({owner_name:'Анна',owner_user_id:'other'});
});

it('refreshes the district directory after a custom pickup location is saved so editing can resolve its ID',async()=>{
 const save=vi.fn().mockResolvedValue(),close=vi.fn(),refresh=vi.fn().mockResolvedValue();
 supabase.rpc.mockResolvedValue({data:'custom-bairro-novo'});
 render(<BookForm book={{...book,district_id:'99'}} profile={profile} districts={{...districts,refresh}} onSave={save} onClose={close}/>);
 fireEvent.change(screen.getByLabelText('Название района'),{target:{value:'Bairro Novo'}});
 fireEvent.click(screen.getByRole('button',{name:'сохранить'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());
 expect(save.mock.calls[0][0].district_id).toBe('99');expect(refresh).toHaveBeenCalledOnce();
});
it.each([['Михаил Булгаков','Книга, Михаил Булгаков'],['','Книга'],[null,'Книга']])('appends an optional author to the book title without a trailing comma', (author,expected)=>{
 const {container}=render(<BookGrid books={[{...book,author}]} pending={new Set()} user={{id:'reader'}}/>);
 const title=container.querySelector('.book-title');expect(title.textContent).toBe(expected);expect(title.title).toBe(expected);
});
it.each([[true,'На полке'],[false,'Убрана с полки']])('replaces the owner contact with a status chip only in my books', (available,label)=>{
 const {container,rerender}=render(<BookGrid books={[{...book,available}]} pending={new Set()} user={{id:'other'}} mine/>);
 expect(screen.queryByText('написать владельцу:')).toBeNull();expect(container.querySelector('.shelf-state-chip').textContent).toBe(label);
 rerender(<BookGrid books={[{...book,available}]} pending={new Set()} user={{id:'other'}}/>);
 expect(screen.getByText('написать владельцу:')).toBeTruthy();expect(container.querySelector('.shelf-state-chip')).toBeNull();
});
it('restores a saved personal pickup label when editing district 99',()=>{
 render(<BookForm book={{...book,district_id:'99',custom_district:'Personal pickup'}} profile={profile} districts={districts} onSave={vi.fn()} onClose={vi.fn()}/>);
 expect(screen.getByLabelText('Название района').value).toBe('Personal pickup');
});
