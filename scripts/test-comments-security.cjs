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
function denied(role, uid, source, pattern = /permission|row-level|check|restricted|unavailable/i) {
  const r = as(role, uid, source, true); assert.notEqual(r.status, 0, 'Expected the database to reject the operation'); assert.match(r.stderr, pattern);
}
let checks = 0;
function check(label, fn) { fn(); checks++; console.log(`PASS ${label}`); }
if (process.env.NODE_TEST_CONTEXT) {
  require('node:test').test('campaign comments security suite', { skip: 'Run node scripts/test-comments-security.cjs explicitly (requires Docker).' }, () => {});
} else try {
  const launched = command(['run', '--rm', '-d', '--name', name, '-e', 'POSTGRES_PASSWORD=local-test-only', 'postgres:17']);
  if (launched.status) throw new Error(launched.stderr);
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (command(['exec', name, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0) { ready = true; break; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }
  assert.ok(ready, 'Isolated PostgreSQL startup timed out');
  sql(fs.readFileSync(path.join(__dirname, 'verification-bootstrap.sql'), 'utf8'));
  sql(fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8'));
  // The schema snapshot already includes later versions of campaign RPCs; replay only
  // profile privacy dependencies and this feature rather than downgrading unrelated RPCs.
  for (const file of ['20261125071612_account_settings_privacy_security.sql', '20261125072633_enforce_public_profile_privacy_and_deletion_alerts.sql', '20261201052911_campaign_comments.sql', '20261201053658_comment_permissions_and_admin_roles.sql']) {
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
  console.log(`${checks} campaign comment security/workflow checks passed on isolated PostgreSQL 17.`);
} finally { command(['rm','-f',name]); }
