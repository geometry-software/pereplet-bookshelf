import {useRef,useState} from 'react';
import ConfirmationDialog from '../../../components/ui/ConfirmationDialog';
import LoginLoader from '../../../components/shared/LoginLoader';
import Snackbar from '../../../components/ui/Snackbar';
import {resetPickupDistricts} from '../../../data/maintenance';
export default function BulkActions({onBooksChange}){
 const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const lock=useRef(false);
 async function resetDistricts(){
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  let result;
  try{
   const data=await resetPickupDistricts();
   result=data;setConfirm(false);
  }catch{setError('Не удалось изменить районы. Попробуйте ещё раз.');}
  if(result){
   try{await onBooksChange?.();setNotice(`Районы обновлены: ${result.updated}${result.skipped?`. Без района владельца: ${result.skipped}`:''}`);}
   catch{setNotice(`Районы обновлены: ${result.updated}. Обновите список книг`);}
  }
  lock.current=false;setBusy(false);
 }
 return <><div className="bulk-action-group"><div className="field-label">Районы передачи книг</div><div className="bulk-action-field"><p>Заменить «Принесу на НГ» на район владельца. Все книги сохранятся, остальные районы останутся прежними.</p><button className="bulk-action-button" type="button" disabled={busy} onClick={()=>{setError('');setConfirm(true);}}>изменить</button></div></div>
 {confirm&&<ConfirmationDialog className="standard-padding" titleId="bulk-district-title" title="Изменить районы передачи?" onClose={()=>setConfirm(false)} busy={busy} onConfirm={resetDistricts} confirmLabel="изменить"><p>У всех книг с районом «Принесу на НГ» будет установлен район из профиля владельца. Если выбран «Другой район», подставится личное название района. Книги не будут удалены.</p>{error&&<p role="alert" className="form-error">{error}</p>}</ConfirmationDialog>}
 <LoginLoader active={busy} label="Обновляем районы…"/>{notice&&<Snackbar key={notice} onClose={()=>setNotice('')}>{notice}</Snackbar>}</>;
}
