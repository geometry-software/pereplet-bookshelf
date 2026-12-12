// Likes have their own state: changing a heart never reloads the catalog or its loader.
export function createBookLikesStore(client,userId){
 const entries=new Map(),listeners=new Map();
 const initial=book=>({count:Number(book.likes_count)||0,liked:Boolean(book.liked_by_me),revision:Number(book.likes_revision)||0});
 const get=(id,book={})=>{
  if(!entries.has(id)){
   const state=initial(book);entries.set(id,{...state,ownerId:book.owner_user_id,comment:'',confirmedComment:'',desired:state.liked,running:false,error:'',queued:null,snapshot:{count:state.count,liked:state.liked,error:''}});
  }
  return entries.get(id);
 };
 const emit=id=>{
  const entry=get(id);entry.snapshot={count:Math.max(0,entry.count+Number(entry.desired)-Number(entry.liked)),liked:entry.desired,error:entry.error};
  listeners.get(id)?.forEach(listener=>listener());
 };
 const apply=(entry,update)=>{
  if(update.revision<entry.revision)return;
  entry.count=update.count;entry.revision=update.revision;
  if(typeof update.liked==='boolean')entry.liked=update.liked;
 };
 async function drain(id){
  const entry=get(id);if(entry.running)return;entry.running=true;
  try{
   while(entry.desired!==entry.liked||(entry.desired&&entry.comment!==entry.confirmedComment)){
    const wanted=entry.desired,comment=entry.comment,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try{
     const request=client.rpc('bookshelf_set_book_like',{p_book_id:id,p_liked:wanted,p_comment:wanted?(comment||null):null});
     const {data,error}=await (request.abortSignal?request.abortSignal(controller.signal):request);
     if(error||!data||typeof data.liked!=='boolean'||!Number.isFinite(Number(data.likes_count)))throw error||new Error('Like unavailable');
     apply(entry,{count:Number(data.likes_count),liked:data.liked,revision:Number(data.revision)||0});
     entry.confirmedComment=data.comment??(wanted?comment:'');
     if(entry.queued){apply(entry,entry.queued);entry.queued=null;}
    }finally{clearTimeout(timer);}
    emit(id);
   }
  }catch{
   if(entry.queued){apply(entry,entry.queued);entry.queued=null;}
   entry.desired=entry.liked;entry.error='Не удалось сохранить лайк. Попробуйте ещё раз.';
  }finally{entry.running=false;emit(id);}
 }
 const ingest=(id,update)=>{
  const entry=entries.get(id);if(!entry)return;
  if(entry.running){if(!entry.queued||update.revision>=entry.queued.revision)entry.queued=update;return;}
  apply(entry,update);entry.desired=entry.liked;emit(id);
 };
 return {
  userId,
  subscribe(id,listener){if(!listeners.has(id))listeners.set(id,new Set());listeners.get(id).add(listener);return()=>listeners.get(id)?.delete(listener);},
  getSnapshot(id,book){return get(id,book).snapshot;},
  seed(book){if(book.likes_count===undefined)return;ingest(book.id,initial(book));},
  setLiked(id,liked,comment=''){const entry=get(id);if(liked&&entry.ownerId===userId)return;entry.comment=liked?comment.trim():'';entry.desired=liked;entry.error='';emit(id);void drain(id);},
  toggle(id){const entry=get(id);if(entry.ownerId===userId)return;entry.desired=!entry.desired;entry.comment='';entry.error='';emit(id);void drain(id);},
  clearError(id){get(id).error='';emit(id);},
  start(){
   const channel=client.channel('bookshelf-likes-'+userId).on('postgres_changes',{event:'*',schema:'public',table:'bookshelf_book_like_counts'},({new:row})=>{
    if(!row?.book_id)return;
    const update={count:Number(row.likes_count)||0,revision:Number(row.revision)||0};
    if(row.last_actor===userId)update.liked=row.last_liked;
    ingest(row.book_id,update);
   }).subscribe();
   return()=>client.removeChannel(channel);
  },
 };
}
