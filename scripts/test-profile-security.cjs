const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const name = `fivonine-profile-test-${process.pid}`;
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
  require('node:test').test('profile database security suite', { skip: 'Run node scripts/test-profile-security.cjs explicitly (requires Docker).' }, () => {});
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
  for (const file of ['20261125071612_account_settings_privacy_security.sql', '20261125072633_enforce_public_profile_privacy_and_deletion_alerts.sql', '20261201050730_profile_social_actions.sql']) {
    sql(fs.readFileSync(path.join(root, 'supabase/migrations', file), 'utf8'));
  }
  const C = '72000000-0000-4000-8000-000000000001';
  const U = '71000000-0000-4000-8000-000000000001', V = '71000000-0000-4000-8000-000000000002';
  const W = '71000000-0000-4000-8000-000000000003', B = '71000000-0000-4000-8000-000000000004';
  sql(`insert into auth.users(id,email,raw_user_meta_data) values
    ('${U}','profile-u@example.test','{"display_name":"Profile U"}'),
    ('${V}','profile-v@example.test','{"display_name":"Profile V"}'),
    ('${W}','profile-w@example.test','{"display_name":"Private Profile"}'),
    ('${B}','profile-b@example.test','{"display_name":"Restricted Profile"}');
    update public.profiles set public_profile=false where id='${W}';
    update public.profiles set banned=true where id='${B}';`);
  sql(`update public.profiles set role='admin' where id='${W}';
    insert into public.campaigns(id,owner_id,slug,title,story,cause,department,beneficiary_name,beneficiary_relation)
    values('${C}','${U}','profile-test-campaign','Profile test campaign','A clear explanation of a local campaign for an isolated test.','medical','Nord','Profile U','self');`);
  check('follows persist, are private, and cannot be forged or self-directed', () => {
    as('authenticated', U, `insert into public.profile_follows(follower_id,followed_id) values('${U}','${V}')`);
    assert.equal(as('authenticated', U, `select count(*) from public.profile_follows`).stdout.trim(), '1');
    assert.equal(as('authenticated', V, `select count(*) from public.profile_follows`).stdout.trim(), '0');
    denied('anon', '', `select * from public.profile_follows`);
    denied('authenticated', V, `insert into public.profile_follows(follower_id,followed_id) values('${U}','${W}')`);
    denied('authenticated', U, `insert into public.profile_follows(follower_id,followed_id) values('${U}','${U}')`);
    denied('authenticated', U, `insert into public.profile_follows(follower_id,followed_id) values('${U}','${W}')`);
    denied('authenticated', U, `insert into public.profile_follows(follower_id,followed_id) values('${U}','${B}')`);
    denied('authenticated', B, `insert into public.profile_follows(follower_id,followed_id) values('${B}','${V}')`);
    as('authenticated', V, `delete from public.profile_follows where follower_id='${U}'`);
    assert.equal(as('authenticated', U, `select count(*) from public.profile_follows`).stdout.trim(), '1');
    as('authenticated', U, `delete from public.profile_follows where followed_id='${V}'`);
    assert.equal(as('authenticated', U, `select count(*) from public.profile_follows`).stdout.trim(), '0');
  });
  check('profile messages validate recipients and bodies without allowing forged writes', () => {
    denied('anon', '', `select public.send_profile_message('${V}','Hello')`);
    assert.equal(as('authenticated', U, `select public.send_profile_message('${U}','Hello')`).stdout.trim(), 'forbidden');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${W}','Hello')`).stdout.trim(), 'not_found');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${B}','Hello')`).stdout.trim(), 'not_found');
    assert.equal(as('authenticated', B, `select public.send_profile_message('${V}','Hello')`).stdout.trim(), 'forbidden');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','   ')`).stdout.trim(), 'empty');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}',repeat('x',1501))`).stdout.trim(), 'empty');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Hello')`).stdout.trim(), 'ok');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Another message')`).stdout.trim(), 'ok');
    denied('authenticated', U, `insert into public.profile_messages(sender_id,recipient_id,body) values('${V}','${U}','Forged')`);
    denied('authenticated', U, `update public.profile_messages set read_at=now()`);
    assert.equal(as('authenticated', W, `select count(*) from public.profile_messages`).stdout.trim(), '0');
    assert.equal(as('authenticated', U, `select count(*) from public.profile_messages`).stdout.trim(), '2');
  });
  check('profile inbox and read receipts are restricted to participants', () => {
    assert.equal(as('authenticated', W, `select count(*) from public.my_profile_threads()`).stdout.trim(), '0');
    assert.equal(as('authenticated', V, `select unread from public.my_profile_threads()`).stdout.trim(), '2');
    assert.equal(sql(`select count(*) from public.notifications where user_id='${V}' and kind='profile_message' and read_at is null`).stdout.trim(), '1');
    const conversation = JSON.parse(as('authenticated', V, `select public.profile_conversation('${U}')`).stdout.trim());
    assert.equal(conversation.peer.id, U); assert.equal(conversation.messages.length, 2);
    assert.equal(conversation.messages[0].mine, false);
    assert.equal(as('authenticated', V, `select unread from public.my_profile_threads()`).stdout.trim(), '0');
    assert.equal(sql(`select count(*) from public.notifications where user_id='${V}' and kind='profile_message' and read_at is null`).stdout.trim(), '0');
    assert.equal(as('authenticated', U, `select public.profile_conversation('${W}') is null`).stdout.trim(), 't');
    denied('anon', '', `select public.profile_conversation('${U}')`);
  });
  check('either participant can block messaging, and only the blocker can unblock', () => {
    as('authenticated', V, `insert into public.profile_message_blocks(user_id,blocked_id) values('${V}','${U}')`);
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Blocked')`).stdout.trim(), 'blocked');
    assert.equal(as('authenticated', V, `select public.send_profile_message('${U}','Blocked')`).stdout.trim(), 'blocked');
    assert.equal(as('authenticated', U, `select count(*) from public.profile_message_blocks`).stdout.trim(), '0');
    as('authenticated', U, `delete from public.profile_message_blocks where user_id='${V}'`);
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Still blocked')`).stdout.trim(), 'blocked');
    denied('authenticated', U, `insert into public.profile_message_blocks(user_id,blocked_id) values('${V}','${W}')`);
    as('authenticated', V, `delete from public.profile_message_blocks where blocked_id='${U}'`);
    assert.equal(as('authenticated', V, `select public.send_profile_message('${U}','Reply')`).stdout.trim(), 'ok');
  });
  check('private profiles can reply to existing conversations but cannot receive new unsolicited threads', () => {
    sql(`update public.profiles set public_profile=false where id='${V}'`);
    assert.equal(as('authenticated', W, `select public.send_profile_message('${V}','New thread')`).stdout.trim(), 'not_found');
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Existing thread')`).stdout.trim(), 'ok');
    const conversation = JSON.parse(as('authenticated', U, `select public.profile_conversation('${V}')`).stdout.trim());
    assert.equal(conversation.peer.public_profile, false);
    sql(`update public.profiles set public_profile=true where id='${V}'`);
  });
  check('profile message rate limits and banned-account restrictions are enforced by the database', () => {
    sql(`insert into public.profile_messages(sender_id,recipient_id,body) select '${U}','${V}','Limit test' from generate_series(1,20)`);
    assert.equal(as('authenticated', U, `select public.send_profile_message('${V}','Too many')`).stdout.trim(), 'rate');
    sql(`update public.profiles set banned=true where id='${U}'`);
    assert.equal(as('authenticated', U, `select count(*) from public.profile_messages`).stdout.trim(), '0');
    assert.equal(as('authenticated', U, `select public.profile_conversation('${V}') is null`).stdout.trim(), 't');
    sql(`update public.profiles set banned=false where id='${U}'`);
  });
  check('profile reports enter the moderation queue and share campaign report limits', () => {
    as('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason,body,handled) values('${V}','${U}','stolen_identity','Profile concern',true)`);
    assert.equal(sql(`select handled from public.reports where profile_id='${V}' and reporter_id='${U}'`).stdout.trim(), 'f');
    assert.equal(as('authenticated', U, `select count(*) from public.reports where profile_id='${V}'`).stdout.trim(), '0');
    assert.equal(sql(`select count(*) from public.notifications where kind='admin_report' and payload->>'profile_id'='${V}'`).stdout.trim() !== '0', true);
    denied('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason) values('${V}','${W}','other')`);
    denied('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason) values('${U}','${U}','other')`, /unavailable/i);
    denied('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason) values('${W}','${U}','other')`, /unavailable/i);
    denied('authenticated', U, `insert into public.reports(reporter_id,reason) values('${U}','other')`, /check/i);
    denied('authenticated', U, `insert into public.reports(campaign_id,profile_id,reporter_id,reason) values('${C}','${V}','${U}','other')`, /check/i);
    as('authenticated', U, `insert into public.reports(campaign_id,reporter_id,reason) values('${C}','${U}','other')`);
    as('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason) select '${V}','${U}','other' from generate_series(1,8)`);
    denied('authenticated', U, `insert into public.reports(profile_id,reporter_id,reason) values('${V}','${U}','other')`, /limit/i);
  });
  console.log(`${checks} profile security/workflow checks passed on isolated PostgreSQL 17.`);
} finally { command(['rm', '-f', name]); }
