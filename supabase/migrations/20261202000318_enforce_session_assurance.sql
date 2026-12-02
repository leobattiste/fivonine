-- Enrolled accounts must complete MFA at both RLS/RPC and application boundaries.
-- Accounts without a verified factor keep their existing single-factor access.
begin;
create or replace function private.session_assured() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()))
    and (coalesce((select auth.jwt())->>'aal','')='aal2' or not exists(
      select 1 from auth.mfa_factors f where f.user_id=(select auth.uid()) and f.status='verified'))
$$;
revoke all on function private.session_assured() from public,anon,authenticated;
grant execute on function private.session_assured() to authenticated;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select private.session_assured() and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and not p.banned)
$$;
create or replace function private.can_act() returns boolean
language sql stable security definer set search_path='' as $$
  select private.session_assured() and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and not p.banned)
$$;

-- Campaign owners and team members still cannot remove others’ comments.
create or replace function private.campaign_comment_page(cid uuid, requested_page int default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := (select auth.uid()); total int; pg int; pages int; rows jsonb; organizer uuid; moderator boolean; assured boolean;
begin
  select owner_id into organizer from public.campaigns where id=cid and status in ('live','completed') and private.public_campaign_verified(cid);
  if not found then return jsonb_build_object('items','[]'::jsonb,'total',0,'page',1,'pages',1); end if;
  assured:=private.session_assured();
  moderator:=me is not null and private.is_admin();
  select count(*) into total from public.campaign_comments k join public.profiles p on p.id=k.author_id where k.campaign_id=cid and k.deleted_at is null and not p.banned;
  pages:=greatest(1,(total+19)/20);
  pg:=least(pages,greatest(1,coalesce(requested_page,1)));
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id desc),'[]'::jsonb) into rows from (
    select k.id,k.body,k.created_at,
      case when p.public_profile then p.id else null end as author_id,
      case when p.public_profile then p.username else null end as username,
      case when p.public_profile then case when p.kind='organization' then coalesce(nullif(p.org_name,''),p.display_name) else p.display_name end else null end as name,
      k.author_id=organizer as organizer,
      coalesce(assured,false) and (k.author_id=me or moderator) as can_delete
    from public.campaign_comments k join public.profiles p on p.id=k.author_id
    where k.campaign_id=cid and k.deleted_at is null and not p.banned order by k.created_at desc,k.id desc limit 20 offset (pg-1)*20
  ) r;
  return jsonb_build_object('items',rows,'total',total,'page',pg,'pages',pages);
end $$;
create or replace function private.delete_campaign_comment(comment_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid := (select auth.uid()); row record;
begin
  if me is null or not coalesce(private.session_assured(),false) then return null; end if;
  select k.id,k.author_id,k.campaign_id,c.slug into row from public.campaign_comments k join public.campaigns c on c.id=k.campaign_id where k.id=comment_id and k.deleted_at is null;
  if not found or not (row.author_id=me or private.is_admin()) then return null; end if;
  -- Erase the text but retain the timestamp so deletion cannot reset the posting limit.
  update public.campaign_comments set body='[deleted]',deleted_at=now() where id=row.id;
  return row.slug;
end $$;

create or replace function private.my_active_sessions()
returns table(session_id uuid,created_at timestamptz,last_seen_at timestamptz,device text,is_current boolean)
language sql stable security definer set search_path='' as $$
  select s.id,s.created_at,coalesce(s.updated_at,s.created_at),left(coalesce(s.user_agent,'Unknown browser'),180),
    s.id::text=coalesce(auth.jwt()->>'session_id','')
  from auth.sessions s where private.session_assured() and s.user_id=auth.uid()
  order by s.updated_at desc limit 20
$$;
create or replace function public.my_active_sessions()
returns table(session_id uuid,created_at timestamptz,last_seen_at timestamptz,device text,is_current boolean)
language sql stable security invoker set search_path='' as $$ select * from private.my_active_sessions() $$;

create or replace function private.my_security_activity()
returns table(action text,occurred_at timestamptz)
language sql stable security definer set search_path='' as $$
  select left(coalesce(a.payload::jsonb->>'action','Account event'),100),a.created_at
  from auth.audit_log_entries a where private.session_assured() and a.payload::jsonb->>'actor_id'=auth.uid()::text
  order by a.created_at desc limit 20
$$;
create or replace function public.my_security_activity()
returns table(action text,occurred_at timestamptz)
language sql stable security invoker set search_path='' as $$ select * from private.my_security_activity() $$;

create or replace function private.anonymize_my_support() returns integer
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); n integer;
begin
  if not private.session_assured() then raise exception 'Verification required' using errcode='42501'; end if;
  update public.contributions set anonymous=true,display_name=null where user_id=uid and (not anonymous or display_name is not null);
  get diagnostics n=row_count;
  return n;
end $$;
create or replace function public.anonymize_my_support() returns integer
language sql security invoker set search_path='' as $$ select private.anonymize_my_support() $$;

-- Keep password reauthentication's server-only secret and existing retention checks.
create or replace function private.delete_my_empty_account(backend_secret text) returns boolean
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
  if not private.session_assured() or not private.valid_backend(backend_secret) then
    raise exception 'Unauthorized' using errcode='42501';
  end if;
  if not exists(select 1 from public.account_deletion_requests where user_id=uid and status='pending') then
    raise exception 'Deletion request required';
  end if;
  if exists(select 1 from public.campaigns where owner_id=uid)
    or exists(select 1 from public.contributions where user_id=uid)
    or exists(select 1 from public.vouches where voucher_id=uid)
    or exists(select 1 from public.campaign_members where user_id=uid)
    or exists(select 1 from public.campaign_updates where author_id=uid)
    or exists(select 1 from public.reports where reporter_id=uid)
    or exists(select 1 from public.contact_messages where user_id=uid) then
    raise exception 'Account has retained activity requiring review';
  end if;
  delete from auth.users where id=uid;
  return found;
end $$;
drop function if exists public.delete_my_empty_account();
create or replace function public.delete_my_empty_account(backend_secret text) returns boolean
language sql security invoker set search_path='' as $$ select private.delete_my_empty_account(backend_secret) $$;

revoke all on function private.my_active_sessions(),public.my_active_sessions(),private.my_security_activity(),public.my_security_activity(),
  private.anonymize_my_support(),public.anonymize_my_support(),private.delete_my_empty_account(text),public.delete_my_empty_account(text) from public,anon,authenticated;
grant execute on function private.my_active_sessions(),public.my_active_sessions(),private.my_security_activity(),public.my_security_activity(),
  private.anonymize_my_support(),public.anonymize_my_support(),private.delete_my_empty_account(text),public.delete_my_empty_account(text) to authenticated;

commit;
