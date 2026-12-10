import {useCallback,useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {supabase} from '../lib/supabase';
import Brand from './Brand';
const PAGE_SIZE=50;
const date=value=>value?new Intl.DateTimeFormat('ru',{dateStyle:'medium'}).format(new Date(value)):'—';
export default function AdminUsers() {
 const [page,setPage]=useState(0),[state,setState]=useState({users:[],total:0,loading:true,error:''});
 const version=useRef(0);
 const load=useCallback(async()=>{
  const request=++version.current;setState(s=>({...s,loading:true,error:''}));
  try {
   const {data,error}=await supabase.rpc('bookshelf_list_members',{p_offset:page*PAGE_SIZE,p_limit:PAGE_SIZE});
   if(error)throw error;
   if(request===version.current)setState({users:data.users,total:data.total,loading:false,error:''});
  }catch{if(request===version.current)setState(s=>({...s,loading:false,error:'Не удалось загрузить участников. Попробуйте ещё раз.'}));}
 },[page]);
 useEffect(()=>{load();return()=>{version.current++;};},[load]);
 return <><Brand/><div className="admin-heading"><div><Link to="/">← К книгам</Link><h2>Пользователи <span>({state.total})</span></h2></div><button className="secondary" onClick={load} disabled={state.loading}>Обновить</button></div>
  {state.error&&<p role="alert" className="form-error">{state.error}</p>}
  <div className="members-table-wrap" aria-busy={state.loading}><table className="members-table"><caption className="sr-only">Все пользователи и состояние регистрации</caption><thead><tr><th>Имя</th><th>Telegram</th><th>Район</th><th>Статус</th><th>Роль</th><th>Вход через Telegram</th><th>Регистрация в клубе</th></tr></thead>
   <tbody>{state.users.map(member=><tr key={member.user_id}><td>{member.display_name}</td><td>{member.username?'@'+member.username:'—'}</td><td>{member.district||'—'}</td><td><span className={'member-status '+member.status}>{member.status==='registered'?'Участник клуба':'Ожидает регистрации'}</span></td><td>{member.is_admin?'Администратор':'Пользователь'}</td><td>{date(member.created_at)}</td><td>{date(member.registration_completed_at)}</td></tr>)}</tbody>
  </table></div>
  {!state.users.length&&!state.error&&<p role="status">{state.loading?'Загружаем пользователей…':'Пользователей пока нет.'}</p>}
  <div className="members-pagination"><button className="secondary" disabled={state.loading||!page} onClick={()=>setPage(p=>p-1)}>Назад</button><span>Страница {page+1} из {Math.max(1,Math.ceil(state.total/PAGE_SIZE))}</span><button className="secondary" disabled={state.loading||(page+1)*PAGE_SIZE>=state.total} onClick={()=>setPage(p=>p+1)}>Далее</button></div>
 </>;
}
