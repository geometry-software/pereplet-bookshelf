import {useId} from 'react';
import Dialog from './Dialog';
export default function ConfirmationDialog({title='Подтверждение',titleId,children,onConfirm,confirmLabel='подтвердить',confirmDisabled=false,destructive=false,secondaryAction=null,showConfirm=true,busy=false,onClose,...props}){
 const generated=useId();
 return <Dialog {...props} title={title||'Подтверждение'} titleId={titleId||`confirmation-${generated}`} confirmation busy={busy} onClose={onClose}>
  <div className="confirmation-content">{children}</div>
  {(secondaryAction||showConfirm)&&<div className="dialog-actions">
   {secondaryAction&&<button type="button" className={secondaryAction.destructive?'profile-logout':'secondary'} disabled={busy} onClick={secondaryAction.onClick}>{secondaryAction.label}</button>}
   {showConfirm&&<button type="button" className={`confirmation-submit${destructive?' profile-logout':''}`} disabled={busy||confirmDisabled} onClick={onConfirm}>{confirmLabel}</button>}
  </div>}
 </Dialog>;
}
