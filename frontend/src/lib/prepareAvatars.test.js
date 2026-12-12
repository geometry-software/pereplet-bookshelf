import {afterEach,expect,it,vi} from 'vitest';
import {prepareAvatars} from './prepareAvatars';
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
it('waits for image decoding and turns broken photos into prepared fallbacks',async()=>{
 const photos=[];vi.stubGlobal('Image',class{constructor(){photos.push(this);}decode=vi.fn().mockResolvedValue();});
 let finished=false;const result=prepareAvatars([{avatar_url:'photo-ok'},{avatar_url:'photo-bad'},{}]).then(rows=>{finished=true;return rows;});
 await Promise.resolve();expect(finished).toBe(false);photos[0].onload();photos[1].onerror();
 const rows=await result;expect(rows.map(row=>row.avatar_url)).toEqual(['photo-ok','','']);expect(rows.every(row=>row.avatar_ready)).toBe(true);expect(photos[0].decode).toHaveBeenCalledOnce();
});
it('stops waiting for slow images and aborts closed lists',async()=>{
 vi.useFakeTimers();vi.stubGlobal('Image',class{});
 const controller=new AbortController();const aborted=prepareAvatars([{avatar_url:'photo-abort'}],controller.signal);controller.abort();expect((await aborted)[0].avatar_url).toBe('');
 const slow=prepareAvatars([{avatar_url:'photo-slow'}]);await vi.advanceTimersByTimeAsync(5000);expect((await slow)[0].avatar_ready).toBe(true);
});
