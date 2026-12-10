import {useEffect,useRef,useState} from 'react';
import Dialog from './Dialog';
import DistrictSelect from './DistrictSelect';
import {languages,normalizeTelegram} from '../lib/books';
import {resolveDistrict} from '../lib/districts';
const steps=['Книга','Условия','Район'];
export default function BookForm({book,user,profile,districts={items:[],loading:false,error:''},onSave,onClose}) {
 const editing=Boolean(book);
 const [values,setValues]=useState(()=>book?{...book,loan_term:(book.loan_term||'').replace(/^на\s+/i,'')}:{id:crypto.randomUUID(),title:'',language:'',owner_name:profile?.display_name||'',telegram_url:profile?.username?'https://t.me/'+profile.username:'',offer_type:'',price:'',loan_term:'',district_id:'new-year-event'});
 const [step,setStep]=useState(0),[custom,setCustom]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const form=useRef(null),saving=useRef(false);
 useEffect(()=>{form.current?.querySelector('input:not([type=radio]), select, input[type=radio]')?.focus({preventScroll:true});},[step]);
 const change=(key,value)=>{setValues(current=>({...current,[key]:value}));setError('');};
 const validate=stage=>{
  if(stage===0){if(!values.title.trim())return 'Введите название книги.';if(!values.language)return 'Выберите язык книги.';}
  if(stage===1){if(!normalizeTelegram(values.telegram_url))return 'Укажите ссылку https://t.me/username или @username.';if(!values.offer_type)return 'Выберите условия.';if(values.offer_type==='продам'&&!values.price?.trim())return 'Укажите стоимость.';}
  if(stage===2&&(!values.district_id||(values.district_id==='__other'&&!custom.trim())))return 'Выберите район.';
  return '';
 };
 async function submit(event){
  event.preventDefault();if(saving.current)return;
  const invalid=editing?[0,1,2].map(validate).find(Boolean):validate(step);
  if(invalid){setError(invalid);return;}
  if(!editing&&step<2){setStep(step+1);setError('');return;}
  saving.current=true;setBusy(true);setError('');
  try {
   const districtId=await resolveDistrict(values.district_id,custom);
   await onSave({...values,title:values.title.trim(),owner_name:editing?book.owner_name:profile.display_name,telegram_url:normalizeTelegram(values.telegram_url),district_id:districtId,price:values.offer_type==='продам'?values.price.trim():null,loan_term:values.offer_type==='одолжу'?(values.loan_term?.trim()||null):null});
   onClose();
  } catch {setError('Не удалось сохранить книгу. Проверьте подключение и попробуйте ещё раз.');}
  finally{saving.current=false;setBusy(false);}
 }
 return <Dialog titleId="dialog-title" onClose={onClose} busy={busy} className={editing?'book-form-dialog editing':'book-form-dialog'}>
  <h2 id="dialog-title">{editing?'Редактировать книгу':'Добавить книгу на полку'}</h2>
  {!editing&&<ol className="book-stepper" aria-label="Шаги добавления книги">{steps.map((title,index)=><li key={title} className={index<step?'completed':index===step?'current':''} aria-current={index===step?'step':undefined}><span className="step-number" aria-hidden="true">{index<step?'✓':index+1}</span><span>{title}</span>{index<step&&<span className="sr-only"> — завершён</span>}</li>)}</ol>}
  <form ref={form} onSubmit={submit} noValidate>
   {(editing||step===0)&&<section className="book-form-section" aria-label="Книга">
    <label htmlFor="title">Название книги</label><input id="title" value={values.title} onChange={event=>change('title',event.target.value)} maxLength={300} required disabled={busy}/>
    <fieldset className="offer-options language-options field" disabled={busy}><legend>Язык книги</legend>{Object.entries(languages).map(([id,title])=><label className="offer-option" key={id}><input type="radio" name="language" checked={values.language===id} onChange={()=>change('language',id)}/><span>{title}</span></label>)}</fieldset>
   </section>}
   {(editing||step===1)&&<section className="book-form-section" aria-label="Условия">
    <label htmlFor="telegram_url">Ссылка на мой Telegram</label><input id="telegram_url" value={values.telegram_url} onChange={event=>change('telegram_url',event.target.value)} maxLength={300} placeholder="https://t.me/username или @username" autoCapitalize="none" disabled={busy} required/>
    <fieldset className="offer-options field" disabled={busy}><legend>Условия</legend>{['отдам','продам','одолжу'].map(value=><label className="offer-option" key={value}><input type="radio" name="offer_type" checked={values.offer_type===value} onChange={()=>change('offer_type',value)}/><span>{value}</span></label>)}</fieldset>
    {values.offer_type==='продам'&&<div className="field"><label htmlFor="price">Укажите стоимость в реалах</label><input id="price" value={values.price||''} onChange={event=>change('price',event.target.value)} maxLength={80} disabled={busy} required/></div>}
    {values.offer_type==='одолжу'&&<div className="field"><label htmlFor="loan_term">Укажите срок <span className="optional-field">(необязательно)</span></label><input id="loan_term" value={values.loan_term||''} onChange={event=>change('loan_term',event.target.value)} maxLength={120} disabled={busy}/></div>}
   </section>}
   {(editing||step===2)&&<section className="book-form-section" aria-label="Район передачи книги"><DistrictSelect includeEvents items={districts.items} value={values.district_id} onChange={value=>change('district_id',value)} customTitle={custom} onCustomChange={setCustom} disabled={busy||districts.loading}/><p className="registration-note">Можно передать книгу на Новом году или выбрать другой район.</p></section>}
   {districts.error&&<p className="form-error" role="alert">{districts.error} <button className="text-button" type="button" onClick={districts.refresh}>Повторить</button></p>}
   {error&&<p className="form-error" role="alert">{error}</p>}
   <div className="dialog-actions"><button className="secondary" type="button" disabled={busy} onClick={onClose}>отмена</button>{!editing&&step>0&&<button className="secondary" type="button" disabled={busy} onClick={()=>{setStep(step-1);setError('');}}>назад</button>}<button disabled={busy||districts.loading||Boolean(districts.error)}>{busy?'сохраняем…':editing||step===2?'сохранить':'далее'}</button></div>
  </form>
 </Dialog>;
}
