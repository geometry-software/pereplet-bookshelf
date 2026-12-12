export default function InputField({id,label,className='',error='',invalid=false,action=null,...props}) {
 const message=String(error||(typeof invalid==='string'?invalid:invalid?'заполните поле':'')).toLowerCase();
 const describedBy=[props['aria-describedby'],`${id}-error`].filter(Boolean).join(' ');
 const input=<input {...props} id={id} className={`input-field ${className}`.trim()} aria-invalid={Boolean(invalid||error)} aria-describedby={describedBy}/>;
 return <div className="input-field-group">{label&&<label className="field-label" htmlFor={id}>{label}</label>}{action?<div className="input-field-row">{input}{action}</div>:input}<div id={`${id}-error`} className="field-error" aria-live="polite" role={message?'alert':undefined}>{message}</div></div>;
}
