import InputField from '../ui/InputField';
import SelectField from '../ui/SelectField';
export default function DistrictSelect({items=[],value,onChange,customTitle='',onCustomChange,disabled=false,id='district',includeEvents=false,invalid=false,customInvalid=false,error='',customError='',label='Район',placeholder='Выберите район',otherLabel='Другой район',customLabel='Название района',customPlaceholder=''}) {
 const events=includeEvents?items.filter(item=>item.id==='new-year-event'):[];
 const districts=items.filter(item=>item.id!=='new-year-event'&&item.id!=='99'&&!item.id.startsWith('custom-')).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{sensitivity:'base',numeric:true}));
 const options=[...events.map(event=>({...event,kind:'event',label:'✦ Принесу на НГ'})),...districts.map(district=>({...district,label:district.title})),{id:'99',label:otherLabel,kind:'other'}];
 return <><SelectField {...{id,value,onChange,disabled,options,invalid}} error={error||(invalid?'выберите район':'')} label={label} placeholder={placeholder}/>{value==='99'&&<div className="field"><InputField label={customLabel} placeholder={customPlaceholder} invalid={customInvalid} error={customError||(customInvalid?'введите название района':'')} id={id+'-custom'} value={customTitle} onChange={event=>onCustomChange(event.target.value)} maxLength={120} disabled={disabled} required/></div>}</>;
}
