const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {before,after,test}=require('node:test');
const {chromium}=require('playwright-core');
const ts=require('typescript');
const root=path.resolve(__dirname,'..');
const OWNER='11111111-1111-4111-8111-111111111111',CAMPAIGN='33333333-3333-4333-8333-333333333333';
// Real form, image conversion and proof controls; account/storage boundaries are local stubs.
function browserBundle(){
  const replacements=new Map([
    [path.join(root,'app/actions.ts'),'exports.saveCampaign=async(_,data)=>window.__save(data);'],
    [path.join(root,'components/Icon.tsx'),'const React=require("react");module.exports=({name,size=20})=>React.createElement("svg",{className:"icon",width:size,height:size,"aria-hidden":"true","data-icon":name});'],
    [path.join(root,'components/StoryEditor.tsx'),'const React=require("react");module.exports=p=>React.createElement("textarea",{id:p.id,value:p.value,"aria-labelledby":p.labelledBy,onChange:e=>p.onChange(e.target.value,e.target.value)});'],
    [path.join(root,'lib/supabase/client.ts'),`exports.browserDb=()=>({auth:{getUser:async()=>({data:{user:{id:'${OWNER}'}}})},storage:{from:bucket=>({upload:async(path,blob)=>{const image=await createImageBitmap(blob);window.__uploaded.push({bucket,path,width:image.width,height:image.height});image.close();window.__media[path]=URL.createObjectURL(blob);return {error:null};}})}});`],
  ]);
  const modules=[],known=new Map();
  const resolve=(from,name)=>{
    const base=name.startsWith('@/')?path.join(root,name.slice(2)):name.startsWith('.')?path.resolve(path.dirname(from),name):null;
    if(!base)return require.resolve(name,{paths:[path.dirname(from)]});
    const found=[base,base+'.ts',base+'.tsx',base+'.js',path.join(base,'index.js')].find(file=>replacements.has(file)||(fs.existsSync(file)&&fs.statSync(file).isFile()));
    if(!found)throw new Error(`Cannot resolve ${name}`);return found;
  };
  function add(file){
    if(known.has(file))return known.get(file);
    const id=modules.length;known.set(file,id);modules.push(null);
    let code=replacements.get(file)??fs.readFileSync(file,'utf8');
    if(/\.tsx?$/.test(file))code=ts.transpileModule(code,{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
    if(file===path.join(root,'lib/format.ts'))code+='\nexports.mediaUrl=path=>window.__media[path]??null;';
    const imports={};for(const match of code.matchAll(/\brequire\(["']([^"']+)["']\)/g))imports[match[1]]=add(resolve(file,match[1]));
    modules[id]=`{code:function(module,exports,require){\n${code}\n},imports:${JSON.stringify(imports)}}`;return id;
  }
  const react=add(require.resolve('react')),client=add(require.resolve('react-dom/client'));
  const form=add(path.join(root,'components/CampaignForm.tsx')),state=add(path.join(root,'lib/form.ts')),saved=add(path.join(root,'lib/form-initial.ts')),fixtures=add(path.join(root,'lib/fixtures.ts'));
  const context=add(path.join(root,'lib/dict/beneficiary-labels.ts'));
  const text=add(path.join(root,'lib/dict/form.ts')),proof=add(path.join(root,'lib/dict/campaign-proof.ts'));
  return `const process={env:{NODE_ENV:'production'}};const modules=[${modules.join(',\n')}],cache={};
  function load(id){if(cache[id])return cache[id].exports;const module=cache[id]={exports:{}};modules[id].code(module,module.exports,name=>load(modules[id].imports[name]));return module.exports;}
  const React=load(${react}),client=load(${client}),ui=client.createRoot(document.getElementById('root'));let mount=0;
  window.__contextLabels=load(${context}).beneficiaryLabels;window.__media={};window.__uploaded=[];window.__saved=[];window.__copy=load(${text}).formText;window.__proofCopy=load(${proof}).campaignProof;
  window.__save=async data=>{window.__saved.push(JSON.parse(data.get('payload')));return {ok:true,id:'${CAMPAIGN}',at:'12:00',message:'Saved'};};
  window.__mount=(locale,resume=false,unselected=false)=>{const f=load(${state}).emptyForm(locale,'Marie Joseph','member@example.test');Object.assign(f,{title:'A campaign for testing',cause:'medical',country_code:'HT',department:'Nord',commune:'Cap-Haïtien',beneficiary_relation:'self'});if(unselected)f.beneficiary_relation='';
    const previous=window.__saved.at(-1);const initial=resume?load(${saved}).formFromSaved({campaign:{...load(${fixtures}).fxMine[0],...previous,id:'${CAMPAIGN}'},priv:previous.priv,methods:previous.methods},null,'member@example.test'):f;
    ui.render(React.createElement(load(${form}).default,{key:++mount,locale,cats:load(${fixtures}).fxCategories,initial,draftKey:null,live:false,email:'member@example.test'}));};`;
}
let server,browser,origin;
before(async()=>{
  const bundle=browserBundle();
  server=http.createServer((request,response)=>{
    if(request.url==='/bundle.js'){response.setHeader('content-type','application/javascript; charset=utf-8');response.end(bundle);return;}
    if(request.url==='/styles.css'){response.setHeader('content-type','text/css; charset=utf-8');response.end(fs.readFileSync(path.join(root,'app/globals.css')));return;}
    if(request.url.startsWith('/fonts/')){response.writeHead(404);response.end();return;}
    response.setHeader('content-type','text/html; charset=utf-8');response.end('<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"></head><body><main><div id="root" class="wrap page"></div></main><script src="/bundle.js"></script></body></html>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));});
async function step(page,id,copy){
  if(await page.locator('#wizard-tab-'+id).isVisible())await page.locator('#wizard-tab-'+id).click();
  else {const menu=page.locator('.wizard-steps-mobile');await menu.locator('summary').click();await menu.getByRole('button').filter({hasText:copy.steps[id]}).click();}
}
async function imageFile(page,name,width,height){
  const data=await page.evaluate(({width,height})=>{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.getContext('2d').fillRect(0,0,width,height);return canvas.toDataURL('image/png').split(',')[1];},{width,height});
  return {name,mimeType:'image/png',buffer:Buffer.from(data,'base64')};
}
const typography=locator=>locator.evaluate(element=>{const style=getComputedStyle(element);return ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing'].map(key=>style[key]);});
for(const locale of ['en','fr','ht','es'])test(`${locale}: form labels, uncropped photos and organizer ID uploads`,async t=>{
  const page=await browser.newPage({viewport:{width:['en','ht'].includes(locale)?390:1100,height:1000}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
  const boot=[];page.on('console',message=>{if(message.type()==='error')boot.push(message.text());});
  await page.goto(origin);
  if(await page.evaluate(()=>typeof window.__mount)!=='function')throw new Error(JSON.stringify({errors,boot,script:await page.locator('script').getAttribute('src'),body:(await page.content()).slice(0,300)}));
  await page.evaluate(locale=>window.__mount(locale),locale);
  await page.locator('#s-basics').waitFor({timeout:10000}).catch(error=>{throw new Error(JSON.stringify({message:error.message,errors,boot}));});
  const copy=await page.evaluate(locale=>window.__copy[locale],locale),proof=await page.evaluate(locale=>window.__proofCopy[locale],locale);
  await page.evaluate(locale=>window.__mount(locale,false,true),locale);
  await page.locator('#s-basics').waitFor();
  for(const type of ['none','self','other','org']){
    if(type!=='none')await page.locator(`input[name=beneficiary-type][value=${type}]`).check();
    const labels=await page.evaluate(({locale,type})=>window.__contextLabels(locale,type),{locale,type});
    assert.ok(await page.getByRole('combobox',{name:labels.country,exact:true}).isVisible());
    await step(page,'receive',copy);assert.ok(await page.getByRole('heading',{name:labels.receive,exact:true}).isVisible());assert.ok(await page.getByRole('combobox',{name:labels.receive,exact:true}).isVisible());
    await step(page,'basics',copy);
  }
  await page.locator('input[name=beneficiary-type][value=self]').check();
  const category=await typography(page.locator('#s-basics .wizard-group > header h3').first());
  assert.deepEqual(await typography(page.locator('#s-basics > header h2')),category);
  assert.deepEqual(await typography(page.locator('#s-basics label.field').filter({has:page.locator('select')}).filter({has:page.locator('select option[value=HT]')}).locator('span').first()),category);
  await step(page,'receive',copy);
  const deadline=page.locator('#s-receive input[type=date]'),placeholder=page.locator('#s-receive .date-placeholder');
  assert.equal(await placeholder.innerText(),copy.c.choose);
  const originalViewport=page.viewportSize();
  for(const width of [320,originalViewport.width]){
    await page.setViewportSize({width,height:originalViewport.height});
    const box=await deadline.boundingBox(),amount=await page.locator('#s-receive .joined input').boundingBox();
    assert.equal(box.height,amount.height);assert.ok(box.x>=0&&box.x+box.width<=width);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await deadline.fill('2030-12-31');await deadline.blur();assert.equal(await placeholder.count(),0);
  assert.equal(JSON.parse(await page.locator('input[name=payload]').inputValue()).deadline,'2030-12-31');
  await page.locator('#s-receive [role=group] button').first().click();assert.match(await deadline.inputValue(),/^\d{4}-\d{2}-\d{2}$/);
  await page.locator('#s-receive [role=group] button').last().click();assert.equal(await deadline.inputValue(),'');assert.ok(await placeholder.isVisible());
  await step(page,'story',copy);
  assert.deepEqual(await typography(page.locator('#s-story label.field > span').first()),category);
  assert.deepEqual(await typography(page.locator('#story-editor-label')),category);
  assert.equal(await page.locator('#story-editor-label').innerText(),copy.ui.desc);assert.equal(await page.locator('.story-tips').count(),0);
  await step(page,'media',copy);assert.equal(await page.locator('#gallery-picker').getAttribute('accept'),'image/*');
  const wide=await imageFile(page,'wide.png',1200,600),tall=await imageFile(page,'tall.png',600,1200);
  await page.evaluate(()=>{const original=window.createImageBitmap;window.createImageBitmap=async(...args)=>{window.createImageBitmap=original;throw new Error('Bitmap decoder unavailable');};});
  await page.locator('#gallery-picker').setInputFiles([wide,tall]);
  await page.waitForFunction(()=>document.querySelectorAll('.photo-tile img').length===2&&Array.from(document.querySelectorAll('.photo-tile img')).every(img=>img.naturalWidth>0));
  const photos=await page.locator('.photo-tile img').evaluateAll(images=>images.map(img=>{const box=img.getBoundingClientRect();return {natural:img.naturalWidth/img.naturalHeight,display:box.width/box.height};}));
  assert.deepEqual(photos.map(photo=>photo.natural),[2,0.5]);for(const photo of photos)assert.ok(Math.abs(photo.natural-photo.display)<0.01);
  await page.evaluate(()=>{const original=HTMLCanvasElement.prototype.toBlob;let calls=0;HTMLCanvasElement.prototype.toBlob=function(callback){callback(null);if(++calls===2)HTMLCanvasElement.prototype.toBlob=original;};});
  await page.setViewportSize({width:320,height:originalViewport.height});
  await page.locator('.photo-options-btn').first().click();
  const menuBox=await page.locator('.photo-options-menu').boundingBox();assert.ok(menuBox.x>=0&&menuBox.x+menuBox.width<=320);
  await page.locator('.photo-options-btn').first().click();await page.setViewportSize(originalViewport);
  await page.locator('#s-media input[type=file]').first().setInputFiles(wide);
  await page.waitForFunction(()=>document.querySelector('.cover-slot img')?.naturalWidth>0);
  const cover=await page.locator('.cover-slot .frame').boundingBox();assert.ok(Math.abs(cover.width-cover.height)<1);
  await page.locator('#gallery-picker').setInputFiles({name:'video.mp4',mimeType:'video/mp4',buffer:Buffer.from('invalid-video')});
  await page.waitForFunction(()=>!document.querySelector('#gallery-picker').disabled);
  assert.equal((await page.evaluate(()=>JSON.parse(document.querySelector('input[name=payload]').value))).gallery.length,2);
  await step(page,'verification',copy);assert.equal(await page.locator('#verification-title').innerText(),copy.verification.title);
  assert.equal(await page.locator('#s-verification input[type=file]').count(),2);
  assert.equal(await page.locator('#verify-id_back_path, .proof-options, .more-proof, select[name=identity-document-type]').count(),0);
  await page.locator('#verify-id_front_path').setInputFiles(wide);
  await page.waitForFunction(()=>JSON.parse(document.querySelector('input[name=payload]').value).priv.id_front_path);
  await page.locator('#verify-selfie_path').setInputFiles(tall);
  await page.waitForFunction(()=>JSON.parse(document.querySelector('input[name=payload]').value).priv.selfie_path);
  let payload=await page.evaluate(()=>JSON.parse(document.querySelector('input[name=payload]').value));
  assert.ok(payload.priv.id_front_path);assert.ok(payload.priv.selfie_path);
  assert.equal(payload.priv.id_back_path,null);assert.deepEqual(payload.priv.documents,[]);
  assert.deepEqual(await page.evaluate(()=>window.__uploaded.map(file=>file.bucket)),['media','media','media','documents','documents']);
  await page.getByRole('button',{name:copy.x.saveDraft,exact:true}).first().click();
  await page.waitForFunction(()=>window.__saved.length===1);
  await page.evaluate(locale=>window.__mount(locale,true),locale);await page.locator('#s-basics').waitFor();await step(page,'verification',copy);
  assert.equal(await page.locator('#s-verification input[type=file]').count(),2);
  const restored=await page.evaluate(()=>JSON.parse(document.querySelector('input[name=payload]').value));
  assert.equal(restored.priv.id_front_path,payload.priv.id_front_path);assert.equal(restored.priv.selfie_path,payload.priv.selfie_path);
  await step(page,'basics',copy);await page.locator('input[name=beneficiary-type][value=org]').check();
  await page.getByRole('combobox',{name:copy.k.category.label,exact:true}).selectOption('business');
  await step(page,'verification',copy);assert.equal(await page.locator('#s-verification input[type=file]').count(),2);
  await step(page,'media',copy);
  await page.locator('#gallery-picker').setInputFiles(Array.from({length:9},(_,i)=>({...wide,name:`extra-${i}.png`})));
  await page.waitForFunction(()=>JSON.parse(document.querySelector('input[name=payload]').value).gallery.length===10);
  assert.equal(await page.locator('.photo-tile').count(),10);assert.equal(await page.locator('.photo-add').count(),0);
  assert.equal(await page.locator('.photo-grid').evaluate(el=>getComputedStyle(el).columnCount),originalViewport.width<=700?'2':'3');
  await step(page,'submit',copy);assert.equal(await page.locator('#wizard-tab-submit').innerText(),`6. ${copy.steps.submit}`);
});
