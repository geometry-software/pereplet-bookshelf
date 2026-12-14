import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import ParticipantDirectory,{ParticipantShelfDialog,participantTelegram} from './ParticipantDirectory';
vi.mock('../../../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
vi.mock('../../../components/shared/TelegramAvatar',()=>({default:({size})=><span data-testid="avatar" data-size={size}/>}));
import {supabase} from '../../../lib/supabase';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.useRealTimers();});
it('loads only on expansion and opens the shared confirmation with shelf titles and terms',async()=>{
 const member={user_id:'member',display_name:'Анна',district_id:'99',custom_district:'Novo',telegram_username:'anna_reader'};
 const books=[{id:'book',owner_user_id:'member',publication_status:'published',available:true,title:'Книга',author:'Автор',offer_type:'продам',price:'25',created_at:'2026-12-13'}];
 supabase.rpc.mockResolvedValue({data:[member]});
 const {rerender,container}=render(<ParticipantDirectory open={false}/>);expect(supabase.rpc).not.toHaveBeenCalled();
 rerender(<ParticipantDirectory open books={books}/>);await screen.findByText('Анна');expect(screen.getByText('Novo')).toBeTruthy();expect(screen.getByTestId('avatar').dataset.size).toBe('40');
 expect(screen.getByRole('link',{name:'Написать в Telegram: Анна'}).getAttribute('href')).toBe('https://t.me/anna_reader');
 fireEvent.click(screen.getByRole('button',{name:'Книги на полке: Анна'}));
 const dialog=screen.getByRole('dialog',{name:'Книги на полке участника'});expect(dialog.classList.contains('confirmation-dialog')).toBe(true);
 await screen.findByText('Книга, Автор');expect(screen.getByText('продам за R$ 25')).toBeTruthy();expect(screen.queryByText('2026-12-13')).toBeNull();expect(dialog.querySelector('.dialog-actions')).toBeNull();
 expect(supabase.rpc).toHaveBeenCalledTimes(1);expect(supabase.rpc).toHaveBeenCalledWith('bookshelf_participants',{});
 fireEvent.click(dialog.querySelector('.dialog-header button'));await waitFor(()=>expect(container.querySelector('dialog')).toBeNull());
});
it('does not load contacts for an unapproved member and strips any prefilled chat message',()=>{
 render(<ParticipantDirectory open canView={false}/>);expect(supabase.rpc).not.toHaveBeenCalled();expect(screen.getByText(/после подтверждения/)).toBeTruthy();
 expect(participantTelegram({telegram_url:'https://t.me/anna_reader?text=hello#draft'})).toBe('https://t.me/anna_reader');expect(participantTelegram({telegram_url:'javascript:alert(1)'})).toBeNull();
});
it('allows retrying a failed request without opening the page loader',async()=>{
 supabase.rpc.mockResolvedValueOnce({error:{message:'offline'}}).mockResolvedValueOnce({data:[]});
 render(<ParticipantDirectory open/>);fireEvent.click(await screen.findByRole('button',{name:'повторить'}));await screen.findByText('Пока нет добавленных элементов');expect(supabase.rpc).toHaveBeenCalledTimes(2);
});

it('filters the full live catalog locally, orders books newest first and updates an open dialog',()=>{
 const book={id:'one',owner_user_id:'member',title:'Первая',created_at:'2026-12-01',publication_status:'published',available:true,offer_type:'отдам'};
 const books=[book,{...book,id:'two',title:'Новая',created_at:'2026-12-13'},
 {...book,id:'other',title:'Другой участник',owner_user_id:'other'},
 {...book,id:'draft',title:'Черновик',publication_status:'pre_published'},
 {...book,id:'removed',title:'Снята',available:false},
 {...book,id:'deleted',title:'Удалена',deleted_at:'2026-12-12'}];
 const {rerender,container}=render(<ParticipantShelfDialog member={{user_id:'member'}} books={books} onClose={vi.fn()}/>);
 expect([...container.querySelectorAll('.participant-shelf-list li > span:first-child')].map(node=>node.textContent)).toEqual(['Новая','Первая']);
 expect(supabase.rpc).not.toHaveBeenCalled();
 rerender(<ParticipantShelfDialog member={{user_id:'member'}} books={books.filter(row=>row.owner_user_id==='other')} onClose={vi.fn()}/>);
 expect(screen.getByText('Пока нет добавленных элементов')).toBeTruthy();expect(supabase.rpc).not.toHaveBeenCalled();
});
