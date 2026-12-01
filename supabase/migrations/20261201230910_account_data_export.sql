-- A single self-only snapshot avoids Data API row caps and preserves protected-table policies.
-- The private definer is needed for the explicit personal-data projections below;
-- no table grants or read policies are broadened. The exposed wrapper is an invoker.
begin;
create or replace function private.export_my_account_data() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not exists(select 1 from public.profiles p where p.id=me) then
    raise exception 'Sign in required' using errcode='42501';
  end if;
  -- Enforce MFA here as well as in the HTTP route, including direct RPC requests.
  if coalesce((select auth.jwt())->>'aal','') <> 'aal2'
     and exists(select 1 from auth.mfa_factors f where f.user_id=me and f.status='verified') then
    raise exception 'Two-factor verification required' using errcode='42501';
  end if;
  -- Every collection is tied to the authenticated ID; no target-user argument exists.
  return jsonb_build_object(
    'profile', coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from (
      select t.id, t.username, t.display_name, t.bio, t.avatar_path, t.department, t.city, t.country_code, t.socials, t.kind, t.org_name, t.org_type, t.org_verified, t.role, t.banned, t.locale, t.email_notifications, t.display_locale, t.date_style, t.currency_style, t.reduce_motion, t.large_text, t.high_contrast, t.notify_fundraisers, t.notify_bookmarks, t.notify_reminders, t.notify_marketing, t.public_profile, t.show_bio, t.show_location, t.default_anonymous, t.created_at
      from public.profiles t where t.id=me
    ) r),'[]'::jsonb),
    'fundraisers', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.slug, t.owner_id, t.status, t.title, t.story, t.cause, t.department, t.commune, t.country_code, t.organization_role, t.beneficiary_name, t.beneficiary_relation, t.goal_amount, t.goal_currency, t.deadline, t.urgent, t.emergency, t.cover_path, t.gallery, t.video_url, t.voice_path, t.tier, t.featured, t.language, t.budget, t.created_at, t.updated_at, t.submitted_at, t.published_at
      from public.campaigns t where t.owner_id=me
    ) r),'[]'::jsonb),
    'bookmarks', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.campaign_id) from (
      select t.user_id, t.campaign_id, t.remind, t.last_reminded, t.created_at
      from public.bookmarks t where t.user_id=me
    ) r),'[]'::jsonb),
    'support_records', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.user_id, t.amount, t.currency, t.method, t.display_name, t.anonymous, t.message, t.hidden, t.created_at, t.received_at, t.reference, t.sent_on, t.sender_phone, t.receipt_path
      from public.contributions t where t.user_id=me
    ) r),'[]'::jsonb),
    'vouches', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.voucher_id, t.role, t.organization, t.statement, t.status, t.created_at
      from public.vouches t where t.voucher_id=me
    ) r),'[]'::jsonb),
    'notifications', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.user_id, t.kind, t.campaign_id, t.payload, t.read_at, t.created_at
      from public.notifications t where t.user_id=me
    ) r),'[]'::jsonb),
    'contact_messages', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.user_id, t.name, t.email, t.topic, t.body, t.handled, t.created_at
      from public.contact_messages t where t.user_id=me
    ) r),'[]'::jsonb),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.profile_id, t.reporter_id, t.reason, t.body, t.handled, t.created_at
      from public.reports t where t.reporter_id=me
    ) r),'[]'::jsonb),
    'appeals', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.user_id, t.campaign_id, t.body, t.status, t.admin_note, t.created_at
      from public.appeals t where t.user_id=me
    ) r),'[]'::jsonb),
    'team_memberships', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.campaign_id) from (
      select t.campaign_id, t.user_id, t.created_at
      from public.campaign_members t where t.user_id=me
    ) r),'[]'::jsonb),
    'authored_updates', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.author_id, t.body, t.proof, t.hidden, t.final, t.created_at
      from public.campaign_updates t where t.author_id=me
    ) r),'[]'::jsonb),
    'proposed_changes', coalesce((select jsonb_agg(to_jsonb(r) order by r.submitted_at, r.campaign_id) from (
      select t.campaign_id, t.author_id, t.payload, t.status, t.review_note, t.submitted_at
      from public.campaign_changes t where t.author_id=me
    ) r),'[]'::jsonb),
    'deletion_requests', coalesce((select jsonb_agg(to_jsonb(r) order by r.user_id) from (
      select t.user_id, t.status, t.requested_at
      from public.account_deletion_requests t where t.user_id=me
    ) r),'[]'::jsonb),
    'follows', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.followed_id) from (
      select t.follower_id, t.followed_id, t.created_at
      from public.profile_follows t where t.follower_id=me
    ) r),'[]'::jsonb),
    'profile_messages', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.sender_id, t.recipient_id, t.body, t.created_at, t.read_at
      from public.profile_messages t where t.sender_id=me or t.recipient_id=me
    ) r),'[]'::jsonb),
    'campaign_comments', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.author_id, t.body, t.created_at, t.deleted_at
      from public.campaign_comments t where t.author_id=me
    ) r),'[]'::jsonb),
    'profile_message_blocks', coalesce((select jsonb_agg(to_jsonb(r) order by r.blocked_id) from (
      select t.user_id, t.blocked_id
      from public.profile_message_blocks t where t.user_id=me
    ) r),'[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.id) from (
      select t.id, t.campaign_id, t.supporter_id, t.sender_id, t.body, t.read_at, t.created_at
      from public.messages t where t.sender_id=me or t.supporter_id=me or exists(select 1 from public.campaigns c where c.id=t.campaign_id and c.owner_id=me)
    ) r),'[]'::jsonb),
    'message_blocks', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at, r.campaign_id, r.supporter_id) from (
      select t.campaign_id, t.supporter_id, t.blocked_by, t.created_at
      from public.message_blocks t where t.blocked_by=me
    ) r),'[]'::jsonb),
    'owned_fundraiser_private_details', coalesce((select jsonb_agg(to_jsonb(r) order by r.campaign_id) from (
      select t.campaign_id, t.contact_name, t.contact_email, t.contact_details, t.id_front_path, t.id_back_path, t.selfie_path, t.reference_name, t.reference_contact, t.documents, t.consent_at, t.updated_at
      from public.campaign_private t where exists(select 1 from public.campaigns c where c.id=t.campaign_id and c.owner_id=me)
    ) r),'[]'::jsonb),
    'owned_fundraiser_payment_methods', coalesce((select jsonb_agg(to_jsonb(r) order by r.campaign_id, r.position, r.id) from (
      select t.id, t.campaign_id, t.method, t.details, t.position, t.link
      from public.support_methods t where exists(select 1 from public.campaigns c where c.id=t.campaign_id and c.owner_id=me)
    ) r),'[]'::jsonb),
    'owned_campaign_stats', coalesce((select jsonb_agg(to_jsonb(r) order by r.campaign_id, r.day) from (
      select t.campaign_id, t.day, t.views, t.shares
      from public.campaign_stats t where exists(select 1 from public.campaigns c where c.id=t.campaign_id and c.owner_id=me)
    ) r),'[]'::jsonb)
  );
end $$;
create or replace function public.export_my_account_data() returns jsonb
language sql stable security invoker set search_path='' as $$ select private.export_my_account_data() $$;
revoke all on function private.export_my_account_data(),public.export_my_account_data() from public,anon,authenticated;
grant execute on function private.export_my_account_data(),public.export_my_account_data() to authenticated;
commit;
