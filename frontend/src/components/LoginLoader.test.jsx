import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import LoginLoader from './LoginLoader';
beforeEach(()=>{
 vi.useFakeTimers();
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('blocks backdrop clicks and offers dismissal only after ten seconds',()=>{
 const {rerender}=render(<LoginLoader active label="Сохраняем…"/>);
 const loader=screen.getByRole('dialog');
 fireEvent.click(loader);
 expect(screen.getByRole('dialog')).toBe(loader);
 expect(screen.queryByRole('button',{name:'Закрыть'})).toBeNull();
 act(()=>vi.advanceTimersByTime(9999));
 expect(screen.queryByRole('button',{name:'Закрыть'})).toBeNull();
 act(()=>vi.advanceTimersByTime(1));
 expect(screen.getByText(/проблемы с сетью/)).toBeTruthy();
 expect(screen.getByText(/Попробуйте обновить страницу/)).toBeTruthy();
 expect(screen.queryByText(/Попробуйте перезагрузить страницу/)).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть'}));
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(document.body.style.overflow).not.toBe('hidden');
 rerender(<LoginLoader active={false}/>);
 rerender(<LoginLoader active/>);
 expect(screen.getByRole('dialog')).toBeTruthy();
 expect(screen.queryByRole('button',{name:'Закрыть'})).toBeNull();
});
