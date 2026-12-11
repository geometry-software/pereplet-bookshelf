import {afterEach,expect,it} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import Bookshelf from './Bookshelf';
import {readFileSync} from 'node:fs';

afterEach(cleanup);
it('updates illustrated spines when books are added, renamed or removed',()=>{
 const first={id:'first',title:'Harry Potter and the Chamber of Secrets',created_at:'2026-12-01',available:true};
 const next={id:'next',title:'Новая книга',created_at:'2026-12-02',available:true};
 const {container,rerender}=render(<Bookshelf books={[first]}/>);
 expect(screen.getByRole('img').getAttribute('aria-label')).toContain(first.title);
 expect(container.querySelector('text').textContent).toBe('HARRY POTTER');
 const initialSpine=container.querySelector('text').parentElement.getAttribute('transform');
 rerender(<Bookshelf books={[{...first,available:false}]}/>);
 expect(container.querySelector('text').parentElement.getAttribute('transform')).toBe(initialSpine);
 rerender(<Bookshelf books={[first,next]}/>);
 expect(container.querySelectorAll('text')).toHaveLength(2);
 expect(screen.getByText('Новая книга',{selector:'text'})).toBeTruthy();
 rerender(<Bookshelf books={[{...next,title:'Другое название'}]}/>);
 expect(container.querySelectorAll('text')).toHaveLength(1);
 expect(container.querySelector('text').textContent).toBe('Другое название');
 rerender(<Bookshelf books={[]}/>);
 expect(container.querySelectorAll('text')).toHaveLength(0);
 expect(screen.getByRole('img').getAttribute('aria-label')).toContain('пока пусто');
});

it('adds another shelf when the first row is full',()=>{
 const books=Array.from({length:11},(_,i)=>({id:String(i),title:`Книга ${i}`,created_at:'2026-12-01'}));
 const {container}=render(<Bookshelf books={books}/>);
 expect(container.querySelectorAll('text')).toHaveLength(11);
 expect(container.querySelector('svg').getAttribute('viewBox')).toBe('0 0 600 360');
});

it('uses distinct adjacent colors and places the book spines together',()=>{
 const books=Array.from({length:5},(_,i)=>({id:`book-${i}`,title:`Книга ${i}`,created_at:'2026-12-01'}));
 const {container}=render(<Bookshelf books={books}/>);
 const spines=[...container.querySelectorAll('text')].map(text=>text.parentElement);
 const finishes=spines.map(spine=>spine.querySelector('image').getAttribute('filter'));
 const matrices=finishes.map(filter=>container.querySelector('[id="'+filter.slice(5,-1)+'"] feColorMatrix').getAttribute('values'));
 expect(new Set(matrices).size).toBe(5);
 const labels=spines.map(spine=>spine.querySelector('text'));
 expect(new Set(labels.map(label=>label.getAttribute('font-family'))).size).toBeGreaterThan(2);
 expect(labels.some(label=>label.querySelector('tspan'))).toBe(true);
 expect(labels.some(label=>label.getAttribute('transform').includes('rotate'))).toBe(true);
 expect(labels.some(label=>label.getAttribute('font-style')==='italic')).toBe(true);
 expect(new Set(finishes).size).toBe(5);
 for(let i=1;i<spines.length;i++){
  const left=spine=>Number(spine.getAttribute('transform').match(/translate\(([^ ]+)/)[1]);
  const previousWidth=Number(spines[i-1].querySelector('svg').getAttribute('width'));
  expect(left(spines[i])-left(spines[i-1])).toBeCloseTo(previousWidth*.92);
 }
});

it('keeps responsive styling on the outer illustration and clips each sprite',()=>{
 const style=document.createElement('style');
 style.textContent=readFileSync('frontend/auth.css','utf8');
 document.head.append(style);
 try {
  const {container}=render(<Bookshelf books={[{id:'one',title:'Книга',created_at:'2026-12-01'}]}/>);
  const outer=container.querySelector('svg'),inner=outer.querySelector('svg');
  expect(getComputedStyle(outer).width).toBe('100%');
  expect(getComputedStyle(inner).width).not.toBe('100%');
  expect(getComputedStyle(inner).overflow).toBe('hidden');
 } finally {style.remove();}
});

it('uses short spine titles without ellipses while retaining the full accessible title',()=>{
 const title='Очень длинное название книги из шести слов';
 const {container}=render(<Bookshelf books={[{id:'long',title,created_at:'2026-12-01'}]}/>);
 expect(container.querySelector('text').textContent).toBe('Очень длинное название');
 expect(screen.getByRole('img').getAttribute('aria-label')).toContain(title);
 expect(container.querySelector('title').textContent).toBe(title);
});

it.each([
 ['The God of Small Things','The God of Small Things'],
 ['Над пропастью во ржи','Над пропастью'],
 ['Элеанор Олифант в полном порядке','Элеанор Олифант'],
 ['Звёзды смотрят вниз, А. Кронин','Звёзды смотрят вниз'],
 ['Harry Potter and the Chamber of Secrets','HARRY POTTER'],
 ['Мастер и Маргарита','Мастер и Маргарита'],
])('keeps a meaningful opening for %s',(title,short)=>{
 const {container}=render(<Bookshelf books={[{id:'title',title,created_at:'2026-12-01'}]}/>);
 expect(container.querySelector('text').textContent).toBe(short);
});

it.each([5,6,10,20])('decorates about 45 percent of %i books with varied ornaments',count=>{
 const books=Array.from({length:count},(_,i)=>({id:`ornament-${i}`,title:`Книга ${i}`,created_at:'2026-12-01'}));
 const {container}=render(<Bookshelf books={books}/>);
 const ornaments=[...container.querySelectorAll('[data-spine-ornament]')];
 expect(ornaments).toHaveLength(Math.round(count*.45));
 expect(new Set(ornaments.map(node=>node.innerHTML)).size).toBe(ornaments.length);
});
