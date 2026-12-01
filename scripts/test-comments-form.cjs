const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const ts = require('typescript');
const { chromium } = require('playwright-core');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
// Run the real component and React action state. Replace only server and navigation boundaries.
function bundle() {
  const modules = [], ids = new Map();
  const virtual = {
    'next/link': `const React=require('react'); exports.__esModule=true; exports.default=({children,prefetch,...props})=>React.createElement('a',props,children);`,
    [path.join(root,'app/actions.ts')]: 'exports.postCampaignComment=async(_,data)=>window.__post(data); exports.deleteCampaignComment=async(_,data)=>window.__delete(data);',
    [path.join(root,'lib/format.ts')]: 'exports.fmtDate=value=>value.slice(0,10);',
    [path.join(root,'components/Icon.tsx')]: 'exports.__esModule=true; exports.default=()=>null;',
  };
  function add(file) {
    if(ids.has(file))return ids.get(file);
    const id=modules.length; ids.set(file,id); modules.push(null);
    const source=virtual[file] ?? fs.readFileSync(file,'utf8');
    const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
    const imports={};
    for(const match of code.matchAll(/require\(["']([^"']+)["']\)/g)) {
      const name=match[1]; let resolved;
      if(name==='next/link') resolved=name;
      else if(name.startsWith('.')||name.startsWith('@/')) {
        const base=name.startsWith('@/')?path.join(root,name.slice(2)):path.resolve(path.dirname(file),name);
        resolved=[base,base+'.ts',base+'.tsx',base+'.js',path.join(base,'index.js')].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
        if(!resolved)throw new Error('Cannot resolve '+name+' from '+file);
      } else resolved=require.resolve(name,{paths:[path.dirname(file)]});
      imports[name]=add(resolved);
    }
    modules[id]={code,imports};return id;
  }
  const component=add(path.join(root,'components/CampaignComments.tsx')), react=add(require.resolve('react')), client=add(require.resolve('react-dom/client'));
  return `(function(){const process={env:{NODE_ENV:'production'}}; const modules={${modules.map((m,i)=>`${i}:{code:function(module,exports,require){${m.code}\n},imports:${JSON.stringify(m.imports)}}`).join(',')}};const cache={};
  function load(id){if(cache[id])return cache[id].exports;const module=cache[id]={exports:{}};modules[id].code(module,module.exports,name=>load(modules[id].imports[name]));return module.exports;}
  const React=load(${react}),root=load(${client}).createRoot(document.getElementById('root')),Component=load(${component}).default;
  window.__calls=[];window.__next={ok:true,message:'Posted'};
  window.__post=async data=>{window.__calls.push({kind:'post',...Object.fromEntries(data)});await new Promise(r=>setTimeout(r,80));return window.__next;};
  window.__delete=async data=>{window.__calls.push({kind:'delete',...Object.fromEntries(data)});return {ok:true,message:'Removed'};};
  window.__mount=(overrides={})=>root.render(React.createElement(Component,{locale:'en',campaignId:'00000000-0000-0000-0000-000000000001',slug:'test-campaign',viewer:{banned:false},data:{total:1,page:1,pages:1,items:[{id:'00000000-0000-0000-0000-000000000020',body:'A public comment',created_at:'2026-12-01T01:00:00Z',author_id:null,username:null,name:null,organizer:false,can_delete:true}]},...overrides}));window.__mount();})();`;

}
test('Comments submit only their own fields, reset on success, preserve failures and confirm deletion', async()=>{
  const js=bundle();const server=http.createServer((req,res)=>{res.setHeader('content-type',req.url==='/bundle.js'?'application/javascript':'text/html');res.end(req.url==='/bundle.js'?js:'<!doctype html><div id="root"></div><script src="/bundle.js"></script>');});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try {
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
    const input=page.getByRole('textbox');await input.fill('My first comment');await page.getByRole('button',{name:'Post comment',exact:true}).click();await page.getByRole('status').filter({hasText:'Posted'}).waitFor();
    assert.equal(await input.inputValue(),'');
    assert.deepEqual(await page.evaluate(()=>window.__calls[0]),{kind:'post',locale:'en',campaign_id:'00000000-0000-0000-0000-000000000001',comments_page:'1',body:'My first comment'});
    await page.evaluate(()=>{window.__next={ok:false,message:'Try again later'};});await input.fill('Keep this draft');await page.getByRole('button',{name:'Post comment',exact:true}).click();await page.getByRole('status').filter({hasText:'Try again later'}).waitFor();assert.equal(await input.inputValue(),'Keep this draft');
    await page.getByRole('button',{name:'Delete',exact:true}).click();assert.equal(await page.evaluate(()=>window.__calls.filter(x=>x.kind==='delete').length),0);
    await page.getByRole('button',{name:'Delete this comment?',exact:true}).click();await page.getByRole('status').filter({hasText:'Removed'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.__calls.find(x=>x.kind==='delete')),{kind:'delete',locale:'en',comment_id:'00000000-0000-0000-0000-000000000020'});
    await page.evaluate(()=>window.__mount({viewer:null,data:{items:[],total:0,page:1,pages:1}}));await page.getByRole('link',{name:'Sign in to comment'}).waitFor();assert.equal(await page.getByRole('textbox').count(),0);
  } finally {await browser?.close();await new Promise(r=>server.close(r));}
});
