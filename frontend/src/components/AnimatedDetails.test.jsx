import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import AnimatedDetails from './AnimatedDetails';
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('keeps the content mounted during closing and completes the native state after animation',()=>{
 const motions=[];
 const original=HTMLElement.prototype.animate;
 HTMLElement.prototype.animate=function(){const motion={cancel:vi.fn(),onfinish:null};motions.push(motion);return motion;};
 try{
  const {container}=render(<AnimatedDetails summary="Раздел" defaultOpen><p>Содержимое</p></AnimatedDetails>);
  const details=container.querySelector('details');
  fireEvent.click(screen.getByText('Раздел'));
  expect(details.open).toBe(true);expect(details.dataset.expanded).toBe('false');
  motions[0].onfinish();expect(details.open).toBe(false);
  fireEvent.click(screen.getByText('Раздел'));
  expect(details.open).toBe(true);expect(details.dataset.expanded).toBe('true');
  motions[1].onfinish();expect(details.style.height).toBe('');
 }finally{if(original)HTMLElement.prototype.animate=original;else delete HTMLElement.prototype.animate;}
});
it('reverses an unfinished animation when the section is clicked again',()=>{
 const motions=[];const original=HTMLElement.prototype.animate;
 HTMLElement.prototype.animate=function(){const motion={cancel:vi.fn(),onfinish:null};motions.push(motion);return motion;};
 try{
  const {container}=render(<AnimatedDetails summary="Раздел"><p>Содержимое</p></AnimatedDetails>);
  fireEvent.click(screen.getByText('Раздел'));fireEvent.click(screen.getByText('Раздел'));
  expect(motions[0].cancel).toHaveBeenCalledOnce();
  motions[1].onfinish();expect(container.querySelector('details').open).toBe(false);
 }finally{if(original)HTMLElement.prototype.animate=original;else delete HTMLElement.prototype.animate;}
});
