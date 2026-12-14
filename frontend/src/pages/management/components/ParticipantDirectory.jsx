import {useState} from 'react';
import DisclosureField from '../../../components/ui/DisclosureField';
import ConfirmationDialog from '../../../components/ui/ConfirmationDialog';
import TelegramAvatar from '../../../components/shared/TelegramAvatar';
import EmptyState from '../../../components/ui/EmptyState';
import Icon from '../../../components/ui/Icons';
import useParticipantList from '../../../hooks/useParticipantList';
import {districtTitle} from '../../../lib/districts';
import {bookTerms,normalizeTelegram,sortBooks} from '../../../lib/books';

export function participantTelegram(member){
 const handle=member.telegram_username||member.username;
 const contact=normalizeTelegram(handle?`@${handle}`:member.telegram_url||'');
 if(!contact)return null;
 const url=new URL(contact);url.search='';url.hash='';return url.href;
}
function ListContent({state,children}){
 if(state.loading)return <span className="inline-loading" role="status"><span className="inline-spinner" aria-hidden="true"/>загрузка…</span>;
 if(state.error)return <div><p className="registration-note" role="alert">Не удалось загрузить список.</p><button type="button" className="secondary" onClick={state.retry}>повторить</button></div>;
 return state.items.length?children:<EmptyState/>;
}
export function ParticipantShelfDialog({member,books=[],onClose}){
 // Use the full live catalog, independently of the currently selected catalog tab.
 const shelf=sortBooks(books.filter(book=>book.owner_user_id===member.user_id&&!book.deleted_at&&book.available!==false&&book.publication_status==='published'));
 return <ConfirmationDialog title="Книги на полке участника" className="participant-shelf-dialog" showConfirm={false} onClose={onClose}>
  {shelf.length?<ul className="participant-shelf-list">{shelf.map(book=><li key={book.id}><span>{book.title}{book.author?`, ${book.author}`:''}</span><span className="registration-note">{bookTerms(book)}</span></li>)}</ul>:<EmptyState/>}
 </ConfirmationDialog>;
}
export default function ParticipantDirectory({open,onOpenChange,canView=true,books=[]}){
 const state=useParticipantList(open&&canView),[selected,setSelected]=useState(null);
 return <><DisclosureField label="Список участников" wrapperClassName="participant-directory" open={open} onOpenChange={onOpenChange}>
  <div className="member-accordion-content">{!canView?<p className="registration-note">Список участников доступен после подтверждения администратором.</p>:<ListContent state={state}><ul className="participant-directory-list">{state.items.map(member=>{
   const telegram=participantTelegram(member),name=member.display_name||'Участник';
   return <li key={member.user_id} className="participant-directory-row">
    <TelegramAvatar profile={member} size={40} captureOwn={false}/>
    <div className="participant-directory-identity"><span title={name}>{name}</span><span className="registration-note" title={districtTitle(member.district_id,member.custom_district)}>{districtTitle(member.district_id,member.custom_district)}</span></div>
    <div className="participant-directory-actions"><button type="button" className="secondary" title="Книги на полке" aria-label={`Книги на полке: ${name}`} onClick={()=>setSelected(member)}><Icon name="book"/></button>{telegram?<a className="secondary" href={telegram} target="_blank" rel="noopener noreferrer" title="Написать в Telegram" aria-label={`Написать в Telegram: ${name}`}><Icon name="send"/></a>:<button type="button" className="secondary" disabled aria-label={`Telegram недоступен: ${name}`}><Icon name="send"/></button>}</div>
   </li>;
  })}</ul></ListContent>}</div>
 </DisclosureField>{selected&&<ParticipantShelfDialog books={books} member={selected} onClose={()=>setSelected(null)}/>}</>;
}
