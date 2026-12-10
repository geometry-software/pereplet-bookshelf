import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {render,cleanup} from '@testing-library/react';
import useWelcomeTextAlignment from './useWelcomeTextAlignment';
let root;
function Sample({active=true}) {
 useWelcomeTextAlignment(active);
 return <><span className="telegram-button-label">Зайти через Telegram</span><span className="welcome-caption-text">добро пожаловать в</span><span className="site-credit-text">made by vera_slastenova 2026</span></>;
}
beforeEach(()=>{
 root=document.createElement('div');root.id='root';document.body.append(root);
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true})));
 vi.stubGlobal('requestAnimationFrame',vi.fn(()=>1));vi.stubGlobal('cancelAnimationFrame',vi.fn());
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(){
  const size=parseFloat(this.style.fontSize)||(this.className==='site-credit-text'?12:18);
  return {width:this.className==='telegram-button-label'?160:size*(this.className==='site-credit-text'?15:10),height:20};
 });
});
afterEach(()=>{cleanup();root.remove();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('matches the two text widths to the button and resets them outside login',()=>{
 const {rerender}=render(<Sample/>,{container:root});
 const caption=root.querySelector('.welcome-caption-text'),credit=root.querySelector('.site-credit-text');
 expect(caption.getBoundingClientRect().width).toBeCloseTo(160);
 expect(credit.getBoundingClientRect().width).toBeCloseTo(160);
 rerender(<Sample active={false}/>);
 expect(caption.style.fontSize).toBe('');expect(credit.style.fontSize).toBe('');
});
it('preserves normal desktop text sizes',()=>{
 window.matchMedia.mockReturnValue({matches:false});render(<Sample/>,{container:root});
 expect(root.querySelector('.welcome-caption-text').style.fontSize).toBe('');
 expect(root.querySelector('.site-credit-text').style.fontSize).toBe('');
});
