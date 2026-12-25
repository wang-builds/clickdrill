// Run with Node.js and Playwright + Chromium available, from any working directory.
// This fixture contains only an invented café and a fictional order. No remote resources.
const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const lessons={
 zh:['咖啡店 · 更换燕麦奶',
  ['顾客想给拿铁换奶，请打开这杯饮品。','点订单中间那行「经典拿铁」。'],
  ['顾客要换成燕麦奶，选哪一种？','看左下角的麦穗图标，加价 3 元。'],
  ['核对只加了 3 元，保存这次修改。','合计应为 75 元，点右下角的「保存修改」。']],
 en:['Coffee shop · Oat milk swap',
  ['Open the latte to change its milk.','Choose Caffè Latte in the middle row.'],
  ['The customer wants oat milk. Select it.','Look for the grain icon at bottom left and the ¥3 charge.'],
  ['Check the ¥3 increase and save the change.','The new total is ¥75. Tap Save changes at bottom right.']]
};
const viewport={width:840,height:530};
const round=n=>Number(n.toFixed(8));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const [lang,[title,...data]] of Object.entries(lessons)){
   const steps=[];
   for(const [i,[prompt,hint]] of data.entries()){
    const p=await browser.newPage({viewport,offline:true,deviceScaleFactor:1});
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.join(__dirname,'counter.html')).href+'#'+lang+'-'+(i+1));
    await p.evaluate(()=>document.fonts.ready);
    const box=await p.evaluate(()=>{
     const el=document.querySelector('[data-target]'),r=el.getBoundingClientRect();
     const over=Array.from(document.querySelectorAll('body,main,button,.label,.label span,.choice b')).filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).map(x=>x.tagName+' '+x.textContent.slice(0,24));
     for(const u of [.01,.5,.99])for(const v of [.1,.5,.9]){
      const at=document.elementFromPoint(r.x+u*r.width,r.y+v*r.height);
      if(!el.contains(at))throw Error('Target partly blocked');
     }
     return {x:r.x,y:r.y,w:r.width,h:r.height,over};
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(box.over,[]);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),viewport.height);
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=viewport.width&&box.y+box.h<=viewport.height);
    assert.ok(Math.min(box.w,box.h)>=80);
    assert.ok(prompt.length<=(lang==='zh'?26:60));
    const target={x:round(box.x/840),y:round(box.y/530),w:round(box.w/840),h:round(box.h/530)};
    const image='step'+(i+1)+'-'+lang+'.png';
    const png=await p.screenshot({path:path.join(__dirname,image)});
    assert.equal(png.readUInt32BE(16),840);
    assert.equal(png.readUInt32BE(20),530);
    steps.push({prompt,hint,image,target});
    console.log(image,JSON.stringify(box),png.length);
    await p.close();
   }
   fs.writeFileSync(path.join(__dirname,lang+'.json'),JSON.stringify({title,steps},null,2)+'\n');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
