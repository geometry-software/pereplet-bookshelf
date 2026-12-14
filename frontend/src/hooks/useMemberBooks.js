import {useEffect,useState} from 'react';
import {loadMemberBooks} from '../data/members';
export default function useMemberBooks(userId,approvedAt){
 const [state,setState]=useState({books:[],loading:true,error:''});
 useEffect(()=>{
  let alive=true;
  loadMemberBooks(userId).then(books=>{if(alive)setState({books,loading:false,error:''});})
   .catch(()=>{if(alive)setState({books:[],loading:false,error:'Не удалось загрузить книги участника.'});});
  return()=>{alive=false;};
 },[userId,approvedAt]);
 return [state,setState];
}
