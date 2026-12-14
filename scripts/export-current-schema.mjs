// Export a single fresh-install schema using metadata from schema-introspection.sql.
// Never connects to a database, writes user records, or embeds private settings.
import {readFileSync,writeFileSync} from 'node:fs';
import {bookLanguages,bookConditions} from '../frontend/src/models/book.js';
const [input,output,overlay]=process.argv.slice(2);
if(!input||!output)throw new Error('Usage: node scripts/export-current-schema.mjs metadata.json current-schema.sql');
const response=JSON.parse(readFileSync(input,'utf8'));
const m=response.rows?.[0]?.schema;
if(!m?.tables||!m.functions)throw new Error('Schema metadata missing');
// Optional reviewed target functions, for a contract not yet connected to production.
if(overlay){
 const sql=readFileSync(overlay,'utf8');
 const functions=[...sql.matchAll(/create or replace function\s+(\w+)\.(\w+)\(([^)]*)\)([\s\S]*?)\$\$;/gi)];
 for(const match of functions){
  const existing=m.functions.find(f=>f.schema===match[1]&&f.name===match[2]&&f.arguments.replaceAll(' ','')===match[3].replaceAll(' ',''));
  if(existing)existing.definition=match[0];
  else m.functions.push({schema:match[1],name:match[2],arguments:match[3],definition:match[0],grants:[{role:'authenticated',privilege:'EXECUTE'}]});
 }
}
const q=value=>'"'+String(value).replaceAll('"','""')+'"';
const literal=value=>value===null?'NULL':"'"+String(value).replaceAll("'","''")+"'";
const name=(schema,table)=>q(schema)+'.'+q(table);
const role=value=>value==='PUBLIC'?'PUBLIC':q(value);
const lines=[`-- pereplet_bookshelf: current schema, derived from the frontend contract and live metadata.
-- Fresh Supabase installation only. Do NOT replay this file over an existing database.
-- Application records, Telegram credentials, auth identities and private settings are excluded.
-- Existing databases are reconciled with targeted non-destructive changes, not reset.
begin;
set local check_function_bodies = off;
set local search_path = public, extensions;
create schema if not exists bookshelf_private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
revoke all on schema bookshelf_private from public, anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
`];
for(const s of m.sequences){
 // Older management-API JSON responses rounded bigint maxima; use the exact PostgreSQL bound.
 const max=s.type==='bigint'&&Number(s.max)>Number.MAX_SAFE_INTEGER?'9223372036854775807':s.max;
 lines.push(`create sequence ${name(s.schema,s.name)} as ${s.type} increment by ${s.increment} minvalue ${s.min} maxvalue ${max} start with ${s.start} cache ${s.cache} ${s.cycle?'cycle':'no cycle'};`);
}
for(const t of m.tables){
 const columns=t.columns.map(c=>{
  let value=q(c.name)+' '+c.type;
  if(c.identity)value+=` generated ${c.identity==='a'?'always':'by default'} as identity`;
  else if(c.generated)value+=` generated always as (${c.default}) stored`;
  else if(c.default!==null)value+=' default '+c.default;
  if(c.not_null)value+=' not null';return '  '+value;
 });
 lines.push(`create table ${name(t.schema,t.name)} (\n${columns.join(',\n')}\n);`);
}
// Add non-FK constraints before FKs, independent of the original dump order.
for(const foreign of [false,true])for(const t of m.tables)for(const c of t.constraints){
 if((c.type==='f')!==foreign)continue;
 lines.push(`alter table ${name(t.schema,t.name)} add constraint ${q(c.name)} ${c.definition};`);
}
for(const v of m.views)lines.push(`create view ${name(v.schema,v.name)} as ${v.definition.replace(/;\s*$/,'')};`);
for(const f of m.functions)lines.push(f.definition.trim().replace(/;?$/,';'));
for(const idx of m.indexes)lines.push(idx+';');
for(const trigger of m.triggers)lines.push(trigger+';');
for(const seq of m.sequences)for(const g of seq.grants||[])lines.push(`grant ${g.privilege} on sequence ${name(seq.schema,seq.name)} to ${role(g.role)};`);
for(const t of m.tables){
 if(t.rls)lines.push(`alter table ${name(t.schema,t.name)} enable row level security;`);
 if(t.force_rls)lines.push(`alter table ${name(t.schema,t.name)} force row level security;`);
 lines.push(`revoke all on table ${name(t.schema,t.name)} from public, anon, authenticated;`);
 for(const g of t.grants)lines.push(`grant ${g.privilege} on table ${name(t.schema,t.name)} to ${role(g.role)};`);
}
for(const f of m.functions){
 const signature=name(f.schema,f.name)+'('+f.arguments+')';
 lines.push(`revoke all on function ${signature} from public, anon, authenticated;`);
 for(const g of f.grants)lines.push(`grant ${g.privilege} on function ${signature} to ${role(g.role)};`);
}
for(const p of m.policies){
 let sql=`create policy ${q(p.policyname)} on ${name(p.schemaname,p.tablename)} as ${p.permissive} for ${p.cmd} to ${p.roles.map(role).join(', ')}`;
 if(p.qual)sql+=' using ('+p.qual+')';if(p.with_check)sql+=' with check ('+p.with_check+')';lines.push(sql+';');
}
for(const b of m.buckets){
 const types=b.allowed_mime_types?'ARRAY['+b.allowed_mime_types.map(literal).join(',')+']::text[]':'NULL';
 lines.push(`insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values (${literal(b.id)},${literal(b.name)},${b.public},${b.file_size_limit??'NULL'},${types}) on conflict(id) do nothing;`);
}
lines.push('insert into public.bookshelf_catalog_revision(singleton) values(true) on conflict(singleton) do nothing;');
for(const row of bookLanguages)lines.push(`insert into public.bookshelf_languages(id,title) values(${literal(row.id)},${literal(row.title)}) on conflict(id) do update set title=excluded.title;`);
for(const row of bookConditions)lines.push(`insert into public.bookshelf_conditions(id,title,value) values(${literal(row.id)},${literal(row.title)},${row.value===null?'NULL':literal(JSON.stringify(row.value))+'::jsonb'}) on conflict(id) do update set title=excluded.title,value=excluded.value;`);
for(const t of m.realtime){const table=name(t.schema,t.table);lines.push(`do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname=${literal(t.schema)} and tablename=${literal(t.table)}) then alter publication supabase_realtime add table ${table}; end if; end $$;`);}
lines.push("notify pgrst, 'reload schema';\ncommit;\n");
writeFileSync(output,lines.join('\n\n'));
console.log(`Exported ${m.tables.length} tables, ${m.functions.length} functions and ${m.policies.length} policies.`);
