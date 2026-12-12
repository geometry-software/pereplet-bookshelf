import {expect,it} from 'vitest';
import {applicationActivityEntry,APPLICATION_ACTIVITY_TYPES} from './applicationActivity';
it('formats every action in feminine form with the subject in the same sentence',()=>{
 const book=applicationActivityEntry({id:1,created_at:'2026-12-12',actor_name:'Вера Сластёнова',event_type:'book_added',subject_title:'Harry Potter'});
 expect(book.label).toBe('Вера Сластёнова добавила книгу Harry Potter');expect(book.detail).toBeNull();
 const member=applicationActivityEntry({id:2,actor_name:'Вера Сластёнова',event_type:'member_restored',subject_title:'Михаила Сафронова'});
 expect(member.label).toBe('Вера Сластёнова вернула из архива Михаила Сафронова');expect(member.detail).toBeNull();
 expect(APPLICATION_ACTIVITY_TYPES.some(type=>type.id==='member_restored')).toBe(true);
});

it('uses feminine verbs for every actor name',()=>{
 expect(applicationActivityEntry({id:3,event_type:'book_deleted',actor_name:'Михаил',subject_title:'Книга'}).label).toBe('Михаил удалила книгу Книга');
});
