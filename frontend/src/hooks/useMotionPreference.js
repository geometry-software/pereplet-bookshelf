import {useSyncExternalStore} from 'react';
import {motionPreference} from '../lib/motionPreference';
export default function useMotionPreference(){return useSyncExternalStore(motionPreference.subscribe,motionPreference.getSnapshot);}
