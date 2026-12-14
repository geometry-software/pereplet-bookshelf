import {afterEach,beforeAll,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ShelfBookDialog from './ShelfBookDialog';
import BookCard from './BookCard';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(cleanup);
const book={publication_status:'published',id:'1',title:'Книга',owner_name:'Анна',telegram_url:'https://t.me/reader',language:'ru',offer_type:'отдам'};
it('confirms removal without deleting and offers returning an off-shelf book',async()=>{
 const save=vi.fn().mockResolvedValue(),close=vi.fn();
 const {rerender}=render(<ShelfBookDialog book={book} onSave={save} onClose={close}/>);
 expect(screen.getByRole('dialog',{name:'Убрать книгу с полки'})).toBeTruthy();
 expect(screen.getByText('Книга').tagName).toBe('P');
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'убрать'}));
 await waitFor(()=>expect(close).toHaveBeenCalledOnce());expect(save).toHaveBeenCalledWith(book,false);
 rerender(<ShelfBookDialog book={{...book,available:false}} onSave={save} onClose={close}/>);
 fireEvent.click(screen.getByRole('button',{name:'вернуть'}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith({...book,available:false},true));
});
it('keeps the dialog open when updating fails',async()=>{
 const close=vi.fn();render(<ShelfBookDialog book={book} onSave={vi.fn().mockRejectedValue(new Error())} onClose={close}/>);
 fireEvent.click(screen.getByRole('button',{name:'убрать'}));
 await screen.findByRole('alert');expect(close).not.toHaveBeenCalled();
});
it('shows the removed badge, puts shelf action first and shares one style across four metadata icons',()=>{
 const shelf=vi.fn();const {container}=render(<BookCard book={{...book,available:false}} number={1} manageable mine onShelf={shelf}/>);
 expect(screen.getByText('Убрана с полки')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:/Действия с книгой/}));
 const button=screen.getByRole('menuitem',{name:'Вернуть на полку'});fireEvent.click(button);expect(shelf).toHaveBeenCalledOnce();
 expect(container.querySelectorAll('.book-detail-item')).toHaveLength(4);
 expect(container.querySelectorAll('.book-detail-icon > svg')).toHaveLength(4);
});
