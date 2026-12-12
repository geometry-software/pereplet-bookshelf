import ButtonGroup from './ButtonGroup';
export default function OptionField({label,name,options,value,onChange,disabled=false,vertical=false,invalid=false,error=''}){
 const message=String(error||(invalid?'выберите один из вариантов':'')).toLowerCase();
 return <fieldset className={`option-field${vertical?' vertical':''}`} disabled={disabled} aria-invalid={Boolean(invalid||error)}><legend className="field-label">{label}</legend>
  <ButtonGroup id={name} label={label} variant="radio" showLabels value={value} onChange={onChange} items={options.map(option=>({id:option.id,label:option.title??option.label,disabled}))}/>
  <div className="field-error" role={message?'alert':undefined} aria-live="polite">{message}</div>
 </fieldset>;
}
