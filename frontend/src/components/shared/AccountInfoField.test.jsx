import {afterEach,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import AccountInfoField from './AccountInfoField';
afterEach(cleanup);
it('provides four shared disclosure points about accounts, authentication, storage and data use',()=>{
 const {container}=render(<AccountInfoField/>);
 const details=container.querySelector('details');expect(details.open).toBe(false);
 fireEvent.click(details.querySelector('summary'));expect(details.open).toBe(true);
 expect(container.querySelectorAll('.account-info-content li')).toHaveLength(4);
 expect(container.querySelectorAll('.account-info-content li > svg')).toHaveLength(4);
 expect(screen.getByText(/Сам IP и точные координаты/)).toBeTruthy();
 expect(screen.getByText(/не ставит целью продавать данные/)).toBeTruthy();
});
