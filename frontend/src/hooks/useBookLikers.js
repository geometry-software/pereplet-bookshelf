import {useEffect,useRef,useState} from 'react';
import {loadBookLikers} from '../data/bookLikers';
export default function useBookLikers(bookId){
 const [people,setPeople]=useState(null),[loading,setLoading]=useState(false),[listError,setListError]=useState('');
 const request=useRef(null),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current?.abort();};},[]);
 async function showPeople(){
  if(people!==null){setPeople(null);return;}if(request.current)return;
  const controller=new AbortController();request.current=controller;setLoading(true);setListError('');
  try{const rows=await loadBookLikers(bookId,controller.signal);if(alive.current&&!controller.signal.aborted)setPeople(rows);}
  catch{if(alive.current)setListError('Не удалось загрузить список. Попробуйте ещё раз.');}
  finally{request.current=null;if(alive.current)setLoading(false);}
 }
 return {people,loading,listError,showPeople,close:()=>setPeople(null),clearError:()=>setListError('')};
}
