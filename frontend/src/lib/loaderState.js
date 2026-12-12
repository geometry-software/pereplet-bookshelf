const active=new Set(),listeners=new Set();
let snapshot={blocking:false,revision:0};
export const loaderState={
 subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 getSnapshot:()=>snapshot,
 set(token,blocking){
  if(blocking)active.add(token);else active.delete(token);
  const next=active.size>0;if(next===snapshot.blocking)return;
  snapshot={blocking:next,revision:snapshot.revision+1};listeners.forEach(listener=>listener());
 },
};
