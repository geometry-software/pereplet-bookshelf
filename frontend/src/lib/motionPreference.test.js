import {afterEach,expect,it,vi} from 'vitest';
afterEach(()=>{vi.unstubAllGlobals();localStorage.clear();});
it('uses one system policy, ignores previously saved overrides and synchronizes CSS',async()=>{
 vi.resetModules();localStorage.setItem('pereplet.motion','full');let changed;
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true,addEventListener:(_,callback)=>{changed=callback;}})));
 const {motionPreference:motion}=await import('./motionPreference');
 expect(motion.getSnapshot().reduced).toBe(true);expect(document.documentElement.dataset.motion).toBe('reduced');
 expect(motion.set).toBeUndefined();const listener=vi.fn(),unsubscribe=motion.subscribe(listener);
 changed({matches:false});expect(motion.getSnapshot().reduced).toBe(false);expect(document.documentElement.dataset.motion).toBe('full');expect(listener).toHaveBeenCalledOnce();
 changed({matches:false});expect(listener).toHaveBeenCalledOnce();unsubscribe();changed({matches:true});expect(listener).toHaveBeenCalledOnce();
});
it('supports WebKit media-query listeners and defaults to full motion without the API',async()=>{
 vi.resetModules();const addListener=vi.fn();vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false,addListener})));
 const module=await import('./motionPreference');expect(module.prefersReducedMotion()).toBe(false);expect(addListener).toHaveBeenCalledOnce();
 vi.resetModules();vi.stubGlobal('matchMedia',undefined);const fallback=await import('./motionPreference');expect(fallback.prefersReducedMotion()).toBe(false);
});
