import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {act,cleanup,renderHook,waitFor} from '@testing-library/react';
import useAccount from './useAccount';
vi.mock('../lib/supabase',()=>({loginRequest:vi.fn().mockResolvedValue({ok:true}),supabase:{auth:{onAuthStateChange:vi.fn(),getSession:vi.fn(),signInAnonymously:vi.fn()},from:vi.fn(),rpc:vi.fn()}}));
import {supabase} from '../lib/supabase';
const session={user:{id:'reader'},access_token:'first'};
const profile={user_id:'reader',username:'reader',display_name:'Анна',verified_at:'2026-12-10T00:00:00Z',district_id:'centro',registration_completed_at:'2026-12-10T01:00:00Z'};
let authEvent,resolveProfile;
beforeEach(()=>{
 vi.clearAllMocks();localStorage.clear();resolveProfile=undefined;
 supabase.auth.onAuthStateChange.mockImplementation(callback=>{authEvent=callback;return {data:{subscription:{unsubscribe:vi.fn()}}};});
 supabase.auth.getSession.mockResolvedValue({data:{session}});
 supabase.auth.signInAnonymously.mockResolvedValue({data:{session:{user:{id:'guest',is_anonymous:true},access_token:'guest-token'}}});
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
 supabase.auth.getSession.mockResolvedValue({data:{session:null}});
 act(()=>authEvent('SIGNED_OUT',null));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.ready).toBe(false);expect(result.current.user.id).toBe('guest');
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

it('creates one anonymous session and records the first visit without requesting a Telegram profile',async()=>{
 supabase.auth.getSession.mockResolvedValue({data:{session:null}});
 const guest={user:{id:'guest',is_anonymous:true},access_token:'guest-token'};
 supabase.auth.signInAnonymously.mockResolvedValue({data:{session:guest}});
 supabase.rpc.mockResolvedValue({data:{auth_user_id:'guest',first_visit:'2026-12-13T00:00:00Z',timestamp:'[{"status":"first_visit","date":"2026-12-13T00:00:00Z"}]'}});
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(result.current.loading).toBe(false));
 expect(supabase.auth.signInAnonymously).toHaveBeenCalledOnce();
 expect(supabase.from).not.toHaveBeenCalled();
 expect(result.current.authenticated).toBe(false);
 expect(result.current.visitor.auth_user_id).toBe('guest');
});
it('loads the profile when the same anonymous user ID is verified',async()=>{
 const guest={user:{id:'reader',is_anonymous:true},access_token:'guest-token'};
 supabase.auth.getSession.mockResolvedValue({data:{session:guest}});
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(result.current.loading).toBe(false));
 expect(result.current.authenticated).toBe(false);
 act(()=>authEvent('SIGNED_IN',{...session,user:{id:'reader',is_anonymous:false}}));
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 await act(async()=>resolveProfile({data:{...profile,registration_completed_at:null,district_id:null}}));
 expect(result.current.authenticated).toBe(true);
 expect(result.current.ready).toBe(false);
});

it('stops a blocked account before requesting profile or catalog data',async()=>{
 supabase.rpc.mockImplementation(name=>Promise.resolve({data:name==='bookshelf_is_blocked'}));
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(result.current.blocked).toBe(true));
 expect(result.current.ready).toBe(false);expect(result.current.authenticated).toBe(false);
 expect(supabase.from).not.toHaveBeenCalled();
});
it('checks access on return and never restores a pending profile over a block',async()=>{
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 supabase.rpc.mockImplementation(name=>Promise.resolve({data:name==='bookshelf_is_blocked'}));
 act(()=>window.dispatchEvent(new Event('focus')));
 await waitFor(()=>expect(result.current.blocked).toBe(true));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.blocked).toBe(true);expect(result.current.ready).toBe(false);
});

it('restores the profile when a previously blocked account returns after unblocking',async()=>{
 let blocked=true;
 supabase.rpc.mockImplementation(name=>Promise.resolve({data:name==='bookshelf_is_blocked'?blocked:false}));
 const {result}=renderHook(()=>useAccount());
 await waitFor(()=>expect(result.current.blocked).toBe(true));
 blocked=false;act(()=>window.dispatchEvent(new Event('focus')));
 await waitFor(()=>expect(resolveProfile).toBeTypeOf('function'));
 await act(async()=>resolveProfile({data:profile}));
 expect(result.current.ready).toBe(true);expect(result.current.blocked).not.toBe(true);
});
