import {useEffect,useMemo,useRef,useSyncExternalStore} from 'react';
import {supabase} from '../lib/supabase';
import {createBookStore} from '../lib/bookStore';
import {createBookLikesStore} from '../lib/bookLikesStore';
export default function useBookCatalog(userId,isAdmin,session,approved){
 const store=useMemo(()=>createBookStore(supabase,userId,isAdmin,'catalog'),[userId,isAdmin]);
 const {books:catalog,pending,loading,error}=useSyncExternalStore(store.subscribe,store.getSnapshot);
 const likesStore=useMemo(()=>createBookLikesStore(supabase,userId),[userId]);
 const token=useRef(session.access_token);token.current=session.access_token;
 useEffect(()=>store.start(token.current),[store]);
 useEffect(()=>approved?likesStore.start():undefined,[likesStore,approved]);
 return {store,catalog,pending,loading,error,likesStore};
}
