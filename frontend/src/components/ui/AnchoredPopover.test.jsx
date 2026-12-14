import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {useRef,useState} from 'react';
import AnchoredPopover from './AnchoredPopover';
import BookCard from '../../pages/catalog/components/BookCard';
function Example(){const ref=useRef(null),[open,setOpen]=useState(false);return <><button ref={ref} onClick={()=>setOpen(true)}>открыть</button><button>снаружи</button>{open&&<AnchoredPopover anchorRef={ref} title="Пример" onClose={()=>setOpen(false)}><p>Подсказка</p></AnchoredPopover>}</>;}
afterEach(cleanup);
it('opens beside its anchor and dismisses with Escape or an outside pointer',()=>{
 render(<Example/>);fireEvent.click(screen.getByText('открыть'));expect(screen.getByRole('dialog',{name:'Пример'})).toBeTruthy();fireEvent.keyDown(document,{key:'Escape'});expect(screen.queryByRole('dialog')).toBeNull();
 fireEvent.click(screen.getByText('открыть'));fireEvent.pointerDown(screen.getByText('снаружи'));expect(screen.queryByRole('dialog')).toBeNull();
});
it('keeps settings in my books and dispatches the selected action without extra loaders',()=>{
 const book={publication_status:'published',id:'1',title:'Книга',offer_type:'отдам',language:'ru'},edit=vi.fn();
 const {rerender,container}=render(<BookCard book={book} manageable onEdit={edit}/>);expect(screen.queryByRole('button',{name:/Действия с книгой/})).toBeNull();
 rerender(<BookCard book={book} manageable mine onEdit={edit}/>);fireEvent.click(screen.getByRole('button',{name:/Действия с книгой/}));
 expect(screen.getByRole('menu',{name:'Действия'})).toBeTruthy();expect(container.querySelector('.card-top button')).toBeNull();
 fireEvent.keyDown(screen.getByRole('menuitem',{name:'Убрать с полки'}),{key:'ArrowDown'});expect(document.activeElement).toBe(screen.getByRole('menuitem',{name:'Редактировать книгу'}));
 fireEvent.click(screen.getByRole('menuitem',{name:'Редактировать книгу'}));expect(edit).toHaveBeenCalledWith(book);expect(screen.queryByRole('menu')).toBeNull();
});
