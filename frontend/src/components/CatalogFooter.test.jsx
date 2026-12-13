import {afterEach,beforeAll,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import CatalogFooter from './CatalogFooter';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();window.dispatchEvent(new Event('appinstalled'));vi.restoreAllMocks();});
it('installs with a prompt received before the catalog mounted',async()=>{
 const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=vi.fn().mockResolvedValue();event.userChoice=Promise.resolve({outcome:'accepted'});
 window.dispatchEvent(event);expect(event.defaultPrevented).toBe(true);
 render(<CatalogFooter/>);fireEvent.click(screen.getByRole('button',{name:'установить приложение'}));
 expect(event.prompt).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'установить'}));
 await waitFor(()=>expect(event.prompt).toHaveBeenCalledOnce());
 expect(screen.getByText(/pereplet © \d{4}/)).toBeTruthy();
});
it('shows Apple instructions without pretending installation is automatic',()=>{
 vi.spyOn(navigator,'userAgent','get').mockReturnValue('iPhone');
 const {container}=render(<CatalogFooter/>);
 expect(container.querySelector('.lucide-apple')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'установить приложение'}));
 fireEvent.click(screen.getByRole('radio',{name:'русский'}));expect(screen.getByText(/На экран Домой/)).toBeTruthy();
});
it('uses an Android device icon and offers browser instructions without a native prompt',()=>{
 vi.spyOn(navigator,'userAgent','get').mockReturnValue('Android');
 const {container}=render(<CatalogFooter/>);expect(container.querySelector('.lucide-smartphone')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'установить приложение'}));expect(screen.getByText(/меню браузера/)).toBeTruthy();
});
it('removes the install action after successful installation',()=>{
 render(<CatalogFooter/>);fireEvent(window,new Event('appinstalled'));
 expect(screen.queryByRole('button',{name:'установить приложение'})).toBeNull();
});
