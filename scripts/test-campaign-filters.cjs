const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");
const { createClient } = require("@supabase/supabase-js");

const root = path.resolve(__dirname, "..");
const now = "2026-12-01T12:00:00.000Z";
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return Date.parse(now); }
}

function load(file, overrides = {}, cache = new Map()) {
  file = path.resolve(root, file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const localRequire = (name) => {
    if (Object.hasOwn(overrides, name)) return overrides[name];
    if (name === "server-only") return {};
    if (name.startsWith(".") || name.startsWith("@/")) {
      const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
      const target = [base, `${base}.ts`, `${base}.tsx`].find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
      if (target) return load(target, overrides, cache);
    }
    return require(name);
  };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: file,
  }).outputText;
  new Function("require", "module", "exports", "Date", code)(localRequire, module, module.exports, FixedDate);
  return module.exports;
}

const { periodCutoff } = load("lib/campaign-period.ts");

test("publication periods use exact UTC boundaries and calendar months", () => {
  for (const [period, expected] of [["24h", "2026-11-30"], ["7d", "2026-11-24"], ["30d", "2026-11-01"], ["12m", "2025-12-01"]]) {
    assert.equal(periodCutoff(period), `${expected}T12:00:00.000Z`);
  }
  assert.equal(periodCutoff("12m", new Date("2024-02-29T23:45:00Z")), "2023-02-28T23:45:00.000Z");
  assert.equal(periodCutoff("12m", new Date("2025-03-31T09:15:00Z")), "2024-03-31T09:15:00.000Z");
  assert.equal(periodCutoff("24h", new Date("2026-03-09T04:00:00Z")), "2026-03-08T04:00:00.000Z");
  for (const value of ["", "all", "1d", "365d", null, undefined, ["7d"]]) assert.equal(periodCutoff(value), undefined);
});

function campaign(id, patch = {}) {
  return { id, title: "Marie hospital", cause: "medical", status: "live", country_code: "HT", department: "Nord", published_at: now, created_at: "2025-01-01T00:00:00Z", ...patch };
}
const rows = [
  campaign("recent", { published_at: "2026-12-01T11:00:00Z" }),
  campaign("boundary", { published_at: "2026-11-30T12:00:00Z" }),
  campaign("older", { published_at: "2026-11-30T11:59:59.999Z" }),
  campaign("future", { published_at: "2026-12-01T12:00:00.001Z" }),
  campaign("unpublished", { published_at: null }),
  campaign("draft", { status: "draft" }),
  campaign("review", { status: "pending" }),
  campaign("completed", { status: "completed" }),
  campaign("legacy-haiti", { country_code: null }),
  campaign("legacy-diaspora", { country_code: null, department: "Diaspora" }),
  campaign("unknown-place", { country_code: null, department: null }),
  campaign("usa", { country_code: "US", department: "Diaspora" }),
];

function dataModule(fixtures, sb) {
  return load("lib/data.ts", {
    "./supabase/server": { db: async () => sb },
    "./fixtures": { FIXTURES: fixtures, fxCampaigns: rows },
  });
}

test("public fixture results combine country and publication date without exposing drafts", async () => {
  const { listCampaigns } = dataModule(true);
  const result = await listCampaigns({ country: "HT", publishedSince: periodCutoff("24h"), status: "all" });
  assert.deepEqual(result.items.map((c) => c.id), ["recent", "boundary", "completed", "legacy-haiti"]);
  assert.equal(result.total, 4);
  const page = await listCampaigns({ country: "HT", publishedSince: periodCutoff("24h"), status: "all", page: 2, perPage: 2 });
  assert.equal(page.total, 4);
  assert.deepEqual(page.items.map((c) => c.id), ["completed", "legacy-haiti"]);
  const expiredPage = await listCampaigns({ country: "HT", publishedSince: periodCutoff("24h"), status: "all", page: 9, perPage: 2 });
  assert.equal(expiredPage.page, 1);
  assert.deepEqual(expiredPage.items.map((c) => c.id), ["recent", "boundary"]);
  const us = await listCampaigns({ country: "US", status: "all" });
  assert.deepEqual(us.items.map((c) => c.id), ["usa"]);
  assert.equal((await listCampaigns({ country: "CA", status: "all" })).total, 0);
});

test("database query combines country fallback, text search, public statuses and publication bounds", async () => {
  const requests = [];
  const sb = createClient("https://database.example.test", "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url) => {
      requests.push(new URL(String(url)));
      return new Response(JSON.stringify([campaign("database-result")]), {
        status: 200, headers: { "content-type": "application/json", "content-range": "2-3/4" },
      });
    } },
  });
  const { listCampaigns } = dataModule(false, sb);
  const result = await listCampaigns({ country: "HT", publishedSince: periodCutoff("7d"), cause: "medical", q: "Marie", status: "all", sort: "updated", page: 2, perPage: 2 });
  assert.equal(result.total, 4);
  const query = requests[0].searchParams;
  assert.equal(query.get("status"), "in.(live,completed)");
  assert.equal(query.get("cause"), "eq.medical");
  assert.deepEqual(query.getAll("published_at"), ["gte.2026-11-24T12:00:00.000Z", `lte.${now}`]);
  assert.equal(query.getAll("or").length, 2, "country and text conditions must both apply");
  assert.match(query.getAll("or")[0], /country_code\.eq\.HT,and\(country_code\.is\.null,department\.not\.is\.null,department\.neq\.Diaspora\)/);
  assert.match(query.getAll("or")[1], /title\.ilike\.%Marie%/);
  assert.equal(query.get("order"), "updated_at.desc");
  assert.equal(query.get("offset"), "2");
  assert.equal(query.get("limit"), "2");
  await listCampaigns({ country: "US", publishedSince: periodCutoff("24h"), status: "all" });
  assert.equal(requests[1].searchParams.get("country_code"), "eq.US");
  await listCampaigns({ country: "invalid", publishedSince: periodCutoff("invalid"), status: "all" });
  assert.equal(requests[2].searchParams.has("country_code"), false);
  assert.equal(requests[2].searchParams.has("published_at"), false);
});

test("the public page paginates with the new filters and cannot request draft or retired status filters", async () => {
  let requested;
  const { default: Explore } = load("app/[locale]/explore/page.tsx", {
    "@/lib/external-data": { listExternalCampaigns: async () => [] },
    "next/link": { default: "a" },
    "next/navigation": { notFound: () => { throw new Error("Not found"); } },
    "@/components/Icon": { default: "span" },
    "@/components/Explore": { default: "section" },
    "@/components/Campaign": { FundraiserCard: "article" },
    "@/lib/data": {
      getCategories: async () => [{ slug: "medical", name_en: "Medical" }],
      listCampaigns: async (opts) => { requested = opts; return { items: [campaign("one")], total: 30, page: opts.page }; },
    },
  });
  const tree = await Explore({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({ q: "Marie", cause: "medical", country: "US", period: "30d", sort: "urgent", page: "2", status: "draft", place: "Nord" }) });
  assert.equal(requested.status, "all");
  assert.equal(requested.country, "US");
  assert.equal(requested.publishedSince, "2026-11-01T12:00:00.000Z");
  assert.equal(requested.department, undefined);
  const links = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (node.type === "a") links.push(new URL(node.props.href, "https://example.test"));
    visit(node.props?.children);
  }
  visit(tree);
  assert.equal(links.length, 2);
  assert.deepEqual(links.map((url) => url.searchParams.get("page")), [null, "3"]);
  for (const url of links) {
    assert.equal(url.pathname, "/en/explore");
    assert.equal(url.searchParams.get("country"), "US");
    assert.equal(url.searchParams.get("period"), "30d");
    assert.equal(url.searchParams.get("category"), "medical");
    assert.equal(url.searchParams.has("cause"), false);
    assert.equal(url.searchParams.get("q"), "Marie");
    assert.equal(url.searchParams.get("sort"), "urgent");
    assert.equal(url.searchParams.has("status"), false);
    assert.equal(url.searchParams.has("place"), false);
  }
});

test("an expired database result page retries once at page one while other errors remain errors", async () => {
  const requests = [];
  let errorCode = "PGRST103";
  const sb = createClient("https://database.example.test", "public-test-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (url) => {
      const query = new URL(String(url)).searchParams;
      requests.push(query);
      const expired = query.get("offset") !== "0";
      return new Response(JSON.stringify(expired ? { code: errorCode, message: "Invalid range" } : []), {
        status: expired ? 416 : 200, headers: { "content-type": "application/json", "content-range": "*/0" },
      });
    } },
  });
  const { listCampaigns } = dataModule(false, sb);
  assert.deepEqual(await listCampaigns({ country: "HT", q: "Marie", publishedSince: periodCutoff("7d"), status: "all", page: 3 }), { items: [], total: 0, page: 1 });
  assert.equal(requests.length, 2);
  assert.equal(requests[1].get("offset"), "0");
  for (const key of ["or", "published_at", "status"]) assert.deepEqual(requests[1].getAll(key), requests[0].getAll(key));
  errorCode = "42501";
  const originalError = console.error;
  console.error = () => {};
  try { await assert.rejects(listCampaigns({ page: 3 }), /temporarily unavailable/); }
  finally { console.error = originalError; }
  assert.equal(requests.length, 3, "authorization errors must not trigger a retry");
});

test("an expired page redirects to the first page with its current filters", async () => {
  const { default: Explore } = load("app/[locale]/explore/page.tsx", {
    "@/lib/external-data": { listExternalCampaigns: async () => [] },
    "next/link": { default: "a" },
    "next/navigation": { redirect: (href) => { throw Object.assign(new Error("Redirect"), { href }); } },
    "@/components/Icon": { default: "span" },
    "@/components/Explore": { default: "section" },
    "@/components/Campaign": { FundraiserCard: "article" },
    "@/lib/data": { getCategories: async () => [{ slug: "medical", name_en: "Medical" }], listCampaigns: async () => ({ items: [], total: 0, page: 1 }) },
  });
  await assert.rejects(Explore({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({ q: "Marie", category: "medical", country: "HT", period: "7d", sort: "urgent", page: "2", status: "completed", place: "Nord" }) }), (error) => {
    const url = new URL(error.href, "https://example.test");
    assert.equal(url.pathname, "/en/explore");
    assert.deepEqual(Object.fromEntries(url.searchParams), { q: "Marie", category: "medical", country: "HT", period: "7d", sort: "urgent" });
    return true;
  });
});
