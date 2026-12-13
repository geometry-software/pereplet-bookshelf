import {useEffect, useId, useRef, useState} from 'react';
import NoticePanel from './NoticePanel';
import DialogHeader from './DialogHeader';
import {loaderState} from '../lib/loaderState';

export default function LoginLoader({active, verifying, label, onReload=()=>window.location.reload()}) {
  const dialog = useRef(null), titleId = useId();
  const [slow,setSlow]=useState(false),[dismissed,setDismissed]=useState(false);
  useEffect(()=>{
    setSlow(false);setDismissed(false);
    if(!active)return;
    const timer=setTimeout(()=>setSlow(true),10000);
    return()=>clearTimeout(timer);
  },[active]);
  useEffect(() => {
    if (!active||dismissed) return;
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();loaderState.set(element,true);
    return () => {element.close();loaderState.set(element,false); document.body.style.overflow = previousOverflow;};
  }, [active,dismissed]);
  if (!active||dismissed) return null;
  return <dialog ref={dialog} className="login-loader" aria-modal="true" aria-labelledby={slow?titleId+'-network':titleId} onCancel={event => event.preventDefault()} tabIndex={-1}>
    <div className="loader-content"><div role="status" aria-live="polite">
      <span className="loader-book" aria-hidden="true"><span className="loader-book-left"/><span className="loader-book-right"/>{[0,1,2].map(page=><span key={page} className="loader-book-page" style={{'--page':page}}><span className="loader-book-leaf"><span className="loader-book-face is-front"/><span className="loader-book-face is-back"/></span></span>)}</span>
      <p id={titleId} className="sr-only">{label || (verifying ? 'Проверяем код…' : 'Открываем книги…')}</p>
    </div>{slow&&<NoticePanel className="loader-timeout" role="alert" actionsClassName="loader-timeout-actions" actions={<button type="button" onClick={onReload}>обновить</button>}><DialogHeader titleId={titleId+'-network'} title="Проблема с сетью" onClose={()=>setDismissed(true)}/><p>Попробуйте обновить страницу.</p></NoticePanel>}</div>
  </dialog>;
}
