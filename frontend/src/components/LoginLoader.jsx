import {useEffect, useId, useRef} from 'react';

export default function LoginLoader({active, verifying}) {
  const dialog = useRef(null), titleId = useId();
  useEffect(() => {
    if (!active) return;
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    return () => {element.close(); document.body.style.overflow = previousOverflow;};
  }, [active]);
  if (!active) return null;
  return <dialog ref={dialog} className="login-loader" aria-modal="true" aria-labelledby={titleId} onCancel={event => event.preventDefault()} tabIndex={-1}>
    <div role="status" aria-live="polite">
      <span className="login-spinner" aria-hidden="true"/>
      <p id={titleId} className="sr-only">{verifying ? 'Проверяем код…' : 'Открываем книги…'}</p>
    </div>
  </dialog>;
}
