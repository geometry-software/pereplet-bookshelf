import {useRef,useState} from 'react';
import ConfirmationDialog from './ConfirmationDialog';
import LoginLoader from './LoginLoader';
import {supabase} from '../lib/supabase';
import {normalizeMemberStatus,canReviewMember,canArchiveMember,canRestoreMember} from '../lib/memberStatus';

const actions={
 restore:{title:'Восстановить участника?',label:'восстановить',rpc:'bookshelf_restore_member',description:'Вы уверены, что хотите восстановить участника? Его книги останутся снятыми с полки.',success:'Участник восстановлен',error:'Не удалось восстановить участника. Попробуйте ещё раз.'},
 archive:{title:'Архивировать участника?',label:'архивировать',rpc:'bookshelf_archive_member',description:'Вы уверены, что хотите архивировать участника? Все его книги будут сняты с полки. При восстановлении участника они останутся снятыми.',success:'Участник архивирован',error:'Не удалось архивировать участника. Попробуйте ещё раз.'},
 approve:{title:'Подтвердить участника?',label:'подтвердить',rpc:'bookshelf_approve_member',description:'Вы уверены, что хотите подтвердить участника? Все его книги, ожидающие публикации, появятся на общей полке.',success:'Участник подтверждён. Книги опубликованы',error:'Не удалось подтвердить участника. Попробуйте ещё раз.'},
};
export default function MemberStatusDialog({member,onClose,onStatusChange,initialAction}){
 const [stage,setStage]=useState(initialAction||'choose'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 const eligible=initialAction==='archive'?canArchiveMember(member):initialAction==='restore'?canRestoreMember(member):canReviewMember(member);
 const action=actions[stage];
 function choose(next){setError('');setStage(next);}
 async function submit(){
  if(lock.current||!eligible||!action)return;
  lock.current=true;setBusy(true);setError('');
  try{
   const response=await supabase.rpc(action.rpc,{p_user_id:member.user_id});
   const data=response.data;
   if(response.error||!data?.status||(stage==='approve'&&data.status!=='active')||(stage==='archive'&&data.status!=='archived')||(stage==='restore'&&['blocked','archived','deleted'].includes(data.status)))throw new Error();
   const updated={...member,...data};
   if(stage==='restore'){
    // The legacy restore RPC calls every completed profile registered, even before admin approval.
    updated.status=updated.approved_at?'active':updated.registration_completed_at?'telegram_verified':updated.verified_at?'telegram_confirmed':'visitor';
    updated.blocked_at=null;updated.archived_at=null;
   }
   updated.status=normalizeMemberStatus(updated);
   onStatusChange(updated,{text:action.success,error:stage==='archive'});onClose();
  }catch{setError(action.error);}
  finally{lock.current=false;setBusy(false);}
 }
 if(!eligible)return null;
 return <><ConfirmationDialog titleId="member-status-title" title={action?.title||'Статус участника'} onClose={onClose} busy={busy}
  className="member-status-dialog standard-padding" onConfirm={action?submit:()=>choose('approve')}
  confirmLabel={action?.label||'подтвердить'} destructive={stage==='archive'&&!initialAction}
  secondaryAction={!action?{label:'архивировать',destructive:true,onClick:()=>choose('archive')}:null}>
  <p>{action?.description||'Подтвердите участника или переместите его в архив.'}</p>
  <p className="confirmation-book-title">{member.display_name||'—'}</p>
  {error&&<p role="alert" className="form-error">{error}</p>}
 </ConfirmationDialog><LoginLoader active={busy} label="Обновляем статус…"/></>;
}
