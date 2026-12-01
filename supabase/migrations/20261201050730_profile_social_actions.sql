-- Profile follows are private to the follower. Messages are private to their two participants.
create table if not exists public.profile_follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index if not exists profile_follows_target_idx on public.profile_follows(followed_id);
alter table public.profile_follows enable row level security;
revoke all on public.profile_follows from public, anon, authenticated;
grant select, insert, delete on public.profile_follows to authenticated;
drop policy if exists follows_read on public.profile_follows;
create policy follows_read on public.profile_follows for select to authenticated using (follower_id=(select auth.uid()));
drop policy if exists follows_insert on public.profile_follows;
create policy follows_insert on public.profile_follows for insert to authenticated with check (
  follower_id=(select auth.uid()) and (select private.can_act())
  and exists(select 1 from public.profiles p where p.id=followed_id and p.public_profile and not p.banned)
);
drop policy if exists follows_delete on public.profile_follows;
create policy follows_delete on public.profile_follows for delete to authenticated using (follower_id=(select auth.uid()));

create table if not exists public.profile_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists profile_messages_sender_idx on public.profile_messages(sender_id, created_at desc);
create index if not exists profile_messages_recipient_idx on public.profile_messages(recipient_id, created_at desc);
alter table public.profile_messages enable row level security;
revoke all on public.profile_messages from public, anon, authenticated;
grant select on public.profile_messages to authenticated;
drop policy if exists profile_messages_read on public.profile_messages;
create policy profile_messages_read on public.profile_messages for select to authenticated
  using ((sender_id=(select auth.uid()) or recipient_id=(select auth.uid())) and (select private.can_act()));

create table if not exists public.profile_message_blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);
create index if not exists profile_message_blocks_target_idx on public.profile_message_blocks(blocked_id);
alter table public.profile_message_blocks enable row level security;
revoke all on public.profile_message_blocks from public, anon, authenticated;
grant select, insert, delete on public.profile_message_blocks to authenticated;
drop policy if exists profile_blocks_read on public.profile_message_blocks;
create policy profile_blocks_read on public.profile_message_blocks for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists profile_blocks_insert on public.profile_message_blocks;
create policy profile_blocks_insert on public.profile_message_blocks for insert to authenticated
  with check (user_id=(select auth.uid()) and (select private.can_act()));
drop policy if exists profile_blocks_delete on public.profile_message_blocks;
create policy profile_blocks_delete on public.profile_message_blocks for delete to authenticated using (user_id=(select auth.uid()));

-- Definer code stays in the non-exposed private schema. The RPC cannot accept a sender ID.
-- Direct writes are revoked so recipients, read receipts, rate limits and notifications cannot be forged.
create or replace function private.send_profile_message(target uuid, msg text) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid := (select auth.uid()); b text := btrim(msg); nm text;
begin
  if me is null or me=target or not private.can_act() then return 'forbidden'; end if;
  if b is null or char_length(b) not between 1 and 1500 then return 'empty'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 912));
  if not exists(select 1 from public.profiles p where p.id=target and not p.banned and
    (p.public_profile or exists(select 1 from public.profile_messages m where
      (m.sender_id=me and m.recipient_id=target) or (m.sender_id=target and m.recipient_id=me)))) then return 'not_found'; end if;
  if exists(select 1 from public.profile_message_blocks where
    (user_id=me and blocked_id=target) or (user_id=target and blocked_id=me)) then return 'blocked'; end if;
  if (select count(*) from public.profile_messages where sender_id=me and created_at>now()-interval '1 hour')>=20 then return 'rate'; end if;
  insert into public.profile_messages(sender_id,recipient_id,body) values(me,target,b);
  select case when kind='organization' then coalesce(nullif(org_name,''),display_name) else display_name end into nm from public.profiles where id=me;
  if not exists(select 1 from public.notifications where user_id=target and kind='profile_message'
    and payload->>'profile_id'=me::text and read_at is null) then
    insert into public.notifications(user_id,kind,payload) values(target,'profile_message',jsonb_build_object('profile_id',me,'title',nm));
  end if;
  return 'ok';
end $$;
create or replace function public.send_profile_message(target uuid, msg text) returns text
language sql security invoker set search_path='' as $$ select private.send_profile_message(target,msg) $$;

create or replace function private.profile_conversation(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid := (select auth.uid()); peer record; history boolean; blocked boolean; own_block boolean; messages jsonb;
begin
  if me is null or me=target or not private.can_act() then return null; end if;
  select exists(select 1 from public.profile_messages m where
    (m.sender_id=me and m.recipient_id=target) or (m.sender_id=target and m.recipient_id=me)) into history;
  select id,username,public_profile,banned,case when kind='organization' then coalesce(nullif(org_name,''),display_name) else display_name end as name
    into peer from public.profiles where id=target;
  if not found or (not history and (not peer.public_profile or peer.banned)) then return null; end if;
  select exists(select 1 from public.profile_message_blocks where (user_id=me and blocked_id=target) or (user_id=target and blocked_id=me)),
    exists(select 1 from public.profile_message_blocks where user_id=me and blocked_id=target) into blocked,own_block;
  update public.profile_messages set read_at=now() where sender_id=target and recipient_id=me and read_at is null;
  update public.notifications set read_at=now() where user_id=me and kind='profile_message' and payload->>'profile_id'=target::text and read_at is null;
  select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at,m.id),'[]'::jsonb) into messages from (
    select id,body,created_at,sender_id=me as mine from public.profile_messages
    where (sender_id=me and recipient_id=target) or (sender_id=target and recipient_id=me)
    order by created_at desc,id desc limit 100
  ) m;
  return jsonb_build_object('peer',jsonb_build_object('id',peer.id,'name',peer.name,'username',peer.username,'public_profile',peer.public_profile and not peer.banned),
    'messages',messages,'blocked',blocked or peer.banned,'own_block',own_block);
end $$;
create or replace function public.profile_conversation(target uuid) returns jsonb
language sql security invoker set search_path='' as $$ select private.profile_conversation(target) $$;

create or replace function private.my_profile_threads()
returns table(other_id uuid,other_name text,last_body text,last_at timestamptz,unread bigint)
language sql stable security definer set search_path='' as $$
  with mine as (
    select m.*,case when m.sender_id=(select auth.uid()) then m.recipient_id else m.sender_id end as peer
    from public.profile_messages m where (m.sender_id=(select auth.uid()) or m.recipient_id=(select auth.uid())) and private.can_act()
  ), latest as (select distinct on (peer) * from mine order by peer,created_at desc,id desc)
  select l.peer,case when p.kind='organization' then coalesce(nullif(p.org_name,''),p.display_name) else p.display_name end,
    l.body,l.created_at,(select count(*) from mine m where m.peer=l.peer and m.recipient_id=(select auth.uid()) and m.read_at is null)
  from latest l join public.profiles p on p.id=l.peer order by l.created_at desc limit 100
$$;
create or replace function public.my_profile_threads()
returns table(other_id uuid,other_name text,last_body text,last_at timestamptz,unread bigint)
language sql security invoker set search_path='' as $$ select * from private.my_profile_threads() $$;
revoke all on function private.send_profile_message(uuid,text),public.send_profile_message(uuid,text),private.profile_conversation(uuid),public.profile_conversation(uuid),private.my_profile_threads(),public.my_profile_threads() from public,anon,authenticated;
grant execute on function private.send_profile_message(uuid,text),public.send_profile_message(uuid,text),private.profile_conversation(uuid),public.profile_conversation(uuid),private.my_profile_threads(),public.my_profile_threads() to authenticated;

-- Profile reports use the existing moderation queue and its daily per-reporter limit.
alter table public.reports add column if not exists profile_id uuid references public.profiles(id) on delete cascade;
alter table public.reports alter column campaign_id drop not null;
alter table public.reports drop constraint if exists reports_one_target;
alter table public.reports add constraint reports_one_target check ((campaign_id is not null)::int+(profile_id is not null)::int=1);
create index if not exists reports_profile_idx on public.reports(profile_id);
create or replace function private.guard_report() returns trigger language plpgsql security definer set search_path='' as $$
declare n int; a record; ttl text; sl text;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.reporter_id::text, 913));
  select count(*) into n from public.reports where reporter_id=new.reporter_id and created_at>now()-interval '1 day';
  if n>=10 then raise exception 'Daily report limit reached'; end if;
  new.handled:=false;
  if new.profile_id is not null then
    if new.profile_id=new.reporter_id or not exists(select 1 from public.profiles p where p.id=new.profile_id and (p.public_profile or exists(
      select 1 from public.profile_messages m where (m.sender_id=p.id and m.recipient_id=new.reporter_id) or (m.recipient_id=p.id and m.sender_id=new.reporter_id)
    ))) then raise exception 'Profile unavailable'; end if;
    select display_name into ttl from public.profiles where id=new.profile_id;
  else
    select title,slug into ttl,sl from public.campaigns where id=new.campaign_id;
  end if;
  for a in select id from public.profiles where role='admin' and not banned loop
    insert into public.notifications(user_id,kind,campaign_id,payload)
      values(a.id,'admin_report',new.campaign_id,jsonb_build_object('title',ttl,'slug',sl,'profile_id',new.profile_id));
  end loop;
  return new;
end $$;
