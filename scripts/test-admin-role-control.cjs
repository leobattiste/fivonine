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
    [path.join(root,'app/admin-actions.ts')]: 'exports.setRole=async(_,data)=>window.__role(data);',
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
  const component=add(path.join(root,'components/AdminRoleControl.tsx')), react=add(require.resolve('react')), client=add(require.resolve('react-dom/client'));
  return `(function(){const process={env:{NODE_ENV:'production'}}; const modules={${modules.map((m,i)=>`${i}:{code:function(module,exports,require){${m.code}\n},imports:${JSON.stringify(m.imports)}}`).join(',')}};const cache={};
  function load(id){if(cache[id])return cache[id].exports;const module=cache[id]={exports:{}};modules[id].code(module,module.exports,name=>load(modules[id].imports[name]));return module.exports;}
  const React=load(${react}),root=load(${client}).createRoot(document.getElementById('root')),Component=load(${component}).default;
  window.__calls=[];window.__next={ok:true,message:'Admin access granted.'};
  window.__role=async data=>{window.__calls.push(Object.fromEntries(data));await new Promise(r=>setTimeout(r,80));return window.__next;};
  window.__mount=(overrides={})=>root.render(React.createElement(Component,{key:'peer',locale:'en',id:'00000000-0000-0000-0000-000000000009',name:'Jane Doe',role:'user',banned:false,...overrides}));window.__mount();})();`;

}
test('Admin access requires confirmation, submits the selected person and shows results', async()=>{
  const js=bundle();const server=http.createServer((req,res)=>{res.setHeader('content-type',req.url==='/bundle.js'?'application/javascript':'text/html');res.end(req.url==='/bundle.js'?js:'<!doctype html><div id="root"></div><script src="/bundle.js"></script>');});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
  try {
    browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole('button',{name:'Make admin',exact:true}).click();assert.equal(await page.evaluate(()=>window.__calls.length),0);
    await page.getByRole('button',{name:'Confirm: make Jane Doe an admin',exact:true}).click();await page.getByRole('status').filter({hasText:'Admin access granted.'}).waitFor();
    assert.deepEqual(await page.evaluate(()=>window.__calls[0]),{locale:'en',user_id:'00000000-0000-0000-0000-000000000009',role:'admin'});
    await page.evaluate(()=>window.__mount({role:'admin'}));await page.getByRole('button',{name:'Remove admin',exact:true}).waitFor();
    assert.equal(await page.getByRole('status').filter({hasText:'Admin access granted.'}).count(),1);
    await page.evaluate(()=>{window.__next={ok:false,message:'The role could not be saved.'};});await page.getByRole('button',{name:'Remove admin',exact:true}).click();
    await page.getByRole('button',{name:'Confirm: remove admin access from Jane Doe',exact:true}).click();await page.getByRole('status').filter({hasText:'The role could not be saved.'}).waitFor();
    assert.equal(await page.locator('input[name="role"]').inputValue(),'user');
    await page.evaluate(()=>window.__mount({role:'user',banned:true}));await page.getByRole('button',{name:'Make admin',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Make admin',exact:true}).isDisabled(),true);
  } finally {await browser?.close();await new Promise(r=>server.close(r));}
});
