const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

const user = { id: "91000000-0000-4000-8000-000000000001", email: "export@example.test", created_at: "2026-01-01T00:00:00Z", email_confirmed_at: "2026-01-01T00:01:00Z", app_metadata: { internal: "excluded" }, identities: [{ secret: "excluded" }] };
const assuranceModule = { exports: {} };
new Function("module", "exports", ts.transpileModule(fs.readFileSync(path.resolve(__dirname,"../lib/assurance.ts"),"utf8"), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(assuranceModule,assuranceModule.exports);
function snapshot() {
  const names = ["profile", "fundraisers", "bookmarks", "support_records", "vouches", "notifications", "contact_messages", "reports", "appeals", "team_memberships", "authored_updates", "proposed_changes", "deletion_requests", "follows", "profile_messages", "campaign_comments", "profile_message_blocks", "messages", "message_blocks", "owned_fundraiser_private_details", "owned_fundraiser_payment_methods", "owned_campaign_stats"];
  return { ...Object.fromEntries(names.map(name => [name, []])), profile: [{ id: user.id }] };
}
function harness({ configured = true, member = user, authError = null, aal = { currentLevel: "aal1", nextLevel: "aal1" }, aalError = null, records = snapshot(), error = null, reject = false } = {}) {
  const calls = [];
  const sb = {
    auth: { getUser: async () => ({ data: { user: member }, error: authError }), mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: aal, error: aalError }) } },
    rpc: async (...args) => { calls.push(args); if (reject) throw new Error("Provider-private-details"); return { data: records, error }; },
    from: () => { throw new Error("Exports must use the self-only snapshot"); },
  };
  const filename = path.resolve(__dirname, "../app/api/account/export/route.ts");
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)(name => name === "@/lib/supabase/server" ? { db: async () => configured ? sb : null } : name === "@/lib/assurance" ? assuranceModule.exports : require(name), module, module.exports);
  return { GET: module.exports.GET, calls };
}
function privateHeaders(response) {
  assert.match(response.headers.get("cache-control"), /private, no-store/);
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
}

test("account exports reject missing configuration and unauthenticated requests before data access", async () => {
  for (const [options, status] of [[{ configured: false }, 503], [{ member: null }, 401], [{ authError: { code: "bad_jwt" } }, 401]]) {
    const h = harness(options), response = await h.GET();
    assert.equal(response.status, status); privateHeaders(response); assert.equal(h.calls.length, 0);
    assert.equal(response.headers.has("content-disposition"), false);
  }
});

test("account exports fail closed for incomplete or unavailable MFA verification", async () => {
  for (const options of [{ aal: { currentLevel: "aal1", nextLevel: "aal2" } }, { aalError: { code: "unavailable" } }, { aal: null }]) {
    const h = harness(options), response = await h.GET();
    assert.equal(response.status, 403); privateHeaders(response); assert.equal(h.calls.length, 0);
  }
});

test("verified members receive a private JSON attachment with only supported account metadata", async () => {
  const records = { ...snapshot(), follows: [{ followed_id: "peer" }], profile_messages: [{ body: "My conversation" }], campaign_comments: [{ body: "My comment" }] };
  const h = harness({ records, aal: { currentLevel: "aal2", nextLevel: "aal2" } }), response = await h.GET();
  assert.equal(response.status, 200); privateHeaders(response);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.match(response.headers.get("content-disposition"), /^attachment; filename="yon-kout-men-account-data.json"$/);
  const payload = await response.json();
  assert.ok(Number.isFinite(Date.parse(payload.exported_at)));
  assert.deepEqual(payload.account, { id: user.id, email: user.email, email_confirmed_at: user.email_confirmed_at, created_at: user.created_at });
  assert.deepEqual(payload.records, records);
  assert.deepEqual(h.calls, [["export_my_account_data"]]);
  assert.doesNotMatch(JSON.stringify(payload), /excluded|identities|app_metadata/);
});

test("request parameters cannot select a different account for an export", async () => {
  const h = harness();
  const response = await h.GET(new Request("https://example.test/api/account/export?user_id=someone-else&role=admin"));
  assert.equal((await response.json()).account.id, user.id);
  assert.deepEqual(h.calls, [["export_my_account_data"]]);
});

test("export failures never return partial data or provider details", async () => {
  const logged = [], original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    const incomplete = snapshot(); delete incomplete.follows;
    for (const options of [{ error: { message: "Provider-private-details" } }, { reject: true }, { records: null }, { records: [] }, { records: "Provider-private-details" }, { records: incomplete }, { records: { ...snapshot(), profile: [{ id: "someone-else" }] } }]) {
      const h = harness(options), response = await h.GET();
      assert.equal(response.status, 503); privateHeaders(response);
      assert.deepEqual(await response.json(), { error: "Export temporarily unavailable" });
      assert.equal(response.headers.has("content-disposition"), false);
    }
  } finally { console.error = original; }
  assert.doesNotMatch(logged.join("\n"), /Provider-private-details|export@example/);
});
