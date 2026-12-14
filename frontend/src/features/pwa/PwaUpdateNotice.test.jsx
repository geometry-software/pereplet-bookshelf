import {afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest';
import {StrictMode} from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {version} from '../../../../package.json';
const state=vi.hoisted(()=>({needsUpdate:false,dismiss:vi.fn(),update:vi.fn()}));
vi.mock('virtual:pwa-register/react',()=>({useRegisterSW:()=>({needRefresh:[state.needsUpdate,state.dismiss],updateServiceWorker:state.update})}));
vi.mock('../../lib/appUpdate',async importOriginal=>({...await importOriginal(),checkAppUpdate:vi.fn(),applyAppUpdate:vi.fn()}));
import PwaUpdateNotice from './PwaUpdateNotice';
import {requestAppUpdate,checkAppUpdate,applyAppUpdate} from '../../lib/appUpdate';
import {beginAppUpdate,APP_UPDATE_RECEIPT} from '../../lib/appUpdateReceipt';
import {loaderState} from '../../lib/loaderState';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();state.needsUpdate=false;checkAppUpdate.mockResolvedValue({currentVersion:version,availableVersion:version,available:false});applyAppUpdate.mockResolvedValue({status:'reloading'});});
afterEach(cleanup);
it('opens the shared confirmation with check and header close, and does nothing until clicked',()=>{
 const {rerender}=render(<PwaUpdateNotice/>);expect(screen.queryByRole('dialog')).toBeNull();state.needsUpdate=true;rerender(<PwaUpdateNotice/>);
 const dialog=screen.getByRole('dialog',{name:'Обновить приложение'});expect(dialog.classList.contains('confirmation-dialog')).toBe(true);expect(dialog.classList.contains('standard-padding')).toBe(true);
 expect(screen.getByRole('button',{name:'проверить'})).toBeTruthy();expect(checkAppUpdate).not.toHaveBeenCalled();expect(applyAppUpdate).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(state.dismiss).toHaveBeenCalledWith(false);
});
it('shows the installed version in the same dialog with close and explicit force update',async()=>{
 render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());const dialog=screen.getByRole('dialog');fireEvent.click(screen.getByRole('button',{name:'проверить'}));
 await screen.findByText(`У вас установлена актуальная версия приложения: ${version}.`);expect(screen.getByRole('dialog')).toBe(dialog);expect(applyAppUpdate).not.toHaveBeenCalled();
 expect(screen.getByRole('button',{name:'обновить принудительно'})).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(screen.queryByRole('dialog')).toBeNull();
});
it('shows the current-to-new tracker and updates only after a separate update click',async()=>{
 checkAppUpdate.mockResolvedValue({currentVersion:version,availableVersion:'0.4.0',available:true});render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());fireEvent.click(screen.getByRole('button',{name:'проверить'}));
 await screen.findByText('Доступна новая версия приложения.');const tracker=screen.getByLabelText('Обновление версии');expect(within(tracker).getByText(version)).toBeTruthy();expect(within(tracker).getByText('0.4.0')).toBeTruthy();expect(applyAppUpdate).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'обновить'}));await waitFor(()=>expect(applyAppUpdate).toHaveBeenCalledWith(state.update,false,{force:true}));
});
it('uses the same updater for forced refresh of the current version',async()=>{
 render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());fireEvent.click(screen.getByRole('button',{name:'проверить'}));await screen.findByRole('button',{name:'обновить принудительно'});
 fireEvent.click(screen.getByRole('button',{name:'обновить принудительно'}));await waitFor(()=>expect(applyAppUpdate).toHaveBeenCalledWith(state.update,false,{force:true}));
});
it('offers retry after a failed check and retains the result after a failed update',async()=>{
 checkAppUpdate.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({currentVersion:version,availableVersion:'0.4.0',available:true});render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());fireEvent.click(screen.getByRole('button',{name:'проверить'}));
 await screen.findByText('Не удалось проверить версию. Проверьте подключение и попробуйте ещё раз.');expect(applyAppUpdate).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'проверить'}));
 await screen.findByText('Доступна новая версия приложения.');applyAppUpdate.mockRejectedValueOnce(new Error('offline'));fireEvent.click(screen.getByRole('button',{name:'обновить'}));await screen.findByText('Не удалось обновить. Попробуйте ещё раз.');expect(screen.getByRole('button',{name:'обновить'}).disabled).toBe(false);
});

it('shows the actual version outcome once after reload, including StrictMode, and consumes the flag',async()=>{
 beginAppUpdate('0.2.0',version);const {unmount}=render(<StrictMode><PwaUpdateNotice/></StrictMode>);
 await screen.findByText(`Приложение обновлено с версии 0.2.0 до версии ${version}.`);expect(screen.getByRole('dialog',{name:'Результат обновления'})).toBeTruthy();
 expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).status).toBe('reported');expect(screen.getByRole('button',{name:'закрыть'})).toBeTruthy();expect(screen.queryByRole('button',{name:'обновить опять'})).toBeNull();
 unmount();render(<PwaUpdateNotice/>);expect(screen.queryByRole('dialog')).toBeNull();
});
it('reports an unchanged actual version and saves a fresh flag before retrying the update',async()=>{
 checkAppUpdate.mockResolvedValue({currentVersion:version,availableVersion:'0.4.0',available:true});
 beginAppUpdate(version,'0.4.0');applyAppUpdate.mockImplementation(async()=>{expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).status).toBe('pending');return {status:'reloading'};});
 render(<PwaUpdateNotice/>);await screen.findByText(`После обновления версия не изменилась. Текущая версия: ${version}. Ожидалась версия 0.4.0.`);
 fireEvent.click(await screen.findByRole('button',{name:'обновить опять'}));await waitFor(()=>expect(applyAppUpdate).toHaveBeenCalledOnce());
 expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT))).toMatchObject({status:'pending',fromVersion:version,expectedVersion:'0.4.0'});
});
it('does not leave a pending report when the update fails before a reload',async()=>{
 applyAppUpdate.mockRejectedValueOnce(new Error('offline'));render(<PwaUpdateNotice/>);act(()=>requestAppUpdate());fireEvent.click(screen.getByRole('button',{name:'проверить'}));await screen.findByRole('button',{name:'обновить принудительно'});
 fireEvent.click(screen.getByRole('button',{name:'обновить принудительно'}));await screen.findByText('Не удалось обновить. Попробуйте ещё раз.');expect(localStorage.getItem(APP_UPDATE_RECEIPT)).toBeNull();
});
it('keeps retry available if a newer version appeared after the update',async()=>{
 checkAppUpdate.mockResolvedValue({currentVersion:version,availableVersion:'9.0.0',available:true});
 beginAppUpdate('0.2.0',version);render(<PwaUpdateNotice/>);
 expect(await screen.findByRole('button',{name:'обновить опять'})).toBeTruthy();
});
it('waits for the blocking startup loader before consuming and displaying the report',async()=>{
 const token={};beginAppUpdate('0.2.0',version);loaderState.set(token,true);
 try{
  render(<PwaUpdateNotice/>);expect(screen.queryByRole('dialog')).toBeNull();expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).status).toBe('pending');
  act(()=>loaderState.set(token,false));await screen.findByRole('dialog',{name:'Результат обновления'});expect(JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT)).status).toBe('reported');
 }finally{act(()=>loaderState.set(token,false));}
});
