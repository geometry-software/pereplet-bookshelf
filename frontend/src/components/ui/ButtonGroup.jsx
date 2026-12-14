import {useId} from 'react';
import {NavLink} from 'react-router-dom';
import Icon from './Icons';
export default function ButtonGroup({label,items,value,onChange,className='',showLabels=false,variant='group',id}){
 const generated=useId(),prefix=id||generated,tabs=variant==='tabs',radio=variant==='radio';
 function keyboard(event){
  if((!tabs&&!radio)||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const enabled=items.filter(item=>!item.disabled);if(!enabled.length)return;
  const current=Math.max(0,enabled.findIndex(item=>item.id===value));
  const index=event.key==='Home'?0:event.key==='End'?enabled.length-1:(current+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)+enabled.length)%enabled.length;
  event.preventDefault();onChange?.(enabled[index].id);document.getElementById(`${prefix}-${enabled[index].id}-tab`)?.focus();
 }
 return <div className={`button-group${showLabels?' has-labels':''} ${className}`.trim()} role={tabs?'tablist':radio?'radiogroup':'group'} aria-label={label} onKeyDown={keyboard}><div className="button-group-inner">{items.map(item=>{
  const content=<>{item.icon&&!item.iconAfter&&<Icon name={item.icon}/>}<span className={showLabels&&!item.hideLabel?'button-group-label':'sr-only'}>{item.displayLabel??item.label}</span>{item.icon&&item.iconAfter&&<Icon name={item.icon}/>}</>;
  const shared={title:item.label,'aria-label':item.label};
  return item.to!==undefined?<NavLink key={item.id} {...shared} to={item.to} end={item.end??true} className={({isActive})=>`button-group-button${isActive?' is-active':''}`}>{content}</NavLink>:<button key={item.id} {...shared} id={tabs||radio?`${prefix}-${item.id}-tab`:undefined} type="button" role={tabs?'tab':radio?'radio':undefined} aria-checked={radio?value===item.id:undefined} aria-controls={tabs?`${prefix}-${item.id}-panel`:undefined} className={`button-group-button${item.hideLabel?' icon-only':''}${value===item.id?' is-active':''}`} aria-selected={tabs?value===item.id:undefined} aria-pressed={tabs||radio?undefined:value===item.id} tabIndex={tabs||radio?(value===item.id||(!value&&items[0].id===item.id)?0:-1):undefined} disabled={item.disabled} onClick={()=>onChange?.(item.id)}>{content}</button>;
 })}</div></div>;
}
