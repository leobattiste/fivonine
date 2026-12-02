const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const name = `fivonine-comments-test-${process.pid}`;
const command = (args, input) => spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
function sql(source, mayFail = false) {
  const r = command(['exec', '-i', name, 'psql', '-qAt', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], source);
  if (r.status && !mayFail) throw new Error(r.stderr);
  return r;
}
function as(role, uid, source, mayFail = false) {
  return sql(`begin; set local role ${role}; set local "request.jwt.claim.sub"='${uid || ''}'; ${source}; commit;`, mayFail);
}
function verified(uid,source,aal="aal2",mayFail=false) {
  const claims=JSON.stringify({sub:uid,aal,user_metadata:{role:"admin",aal:"aal2"}});
  return as('authenticated',uid,`set local "request.jwt.claims"='${claims}'; ${source}`,mayFail);
}
function denied(role, uid, source, pattern = /permission|row-level|check|restricted|unavailable/i) {
  const r = as(role, uid, source, true); assert.notEqual(r.status, 0, 'Expected the database to reject the operation'); assert.match(r.stderr, pattern);
}
let checks = 0;
function check(label, fn) { fn(); checks++; console.log(`PASS ${label}`); }
if (process.env.NODE_TEST_CONTEXT) {
  require('node:test').test('campaign comments security suite', { skip: 'Run node scripts/test-comments-security.cjs explicitly (requires Docker).' }, () => {});
} else try {
  const launched = command(['run', '--rm', '-d', '--name', name, '--tmpfs', '/var/lib/postgresql/data:rw,size=256m', '-e', 'POSTGRES_PASSWORD=local-test-only', 'postgres:17']);
  if (launched.status) throw new Error(launched.stderr);
  let ready = false;
  const deadline=Date.now()+45000;
  while (Date.now()<deadline) {
    if (command(['exec', name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) { ready = true; break; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }
  if(!ready) { const logs=command(['logs',name]);throw new Error('Isolated PostgreSQL startup timed out: '+logs.stdout+logs.stderr); }
  sql(fs.readFileSync(path.join(__dirname, 'verification-bootstrap.sql'), 'utf8'));
  sql(fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8'));
  // The schema snapshot already includes later versions of campaign RPCs; replay only
  // profile privacy dependencies and this feature rather than downgrading unrelated RPCs.
  for (const file of ['20261125071612_account_settings_privacy_security.sql', '20261125072633_enforce_public_profile_privacy_and_deletion_alerts.sql', '20261201052911_campaign_comments.sql', '20261201053658_comment_permissions_and_admin_roles.sql', '20261202000318_enforce_session_assurance.sql']) {
    sql(fs.readFileSync(path.join(root, 'supabase/migrations', file), 'utf8'));
  }
  const O='81000000-0000-4000-8000-000000000001', U='81000000-0000-4000-8000-000000000002', P='81000000-0000-4000-8000-000000000003', A='81000000-0000-4000-8000-000000000004', B='81000000-0000-4000-8000-000000000005', T='81000000-0000-4000-8000-000000000006';
  const C='82000000-0000-4000-8000-000000000001', D='82000000-0000-4000-8000-000000000002', E='82000000-0000-4000-8000-000000000003';
  sql(`insert into auth.users(id,email,raw_user_meta_data) values
    ('${O}','owner@example.test','{"display_name":"Organizer"}'),('${U}','member@example.test','{"display_name":"Public Member"}'),
    ('${P}','private@example.test','{"display_name":"Private Name"}'),('${A}','admin@example.test','{"display_name":"Moderator"}'),
    ('${B}','banned@example.test','{"display_name":"Banned Member"}'),('${T}','team@example.test','{"display_name":"Team Member"}');
    update public.profiles set public_profile=false where id='${P}'; update public.profiles set role='admin' where id='${A}';
    insert into public.settings(key,value) values('prelaunch_test_mode','{"active":true}') on conflict(key) do update set value=excluded.value; update public.profiles set banned=true where id='${B}';
    alter table public.campaigns disable trigger user;
    insert into public.campaigns(id,owner_id,slug,title,story,cause,department,beneficiary_name,beneficiary_relation,status) values
    ('${C}','${O}','comments-live','Live campaign','A public campaign for isolated comment tests.','medical','Nord','Organizer','self','live'),
    ('${D}','${O}','comments-draft','Private draft','A private draft for isolated comment tests.','medical','Nord','Organizer','self','draft'),
    ('${E}','${O}','comments-completed','Completed campaign','A completed campaign for isolated comment tests.','medical','Nord','Organizer','self','completed');
    update public.campaigns set tier='id_checked' where id in ('${C}','${E}');
    alter table public.campaigns enable trigger user;
    insert into storage.objects(bucket_id,name,owner,owner_id,metadata) values
      ('documents','${O}/front-identity.webp','${O}','${O}','{"mimetype":"image/webp"}'),
      ('documents','${O}/selfie-identity.webp','${O}','${O}','{"mimetype":"image/webp"}');
    insert into public.support_methods(campaign_id,method,details) select id,'moncash','Organizer +509 3712 0000' from public.campaigns where id in ('${C}','${E}');
    alter table public.campaign_private disable trigger user;
    insert into public.campaign_private(campaign_id,contact_name,contact_email,contact_details,id_front_path,selfie_path,consent_at,identity_checked_at,identity_checked_by,identity_evidence_hash,recipient_checked_at,recipient_checked_by,recipient_details_hash)
    select id,'Organizer','owner@example.test','WhatsApp +509 3712 0000','${O}/front-identity.webp','${O}/selfie-identity.webp',now(),now(),'${A}',private.identity_fingerprint('${O}/front-identity.webp','${O}/selfie-identity.webp','Organizer'),now(),'${A}',private.recipient_fingerprint(id) from public.campaigns where id in ('${C}','${E}');
    alter table public.campaign_private enable trigger user;
    insert into public.campaign_members(campaign_id,user_id) values('${C}','${T}');`);
  const post=(uid,cid,body='Hello')=>as('authenticated',uid,`insert into public.campaign_comments(campaign_id,author_id,body) values('${cid}','${uid}','${body}')`);
  const page=(role,uid,cid=C,p=1)=>JSON.parse(as(role,uid,`select public.campaign_comment_page('${cid}',${p})`).stdout.trim());
  check('only active members can post on public or completed campaigns',()=>{
    denied('anon','',`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}','Anonymous')`);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${O}','Forged')`);
    denied('authenticated',B,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${B}','Restricted')`);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${D}','${U}','Private')`);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}','   ')`);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}',repeat('x',2001))`);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body,created_at) values('${C}','${U}','Forged time',now()-interval '1 day')`);
    post(U,C,'  A real comment  ');post(P,C,'A private-profile comment');post(U,E,'Thank you');
    assert.equal(page('anon','').total,2);assert.equal(page('anon','',E).total,1);
  });
  check('public readers see comments without private profile identities or raw author records',()=>{
    const result=page('anon','');const hidden=result.items.find(x=>x.body==='A private-profile comment');assert.equal(hidden.name,null);assert.equal(hidden.username,null);assert.equal(hidden.author_id,null);assert.equal(hidden.can_delete,false);
    const visible=result.items.find(x=>x.name==='Public Member');assert.equal(visible.body,'A real comment');assert.equal(visible.author_id,U);
    assert.equal(page('anon','',D).total,0);assert.equal(page('authenticated',O,D).total,0);
    denied('anon','',`select * from public.campaign_comments`);denied('authenticated',U,`select author_id from public.campaign_comments`);
    assert.equal(page('authenticated',U).items.find(x=>x.author_id===U).can_delete,true);
    assert(page('authenticated',O).items.every(x=>!x.can_delete));assert(page('authenticated',T).items.every(x=>!x.can_delete));assert(page('authenticated',A).items.every(x=>x.can_delete));
  });
  check('revoked campaign verification removes public access to its comments',()=>{
    sql(`alter table public.campaign_private disable trigger user; update public.campaign_private set recipient_details_hash='revoked' where campaign_id='${C}'; alter table public.campaign_private enable trigger user;`);
    assert.equal(page('anon','').total,0);assert.equal(page('authenticated',O).total,0);
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}','Unverified')`);
    sql(`alter table public.campaign_private disable trigger user; update public.campaign_private set recipient_details_hash=private.recipient_fingerprint(campaign_id) where campaign_id='${C}'; alter table public.campaign_private enable trigger user;`);
  });
  check('only comment authors and admins can remove comments; organizers and team cannot',()=>{
    const id=page('anon','').items.find(x=>x.author_id===U).id;
    for(const actor of [P,O,T]) assert.equal(as('authenticated',actor,`select public.delete_campaign_comment('${id}') is null`).stdout.trim(),'t');
    denied('anon','',`select public.delete_campaign_comment('${id}')`);
    assert.equal(as('authenticated',U,`select public.delete_campaign_comment('${id}')`).stdout.trim(),'comments-live');assert.equal(page('anon','').total,1);
    assert.equal(sql(`select body from public.campaign_comments where id='${id}'`).stdout.trim(),'[deleted]');
    for(const actor of [U,A,A]){post(U,C);const next=page('anon','').items.find(x=>x.author_id===U).id;assert.equal(as('authenticated',actor,`select public.delete_campaign_comment('${next}')`).stdout.trim(),'comments-live');}
  });
  check('deleting comments does not reset the hourly posting limit',()=>{
    for(let i=0;i<5;i++)post(U,C,'Rate check');
    denied('authenticated',U,`insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}','Too many')`,/limit/i);
    assert.equal(sql(`select count(*) from public.campaign_comments where author_id='${U}'`).stdout.trim(),'10');
  });
  check('pagination is stable, clamped and excludes deleted comments and restricted authors',()=>{
    sql(`alter table public.campaign_comments disable trigger guard_campaign_comment;
      insert into public.campaign_comments(campaign_id,author_id,body) select '${C}','${P}','Page comment '||i from generate_series(1,45) i;
      insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${B}','Hidden banned comment');
      alter table public.campaign_comments enable trigger guard_campaign_comment;`);
    const first=page('anon','',C,1),second=page('anon','',C,2),last=page('anon','',C,999999);
    assert.equal(first.items.length,20);assert.equal(second.items.length,20);assert.equal(first.pages,3);assert.equal(last.page,3);assert.equal(page('anon','',C,-5).page,1);
    const ids=[...first.items,...second.items,...last.items].map(x=>x.id);assert.equal(new Set(ids).size,first.total);
    assert(!first.items.some(x=>x.body==='Hidden banned comment'));
  });
  check('only current admins can change another user’s role, with an atomic audit record',()=>{
    denied('anon','',`select public.set_user_role('${U}','admin')`);
    assert.equal(as('authenticated',U,`select public.set_user_role('${U}','admin')`).stdout.trim(),'forbidden');
    assert.equal(as('authenticated',A,`select public.set_user_role('${A}','user')`).stdout.trim(),'self');
    assert.equal(as('authenticated',A,`select public.set_user_role('${B}','admin')`).stdout.trim(),'restricted');
    assert.equal(as('authenticated',A,`select public.set_user_role('${U}','root')`).stdout.trim(),'invalid');
    assert.equal(as('authenticated',A,`select public.set_user_role('${T}','admin')`).stdout.trim(),'ok');
    assert.equal(sql(`select role from public.profiles where id='${T}'`).stdout.trim(),'admin');
    assert.equal(sql(`select count(*) from public.audit_log where actor_id='${A}' and target_id='${T}' and action='user_role_admin'`).stdout.trim(),'1');
    assert.equal(as('authenticated',T,`select public.set_user_role('${A}','user')`).stdout.trim(),'ok');
    assert.equal(as('authenticated',A,`select public.set_user_role('${U}','admin')`).stdout.trim(),'forbidden');
    assert.equal(as('authenticated',T,`select public.set_user_role('${T}','user')`).stdout.trim(),'self');
    assert.equal(sql(`select count(*) from public.profiles where role='admin' and not banned`).stdout.trim(),'1');
  });
  sql(`update public.profiles set role=case when id='${A}' then 'admin' else 'user' end where id in ('${A}','${T}');
    insert into auth.mfa_factors(user_id,status,secret) select id,'verified','ISOLATED-FACTOR' from public.profiles where id in ('${A}','${U}','${O}','${T}');`);
  check('unfinished or missing MFA denies direct admin RPCs and RLS writes',()=>{
    for(const aal of ['aal1',null]) {
      assert.equal(verified(A,'select private.is_admin()',aal).stdout.trim(),'f');
      assert.equal(verified(A,`select public.set_user_role('${U}','admin')`,aal).stdout.trim(),'forbidden');
      for(const source of [`select public.review_campaign('${C}','flags','',false,false,'id_checked','{"urgent":true}')`,`select public.set_account_restriction('${U}',true,'MFA test')`]) {
        const denied=verified(A,source,aal,true);
        assert.ok(denied.status!==0 || denied.stdout.trim()==='forbidden');
        if(denied.status!==0)assert.match(denied.stderr,/Admin access required/);
      }
      assert.equal(verified(A,`with changed as (update public.settings set value='{"htg_per_usd":999}' where key='rate' returning key) select count(*) from changed`,aal).stdout.trim(),'0');
      assert.equal(verified(U,'select private.can_act()',aal).stdout.trim(),'f');
    }
    assert.equal(sql(`select role from public.profiles where id='${U}'`).stdout.trim(),'user');
    assert.equal(page('authenticated',A).items.every(x=>!x.can_delete),true);
  });
  check('verified sessions retain author/admin deletion without granting owner/team moderation',()=>{
    const ownId=sql(`select id from public.campaign_comments where campaign_id='${C}' and author_id='${U}' and deleted_at is null limit 1`).stdout.trim();
    const otherId=sql(`select id from public.campaign_comments where campaign_id='${C}' and author_id='${P}' and deleted_at is null limit 1`).stdout.trim();
    assert.equal(verified(U,`select public.delete_campaign_comment('${ownId}') is null`,'aal1').stdout.trim(),'t');
    assert.equal(verified(A,`select public.delete_campaign_comment('${otherId}') is null`,'aal1').stdout.trim(),'t');
    for(const actor of [O,T,U]) assert.equal(verified(actor,`select public.delete_campaign_comment('${otherId}') is null`).stdout.trim(),'t');
    assert.equal(verified(U,`select public.delete_campaign_comment('${ownId}')`).stdout.trim(),'comments-live');
    assert.equal(verified(A,`select public.delete_campaign_comment('${otherId}')`).stdout.trim(),'comments-live');
    assert.equal(verified(A,`select public.set_user_role('${T}','admin')`).stdout.trim(),'ok');
    assert.equal(verified(A,`with changed as (update public.settings set value=value where key='rate' returning key) select count(*) from changed`).stdout.trim(),'1');
    sql(`update public.profiles set role='user' where id='${T}'`);
  });
  check('fresh database roles and restrictions override verified or user-editable JWT claims',()=>{
    assert.equal(verified(U,'select private.is_admin()').stdout.trim(),'f');
    assert.equal(verified(U,`update public.profiles set role='admin' where id='${U}'; select role from public.profiles where id='${U}'`).stdout.trim(),'user');
    sql(`update public.profiles set role='user' where id='${A}'`);
    assert.equal(verified(A,`select public.set_user_role('${U}','admin')`).stdout.trim(),'forbidden');
    sql(`update public.profiles set role='admin',banned=true where id='${A}'`);
    assert.equal(verified(A,`select public.set_user_role('${U}','admin')`).stdout.trim(),'forbidden');
    sql(`update public.profiles set banned=false where id='${A}'`);
    assert.equal(verified(A,'select private.is_admin()').stdout.trim(),'t');
  });
  check('account sessions, activity and anonymization require the enrolled second factor',()=>{
    sql(`insert into auth.sessions(id,user_id,created_at,updated_at,user_agent) values
      ('83000000-0000-4000-8000-000000000001','${U}',now(),now(),'Member browser'),
      ('83000000-0000-4000-8000-000000000002','${P}',now(),now(),'Other browser');
      insert into auth.audit_log_entries(id,payload,created_at) values(gen_random_uuid(),'${JSON.stringify({actor_id:U,action:'own-action'})}',now()),(gen_random_uuid(),'${JSON.stringify({actor_id:P,action:'other-action'})}',now());
      insert into public.contributions(campaign_id,user_id,amount,currency,method,display_name) values('${C}','${U}',100,'HTG','moncash','Member U'),('${C}','${P}',200,'HTG','moncash','Member P');`);
    assert.equal(verified(U,'select count(*) from public.my_active_sessions()','aal1').stdout.trim(),'0');
    assert.equal(verified(U,'select count(*) from public.my_security_activity()','aal1').stdout.trim(),'0');
    for(const aal of ['aal1',null]) {
      const r=verified(U,'select public.anonymize_my_support()',aal,true);assert.notEqual(r.status,0);assert.match(r.stderr,/Verification required/);
    }
    assert.equal(verified(U,'select count(*) from public.my_active_sessions()').stdout.trim(),'1');
    assert.equal(verified(U,'select action from public.my_security_activity()').stdout.trim(),'own-action');
    assert.equal(verified(U,'select public.anonymize_my_support()').stdout.trim(),'1');
    assert.equal(sql(`select anonymous from public.contributions where user_id='${P}'`).stdout.trim(),'f');
  });
  check('account deletion retains server reauthentication, request and activity checks',()=>{
    const empty='81000000-0000-4000-8000-000000000007';
    sql(`insert into auth.users(id,email,raw_user_meta_data) values('${empty}','empty@example.test','{"display_name":"Empty Member"}');
      insert into auth.mfa_factors(user_id,status) values('${empty}','verified');
      insert into private.backend_credentials(token_hash) values(encode(sha256(convert_to('isolated-mfa-delete','UTF8')),'hex'));`);
    let r=verified(empty,`select public.delete_my_empty_account('isolated-mfa-delete')`,'aal2',true);assert.notEqual(r.status,0);assert.match(r.stderr,/Deletion request required/);
    sql(`insert into public.account_deletion_requests(user_id) values('${empty}'),('${U}')`);
    for(const [actor,secret,aal] of [[empty,'isolated-mfa-delete','aal1'],[empty,'isolated-mfa-delete',null],[empty,'wrong-secret','aal2']]) {
      r=verified(actor,`select public.delete_my_empty_account('${secret}')`,aal,true);assert.notEqual(r.status,0);assert.match(r.stderr,/Unauthorized/);
    }
    r=verified(U,`select public.delete_my_empty_account('isolated-mfa-delete')`,'aal2',true);assert.notEqual(r.status,0);assert.match(r.stderr,/retained activity/);
    assert.equal(verified(empty,`select public.delete_my_empty_account('isolated-mfa-delete')`).stdout.trim(),'t');
    assert.equal(sql(`select count(*) from auth.users where id='${U}'`).stdout.trim(),'1');
  });
  check('sensitive account RPCs expose invokers only and reject anonymous or legacy calls',()=>{
    assert.equal(sql(`select bool_or(prosecdef) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('my_active_sessions','my_security_activity','anonymize_my_support','delete_my_empty_account')`).stdout.trim(),'f');
    assert.equal(sql(`select to_regprocedure('public.delete_my_empty_account()') is null`).stdout.trim(),'t');
    for(const source of ['select public.my_active_sessions()','select public.my_security_activity()','select public.anonymize_my_support()',"select public.delete_my_empty_account('wrong-secret')"]) denied('anon','',source);
  });
  console.log(`${checks} campaign comment security/workflow checks passed on isolated PostgreSQL 17.`);
} finally { command(['rm','-f','-v',name]); }
