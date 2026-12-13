import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import LoginLoader from './LoginLoader';
beforeEach(()=>{
 vi.useFakeTimers();
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('blocks backdrop clicks and offers a header close icon only after ten seconds',()=>{
 const {rerender}=render(<LoginLoader active label="Сохраняем…"/>);
 const loader=screen.getByRole('dialog');
 fireEvent.click(loader);
 expect(screen.getByRole('dialog')).toBe(loader);
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 act(()=>vi.advanceTimersByTime(9999));
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 act(()=>vi.advanceTimersByTime(1));
 expect(screen.getByRole('heading',{name:'Проблема с сетью'})).toBeTruthy();
 expect(screen.getByText(/Попробуйте обновить страницу/)).toBeTruthy();
 expect(screen.queryByText(/Попробуйте перезагрузить страницу/)).toBeNull();
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(document.body.style.overflow).not.toBe('hidden');
 rerender(<LoginLoader active={false}/>);
 rerender(<LoginLoader active/>);
 expect(screen.getByRole('dialog')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
});
it('starts a hinged page rotation only when the loader opens and keeps a quiet indicator for reduced motion',async()=>{
 const {readFileSync}=await import('node:fs');
 const style=document.createElement('style');style.textContent=readFileSync('frontend/auth.css','utf8');document.head.append(style);
 try{
  render(<LoginLoader active/>);
  const pages=document.querySelectorAll('.loader-book-page');expect(pages).toHaveLength(3);
  expect(getComputedStyle(pages[0]).animation).toContain('loader-page-turn');
  expect(getComputedStyle(pages[0]).transform).toContain('rotateY');
  document.documentElement.dataset.motion='reduced';
  expect(getComputedStyle(pages[0]).animation).toBe('none');
  expect(getComputedStyle(pages[0].querySelector('.loader-book-face')).animation).toContain('loader-page-glow');
  document.documentElement.dataset.motion='full';
  expect(getComputedStyle(pages[0]).animation).toContain('loader-page-turn');
 }finally{style.remove();}
});
it('uses a fixed vertical hinge and two rigid paper faces without flattening the 3D container',async()=>{
 const {readFileSync}=await import('node:fs');
 const style=document.createElement('style');style.textContent=readFileSync('frontend/auth.css','utf8');document.head.append(style);
 try{
  render(<LoginLoader active/>);
  const page=document.querySelector('.loader-book-page');
  expect(page.querySelectorAll('.loader-book-face')).toHaveLength(2);
  expect(getComputedStyle(page.querySelector('.is-back')).backfaceVisibility).toBe('hidden');
  expect(getComputedStyle(page.querySelector('.loader-book-leaf')).transform).toBe('none');
  expect(getComputedStyle(page).left).toBe('50%');
  expect(getComputedStyle(page).transformOrigin).toMatch(/^0(?:px)? 50%$/);
  const frames=[...style.sheet.cssRules].find(rule=>rule.name==='loader-page-turn');
  for(const frame of frames.cssRules){expect(frame.style.transform).toMatch(/^rotateY\(-?\d+deg\)$/);expect(frame.style.opacity||'').toBe('');}
  expect([...frames.cssRules].at(-1).style.transform).toBe('rotateY(-180deg)');
 }finally{style.remove();}
});
