import {useState, useRef} from 'react';
import Dialog from './Dialog';
export default function DeleteBookDialog({book, onDelete, onClose}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  async function confirm() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {await onDelete(book); onClose();}
    catch {setError('Не удалось удалить книгу. Попробуйте ещё раз.');}
    finally {lock.current = false; setBusy(false);}
  }
  return <Dialog confirmation titleId="delete-title" title="Удалить книгу с полки?" onClose={onClose} busy={busy} className="delete-book-dialog">
    <p id="delete-book-title" className="confirmation-book-title">{book.title}</p>
    <p id="delete-message" className="error" role="status">{error}</p>
    <div className="dialog-actions"><button className="secondary" disabled={busy} onClick={onClose}>закрыть</button><button className="profile-logout" disabled={busy} onClick={confirm}>{busy ? 'удаляем…' : 'удалить'}</button></div>
  </Dialog>;
}
