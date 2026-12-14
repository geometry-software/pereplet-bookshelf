import Icon from './Icons';
export default function DialogHeader({titleId,title,onClose,busy=false}) {
 return <div className="dialog-header"><h2 id={titleId}>{title}</h2>{onClose&&<button type="button" className="dialog-close" aria-label="Закрыть окно" disabled={busy} onClick={onClose}><Icon name="close"/></button>}</div>;
}
