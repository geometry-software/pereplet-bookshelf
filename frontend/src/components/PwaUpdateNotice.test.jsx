import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
const state=vi.hoisted(()=>({needsUpdate:false,dismiss:vi.fn(),update:vi.fn()}));
vi.mock('virtual:pwa-register/react',()=>({useRegisterSW:()=>({needRefresh:[state.needsUpdate,state.dismiss],updateServiceWorker:state.update})}));
import PwaUpdateNotice from './PwaUpdateNotice';
beforeEach(()=>{vi.clearAllMocks();state.needsUpdate=false;state.update.mockResolvedValue();});
afterEach(cleanup);
it('does not interrupt the page until an update is available',()=>{
 const {rerender}=render(<PwaUpdateNotice/>);
 expect(screen.queryByRole('complementary')).toBeNull();
 state.needsUpdate=true;rerender(<PwaUpdateNotice/>);
 expect(screen.getByText('Доступна новая версия приложения')).toBeTruthy();
 expect(state.update).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'позже'}));
 expect(state.dismiss).toHaveBeenCalledWith(false);
 expect(state.update).not.toHaveBeenCalled();
});
it('applies an update only on request and allows retry when offline',async()=>{
 state.needsUpdate=true;state.update.mockRejectedValueOnce(new Error('offline'));
 render(<PwaUpdateNotice/>);
 fireEvent.click(screen.getByRole('button',{name:'обновить'}));
 await screen.findByText('Не удалось обновить. Попробуйте ещё раз.');
 expect(screen.getByRole('button',{name:'обновить'}).disabled).toBe(false);
 fireEvent.click(screen.getByRole('button',{name:'обновить'}));
 await waitFor(()=>expect(state.update).toHaveBeenCalledTimes(2));
 expect(state.update).toHaveBeenCalledWith(true);
});
