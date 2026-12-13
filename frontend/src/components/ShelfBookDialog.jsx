import {useRef,useState} from 'react';
import Dialog from './Dialog';
export default function ShelfBookDialog({book,onSave,onClose}){
 const returning=book.available===false;
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 async function confirm(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await onSave(book,returning);onClose();}
  catch{setError('Не удалось изменить состояние книги. Попробуйте ещё раз.');}
  finally{lock.current=false;setBusy(false);}
 }
 return <Dialog confirmation titleId="shelf-title" title={returning?'Вы хотите вернуть книгу на полку?':'Вы хотите убрать книгу с полки?'} onClose={onClose} busy={busy} className="delete-book-dialog">
  <p className="confirmation-book-title">{book.title}</p>
  {error&&<p className="form-error" role="alert">{error}</p>}
  <div className="dialog-actions"><button className="secondary" disabled={busy} onClick={onClose}>закрыть</button><button disabled={busy} onClick={confirm}>{busy?'сохраняем…':returning?'вернуть':'убрать'}</button></div>
 </Dialog>;
}
