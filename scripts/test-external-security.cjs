const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const name = `fivonine-external-test-${process.pid}`;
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
  require("node:test").test("external campaign database security suite", { skip: "Run node scripts/test-external-security.cjs explicitly (requires Docker)." }, () => {});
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
  sql(fs.readFileSync(path.join(root,"supabase/migrations/20261201095000_campaign_categories.sql"),"utf8"));
  const migration=fs.readdirSync(path.join(root,"supabase/migrations")).find(x=>x.endsWith('_curated_external_campaigns.sql'));
  sql(fs.readFileSync(path.join(root,"supabase/migrations",migration),"utf8"));
  sql(`insert into auth.users(id,email) values('${U}','member@example.test'),('${A}','admin@example.test'); update public.profiles set role='admin' where id='${A}'; insert into auth.mfa_factors(user_id,status,secret) values('${A}','verified','local-only');`);
  const target='eee00000-0000-4000-8000-000000000001';
  const count=(uid,aal='aal1',role='authenticated')=>as(uid,'select count(*) from public.external_campaigns',aal,role).stdout.trim();
  check('published summaries and curator profiles are public',()=>{ assert.equal(count('','aal1','anon'),'4');assert.equal(as('','select name from public.curator_profiles','aal1','anon').stdout.trim(),'Yonkoutmen');});
  sql(`update public.external_campaigns set status='draft' where id='${target}'`);
  check('drafts are hidden from anonymous and regular members',()=>{assert.equal(count('','aal1','anon'),'3');assert.equal(count(U),'3');});
  const payload={id:target,title:{en:'Updated campaign title'},summary:{en:'An original factual summary for the existing campaign.'},source_url:'https://gofundme.com/f/support-for-families-affected-by-haiti-and-crisis',organizer:'Original organizer',category:'emergency',country_code:'HT',location:'Haiti',status:'published'};
  const save=`select public.save_external_campaign('${JSON.stringify(payload)}'::jsonb)`;
  check('member cannot promote, mutate, delete or call admin RPC',()=>{for(const query of [save,`insert into public.curator_profiles values('fake','Fake','{"en":"Fake profile"}')`])assert.notEqual(as(U,query,'aal1','authenticated',true).status,0);assert.equal(as(U,`with changed as (update public.external_campaigns set status='published' where id='${target}' returning id) select count(*) from changed`).stdout.trim(),'0');assert.equal(as(U,`with changed as (delete from public.external_campaigns returning id) select count(*) from changed`).stdout.trim(),'0');});
  check('enrolled admin must complete MFA for reads and writes',()=>{assert.equal(count(A),'3');assert.notEqual(as(A,save,'aal1','authenticated',true).status,0);assert.equal(count(A,'aal2'),'4');});
  check('admin saves atomically record an audit entry',()=>{const result=as(A,`${save};select action from public.audit_log where target_id='${target}'`,'aal2');assert.match(result.stdout,/external_campaign_saved/);});
  check('noncampaign domains are rejected by the database',()=>{const bad=save.replace('https://gofundme.com/f/support-for-families-affected-by-haiti-and-crisis','https://evil.example/f/campaign');assert.notEqual(as(A,bad,'aal2','authenticated',true).status,0);});
  check('banned admins lose editing access',()=>{sql(`update public.profiles set banned=true where id='${A}'`);assert.notEqual(as(A,save,'aal2','authenticated',true).status,0);});
  check('public cannot execute admin functions and RPCs preserve RLS',()=>{assert.equal(sql("select has_function_privilege('anon','public.save_external_campaign(jsonb)','execute')").stdout.trim(),'f');assert.equal(sql("select prosecdef from pg_proc where proname='save_external_campaign'").stdout.trim(),'f');});
  console.log(`${checks} isolated external campaign security checks passed.`);
} finally { run(["rm","-f","-v",name]); }
