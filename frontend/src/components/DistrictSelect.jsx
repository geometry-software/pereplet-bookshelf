import InputField from './InputField';
import SelectField from './SelectField';
export default function DistrictSelect({items=[],value,onChange,customTitle='',onCustomChange,disabled=false,id='district',includeEvents=false,invalid=false,customInvalid=false,error='',customError=''}) {
 const events=includeEvents?items.filter(item=>item.id==='new-year-event'):[];
 const districts=items.filter(item=>item.id!=='new-year-event'&&item.id!=='99'&&!item.id.startsWith('custom-')).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR',{sensitivity:'base',numeric:true}));
 const options=[...events.map(event=>({...event,kind:'event',label:'✦ Принесу на НГ'})),...districts.map(district=>({...district,label:district.title})),{id:'99',label:'Другой район',kind:'other'}];
 return <><SelectField {...{id,value,onChange,disabled,options,invalid}} error={error||(invalid?'выберите район':'')} label="Район" placeholder="Выберите район"/>{value==='99'&&<div className="field"><InputField label="Название района" invalid={customInvalid} error={customError||(customInvalid?'введите название района':'')} id={id+'-custom'} value={customTitle} onChange={event=>onCustomChange(event.target.value)} maxLength={120} disabled={disabled} required/></div>}</>;
}
