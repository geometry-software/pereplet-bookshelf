import {it,expect,vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import useDistricts from '../hooks/useDistricts';
import {DISTRICTS,districtTitle,resolveDistrict} from './districts';
vi.mock('./supabase',()=>({supabase:{rpc:vi.fn(),from:vi.fn()}}));
import {supabase} from './supabase';
it('uses a static catalog without loading or sharing personal names',async()=>{
 const {result}=renderHook(()=>useDistricts('reader'));expect(result.current.items).toBe(DISTRICTS);
 await result.current.refresh();expect(supabase.from).not.toHaveBeenCalled();expect(supabase.rpc).not.toHaveBeenCalled();
 expect(await resolveDistrict('99','Personal district')).toBe('99');
 expect(districtTitle('99','My home')).toBe('My home');expect(districtTitle('99','Another home')).toBe('Another home');
 expect(districtTitle('new-year-event')).toBe('Принесу на НГ');
});
