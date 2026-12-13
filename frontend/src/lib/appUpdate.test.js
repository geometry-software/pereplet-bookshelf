import {expect,it,vi} from 'vitest';
import {applyAppUpdate,checkAppUpdate} from './appUpdate';
it('activates a waiting worker without a second reload',async()=>{
 const apply=vi.fn(),reload=vi.fn(),registration={waiting:{},update:vi.fn()};
 await applyAppUpdate(apply,false,{serviceWorker:{getRegistration:async()=>registration},reload});expect(apply).toHaveBeenCalledWith(true);expect(reload).not.toHaveBeenCalled();expect(registration.update).not.toHaveBeenCalled();
});
it('waits for installation before activating a manually found update',async()=>{
 const worker=new EventTarget();worker.state='installing';const registration={waiting:null,installing:worker,update:vi.fn().mockResolvedValue()};const apply=vi.fn(),reload=vi.fn();
 const result=applyAppUpdate(apply,false,{serviceWorker:{getRegistration:async()=>registration},reload});await vi.waitFor(()=>expect(registration.update).toHaveBeenCalledOnce());
 expect(apply).not.toHaveBeenCalled();worker.state='installed';registration.waiting=worker;worker.dispatchEvent(new Event('statechange'));await result;
 expect(apply).toHaveBeenCalledWith(true);expect(reload).not.toHaveBeenCalled();
});
it('does not reload the current version if no newer worker is available',async()=>{
 const apply=vi.fn(),reload=vi.fn();const result=await applyAppUpdate(apply,false,{serviceWorker:{getRegistration:async()=>({update:vi.fn().mockResolvedValue()})},reload});expect(result.status).toBe('not_found');expect(reload).not.toHaveBeenCalled();expect(apply).not.toHaveBeenCalled();
});
it('preserves the current application on update failure',async()=>{
 const reload=vi.fn();await expect(applyAppUpdate(vi.fn(),false,{serviceWorker:{getRegistration:async()=>({update:async()=>{throw new Error('offline');}})},reload})).rejects.toThrow('offline');expect(reload).not.toHaveBeenCalled();
});

it('checks remote metadata and the worker without activating or reloading',async()=>{
 const fetcher=vi.fn().mockResolvedValue({ok:true,json:async()=>({version:'0.3.3'})});const registration={waiting:null,installing:null,update:vi.fn().mockResolvedValue()};
 const result=await checkAppUpdate('0.3.3',{baseURL:'/pereplet-bookshelf/',serviceWorker:{getRegistration:async()=>registration},fetcher});
 expect(result).toEqual({currentVersion:'0.3.3',availableVersion:'0.3.3',available:false});expect(registration.update).toHaveBeenCalledOnce();
 const [url,options]=fetcher.mock.calls[0];expect(url).toContain('/pereplet-bookshelf/version.json?check=');expect(options.cache).toBe('no-store');
});
it('finds a newer version even when the browser has no service worker',async()=>{
 const result=await checkAppUpdate('0.3.3',{baseURL:'/',serviceWorker:null,fetcher:async()=>({ok:true,json:async()=>({version:'0.4.0'})})});
 expect(result.available).toBe(true);expect(result.availableVersion).toBe('0.4.0');
});
it('reports network failures instead of claiming that the current version is up to date',async()=>{
 await expect(checkAppUpdate('0.3.3',{baseURL:'/',serviceWorker:null,fetcher:async()=>({ok:false})})).rejects.toThrow('Version check failed');
});
it('allows an explicit forced refresh of the same version without deleting caches or user data',async()=>{
 const apply=vi.fn(),reload=vi.fn(),registration={waiting:null,update:vi.fn().mockResolvedValue()};
 const result=await applyAppUpdate(apply,false,{serviceWorker:{getRegistration:async()=>registration},force:true,reload});
 expect(result.status).toBe('reloading');expect(reload).toHaveBeenCalledOnce();expect(apply).not.toHaveBeenCalled();
});

it('releases a stalled version check with an error instead of blocking the dialog forever',async()=>{
 vi.useFakeTimers();
 try{
  const check=checkAppUpdate('0.3.3',{baseURL:'/',serviceWorker:{getRegistration:async()=>({update:()=>new Promise(()=>{})})},fetcher:async()=>({ok:true,json:async()=>({version:'0.3.3'})})});
  const assertion=expect(check).rejects.toThrow('Version check timed out');await vi.advanceTimersByTimeAsync(20000);await assertion;
 }finally{vi.useRealTimers();}
});
