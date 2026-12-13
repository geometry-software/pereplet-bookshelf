import {afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
const state=vi.hoisted(()=>({needsUpdate:false,dismiss:vi.fn(),update:vi.fn()}));
vi.mock('virtual:pwa-register/react',()=>({useRegisterSW:()=>({needRefresh:[state.needsUpdate,state.dismiss],updateServiceWorker:state.update})}));
import PwaUpdateNotice from './PwaUpdateNotice';
import {requestAppUpdate} from '../lib/appUpdate';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
beforeEach(()=>{vi.clearAllMocks();state.needsUpdate=false;state.update.mockResolvedValue();});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('shows a standard modal with only update and header close when an update is available',()=>{
 const {rerender}=render(<PwaUpdateNotice/>);expect(screen.queryByRole('dialog')).toBeNull();
 state.needsUpdate=true;rerender(<PwaUpdateNotice/>);
 const dialog=screen.getByRole('dialog',{name:'Обновить приложение'});expect(dialog.querySelectorAll('button')).toHaveLength(2);expect(screen.queryByRole('button',{name:'позже'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(state.dismiss).toHaveBeenCalledWith(false);expect(state.update).not.toHaveBeenCalled();
});
it('applies an update only on request and allows retry when offline',async()=>{
 state.needsUpdate=true;state.update.mockRejectedValueOnce(new Error('offline'));render(<PwaUpdateNotice/>);
 fireEvent.click(screen.getByRole('button',{name:'обновить'}));await screen.findByText('Не удалось обновить. Попробуйте ещё раз.');
 expect(screen.getByRole('button',{name:'обновить'}).disabled).toBe(false);fireEvent.click(screen.getByRole('button',{name:'обновить'}));
 await waitFor(()=>expect(state.update).toHaveBeenCalledTimes(2));expect(state.update).toHaveBeenCalledWith(true);
});
it('opens the same dialog manually even without a waiting update',()=>{
 render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());expect(screen.getByRole('dialog',{name:'Обновить приложение'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(screen.queryByRole('dialog')).toBeNull();expect(state.update).not.toHaveBeenCalled();
});

it('shows a warning and a close action in the same dialog without reloading when no update exists',async()=>{
 const update=vi.fn().mockResolvedValue();vi.stubGlobal('navigator',{serviceWorker:{getRegistration:async()=>({waiting:null,installing:null,update})}});
 render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());const dialog=screen.getByRole('dialog');
 fireEvent.click(screen.getByRole('button',{name:'обновить'}));await screen.findByText('Новая версия не найдена.');
 expect(screen.getByRole('dialog')).toBe(dialog);expect(state.update).not.toHaveBeenCalled();expect(update).toHaveBeenCalledOnce();
 expect(screen.queryByRole('button',{name:'обновить'})).toBeNull();fireEvent.click(screen.getByRole('button',{name:'закрыть'}));expect(screen.queryByRole('dialog')).toBeNull();
});
