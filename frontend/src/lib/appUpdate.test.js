import {expect,it,vi} from 'vitest';
import {applyAppUpdate} from './appUpdate';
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
