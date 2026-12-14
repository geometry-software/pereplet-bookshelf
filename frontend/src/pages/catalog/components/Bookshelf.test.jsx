import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import Bookshelf from './Bookshelf';
import {readFileSync} from 'node:fs';
const books=count=>Array.from({length:count},(_,i)=>({id:`book-${i}`,title:`Книга ${i}`,created_at:`2026-12-${String(i+1).padStart(2,'0')}`}));
const motion=vi.hoisted(()=>({reduced:false}));
vi.mock('../../../hooks/useMotionPreference',()=>({default:()=>motion}));
afterEach(()=>{cleanup();motion.reduced=false;vi.useRealTimers();});
it('updates the spines and full accessible titles when books are added, renamed or removed',()=>{
 const first={id:'first',title:'Первая книга',created_at:'2026-12-01'};
 const {container,rerender}=render(<Bookshelf books={[first]}/>);
 const initial=container.querySelector('[data-shelf-book]').getAttribute('transform');
 rerender(<Bookshelf books={[{...first,available:false}]}/>);
 expect(container.querySelector('[data-shelf-book]').getAttribute('transform')).toBe(initial);
 rerender(<Bookshelf books={[first,{id:'next',title:'Новая книга',created_at:'2026-12-02'}]}/>);
 expect(container.querySelectorAll('[data-spine-title]')).toHaveLength(2);
 expect(screen.getByRole('img').getAttribute('aria-label')).toContain('Новая книга');
 rerender(<Bookshelf books={[{...first,title:'Другое название'}]}/>);
 expect(container.querySelectorAll('[data-spine-title]')).toHaveLength(1);
 expect(container.querySelector('title').textContent).toBe('Другое название');
 rerender(<Bookshelf books={[]}/>);expect(container.querySelector('[data-shelf-surface]')).toBeTruthy();
});
it('shows only the fifteen freshest books in descending date order',()=>{
 const {container}=render(<Bookshelf books={books(20)}/>);
 expect([...container.querySelectorAll('[data-shelf-book]')].map(node=>node.dataset.shelfBook)).toEqual(Array.from({length:15},(_,i)=>`book-${19-i}`));
 expect(container.querySelectorAll('[data-shelf-surface]')).toHaveLength(1);
});
it('uses varied colors and typefaces with all titles reading bottom to top',()=>{
 const {container,rerender}=render(<Bookshelf books={books(5)}/>);
 const titles=[...container.querySelectorAll('[data-spine-title]')];
 const finishes=[...container.querySelectorAll('[data-spine-content] image')].map(node=>node.getAttribute('filter'));
 expect(new Set(finishes).size).toBe(5);
 expect(new Set(titles.map(node=>node.getAttribute('font-family'))).size).toBeGreaterThan(2);
 expect(titles.some(node=>node.getAttribute('font-style')==='italic')).toBe(true);
 expect(titles.every(node=>node.getAttribute('transform').endsWith('rotate(-90)'))).toBe(true);
 expect(container.querySelector('tspan')).toBeNull();
});
it.each([5,6,10,15,20])('decorates about 45 percent of %i books without repeated ornaments',count=>{
 const {container}=render(<Bookshelf books={books(count)}/>);
 const ornaments=[...container.querySelectorAll('[data-spine-ornament]')];
 expect(ornaments).toHaveLength(Math.round(Math.min(count,15)*.45));
 expect(new Set(ornaments.map(node=>node.getAttribute('data-spine-ornament'))).size).toBe(ornaments.length);
});
it('fits long titles with an ellipsis and retains the full title for accessibility',()=>{
 const title='Очень длинное название книги из большого количества слов';
 const {container}=render(<Bookshelf books={[{id:'long',title,created_at:'2026-12-01'}]}/>);
 const label=container.querySelector('[data-spine-title]').textContent;
 expect(label.endsWith('…')).toBe(true);expect(label.length).toBeLessThan(title.length);
 expect(container.querySelector('title').textContent).toBe(title);
 expect(screen.getByRole('img').getAttribute('aria-label')).toContain(title);
});
it('uses actual SVG text measurements when available to keep text inside the spine',()=>{
 const original=SVGElement.prototype.getComputedTextLength;
 SVGElement.prototype.getComputedTextLength=function(){return this.textContent.length*10;};
 try{
  const {container}=render(<Bookshelf books={[{id:'measured',title:'Длинное название книги для проверки ширины текста',created_at:'2026-12-01'}]}/>);
  const book=container.querySelector('[data-shelf-book]'),label=book.querySelector('[data-spine-title]');
  expect(label.textContent.length*10).toBeLessThanOrEqual(Number(book.dataset.spineHeight)-24);
  expect(label.textContent.endsWith('…')).toBe(true);
 }finally{if(original)SVGElement.prototype.getComputedTextLength=original;else delete SVGElement.prototype.getComputedTextLength;}
});
it('keeps one fallen book on the shelf and every other book upright',()=>{
 vi.useFakeTimers();const {container,rerender}=render(<Bookshelf books={books(5)}/>);
 expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(0);
 act(()=>vi.advanceTimersByTime(2000));
 const bottom=container.querySelector('[data-stack-level="bottom"]');
 expect(bottom.dataset.shelfOrientation).toBe('horizontal');
 expect(bottom.getAttribute('transform')).toMatch(/ 150\)/);
 expect(bottom.firstElementChild.getAttribute('transform')).toBe('rotate(90)');
 expect(container.querySelector('[data-stack-level="top"]')).toBeNull();
 expect(container.querySelectorAll('[data-shelf-orientation="upright"]')).toHaveLength(4);
 act(()=>vi.advanceTimersByTime(30000));
 expect(bottom.dataset.shelfOrientation).toBe('horizontal');
});
it('keeps eleven books on one shelf with exactly one fallen book',()=>{
 vi.useFakeTimers();const {container}=render(<Bookshelf books={books(11)}/>);act(()=>vi.advanceTimersByTime(2000));
 expect(container.querySelectorAll('[data-shelf-book]')).toHaveLength(11);
 expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(1);
 expect(container.querySelectorAll('[data-shelf-orientation="upright"]')).toHaveLength(10);
});
it('waits until loading is complete, then starts the anchored rotation after two seconds',()=>{
 vi.useFakeTimers();const original=SVGElement.prototype.beginElement,begin=vi.fn();SVGElement.prototype.beginElement=begin;
 try{
  const {container,rerender}=render(<Bookshelf books={books(3)} loading/>);
  act(()=>vi.advanceTimersByTime(3000));expect(begin).not.toHaveBeenCalled();
  rerender(<Bookshelf books={books(3)} loading={false}/>);
  act(()=>vi.advanceTimersByTime(1999));expect(begin).not.toHaveBeenCalled();
  act(()=>vi.advanceTimersByTime(1));expect(begin).toHaveBeenCalledOnce();
  fireEvent(container.querySelector('animateTransform'),new Event('endEvent'));
  expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(1);
 }finally{if(original)SVGElement.prototype.beginElement=original;else delete SVGElement.prototype.beginElement;}
});
it('waits for illustration decoding before scheduling the fall',async()=>{
 vi.useFakeTimers();let finish;const original=Image.prototype.decode;Image.prototype.decode=()=>new Promise(resolve=>{finish=resolve;});
 try{
  const {container}=render(<Bookshelf books={books(2)}/>);
  act(()=>vi.advanceTimersByTime(5000));expect(container.querySelector('[data-stack-level="bottom"]').dataset.shelfOrientation).toBe('falling');
  await act(async()=>{window.dispatchEvent(new Event('load'));finish();});
  act(()=>vi.advanceTimersByTime(1999));expect(container.querySelector('[data-stack-level="bottom"]').dataset.shelfOrientation).toBe('falling');
  act(()=>vi.advanceTimersByTime(1));expect(container.querySelector('[data-stack-level="bottom"]').dataset.shelfOrientation).toBe('horizontal');
 }finally{if(original)Image.prototype.decode=original;else delete Image.prototype.decode;}
});
it('reserves the same viewBox during loading, an empty result and a full shelf',()=>{
 const {container,rerender}=render(<Bookshelf books={[]} loading/>);const viewBox=container.querySelector('svg').getAttribute('viewBox');expect(container.querySelector('.catalog-shelf-illustration')).toBeTruthy();
 rerender(<Bookshelf books={[]} loading={false}/>);expect(container.querySelector('[data-shelf-surface]')).toBeTruthy();expect(container.querySelector('svg').getAttribute('viewBox')).toBe(viewBox);
 rerender(<Bookshelf books={books(5)}/>);expect(container.querySelector('svg').getAttribute('viewBox')).toBe(viewBox);
});
it('keeps responsive sizing on the outer SVG and clips each book sprite',()=>{
 const style=document.createElement('style');style.textContent=readFileSync('frontend/auth.css','utf8');document.head.append(style);
 try{const {container}=render(<Bookshelf books={books(1)}/>);const outer=container.querySelector('svg'),inner=outer.querySelector('[data-spine-content] svg');expect(getComputedStyle(outer).width).toBe('100%');expect(getComputedStyle(inner).overflow).toBe('hidden');}finally{style.remove();}
});

it('widens one shelf for fifteen books without reducing spine sizes',()=>{
 const {container,rerender}=render(<Bookshelf books={books(5)}/>);
 const width5=parseFloat(container.querySelector('.catalog-shelf-illustration').style.getPropertyValue('--shelf-width'));
 rerender(<Bookshelf books={books(15)}/>);
 const width15=parseFloat(container.querySelector('.catalog-shelf-illustration').style.getPropertyValue('--shelf-width'));
 expect(width15).toBeGreaterThan(width5);expect(container.querySelectorAll('[data-shelf-surface]')).toHaveLength(1);expect(container.querySelectorAll('[data-shelf-book]')).toHaveLength(15);
 expect([...container.querySelectorAll('[data-shelf-book]')].every(book=>Number(book.dataset.spineWidth)>=36)).toBe(true);
});

it('can enable the two-second fall after initially respecting reduced motion',()=>{
 vi.useFakeTimers();motion.reduced=true;
 const {container,rerender}=render(<Bookshelf books={books(5)}/>);
 expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(1);
 act(()=>{motion.reduced=false;rerender(<Bookshelf books={books(5)}/>);});
 expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(0);
 act(()=>vi.advanceTimersByTime(1999));expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(0);
 act(()=>vi.advanceTimersByTime(1));expect(container.querySelectorAll('[data-shelf-orientation="horizontal"]')).toHaveLength(1);
});
