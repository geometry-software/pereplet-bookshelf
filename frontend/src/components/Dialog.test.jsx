import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import Dialog from './Dialog';
import InputField from './InputField';
beforeAll(()=>{
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
afterEach(cleanup);
it('focuses the dialog container instead of a field and closes through its shared header',()=>{
 const close=vi.fn();
 render(<Dialog titleId="test-title" title="Профиль" onClose={close}><InputField id="name" label="Имя" defaultValue="Анна"/></Dialog>);
 const dialog=screen.getByRole('dialog',{name:'Профиль'});
 expect(document.activeElement).toBe(dialog);
 expect(document.activeElement).not.toBe(screen.getByLabelText('Имя'));
 const button=screen.getByRole('button',{name:'Закрыть окно'});
 expect(button.closest('.dialog-header')).toBeTruthy();
 fireEvent.click(button);expect(close).toHaveBeenCalledOnce();
});
it('centers profile and other dialogs within the visible viewport and updates above the keyboard',()=>{
 const viewport=new EventTarget();Object.assign(viewport,{width:390,height:700,offsetTop:0,offsetLeft:0});
 vi.stubGlobal('visualViewport',viewport);
 try{
  const {unmount}=render(<Dialog titleId="center-title" title="Test" className="profile-dialog" onClose={vi.fn()}/>);
  const dialog=screen.getByRole('dialog',{name:'Test'});
  expect(dialog.classList.contains('app-dialog')).toBe(true);
  expect(dialog.style.getPropertyValue('--dialog-center-x')).toBe('195px');
  expect(dialog.style.getPropertyValue('--dialog-center-y')).toBe('350px');
  viewport.height=400;viewport.offsetTop=40;fireEvent(viewport,new Event('resize'));
  expect(dialog.style.getPropertyValue('--dialog-center-y')).toBe('240px');
  expect(dialog.style.getPropertyValue('--dialog-viewport-height')).toBe('400px');
  unmount();viewport.height=300;fireEvent(viewport,new Event('resize'));
  expect(dialog.style.getPropertyValue('--dialog-viewport-height')).toBe('400px');
 }finally{vi.unstubAllGlobals();}
});
