const key=userId=>'pereplet.approval-notice:'+userId;
export function hasSeenApproval(userId,approvedAt){
 try{return localStorage.getItem(key(userId))===approvedAt;}catch{return false;}
}
export function markApprovalSeen(userId,approvedAt){
 try{localStorage.setItem(key(userId),approvedAt);}catch{}
}
