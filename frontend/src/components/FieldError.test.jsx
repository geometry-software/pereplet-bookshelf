import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,render,screen} from '@testing-library/react';
import FieldError from './FieldError';
afterEach(()=>{cleanup();vi.useRealTimers();});
it('keeps the validation slot and retains disappearing text only for the fade duration',()=>{
 vi.useFakeTimers();const {container,rerender}=render(<FieldError id="test-error"/>);const slot=container.firstChild;
 rerender(<FieldError id="test-error" message="введите имя"/>);expect(screen.getByRole('alert').id).toBe('test-error');expect(slot.dataset.visible).toBe('true');
 rerender(<FieldError id="test-error"/>);expect(container.firstChild).toBe(slot);expect(slot.dataset.visible).toBe('false');expect(slot.getAttribute('aria-hidden')).toBe('true');expect(slot.textContent).toBe('введите имя');
 act(()=>vi.advanceTimersByTime(200));expect(slot.textContent).toBe('');
});
it('does not let a previous fade remove a new validation error',()=>{
 vi.useFakeTimers();const {rerender}=render(<FieldError message="ошибка"/>);rerender(<FieldError/>);
 act(()=>vi.advanceTimersByTime(100));rerender(<FieldError message="выберите район"/>);act(()=>vi.advanceTimersByTime(200));expect(screen.getByRole('alert').textContent).toBe('выберите район');
});
