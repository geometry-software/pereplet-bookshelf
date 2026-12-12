import {afterEach,beforeAll,expect,it,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import BookLikes from './BookLikes';
import {createBookLikesStore} from '../lib/bookLikesStore';
vi.mock('../lib/supabase',()=>({supabase:{rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();vi.clearAllMocks();vi.unstubAllGlobals();});
const book={id:'book-1',title:'Книга',likes_count:0,liked_by_me:false,likes_revision:0};
it('changes the heart instantly without a dialog or loader, then rolls back on failure',async()=>{
 let reply;const client={rpc:vi.fn(()=>new Promise(resolve=>{reply=resolve;}))};
 render(<BookLikes book={book} store={createBookLikesStore(client,'reader')}/>);
 fireEvent.click(screen.getByRole('button',{name:/Поставить лайк/}));
 expect(screen.getByRole('button',{name:/Убрать лайк/}).getAttribute('aria-pressed')).toBe('true');
 expect(screen.getByRole('button',{name:/Кому понравилась/}).textContent).toBe('1');expect(screen.queryByRole('dialog')).toBeNull();
 await act(async()=>reply({error:new Error('offline')}));
 expect(screen.getByRole('button',{name:/Кому понравилась/}).textContent).toBe('0');await screen.findByRole('alert');
});
it('shows only names in the list even when legacy comments are present',async()=>{
 supabase.rpc.mockResolvedValue({data:[{user_id:'a',display_name:'Анна',comment:'Old comment'},{user_id:'v',display_name:'Вера'}]});
 render(<BookLikes book={{...book,likes_count:2}} store={createBookLikesStore({rpc:vi.fn()},'reader')}/>);
 fireEvent.click(screen.getByRole('button',{name:/Кому понравилась/}));await screen.findByText('Анна');
 const dialog=screen.getByRole('dialog',{name:'Кому понравилось'});
 expect(screen.queryByText('Old comment')).toBeNull();expect(dialog.querySelectorAll('button')).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Закрыть окно'}));expect(screen.queryByRole('dialog')).toBeNull();
});
it('allows immediate like and unlike on an owned book without confirmations',async()=>{
 const client={rpc:vi.fn().mockResolvedValueOnce({data:{likes_count:1,liked:true,revision:1}}).mockResolvedValueOnce({data:{likes_count:0,liked:false,revision:2}})};
 render(<BookLikes book={{...book,owner_user_id:'reader'}} store={createBookLikesStore(client,'reader')}/>);
 const heart=screen.getByRole('button',{name:/Поставить лайк/});expect(heart.disabled).toBe(false);fireEvent.click(heart);
 await waitFor(()=>expect(client.rpc).toHaveBeenCalledTimes(1));
 fireEvent.click(screen.getByRole('button',{name:/Убрать лайк/}));
 await waitFor(()=>expect(client.rpc).toHaveBeenCalledTimes(2));expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.getByRole('button',{name:/Кому понравилась/}).textContent).toBe('0');
});

it('keeps the count spinner until avatar pixels are ready, then opens the list',async()=>{
 const photos=[];vi.stubGlobal('Image',class{constructor(){photos.push(this);}decode=vi.fn().mockResolvedValue();});
 supabase.storage={from:vi.fn(()=>({createSignedUrls:vi.fn().mockResolvedValue({data:[{path:'person/avatar.jpg',signedUrl:'https://example.test/avatar'}]})}))};
 supabase.rpc.mockResolvedValue({data:[{user_id:'person',display_name:'Анна',avatar_path:'person/avatar.jpg'}]});
 render(<BookLikes book={{...book,likes_count:1}} store={createBookLikesStore({rpc:vi.fn()},'reader')}/>);
 fireEvent.click(screen.getByRole('button',{name:/Кому понравилась/}));
 await waitFor(()=>expect(photos).toHaveLength(1));expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByRole('status',{name:'Загружаем лайки'})).toBeTruthy();
 await act(async()=>photos[0].onload());
 const dialog=await screen.findByRole('dialog',{name:'Кому понравилось'});expect(dialog.querySelector('img').getAttribute('src')).toBe('https://example.test/avatar');expect(dialog.querySelector('.telegram-avatar').style.getPropertyValue('--avatar-size')).toBe('50px');
 expect(screen.queryByRole('status',{name:'Загружаем лайки'})).toBeNull();
});
