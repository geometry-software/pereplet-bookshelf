export const APPLICATION_ACTIVITY_TYPES=Object.freeze([
 {id:'book_added',label:'Добавление книги',eventLabel:'Добавлена книга',tone:'green'},
 {id:'book_deleted',label:'Удаление книги',eventLabel:'Удалена книга',tone:'red'},
 {id:'member_deleted',label:'Удаление участника',eventLabel:'Участник удалён',tone:'red'},
 {id:'member_added',label:'Добавление участника',eventLabel:'Добавлен участник',tone:'primary'},
 {id:'member_restored',label:'Восстановление участника',eventLabel:'Участник восстановлен',tone:'green'},
 {id:'member_archived',label:'Архивирование участника',eventLabel:'Участник архивирован',tone:'gray'},
]);
export const applicationActivityTypes=Object.fromEntries(APPLICATION_ACTIVITY_TYPES.map(type=>[type.id,type]));

export function applicationActivityEntry(row){
 const actor=row.actor_name||'Система';
 const verbs={book_added:'добавил(а) книгу',book_deleted:'удалил(а) книгу',member_added:'добавил(а)',member_deleted:'удалил(а) участника',member_archived:'положил(а) в архив',member_restored:'вернул(а) из архива'};
 return {id:String(row.id),date:row.created_at,label:`${actor} ${verbs[row.event_type]||'— действие'}${row.subject_title?' '+row.subject_title:''}`,detail:null,tone:applicationActivityTypes[row.event_type]?.tone||'gray'};
}
