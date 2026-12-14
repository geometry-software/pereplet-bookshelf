import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import LoginLoader from './LoginLoader';
const motion=vi.hoisted(()=>({reduced:false}));
vi.mock('../../hooks/useMotionPreference',()=>({default:()=>motion}));
beforeEach(()=>{
 motion.reduced=false;vi.useFakeTimers();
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
it('uses an upward page arc with a fixed binding over the original covers',()=>{
 const {container}=render(<LoginLoader active/>);
 expect(container.querySelector('.loader-book-left')).toBeTruthy();expect(container.querySelector('.loader-book-right')).toBeTruthy();
 expect(container.querySelector('.loader-book-page')).toBeNull();
 const turn=container.querySelector('animate[attributeName="d"]');
 expect(turn.getAttribute('dur')).toBe('2.4s');expect(turn.getAttribute('repeatCount')).toBe('indefinite');
 const frames=turn.getAttribute('values').split(';');
 for(const frame of frames){expect(frame.startsWith('M36 6 ')).toBe(true);expect(frame.endsWith('L36 42 Z')).toBe(true);}
 expect(frames[0]).toContain('L66 1');expect(frames.at(-1)).toContain('L6 1');
 expect(frames.slice(2,5).every(frame=>Number(frame.match(/L[\d.]+ (-?[\d.]+)/)[1])<0)).toBe(true);
});
it('keeps a visible quiet page when the device requests reduced motion',()=>{
 const {container,rerender}=render(<LoginLoader active/>);expect(container.querySelector('animate')).toBeTruthy();
 motion.reduced=true;rerender(<LoginLoader active/>);
 expect(container.querySelector('animate')).toBeNull();expect(container.querySelector('.loader-turning-page.is-reduced .loader-paper')).toBeTruthy();
 motion.reduced=false;rerender(<LoginLoader active/>);expect(container.querySelector('animate')).toBeTruthy();
});
