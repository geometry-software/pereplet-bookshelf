import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import BookCard from './BookCard';
afterEach(cleanup);
const book={id:'book',title:'Книга',language:'ru',created_at:'2026-12-13',publication_status:'published',available:true,owner_name:'Анна',telegram_url:'https://t.me/anna',offer_type:'отдам'};
it.each([
 [{available:true},'На полке'],
 [{available:false},'Убрана с полки'],
 [{publication_status:'pre_published'},'Ожидает публикации'],
])('shows the administrator status in one dedicated row after the footer: %j',(patch,label)=>{
 const {container}=render(<BookCard book={{...book,...patch}} isAdmin mine manageable/>);
 const row=container.querySelector('.card-admin-statuses');expect(row.previousElementSibling.classList.contains('card-footer')).toBe(true);
 expect(within(row).getByText(label)).toBeTruthy();expect(screen.getAllByText(label)).toHaveLength(1);expect(container.querySelector('.card-top .shelf-removed-chip')).toBeNull();
});
it('keeps a personal shelf status in its existing footer',()=>{
 const {container}=render(<BookCard book={book} mine/>);expect(screen.getByText('На полке').closest('.card-footer')).toBeTruthy();expect(container.querySelector('.card-admin-statuses')).toBeNull();
});
it('never offers removing an unpublished book, but keeps edit and delete actions',()=>{
 render(<BookCard book={{...book,publication_status:'pre_published'}} isAdmin manageable/>);
 fireEvent.click(screen.getByRole('button',{name:/Действия с книгой/}));expect(screen.queryByRole('menuitem',{name:'Убрать с полки'})).toBeNull();expect(screen.queryByRole('menuitem',{name:'Вернуть на полку'})).toBeNull();expect(screen.getByRole('menuitem',{name:'Редактировать книгу'})).toBeTruthy();expect(screen.getByRole('menuitem',{name:'Удалить книгу'})).toBeTruthy();
});
it('offers returning a removed published book, never removing it again',()=>{
 const action=vi.fn();render(<BookCard book={{...book,available:false}} isAdmin manageable onShelf={action}/>);
 fireEvent.click(screen.getByRole('button',{name:/Действия с книгой/}));expect(screen.queryByRole('menuitem',{name:'Убрать с полки'})).toBeNull();fireEvent.click(screen.getByRole('menuitem',{name:'Вернуть на полку'}));expect(action).toHaveBeenCalledOnce();
});
it('adds the holiday hat only to the New Year pickup marker',()=>{
 const {container,rerender}=render(<BookCard book={{...book,district_id:'new-year-event'}} districtTitle="Принесу на НГ"/>);expect(container.querySelector('.pickup-location .pickup-hat')).toBeTruthy();
 rerender(<BookCard book={{...book,district_id:'centro'}} districtTitle="Centro"/>);expect(container.querySelector('.pickup-hat')).toBeNull();
});
