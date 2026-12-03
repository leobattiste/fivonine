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

const {originalCampaignUrl,localized,matchesExternal}=load('lib/external-campaigns.ts');
const {externalSeeds,curatorSeed}=load('lib/external-seeds.ts');
test('canonical source links reject untrusted hosts and unsafe protocols',()=>{
 for(const bad of ['http://gofundme.com/f/help','https://gofundme.com.evil.test/f/help','https://evil.test/givebutter.com/campaign','https://user:pass@givebutter.com/campaign','javascript:alert(1)','https://gofundme.com:444/f/help','https://gofundme.com/f/%2fadmin','https://gofundme.com/profile/name'])assert.equal(originalCampaignUrl(bad),null,bad);
 assert.equal(originalCampaignUrl('https://www.gofundme.com/f/help-a-family/?utm_source=x#donate'),'https://gofundme.com/f/help-a-family');
 assert.equal(originalCampaignUrl('https://givebutter.com/khcamp?utm_source=x'),'https://givebutter.com/khcamp');
});
test('curated discovery uses category, country, multilingual search and original publication dates',()=>{
 const c=externalSeeds[2];assert.equal(matchesExternal(c,{country:'DO',category:'immigration-relocation',q:'paspò'}),true);
 assert.equal(matchesExternal(c,{country:'HT'}),false);assert.equal(matchesExternal(c,{category:'medical'}),false);
 assert.equal(matchesExternal(c,{since:'2026-12-02T00:00:00Z'}),false);
 assert.equal(matchesExternal(externalSeeds[3],{since:'2025-01-01T00:00:00Z'}),false,'Unknown publication date cannot be treated as recently published');
 assert.equal(matchesExternal(externalSeeds[0],{emergency:true}),true);
});
test('every initial summary has all languages and canonical donation links',()=>{
 for(const c of externalSeeds){assert.equal(originalCampaignUrl(c.source_url),c.source_url);for(const locale of ['en','fr','ht','es']){assert.ok(c.summary[locale].length>20);assert.ok(localized(curatorSeed.bio,locale));}}
 assert.equal(localized({en:'English',fr:''},'fr'),'English');
});
