-- Campaign ownership or team membership never grants comment deletion.
create or replace function private.campaign_comment_page(cid uuid, requested_page int default 1) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := (select auth.uid()); total int; pg int; pages int; rows jsonb; organizer uuid; moderator boolean;
begin
  select owner_id into organizer from public.campaigns where id=cid and status in ('live','completed') and private.public_campaign_verified(cid);
  if not found then return jsonb_build_object('items','[]'::jsonb,'total',0,'page',1,'pages',1); end if;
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
  if not found or not (row.author_id=me or private.is_admin()) then return null; end if;
  -- Erase the text but retain the timestamp so deletion cannot reset the posting limit.
  update public.campaign_comments set body='[deleted]',deleted_at=now() where id=row.id;
  return row.slug;
end $$;
create or replace function public.delete_campaign_comment(comment_id uuid) returns text
language sql security invoker set search_path='' as $$ select private.delete_campaign_comment(comment_id) $$;

-- Role changes and their audit record commit together. Only a current active admin
-- can change another account; callers cannot promote themselves or restricted accounts.
create or replace function private.set_user_role(target uuid, new_role text) returns text
language plpgsql security definer set search_path='' as $$
declare me uuid := (select auth.uid()); p record;
begin
  perform pg_advisory_xact_lock(hashtextextended('admin_role_changes',916));
  if me is null or not private.is_admin() then return 'forbidden'; end if;
  if new_role is null or new_role not in ('admin','user') then return 'invalid'; end if;
  if me=target then return 'self'; end if;
  select id,role,banned into p from public.profiles where id=target for update;
  if not found then return 'not_found'; end if;
  if new_role='admin' and p.banned then return 'restricted'; end if;
  if p.role=new_role then return 'unchanged'; end if;
  update public.profiles set role=new_role where id=target;
  insert into public.audit_log(actor_id,action,target_type,target_id,note)
    values(me,'user_role_'||new_role,'user',target::text,p.role||' → '||new_role);
  return 'ok';
end $$;
create or replace function public.set_user_role(target uuid,new_role text) returns text
language sql security invoker set search_path='' as $$ select private.set_user_role(target,new_role) $$;
revoke all on function private.set_user_role(uuid,text),public.set_user_role(uuid,text) from public,anon,authenticated;
grant execute on function private.set_user_role(uuid,text),public.set_user_role(uuid,text) to authenticated;
