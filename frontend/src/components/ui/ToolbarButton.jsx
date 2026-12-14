import {Link} from 'react-router-dom';
import Icon from './Icons';
export default function ToolbarButton({label,icon,to,primary=false,...props}){
 const shared={...props,className:`toolbar-button${primary?'':' secondary'}`,title:label,'aria-label':label};
 return to?<Link {...shared} to={to}><Icon name={icon}/></Link>:<button {...shared} type="button"><Icon name={icon}/></button>;
}
