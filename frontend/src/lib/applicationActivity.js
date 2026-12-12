export const APPLICATION_ACTIVITY_TYPES=Object.freeze([
 {id:'book_added',label:'Добавление книги',eventLabel:'Добавлена книга',tone:'green'},
 {id:'book_deleted',label:'Удаление книги',eventLabel:'Удалена книга',tone:'red'},
 {id:'member_added',label:'Добавление участника',eventLabel:'Добавлен участник',tone:'yellow'},
 {id:'member_restored',label:'Восстановление участника',eventLabel:'Участник восстановлен',tone:'green'},
 {id:'member_archived',label:'Архивирование участника',eventLabel:'Участник архивирован',tone:'gray'},
]);
export const applicationActivityTypes=Object.fromEntries(APPLICATION_ACTIVITY_TYPES.map(type=>[type.id,type]));

export function applicationActivityEntry(row){
 const actor=row.actor_name||'Система';
 const verbs={book_added:'добавила книгу',book_deleted:'удалила книгу',member_added:'добавила',member_archived:'положила в архив',member_restored:'вернула из архива'};
 return {id:String(row.id),date:row.created_at,label:`${actor} ${verbs[row.event_type]||'— действие'}${row.subject_title?' '+row.subject_title:''}`,detail:null,tone:applicationActivityTypes[row.event_type]?.tone||'gray'};
}
