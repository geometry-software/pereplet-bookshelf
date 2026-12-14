import {supabase} from '../lib/supabase';
export const signAvatar=path=>supabase.storage.from('bookshelf-avatars').createSignedUrl(path,3600);
export const signAvatars=paths=>supabase.storage.from('bookshelf-avatars').createSignedUrls(paths,3600);
