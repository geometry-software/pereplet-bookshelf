import FieldError from './FieldError';
export default function InputField({id,label,className='',error='',invalid=false,action=null,...props}) {
 const message=String(error||(typeof invalid==='string'?invalid:invalid?'заполните поле':'')).toLowerCase();
 const describedBy=[props['aria-describedby'],`${id}-error`].filter(Boolean).join(' ');
 const input=<input {...props} id={id} className={`input-field ${className}`.trim()} aria-invalid={Boolean(invalid||error)} aria-describedby={describedBy}/>;
 const field=<div className="input-field-shell">{input}</div>;
 return <div className="input-field-group">{label&&<label className="field-label" htmlFor={id}>{label}</label>}{action?<div className="input-field-row">{field}{action}</div>:field}<FieldError id={`${id}-error`} message={message}/></div>;
}
