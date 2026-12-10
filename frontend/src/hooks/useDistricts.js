import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '../lib/supabase';
export default function useDistricts(userId) {
 const [state,setState]=useState({items:[],loading:true,error:''});
 const version=useRef(0);
 const refresh=useCallback(async()=>{
  if(!userId)return;
  const request=++version.current;
  setState(s=>({...s,loading:true,error:''}));
  try {
   const {data,error}=await supabase.from('bookshelf_districts').select('id,title,legacy_name,kind').order('title');
   if(error)throw error;
   if(request===version.current)setState({items:data||[],loading:false,error:''});
  } catch {if(request===version.current)setState(s=>({...s,loading:false,error:'Не удалось загрузить районы. Попробуйте ещё раз.'}));}
 },[userId]);
 useEffect(()=>{if(userId)refresh();else setState({items:[],loading:false,error:''});return()=>{version.current++;};},[userId,refresh]);
 return {...state,refresh};
}
