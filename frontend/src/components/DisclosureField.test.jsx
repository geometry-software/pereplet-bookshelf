import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import DisclosureField from './DisclosureField';
afterEach(cleanup);
it('keeps its label fixed and switches between view and hide',()=>{
 render(<DisclosureField label="Активность пользователей"><p>Действия</p></DisclosureField>);
 const group=screen.getByRole('group',{name:'Активность пользователей'}),summary=group.querySelector('summary');
 expect(summary.textContent).toBe('посмотреть');expect(summary.getAttribute('aria-expanded')).toBe('false');
 fireEvent.click(summary);expect(summary.textContent).toBe('скрыть');expect(summary.getAttribute('aria-expanded')).toBe('true');expect(group.querySelector('details').open).toBe(true);
 fireEvent.click(summary);expect(summary.textContent).toBe('посмотреть');expect(group.querySelector('details').open).toBe(false);expect(screen.getByText('Активность пользователей')).toBeTruthy();
});
