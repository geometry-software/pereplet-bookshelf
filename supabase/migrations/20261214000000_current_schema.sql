-- pereplet_bookshelf: current schema, derived from the frontend contract and live metadata.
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


create sequence "public"."bookshelf_catalog_number_seq" as bigint increment by 1 minvalue 1 maxvalue 9223372036854775807 start with 1 cache 1 no cycle;

create table "bookshelf_private"."auth_settings" (
  "singleton" boolean default true not null,
  "bootstrap_username" text not null,
  "admin_telegram_id" bigint
);

create table "bookshelf_private"."login_challenges" (
  "id" uuid not null,
  "secret_hash" text not null,
  "ip_hash" text not null,
  "created_at" timestamp with time zone default now() not null,
  "expires_at" timestamp with time zone default (now() + '00:10:00'::interval) not null,
  "telegram_id" bigint,
  "username" text,
  "display_name" text,
  "code_hash" text,
  "sent_at" timestamp with time zone,
  "attempts" integer default 0 not null,
  "consumed_at" timestamp with time zone,
  "requested_method" text,
  "identity_hash" text,
  "bound_at" timestamp with time zone,
  "delivery_status" text,
  "delivered_at" timestamp with time zone,
  "telegram_first_name" text,
  "visitor_user_id" uuid,
  "telegram_last_name" text
);

create table "public"."bookshelf_access_signals" (
  "user_id" uuid not null,
  "status" text not null,
  "changed_at" timestamp with time zone default clock_timestamp() not null
);

create table "public"."bookshelf_admins" (
  "user_id" uuid not null
);

create table "public"."bookshelf_application_events" (
  "id" bigint generated always as identity not null,
  "created_at" timestamp with time zone default clock_timestamp() not null,
  "event_type" text not null,
  "actor_user_id" uuid,
  "actor_name" text not null,
  "subject_id" uuid,
  "subject_title" text
);

create table "public"."bookshelf_blocks" (
  "user_id" uuid not null,
  "blocked_at" timestamp with time zone default now() not null,
  "blocked_by" uuid
);

create table "public"."bookshelf_book_like_counts" (
  "book_id" uuid not null,
  "likes_count" bigint default 0 not null,
  "revision" bigint default 0 not null,
  "last_actor" uuid,
  "last_liked" boolean
);

create table "public"."bookshelf_book_likes" (
  "book_id" uuid not null,
  "user_id" uuid not null,
  "created_at" timestamp with time zone default now() not null,
  "comment" text
);

create table "public"."bookshelf_catalog_revision" (
  "singleton" boolean default true not null,
  "version" bigint default 0 not null
);

create table "public"."bookshelf_conditions" (
  "id" text not null,
  "title" text not null,
  "value" jsonb
);

create table "public"."bookshelf_languages" (
  "id" text not null,
  "title" text not null
);

create table "public"."bookshelf_profiles" (
  "user_id" uuid not null,
  "telegram_id" bigint not null,
  "username" text,
  "display_name" text not null,
  "created_at" timestamp with time zone default now() not null,
  "verified_at" timestamp with time zone default now() not null,
  "last_login_at" timestamp with time zone default now() not null,
  "phone_identity_hash" text,
  "district_id" text,
  "registration_completed_at" timestamp with time zone,
  "telegram_url" text,
  "telegram_first_name" text,
  "telegram_last_name" text,
  "custom_district" text,
  "avatar_path" text,
  "avatar_captured_at" timestamp with time zone,
  "telegram_username" text,
  "approved_at" timestamp with time zone,
  "approved_by" uuid,
  "role" text default 'participant'::text not null
);

create table "public"."bookshelf_visitors" (
  "auth_user_id" uuid not null,
  "profile_user_id" uuid,
  "first_visit" timestamp with time zone default now() not null,
  "first_location" jsonb,
  "location_checked_at" timestamp with time zone,
  "timestamp" text default '[]'::text not null
);

create table "public"."sessions" (
  "id" bigint generated always as identity not null,
  "created_at" timestamp with time zone default now() not null,
  "verified_at" timestamp with time zone,
  "closed_at" timestamp with time zone,
  "provider" text not null,
  "provider_id" text not null
);

create table "public"."книги" (
  "id" uuid default gen_random_uuid() not null,
  "title" text not null,
  "created_at" timestamp with time zone default now() not null,
  "available" boolean default true not null,
  "deleted_at" timestamp with time zone,
  "offer_type" text,
  "owner_name" text,
  "telegram_url" text,
  "price" text,
  "loan_term" text,
  "edit_key_hash" text,
  "district" text,
  "language" text,
  "owner_user_id" uuid,
  "district_id" text,
  "catalog_number" bigint default nextval('bookshelf_catalog_number_seq'::regclass),
  "author" text,
  "custom_district" text,
  "publication_status" text default 'published'::text not null
);

alter table "bookshelf_private"."auth_settings" add constraint "auth_settings_pkey" PRIMARY KEY (singleton);

alter table "bookshelf_private"."auth_settings" add constraint "auth_settings_singleton_check" CHECK (singleton);

alter table "bookshelf_private"."login_challenges" add constraint "login_challenges_delivery_status_check" CHECK (delivery_status = ANY (ARRAY['pending'::text, 'contact'::text, 'sending'::text, 'sent'::text, 'blocked'::text, 'failed'::text]));

alter table "bookshelf_private"."login_challenges" add constraint "login_challenges_identity_hash_check" CHECK (identity_hash ~ '^[0-9a-f]{64}$'::text);

alter table "bookshelf_private"."login_challenges" add constraint "login_challenges_pkey" PRIMARY KEY (id);

alter table "bookshelf_private"."login_challenges" add constraint "login_challenges_requested_method_check" CHECK (requested_method = ANY (ARRAY['username'::text, 'phone'::text]));

alter table "public"."bookshelf_access_signals" add constraint "bookshelf_access_signals_pkey" PRIMARY KEY (user_id);

alter table "public"."bookshelf_access_signals" add constraint "bookshelf_access_signals_status_check" CHECK (status = ANY (ARRAY['active'::text, 'archived'::text, 'deleted'::text]));

alter table "public"."bookshelf_admins" add constraint "bookshelf_admins_pkey" PRIMARY KEY (user_id);

alter table "public"."bookshelf_application_events" add constraint "bookshelf_application_events_event_type_check" CHECK (event_type = ANY (ARRAY['book_added'::text, 'book_deleted'::text, 'member_added'::text, 'member_archived'::text, 'member_restored'::text, 'member_deleted'::text]));

alter table "public"."bookshelf_application_events" add constraint "bookshelf_application_events_pkey" PRIMARY KEY (id);

alter table "public"."bookshelf_blocks" add constraint "bookshelf_blocks_pkey" PRIMARY KEY (user_id);

alter table "public"."bookshelf_book_like_counts" add constraint "bookshelf_book_like_counts_likes_count_check" CHECK (likes_count >= 0);

alter table "public"."bookshelf_book_like_counts" add constraint "bookshelf_book_like_counts_pkey" PRIMARY KEY (book_id);

alter table "public"."bookshelf_book_likes" add constraint "bookshelf_book_likes_comment_check" CHECK (comment IS NULL OR char_length(comment) <= 500 AND comment = btrim(comment));

alter table "public"."bookshelf_book_likes" add constraint "bookshelf_book_likes_pkey" PRIMARY KEY (book_id, user_id);

alter table "public"."bookshelf_catalog_revision" add constraint "bookshelf_catalog_revision_pkey" PRIMARY KEY (singleton);

alter table "public"."bookshelf_catalog_revision" add constraint "bookshelf_catalog_revision_singleton_check" CHECK (singleton);

alter table "public"."bookshelf_conditions" add constraint "bookshelf_conditions_pkey" PRIMARY KEY (id);

alter table "public"."bookshelf_languages" add constraint "bookshelf_languages_pkey" PRIMARY KEY (id);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profile_custom_district_required" CHECK (district_id IS DISTINCT FROM '99'::text OR custom_district IS NOT NULL);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profile_district_known" CHECK (district_id IS NULL OR (district_id = ANY (ARRAY['campeche'::text, 'canasvieiras'::text, 'centro'::text, 'ingleses'::text, 'itacorubi'::text, 'jurere'::text, 'lagoa-da-conceicao'::text, 'morro-das-pedras'::text, 'new-year-event'::text, 'rio-tavares'::text, 'santa-monica'::text, 'trindade'::text, '99'::text])));

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profile_telegram_url" CHECK (telegram_url IS NULL OR telegram_url ~ '^https://t\.me/[A-Za-z0-9_]{1,64}/?$'::text);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_check" CHECK (avatar_path IS NULL OR avatar_path ~ (('^'::text || user_id::text) || '/avatar\.(jpg|png|webp)$'::text));

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_custom_district_check" CHECK (custom_district IS NULL OR char_length(btrim(custom_district)) >= 1 AND char_length(btrim(custom_district)) <= 120);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_phone_identity_hash_check" CHECK (phone_identity_hash ~ '^[0-9a-f]{64}$'::text);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_pkey" PRIMARY KEY (user_id);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_role_check" CHECK (role = ANY (ARRAY['participant'::text, 'administrator'::text]));

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_telegram_first_name_check" CHECK (char_length(telegram_first_name) <= 120);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_telegram_id_key" UNIQUE (telegram_id);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_telegram_last_name_check" CHECK (char_length(telegram_last_name) <= 120);

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_telegram_username_check" CHECK (telegram_username IS NULL OR telegram_username ~ '^[A-Za-z0-9_]{1,64}$'::text);

alter table "public"."bookshelf_visitors" add constraint "bookshelf_visitors_first_location_check" CHECK (first_location IS NULL OR jsonb_typeof(first_location) = 'object'::text);

alter table "public"."bookshelf_visitors" add constraint "bookshelf_visitors_pkey" PRIMARY KEY (auth_user_id);

alter table "public"."sessions" add constraint "sessions_pkey" PRIMARY KEY (id);

alter table "public"."книги" add constraint "books_catalog_number_positive" CHECK (catalog_number > 0);

alter table "public"."книги" add constraint "books_catalog_number_unique" UNIQUE (catalog_number);

alter table "public"."книги" add constraint "books_catalog_number_visible" CHECK (deleted_at IS NOT NULL OR catalog_number IS NOT NULL);

alter table "public"."книги" add constraint "books_offer_details_valid" CHECK (offer_type IS NULL OR owner_name IS NOT NULL AND telegram_url IS NOT NULL AND (offer_type = 'отдам'::text AND price IS NULL AND loan_term IS NULL OR offer_type = 'продам'::text AND price IS NOT NULL AND loan_term IS NULL OR offer_type = 'одолжу'::text AND price IS NULL));

alter table "public"."книги" add constraint "bookshelf_book_custom_district_required" CHECK (district_id IS DISTINCT FROM '99'::text OR custom_district IS NOT NULL);

alter table "public"."книги" add constraint "bookshelf_book_district_known" CHECK (district_id IS NULL OR (district_id = ANY (ARRAY['campeche'::text, 'canasvieiras'::text, 'centro'::text, 'ingleses'::text, 'itacorubi'::text, 'jurere'::text, 'lagoa-da-conceicao'::text, 'morro-das-pedras'::text, 'new-year-event'::text, 'rio-tavares'::text, 'santa-monica'::text, 'trindade'::text, '99'::text])));

alter table "public"."книги" add constraint "книги_author_check" CHECK (author IS NULL OR char_length(btrim(author)) >= 1 AND char_length(btrim(author)) <= 160);

alter table "public"."книги" add constraint "книги_custom_district_check" CHECK (custom_district IS NULL OR char_length(btrim(custom_district)) >= 1 AND char_length(btrim(custom_district)) <= 120);

alter table "public"."книги" add constraint "книги_district_check" CHECK (char_length(btrim(district)) >= 1 AND char_length(btrim(district)) <= 120);

alter table "public"."книги" add constraint "книги_edit_key_hash_check" CHECK (edit_key_hash ~ '^[0-9a-f]{64}$'::text);

alter table "public"."книги" add constraint "книги_language_check" CHECK (language = ANY (ARRAY['ru'::text, 'en'::text, 'pt'::text]));

alter table "public"."книги" add constraint "книги_loan_term_check" CHECK (char_length(btrim(loan_term)) >= 1 AND char_length(btrim(loan_term)) <= 120);

alter table "public"."книги" add constraint "книги_offer_type_check" CHECK (offer_type = ANY (ARRAY['отдам'::text, 'продам'::text, 'одолжу'::text]));

alter table "public"."книги" add constraint "книги_owner_name_check" CHECK (char_length(btrim(owner_name)) >= 1 AND char_length(btrim(owner_name)) <= 120);

alter table "public"."книги" add constraint "книги_pkey" PRIMARY KEY (id);

alter table "public"."книги" add constraint "книги_price_check" CHECK (char_length(btrim(price)) >= 1 AND char_length(btrim(price)) <= 80);

alter table "public"."книги" add constraint "книги_publication_status_check" CHECK (publication_status = ANY (ARRAY['pre_published'::text, 'published'::text]));

alter table "public"."книги" add constraint "книги_telegram_url_check" CHECK (char_length(telegram_url) >= 1 AND char_length(telegram_url) <= 300);

alter table "public"."книги" add constraint "книги_title_check" CHECK (char_length(btrim(title)) >= 1 AND char_length(btrim(title)) <= 300 AND title = btrim(title));

alter table "bookshelf_private"."login_challenges" add constraint "login_challenges_visitor_user_id_fkey" FOREIGN KEY (visitor_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table "public"."bookshelf_admins" add constraint "bookshelf_admins_user_id_fkey" FOREIGN KEY (user_id) REFERENCES bookshelf_profiles(user_id) ON DELETE CASCADE;

alter table "public"."bookshelf_application_events" add constraint "bookshelf_application_events_actor_user_id_fkey" FOREIGN KEY (actor_user_id) REFERENCES bookshelf_profiles(user_id) ON DELETE SET NULL;

alter table "public"."bookshelf_blocks" add constraint "bookshelf_blocks_blocked_by_fkey" FOREIGN KEY (blocked_by) REFERENCES auth.users(id) ON DELETE SET NULL;

alter table "public"."bookshelf_blocks" add constraint "bookshelf_blocks_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table "public"."bookshelf_book_like_counts" add constraint "bookshelf_book_like_counts_book_id_fkey" FOREIGN KEY (book_id) REFERENCES "книги"(id) ON DELETE CASCADE;

alter table "public"."bookshelf_book_likes" add constraint "bookshelf_book_likes_book_id_fkey" FOREIGN KEY (book_id) REFERENCES "книги"(id) ON DELETE CASCADE;

alter table "public"."bookshelf_book_likes" add constraint "bookshelf_book_likes_user_id_fkey" FOREIGN KEY (user_id) REFERENCES bookshelf_profiles(user_id) ON DELETE CASCADE;

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_approved_by_fkey" FOREIGN KEY (approved_by) REFERENCES bookshelf_profiles(user_id) ON DELETE SET NULL;

alter table "public"."bookshelf_profiles" add constraint "bookshelf_profiles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table "public"."bookshelf_visitors" add constraint "bookshelf_visitors_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table "public"."bookshelf_visitors" add constraint "bookshelf_visitors_profile_user_id_fkey" FOREIGN KEY (profile_user_id) REFERENCES bookshelf_profiles(user_id) ON DELETE SET NULL;

alter table "public"."книги" add constraint "books_owner_profile_fk" FOREIGN KEY (owner_user_id) REFERENCES bookshelf_profiles(user_id) ON DELETE SET NULL;

alter table "public"."книги" add constraint "bookshelf_book_condition_fk" FOREIGN KEY (offer_type) REFERENCES bookshelf_conditions(id);

alter table "public"."книги" add constraint "bookshelf_book_language_fk" FOREIGN KEY (language) REFERENCES bookshelf_languages(id);

alter table "public"."книги" add constraint "книги_owner_user_id_fkey" FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

create view "public"."bookshelf_districts" as  SELECT id,
    title,
    legacy_name,
    kind
   FROM ( VALUES ('campeche'::text,'Campeche'::text,'Campeche'::text,'district'::text), ('canasvieiras'::text,'Canasvieiras'::text,'Canasvieiras'::text,'district'::text), ('centro'::text,'Centro'::text,'Centro'::text,'district'::text), ('ingleses'::text,'Ingleses'::text,'Ingleses'::text,'district'::text), ('itacorubi'::text,'Itacorubi'::text,'Itacorubi'::text,'district'::text), ('jurere'::text,'Jurerê'::text,'Jurerê'::text,'district'::text), ('lagoa-da-conceicao'::text,'Lagoa da Conceição'::text,'Lagoa da Conceição'::text,'district'::text), ('morro-das-pedras'::text,'Morro das Pedras'::text,'Morro das Pedras'::text,'district'::text), ('new-year-event'::text,'Принесу на НГ'::text,'Принесу на НГ'::text,'event'::text), ('rio-tavares'::text,'Rio Tavares'::text,'Rio Tavares'::text,'district'::text), ('santa-monica'::text,'Santa Mônica'::text,'Santa Mônica'::text,'district'::text), ('trindade'::text,'Trindade'::text,'Trindade'::text,'district'::text), ('99'::text,'Другой район'::text,'Другой район'::text,'district'::text)) d(id, title, legacy_name, kind);

CREATE OR REPLACE FUNCTION bookshelf_private.append_registration_event(p_user_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_status is null or p_status not in ('first_visit','telegram_requested','verification_failed','telegram_verified','registration_completed','admin_verified','signed_out','blocked','unblocked') then return;end if;
 update public.bookshelf_visitors set "timestamp"=(("timestamp"::jsonb)||jsonb_build_array(jsonb_build_object('status',p_status,'date',clock_timestamp())))::text where auth_user_id=p_user_id;
 if not found then raise exception 'Visitor required';end if;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.book_profile_contact()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare contact text;
begin
 select telegram_url into contact from public.bookshelf_profiles where user_id=new.owner_user_id;
 if contact is not null then new.telegram_url:=contact;end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.book_profile_owner_name()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare profile_name text;
begin
 select display_name into profile_name from public.bookshelf_profiles where user_id=new.owner_user_id;
 if profile_name is not null then new.owner_name:=profile_name;end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.bump_catalog_revision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin update public.bookshelf_catalog_revision set version=version+1 where singleton;return null;end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.deny_blocked_writes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.role()='authenticated' and public.bookshelf_is_blocked() then raise exception 'Club access is blocked' using errcode='42501';end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.enforce_owner_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=new.user_id) then raise exception 'Only the verified owner can administer the club' using errcode='42501'; end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.freeze_telegram_account()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if tg_op='UPDATE' and old.telegram_username is not null then
  new.telegram_username:=old.telegram_username;new.username:=old.telegram_username;new.telegram_url:='https://t.me/'||old.telegram_username;
 else
  new.telegram_username:=case when new.username ~ '^[A-Za-z0-9_]{1,64}$' then new.username else null end;
  if new.telegram_username is not null then new.telegram_url:='https://t.me/'||new.telegram_username;end if;
 end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.guard_member_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 -- Role storage is reserved, but the only administrator remains the configured Telegram identity.
 new.role:=case when exists(select 1 from bookshelf_private.auth_settings where singleton and admin_telegram_id=new.telegram_id) then 'administrator' else 'participant' end;
 if auth.role()='authenticated' and not public.bookshelf_is_admin() then
  if tg_op='INSERT' then new.approved_at:=null;new.approved_by:=null;
  else new.approved_at:=old.approved_at;new.approved_by:=old.approved_by;end if;
 end if;
 if new.role='administrator' and new.registration_completed_at is not null then new.approved_at:=coalesce(new.approved_at,new.registration_completed_at);end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.initialize_profile_contact()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.telegram_url is null and coalesce(new.username,'') ~ '^[A-Za-z0-9_]{1,64}$' then new.telegram_url:='https://t.me/'||new.username; end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.log_application_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();actor_title text;kind text;subject uuid;title text;
begin
 select display_name into actor_title from public.bookshelf_profiles where user_id=actor;
 if tg_table_name='книги' then
  if tg_op='INSERT' and new.publication_status='published' then kind:='book_added';subject:=new.id;title:=new.title;
  elsif tg_op='UPDATE' and old.publication_status='pre_published' and new.publication_status='published' and new.deleted_at is null then
   kind:='book_added';subject:=new.id;title:=new.title;actor:=new.owner_user_id;select display_name into actor_title from public.bookshelf_profiles where user_id=actor;
  elsif tg_op='UPDATE' and old.publication_status='published' and old.deleted_at is null and new.deleted_at is not null then kind:='book_deleted';subject:=new.id;title:=new.title;
  elsif tg_op='DELETE' and old.publication_status='published' and old.deleted_at is null then kind:='book_deleted';subject:=old.id;title:=old.title;
  else return null;end if;
 elsif tg_table_name='bookshelf_profiles' then
  if new.approved_at is null or (tg_op='UPDATE' and old.approved_at is not null) then return null;end if;
  if actor is null or actor=new.user_id or not public.bookshelf_is_admin() then return null;end if;
  kind:='member_added';subject:=new.user_id;title:=new.display_name;
 else
  kind:='member_archived';subject:=new.user_id;
  select display_name into title from public.bookshelf_profiles where user_id=subject;
 end if;
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values(kind,actor,coalesce(actor_title,'Система'),subject,title);
 return null;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.log_member_restore()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor_title text;subject_title text;
begin
 select display_name into actor_title from public.bookshelf_profiles where user_id=auth.uid();
 select display_name into subject_title from public.bookshelf_profiles where user_id=old.user_id;
 -- Cascaded deletion of an account is not a restoration.
 if subject_title is null then return null;end if;
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values('member_restored',auth.uid(),coalesce(actor_title,'Система'),old.user_id,subject_title);
 return null;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.members_before_approval()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 with visits as (
 select coalesce(profile_user_id,auth_user_id) user_id,min(first_visit) first_visit,(array_agg(first_location order by first_visit,auth_user_id))[1] first_location from public.bookshelf_visitors group by coalesce(profile_user_id,auth_user_id)
 ), logs as(select v.*,bookshelf_private.registration_history(v.user_id) "timestamp" from visits v), activity as(
 select l.*,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e where e->>'status'='telegram_requested') telegram_requested_at,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e where e->>'status'='telegram_verified') telegram_verified_at,
 (select max((e->>'date')::timestamptz) from jsonb_array_elements(l."timestamp"::jsonb)e) last_seen_at from logs l
 ), members as (
 select v.user_id,p.telegram_id,p.telegram_first_name,p.telegram_last_name,coalesce(p.display_name,'Гость · '||left(v.user_id::text,8)) display_name,p.username,p.telegram_url,p.district_id,p.custom_district,coalesce(p.created_at,v.first_visit) created_at,p.verified_at,p.registration_completed_at,p.last_login_at,coalesce(p.custom_district,d.title) district,b.blocked_at,v.first_location,v.first_visit,v."timestamp",
 v.first_visit first_connected_at,v.last_seen_at,v.telegram_requested_at,v.telegram_verified_at,
 case when b.user_id is not null then 'blocked' when p.registration_completed_at is not null then 'registered' when v.telegram_requested_at is not null or p.verified_at is not null then 'telegram_started' else 'visitor' end status,
 exists(select 1 from public.bookshelf_admins a join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=p.user_id) is_admin
 from activity v left join public.bookshelf_blocks b on b.user_id=v.user_id left join public.bookshelf_profiles p on p.user_id=v.user_id left join public.bookshelf_districts d on d.id=p.district_id
 ) select jsonb_build_object('total',(select count(*) from members),'users',coalesce((select jsonb_agg(to_jsonb(u) order by u.first_visit desc,u.user_id) from members u),'[]'::jsonb)) into result;
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.mirror_district_title()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin new.legacy_name:=new.title;return new;end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.preserve_avatar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if tg_op='INSERT' then
  if auth.role()='authenticated' then new.avatar_path:=null;new.avatar_captured_at:=null;end if;
 elsif old.avatar_captured_at is not null or auth.role()='authenticated' then new.avatar_path:=old.avatar_path;new.avatar_captured_at:=old.avatar_captured_at;
 end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.preserve_telegram_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if nullif(old.telegram_first_name,'') is not null then
  new.telegram_first_name:=old.telegram_first_name;new.telegram_last_name:=old.telegram_last_name;
 end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.protect_activity_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if pg_trigger_depth()<=1 then raise exception 'Activity history cannot be deleted';end if;
 return old;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.protect_activity_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare previous jsonb; incoming jsonb; i integer;
begin
 if tg_op='INSERT' then
  if new."timestamp" is null or new."timestamp"='[]' then new."timestamp":=jsonb_build_array(jsonb_build_object('status','first_visit','date',new.first_visit))::text;end if;
 elsif new.first_visit is distinct from old.first_visit then raise exception 'First visit is immutable';
 elsif new."timestamp" is distinct from old."timestamp" then
  previous:=old."timestamp"::jsonb;incoming:=new."timestamp"::jsonb;
  if jsonb_typeof(incoming)<>'array' or jsonb_array_length(incoming)<jsonb_array_length(previous) then raise exception 'Activity history is append-only';end if;
  for i in 0..jsonb_array_length(previous)-1 loop if previous->i is distinct from incoming->i then raise exception 'Activity history is append-only';end if;end loop;
 end if;
 if not bookshelf_private.valid_activity_log(new."timestamp") or ((new."timestamp"::jsonb)->0->>'date')::timestamptz is distinct from new.first_visit then raise exception 'Invalid activity history';end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.publish_approved_books()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if old.approved_at is null and new.approved_at is not null then
  update public."книги" set publication_status='published' where owner_user_id=new.user_id and publication_status='pre_published';
  perform bookshelf_private.append_registration_event(new.user_id,'admin_verified');
 end if;
 return null;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.record_initial_visit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.is_anonymous then insert into public.bookshelf_visitors(auth_user_id,first_visit) values(new.id,coalesce(new.created_at,now())) on conflict do nothing;end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.record_profile_stage()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id,first_visit) values(new.user_id,new.user_id,new.created_at) on conflict(auth_user_id) do update set profile_user_id=new.user_id;
 if new.registration_completed_at is not null and (tg_op='INSERT' or old.registration_completed_at is null) then perform bookshelf_private.append_registration_event(new.user_id,'registration_completed');end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.registration_history(p_user_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(e.entry order by (e.entry->>'date')::timestamptz,case when e.entry->>'status'='first_visit' then 0 else 1 end,v.first_visit,v.auth_user_id,e.seq),'[]'::jsonb)::text
 from public.bookshelf_visitors v cross join lateral jsonb_array_elements(v."timestamp"::jsonb) with ordinality e(entry,seq) where coalesce(v.profile_user_id,v.auth_user_id)=p_user_id;
$function$;

CREATE OR REPLACE FUNCTION bookshelf_private.set_book_district_title()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if new.district_id='99' then
  new.custom_district:=nullif(btrim(coalesce(new.custom_district,(select custom_district from public.bookshelf_profiles where user_id=new.owner_user_id))), '');
  if new.custom_district is null then raise exception 'Custom district required';end if;
  new.district:=new.custom_district;
 elsif new.district_id is not null then
  new.custom_district:=null;select title into new.district from public.bookshelf_districts where id=new.district_id;
 end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.set_book_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare approved timestamptz;
begin
 select approved_at into approved from public.bookshelf_profiles where user_id=new.owner_user_id for share;
 if found then new.publication_status:=case when approved is null then 'pre_published' else 'published' end;
 elsif tg_op='INSERT' then new.publication_status:='pre_published';end if;
 return new;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.signal_account_access()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare target uuid; state text;
begin
 if tg_table_name='bookshelf_profiles' then target:=old.user_id;state:='deleted';
 elsif tg_op='INSERT' then target:=new.user_id;state:='archived';
 else
  target:=old.user_id;
  state:=case when exists(select 1 from auth.users where id=target) then 'active' else 'deleted' end;
 end if;
 insert into public.bookshelf_access_signals(user_id,status) values(target,state)
 on conflict(user_id) do update set status=excluded.status,changed_at=clock_timestamp();
 return null;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.sync_district_title()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin update public."книги" set district=new.title where district_id=new.id and district is distinct from new.title;return new;end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.update_book_like_count()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if tg_op='INSERT' then
  insert into public.bookshelf_book_like_counts as c(book_id,likes_count,revision,last_actor,last_liked) values(new.book_id,1,1,new.user_id,true)
  on conflict(book_id) do update set likes_count=c.likes_count+1,revision=c.revision+1,last_actor=new.user_id,last_liked=true;
  return new;
 end if;
 update public.bookshelf_book_like_counts set likes_count=greatest(0,likes_count-1),revision=revision+1,last_actor=old.user_id,last_liked=false where book_id=old.book_id;
 return old;
end; $function$;

CREATE OR REPLACE FUNCTION bookshelf_private.valid_activity_log(value text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare events jsonb; entry jsonb;
begin
 events:=value::jsonb;
 if jsonb_typeof(events)<>'array' or jsonb_array_length(events)<1 then return false;end if;
 for entry in select * from jsonb_array_elements(events) loop
  if jsonb_typeof(entry)<>'object' or (select count(*) from jsonb_object_keys(entry))<>2 or jsonb_typeof(entry->'status')<>'string' or jsonb_typeof(entry->'date')<>'string' or entry->>'status' !~ '^[a-z][a-z0-9_]{0,63}$' or nullif(entry->>'date','') is null then return false;end if;
  perform (entry->>'date')::timestamptz;
 end loop;
 return events->0->>'status'='first_visit';
exception when others then return false;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_access_state()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); state text;
begin
 if actor is null then raise exception 'Session required' using errcode='42501';end if;
 if not exists(select 1 from auth.users where id=actor)
  or exists(select 1 from public.bookshelf_access_signals where user_id=actor and status='deleted') then state:='deleted';
 elsif public.bookshelf_is_user_blocked(actor) then state:='archived';
 else state:='active';end if;
 return jsonb_build_object('status',state);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_all_books()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.bookshelf_list_books(false); $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_all_members()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 result:=bookshelf_private.members_before_approval();
 return jsonb_set(result,'{users}',coalesce((select jsonb_agg(u||jsonb_build_object('approved_at',p.approved_at,'role',p.role,'status',case when u->>'status' in ('blocked','archived') then 'archived' when p.approved_at is not null and p.registration_completed_at is not null then 'active' when p.verified_at is not null then 'telegram_verified' else u->>'status' end)) from jsonb_array_elements(result->'users') u left join public.bookshelf_profiles p on p.user_id=(u->>'user_id')::uuid),'[]'::jsonb));
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_application_activity(p_before_id bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 with page as materialized(
  select * from public.bookshelf_application_events
  where (p_before_id is null or id<p_before_id)
   and (event_type<>'member_added' or (actor_user_id is not null and actor_user_id is distinct from subject_id))
  order by id desc limit 6
 ),shown as(select * from page order by id desc limit 5)
 select jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object('id',id::text,'created_at',created_at,'event_type',event_type,'actor_name',actor_name,'subject_title',subject_title) order by id desc) from shown),'[]'::jsonb),'has_more',(select count(*) from page)>5,'next_cursor',(select min(id)::text from shown)) into result;
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_approve_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 select * into result from public.bookshelf_profiles where user_id=p_user_id for update;
 if not found or result.verified_at is null or result.registration_completed_at is null then raise exception 'Completed Telegram profile required';end if;
 if exists(select 1 from public.bookshelf_blocks where user_id=p_user_id) then raise exception 'Restore member before approval';end if;
 update public.bookshelf_profiles set approved_at=clock_timestamp(),approved_by=auth.uid() where user_id=p_user_id and approved_at is null returning * into result;
 if not found then select * into result from public.bookshelf_profiles where user_id=p_user_id;end if;
 return jsonb_build_object('user_id',result.user_id,'approved_at',result.approved_at,'approved_by',result.approved_by,'status','active','timestamp',bookshelf_private.registration_history(result.user_id));
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_archive_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin result:=public.bookshelf_block_member(p_user_id);return result||jsonb_build_object('status','archived','archived_at',result->'blocked_at');end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_attach_login_visitor(p_id uuid, p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) then raise exception 'Visitor required';end if;
 update bookshelf_private.login_challenges set visitor_user_id=p_user_id where id=p_id and consumed_at is null and visitor_user_id is null;
 if not found then raise exception 'Login unavailable';end if;
 perform bookshelf_private.append_registration_event(p_user_id,'telegram_login_started');
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_begin_login(p_id uuid, p_secret_hash text, p_ip_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if p_secret_hash !~ '^[0-9a-f]{64}$' or p_ip_hash !~ '^[0-9a-f]{64}$' then return false; end if;
perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_ip_hash, 0));
if (select count(*) from bookshelf_private.login_challenges where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes') >= 10 then return false; end if;
delete from bookshelf_private.login_challenges where expires_at < now() - interval '1 day';
insert into bookshelf_private.login_challenges(id, secret_hash, ip_hash) values(p_id, p_secret_hash, p_ip_hash);
return true;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_begin_requested_login(p_id uuid, p_secret_hash text, p_ip_hash text, p_method text, p_identity_hash text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_method not in ('username','phone') or p_identity_hash is null or p_identity_hash !~ '^[0-9a-f]{64}$' then return 'invalid'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('identity:'||p_identity_hash,0));
 if exists(select 1 from bookshelf_private.login_challenges where identity_hash=p_identity_hash and created_at>now()-interval '60 seconds') then return 'cooldown'; end if;
 if not public.bookshelf_begin_login(p_id,p_secret_hash,p_ip_hash) then return 'limited'; end if;
 update bookshelf_private.login_challenges set requested_method=p_method,identity_hash=p_identity_hash,delivery_status='pending' where id=p_id;
 return 'created';
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_bind_login(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare challenge bookshelf_private.login_challenges%rowtype;
begin
if p_telegram_id <= 0 or p_code_hash !~ '^[0-9a-f]{64}$' then return false; end if;
select * into challenge from bookshelf_private.login_challenges where id = p_id for update;
if not found or challenge.expires_at <= now() or challenge.consumed_at is not null or challenge.attempts >= 5 then return false; end if;
if challenge.telegram_id is not null and challenge.telegram_id <> p_telegram_id then return false; end if;
if challenge.sent_at > now() - interval '60 seconds' then return false; end if;
update bookshelf_private.login_challenges set telegram_id = p_telegram_id, username = left(p_username, 64), display_name = left(p_display_name, 120), code_hash = p_code_hash, sent_at = now(), expires_at = now() + interval '10 minutes' where id = p_id;
return true;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_bind_login(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare accepted boolean;
begin
 accepted:=public.bookshelf_bind_login(p_id,p_telegram_id,p_username,p_display_name,p_code_hash);
 if accepted then update bookshelf_private.login_challenges set telegram_first_name=left(p_first_name,120) where id=p_id; end if;
 return accepted;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_bind_login(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text, p_last_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare accepted boolean;
begin
 accepted:=public.bookshelf_bind_login(p_id,p_telegram_id,p_username,p_display_name,p_code_hash,p_first_name);
 if accepted then update bookshelf_private.login_challenges set telegram_last_name=left(p_last_name,120) where id=p_id;end if;
 return accepted;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_bind_requested_login(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_identity_hash text, p_code_hash text, p_contact boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c bookshelf_private.login_challenges%rowtype;
begin
 if p_telegram_id is null or p_telegram_id<=0 or p_code_hash is null or p_code_hash !~ '^[0-9a-f]{64}$' then return 'unavailable'; end if;
 select * into c from bookshelf_private.login_challenges where id=p_id for update;
 if not found or c.expires_at<=now() or c.consumed_at is not null or c.attempts>=5 then return 'unavailable'; end if;
 if c.requested_method is null then return 'legacy'; end if;
 if c.telegram_id is not null and c.telegram_id<>p_telegram_id then return 'mismatch'; end if;
 if c.sent_at is not null then return 'already_sent'; end if;
 if c.requested_method='username' then
  if p_contact or p_identity_hash is null or c.identity_hash is distinct from p_identity_hash then return 'mismatch'; end if;
 elsif not p_contact then
  update bookshelf_private.login_challenges set telegram_id=p_telegram_id,username=left(p_username,64),display_name=left(p_display_name,120),bound_at=now(),delivery_status='contact' where id=p_id;
  return 'contact';
 elsif c.telegram_id is distinct from p_telegram_id or c.delivery_status<>'contact' or p_identity_hash is null or c.identity_hash is distinct from p_identity_hash then return 'mismatch';
 end if;
 update bookshelf_private.login_challenges set telegram_id=p_telegram_id,username=left(p_username,64),display_name=left(p_display_name,120),bound_at=now(),code_hash=p_code_hash,sent_at=now(),delivery_status='sending' where id=p_id;
 return 'send';
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_block_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_blocks; removed_books integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if p_user_id=auth.uid() or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=p_user_id)
 then raise exception 'Administrator cannot be blocked' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id)
 then raise exception 'Participant not found';end if;
 insert into public.bookshelf_blocks(user_id,blocked_by) values(p_user_id,auth.uid()) on conflict(user_id) do nothing;
 if found then perform bookshelf_private.append_registration_event(p_user_id,'blocked');end if;
 update public."книги" set available=false where owner_user_id=p_user_id and available is distinct from false;
 get diagnostics removed_books=row_count;
 select * into result from public.bookshelf_blocks where user_id=p_user_id;
 return jsonb_build_object('user_id',result.user_id,'status','blocked','blocked_at',result.blocked_at,'removed_books',removed_books,'timestamp',bookshelf_private.registration_history(p_user_id));
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_book_likers(p_book_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_approved() then raise exception 'Member approval required' using errcode='42501';end if;
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'display_name',p.display_name,'avatar_path',p.avatar_path,'avatar_captured_at',p.avatar_captured_at) order by lower(p.display_name),p.user_id) from public.bookshelf_book_likes l join public.bookshelf_profiles p on p.user_id=l.user_id where l.book_id=p_book_id),'[]'::jsonb);
end; $function$;

create or replace function public.bookshelf_can_view_avatar(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (
 (storage.foldername(p_path))[1]=auth.uid()::text or public.bookshelf_is_admin() or
 (public.bookshelf_is_member() and exists(select 1 from public.bookshelf_profiles p
  join public.bookshelf_book_likes l on l.user_id=p.user_id
  where p.avatar_path=p_path and public.bookshelf_can_view_book(l.book_id))) or
 (public.bookshelf_is_approved() and exists(select 1 from public.bookshelf_profiles p
  where p.avatar_path=p_path and p.registration_completed_at is not null
  and (p.approved_at is not null or p.role='administrator') and not public.bookshelf_is_user_blocked(p.user_id)))
 );
$$;

CREATE OR REPLACE FUNCTION public.bookshelf_can_view_book(p_book_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_is_member() and exists(select 1 from public."книги" b where b.id=p_book_id and b.deleted_at is null and (public.bookshelf_is_admin() or b.owner_user_id=auth.uid() or (b.available and b.publication_status='published')));
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_catalog()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.custom_district,b.catalog_number,b.publication_status,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (public.bookshelf_is_admin() or b.owner_user_id=auth.uid() or (b.available and b.publication_status='published'))
 ) b),'[]'::jsonb);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_claim_location(p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare connected timestamptz;
begin
 update public.bookshelf_visitors set location_checked_at=now() where auth_user_id=p_user_id and location_checked_at is null returning first_visit into connected;
 return connected is not null and connected>=now()-interval '5 minutes';
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_complete_registration(p_name text, p_district_id text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 or not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') then raise exception 'Name and district required'; end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),district_id=p_district_id,registration_completed_at=now() where user_id=auth.uid() and registration_completed_at is null returning * into result;
 if result.user_id is null then select * into result from public.bookshelf_profiles where user_id=auth.uid(); end if;
 if result.user_id is null then raise exception 'Verified profile required' using errcode='42501'; end if;
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_complete_registration(p_name text, p_district_id text, p_custom_district text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() then raise exception 'Sign in required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and nullif(btrim(p_custom_district),'') is null) then raise exception 'Home district required';end if;
 update public.bookshelf_profiles set district_id=p_district_id,custom_district=case when p_district_id='99' then btrim(p_custom_district) end where user_id=auth.uid() and registration_completed_at is null;
 return public.bookshelf_complete_registration(p_name,p_district_id);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_consume_login(p_id uuid, p_secret_hash text, p_code_hash text)
 RETURNS TABLE(telegram_id bigint, username text, display_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare challenge bookshelf_private.login_challenges%rowtype;
begin
select * into challenge from bookshelf_private.login_challenges where id = p_id for update;
if not found or challenge.expires_at <= now() or challenge.consumed_at is not null or challenge.attempts >= 5 or challenge.secret_hash <> p_secret_hash then return; end if;
if challenge.code_hash is null or challenge.code_hash <> p_code_hash then
update bookshelf_private.login_challenges set attempts = attempts + 1 where id = p_id;
return;
end if;
update bookshelf_private.login_challenges set consumed_at = now() where id = p_id;
return query select challenge.telegram_id, challenge.username, challenge.display_name;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_consume_requested_login(p_id uuid, p_secret_hash text, p_code_hash text)
 RETURNS TABLE(telegram_id bigint, username text, display_name text, phone_identity_hash text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c bookshelf_private.login_challenges%rowtype;
begin
 select * into c from bookshelf_private.login_challenges where id=p_id for update;
 if not found or (c.requested_method is not null and c.delivery_status is distinct from 'sent') then return; end if;
 return query select a.telegram_id,a.username,a.display_name,case when c.requested_method='phone' then c.identity_hash else null::text end from public.bookshelf_consume_login(p_id,p_secret_hash,p_code_hash) a;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_delete_book(p_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 delete from public."книги" b where b.id=p_id and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin());
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_delete_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 target uuid; account_ids uuid[]; target_name text; actor_name text; deleted_books integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 select p.user_id into target from public.bookshelf_profiles p where p.user_id=p_user_id;
 if target is null then
  select coalesce(v.profile_user_id,v.auth_user_id) into target from public.bookshelf_visitors v where v.auth_user_id=p_user_id;
 end if;
 if target is null then raise exception 'Member not found' using errcode='P0002';end if;

 -- Keep linked visitor identities stable while the canonical profile is removed.
 perform p.user_id from public.bookshelf_profiles p where p.user_id=target for update;
 perform v.auth_user_id from public.bookshelf_visitors v
 where v.auth_user_id=target or v.profile_user_id=target order by v.auth_user_id for update;
 if not exists(select 1 from public.bookshelf_profiles p where p.user_id=target)
  and not exists(select 1 from public.bookshelf_visitors v where v.auth_user_id=target or v.profile_user_id=target)
 then raise exception 'Member not found' using errcode='P0002';end if;
 select array_agg(distinct id) into account_ids from (
  select target as id union all
  select v.auth_user_id from public.bookshelf_visitors v where v.auth_user_id=target or v.profile_user_id=target
 ) identities;
 if auth.uid()=any(account_ids)
  or exists(select 1 from public.bookshelf_admins a where a.user_id=any(account_ids))
  or exists(select 1 from public.bookshelf_profiles p join bookshelf_private.auth_settings s
   on s.singleton and s.admin_telegram_id=p.telegram_id where p.user_id=any(account_ids))
 then raise exception 'Administrator cannot be deleted' using errcode='42501';end if;

 select p.display_name into target_name from public.bookshelf_profiles p where p.user_id=target;
 select p.display_name into actor_name from public.bookshelf_profiles p where p.user_id=auth.uid();
 -- Delete books first: their owner FKs would otherwise SET NULL and leave orphan books.
 -- Like rows and counters cascade with each book. All publication states are included.
 delete from public."книги" b where b.owner_user_id=any(account_ids);
 get diagnostics deleted_books=row_count;
 -- Remove the profile before blocks cascade, so deletion does not log a restoration.
 delete from public.bookshelf_profiles p where p.user_id=any(account_ids);
 -- Auth cascades remove linked visitor rows, login challenges, identities and sessions.
 -- This is the account-deletion exception to the visitor history's append-only guard.
 delete from auth.users u where u.id=any(account_ids);
 insert into public.bookshelf_application_events(event_type,actor_user_id,actor_name,subject_id,subject_title)
 values('member_deleted',auth.uid(),coalesce(actor_name,'Система'),target,coalesce(target_name,'Посетитель'));
 return jsonb_build_object('user_id',target,'deleted',true,'deleted_books',deleted_books);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select not public.bookshelf_is_blocked() and exists(select 1 from public.bookshelf_admins a join public.bookshelf_profiles p on p.user_id=a.user_id join bookshelf_private.auth_settings s on s.singleton and s.admin_telegram_id=p.telegram_id where a.user_id=(select auth.uid()));
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_is_approved()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_is_member() and (public.bookshelf_is_admin() or exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and approved_at is not null));
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_is_blocked()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_is_user_blocked((select auth.uid()));
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_is_member()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select not public.bookshelf_is_blocked() and exists(select 1 from public.bookshelf_profiles where user_id=(select auth.uid()) and registration_completed_at is not null and district_id is not null);
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_is_user_blocked(p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.bookshelf_blocks b where b.user_id=p_user_id or b.user_id in(select profile_user_id from public.bookshelf_visitors where auth_user_id=p_user_id));
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_link_visit(p_visitor_id uuid, p_profile_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 update public.bookshelf_visitors v set profile_user_id=p.user_id from public.bookshelf_profiles p where v.auth_user_id=p_visitor_id and p.user_id=p_profile_id;
 if not found then raise exception 'Visitor or verified profile required';end if;
 perform bookshelf_private.append_registration_event(p_visitor_id,'telegram_verified');
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_list_books(p_mine boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id) from (
 select b.id,b.title,b.author,b.created_at,b.deleted_at,b.available,b.offer_type,b.owner_name,b.telegram_url,b.price,b.loan_term,b.district,b.language,b.owner_user_id,b.district_id,b.custom_district,b.catalog_number,b.publication_status,
 coalesce(c.likes_count,0) as likes_count,coalesce(c.revision,0) as likes_revision,exists(select 1 from public.bookshelf_book_likes l where l.book_id=b.id and l.user_id=auth.uid()) as liked_by_me
 from public."книги" b left join public.bookshelf_book_like_counts c on c.book_id=b.id where b.deleted_at is null and (case when p_mine then b.owner_user_id=auth.uid() else (public.bookshelf_is_admin() or (b.available and b.publication_status='published')) end)
 ) b),'[]'::jsonb);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_list_members(p_offset integer DEFAULT 0, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare all_members jsonb;
begin
 all_members:=public.bookshelf_all_members();
 return jsonb_build_object('total',all_members->'total','users',coalesce((select jsonb_agg(u.value order by u.ordinality) from(select * from jsonb_array_elements(all_members->'users') with ordinality limit least(greatest(p_limit,1),100) offset greatest(p_offset,0))u),'[]'::jsonb));
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_login_first_name(p_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select telegram_first_name from bookshelf_private.login_challenges where id=p_id and consumed_at is not null;
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_login_identity(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('first_name',telegram_first_name,'last_name',telegram_last_name) from bookshelf_private.login_challenges where id=p_id and consumed_at is not null;
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_mark_telegram_requested(p_id uuid, p_secret_hash text, p_user_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(select 1 from bookshelf_private.login_challenges where id=p_id and visitor_user_id=p_user_id and secret_hash=p_secret_hash and consumed_at is null and expires_at>now()) then return false;end if;
 perform bookshelf_private.append_registration_event(p_user_id,'telegram_requested');return true;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_member_books(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id desc) from (
 select b.id,b.title,b.author,b.district_id,b.custom_district,b.language,b.offer_type,b.price,b.loan_term,b.created_at,b.deleted_at,b.publication_status,coalesce(b.custom_district,d.title,b.district) district from public."книги" b left join public.bookshelf_districts d on d.id=b.district_id where b.owner_user_id=p_user_id
 )b),'[]'::jsonb);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_member_count()
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 return (select count(distinct coalesce(profile_user_id,auth_user_id)) from public.bookshelf_visitors);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_my_books()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.bookshelf_list_books(true); $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_pending_phone_login(p_telegram_id bigint)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select id from bookshelf_private.login_challenges where telegram_id=p_telegram_id and requested_method='phone' and delivery_status='contact' and consumed_at is null and expires_at>now() and attempts<5 order by bound_at desc limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_record_activity(p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid() and verified_at is not null) then raise exception 'Sign in required' using errcode='42501';end if;
 if p_status not in ('registration_opened','registration_cancelled','registration_submitted','signed_in','signed_out') then raise exception 'Invalid client activity';end if;
 perform bookshelf_private.append_registration_event(auth.uid(),p_status);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_record_login_delivery(p_id uuid, p_code_hash text, p_state text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_state not in ('sent','blocked','failed') then return; end if;
 update bookshelf_private.login_challenges set delivery_status=p_state,delivered_at=case when p_state='sent' then now() else null end,code_hash=case when p_state='sent' then code_hash else null end where id=p_id and code_hash=p_code_hash and delivery_status='sending';
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_record_login_event(p_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare visitor uuid;
begin
 select visitor_user_id into visitor from bookshelf_private.login_challenges where id=p_id;
 if visitor is not null then perform public.bookshelf_record_visit_event(visitor,p_status);end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_record_verified_login(p_user_id uuid, p_phone_hash text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_phone_hash is not null and p_phone_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid identity proof'; end if;
 update public.bookshelf_profiles set last_login_at=now(),phone_identity_hash=coalesce(p_phone_hash,phone_identity_hash) where user_id=p_user_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_record_visit_event(p_user_id uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if p_status not in ('telegram_code_sent','telegram_delivery_failed','verification_submitted','verification_failed') then raise exception 'Invalid server activity';end if;
 perform bookshelf_private.append_registration_event(p_user_id,p_status);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_register_telegram(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name,null,null);
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_register_telegram(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text)
 RETURNS uuid
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_register_telegram(p_user_id,p_telegram_id,p_username,p_display_name,p_first_name,null);
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_register_telegram(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text, p_last_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actual_id uuid; settings bookshelf_private.auth_settings%rowtype; initial_name text;
begin
 initial_name:=left(coalesce(nullif(btrim(p_display_name),''),nullif(btrim(concat_ws(' ',p_first_name,p_last_name)),''),'читатель'),120);
 insert into public.bookshelf_profiles as profile(user_id,telegram_id,username,display_name,telegram_first_name,telegram_last_name)
 values(p_user_id,p_telegram_id,p_username,initial_name,nullif(left(p_first_name,120),''),nullif(left(p_last_name,120),''))
 on conflict(telegram_id) do update set username=excluded.username,last_login_at=now(),
 telegram_first_name=coalesce(nullif(profile.telegram_first_name,''),excluded.telegram_first_name),
 telegram_last_name=case when nullif(profile.telegram_first_name,'') is null then excluded.telegram_last_name else profile.telegram_last_name end
 returning user_id into actual_id;
 select * into settings from bookshelf_private.auth_settings where singleton for update;
 if settings.admin_telegram_id=p_telegram_id then insert into public.bookshelf_admins(user_id) values(actual_id) on conflict do nothing;
 else delete from public.bookshelf_admins where user_id=actual_id;end if;
 return actual_id;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_requested_login_status(p_id uuid, p_secret_hash text)
 RETURNS TABLE(status text, retry_after integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select case when consumed_at is not null then 'used' when expires_at<=now() then 'expired' when attempts>=5 then 'locked' else coalesce(delivery_status,'pending') end,greatest(0,ceil(extract(epoch from (coalesce(sent_at,created_at)+interval '60 seconds'-now())))::integer) from bookshelf_private.login_challenges where id=p_id and secret_hash=p_secret_hash;
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_reset_event_districts()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare changed integer;remaining integer;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 -- Keep each home district stable while its books are updated, in a consistent order.
 perform p.user_id from public.bookshelf_profiles p
 where exists(select 1 from public."книги" b where b.owner_user_id=p.user_id and b.district_id='new-year-event' and b.deleted_at is null)
 order by p.user_id for share;
 update public."книги" b set district_id=p.district_id,
  custom_district=case when p.district_id='99' then p.custom_district else null end
 from public.bookshelf_profiles p
 where b.owner_user_id=p.user_id and b.district_id='new-year-event' and b.deleted_at is null
  and p.district_id is not null and p.district_id<>'new-year-event'
  and exists(select 1 from public.bookshelf_districts d where d.id=p.district_id and d.kind='district')
  and (p.district_id<>'99' or nullif(btrim(p.custom_district),'') is not null);
 get diagnostics changed=row_count;
 select count(*) into remaining from public."книги" where district_id='new-year-event' and deleted_at is null;
 return jsonb_build_object('updated',changed,'skipped',remaining);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_resolve_district(p_title text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or public.bookshelf_is_blocked() then raise exception 'Sign in required' using errcode='42501';end if;
 if char_length(btrim(p_title)) not between 1 and 120 or p_title is null then raise exception 'Custom district required';end if;
 update public.bookshelf_profiles set custom_district=btrim(p_title) where user_id=auth.uid();
 return '99';
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_restore_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.bookshelf_unblock_member(p_user_id); $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_save_book(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_custom_district text)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare old_book public."книги";member_owner_name text;member_telegram text;district_name text;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_offer_type='продам' and (p_price is null or p_price !~ '^[0-9]{1,3}$') then raise exception 'Price must contain one to three digits';end if;
 if p_author is not null and char_length(btrim(p_author))>160 then raise exception 'Author too long';end if;
 select title into district_name from public.bookshelf_districts where id=p_district_id;
 if district_name is null or (p_district_id='99' and custom_name is null) then raise exception 'District required';end if;
 select * into old_book from public."книги" where id=p_id;
 if found then
  if old_book.deleted_at is not null or (old_book.owner_user_id is distinct from auth.uid() and not public.bookshelf_is_admin()) then raise exception 'Owner required' using errcode='42501';end if;
  select display_name,telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles where user_id=old_book.owner_user_id;
 else select display_name,telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles where user_id=auth.uid();end if;
 if member_telegram is null then raise exception 'Set Telegram in profile first';end if;
 return query insert into public."книги" as b(id,title,author,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,custom_district,language,catalog_number)
 values(p_id,btrim(p_title),nullif(btrim(p_author),''),auth.uid(),member_owner_name,member_telegram,p_offer_type,p_price,p_loan_term,coalesce(custom_name,district_name),p_district_id,custom_name,p_language,coalesce(old_book.catalog_number,nextval('public.bookshelf_catalog_number_seq')))
 on conflict(id) do update set title=excluded.title,author=excluded.author,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district_id=excluded.district_id,custom_district=excluded.custom_district,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_save_location(p_user_id uuid, p_location jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 update public.bookshelf_visitors set first_location=jsonb_strip_nulls(jsonb_build_object('city',left(p_location->>'city',120),'region',left(p_location->>'region',120),'country',left(p_location->>'country',120))) where auth_user_id=p_user_id and location_checked_at is not null and first_location is null;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_set_book_like(p_book_id uuid, p_liked boolean)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$ select public.bookshelf_set_book_like(p_book_id,p_liked,null); $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_set_book_like(p_book_id uuid, p_liked boolean, p_comment text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not public.bookshelf_is_approved() then raise exception 'Member approval required' using errcode='42501';end if;
 if not public.bookshelf_can_view_book(p_book_id) then raise exception 'Book access required' using errcode='42501';end if;
 if p_liked is null then raise exception 'Like state required';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_book_id::text||auth.uid()::text,0));
 if p_liked then insert into public.bookshelf_book_likes(book_id,user_id) values(p_book_id,auth.uid()) on conflict do nothing;
 else delete from public.bookshelf_book_likes where book_id=p_book_id and user_id=auth.uid();end if;
 select jsonb_build_object('likes_count',coalesce(c.likes_count,0),'revision',coalesce(c.revision,0),'liked',exists(select 1 from public.bookshelf_book_likes l where l.book_id=p_book_id and l.user_id=auth.uid())) into result
 from(select p_book_id as book_id)b left join public.bookshelf_book_like_counts c using(book_id);
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_set_book_on_shelf(p_id uuid, p_available boolean)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_available is null then raise exception 'Shelf state required';end if;
 return query update public."книги" b set available=p_available where b.id=p_id and b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501';end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_touch_visit()
 RETURNS bookshelf_visitors
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_visitors; profile_id uuid;
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501';end if;
 select user_id into profile_id from public.bookshelf_profiles where user_id=auth.uid();
 if profile_id is null and coalesce((auth.jwt()->>'is_anonymous')::boolean,false) is false then raise exception 'Guest or club profile required' using errcode='42501';end if;
 insert into public.bookshelf_visitors(auth_user_id,profile_user_id) values(auth.uid(),profile_id) on conflict do nothing;
 perform bookshelf_private.append_registration_event(auth.uid(),'page_visit');
 select * into result from public.bookshelf_visitors where auth_user_id=auth.uid();return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_unblock_member(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare registration timestamptz; verified timestamptz; requested timestamptz;
begin
 if not public.bookshelf_is_admin() then raise exception 'Administrator required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_visitors where auth_user_id=p_user_id) and not exists(select 1 from public.bookshelf_profiles where user_id=p_user_id) then raise exception 'Participant not found';end if;
 delete from public.bookshelf_blocks where user_id=p_user_id;
 if found then perform bookshelf_private.append_registration_event(p_user_id,'unblocked');end if;
 select registration_completed_at,verified_at into registration,verified from public.bookshelf_profiles where user_id=p_user_id;
 select max((e->>'date')::timestamptz) into requested from jsonb_array_elements(bookshelf_private.registration_history(p_user_id)::jsonb)e where e->>'status'='telegram_requested';
 return jsonb_build_object('user_id',p_user_id,'blocked_at',null,'timestamp',bookshelf_private.registration_history(p_user_id),'status',case when registration is not null then 'registered' when verified is not null or requested is not null then 'telegram_started' else 'visitor' end);
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_update_contact(p_telegram_url text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_telegram_url is null or p_telegram_url !~ '^https://t\.me/[A-Za-z0-9_]{1,64}/?$' then raise exception 'Telegram link required'; end if;
 update public.bookshelf_profiles set telegram_url=p_telegram_url where user_id=auth.uid() returning * into result;
 if not found then raise exception 'Profile required' using errcode='42501'; end if;
 update public."книги" set telegram_url=p_telegram_url where owner_user_id=auth.uid() and deleted_at is null;
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_update_member_profile(p_name text, p_district_id text, p_custom_district text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'Name required';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and custom_name is null) then raise exception 'Home district required';end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),district_id=p_district_id,custom_district=custom_name where user_id=auth.uid() returning * into result;
 if not found then raise exception 'Profile required' using errcode='42501';end if;
 update public."книги" set owner_name=result.display_name,telegram_url=result.telegram_url,district_id=result.district_id,custom_district=result.custom_district where owner_user_id=auth.uid();
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_update_profile(p_name text, p_telegram_url text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_name is null or char_length(btrim(p_name)) not between 1 and 120 then raise exception 'Name required'; end if;
 if p_telegram_url is null or p_telegram_url !~ '^https://t\.me/[A-Za-z0-9_]{1,64}/?$' then raise exception 'Telegram link required'; end if;
 update public.bookshelf_profiles set display_name=btrim(p_name),telegram_url=p_telegram_url where user_id=auth.uid() returning * into result;
 if not found then raise exception 'Profile required' using errcode='42501'; end if;
 update public."книги" set owner_name=result.display_name,telegram_url=result.telegram_url where owner_user_id=auth.uid() and (owner_name is distinct from result.display_name or telegram_url is distinct from result.telegram_url);
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_update_profile(p_name text, p_telegram_url text, p_district_id text)
 RETURNS bookshelf_profiles
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select public.bookshelf_update_profile(p_name,p_telegram_url,p_district_id,case when p_district_id='99' then (select custom_district from public.bookshelf_profiles where user_id=auth.uid()) end);
$function$;

CREATE OR REPLACE FUNCTION public.bookshelf_update_profile(p_name text, p_telegram_url text, p_district_id text, p_custom_district text)
 RETURNS bookshelf_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result public.bookshelf_profiles;custom_name text:=case when p_district_id='99' then nullif(btrim(p_custom_district),'') end;
begin
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501';end if;
 if not exists(select 1 from public.bookshelf_districts where id=p_district_id and kind='district') or (p_district_id='99' and custom_name is null) then raise exception 'Home district required';end if;
 result:=public.bookshelf_update_profile(p_name,p_telegram_url);
 update public.bookshelf_profiles set district_id=p_district_id,custom_district=custom_name where user_id=auth.uid() returning * into result;
 update public."книги" set district_id=p_district_id,custom_district=custom_name where owner_user_id=auth.uid();
 return result;
end; $function$;

CREATE OR REPLACE FUNCTION public.bookshelf_visitor_owns_login(p_id uuid, p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from bookshelf_private.login_challenges where id=p_id and visitor_user_id=p_user_id);
$function$;

CREATE OR REPLACE FUNCTION public.claim_bookshelf_books(p_claims jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare entry jsonb; claimed integer := 0; changed integer;
begin
if auth.uid() is null or not exists(select 1 from public.bookshelf_profiles where user_id=auth.uid()) then raise exception 'Sign in required' using errcode='42501'; end if;
if jsonb_typeof(p_claims) <> 'array' or jsonb_array_length(p_claims) > 50 then return 0; end if;
for entry in select value from jsonb_array_elements(p_claims) loop
if (entry->>'id') ~ '^[0-9a-f-]{36}$' and (entry->>'key') ~ '^[0-9a-f]{64}$' then
update public."книги" set owner_user_id=auth.uid() where id=(entry->>'id')::uuid and owner_user_id is null and deleted_at is null and edit_key_hash=encode(sha256(convert_to(entry->>'key','UTF8')),'hex');
get diagnostics changed = row_count;
claimed := claimed + changed;
end if;
end loop;
return claimed;
end; $function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text)
 RETURNS SETOF "книги"
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select * from public.save_bookshelf_book(p_id, p_edit_key, p_title, p_owner_name,
    p_telegram_url, p_offer_type, p_price, p_loan_term, null::text);
$function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text)
 RETURNS SETOF "книги"
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  select * from public.save_bookshelf_book(p_id, p_edit_key, p_title, p_owner_name,
    p_telegram_url, p_offer_type, p_price, p_loan_term, p_district, null::text);
$function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  key_hash text;
begin
  if p_id is null or p_edit_key is null or p_edit_key !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid book edit key' using errcode = '42501';
  end if;
  if p_title is null or p_owner_name is null or p_telegram_url is null or p_offer_type is null then
    raise exception 'Required book details missing' using errcode = '23514';
  end if;
  key_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_edit_key, 'UTF8')), 'hex');
  return query
    insert into public."книги" as book
      (id, title, owner_name, telegram_url, offer_type, price, loan_term, edit_key_hash, district, language)
    values
      (p_id, p_title, p_owner_name, p_telegram_url, p_offer_type, p_price, p_loan_term, key_hash, p_district, p_language)
    on conflict (id) do update set
      title = excluded.title,
      owner_name = excluded.owner_name,
      telegram_url = excluded.telegram_url,
      offer_type = excluded.offer_type,
      price = excluded.price,
      loan_term = excluded.loan_term,
      district = coalesce(excluded.district, book.district),
      language = coalesce(excluded.language, book.language)
    where book.edit_key_hash = excluded.edit_key_hash and book.deleted_at is null
    returning book.*;
  if not found then
    raise exception 'This browser cannot edit this book' using errcode = '42501';
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book_for_member(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare member_owner_name text; district_name text; old_book public."книги"; member_telegram text;
begin
 if p_offer_type='продам' and (p_price is null or p_price !~ '^[0-9]{1,3}$') then raise exception 'Price must contain one to three digits';end if;
 if not public.bookshelf_is_member() then raise exception 'Club registration required' using errcode='42501'; end if;
 select title into district_name from public.bookshelf_districts where id=p_district_id;
 if district_name is null then raise exception 'District required'; end if;
 select * into old_book from public."книги" where id=p_id;
 if found then
  if old_book.deleted_at is not null or (old_book.owner_user_id is distinct from auth.uid() and not public.bookshelf_is_admin()) then raise exception 'Owner required' using errcode='42501'; end if;
  select p.display_name,p.telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles p where p.user_id=old_book.owner_user_id;
  member_owner_name:=coalesce(member_owner_name,old_book.owner_name);
  member_telegram:=coalesce(member_telegram,old_book.telegram_url);
 else select p.display_name,p.telegram_url into member_owner_name,member_telegram from public.bookshelf_profiles p where p.user_id=auth.uid(); end if;
 if member_telegram is null then raise exception 'Set Telegram in profile first'; end if;
 return query insert into public."книги" as b(id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,district_id,language,catalog_number)
 values(p_id,btrim(p_title),auth.uid(),member_owner_name,member_telegram,p_offer_type,p_price,p_loan_term,district_name,p_district_id,p_language,coalesce(old_book.catalog_number,nextval('public.bookshelf_catalog_number_seq')))
 on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,district_id=excluded.district_id,language=excluded.language
 where b.deleted_at is null and (b.owner_user_id=auth.uid() or public.bookshelf_is_admin()) returning b.*;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
end; $function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book_for_member(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare saved public."книги";
begin
 if p_author is not null and char_length(btrim(p_author))>160 then raise exception 'Author too long';end if;
 select * into saved from public.save_bookshelf_book_for_member(p_id,p_title,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district_id,p_language);
 if saved.id is null then raise exception 'Book not saved';end if;
 return query update public."книги" b set author=nullif(btrim(p_author),'') where b.id=saved.id returning b.*;
end; $function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book_for_member(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_owner_name text)
 RETURNS SETOF "книги"
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select * from public.save_bookshelf_book_for_member(p_id,p_title,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district_id,p_language,p_author);
$function$;

CREATE OR REPLACE FUNCTION public.save_bookshelf_book_for_user(p_id uuid, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text)
 RETURNS SETOF "книги"
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
if auth.uid() is null then raise exception 'Sign in required' using errcode='42501'; end if;
return query insert into public."книги" as book (id,title,owner_user_id,owner_name,telegram_url,offer_type,price,loan_term,district,language) values(p_id,p_title,auth.uid(),p_owner_name,p_telegram_url,p_offer_type,p_price,p_loan_term,p_district,p_language) on conflict(id) do update set title=excluded.title,owner_name=excluded.owner_name,telegram_url=excluded.telegram_url,offer_type=excluded.offer_type,price=excluded.price,loan_term=excluded.loan_term,district=excluded.district,language=excluded.language where book.deleted_at is null returning book.*;
end; $function$;

create or replace function public.bookshelf_participants() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bookshelf_is_approved() then raise exception 'Approved membership required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
  'user_id',p.user_id,'display_name',p.display_name,'telegram_username',p.telegram_username,
  'telegram_url',p.telegram_url,'district_id',p.district_id,'custom_district',p.custom_district,
  'avatar_path',p.avatar_path,'avatar_captured_at',p.avatar_captured_at)
  order by lower(p.display_name),p.user_id)
 from public.bookshelf_profiles p where p.registration_completed_at is not null
 and (p.approved_at is not null or p.role='administrator') and not public.bookshelf_is_user_blocked(p.user_id)), '[]'::jsonb);
end; $$;

CREATE INDEX bookshelf_visitors_profile ON public.bookshelf_visitors USING btree (profile_user_id);

CREATE INDEX login_challenges_ip_time ON bookshelf_private.login_challenges USING btree (ip_hash, created_at);

CREATE INDEX books_owner_user_id ON public."книги" USING btree (owner_user_id);

CREATE INDEX bookshelf_visitors_first_visit ON public.bookshelf_visitors USING btree (first_visit);

CREATE INDEX bookshelf_application_events_recent ON public.bookshelf_application_events USING btree (id DESC);

CREATE INDEX login_challenges_identity_time ON bookshelf_private.login_challenges USING btree (identity_hash, created_at);

CREATE INDEX bookshelf_published_recent ON public."книги" USING btree (publication_status, created_at DESC) WHERE ((deleted_at IS NULL) AND available);

CREATE INDEX bookshelf_book_likes_user_idx ON public.bookshelf_book_likes USING btree (user_id, book_id);

CREATE INDEX login_challenges_pending_contact ON bookshelf_private.login_challenges USING btree (telegram_id, bound_at DESC) WHERE ((requested_method = 'phone'::text) AND (delivery_status = 'contact'::text));

CREATE INDEX books_district_id ON public."книги" USING btree (district_id);

CREATE INDEX bookshelf_profiles_district ON public.bookshelf_profiles USING btree (district_id);

CREATE TRIGGER bookshelf_guard_member_approval BEFORE INSERT OR UPDATE ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.guard_member_approval();

CREATE TRIGGER bookshelf_set_book_publication BEFORE INSERT OR UPDATE ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.set_book_publication();

CREATE TRIGGER bookshelf_publish_approved_books AFTER UPDATE OF approved_at ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.publish_approved_books();

CREATE TRIGGER bookshelf_log_book_activity AFTER INSERT OR DELETE OR UPDATE OF deleted_at, publication_status ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.log_application_activity();

CREATE TRIGGER bookshelf_signal_profile_removal AFTER DELETE ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.signal_account_access();

CREATE TRIGGER bookshelf_signal_archive AFTER INSERT OR DELETE ON bookshelf_blocks FOR EACH ROW EXECUTE FUNCTION bookshelf_private.signal_account_access();

CREATE TRIGGER bookshelf_profile_contact BEFORE INSERT OR UPDATE OF username ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.initialize_profile_contact();

CREATE TRIGGER bookshelf_owner_admin BEFORE INSERT OR UPDATE ON bookshelf_admins FOR EACH ROW EXECUTE FUNCTION bookshelf_private.enforce_owner_admin();

CREATE TRIGGER bookshelf_record_profile_stage AFTER INSERT OR UPDATE OF registration_completed_at ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.record_profile_stage();

CREATE TRIGGER bookshelf_deny_blocked_profile BEFORE INSERT OR UPDATE ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.deny_blocked_writes();

CREATE TRIGGER bookshelf_deny_blocked_book BEFORE INSERT OR UPDATE ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.deny_blocked_writes();

CREATE TRIGGER bookshelf_log_member_activity AFTER INSERT OR UPDATE OF approved_at ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.log_application_activity();

CREATE TRIGGER bookshelf_protect_activity_log BEFORE INSERT OR UPDATE ON bookshelf_visitors FOR EACH ROW EXECUTE FUNCTION bookshelf_private.protect_activity_log();

CREATE TRIGGER bookshelf_protect_activity_delete BEFORE DELETE ON bookshelf_visitors FOR EACH ROW EXECUTE FUNCTION bookshelf_private.protect_activity_delete();

CREATE TRIGGER bookshelf_preserve_telegram_identity BEFORE UPDATE OF telegram_first_name, telegram_last_name ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.preserve_telegram_identity();

CREATE TRIGGER bookshelf_book_profile_owner_name BEFORE INSERT OR UPDATE OF owner_name, owner_user_id ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.book_profile_owner_name();

CREATE TRIGGER bookshelf_catalog_revision_changed AFTER INSERT OR DELETE OR UPDATE ON "книги" FOR EACH STATEMENT EXECUTE FUNCTION bookshelf_private.bump_catalog_revision();

CREATE TRIGGER bookshelf_book_like_count_changed AFTER INSERT OR DELETE ON bookshelf_book_likes FOR EACH ROW EXECUTE FUNCTION bookshelf_private.update_book_like_count();

CREATE TRIGGER bookshelf_set_book_district_title BEFORE INSERT OR UPDATE OF district_id, district, custom_district ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.set_book_district_title();

CREATE TRIGGER bookshelf_preserve_avatar BEFORE INSERT OR UPDATE OF avatar_path, avatar_captured_at ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.preserve_avatar();

CREATE TRIGGER bookshelf_log_archive_activity AFTER INSERT ON bookshelf_blocks FOR EACH ROW EXECUTE FUNCTION bookshelf_private.log_application_activity();

CREATE TRIGGER bookshelf_freeze_telegram_account BEFORE INSERT OR UPDATE OF username, telegram_username, telegram_url ON bookshelf_profiles FOR EACH ROW EXECUTE FUNCTION bookshelf_private.freeze_telegram_account();

CREATE TRIGGER bookshelf_book_profile_contact BEFORE INSERT OR UPDATE OF telegram_url, owner_user_id ON "книги" FOR EACH ROW EXECUTE FUNCTION bookshelf_private.book_profile_contact();

CREATE TRIGGER bookshelf_log_restore_activity AFTER DELETE ON bookshelf_blocks FOR EACH ROW EXECUTE FUNCTION bookshelf_private.log_member_restore();

CREATE TRIGGER bookshelf_record_initial_visit AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION bookshelf_private.record_initial_visit();

alter table "bookshelf_private"."auth_settings" enable row level security;

revoke all on table "bookshelf_private"."auth_settings" from public, anon, authenticated;

alter table "bookshelf_private"."login_challenges" enable row level security;

revoke all on table "bookshelf_private"."login_challenges" from public, anon, authenticated;

alter table "public"."bookshelf_access_signals" enable row level security;

revoke all on table "public"."bookshelf_access_signals" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_access_signals" to "service_role";

grant REFERENCES on table "public"."bookshelf_access_signals" to "service_role";

grant TRIGGER on table "public"."bookshelf_access_signals" to "service_role";

grant MAINTAIN on table "public"."bookshelf_access_signals" to "service_role";

grant SELECT on table "public"."bookshelf_access_signals" to "authenticated";

alter table "public"."bookshelf_admins" enable row level security;

revoke all on table "public"."bookshelf_admins" from public, anon, authenticated;

grant INSERT on table "public"."bookshelf_admins" to "service_role";

grant SELECT on table "public"."bookshelf_admins" to "service_role";

grant UPDATE on table "public"."bookshelf_admins" to "service_role";

grant DELETE on table "public"."bookshelf_admins" to "service_role";

grant TRUNCATE on table "public"."bookshelf_admins" to "service_role";

grant REFERENCES on table "public"."bookshelf_admins" to "service_role";

grant TRIGGER on table "public"."bookshelf_admins" to "service_role";

grant MAINTAIN on table "public"."bookshelf_admins" to "service_role";

alter table "public"."bookshelf_application_events" enable row level security;

revoke all on table "public"."bookshelf_application_events" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_application_events" to "service_role";

grant REFERENCES on table "public"."bookshelf_application_events" to "service_role";

grant TRIGGER on table "public"."bookshelf_application_events" to "service_role";

grant MAINTAIN on table "public"."bookshelf_application_events" to "service_role";

grant SELECT on table "public"."bookshelf_application_events" to "authenticated";

alter table "public"."bookshelf_blocks" enable row level security;

revoke all on table "public"."bookshelf_blocks" from public, anon, authenticated;

grant INSERT on table "public"."bookshelf_blocks" to "service_role";

grant SELECT on table "public"."bookshelf_blocks" to "service_role";

grant UPDATE on table "public"."bookshelf_blocks" to "service_role";

grant DELETE on table "public"."bookshelf_blocks" to "service_role";

grant TRUNCATE on table "public"."bookshelf_blocks" to "service_role";

grant REFERENCES on table "public"."bookshelf_blocks" to "service_role";

grant TRIGGER on table "public"."bookshelf_blocks" to "service_role";

grant MAINTAIN on table "public"."bookshelf_blocks" to "service_role";

grant SELECT on table "public"."bookshelf_blocks" to "authenticated";

alter table "public"."bookshelf_book_like_counts" enable row level security;

revoke all on table "public"."bookshelf_book_like_counts" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_book_like_counts" to "service_role";

grant REFERENCES on table "public"."bookshelf_book_like_counts" to "service_role";

grant TRIGGER on table "public"."bookshelf_book_like_counts" to "service_role";

grant MAINTAIN on table "public"."bookshelf_book_like_counts" to "service_role";

grant SELECT on table "public"."bookshelf_book_like_counts" to "authenticated";

alter table "public"."bookshelf_book_likes" enable row level security;

revoke all on table "public"."bookshelf_book_likes" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_book_likes" to "service_role";

grant REFERENCES on table "public"."bookshelf_book_likes" to "service_role";

grant TRIGGER on table "public"."bookshelf_book_likes" to "service_role";

grant MAINTAIN on table "public"."bookshelf_book_likes" to "service_role";

grant SELECT on table "public"."bookshelf_book_likes" to "authenticated";

alter table "public"."bookshelf_catalog_revision" enable row level security;

revoke all on table "public"."bookshelf_catalog_revision" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_catalog_revision" to "service_role";

grant REFERENCES on table "public"."bookshelf_catalog_revision" to "service_role";

grant TRIGGER on table "public"."bookshelf_catalog_revision" to "service_role";

grant MAINTAIN on table "public"."bookshelf_catalog_revision" to "service_role";

grant SELECT on table "public"."bookshelf_catalog_revision" to "authenticated";

alter table "public"."bookshelf_conditions" enable row level security;

revoke all on table "public"."bookshelf_conditions" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_conditions" to "service_role";

grant REFERENCES on table "public"."bookshelf_conditions" to "service_role";

grant TRIGGER on table "public"."bookshelf_conditions" to "service_role";

grant MAINTAIN on table "public"."bookshelf_conditions" to "service_role";

grant SELECT on table "public"."bookshelf_conditions" to "authenticated";

alter table "public"."bookshelf_languages" enable row level security;

revoke all on table "public"."bookshelf_languages" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_languages" to "service_role";

grant REFERENCES on table "public"."bookshelf_languages" to "service_role";

grant TRIGGER on table "public"."bookshelf_languages" to "service_role";

grant MAINTAIN on table "public"."bookshelf_languages" to "service_role";

grant SELECT on table "public"."bookshelf_languages" to "authenticated";

alter table "public"."bookshelf_profiles" enable row level security;

revoke all on table "public"."bookshelf_profiles" from public, anon, authenticated;

grant INSERT on table "public"."bookshelf_profiles" to "service_role";

grant SELECT on table "public"."bookshelf_profiles" to "service_role";

grant UPDATE on table "public"."bookshelf_profiles" to "service_role";

grant DELETE on table "public"."bookshelf_profiles" to "service_role";

grant TRUNCATE on table "public"."bookshelf_profiles" to "service_role";

grant REFERENCES on table "public"."bookshelf_profiles" to "service_role";

grant TRIGGER on table "public"."bookshelf_profiles" to "service_role";

grant MAINTAIN on table "public"."bookshelf_profiles" to "service_role";

grant SELECT on table "public"."bookshelf_profiles" to "authenticated";

alter table "public"."bookshelf_visitors" enable row level security;

revoke all on table "public"."bookshelf_visitors" from public, anon, authenticated;

grant TRUNCATE on table "public"."bookshelf_visitors" to "service_role";

grant REFERENCES on table "public"."bookshelf_visitors" to "service_role";

grant TRIGGER on table "public"."bookshelf_visitors" to "service_role";

grant MAINTAIN on table "public"."bookshelf_visitors" to "service_role";

grant SELECT on table "public"."bookshelf_visitors" to "authenticated";

alter table "public"."sessions" enable row level security;

revoke all on table "public"."sessions" from public, anon, authenticated;

grant INSERT on table "public"."sessions" to "anon";

grant SELECT on table "public"."sessions" to "anon";

grant TRUNCATE on table "public"."sessions" to "anon";

grant REFERENCES on table "public"."sessions" to "anon";

grant TRIGGER on table "public"."sessions" to "anon";

grant MAINTAIN on table "public"."sessions" to "anon";

grant INSERT on table "public"."sessions" to "authenticated";

grant SELECT on table "public"."sessions" to "authenticated";

grant TRUNCATE on table "public"."sessions" to "authenticated";

grant REFERENCES on table "public"."sessions" to "authenticated";

grant TRIGGER on table "public"."sessions" to "authenticated";

grant MAINTAIN on table "public"."sessions" to "authenticated";

grant TRUNCATE on table "public"."sessions" to "service_role";

grant REFERENCES on table "public"."sessions" to "service_role";

grant TRIGGER on table "public"."sessions" to "service_role";

grant MAINTAIN on table "public"."sessions" to "service_role";

alter table "public"."книги" enable row level security;

revoke all on table "public"."книги" from public, anon, authenticated;

grant TRUNCATE on table "public"."книги" to "service_role";

grant REFERENCES on table "public"."книги" to "service_role";

grant TRIGGER on table "public"."книги" to "service_role";

grant MAINTAIN on table "public"."книги" to "service_role";

grant SELECT on table "public"."книги" to "authenticated";

revoke all on function "bookshelf_private"."append_registration_event"(p_user_id uuid, p_status text) from public, anon, authenticated;

revoke all on function "bookshelf_private"."book_profile_contact"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."book_profile_owner_name"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."bump_catalog_revision"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."deny_blocked_writes"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."enforce_owner_admin"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."freeze_telegram_account"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."guard_member_approval"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."initialize_profile_contact"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."log_application_activity"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."log_member_restore"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."members_before_approval"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."mirror_district_title"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."preserve_avatar"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."preserve_telegram_identity"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."protect_activity_delete"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."protect_activity_log"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."publish_approved_books"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."record_initial_visit"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."record_profile_stage"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."registration_history"(p_user_id uuid) from public, anon, authenticated;

revoke all on function "bookshelf_private"."set_book_district_title"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."set_book_publication"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."signal_account_access"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."sync_district_title"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."update_book_like_count"() from public, anon, authenticated;

revoke all on function "bookshelf_private"."valid_activity_log"(value text) from public, anon, authenticated;

revoke all on function "public"."bookshelf_access_state"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_access_state"() to "authenticated";

revoke all on function "public"."bookshelf_all_books"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_all_books"() to "authenticated";

revoke all on function "public"."bookshelf_all_members"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_all_members"() to "authenticated";

revoke all on function "public"."bookshelf_application_activity"(p_before_id bigint) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_application_activity"(p_before_id bigint) to "authenticated";

revoke all on function "public"."bookshelf_approve_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_approve_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_archive_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_archive_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_attach_login_visitor"(p_id uuid, p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_attach_login_visitor"(p_id uuid, p_user_id uuid) to "service_role";

revoke all on function "public"."bookshelf_begin_login"(p_id uuid, p_secret_hash text, p_ip_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_begin_login"(p_id uuid, p_secret_hash text, p_ip_hash text) to "service_role";

revoke all on function "public"."bookshelf_begin_requested_login"(p_id uuid, p_secret_hash text, p_ip_hash text, p_method text, p_identity_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_begin_requested_login"(p_id uuid, p_secret_hash text, p_ip_hash text, p_method text, p_identity_hash text) to "service_role";

revoke all on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text) to "service_role";

revoke all on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text) to "service_role";

revoke all on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text, p_last_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_bind_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_code_hash text, p_first_name text, p_last_name text) to "service_role";

revoke all on function "public"."bookshelf_bind_requested_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_identity_hash text, p_code_hash text, p_contact boolean) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_bind_requested_login"(p_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_identity_hash text, p_code_hash text, p_contact boolean) to "service_role";

revoke all on function "public"."bookshelf_block_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_block_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_book_likers"(p_book_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_book_likers"(p_book_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_can_view_avatar"(p_path text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_can_view_avatar"(p_path text) to "authenticated";

revoke all on function "public"."bookshelf_can_view_book"(p_book_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_can_view_book"(p_book_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_catalog"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_catalog"() to "authenticated";

revoke all on function "public"."bookshelf_claim_location"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_claim_location"(p_user_id uuid) to "service_role";

revoke all on function "public"."bookshelf_complete_registration"(p_name text, p_district_id text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_complete_registration"(p_name text, p_district_id text) to "authenticated";

revoke all on function "public"."bookshelf_complete_registration"(p_name text, p_district_id text, p_custom_district text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_complete_registration"(p_name text, p_district_id text, p_custom_district text) to "authenticated";

revoke all on function "public"."bookshelf_consume_login"(p_id uuid, p_secret_hash text, p_code_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_consume_login"(p_id uuid, p_secret_hash text, p_code_hash text) to "service_role";

revoke all on function "public"."bookshelf_consume_requested_login"(p_id uuid, p_secret_hash text, p_code_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_consume_requested_login"(p_id uuid, p_secret_hash text, p_code_hash text) to "service_role";

revoke all on function "public"."bookshelf_delete_book"(p_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_delete_book"(p_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_delete_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_delete_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_is_admin"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_is_admin"() to "authenticated";

revoke all on function "public"."bookshelf_is_approved"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_is_approved"() to "authenticated";

revoke all on function "public"."bookshelf_is_blocked"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_is_blocked"() to "authenticated";

revoke all on function "public"."bookshelf_is_member"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_is_member"() to "authenticated";

revoke all on function "public"."bookshelf_is_user_blocked"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_is_user_blocked"(p_user_id uuid) to "service_role";

revoke all on function "public"."bookshelf_link_visit"(p_visitor_id uuid, p_profile_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_link_visit"(p_visitor_id uuid, p_profile_id uuid) to "service_role";

revoke all on function "public"."bookshelf_list_books"(p_mine boolean) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_list_books"(p_mine boolean) to "authenticated";

revoke all on function "public"."bookshelf_list_members"(p_offset integer, p_limit integer) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_list_members"(p_offset integer, p_limit integer) to "authenticated";

revoke all on function "public"."bookshelf_login_first_name"(p_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_login_first_name"(p_id uuid) to "service_role";

revoke all on function "public"."bookshelf_login_identity"(p_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_login_identity"(p_id uuid) to "service_role";

revoke all on function "public"."bookshelf_mark_telegram_requested"(p_id uuid, p_secret_hash text, p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_mark_telegram_requested"(p_id uuid, p_secret_hash text, p_user_id uuid) to "service_role";

revoke all on function "public"."bookshelf_member_books"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_member_books"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_member_count"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_member_count"() to "authenticated";

revoke all on function "public"."bookshelf_my_books"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_my_books"() to "authenticated";

revoke all on function "public"."bookshelf_pending_phone_login"(p_telegram_id bigint) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_pending_phone_login"(p_telegram_id bigint) to "service_role";

revoke all on function "public"."bookshelf_record_activity"(p_status text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_record_activity"(p_status text) to "authenticated";

revoke all on function "public"."bookshelf_record_login_delivery"(p_id uuid, p_code_hash text, p_state text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_record_login_delivery"(p_id uuid, p_code_hash text, p_state text) to "service_role";

revoke all on function "public"."bookshelf_record_login_event"(p_id uuid, p_status text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_record_login_event"(p_id uuid, p_status text) to "service_role";

revoke all on function "public"."bookshelf_record_verified_login"(p_user_id uuid, p_phone_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_record_verified_login"(p_user_id uuid, p_phone_hash text) to "service_role";

revoke all on function "public"."bookshelf_record_visit_event"(p_user_id uuid, p_status text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_record_visit_event"(p_user_id uuid, p_status text) to "service_role";

revoke all on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text) to "service_role";

revoke all on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text) to "service_role";

revoke all on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text, p_last_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_register_telegram"(p_user_id uuid, p_telegram_id bigint, p_username text, p_display_name text, p_first_name text, p_last_name text) to "service_role";

revoke all on function "public"."bookshelf_requested_login_status"(p_id uuid, p_secret_hash text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_requested_login_status"(p_id uuid, p_secret_hash text) to "service_role";

revoke all on function "public"."bookshelf_reset_event_districts"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_reset_event_districts"() to "authenticated";

revoke all on function "public"."bookshelf_resolve_district"(p_title text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_resolve_district"(p_title text) to "authenticated";

revoke all on function "public"."bookshelf_restore_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_restore_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_save_book"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_custom_district text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_save_book"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_custom_district text) to "authenticated";

revoke all on function "public"."bookshelf_save_location"(p_user_id uuid, p_location jsonb) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_save_location"(p_user_id uuid, p_location jsonb) to "service_role";

revoke all on function "public"."bookshelf_set_book_like"(p_book_id uuid, p_liked boolean) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_set_book_like"(p_book_id uuid, p_liked boolean) to "authenticated";

revoke all on function "public"."bookshelf_set_book_like"(p_book_id uuid, p_liked boolean, p_comment text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_set_book_like"(p_book_id uuid, p_liked boolean, p_comment text) to "authenticated";

revoke all on function "public"."bookshelf_set_book_on_shelf"(p_id uuid, p_available boolean) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_set_book_on_shelf"(p_id uuid, p_available boolean) to "authenticated";

revoke all on function "public"."bookshelf_touch_visit"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_touch_visit"() to "authenticated";

revoke all on function "public"."bookshelf_unblock_member"(p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_unblock_member"(p_user_id uuid) to "authenticated";

revoke all on function "public"."bookshelf_update_contact"(p_telegram_url text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_update_contact"(p_telegram_url text) to "authenticated";

revoke all on function "public"."bookshelf_update_member_profile"(p_name text, p_district_id text, p_custom_district text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_update_member_profile"(p_name text, p_district_id text, p_custom_district text) to "authenticated";

revoke all on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text) to "authenticated";

revoke all on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text, p_district_id text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text, p_district_id text) to "authenticated";

revoke all on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text, p_district_id text, p_custom_district text) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_update_profile"(p_name text, p_telegram_url text, p_district_id text, p_custom_district text) to "authenticated";

revoke all on function "public"."bookshelf_visitor_owns_login"(p_id uuid, p_user_id uuid) from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_visitor_owns_login"(p_id uuid, p_user_id uuid) to "service_role";

revoke all on function "public"."claim_bookshelf_books"(p_claims jsonb) from public, anon, authenticated;

grant EXECUTE on function "public"."claim_bookshelf_books"(p_claims jsonb) to "authenticated";

revoke all on function "public"."save_bookshelf_book"(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text) from public, anon, authenticated;

revoke all on function "public"."save_bookshelf_book"(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text) from public, anon, authenticated;

revoke all on function "public"."save_bookshelf_book"(p_id uuid, p_edit_key text, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text) from public, anon, authenticated;

revoke all on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text) from public, anon, authenticated;

grant EXECUTE on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text) to "authenticated";

revoke all on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text) from public, anon, authenticated;

grant EXECUTE on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text) to "authenticated";

revoke all on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_owner_name text) from public, anon, authenticated;

grant EXECUTE on function "public"."save_bookshelf_book_for_member"(p_id uuid, p_title text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district_id text, p_language text, p_author text, p_owner_name text) to "authenticated";

revoke all on function "public"."save_bookshelf_book_for_user"(p_id uuid, p_title text, p_owner_name text, p_telegram_url text, p_offer_type text, p_price text, p_loan_term text, p_district text, p_language text) from public, anon, authenticated;

revoke all on function "public"."bookshelf_participants"() from public, anon, authenticated;

grant EXECUTE on function "public"."bookshelf_participants"() to "authenticated";

create policy "sessions_insert" on "public"."sessions" as PERMISSIVE for INSERT to "anon", "authenticated" with check (true);

create policy "sessions_select" on "public"."sessions" as PERMISSIVE for SELECT to "anon", "authenticated" using (true);

create policy "sessions_update" on "public"."sessions" as PERMISSIVE for UPDATE to "anon", "authenticated" using ((closed_at IS NULL)) with check (((verified_at IS NOT NULL) OR (closed_at IS NOT NULL)));

create policy "bookshelf_avatar_delete_guard" on "storage"."objects" as RESTRICTIVE for DELETE to "anon", "authenticated" using ((bucket_id <> 'bookshelf-avatars'::text));

create policy "Read own verified Telegram profile" on "public"."bookshelf_profiles" as PERMISSIVE for SELECT to "authenticated" using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "Verified readers create their own books" on "public"."книги" as PERMISSIVE for INSERT to "authenticated" with check (((owner_user_id = ( SELECT auth.uid() AS uid)) AND (deleted_at IS NULL) AND ( SELECT bookshelf_is_member() AS bookshelf_is_member)));

create policy "Only creator or admin can change books" on "public"."книги" as PERMISSIVE for UPDATE to "authenticated" using ((( SELECT bookshelf_is_member() AS bookshelf_is_member) AND ((owner_user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT bookshelf_is_admin() AS bookshelf_is_admin)))) with check ((( SELECT bookshelf_is_member() AS bookshelf_is_member) AND ((owner_user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT bookshelf_is_admin() AS bookshelf_is_admin))));

create policy "Visitors read their own state" on "public"."bookshelf_visitors" as PERMISSIVE for SELECT to "authenticated" using ((auth_user_id = ( SELECT auth.uid() AS uid)));

create policy "Read own block state" on "public"."bookshelf_blocks" as PERMISSIVE for SELECT to "authenticated" using ((user_id = ( SELECT auth.uid() AS uid)));

create policy "bookshelf_languages_read" on "public"."bookshelf_languages" as PERMISSIVE for SELECT to "authenticated" using (true);

create policy "bookshelf_conditions_read" on "public"."bookshelf_conditions" as PERMISSIVE for SELECT to "authenticated" using (true);

create policy "Verified readers can view books" on "public"."книги" as PERMISSIVE for SELECT to "authenticated" using ((( SELECT bookshelf_is_member() AS bookshelf_is_member) AND ((available AND (deleted_at IS NULL)) OR (owner_user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT bookshelf_is_admin() AS bookshelf_is_admin))));

create policy "bookshelf_avatar_update_guard" on "storage"."objects" as RESTRICTIVE for UPDATE to "anon", "authenticated" using ((bucket_id <> 'bookshelf-avatars'::text)) with check ((bucket_id <> 'bookshelf-avatars'::text));

create policy "bookshelf_catalog_revision_read" on "public"."bookshelf_catalog_revision" as PERMISSIVE for SELECT to "authenticated" using (( SELECT bookshelf_is_member() AS bookshelf_is_member));

create policy "bookshelf_book_likes_read" on "public"."bookshelf_book_likes" as PERMISSIVE for SELECT to "authenticated" using (bookshelf_can_view_book(book_id));

create policy "bookshelf_book_like_counts_read" on "public"."bookshelf_book_like_counts" as PERMISSIVE for SELECT to "authenticated" using (bookshelf_can_view_book(book_id));

create policy "bookshelf_application_events_read" on "public"."bookshelf_application_events" as PERMISSIVE for SELECT to "authenticated" using (( SELECT bookshelf_is_member() AS bookshelf_is_member));

create policy "bookshelf_avatar_anonymous_read_guard" on "storage"."objects" as RESTRICTIVE for SELECT to "anon" using ((bucket_id <> 'bookshelf-avatars'::text));

create policy "bookshelf_avatar_insert_guard" on "storage"."objects" as RESTRICTIVE for INSERT to "anon", "authenticated" with check ((bucket_id <> 'bookshelf-avatars'::text));

create policy "bookshelf_avatar_read" on "storage"."objects" as PERMISSIVE for SELECT to "authenticated" using (((bucket_id = 'bookshelf-avatars'::text) AND bookshelf_can_view_avatar(name)));

create policy "bookshelf_avatar_authenticated_read_guard" on "storage"."objects" as RESTRICTIVE for SELECT to "authenticated" using (((bucket_id <> 'bookshelf-avatars'::text) OR bookshelf_can_view_avatar(name)));

create policy "bookshelf_publication_visibility" on "public"."книги" as RESTRICTIVE for SELECT to "authenticated" using (((publication_status = 'published'::text) OR (owner_user_id = auth.uid()) OR bookshelf_is_admin()));

create policy "bookshelf_own_access_signal" on "public"."bookshelf_access_signals" as PERMISSIVE for SELECT to "authenticated" using ((user_id = ( SELECT auth.uid() AS uid)));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('bookshelf-avatars','bookshelf-avatars',false,2097152,ARRAY['image/jpeg','image/png','image/webp']::text[]) on conflict(id) do nothing;

insert into public.bookshelf_catalog_revision(singleton) values(true) on conflict(singleton) do nothing;

insert into public.bookshelf_languages(id,title) values('ru','русский') on conflict(id) do update set title=excluded.title;

insert into public.bookshelf_languages(id,title) values('en','английский') on conflict(id) do update set title=excluded.title;

insert into public.bookshelf_languages(id,title) values('pt','порту') on conflict(id) do update set title=excluded.title;

insert into public.bookshelf_conditions(id,title,value) values('отдам','отдам',NULL) on conflict(id) do update set title=excluded.title,value=excluded.value;

insert into public.bookshelf_conditions(id,title,value) values('продам','продам','{"id":"price","title":"Укажите стоимость в реалах","unit":"BRL"}'::jsonb) on conflict(id) do update set title=excluded.title,value=excluded.value;

insert into public.bookshelf_conditions(id,title,value) values('одолжу','одолжу','{"id":"loan_term","title":"Укажите срок","optional":true}'::jsonb) on conflict(id) do update set title=excluded.title,value=excluded.value;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='книги') then alter publication supabase_realtime add table "public"."книги"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_profiles') then alter publication supabase_realtime add table "public"."bookshelf_profiles"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_blocks') then alter publication supabase_realtime add table "public"."bookshelf_blocks"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_catalog_revision') then alter publication supabase_realtime add table "public"."bookshelf_catalog_revision"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_book_like_counts') then alter publication supabase_realtime add table "public"."bookshelf_book_like_counts"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_application_events') then alter publication supabase_realtime add table "public"."bookshelf_application_events"; end if; end $$;

do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='bookshelf_access_signals') then alter publication supabase_realtime add table "public"."bookshelf_access_signals"; end if; end $$;

notify pgrst, 'reload schema';
commit;
