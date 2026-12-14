import {supabase} from '../lib/supabase';
import {resetEventDistricts} from '../api/books';
import {unwrap} from './result';
export async function resetPickupDistricts(){const data=unwrap(await resetEventDistricts(supabase));if(!Number.isSafeInteger(data?.updated)||data.updated<0)throw new Error('Invalid district result');return data;}
