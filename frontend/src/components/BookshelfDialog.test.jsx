import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import Bookshelf from './Bookshelf';
import BookshelfDialog from './BookshelfDialog';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
const books=[{id:'1',title:'Книга на полке',created_at:'2026-12-01'}];
it('opens the shelf with both mouse and keyboard',()=>{
 const open=vi.fn();render(<Bookshelf books={books} onOpen={open}/>);
 const button=screen.getByRole('button',{name:'Увеличить книжную полку'});
 fireEvent.click(button);fireEvent.keyDown(button,{key:'Enter'});fireEvent.keyDown(button,{key:' '});expect(open).toHaveBeenCalledTimes(3);
});
it('fits the same widget after a quarter-turn and responds to available space changes',()=>{
 let resize,width=300,height=700;
 vi.stubGlobal('ResizeObserver',class{constructor(fn){resize=fn;}observe(){}disconnect(){}});
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){return {width:this.classList.contains('shelf-viewer-stage')?width:0,height:this.classList.contains('shelf-viewer-stage')?height:0};});
 const close=vi.fn();const {container}=render(<BookshelfDialog books={books} onClose={close}/>);
 const frame=container.querySelector('.shelf-viewer-art');const box=frame.querySelector('svg').getAttribute('viewBox').split(' ').map(Number);
 expect(Number(frame.style.getPropertyValue('--viewer-scale'))).toBeCloseTo(Math.min((width-16)/box[3],(height-16)/box[2]));
 expect(frame.querySelectorAll('[data-shelf-book]')).toHaveLength(1);expect(frame.querySelectorAll('[data-shelf-surface]')).toHaveLength(1);
 width=700;height=300;resize();expect(Number(frame.style.getPropertyValue('--viewer-scale'))).toBeCloseTo(Math.min((width-16)/box[3],(height-16)/box[2]));
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(close).toHaveBeenCalledOnce();
});
