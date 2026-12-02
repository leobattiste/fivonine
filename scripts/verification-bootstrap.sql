-- Minimal Supabase interfaces for isolated PostgreSQL/RLS tests. Never applied to a hosted project.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema storage;
create schema private;
create table auth.users(id uuid primary key default gen_random_uuid(),email text,raw_user_meta_data jsonb not null default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
-- Metadata interfaces used by the account-security migrations.
create table auth.sessions(id uuid primary key, user_id uuid references auth.users(id), created_at timestamptz, updated_at timestamptz, user_agent text);
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, status text not null default 'unverified', secret text);
create table auth.audit_log_entries(id uuid primary key, payload jsonb, created_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
create table storage.buckets(id text primary key,name text,public boolean default false,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),name text,owner uuid,owner_id text,metadata jsonb not null default '{}');
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql immutable as $$ select (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
create table private.backend_credentials(token_hash text primary key);
grant usage on schema public,auth,storage,private to anon,authenticated;
grant select,insert,update,delete on storage.objects to anon,authenticated;
grant select on storage.buckets to anon,authenticated;
