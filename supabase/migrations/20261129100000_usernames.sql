-- Unique usernames: 3-30 chars, lowercase letters/numbers/underscore, reserved names blocked.
begin;

create or replace function private.reserved_username(u text) returns boolean
language sql immutable set search_path='' as $$
  select u = any (array['admin','administrator','root','support','help','staff','team','moderator','mod','official','ykm','yonkoutmen','yon_kout_men','fivonine','pote_kole','api','www','app','null','undefined','system','security','safety','contact','about','login','logout','signup','settings','dashboard','create','explore','donate','fundraise','campaigns','campaign','verification','who_we_are','impact','notifications','fundraisers','messages'])
$$;

-- Builds a free username from a display name (accents folded, random digits when taken or too short).
create or replace function private.make_username(nm text) returns text
language plpgsql set search_path='' as $$
declare base text; cand text; n int := 0;
begin
  base := lower(translate(coalesce(nm,''), 'àáâãäåçèéêëìíîïñòóôõöùúûüýÿÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝ', 'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'));
  base := btrim(regexp_replace(base, '[^a-z0-9]+', '_', 'g'), '_');
  base := left(base, 22);
  if char_length(base) < 3 then base := 'member'; end if;
  cand := base;
  while exists(select 1 from public.profiles where username = cand) or private.reserved_username(cand) loop
    n := n + 1;
    cand := base || '_' || lpad((floor(random()*10000))::int::text, 4, '0');
    exit when n > 50;
  end loop;
  return cand;
end $$;

alter table public.profiles add column if not exists username text;

do $$
declare r record;
begin
  for r in select id, display_name from public.profiles where username is null order by created_at loop
    update public.profiles set username = private.make_username(r.display_name) where id = r.id;
  end loop;
end $$;

alter table public.profiles alter column username set not null;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[a-z0-9_]{3,30}$' and not private.reserved_username(username));
create unique index profiles_username_key on public.profiles (username);

create or replace function private.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare nm text := coalesce(nullif(left(btrim(new.raw_user_meta_data->>'display_name'),80),''),'Fivonine member');
begin
  insert into public.profiles(id,display_name,username,locale) values (
    new.id, nm, private.make_username(nm),
    case when new.raw_user_meta_data->>'locale' in ('ht','fr','en','es') then new.raw_user_meta_data->>'locale' else 'ht' end
  ) on conflict (id) do nothing;
  return new;
end $$;

create or replace function private.username_available(u text) returns boolean
language sql stable security definer set search_path='' as $$
  select u ~ '^[a-z0-9_]{3,30}$' and not private.reserved_username(u)
    and not exists(select 1 from public.profiles p where p.username = u and p.id is distinct from (select auth.uid()))
$$;
create or replace function public.username_available(u text) returns boolean
language sql stable security invoker set search_path='' as $$ select private.username_available(u) $$;
grant execute on function private.reserved_username(text) to anon, authenticated;
revoke all on function private.make_username(text), private.username_available(text), public.username_available(text) from public, anon, authenticated;
grant execute on function private.username_available(text), public.username_available(text) to anon, authenticated;
commit;
