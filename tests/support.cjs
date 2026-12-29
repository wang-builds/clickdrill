// Exercise the actual trainer kit, including the embedded 1.0 editor.
// No live messages or clipboard writes. Run locally first, or use --remote.
'use strict';
const {chromium,webkit}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const remote=process.argv.includes('--remote');
const publicRoot='https://wang-builds.github.io/clickdrill/';
const local=path.resolve(__dirname,'../docs');
const web=remote?publicRoot:pathToFileURL(local+path.sep).href;
const zipRead=(f,name)=>execFileSync('unzip',['-p',f,name],{maxBuffer:12*1024*1024});
const answer=[1,0,2,1];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'drill-support-'));
async function run(browser,name,w,lang){
 const mobile=w<500, deny=w===320||name==='webkit';
 const ctx=await browser.newContext({offline:!remote,viewport:{width:w,height:mobile?812:900},
  isMobile:mobile,hasTouch:mobile,locale:'fr-FR',extraHTTPHeaders:{'Cache-Control':'no-cache'}});
 ctx.setDefaultTimeout(5500);
 const prefix=name+'-'+w+'-'+lang;
 const requests=[],errors=[];
 ctx.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())});
 ctx.on('page',p=>{
  p.on('pageerror',e=>errors.push(e.message));
  p.on('dialog',d=>d.accept());
 });
 await ctx.addInitScript(deny=>{Object.defineProperty(navigator,'clipboard',{value:{async writeText(s){
  if(deny)throw Error('permission denied');window.mockClipboard=s;
 }}})},deny);
 const page=await ctx.newPage();
 const base='support-'+lang+'.html', link=publicRoot+base;
 const q=s=>page.locator(s),text=s=>q(s).innerText();
 const click=async(s,tab=page)=>{
  const selected=tab.locator(s);
  return mobile?selected.tap():selected.click();
 };
 const choose=i=>click('#choices button[data-index="'+i+'"]');
 const check=async(s,tab=page)=>{
  assert.deepEqual(errors,[],s);
  assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),prefix+' overflow '+s);
 };
 async function copy(selector){
  await page.evaluate(()=>{window.mockClipboard=null});
  await click(selector);
  if(!deny)return page.evaluate(()=>window.mockClipboard);
  await q('.manualCopy').waitFor();
  return q('.manualCopy').inputValue();
 }
 async function save(selector,tab=page){
  const [d]=await Promise.all([tab.waitForEvent('download'),click(selector,tab)]);
  const name=d.suggestedFilename();
  assert.equal(path.basename(name),name);
  const file=path.join(scratch,prefix+'-'+name);
  await d.saveAs(file);
  return file;
 }
 async function go(url,tab=page){
  const r=await tab.goto(url,{timeout:28000});
  if(url.startsWith('https://'))assert.equal(r.status(),200);
 }
 await go(web+(remote?'':'index.html')+'#'+lang);
 const entry='.caseLink a:visible';
 assert.equal(await q(entry).count(),1);
 assert.equal(await q(entry).getAttribute('href'),link);
 await click('#lang');
 assert.equal(await q(entry).getAttribute('href'),publicRoot+'support-'+(lang==='zh'?'en':'zh')+'.html');
 await check('editor');
 await go(web+base);
 assert.equal(await q('html').getAttribute('lang'),lang==='zh'?'zh-CN':'en');
 assert.equal(await q('#deskLink').getAttribute('href'),'https://wang-builds.github.io/portfolio/work/#support/T-83');
 for(const [i,right] of answer.entries()){
  await check('choice '+i);
  assert.equal(await text('#ref'),'T-'+(83+i));
  if(i===0){
   await choose(0);
   assert.equal(await q('.mistake').count(),1);
   assert.ok(await q('#nextTicket').isHidden());
   assert.match(await text('#explain'),/P4|pickup/i);
  }
  if(i===1)await click('#clue');
  await choose(right);
  assert.ok(await q('#nextTicket').isVisible());
  assert.equal(await q('#choices button:disabled').count(),3);
  assert.ok(await q('#clue').isDisabled());
  await click('#nextTicket');
 }
 await check('completed');
 assert.match(await text('#score'),/2 \/ 4/);
 const orig=await copy('#slip');
 assert.match(orig,/^CD1\/[a-f0-9]{24}\/[a-f0-9]{24}\/1\.0h\.0\.0$/);
 const individualReport=fs.readFileSync(await save('#localReport'),'utf8');
 assert.match(individualReport,/T-86/);
 assert.ok(!individualReport.includes(orig));
 await click('#again');
 for(const i of [0,1]){
  assert.equal(await text('#ref'),'T-'+(83+i));
  await choose(answer[i]);await click('#nextTicket');
 }
 assert.match(await text('#score'),/2 \/ 2/);
 assert.equal(await copy('#slip'),orig);
 assert.ok(await q('#again').isHidden());
 await click('#toCoach');
 const assignment=await copy('#assign');
 assert.ok(assignment.endsWith(link)&&!assignment.includes(orig));
 await click('#useMine');
 assert.match(await text('#groupResults h3'),/计入 1 轮|1 accepted/);
 const alien=orig.replace(orig.split('/')[1],'0102030405060708090a0b0c');
 await q('#codes').fill([orig,orig,alien,'hiddenCustomerData'].join('\n'));
 assert.ok(await q('#groupResults').isHidden());
 await click('#analyse');
 assert.match(await text('#groupResults'),/重复 1 · 版本不符 1 · 无效 1|Duplicates 1 · Other versions 1 · Invalid 1/);
 await check('summary');
 const retry=await copy('#copyRetry');
 assert.equal(retry,link+'#retry-1-2');
 const team=fs.readFileSync(await save('#teamSummary'),'utf8');
 assert.ok(team.includes(retry)&&!team.includes('hiddenCustomerData')&&!team.includes(orig.split('/')[2]));
 await q('#codes').fill(Array(201).fill(orig).join('\n'));await click('#analyse');
 assert.match(await text('#groupResults'),/200/);
 assert.ok(await q('#copyRetry').isHidden());
 await click('#clearCodes');
 assert.equal(await q('#codes').inputValue(),'');
 const sub=await ctx.newPage();
 await go(web+base+'#retry-1-2',sub);
 for(const i of [0,1]){
  await click('#choices [data-index="'+answer[i]+'"]',sub);
  await click('#nextTicket',sub);
 }
 assert.ok(await sub.locator('#slip').isHidden());
 assert.match(await sub.locator('#score').innerText(),/2 \/ 2/);
 await check('retry-only',sub);
 await sub.close();
 const packageName='support-kit-'+lang+'.zip';
 const archive=remote?await save('#kit'):path.join(local,packageName);
 if(remote)assert.ok(fs.readFileSync(archive).equals(fs.readFileSync(path.join(local,packageName))));
 else assert.ok(await q('#kit').isHidden());
 assert.ok(zipRead(archive,base).equals(fs.readFileSync(path.join(local,base))));
 assert.ok(zipRead(archive,'ClickDrill.html').equals(zipRead(path.join(local,'ClickDrill-1.0.zip'),'ClickDrill.html')));
 assert.ok(zipRead(archive,'START.txt').toString().includes(link));
 const project=zipRead(archive,'support-'+lang+'.json');
 assert.equal(JSON.parse(project).lessonId,orig.split('/')[1]);
 for(const kind of ['pilot','job','feedback']){
  await click('#toWork');await click('[data-kind="'+kind+'"]');
  const mail=new URL(await q('#compose').getAttribute('href'));
  assert.equal(mail.protocol,'mailto:');
  assert.equal(mail.pathname,'a3152557994@gmail.com');
  assert.ok(mail.searchParams.get('subject').includes(lang==='zh'?'点练':'ClickDrill'));
  assert.equal(mail.searchParams.get('body').split('\n').length,3);
  assert.ok(!/CD1|hiddenCustomerData|T-8[3-6]/.test(mail.href));
  await check('contact '+kind);
 }
 const brief=await copy('#copyBrief');
 assert.ok(!brief.includes(orig)&&brief.startsWith('a3152557994@gmail.com'));
 // Open an unpacked copy in a new, fully offline context.
 const offline=await browser.newContext({offline:true,viewport:{width:w,height:844},hasTouch:mobile,isMobile:mobile});
 offline.setDefaultTimeout(6500);
 const instructor=await offline.newPage();
 instructor.on('pageerror',e=>errors.push(e.message));
 instructor.on('dialog',d=>d.accept());
 const editor=path.join(scratch,prefix+'-editor.html');
 fs.writeFileSync(editor,zipRead(archive,'ClickDrill.html'));
 await go(pathToFileURL(editor).href+'#'+lang,instructor);
 const author=s=>instructor.locator(s);
 await author('#doc').setInputFiles({name:'lesson.json',mimeType:'application/json',buffer:project});
 await author('#studio').waitFor();
 await click('#collect',instructor);
 await click('#pasteCodes',instructor);
 await author('#codes').fill(orig+'\n'+orig);
 await click('#addCodes',instructor);
 assert.match(await author('#totals').innerText(),/计入 1 份|1 returns? counted/);
 assert.equal(await author('.classRow input:checked').count(),2);
 await click('#close',instructor);
 await click('#export',instructor);
 const htmlFile=await save('#htmlFile',instructor);
 await click('#close',instructor);
 await check('instructor',instructor);
 const player=await offline.newPage();
 player.on('pageerror',e=>errors.push(e.message));
 await go(pathToFileURL(htmlFile).href,player);
 await click('[data-mode="test"]',player);
 for(const entry of JSON.parse(project).steps){
  const board=player.locator('.board');
  await board.locator('img').evaluate(img=>img.decode());
  const rect=entry.target;
  const box=await board.boundingBox();
  const position={x:box.width*(rect.x+rect.w/2),y:box.height*(rect.y+rect.h/2)};
  if(mobile)await board.tap({position});else await board.click({position});
 }
 await player.locator('.finished').waitFor();
 assert.equal(await player.locator('.pick').count(),4);
 await check('offline lesson',player);
 await offline.close();
 assert.ok(requests.every(u=>[publicRoot,link,publicRoot+packageName].includes(u.split('#')[0])),requests.join(' '));
 await ctx.close();
 console.log(prefix,remote?'live':'local','practice, return, retry, summary, mail drafts, trainer kit, offline editor and learner OK');
}
(async()=>{
 try{
  for(const [name,browser,exe] of [['chromium',chromium,process.env.CHROMIUM_PATH],['webkit',webkit,process.env.WEBKIT_PATH]]){
   const b=await browser.launch({headless:true,executablePath:exe||undefined});
   try{
    for(const [w,lang] of !remote&&name==='chromium'?[[320,'en'],[390,'zh'],[768,'zh'],[1200,'en']]:[[390,'zh'],[1200,'en']]){
     await run(b,name,w,lang);
    }
   }finally{await b.close()}
  }
 }finally{fs.rmSync(scratch,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
