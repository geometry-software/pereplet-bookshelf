import Icon from './Icons';
export default function FormHint({children}){
 return <div className="form-hint"><Icon name="info"/><div>{children}</div></div>;
}
