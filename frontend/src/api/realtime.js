export const stopRealtime=(client,channel)=>client.removeChannel(channel);
export function watchBooks(client,userId,scope,{onBook,onRevision,onStatus}){
 return client.channel('bookshelf-books-'+userId+'-'+scope)
  .on('postgres_changes',{event:'*',schema:'public',table:'книги'},onBook)
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'bookshelf_catalog_revision'},onRevision).subscribe(onStatus);
}
export function watchLikes(client,userId,receive){return client.channel('bookshelf-likes-'+userId).on('postgres_changes',{event:'*',schema:'public',table:'bookshelf_book_like_counts'},receive).subscribe();}
export function watchAccount(client,userId,{onSignal,onArchived,onProfile,onStatus}){
 return client.channel?.('bookshelf-access-'+userId)
  .on('postgres_changes',{event:'*',schema:'public',table:'bookshelf_access_signals',filter:'user_id=eq.'+userId},onSignal)
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'bookshelf_blocks',filter:'user_id=eq.'+userId},onArchived)
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'bookshelf_profiles',filter:'user_id=eq.'+userId},onProfile).subscribe(onStatus);
}
