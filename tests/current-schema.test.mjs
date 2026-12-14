// Real isolated PostgreSQL schema validation. No connection to production.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const file=new URL('../supabase/migrations/20261214000000_current_schema.sql',import.meta.url);
test('the single current schema installs on a fresh Supabase-compatible database',async()=>{
 const db=new PGlite();try{
  await db.exec(`
   create role anon;create role authenticated;create role service_role;create role supabase_auth_admin;
   create schema auth;create schema storage;
   create table auth.users(id uuid primary key,email text,is_anonymous boolean default false,created_at timestamptz default now());
   create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
   create function auth.role() returns text language sql stable as $$select coalesce(nullif(current_setting('test.role',true),''),'anon')$$;
   create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key,bucket_id text,name text,owner uuid,owner_id text);
   create function storage.foldername(path text) returns text[] language sql as $$select string_to_array(path,'/')$$;
  `);
  // PGlite does not ship the pgcrypto extension; the real Supabase installation does.
  const schema=(await readFile(file,'utf8')).replace('create extension if not exists pgcrypto with schema extensions;','');
  await db.exec(schema);
  const tables=await db.query("select count(*)::int as n from information_schema.tables where table_schema in ('public','bookshelf_private') and table_type='BASE TABLE'");
  assert.equal(tables.rows[0].n,15);
  const fields=await db.query("select column_name from information_schema.columns where table_schema='public' and table_name='bookshelf_profiles'");
  for(const name of ['display_name','telegram_first_name','telegram_last_name','telegram_username','district_id','custom_district','approved_at','role'])assert(fields.rows.some(row=>row.column_name===name),name);
  const rights=await db.query("select has_function_privilege('anon','public.bookshelf_participants()','execute') as guest,has_function_privilege('authenticated','public.bookshelf_participants()','execute') as member");
  assert.deepEqual(rights.rows[0],{guest:false,member:true});
  assert.equal((await db.query('select count(*)::int as n from public.bookshelf_languages')).rows[0].n,3);
  assert.equal((await db.query('select count(*)::int as n from public.bookshelf_conditions')).rows[0].n,3);
  assert.equal((await db.query('select count(*)::int as n from public.bookshelf_profiles')).rows[0].n,0);
  await db.exec("insert into auth.users(id,is_anonymous) values('00000000-0000-4000-8000-000000000001',true)");
  assert.equal((await db.query('select count(*)::int as n from public.bookshelf_visitors')).rows[0].n,1);
  const visit=(await db.query('select timestamp from public.bookshelf_visitors')).rows[0];
  assert.equal(JSON.parse(visit.timestamp)[0].status,'first_visit');
  await assert.rejects(db.query('select public.bookshelf_participants()'),/Approved membership required/);
  const active=await readdir(new URL('../supabase/migrations/',import.meta.url));assert.deepEqual(active.filter(name=>name.endsWith('.sql')),['20261214000000_current_schema.sql']);
 }finally{await db.close();}
});
