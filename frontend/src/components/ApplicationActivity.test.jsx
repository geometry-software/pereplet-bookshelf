import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ApplicationActivity from './ApplicationActivity';
vi.mock('../lib/supabase',()=>({supabase:{rpc:vi.fn(),channel:vi.fn(()=>{const c={on:vi.fn(()=>c),subscribe:vi.fn(()=>c)};return c;}),removeChannel:vi.fn()}}));
import {supabase} from '../lib/supabase';
afterEach(()=>{cleanup();vi.clearAllMocks();});
const event=id=>({id:String(id),created_at:'2026-12-12T10:00:00Z',event_type:'book_added',actor_name:`Участник ${id}`,subject_title:`Книга ${id}`});
it('loads five at a time, preserves earlier rows and uses only an inline indicator',async()=>{
 let next;supabase.rpc.mockResolvedValueOnce({data:{events:[9,8,7,6,5].map(event),has_more:true,next_cursor:'5'}}).mockImplementationOnce(()=>new Promise(resolve=>{next=resolve;}));
 const {container}=render(<ApplicationActivity/>);fireEvent.click(screen.getByText('посмотреть'));await screen.findByText('Участник 9 добавила книгу Книга 9');
 expect(container.querySelectorAll('.timeline-entry')).toHaveLength(5);
 fireEvent.click(screen.getByRole('button',{name:'загрузить ещё'}));
 expect(screen.getByRole('status').textContent).toContain('загрузка');expect(container.querySelector('.login-loader')).toBeNull();
 expect(supabase.rpc).toHaveBeenLastCalledWith('bookshelf_application_activity',{p_before_id:'5'});
 next({data:{events:[4,3].map(event),has_more:false,next_cursor:'3'}});
 await screen.findByText('больше нет элементов');expect(container.querySelectorAll('.timeline-entry')).toHaveLength(7);expect(screen.getByText('Участник 9 добавила книгу Книга 9')).toBeTruthy();
});
it('keeps the cursor when loading fails and lets the user retry',async()=>{
 supabase.rpc.mockResolvedValueOnce({error:new Error()}).mockResolvedValueOnce({data:{events:[],has_more:false,next_cursor:null}});
 render(<ApplicationActivity/>);fireEvent.click(screen.getByText('посмотреть'));await screen.findByRole('alert');fireEvent.click(screen.getByRole('button',{name:'повторить'}));await screen.findByText('больше нет элементов');
 expect(supabase.rpc).toHaveBeenLastCalledWith('bookshelf_application_activity',{p_before_id:null});
});
