import {useId} from 'react';
import AnimatedDetails from './AnimatedDetails';
import Icon from './Icons';
export default function DisclosureField({label,children,className='',wrapperClassName='',defaultOpen=false,open,onOpenChange}){
 const id=useId();
 return <div className={`disclosure-field ${wrapperClassName}`.trim()} role="group" aria-labelledby={id}><div id={id} className="field-label">{label}</div><AnimatedDetails className={`member-tracker ${className}`.trim()} defaultOpen={defaultOpen} open={open} onOpenChange={onOpenChange} summary={open=><><span className={open?'sr-only':'disclosure-toggle-text'}>{open?'Свернуть':'раскрыть'}</span><Icon name="chevronDown"/></>}>{children}</AnimatedDetails></div>;
}
