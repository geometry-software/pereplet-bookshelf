import InputField from './InputField';
import ValidationNotice from './ValidationNotice';
import OptionField from './OptionField';
import {useRef,useState} from 'react';
import Dialog from './Dialog';
import Icon from './Icons';
import DistrictSelect from './DistrictSelect';
import {languages,bookLanguages,bookConditions,normalizeTelegram} from '../lib/books';
import {resolveDistrict} from '../lib/districts';
const steps=['Книга','Условия','Район'];
export default function BookForm({book,user,profile,districts={items:[],loading:false,error:''},onSave,onClose,onOpenProfile}) {
 const editing=Boolean(book);
 const [values,setValues]=useState(()=>book?{...book,owner_name:book.owner_name||profile?.display_name||'',loan_term:(book.loan_term||'').replace(/^на\s+/i,'')}:{id:crypto.randomUUID(),title:'',author:'',language:'',owner_name:profile?.display_name||'',offer_type:'',price:'',loan_term:'',district_id:'new-year-event'});
 const profileTelegram=normalizeTelegram(profile?.telegram_url||(profile?.username?'https://t.me/'+profile.username:''));
 const telegram=editing?book.telegram_url:profileTelegram;
 const [step,setStep]=useState(0),[custom,setCustom]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const saving=useRef(false);
 const [invalidFields,setInvalidFields]=useState({}),[validationNotice,setValidationNotice]=useState(0);
 const conditionValue=bookConditions.find(item=>item.id===values.offer_type)?.value;
 const [priceError,setPriceError]=useState('');
 const updatePrice=raw=>{change('price',raw.replace(/\D/g,'').slice(0,3));setPriceError(/\D/.test(raw)?'допустимы только цифры':raw.length>3?'не более 3 цифр':'');};
 const validate=(stages,draft=values,customTitle=custom)=>{
  const invalid={};
  if(stages.includes(0)){
   if(!draft.title?.trim())invalid.title='введите название книги';
   if(!Object.hasOwn(languages,draft.language||''))invalid.language='выберите язык книги';
  }
  if(stages.includes(1)){
   if(!bookConditions.some(item=>item.id===draft.offer_type))invalid.offer_type='выберите условия передачи';
   if(draft.offer_type==='продам'&&!/^[0-9]{1,3}$/.test(draft.price||''))invalid.price=draft.price?'допустимы только цифры':'укажите стоимость в реалах';
  }
  if(stages.includes(2)){
   if(!draft.district_id||(draft.district_id!=='__other'&&!districts.items.some(item=>item.id===draft.district_id)))invalid.district_id='выберите район';
   if(draft.district_id==='__other'&&!customTitle.trim())invalid.customDistrict='введите название района';
  }
  return invalid;
 };
 const change=(key,value)=>{
  const draft={...values,[key]:value};setValues(draft);setError('');
  setInvalidFields(current=>{
   const next=validate([0,1,2],draft);
   return Object.fromEntries(Object.keys(current).filter(field=>next[field]).map(field=>[field,next[field]]));
  });
 };
 const changeCustom=value=>{setCustom(value);if(value.trim())setInvalidFields(current=>{const next={...current};delete next.customDistrict;return next;});};
 async function submit(event){
  event.preventDefault();if(saving.current)return;
  const stages=editing?[0,1,2]:[step];
  const invalid=validate(stages);
  if(stages.includes(1)&&values.offer_type==='продам'&&priceError)invalid.price=priceError;
  setInvalidFields(invalid);setError('');
  if(Object.keys(invalid).length){setValidationNotice(current=>current+1);return;}
  setValidationNotice(0);
  if(stages.includes(1)&&!normalizeTelegram(telegram)){setError('Укажите Telegram в профиле перед добавлением книги.');return;}
  if(!editing&&step<2){setStep(step+1);return;}
  saving.current=true;setBusy(true);setError('');
  try {
   const districtId=await resolveDistrict(values.district_id,custom);
   await onSave({...values,title:values.title.trim(),author:values.author?.trim()||null,owner_name:editing?book.owner_name:profile?.display_name?.trim(),telegram_url:normalizeTelegram(telegram),district_id:districtId,price:values.offer_type==='продам'?values.price.trim():null,loan_term:values.offer_type==='одолжу'?(values.loan_term?.trim()||null):null});
   if(values.district_id==='__other')await districts.refresh?.();
   onClose();
  } catch {setError('Не удалось сохранить книгу. Проверьте подключение и попробуйте ещё раз.');}
  finally{saving.current=false;setBusy(false);}
 }
 return <Dialog titleId="dialog-title" title={editing?'Редактировать книгу':'Добавить книгу на полку'} onClose={onClose} busy={busy} className={editing?'book-form-dialog editing':'book-form-dialog'}>
  {!editing&&<ol className="book-stepper" aria-label="Шаги добавления книги">{steps.map((title,index)=><li key={title} className={index<step?'completed':index===step?'current':''} aria-current={index===step?'step':undefined}><span className="step-number" aria-hidden="true">{index<step?<Icon name="check"/>:index+1}</span><span>{title}</span>{index<step&&<span className="sr-only"> — завершён</span>}</li>)}</ol>}
  <form className="book-form-fields" onSubmit={submit} noValidate>
   {(editing||step===0)&&<section className="book-form-section" aria-label="Книга">
    <InputField label="Название книги" id="title" invalid={Boolean(invalidFields.title)} error={invalidFields.title||''} value={values.title} onChange={event=>change('title',event.target.value)} maxLength={300} required disabled={busy}/>
    <InputField id="author" label={<>Автор книги <span className="optional-field">(необязательно)</span></>} value={values.author||''} onChange={event=>change('author',event.target.value)} maxLength={160} disabled={busy}/>
    <OptionField label="Язык книги" invalid={Boolean(invalidFields.language)} error={invalidFields.language||''} name="language" options={bookLanguages} value={values.language} onChange={value=>change('language',value)} disabled={busy}/>
    {!editing&&<p className="registration-note step-description">Укажите название книги, при желании автора и язык книги.</p>}
   </section>}
   {(editing||step===1)&&<section className="book-form-section" aria-label="Условия">
    {!editing&&!profileTelegram&&<p className="registration-note">Добавьте Telegram в профиле. <button type="button" className="text-button" disabled={busy} onClick={onOpenProfile}>Открыть профиль</button></p>}
    <OptionField label="Условия" invalid={Boolean(invalidFields.offer_type)} error={invalidFields.offer_type||''} name="offer_type" options={bookConditions} value={values.offer_type} onChange={value=>change('offer_type',value)} disabled={busy}/>
    {conditionValue?.id==='price'&&<div className="field"><InputField label={conditionValue.title} id="price" invalid={Boolean(invalidFields.price)} value={values.price||''} onChange={event=>updatePrice(event.target.value)} onKeyDown={event=>{if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!/[0-9]/.test(event.key)){event.preventDefault();setPriceError('допустимы только цифры');}}} onPaste={event=>{event.preventDefault();const input=event.currentTarget,raw=event.clipboardData.getData('text');updatePrice((values.price||'').slice(0,input.selectionStart)+raw+(values.price||'').slice(input.selectionEnd));}} error={priceError||invalidFields.price||''} inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} disabled={busy} required/></div>}
    {conditionValue?.id==='loan_term'&&<div className="field"><InputField id="loan_term" label={<>{conditionValue.title} <span className="optional-field">(необязательно)</span></>} value={values.loan_term||''} onChange={event=>change('loan_term',event.target.value)} maxLength={120} disabled={busy}/></div>}
    {!editing&&<p className="registration-note step-description">Выберите условия передачи: отдать, продать или одолжить. Для продажи укажите стоимость, срок займа — по желанию.</p>}
   </section>}
   {(editing||step===2)&&<section className="book-form-section" aria-label="Район передачи книги"><DistrictSelect includeEvents invalid={Boolean(invalidFields.district_id)} customInvalid={Boolean(invalidFields.customDistrict)} error={invalidFields.district_id||''} customError={invalidFields.customDistrict||''} items={districts.items} value={values.district_id} onChange={value=>change('district_id',value)} customTitle={custom} onCustomChange={changeCustom} disabled={busy||districts.loading}/>{!editing&&<p className="registration-note step-description">Можно передать книгу на Новом году или выбрать другой район.</p>}</section>}
   {districts.error&&<p className="form-error" role="alert">{districts.error} <button className="text-button" type="button" onClick={districts.refresh}>Повторить</button></p>}
   {error&&<p className="form-error" role="alert">{error}</p>}
   <div className="dialog-actions book-form-actions"><button className="secondary" type="button" disabled={busy} onClick={onClose}>отмена</button><div className="book-form-primary-actions">{!editing&&step>0&&<button className="secondary" type="button" disabled={busy} onClick={()=>{setStep(step-1);setError('');}}>назад</button>}<button disabled={busy||districts.loading||Boolean(districts.error)}>{busy?'сохраняем…':editing||step===2?'сохранить':'далее'}</button></div></div>
  </form>
  {validationNotice>0&&<ValidationNotice key={validationNotice}/>}
 </Dialog>;
}
