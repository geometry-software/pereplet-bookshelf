import {useId,useRef,useState} from 'react';
import Icon from '../../../components/ui/Icons';
import AnchoredPopover from '../../../components/ui/AnchoredPopover';
export default function BookActions({book,busy,onShelf,onEdit,onDelete}){
 const [open,setOpen]=useState(false),anchor=useRef(null),id=useId();
 const items=[...(book.publication_status!=='published'?[]:[{icon:book.available===false?'shelfReturn':'shelfRemove',label:book.available===false?'Вернуть на полку':'Убрать с полки',action:onShelf}]),{icon:'edit',label:'Редактировать книгу',action:onEdit},{icon:'trash',label:'Удалить книгу',action:onDelete}];
 return <><button ref={anchor} type="button" className={`card-icon-button book-settings${open?' is-active':''}`} disabled={busy} title="Действия с книгой" aria-label={`Действия с книгой «${book.title}»`} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)} onKeyDown={event=>{if(event.key==='ArrowDown'){event.preventDefault();setOpen(true);}}}><Icon name="settings"/></button>
 {open&&<AnchoredPopover anchorRef={anchor} id={id} role="menu" title="Действия" className="book-actions-popover" onClose={()=>setOpen(false)}>{items.map(item=><button key={item.icon} type="button" role="menuitem" disabled={busy} onClick={()=>{setOpen(false);anchor.current?.focus({preventScroll:true});item.action?.(book);}}><Icon name={item.icon}/><span>{item.label}</span></button>)}</AnchoredPopover>}</>;
}
