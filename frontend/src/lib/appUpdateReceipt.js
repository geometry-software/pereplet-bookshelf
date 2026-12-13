export const APP_UPDATE_RECEIPT='pereplet.app-update-receipt';
const validVersion=value=>typeof value==='string'&&/^\d+\.\d+\.\d+$/.test(value);
export function beginAppUpdate(fromVersion,expectedVersion=fromVersion){
 const attempt={schema:1,id:crypto.randomUUID(),status:'pending',fromVersion,expectedVersion,startedAt:new Date().toISOString()};
 try{localStorage.setItem(APP_UPDATE_RECEIPT,JSON.stringify(attempt));return attempt.id;}catch{return null;}
}
export function clearAppUpdateAttempt(id){
 if(!id)return;
 try{const value=JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT));if(value?.id===id&&value.status==='pending')localStorage.removeItem(APP_UPDATE_RECEIPT);}catch{}
}
export function consumeAppUpdateReceipt(currentVersion){
 try{
  const attempt=JSON.parse(localStorage.getItem(APP_UPDATE_RECEIPT));
  if(attempt?.schema!==1||attempt.status!=='pending'||!validVersion(attempt.fromVersion)||!validVersion(attempt.expectedVersion))return null;
  const report={...attempt,status:'reported',actualVersion:currentVersion,changed:attempt.fromVersion!==currentVersion,reportedAt:new Date().toISOString()};
  // Consume before showing: the next ordinary reload must not reopen the report.
  localStorage.setItem(APP_UPDATE_RECEIPT,JSON.stringify(report));return report;
 }catch{return null;}
}
