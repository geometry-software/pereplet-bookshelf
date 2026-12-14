import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import BulkActions from './BulkActions';
vi.mock('../../../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../../../lib/supabase';
beforeEach(()=>{vi.clearAllMocks();HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(cleanup);
it('requires explicit confirmation and updates the catalog after the atomic server action',async()=>{
 let finish;supabase.rpc.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const refresh=vi.fn().mockResolvedValue();
 render(<BulkActions onBooksChange={refresh}/>);fireEvent.click(screen.getByRole('button',{name:'изменить'}));
 const dialog=screen.getByRole('dialog',{name:'Изменить районы передачи?'});expect(dialog.classList.contains('confirmation-dialog')).toBe(true);expect(dialog.classList.contains('standard-padding')).toBe(true);expect(within(dialog).getByText(/Книги не будут удалены/)).toBeTruthy();expect(supabase.rpc).not.toHaveBeenCalled();
 fireEvent.click(within(dialog).getByRole('button',{name:'изменить'}));fireEvent.click(within(dialog).getByRole('button',{name:'изменить'}));
 expect(supabase.rpc).toHaveBeenCalledExactlyOnceWith('bookshelf_reset_event_districts');expect(refresh).not.toHaveBeenCalled();
 finish({data:{updated:3,skipped:0}});await screen.findByText('Районы обновлены: 3');expect(refresh).toHaveBeenCalledOnce();expect(screen.queryByRole('dialog')).toBeNull();
});
it('preserves the confirmation and offers retry when the server rejects the action',async()=>{
 supabase.rpc.mockResolvedValue({error:new Error('permission denied')});const refresh=vi.fn();render(<BulkActions onBooksChange={refresh}/>);
 fireEvent.click(screen.getByRole('button',{name:'изменить'}));fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'изменить'}));
 await screen.findByRole('alert');expect(refresh).not.toHaveBeenCalled();expect(within(screen.getByRole('dialog')).getByRole('button',{name:'изменить'}).disabled).toBe(false);
 supabase.rpc.mockResolvedValue({data:{updated:0,skipped:0}});fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'изменить'}));await waitFor(()=>expect(refresh).toHaveBeenCalledOnce());
});
it('does not present a failed refresh as a failed database change or rerun the mutation',async()=>{
 supabase.rpc.mockResolvedValue({data:{updated:2,skipped:0}});render(<BulkActions onBooksChange={vi.fn().mockRejectedValue(new Error('offline'))}/>);
 fireEvent.click(screen.getByRole('button',{name:'изменить'}));fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'изменить'}));
 await screen.findByText('Районы обновлены: 2. Обновите список книг');expect(supabase.rpc).toHaveBeenCalledOnce();
});
