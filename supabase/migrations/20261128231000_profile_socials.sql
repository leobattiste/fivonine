-- Social links on profiles: plain usernames per network plus one optional https link.
create or replace function private.valid_socials(j jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(j) = 'object' and not exists (
    select 1 from jsonb_each(j) e
    where e.key not in ('facebook','instagram','tiktok','youtube','x','linkedin','other')
       or jsonb_typeof(e.value) <> 'string'
       or (e.key <> 'other' and (e.value #>> '{}') !~ '^[A-Za-z0-9._-]{1,60}$')
       or (e.key = 'other' and (e.value #>> '{}') !~ '^https://[^[:space:]<>"'']{4,200}$')
  )
$$;
alter table public.profiles add column if not exists socials jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_socials_valid;
alter table public.profiles add constraint profiles_socials_valid check (private.valid_socials(socials));
