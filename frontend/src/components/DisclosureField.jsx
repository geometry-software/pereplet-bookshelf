import {useId} from 'react';
import AnimatedDetails from './AnimatedDetails';
import Icon from './Icons';
export default function DisclosureField({label,children,className='',defaultOpen=false}){
 const id=useId();
 return <div className="disclosure-field" role="group" aria-labelledby={id}><div id={id} className="field-label">{label}</div><AnimatedDetails className={`member-tracker ${className}`.trim()} defaultOpen={defaultOpen} summary={open=><><span>{open?'скрыть':'посмотреть'}</span><Icon name="chevronDown"/></>}>{children}</AnimatedDetails></div>;
}
