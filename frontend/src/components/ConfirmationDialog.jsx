import Dialog from './Dialog';
export default function ConfirmationDialog({children,onConfirm,confirmLabel='подтвердить',destructive=false,showClose=true,showConfirm=true,busy=false,onClose,...props}){
 return <Dialog {...props} confirmation busy={busy} onClose={onClose}>
  {children}
  <div className="dialog-actions">
   {showClose&&<button type="button" className="secondary" disabled={busy} onClick={onClose}>закрыть</button>}
   {showConfirm&&<button type="button" className={`confirmation-submit${destructive?' profile-logout':''}`} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>}
  </div>
 </Dialog>;
}
