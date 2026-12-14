import {recordActivity} from '../api/activities';
import {REGISTRATION_ACTIVITY_STATUSES} from '../models/registration';
export * from '../models/registration';
const trackedStatuses=new Set(REGISTRATION_ACTIVITY_STATUSES);
export async function recordRegistrationActivity(status){
 if(!trackedStatuses.has(status))return;
 const request=recordActivity(status);
 const {error}=await (request?.abortSignal?request.abortSignal(AbortSignal.timeout(4000)):request);
 if(error)throw error;
}
