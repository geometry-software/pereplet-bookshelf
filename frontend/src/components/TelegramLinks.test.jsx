import {afterEach,expect,it} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {Footer} from './Brand';
import BookCard from './BookCard';
afterEach(cleanup);
it('links the Send icon and Telegram username to Vera without the old credit text',()=>{
 render(<Footer/>);
 const link=screen.getByRole('link',{name:'vera_slastenova'});
 expect(link.getAttribute('href')).toBe('https://t.me/vera_slastenova');
 expect(link.querySelector('.lucide-send').getAttribute('width')).toBe('1em');
 expect(screen.queryByText(/made by/)).toBeNull();
});
it('opens the owner chat with the full book title and greeting in the draft',()=>{
 const book={id:'one',title:'Книга & другая история',owner_name:'Анна Иванова',telegram_url:'https://telegram.me/anna_reader?profile=1',language:'ru',offer_type:'отдам'};
 render(<BookCard book={book} number={1}/>);
 const link=screen.getByRole('link',{name:'Анна Иванова'}),url=new URL(link.href);
 expect(url.hostname).toBe('t.me');
 expect(url.pathname).toBe('/anna_reader');
 expect(url.searchParams.get('text')).toBe('Привет, Анна! Я хотела бы взять у тебя книгу «Книга & другая история» 📚 ');
 expect(url.searchParams.has('profile')).toBe(false);
 expect(link.getAttribute('target')).toBeNull();
});

it.each([
 ['продам',null,'купить',''],
 ['одолжу','месяц','одолжить',' на месяц'],
 ['одолжу','на две недели','одолжить',' на две недели'],
 ['одолжу',null,'одолжить',''],
])('drafts the correct %s request with only the first name',(offer_type,loan_term,action,duration)=>{
 render(<BookCard book={{id:'one',title:'Название',owner_name:'Анна Иванова',telegram_url:'https://t.me/reader',language:'ru',offer_type,loan_term}} number={1}/>);
 const url=new URL(screen.getByRole('link',{name:'Анна Иванова'}).href);
 expect(url.searchParams.get('text')).toBe(`Привет, Анна! Я хотела бы ${action} у тебя книгу «Название»${duration} 📚 `);
});
