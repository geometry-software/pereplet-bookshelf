import {useRef,useState} from 'react';
import ConfirmationDialog from '../../../components/ui/ConfirmationDialog';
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
 return <ConfirmationDialog titleId="shelf-title" title={returning?'Вернуть книгу на полку':'Убрать книгу с полки'} onClose={onClose} busy={busy} className="shelf-book-dialog standard-padding" onConfirm={confirm} confirmLabel={busy?'сохраняем…':returning?'вернуть':'убрать'}>
  <p className="confirmation-book-title">{book.title}</p>
  {error&&<p className="form-error" role="alert">{error}</p>}

 </ConfirmationDialog>;
}
