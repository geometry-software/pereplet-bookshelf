import {DISTRICTS} from '../lib/districts';
const state={items:DISTRICTS,loading:false,error:'',refresh:async()=>{}};
export default function useDistricts(){return state;}
