-- Public campaign discussion, independent of donation notes and private messages.
create table if not exists public.campaign_comments (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists campaign_comments_campaign_idx on public.campaign_comments(campaign_id,created_at desc,id desc);
create index if not exists campaign_comments_author_idx on public.campaign_comments(author_id,created_at desc);
alter table public.campaign_comments enable row level security;
revoke all on public.campaign_comments from public,anon,authenticated;
grant insert(campaign_id,author_id,body) on public.campaign_comments to authenticated;
drop policy if exists comments_insert on public.campaign_comments;
create policy comments_insert on public.campaign_comments for insert to authenticated with check (
  author_id=(select auth.uid()) and (select private.can_act())
  and private.public_campaign_verified(campaign_id)
  and exists(select 1 from public.campaigns c where c.id=campaign_id and c.status in ('live','completed'))
);
create or replace function private.guard_campaign_comment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.author_id::text, 914));
  if (select count(*) from public.campaign_comments where author_id=new.author_id and created_at>now()-interval '1 hour')>=10 then
    raise exception 'Hourly comment limit reached';
  end if;
  new.body:=btrim(new.body);
  new.created_at:=now();
  return new;
end $$;
revoke all on function private.guard_campaign_comment() from public,anon,authenticated;
drop trigger if exists guard_campaign_comment on public.campaign_comments;
create trigger guard_campaign_comment before insert on public.campaign_comments for each row execute function private.guard_campaign_comment();

-- The table has no direct SELECT grant: the RPC masks private profile identities.
create or replace function private.campaign_comment_page(cid uuid, requested_page int default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := (select auth.uid()); total int; pg int; pages int; rows jsonb; organizer uuid; moderator boolean;
begin
  select owner_id into organizer from public.campaigns where id=cid and status in ('live','completed') and private.public_campaign_verified(cid);
  if not found then return jsonb_build_object('items','[]'::jsonb,'total',0,'page',1,'pages',1); end if;
  moderator:=me is not null and private.can_act() and (private.owns_campaign(cid) or private.is_member(cid) or private.is_admin());
  select count(*) into total from public.campaign_comments k join public.profiles p on p.id=k.author_id where k.campaign_id=cid and k.deleted_at is null and not p.banned;
  pages:=greatest(1,(total+19)/20);
  pg:=least(pages,greatest(1,coalesce(requested_page,1)));
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into rows from (
    select k.id,k.body,k.created_at,
      case when p.public_profile then p.id else null end as author_id,
      case when p.public_profile then p.username else null end as username,
      case when p.public_profile then case when p.kind='organization' then coalesce(nullif(p.org_name,''),p.display_name) else p.display_name end else null end as name,
      k.author_id=organizer as organizer,
      me is not null and (k.author_id=me or moderator) as can_delete
    from public.campaign_comments k join public.profiles p on p.id=k.author_id
    where k.campaign_id=cid and k.deleted_at is null and not p.banned order by k.created_at desc,k.id desc limit 20 offset (pg-1)*20
  ) r;
  return jsonb_build_object('items',rows,'total',total,'page',pg,'pages',pages);
end $$;
create or replace function public.campaign_comment_page(cid uuid, requested_page int default 1) returns jsonb
language sql security invoker set search_path='' as $$ select private.campaign_comment_page(cid,requested_page) $$;

create or replace function private.delete_campaign_comment(comment_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid := (select auth.uid()); row record;
begin
  if me is null then return null; end if;
  select k.id,k.author_id,k.campaign_id,c.slug into row from public.campaign_comments k join public.campaigns c on c.id=k.campaign_id where k.id=comment_id and k.deleted_at is null;
  if not found or not (row.author_id=me or (private.can_act() and (private.owns_campaign(row.campaign_id) or private.is_member(row.campaign_id) or private.is_admin()))) then return null; end if;
  -- Erase the text but retain the timestamp so deletion cannot reset the posting limit.
  update public.campaign_comments set body='[deleted]',deleted_at=now() where id=row.id;
  return row.slug;
end $$;
create or replace function public.delete_campaign_comment(comment_id uuid) returns text
language sql security invoker set search_path='' as $$ select private.delete_campaign_comment(comment_id) $$;
revoke all on function private.campaign_comment_page(uuid,int),public.campaign_comment_page(uuid,int),private.delete_campaign_comment(uuid),public.delete_campaign_comment(uuid) from public,anon,authenticated;
grant execute on function private.campaign_comment_page(uuid,int),public.campaign_comment_page(uuid,int) to anon,authenticated;
grant execute on function private.delete_campaign_comment(uuid),public.delete_campaign_comment(uuid) to authenticated;
