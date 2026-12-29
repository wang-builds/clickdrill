// Capture our own fictional ticket UI. Run build.py --support-screens first.
// No screenshots of people, company software or real customer conversations.
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const docs=path.resolve(__dirname,'../docs');
const n=v=>Number(v.toFixed(8));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const lang of ['zh','en']){
   const p=await b.newPage({viewport:{width:1200,height:890},deviceScaleFactor:1,offline:true});
   const errors=[];
   p.setDefaultTimeout(4500);
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(pathToFileURL(path.join(docs,'support-'+lang+'.html')).href);
   await p.evaluate(()=>document.fonts.ready);
   const wb=await p.locator('#workbench').boundingBox();
   const height=Math.ceil(wb.y+wb.height+14);
   await p.setViewportSize({width:1200,height});
   await p.screenshot({path:path.join(docs,'media','support-'+lang+'.png')});
   await p.setViewportSize({width:530,height:920});
   const raw=JSON.parse(await p.locator('#content').textContent());
   assert.equal(raw.lang,lang);
   const demo={lessonId:raw.lessonId,prompts:raw.steps,steps:[]};
   for(const [idx,s] of raw.steps.entries()){
    const button=p.locator('#choices button').nth(s.key);
    assert.equal(await p.locator('#ref').textContent(),s.ticket);
    await p.locator('#screen').scrollIntoViewIfNeeded();
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const box=await p.locator('#screen').boundingBox(),btn=await button.boundingBox();
    assert.ok(box.height<910 && btn.height>=50);
    const target={x:n((btn.x-box.x)/box.width),y:n((btn.y-box.y)/box.height),
                  w:n(btn.width/box.width),h:n(btn.height/box.height)};
    assert.ok(target.x>=0 && target.y>=0 && target.x+target.w<=1.000000001);
    if(target.y+target.h>1) target.h=n(1-target.y);
    const test=await button.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return [.1,.5,.9].every(u=>[.2,.5,.8].every(v=>el.contains(document.elementFromPoint(r.x+r.width*u,r.y+r.height*v))));
    });
    assert.ok(test);
    const file='support-'+lang+'-'+(idx+1)+'.png';
    await p.locator('#screen').screenshot({path:path.join(__dirname,file)});
    demo.steps.push({file,target});
    await button.click();
    await p.locator('#nextTicket').click();
   }
   assert.match(await p.locator('#score').textContent(),/4 \/ 4/);
   assert.deepEqual(errors,[]);
   fs.writeFileSync(path.join(__dirname,'support-'+lang+'.json'),JSON.stringify(demo,null,2)+'\n');
   await p.close();
   console.log(lang, '4 verified targets + social preview',1200,height);
  }
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
