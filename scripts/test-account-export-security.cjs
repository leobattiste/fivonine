const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const name = `fivonine-export-test-${process.pid}`;
const image = process.env.FIVONINE_TEST_POSTGRES_IMAGE || "postgres:17";
const docker = args => ["--host=unix:///var/run/docker.sock", ...args];
const run = (args, input) => spawnSync("docker", docker(args), { input, encoding: "utf8", maxBuffer: 12 * 1024 * 1024 });
function sql(source, mayFail = false) {
  const r = run(["exec", "-i", name, "psql", "-qAt", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], source);
  if (r.status && !mayFail) throw new Error(r.stderr); return r;
}
function as(uid, source, aal = "aal1", role = "authenticated", mayFail = false) {
  return sql(`begin; set local role ${role}; set local "request.jwt.claim.sub"='${uid}'; set local "request.jwt.claims"='${JSON.stringify({ sub: uid, aal, user_metadata: { role: "admin", sub: V } })}'; ${source}; rollback;`, mayFail);
}
const U="91000000-0000-4000-8000-000000000001", V="91000000-0000-4000-8000-000000000002", W="91000000-0000-4000-8000-000000000003", A="91000000-0000-4000-8000-000000000004";
const C="92000000-0000-4000-8000-000000000001", D="92000000-0000-4000-8000-000000000002";
const exported = (id, aal) => JSON.parse(as(id, "select public.export_my_account_data()", aal).stdout.trim());
let checks = 0;
const check = (label, fn) => { fn(); checks++; console.log(`PASS ${label}`); };
if (process.env.NODE_TEST_CONTEXT) {
  require("node:test").test("account export database security suite", { skip: "Run node scripts/test-account-export-security.cjs explicitly (requires Docker)." }, () => {});
} else try {
  const started = run(["run", "--rm", "-d", "--name", name, "--tmpfs", "/var/lib/postgresql/data:rw,size=256m", "-e", "POSTGRES_PASSWORD=local-test-only", image]);
  if (started.status) throw new Error(started.stderr);
  let ready = false;
  const deadline=Date.now()+45000;
  while(Date.now()<deadline) {
    if (run(["exec", name, "pg_isready", "-U", "postgres"]).status===0) { ready=true; break; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,100);
  }
  if(!ready) { const logs=run(["logs",name]);throw new Error("Isolated PostgreSQL startup timed out: "+logs.stdout+logs.stderr); }
  sql(fs.readFileSync(path.join(__dirname,"verification-bootstrap.sql"),"utf8"));
  sql(fs.readFileSync(path.join(root,"supabase/schema.sql"),"utf8"));
  // Replay the export's actual dependencies, avoiding the unrelated historical RPC
  // return-type conflicts covered by launch task 12.
  for (const file of ["20261125071612_account_settings_privacy_security.sql", "20261125072633_enforce_public_profile_privacy_and_deletion_alerts.sql", "20261126054128_fundraiser_country_role_and_ten_photos.sql", "20261127170000_fundraiser_budget_breakdown.sql", "20261201050730_profile_social_actions.sql", "20261201052911_campaign_comments.sql", "20261201053658_comment_permissions_and_admin_roles.sql", "20261202000318_enforce_session_assurance.sql"]) {
    sql(fs.readFileSync(path.join(root,"supabase/migrations",file),"utf8"));
  }
  sql(fs.readFileSync(path.join(root,"supabase/migrations/20261201230910_account_data_export.sql"),"utf8"));
  sql(fs.readFileSync(path.join(root,"supabase/migrations/20261202094704_campaign_proof_choices.sql"),"utf8"));
  sql(`insert into auth.users(id,email,raw_user_meta_data) values
    ('${U}','export-u@example.test','{"display_name":"Export U"}'),('${V}','export-v@example.test','{"display_name":"Export V"}'),
    ('${W}','export-w@example.test','{"display_name":"Export W"}'),('${A}','export-a@example.test','{"display_name":"Export Admin"}');
    update public.profiles set role='admin' where id='${A}';`);
  // Bulk fixtures bypass write/rate-limit/notification triggers inside this local
  // transaction; the real grants, RLS policies and export functions remain enabled.
  sql(`begin; set local session_replication_role=replica;
    insert into public.campaigns(id,owner_id,slug,title,story,cause,country_code,department) values
      ('${C}','${U}','export-campaign-u','Export campaign U','A sufficiently detailed account export test story.','medical','HT','Nord'),
      ('${D}','${V}','export-campaign-v','Export campaign V','Another sufficiently detailed account export story.','medical','HT','Ouest');
    insert into public.campaign_private(campaign_id,contact_email,id_front_path,review_note,identity_checked_by,identity_evidence_hash,proof_choices) values
      ('${C}','private-u@example.test','u/identity.webp','STAFF-ONLY','${A}','STAFF-HASH','{"identity":"passport","evidence":{"medical":["u/private-medical.pdf"]}}'),('${D}','private-v@example.test','v/identity.webp','OTHER-STAFF','${A}','OTHER-HASH','{"identity":"national_id","evidence":{"legal":["OTHER-PRIVATE-PROOF"]}}');
    insert into public.support_methods(campaign_id,method,details) values('${C}','moncash','Account U'),('${D}','moncash','Account V');
    insert into public.contact_messages(user_id,email,body) values('${U}','export-u@example.test','Own contact'),('${V}','export-v@example.test','Other contact'),(null,'export-u@example.test','Matching email is not ownership');
    insert into public.reports(campaign_id,reporter_id,reason,body) values('${D}','${U}','other','Own report'),('${C}','${V}','other','Other report about own campaign');
    insert into public.appeals(user_id,campaign_id,body,admin_note) values('${U}','${C}','Please reconsider my campaign.','Response visible to member');
    insert into public.campaign_changes(campaign_id,author_id,payload) values('${C}','${U}','{"title":"Proposed title"}');
    insert into public.account_deletion_requests(user_id) values('${U}'),('${V}');
    insert into public.profile_follows(follower_id,followed_id) values('${U}','${V}'),('${V}','${W}'),('${W}','${U}');
    insert into public.profile_message_blocks(user_id,blocked_id) values('${U}','${W}'),('${V}','${U}');
    insert into public.profile_messages(sender_id,recipient_id,body) values('${U}','${V}','Outgoing'),('${V}','${U}','Incoming'),('${V}','${W}','Unrelated');
    insert into public.campaign_comments(campaign_id,author_id,body) values('${C}','${U}','Own comment'),('${C}','${V}','Other comment on own campaign');
    insert into public.campaign_comments(campaign_id,author_id,body,deleted_at) values('${D}','${U}','[deleted]',now());
    insert into public.campaign_comments(campaign_id,author_id,body,created_at) select '${C}','${U}','Older comment '||n,now()-n*interval '1 hour' from generate_series(1,1005)n;
    insert into public.messages(campaign_id,supporter_id,sender_id,body) values('${C}','${V}','${V}','To owner U'),('${C}','${V}','${U}','From owner U'),('${D}','${U}','${V}','To supporter U'),('${D}','${W}','${V}','Unrelated thread');
    insert into public.message_blocks(campaign_id,supporter_id,blocked_by) values('${C}','${V}','${U}'),('${D}','${W}','${V}');
    insert into public.campaign_stats(campaign_id,views,shares) values('${C}',7,2),('${D}',3,1);
    insert into public.bookmarks(user_id,campaign_id) values('${U}','${D}'),('${V}','${C}');
    insert into public.contributions(campaign_id,user_id,amount,currency,method) values('${D}','${U}',20,'USD','moncash'),('${C}','${V}',30,'USD','moncash');
    insert into public.notifications(user_id,kind,payload) values('${U}','message','{"body":"Own notification"}'),('${V}','message','{"body":"Other notification"}');
    insert into public.vouches(campaign_id,voucher_id,role,statement) values('${D}','${U}','neighbor','A sufficiently detailed statement.');
    insert into public.campaign_members(campaign_id,user_id) values('${D}','${U}');
    insert into public.campaign_updates(campaign_id,author_id,body) values('${C}','${U}','My campaign update'),('${C}','${V}','Other campaign update');
    commit;`);
  const own = exported(U);
  check("self export includes protected submissions, follows, messages and comments", () => {
    assert.equal(Object.keys(own).length,22);
    for (const key of ["profile","fundraisers","contact_messages","reports","appeals","proposed_changes","deletion_requests","bookmarks","support_records","vouches","notifications","team_memberships","authored_updates"]) assert.equal(own[key].length,1,key);
    assert.deepEqual(own.follows.map(x=>x.followed_id),[V]);
    assert.deepEqual(own.profile_messages.map(x=>x.body).sort(),["Incoming","Outgoing"]);
    assert.equal(own.messages.length,3);
    assert.deepEqual(own.profile_message_blocks,[{user_id:U,blocked_id:W}]);
    assert.equal(own.message_blocks.length,1); assert.equal(own.owned_campaign_stats[0].views,7);
  });
  check("all personal comments export past row caps, including retained deletion metadata", () => {
    assert.equal(own.campaign_comments.length,1007);
    assert.ok(own.campaign_comments.some(x=>x.body==="[deleted]"&&x.deleted_at));
    assert.ok(own.campaign_comments.every(x=>x.author_id===U));
  });
  check("campaign ownership does not expose someone else's reports, support or private details", () => {
    assert.equal(own.reports[0].reporter_id,U); assert.equal(own.reports[0].campaign_id,D);
    assert.equal(own.support_records[0].user_id,U);
    assert.deepEqual(own.owned_fundraiser_private_details.map(x=>x.contact_email),["private-u@example.test"]);
    assert.equal(own.owned_fundraiser_payment_methods[0].details,"Account U");
    assert.doesNotMatch(JSON.stringify(own),/STAFF-ONLY|STAFF-HASH|OTHER-HASH|Unrelated|Matching email/);
    const other=exported(V);assert.equal(other.campaign_comments.length,1);assert.equal(other.reports[0].reporter_id,V);
    assert.equal(exported(A).fundraisers.length,0,"admin export must still be self-only");
  });
  check("the export does not broaden direct table privileges or policies", () => {
    assert.equal(as(U,"select count(*) from public.contact_messages").stdout.trim(),"0");
    assert.equal(as(U,"select count(*) from public.reports").stdout.trim(),"0");
    assert.notEqual(as(U,"select * from public.campaign_comments","aal1","authenticated",true).status,0);
    assert.notEqual(as(U,"select * from public.messages","aal1","authenticated",true).status,0);
  });
  check("proof selections stay owner-only, export completely and reject non-object metadata", () => {
    assert.deepEqual(own.owned_fundraiser_private_details[0].proof_choices,{identity:'passport',evidence:{medical:['u/private-medical.pdf']}});
    assert.doesNotMatch(JSON.stringify(own),/OTHER-PRIVATE-PROOF/);
    assert.equal(as(V,`select count(*) from public.campaign_private where campaign_id='${C}'`).stdout.trim(),'0');
    const invalid=as(U,`update public.campaign_private set proof_choices='[]'::jsonb where campaign_id='${C}'`,'aal1','authenticated',true);
    assert.notEqual(invalid.status,0);assert.match(invalid.stderr,/campaign_proof_choices_object/);
    assert.notEqual(as('',`select proof_choices from public.campaign_private`,'aal1','anon',true).status,0);
  });
  check("anonymous, missing-subject and target-user override calls are rejected", () => {
    for(const [id,role,source] of [["","anon","select public.export_my_account_data()"],["","authenticated","select public.export_my_account_data()"],[U,"authenticated",`select public.export_my_account_data('${V}')`]]) {
      assert.notEqual(as(id,source,"aal1",role,true).status,0);
    }
  });
  check("restricted members can export their own retained history", () => {
    sql(`update public.profiles set banned=true where id='${U}'`);
    const restricted=exported(U);assert.equal(restricted.profile[0].banned,true);assert.equal(restricted.profile_messages.length,2);
    sql(`update public.profiles set banned=false where id='${U}'`);
  });
  check("MFA is enforced for direct RPC requests and never exports factor secrets", () => {
    sql(`insert into auth.mfa_factors(user_id,status,secret) values('${U}','verified','FACTOR-SECRET')`);
    const rejected=as(U,"select public.export_my_account_data()","aal1","authenticated",true);assert.notEqual(rejected.status,0);assert.match(rejected.stderr,/Two-factor/);
    const verified=exported(U,"aal2");assert.equal(verified.profile[0].id,U);assert.doesNotMatch(JSON.stringify(verified),/FACTOR-SECRET/);
  });
  check("only the private helper is privileged and the exposed wrapper is an invoker", () => {
    assert.equal(sql("select string_agg(n.nspname||':'||p.prosecdef::text,',' order by n.nspname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname='export_my_account_data'").stdout.trim(),"private:true,public:false");
    assert.equal(sql("select has_function_privilege('anon','public.export_my_account_data()','execute')").stdout.trim(),"f");
  });
  console.log(`${checks} isolated export/security checks passed.`);
} finally { run(["rm","-f","-v",name]); }
