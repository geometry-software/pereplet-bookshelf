import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import InstallInstructions from './InstallInstructions';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});afterEach(cleanup);
it('keeps the instructions Russian and changes only device button names',()=>{
 const {container}=render(<InstallInstructions device="apple-mobile" onClose={vi.fn()}/>);fireEvent.click(screen.getByRole('radio',{name:'английский'}));expect(screen.getByText(/Add to Home Screen/)).toBeTruthy();expect(screen.getByText('Добавьте на главный экран')).toBeTruthy();expect(container.querySelectorAll('.install-timeline li')).toHaveLength(3);
 fireEvent.click(screen.getByRole('radio',{name:'русский'}));expect(screen.getByText(/На экран Домой/)).toBeTruthy();expect(screen.queryByText(/Add to Home Screen/)).toBeNull();
 expect(screen.queryByRole('button',{name:'закрыть'})).toBeNull();
 expect(screen.getByRole('button',{name:'Закрыть окно'})).toBeTruthy();
 const instructions=screen.getByRole('group',{name:'Инструкции по установке'});
 expect(instructions.previousElementSibling.className).toBe('install-language');
 expect(instructions.querySelectorAll('.install-instructions-field .install-timeline li')).toHaveLength(3);
});
it('uses Android installation steps instead of Safari instructions',()=>{
 render(<InstallInstructions device="android" onClose={vi.fn()}/>);fireEvent.click(screen.getByRole('radio',{name:'английский'}));expect(screen.getByText(/Install app/)).toBeTruthy();expect(screen.queryByText(/Safari/)).toBeNull();
});
