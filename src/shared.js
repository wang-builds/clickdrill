'use strict';
const el=id=>document.getElementById(id);
let lang=location.hash.startsWith('#en')?'en':location.hash.startsWith('#zh')?'zh':navigator.language.toLowerCase().startsWith('zh')?'zh':'en';
const tx=(zh,en)=>lang==='zh'?zh:en;
const tag=(name,cls='',body='')=>{
 const item=document.createElement(name);
 if(cls)item.className=cls;
 if(body)item.textContent=body;
 return item;
};
function action(label,fn,cls='quiet'){
 const btn=tag('button',cls,label);
 btn.type='button';btn.onclick=fn;return btn;
}
const percent=n=>(n*100)+'%';
const place=(item,r)=>Object.assign(item.style,{left:percent(r.x),top:percent(r.y),width:percent(r.w),height:percent(r.h)});
const clamp=(v,low=0,high=1)=>Math.max(low,Math.min(high,v));
function at(event,area){
 const r=area.getBoundingClientRect();
 return {x:clamp((event.clientX-r.left)/r.width),y:clamp((event.clientY-r.top)/r.height)};
}
function saveFile(name,content,type){
 const link=tag('a'),url=URL.createObjectURL(new Blob([content],{type}));
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
// Copy only on request. Always offer a manual selection on blocked clipboards.
async function copyText(btn,value,description){
 const prev=btn.textContent;
 if(btn.disabled)return;
 document.querySelectorAll('.manualCopy').forEach(item=>item.remove());
 btn.disabled=true;
 try{
  await navigator.clipboard.writeText(value);
  btn.textContent=tx('已复制 ✓','Copied ✓');
  setTimeout(()=>{btn.textContent=prev;btn.disabled=false},1800);
 }catch{
  btn.disabled=false;
  const field=tag('textarea','manualCopy');
  field.value=value;field.readOnly=true;field.rows=3;
  field.setAttribute('aria-label',description);
  btn.after(field);field.focus();field.select();field.setSelectionRange(0,value.length);
 }
}
function labels(){
 document.documentElement.lang=tx('zh-CN','en');
 document.querySelectorAll('[data-zh]').forEach(item=>{item.textContent=item.dataset[lang]});
}
function picture(step,cls=''){
 const holder=tag('div','picture '+cls),img=tag('img');
 img.alt=tx('练习截图','Practice screenshot');img.draggable=false;img.src=step.image;
 holder.append(img);return holder;
}
function rect(holder,target,cls='target'){
 const overlay=tag('span',cls);
 place(overlay,target);holder.append(overlay);return overlay;
}
function dot(holder,p,cls='miss'){
 const pin=tag('span',cls,'×');
 Object.assign(pin.style,{left:percent(p.x),top:percent(p.y)});
 pin.setAttribute('aria-hidden','true');holder.append(pin);return pin;
}
function startPlayer(container,lesson,initial='guide'){
 const {title,steps}=lesson;
 let session,retryList=null,baseline=null,zoom=false,focusPoint={x:.5,y:.5};
 const root=tag('section','trainer');
 container.replaceChildren(root);
 function begin(mode,indices){
  if(mode!=='retry'){baseline=null;retryList=null}
  session=DrillCore.start(steps,mode,indices);
  zoom=false;render();
 }
 const modeName=mode=>mode==='guide'?tx('跟着练','Learn'):mode==='test'?tx('独立挑战','Challenge'):tx('重练错题','Retry');
 function render(){
  focusPoint={x:.5,y:.5};
  const bar=tag('div','pbar');
  const label=tag('div','row lessonName');
  const icon=tag('span','mark');icon.setAttribute('aria-hidden','true');
  label.append(icon,tag('h2','',title));
  const modes=tag('div','switch');
  for(const mode of ['guide','test']){
   const btn=action(modeName(mode),()=>{
    if(mode===session.mode&&!session.done)return;
    if(!session.done&&session.progress&&!confirm(tx('切换后会重新开始本轮，继续吗？','Switch and restart this round?')))return;
    begin(mode);
   },'');
   btn.setAttribute('aria-pressed',String(mode===session.mode));btn.dataset.mode=mode;modes.append(btn);
  }
  bar.append(label,modes);root.replaceChildren(bar);
  if(session.done){finish();return}
  const card=tag('div','activity'),aside=tag('div','brief');
  const count=tag('div','counter');
  count.append(tag('span','',modeName(session.mode)),tag('b','',String(session.progress+1).padStart(2,'0')+' / '+String(session.total).padStart(2,'0')));
  const progress=tag('div','progress');
  for(let i=0;i<session.total;i++)progress.append(tag('i',i<session.progress?'past':i===session.progress?'current':''));
  const step=steps[session.index];
  const task=tag('h3','task',step.prompt);task.tabIndex=-1;task.setAttribute('aria-live','polite');
  const guide=session.mode==='guide';
  const details=tag('div','status');
  details.setAttribute('role','status');
  const hint=tag('p','hint');
  const tools=tag('div','row ptools');
  const viewport=tag('div','view'),board=picture(step,'board');
  board.tabIndex=0;board.setAttribute('role','button');
  board.setAttribute('aria-label',tx('点击截图操作。也可用方向键移动光标，回车确认。','Click the screenshot or move the cursor with arrow keys and press Enter.'));
  viewport.append(board);
  const showHint=()=>{
   if(!guide)session.hint();
   hint.textContent=step.hint||tx('点截图中框出的区域。','Select the outlined area.');
   if(!board.querySelector('.target'))rect(board,step.target);
  };
  if(guide)showHint();
  else{
   hint.textContent=tx('自己找出操作位置。查看提示会记入本轮。','Find the control yourself. Using a hint counts as assisted.');
   const tip=action(tx('看提示','Hint'),()=>{showHint();tip.disabled=true;tip.textContent=tx('已提示','Assisted')},'darkbtn');
   tip.dataset.hint='';tools.append(tip);
  }
  const zoomBtn=action('',()=>{zoom=!zoom;fit()},'darkbtn');
  function fit(){
   viewport.classList.toggle('zoom',zoom);zoomBtn.textContent=zoom?tx('适应画面','Fit'):tx('放大截图','Zoom');
   zoomBtn.setAttribute('aria-pressed',String(zoom));
  }
  fit();
  tools.append(zoomBtn,action(tx('重来','Restart'),()=>{
   if(session.progress&&!confirm(tx('本轮进度会清空，重新开始吗？','Reset this round?')))return;
   begin(session.mode,session.mode==='retry'?retryList:undefined);
  },'darkbtn'));
  aside.append(count,progress,task,hint,details,tools);
  card.append(aside,viewport);root.append(card);
  let misses=0;
  function submit(p,key=false){
   if(!root.contains(board)||session.done)return;
   if(session.attempt(p.x,p.y)){
    if(session.done){finish()}
    else render();
    if(key)root.querySelector('.board,.scoreTitle')?.focus({preventScroll:true});
    return;
   }
   misses++;
   details.textContent=tx('这里没点对，换个位置试试。','Missed it. Try another spot.')+' × '+misses;
   board.querySelector('.miss')?.remove();dot(board,p);
  }
  board.onclick=e=>{if(e.detail>1)return;submit(at(e,board))};
  board.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)submit(focusPoint,true);return}
   const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!move)return;
   e.preventDefault();
   const scale=e.shiftKey ? .005 : .03;
   focusPoint.x=clamp(focusPoint.x+move[0]*scale);focusPoint.y=clamp(focusPoint.y+move[1]*scale);
   board.querySelector('.cursor')?.remove();const pin=dot(board,focusPoint,'cursor');
   pin.scrollIntoView({block:'nearest',inline:'nearest'});
  };
  if(session.progress>0&&bar.getBoundingClientRect().bottom<0)bar.scrollIntoView({block:'start'});
 }
 function finish(){
  const results=session.results(),guide=session.mode==='guide';
  const retry=session.retry();
  if(session.mode==='test')baseline={report:session.report(title,steps,lang),results,slip:DrillReturns.create(lesson.lessonId,session)};
  const section=tag('section','finished');
  const count=results.filter(r=>r.first).length;
  const heading=tag('h3','scoreTitle',guide?tx('跟练完成，试试自己来。','Ready to try it on your own?'):
    (session.mode==='retry'?tx('重练完成','Retry complete'):tx('挑战完成','Challenge complete'))+' · '+tx('独立首击 ','First try ')+count+' / '+results.length);
  heading.tabIndex=-1;
  const intro=tag('p','caption',guide?tx('跟练时有位置提示，不计独立成绩。','Guided attempts have visible targets and are unscored.'):tx('第一次点对且没看提示才算独立首击。','First try means one correct click without a hint.'));
  const controls=tag('div','resultTools row');
  if(retry.length)controls.append(action(tx('只练错题与提示题','Retry missed & assisted')+' ('+retry.length+')',()=>{retryList=retry;begin('retry',retry)},guide?'quiet':'primary'));
  controls.append(action(guide?tx('开始独立挑战 →','Start challenge →'):tx('再挑战一次','New challenge'),()=>begin('test'),guide||!retry.length?'primary':'quiet'));
  controls.append(action(tx('下载本轮记录','Download this round'),()=>saveFile('ClickDrill-'+session.mode+'.txt',session.report(title,steps,lang),'text/plain;charset=utf-8')));
  if(session.mode==='retry'&&baseline)controls.append(action(tx('下载首次挑战记录','Original challenge report'),()=>saveFile('ClickDrill-test.txt',baseline.report,'text/plain;charset=utf-8')));
  if(baseline)controls.append(action(tx('下载挑战回条','Save challenge return'),()=>{
   saveFile('ClickDrill-return-'+baseline.slip.attemptId.slice(-8)+'.json',JSON.stringify(baseline.slip),'application/json');
  }));
  if(baseline){
   const code=DrillReturns.toCode(baseline.slip);
   const copy=action(tx('复制回条码','Copy return code'),()=>copyText(copy,code,tx('请手动复制回条码','Select and copy this return code')));
   copy.dataset.copyReturn='';
   controls.append(copy);
  }
  section.append(heading,intro,controls);
  if(baseline)section.append(tag('p','caption slipText',tx('用手机可把回条码复制给讲师。它与文件相同，只含练习版本、本轮随机编号、各步误点次数和提示使用情况。重练不改原回条。','Send the code or file to your trainer if you wish. Both contain just lesson and attempt IDs, miss counts and hint use. Retries keep the original return.')));
  const review=tag('div','review'),picks=tag('div','picks'),right=tag('div','reveal');
  const draw=(result,i)=>{
   for(const [n,b] of [...picks.children].entries())b.setAttribute('aria-pressed',String(i===n));
   const step=steps[result.index],preview=picture(step);
   rect(preview,step.target,'solution');
   for(const p of result.points)dot(preview,p);
   right.replaceChildren(preview,tag('p','caption',tx('绿框是正确位置，红叉记录前 20 次误点。','Green marks the target. Red crosses show the first 20 misses.')));
  };
  results.forEach((r,i)=>{
   const b=action('',()=>draw(r,i),'pick');
   const n=tag('span','number',String(r.index+1).padStart(2,'0'));
   const body=tag('span','',steps[r.index].prompt);
   body.append(tag('small','',tx('误点 '+r.misses+' 次','Misses '+r.misses)+(r.hinted?tx(' · 用过提示',' · Hint used'):r.first?tx(' · 独立首击',' · First try'):'')));
   b.append(n,body);picks.append(b);
  });
  draw(results.find(r=>r.misses)||results[0],Math.max(0,results.findIndex(r=>r.misses)));
  review.append(picks,right);section.append(review);
  section.append(tag('p','caption',tx('记录含标题、任务文字和本轮表现。分享前请检查文字。没有截图，不会自动发送。','Reports include the title, tasks and attempt counts. Check the text before sharing. No screenshots or automatic sending.')));
  root.querySelector('.activity')?.remove();root.append(section);
  if(section.getBoundingClientRect().top<0)root.scrollIntoView({block:'start'});
 }
 begin(initial);
}
