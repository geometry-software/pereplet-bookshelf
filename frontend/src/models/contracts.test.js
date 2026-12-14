import {expect,it} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {BOOK_FIELDS,bookLanguages,bookConditions} from './book';
import {PROFILE_FIELDS} from './member';
const schema=readFileSync('supabase/migrations/20261214000000_current_schema.sql','utf8');
function columns(table){const block=schema.match(new RegExp('create table "public"\\."'+table+'" \\(([\\s\\S]*?)\\n\\);'))?.[1];expect(block,table).toBeTruthy();return [...block.matchAll(/^  "([^"]+)"/gm)].map(match=>match[1]);}
it('keeps API-selected model columns present in the one current SQL schema',()=>{
 for(const field of BOOK_FIELDS.split(','))expect(columns('книги')).toContain(field);
 for(const field of PROFILE_FIELDS.split(','))expect(columns('bookshelf_profiles')).toContain(field);
});
it('keeps the API endpoints implemented by the current schema',()=>{
 const modules=['auth','books','members','activities','avatars','realtime'];
 const source=modules.map(name=>readFileSync(`frontend/src/api/${name}.js`,'utf8')).join('\n');
 const endpoints=new Set([...source.matchAll(/['"]((?:bookshelf_|claim_bookshelf_)[a-z_]+)['"]/g)].map(match=>match[1]));
 // Table/subscription names are also contract objects in the same schema.
 for(const endpoint of endpoints)expect(schema,endpoint).toMatch(new RegExp('(?:[."\\s])'+endpoint+'(?:["(\\s])'));
 expect(bookLanguages.map(row=>row.id)).toEqual(['ru','en','pt']);expect(bookConditions).toHaveLength(3);
});
it('keeps raw SDK and endpoint queries out of presentation components',()=>{
 const walk=directory=>readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(directory+'/'+entry.name):[directory+'/'+entry.name]);
 const files=['components','pages','features'].flatMap(part=>walk('frontend/src/'+part)).filter(file=>file.endsWith('.jsx')&&!file.includes('.test.'));
 expect(files.length).toBeGreaterThan(40);
 for(const file of files){
  const source=readFileSync(file,'utf8');
  expect(source,file).not.toMatch(/\bsupabase\.|\bclient\.rpc\(|\.rpc\(['"]bookshelf_|from ['"].*\/api\//);
 }
});
