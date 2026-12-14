import {useLayoutEffect,useRef} from 'react';
import Dialog from '../../../components/ui/Dialog';
import Bookshelf from './Bookshelf';
export default function BookshelfDialog({books,onClose}){
 const stage=useRef(null),art=useRef(null);
 useLayoutEffect(()=>{
  const fit=()=>{
   const surface=stage.current,frame=art.current,svg=frame?.querySelector('svg');
   if(!surface||!svg)return;
   const [, ,width,height]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
   const room=surface.getBoundingClientRect();
   if(!width||!height||!room.width||!room.height)return;
   const scale=Math.min((room.width-16)/height,(room.height-16)/width);
   frame.style.width=`${width}px`;frame.style.height=`${height}px`;frame.style.setProperty('--viewer-scale',String(Math.max(.05,scale)));
  };
  fit();const observer=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;
  observer?.observe(stage.current);window.addEventListener('resize',fit);
  return()=>{observer?.disconnect();window.removeEventListener('resize',fit);};
 },[books]);
 return <Dialog titleId="shelf-viewer-title" title="Книжная полка" className="shelf-viewer-dialog" onClose={onClose}>
  <div className="shelf-viewer-stage" ref={stage}><div className="shelf-viewer-art" ref={art}><Bookshelf books={books}/></div></div>
 </Dialog>;
}
