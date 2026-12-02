const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'), {fileName:filename,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);
const { proofOptions, normalizeProofChoices, IDENTITY_TYPES, PROOF_TYPES } = require('../lib/campaign-proof.ts');
const { campaignProof } = require('../lib/dict/campaign-proof.ts');
const { emptyForm, deviceDraft } = require('../lib/form.ts');
const { formFromSaved } = require('../lib/form-initial.ts');
const { fxMine, fxPrivate, fxMethods } = require('../lib/fixtures.ts');

test('proof suggestions reflect the recipient and category without discarding earlier choices',()=>{
  const empty=normalizeProofChoices(null,[]);
  assert.deepEqual(proofOptions('self','__proto__',empty),['other']);
  const self=proofOptions('self','medical',empty);
  assert.ok(self.includes('medical'));assert.ok(!self.includes('authorization'));assert.ok(!self.includes('organization_registration'));
  const other=proofOptions('family','education',empty);
  for(const type of ['authorization','relationship','education','other'])assert.ok(other.includes(type));
  assert.ok(!other.includes('medical'));
  const org=proofOptions('organization','community',empty);
  for(const type of ['organization_registration','authorization','project_plan'])assert.ok(org.includes(type));
  const selected=normalizeProofChoices({identity:'passport',evidence:{medical:['owned/medical.webp']}},['owned/medical.webp']);
  assert.ok(proofOptions('self','education',selected).includes('medical'));
});

test('proof normalization rejects unknown classifications and unattached paths and bounds attachments',()=>{
  const documents=Array.from({length:10},(_,i)=>`owned/document-${i}.webp`);
  const selected=normalizeProofChoices({identity:'role-admin',evidence:{medical:[documents[0],documents[0],'other/private.webp',null,documents[1]],education:[documents[1],documents[2]],unknown:documents,other:[],budget:documents}},documents);
  assert.equal(selected.identity,'government_id');
  assert.deepEqual(selected.evidence.medical,documents.slice(0,2));
  assert.deepEqual(selected.evidence.education,[documents[2]]);
  assert.ok(Object.hasOwn(selected.evidence,'other'));assert.ok(!Object.hasOwn(selected.evidence,'unknown'));
  const paths=Object.values(selected.evidence).flat();
  assert.equal(new Set(paths).size,paths.length);assert.ok(paths.length<=8);
  assert.ok(paths.every(path=>documents.slice(0,8).includes(path)));
  for(const invalid of [null,[],{}, {identity:{role:'admin'},evidence:[]}])assert.equal(normalizeProofChoices(invalid,[]).identity,'government_id');
});

test('saved and legacy campaign drafts restore private choices without writing them to device drafts',()=>{
  const proof={identity:'passport',evidence:{medical:['owned/private-medical.webp']}};
  const data={campaign:fxMine[0],priv:{...fxPrivate,documents:['owned/private-medical.webp'],proof_choices:proof},methods:fxMethods};
  const restored=formFromSaved(data,null,'member@example.test');
  assert.deepEqual(restored.priv.proof_choices,proof);
  const serialized=deviceDraft(restored);
  assert.ok(!Object.hasOwn(JSON.parse(serialized),'priv'));assert.ok(!serialized.includes('owned/private-medical.webp'));
  const legacy=formFromSaved({...data,priv:{...data.priv,proof_choices:undefined}},null,'member@example.test');
  assert.deepEqual(legacy.priv.proof_choices,{identity:'government_id',evidence:{}});
  assert.deepEqual(legacy.priv.documents,['owned/private-medical.webp']);
  assert.deepEqual(emptyForm('en').priv.proof_choices,{identity:'government_id',evidence:{}});
});

test('proof choices have complete native labels in all four languages',()=>{
  for(const locale of ['en','fr','ht','es']){
    const copy=campaignProof[locale];
    for(const type of IDENTITY_TYPES)assert.ok(copy.identity[type]?.trim(),`${locale}: ${type}`);
    for(const type of PROOF_TYPES)assert.ok(copy.evidence[type]?.trim(),`${locale}: ${type}`);
    if(locale!=='en')assert.notEqual(copy.identityLabel,campaignProof.en.identityLabel);
  }
});
