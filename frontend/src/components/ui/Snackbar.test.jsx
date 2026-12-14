import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {act,cleanup,render,screen} from '@testing-library/react';
import Snackbar from './Snackbar';
import LoginLoader from '../shared/LoginLoader';
beforeEach(()=>{vi.useFakeTimers();HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();vi.useRealTimers();});
it('waits for the loader to close, then 300ms, before starting the full notification lifetime',()=>{
 const view=active=><><LoginLoader active={active}/><Snackbar>Updated</Snackbar></>;
 const {rerender}=render(view(true));act(()=>vi.advanceTimersByTime(4000));expect(screen.queryByText('Updated')).toBeNull();
 rerender(view(false));act(()=>vi.advanceTimersByTime(299));expect(screen.queryByText('Updated')).toBeNull();
 act(()=>vi.advanceTimersByTime(1));expect(screen.getByText('Updated')).toBeTruthy();
 act(()=>vi.advanceTimersByTime(2999));expect(screen.getByText('Updated')).toBeTruthy();
 act(()=>vi.advanceTimersByTime(1));expect(screen.queryByText('Updated')).toBeNull();
});
it('restarts the delay if loading resumes and waits for every loader',()=>{
 const view=(first,second)=><><LoginLoader active={first}/><LoginLoader active={second}/><Snackbar>Updated</Snackbar></>;
 const {rerender}=render(view(true,true));rerender(view(false,true));act(()=>vi.advanceTimersByTime(500));expect(screen.queryByText('Updated')).toBeNull();
 rerender(view(false,false));act(()=>vi.advanceTimersByTime(200));rerender(view(true,false));act(()=>vi.advanceTimersByTime(500));expect(screen.queryByText('Updated')).toBeNull();
 rerender(view(false,false));act(()=>vi.advanceTimersByTime(300));expect(screen.getByText('Updated')).toBeTruthy();
});
