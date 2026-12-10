import {supabase} from './supabase';
export async function resolveDistrict(id, title) {
  if (id !== '__other') return id;
  const {data,error} = await supabase.rpc('bookshelf_resolve_district', {p_title:title.trim()});
  if (error || !data) throw new Error('Не удалось сохранить район. Попробуйте ещё раз.');
  return data;
}
