import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import useAccount from './useAccount';
vi.mock('../lib/supabase',()=>({supabase:{auth:{onAuthStateChange:vi.fn(),getSession:vi.fn()},from:vi.fn(),rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
const session={user:{id:'reader'},access_token:'first'};
const profile={user_id:'reader',username:'reader',display_name:'Анна',verified_at:'2026-12-10T00:00:00Z',district_id:'centro',registration_completed_at:'2026-12-10T01:00:00Z'};
let authEvent,resolveProfile;
beforeEach(()=>{
 vi.clearAllMocks();localStorage.clear();resolveProfile=undefined;
 supabase.auth.onAuthStateChange.mockImplementation(callback=>{authEvent=callback;return {data:{subscription:{unsubscribe:vi.fn()}}};});
 supabase.auth.getSession.mockResolvedValue({data:{session}});
 supabase.from.mockReturnValue({select:()=>({eq:()=>({single:()=>new Promise(r=>{resolveProfile=r;})})})});
 supabase.rpc.mockResolvedValue({data:false});
});
afterEach(cleanup);
it('refreshes a session without hiding the open catalog',async()=>{
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.ready).toBe(true);
 act(()=>authEvent('TOKEN_REFRESHED',{...session,access_token:'second'}));
 expect(result.current.ready).toBe(true);expect(result.current.session.access_token).toBe('second');
 expect(supabase.from).toHaveBeenCalledTimes(1);
});
it('never restores a stale profile after sign-out',async()=>{
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 act(()=>authEvent('SIGNED_OUT',null));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.ready).toBe(false);expect(result.current.user).toBeNull();
});
it('can retry profile loading after another sign-in with the same account',async()=>{
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 await act(async()=>resolveProfile({error:new Error()}));
 expect(result.current.ready).toBe(false);
 act(()=>authEvent('SIGNED_IN',session));
 await waitFor(()=>expect(supabase.from).toHaveBeenCalledTimes(2));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.ready).toBe(true);
});

it('keeps a verified session on registration until name and district are saved',async()=>{
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 await act(async()=>resolveProfile({data:{...profile,district_id:null,registration_completed_at:null}}));
 expect(result.current.authenticated).toBe(true);expect(result.current.ready).toBe(false);
 expect(result.current.user.id).toBe('reader');
 act(()=>result.current.updateProfile(profile));
 expect(result.current.ready).toBe(true);
});
