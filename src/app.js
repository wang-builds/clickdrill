const {demos,reader}=JSON.parse(el('content').textContent);
const blank=()=>({title:'',steps:[],lessonId:DrillReturns.id()});
const makeStep=(image,prompt='',hint='',target=null)=>({image,prompt,hint,target,masks:[],history:[]});
const maxCount=24,maxTotal=32*1024*1024;
let project=blank(),slot=0,tool='draw',dirty=false,busy=false,mode='home',toast,preview=null;
const current=()=>project.steps[slot];
function message(s){
 clearTimeout(toast);el('notice').textContent=s;el('notice').hidden=false;
 toast=setTimeout(()=>{el('notice').hidden=true},5000);
}
function openDialog(title){
 const d=el('dialog');el('dTitle').textContent=title;
 el('dialogBody').replaceChildren();
 if(!d.open)d.showModal();
 return el('dialogBody');
}
el('close').onclick=()=>el('dialog').close();
function excuse(e){
 const errors={
  SIZE:['单张图最大 12 MiB。请先压缩。','Up to 12 MiB per image.'],
  TYPE:['请选择静态 PNG、JPEG 或 WebP 截图。','Choose still PNG, JPEG or WebP images.'],
  DIMENSIONS:['图片尺寸过大，请缩小后导入。','Image dimensions too large. Resize and retry.'],
  CORRUPT:['图片无法读取，请重新导出。','Cannot decode the image. Re-export it.'],
  MASK:['遮挡区域无效。','Invalid redaction.'],
  PROJECT:['请打开由点练保存的 JSON 项目文件。','Select a ClickDrill project JSON file.'],
  LESSON:['请选择点练导出的 HTML 练习文件。项目 JSON 请到首页「打开项目」。','Choose a ClickDrill HTML lesson. For JSON drafts, use Open project on the home page.'],
  LIMIT:['最多 24 步。图片编码合计上限 32 MiB，请分成几套练习。','Up to 24 steps and 32 MiB of encoded images. Split this course.']
 };
 return tx(...(errors[e.message]||['处理失败，请检查素材后重试。','Could not process this file. Check your input.']));
}
async function job(fn){
 if(busy)return;
 busy=true;document.body.classList.add('busy');el('dialogBody').inert=true;
 document.querySelector('main').inert=true;document.querySelector('header').inert=true;
 try{await fn()}
 catch(e){
  if(mode==='learner')el('joinAnswer').textContent=excuse(e);
  else if(el('dialog').open&&el('answer'))el('answer').textContent=excuse(e);
  else message(excuse(e));
 }
 finally{
  document.body.classList.remove('busy');busy=false;el('dialogBody').inert=false;
  document.querySelector('main').inert=false;document.querySelector('header').inert=false;
 }
}
function show(view,top=true){
 mode=view;
 for(const id of ['home','editor','try','learner'])el(id).hidden=view!==id;
 if(view!=='learner'){el('student').replaceChildren();el('joinStart').hidden=false;el('joinAnswer').textContent=''}
 if(view!=='try'){preview=null;el('live').replaceChildren()}
 if(view==='editor')renderEditor();
 if(top)window.scrollTo(0,0);
}
function translate(){
 labels();
 document.title=tx('点练 ClickDrill · 把截图变成上手练习','ClickDrill · Turn screenshots into practice');
 el('title').placeholder=tx('给练习起个名字','Name this drill');
 el('title').setAttribute('aria-label',tx('练习名称','Drill title'));
 el('prompt').placeholder=tx('例如，找到要更换奶类的饮品','e.g. Open the item to customize');
 el('hint').placeholder=tx('跟练时显示，挑战时可以主动查看。','Shown in Learn and on request in Challenge.');
 el('close').setAttribute('aria-label',tx('关闭','Close'));
 el('kit').hidden=el('offline').hidden=location.protocol==='file:';
 startPlayer(el('demo'),demos[lang]);
 if(mode==='editor')renderEditor();
 if(mode==='try')startPlayer(el('live'),preview);
 backText();
}
function backText(){
 el('create').querySelector('span').textContent=project.steps.length||dirty?tx('继续制作','Resume editing'):tx('用我的截图制作','Create a drill');
}
el('help').onclick=()=>{
 const node=openDialog(tx('从截图到练习','From screenshots to practice'));
 for(const msg of [
  tx('1. 试试看。直接点示例截图的橙框。切到独立挑战，找出正确位置。第一次点对且没看提示才算独立完成。','1. Click the outlined area in Learn. Switch to Challenge for hidden targets. First try means correct without help.'),
  tx('2. 制作时每张截图对应一步。在图上拖出正确位置，也可以点一下生成小框。方向键微调，按住 Shift 改大小。写下要做的事。','2. Add one screenshot per step. Drag to mark the target or tap for a small box. Use arrows to move it or Shift + arrows to resize it. Write the task.'),
  tx('3. 用遮挡工具拖过敏感区域。导出后黑块会永久覆盖像素。不会自动识别隐私，请检查所有图片、标题和文字。','3. Drag Redact across private areas. The export permanently paints over those pixels. Review every image, title and instruction yourself.'),
  tx('4. 导出练习网页给学员，在支持脚本的浏览器里打开。项目 JSON 留给自己继续编辑。练完可以下载文字记录，自行决定是否交给培训人。','4. Send the practice HTML to learners to open in a browser with scripts enabled. Keep the JSON project for editing. Learners can manually share their text report.'),
  tx('5. 多人培训时，先保存与练习配套的项目。挑战完成后，学员可自行交回匿名回条。打开对应版本的项目，点「汇总回条」。更改练习会切换到新版本。图中按钮不连接实际业务。点击结果仅供练习，不能用作防作弊考试凭证。所有数据留在本页，刷新会清空。','5. Keep the matching project file to review anonymous returns after a challenge. Editing changes the version. No real operations take place. This is practice, not a proctored exam. Refreshing clears this tab.')
 ])node.append(tag('p','',msg));
};
el('lang').onclick=()=>{
 if(mode==='learner'&&el('joinStart').hidden){message(tx('练习期间保留当前语言。返回后可切换。','Return home before switching language.'));return}
 if(mode!=='editor'&&mode!=='learner'&&document.querySelector('#'+(mode==='home'?'demo':'live')+' .past, #'+(mode==='home'?'demo':'live')+' .finished')&&!confirm(tx('切换语言会重新开始练习。继续吗？','Switch language and restart practice?')))return;
 lang=lang==='zh'?'en':'zh';translate();
};
const allowed=()=>!dirty||confirm(tx('替换当前项目会丢失未保存内容。继续吗？','Replace this draft and lose unsaved changes?'));
el('editDemo').onclick=()=>{
 if(!allowed())return;
 const lesson=demos[lang];
 project={title:lesson.title,lessonId:lesson.lessonId,steps:lesson.steps.map(s=>makeStep(s.image,s.prompt,s.hint,{...s.target}))};
 dirty=false;slot=0;tool='draw';show('editor');
};
el('create').onclick=()=>{show('editor');if(!project.steps.length)el('images').click()};
el('back').onclick=()=>{backText();show('home')};
el('return').onclick=()=>show('editor');
el('browse').onclick=el('append').onclick=()=>el('images').click();
el('load').onclick=()=>el('doc').click();
function playerFile(lesson){
 const plain=JSON.stringify(lesson).replace(/</g,'\\u003c');
 return reader.replace('@@DRILL@@',()=>plain);
}
el('saveDemo').onclick=()=>saveFile('ClickDrill-coffee-'+lang+'.html',playerFile(demos[lang]),'text/html;charset=utf-8');
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
translate();

function touch(){dirty=true;preview=null;project.lessonId=DrillReturns.id()}
function selectStep(n,reset=true){
 slot=clamp(n,0,Math.max(0,project.steps.length-1));
 if(reset)tool='draw';
 el('pad').classList.remove('zoom');renderEditor();
}
function stepsSummary(){
 const n=project.steps.length;
 el('stepCount').textContent=tx(n+' / '+maxCount+' 步',n+' / '+maxCount+' steps');
 el('steps').replaceChildren();
 project.steps.forEach((s,i)=>{
  const b=action('',()=>selectStep(i),'');
  b.setAttribute('aria-pressed',String(i===slot));
  const ready=!!s.target&&!!s.prompt.trim();
  b.append(tag('span','number',String(i+1).padStart(2,'0')),tag('b','',s.prompt.trim()||tx('待填写','Untitled')));
  b.title=s.prompt;b.classList.toggle('incomplete',!ready);
  el('steps').append(b);
 });
 const active=el('steps').children[slot],row=el('steps');
 if(active){
  const x=active.offsetLeft-row.offsetLeft;
  if(x<row.scrollLeft)row.scrollLeft=x-4;
  else if(x+active.offsetWidth>row.scrollLeft+row.clientWidth)row.scrollLeft=x+active.offsetWidth-row.clientWidth+4;
 }
}
function renderEditor(){
 const s=current(),n=project.steps.length;
 el('title').value=project.title;
 el('collect').hidden=!s;el('studio').hidden=!s;el('drop').hidden=!!s;
 for(const id of ['remove','copy','preview','export'])el(id).disabled=!s;
 el('moveL').disabled=!slot;el('moveR').disabled=slot>=n-1;
 el('copy').disabled=!s||n>=maxCount;
 el('append').disabled=n>=maxCount;
 stepsSummary();
 if(!s)return;
 el('prompt').value=s.prompt;el('hint').value=s.hint;
 el('current').textContent=tx('第 '+(slot+1)+' 步','Step '+(slot+1));
 el('next').textContent=slot===n-1?tx('试练整套 →','Preview all →'):tx('下一步 →','Next step →');
 el('expand').textContent=el('pad').classList.contains('zoom')?tx('缩小','Fit'):tx('放大','Zoom');
 installBoard(s);
}
function markState(s){
 el('markState').textContent=(s.target?tx('✓ 已标出正确位置','✓ Target marked'):tx('还需在截图上标出正确位置','Mark a target on the screenshot'))+
  (s.masks.length?tx(' · 遮挡 '+s.masks.length+' 处',' · Redactions '+s.masks.length):'');
 el('revert').disabled=!s.history.length;
}
function installBoard(s){
 const board=picture(s,'drawing');
 el('pan').hidden=!el('pad').classList.contains('zoom');
 el('pan').setAttribute('aria-pressed','false');
 board.tabIndex=0;board.setAttribute('role','group');
 const redact=tool==='hide';
 el('draw').setAttribute('aria-pressed',String(!redact));el('hide').setAttribute('aria-pressed',String(redact));
 const instruction=redact?tx('拖出实心遮挡框，完全盖住隐私。导出后无法还原。','Drag a solid mask across private content. Exports permanently replace those pixels.'):
  tx('点一下或拖出正确位置。聚焦截图后，用方向键移动框，按住 Shift 调大小。','Tap or drag to mark a target. Focus the image and use arrow keys to move, Shift + arrows to resize.');
 el('workHelp').textContent=instruction;board.setAttribute('aria-label',instruction);
 const pad=el('pad'),x=pad.scrollLeft,y=pad.scrollTop;
 pad.replaceChildren(board);
 if(pad.classList.contains('zoom'))board.querySelector('img').addEventListener('load',()=>{pad.scrollLeft=x;pad.scrollTop=y},{once:true});
 const draw=()=>{
  board.querySelectorAll('span').forEach(span=>span.remove());
  for(const mask of s.masks)rect(board,mask,'mask');
  if(s.target)rect(board,s.target);
  markState(s);stepsSummary();
 };
 draw();
 let drag=null;
 const box=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)});
 function change(r,key=false){
  if(redact&&s.masks.length>=60){message(tx('每张图最多 60 个遮挡框。','Maximum 60 redactions per image.'));return}
  if(!key||!s.history.at(-1)?.key){
   s.history.push({target:s.target,masks:s.masks,key});
   if(s.history.length>70)s.history.shift();
  }
  if(redact)s.masks=[...s.masks,r];else s.target=r;
  touch();draw();
 }
 board.onpointerdown=e=>{
  if(e.button!==0||drag||!e.isPrimary||board.classList.contains('panning'))return;
  const first=at(e,board);
  drag={first,id:e.pointerId,ghost:rect(board,box(first,first),redact?'mask':'pending')};
  board.setPointerCapture(e.pointerId);board.focus({preventScroll:true});
 };
 board.onpointermove=e=>{
  if(drag?.id===e.pointerId)place(drag.ghost,box(drag.first,at(e,board)));
 };
 board.onpointercancel=board.onlostpointercapture=e=>{
  if(drag?.id===e.pointerId){drag.ghost.remove();drag=null}
 };
 board.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const p=at(e,board),r=box(drag.first,p);
  drag.ghost.remove();drag=null;
  if(r.w*board.clientWidth<4||r.h*board.clientHeight<4){
   if(redact){message(tx('请拖动完整盖住要遮挡的区域。','Drag across the entire area to hide.'));return}
   const w=.16,h=clamp(.16*board.clientWidth/board.clientHeight,.055,.17);
   change({x:clamp(p.x-w/2,0,1-w),y:clamp(p.y-h/2,0,1-h),w,h});
  }else change(r);
 };
 board.onkeydown=e=>{
  const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!move||redact)return;
  e.preventDefault();
  const t=s.target||{x:.42,y:.42,w:.16,h:.16},step=e.altKey ? .002 : .01;
  if(e.shiftKey)change({...t,w:clamp(t.w+move[0]*step,Math.min(.015,1-t.x),1-t.x),h:clamp(t.h+move[1]*step,Math.min(.015,1-t.y),1-t.y)},true);
  else change({...t,x:clamp(t.x+move[0]*step,0,1-t.w),y:clamp(t.y+move[1]*step,0,1-t.h)},true);
 };
}
el('draw').onclick=el('hide').onclick=e=>{tool=e.currentTarget.id;installBoard(current())};
el('revert').onclick=()=>{
 const s=current(),old=s.history.pop();
 if(old){s.target=old.target;s.masks=old.masks;touch();installBoard(s)}
};
el('expand').onclick=()=>{
 const zoom=el('pad').classList.toggle('zoom');
 el('pan').hidden=!zoom;el('pan').setAttribute('aria-pressed','false');el('pad').querySelector('.picture').classList.remove('panning');
 el('expand').textContent=zoom?tx('缩小','Fit'):tx('放大','Zoom');
};
el('pan').onclick=()=>{
 const active=el('pad').querySelector('.picture').classList.toggle('panning');
 el('pan').setAttribute('aria-pressed',String(active));
 el('workHelp').textContent=active?tx('现在可以拖动画面。轻点「正确位置」或「遮挡隐私」继续标记。','Pan with your finger. Choose Target or Redact to continue marking.'):tx('拖出要标记的区域。','Drag to mark the area.');
};
el('title').oninput=e=>{project.title=e.target.value;touch()};
for(const key of ['prompt','hint'])el(key).oninput=e=>{current()[key]=e.target.value;touch();stepsSummary()};
function moveStep(by){
 const steps=project.steps;
 [steps[slot],steps[slot+by]]=[steps[slot+by],steps[slot]];
 touch();selectStep(slot+by);
}
el('moveL').onclick=()=>moveStep(-1);
el('moveR').onclick=()=>moveStep(1);
el('copy').onclick=()=>{
 const s=current(),copy=makeStep(s.image);
 copy.masks=[...s.masks];
 project.steps.splice(slot+1,0,copy);touch();selectStep(slot+1);
};
el('remove').onclick=()=>{
 if(!confirm(tx('删除这一步和它的标记？','Delete this step and its markings?')))return;
 project.steps.splice(slot,1);touch();selectStep(slot);
};
function add(files){
 if(!files.length)return;
 return job(async()=>{
  if(project.steps.length+files.length>maxCount)throw Error('LIMIT');
  let total=project.steps.reduce((n,s)=>n+s.image.length,0);
  const batch=[];
  for(const file of files){
   const {image}=await DrillPictures.read(file);
   total+=image.length;
   if(total>maxTotal)throw Error('LIMIT');
   batch.push(makeStep(image));
  }
  const first=project.steps.length;
  project.steps.push(...batch);
  touch();show('editor',false);selectStep(first);
  message(tx('已添加 '+batch.length+' 张。先标出正确位置。',batch.length+' added. Mark the target first.'));
 });
}
el('images').onchange=e=>{const list=[...e.target.files];e.target.value='';add(list)};
document.addEventListener('paste',e=>{
 if(el('dialog').open||mode==='try'||mode==='learner'||busy)return;
 const files=[...(e.clipboardData?.files||[])];
 if(files.length){e.preventDefault();add(files)}
});
for(const type of ['dragover','drop'])document.addEventListener(type,e=>{
 if(![...e.dataTransfer.types].includes('Files'))return;
 e.preventDefault();
 if(el('dialog').open||mode==='try'||mode==='learner'||busy)return;
 if(type==='dragover'){document.querySelector('main').classList.add('drag');return}
 document.querySelector('main').classList.remove('drag');
 const list=[...e.dataTransfer.files];
 if(list.length===1&&/\.json$/i.test(list[0].name))loadProject(list[0]);else add(list);
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.querySelector('main').classList.remove('drag')});


function check(){
 if(!project.title.trim()){
  show('editor',false);el('title').focus();message(tx('请给练习起个名字。','Enter a drill title.'));return false;
 }
 const i=project.steps.findIndex(s=>!s.prompt.trim()||!s.target);
 if(i>=0){
  show('editor',false);selectStep(i);
  if(!current().prompt.trim())el('prompt').focus();else el('pad').querySelector('.picture').focus();
  message(tx('第 '+(i+1)+' 步还需要任务文字和正确位置。','Add a task and target for step '+(i+1)+'.'));return false;
 }
 return !!project.steps.length;
}
async function clean(){
 const steps=[];
 let total=0;
 for(const s of project.steps){
  const image=await DrillPictures.flatten(s.image,s.masks);
  total+=image.length;
  if(total>maxTotal)throw Error('LIMIT');
  steps.push({prompt:s.prompt.trim(),hint:s.hint.trim(),target:s.target?{...s.target}:null,image});
 }
 return {version:1,lessonId:project.lessonId,lang,title:project.title.trim(),steps};
}
function tryIt(){
 if(!check())return;
 job(async()=>{
  preview=await clean();startPlayer(el('live'),preview);
  show('try');
 });
}
el('preview').onclick=tryIt;
el('next').onclick=()=>{
 const s=current();
 if(!s.target||!s.prompt.trim()){
  message(tx('请先填写任务，并标出正确位置。','Write the task and mark the target first.'));return;
 }
 if(slot===project.steps.length-1)tryIt();
 else{
  selectStep(slot+1);
  if(el('pad').getBoundingClientRect().top<0)el('studio').scrollIntoView();
 }
};
function exportPane(){
 const box=openDialog(tx('导出与保存','Export & save'));
 const note=tag('p','',tx('发给学员的是单个 HTML 网页，用浏览器打开即可练习。项目文件留给自己，用来继续修改、汇总同版本的练习回条。','Give learners the HTML file to open in a browser. Keep its JSON project to edit and review matching learner returns.'));
 const privacy=tag('p','',tx('两种文件都将永久涂实遮挡区域。未遮挡的截图、标题、任务与提示会完整写入文件，请先检查。','Both files permanently paint over redacted areas. Check every visible pixel, title, task and hint before sharing.'));
 const initial=tag('label','',tx('打开时先进入独立挑战','Start in Challenge mode'));
 const cb=tag('input');cb.type='checkbox';initial.prepend(cb);
 const answer=tag('p');answer.id='answer';answer.setAttribute('role','status');
 const generate=async player=>{
  if(player&&!checkReady()){
   el('dialog').close();check();return;
  }
  answer.textContent=tx('正在应用遮挡…','Applying redactions…');
  await job(async()=>{
   const safe=preview||await clean();
   if(!el('dialog').open)return;
   if(player){
    const page=playerFile({...safe,lang,mode:cb.checked?'test':'guide'});
    saveFile('ClickDrill-lesson.html',page,'text/html;charset=utf-8');
   }else{
    saveFile('ClickDrill-project.json',JSON.stringify({...safe,lang}),'application/json');
    dirty=false;
   }
   answer.textContent=tx('已请求浏览器下载，请检查下载列表。','Download requested. Check your downloads.');
  });
 };
 const html=action(tx('下载练习网页 · HTML','Get practice page · HTML'),()=>generate(true),'primary');
 html.id='htmlFile';
 const json=action(tx('保存可编辑项目 · JSON','Save editable project · JSON'),()=>generate(false));
 json.id='jsonFile';
 const checkReady=()=>!!project.title.trim()&&project.steps.every(s=>s.prompt.trim()&&s.target);
 const phone=action(tx('复制手机打开说明','Copy phone instructions'),()=>copyText(phone,phoneInstructions(),tx('手动复制说明','Copy these instructions')));
 phone.id='phoneInstructions';
 box.append(note,privacy,initial,html,json,phone,answer);
 if(!checkReady())answer.textContent=tx('草稿也能保存为项目。导出练习前需补全名称、任务及位置。','You can save a draft. Complete the title, tasks and targets for HTML export.');
}
el('deliver').onclick=el('export').onclick=exportPane;
// Keep editable projects and learner attachments separate. Extract a single
// serialized payload from our version-1 viewer. Never interpret file markup.
async function parseCourse(file, learner){
 const bad=learner?'LESSON':'PROJECT';
 if(file.size>maxTotal+300000)throw Error('LIMIT');
 let input;
 try{
  let text=await file.text();
  if(learner){
   const marker='<script type="application/json" id="content">';
   const start=text.indexOf(marker);
   if(start<0||text.indexOf(marker,start+marker.length)!==-1)throw Error(bad);
   const end=text.indexOf('<',start+marker.length);
   if(end<0||!text.startsWith('</'+'script>',end))throw Error(bad);
   text=text.slice(start+marker.length,end);
  }
  input=JSON.parse(text);
 }catch{throw Error(bad)}
 const str=(s,n)=>typeof s==='string'&&s.length<=n;
 if(input?.version!==1||!str(input.title,90)||!Array.isArray(input.steps)||input.steps.length<1||input.steps.length>maxCount)throw Error(bad);
 if(typeof input.lessonId!=='string'||!/^[a-f0-9]{24}$/.test(input.lessonId))throw Error(bad);
 const next={title:input.title,lessonId:input.lessonId,steps:[]};
 if(learner){
  if(!input.title.trim())throw Error(bad);
  next.mode=input.mode==='test'?'test':'guide';
 }
 let size=0;
 for(const s of input.steps){
  if(!str(s?.prompt,200)||!str(s?.hint,250)||typeof s?.image!=='string')throw Error(bad);
  let target=null;
  if(s.target!==null){
   const t=s.target;
   if(!t||!DrillCore.hit(t,t.x,t.y))throw Error(bad);
   target={x:t.x,y:t.y,w:t.w,h:t.h};
  }
  if(learner&&(!target||!s.prompt.trim()))throw Error(bad);
  const {image}=await DrillPictures.restore(s.image);
  size+=image.length;if(size>maxTotal)throw Error('LIMIT');
  next.steps.push(makeStep(image,s.prompt,s.hint,target));
 }
 return next;
}
async function loadProject(file){
 if(!allowed())return;
 job(async()=>{
  project=await parseCourse(file,false);
  dirty=false;slot=0;tool='draw';show('editor');
  message(tx('项目已打开。已导出的遮挡不可撤销。','Project opened. Saved redactions are permanent.'));
 });
}
const publicURL=route=>'https://wang-builds.github.io/clickdrill/#'+lang+route;
function phoneInstructions(){
 return tx('请先保存随附的点练 HTML 练习，在浏览器打开下方入口，选中刚保存的文件。完成独立挑战后可以把回条码发给我。链接本身不包含课件。','Save the attached ClickDrill HTML lesson. Open this link in your browser and choose the saved file. You can send me the return code after Challenge. The link alone does not contain the lesson.')+'\n'+publicURL('-join');
}
el('shareDemo').onclick=()=>copyText(el('shareDemo'),publicURL('-test'),tx('手动复制示例链接','Copy the demo URL'));
el('join').onclick=()=>show('learner');
el('chooseLesson').onclick=()=>el('lessonFile').click();
function practice(lesson){
 el('joinStart').hidden=true;
 startPlayer(el('student'),lesson,lesson.mode||'guide');
 window.scrollTo(0,0);
}
el('lessonFile').onchange=e=>{
 const f=e.target.files[0];e.target.value='';
 if(!f)return;
 el('joinAnswer').textContent=tx('正在本机读取…','Reading locally…');
 job(async()=>{const lesson=await parseCourse(f,true);practice(lesson)});
};
el('joinDemo').onclick=()=>practice(demos[lang]);
el('exitLesson').onclick=()=>{
 if(el('student').querySelector('.past,.finished,.miss')&&!confirm(tx('退出会清空本次练习记录。确定返回吗？','Leave and clear this attempt?')))return;
 show('home');
};
el('contact').onclick=()=>{
 const box=openDialog(tx('和贺洋聊培训或岗位','Talk to Yang He'));
 const address='a3152557994@gmail.com';
 const email=tag('a','mailAddress',address);
 email.href='mailto:'+address+'?subject=ClickDrill';
 const copy=action(tx('复制邮箱','Copy email'),()=>copyText(copy,address,tx('手动复制邮箱','Copy email address')));
 const brief=tag('p','',tx('想给团队做一套练习？告诉我新人要学会什么、常在哪一步出错、用什么设备。我会先和你确认范围和费用。招聘方可以直接发岗位链接。','For a training pilot, tell me the task, where people get stuck and their devices. We can agree on scope and fees first. For a role, a job link is enough.'));
 const privacy=tag('p','caption',tx('初次联系不用发内部截图、账号或学员回条。','No internal screenshots, accounts or learner returns are needed.'));
 const draft=tag('a','btn primary messageLink',tx('打开邮件草稿','Open email draft'));
 draft.href=email.href+'&body='+encodeURIComponent(tx('想练的操作：\n最容易出错的一步：\n使用设备：','Task to practice:\nMost difficult step:\nDevices:'));
 box.append(brief,privacy,email,copy,draft);
};

el('doc').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadProject(f)};
el('new').onclick=()=>{
 if(!allowed())return;
 project=blank();tool='draw';dirty=false;slot=0;show('editor');el('title').focus();
};


// Only keep validated, matching answers while the review dialog is open.
let course=null,acceptedBatch=[];
function reviewClass(lesson,sample){
 course=lesson;acceptedBatch=[];
 const body=openDialog(tx('班级复盘','Group review'));
 body.append(tag('p','',lesson.title+' · '+tx('练习版本 ','Lesson ')+lesson.lessonId.slice(-8)));
 body.append(tag('p','',tx('可分批添加回条文件或粘贴回条码。按挑战轮次去重，不代表人数。关窗前请保存汇总。','Add files or paste codes in batches. Counts are attempts, not people. Save the summary before closing.')));
 const inputs=tag('div','row returnActions');
 inputs.append(action(tx('选择回条文件','Choose returns'),()=>el('returns').click(),'primary'));
 const box=tag('div','codeEntry');
 box.hidden=true;
 const toggle=action(tx('粘贴回条码','Paste codes'),()=>{
  box.hidden=!box.hidden;
  if(!box.hidden)field.focus();
 });
 toggle.id='pasteCodes';inputs.append(toggle);
 const field=tag('textarea');
 field.id='codes';field.maxLength=61000;field.rows=3;field.spellcheck=false;
 field.placeholder=tx('每行一个 CD1/ 开头的回条码','One return code per line, starting with CD1/');
 field.setAttribute('aria-label',field.placeholder);
 const add=action(tx('加入汇总','Add to review'),()=>{
  const rows=field.value.split(/\r?\n/).map(r=>r.trim()).filter(Boolean);
  if(!rows.length){field.focus();return}
  if(rows.length>200){tooMany();return}
  if(addBatch(lesson,rows.map(DrillReturns.fromCode))){
   field.value='';box.hidden=true;
  }
 },'primary');
 add.id='addCodes';box.append(field,add);
 if(sample)inputs.append(action(tx('用模拟回条演示','Simulate returns'),()=>{
  if(acceptedBatch.length&&!confirm(tx('清空本次汇总，换回模拟数据？','Clear this review and switch to sample data?')))return;
  acceptedBatch=[];field.value='';box.hidden=true;illustrate(lesson);
 }));
 const clear=action(tx('清空本次汇总','Clear batch'),()=>{
  if(!confirm(tx('清空已计入的回条？原文件不变。','Clear all counted returns? Files will be unchanged.')))return;
  acceptedBatch=[];field.value='';out.replaceChildren();clear.hidden=true;
 });
 clear.hidden=true;clear.id='clearBatch';inputs.append(clear);
 const out=tag('div');out.id='totals';out.setAttribute('aria-live','polite');body.append(inputs,box,out);
 if(sample)illustrate(lesson);
}
function tooMany(){
 const note=tag('p','caption',tx('每次最多选择 200 份，汇总最多计入 200 份。已有回条和勾选状态未改动。','Choose up to 200 at once and count up to 200. Earlier returns and selections are unchanged.'));
 el('totals').querySelector('.limitNote')?.remove();note.classList.add('limitNote');
 el('totals').prepend(note);
}
function addBatch(lesson,values){
 const combined=acceptedBatch.concat(values);
 const stats=DrillReturns.aggregate(lesson.lessonId,lesson.steps.length,combined);
 if(stats.accepted>200){tooMany();return false}
 const unique=new Map();
 for(const r of combined){
  if(DrillReturns.aggregate(lesson.lessonId,lesson.steps.length,[r]).accepted&&!unique.has(r.attemptId.toLowerCase()))unique.set(r.attemptId.toLowerCase(),r);
 }
 acceptedBatch=Array.from(unique.values());
 el('clearBatch').hidden=!acceptedBatch.length;
 renderGroup(lesson,combined,false);
 return stats.invalid===0&&stats.other===0;
}

el('collect').onclick=()=>{
 if(!check())return;
 job(async()=>reviewClass(await clean(),false));
};
el('rollup').onclick=()=>reviewClass(demos[lang],true);
el('dialog').addEventListener('close',()=>{course=null;acceptedBatch=[];el('dialogBody').replaceChildren()});
function illustrate(lesson){
 // Six deliberately varied fictional practice attempts, never mixed with imported returns.
 const sample=[[0,1,0],[0,-1,0],[0,0,0],[0,3,0],[0,0,0],[0,1,1]];
 const batch=sample.map((row,n)=>({schema:'clickdrill-return-1',lessonId:lesson.lessonId,attemptId:String(n+1).padStart(24,'0'),
  answers:row.map(m=>({misses:Math.max(0,m),hinted:m<0}))}));
 renderGroup(lesson,batch,true);
}
el('returns').onchange=async e=>{
 const files=[...e.target.files],chosen=course;
 e.target.value='';
 if(!files.length||!chosen)return;
 if(files.length>200){tooMany();return}
 await job(async()=>{
  const values=await Promise.all(files.map(async file=>{
   if(file.size>8192)return null;
   try{return JSON.parse(await file.text())}catch{return null}
  }));
  if(chosen===course&&el('totals'))addBatch(chosen,values);
 });
};
function renderGroup(lesson,values,isSample){
 const root=el('totals'),stats=DrillReturns.aggregate(lesson.lessonId,lesson.steps.length,values);
 const {accepted,duplicate,invalid,other,steps}=stats;
 const headline=(isSample?tx('模拟数据 · ','Simulated · '):'')+tx('计入 '+accepted+' 份回条',accepted+' returns counted');
 const info=tx('跳过重复 '+duplicate+' · 其他版本 '+other+' · 无效 '+invalid,'Skipped: '+duplicate+' duplicates, '+other+' other versions, '+invalid+' invalid');
 root.replaceChildren(tag('h3','',headline),tag('p','caption',info));
 if(!accepted){root.append(tag('p','caption',tx('请核对练习版本。录入真实回条后不会再计入演示数据。','Check the lesson version. Imported returns replace simulated data.')));return}
 const lines=[lesson.title,headline,info,tx('按独立挑战轮次统计。','Counts by challenge attempt.')];
 root.append(tag('p','caption',tx('勾选要重讲的步骤。进度条表示首次点对且没看提示的比例。','Select steps to revisit. Bars show first try without hints.')));
 const list=tag('div','classSteps');
 steps.forEach((r,i)=>{
  const line=tag('label','classRow'),selected=tag('input');selected.type='checkbox';selected.checked=r.needsHelp>0;
  const task=(i+1)+'. '+lesson.steps[i].prompt;
  const detail=tx('独立首击 '+r.first+'/'+accepted+' · 需复习 '+r.needsHelp+' 份 · 看提示 '+r.hints+' 份 · 误点 '+r.misses+' 次',
    'First try '+r.first+'/'+accepted+' · Review '+r.needsHelp+' · Hints '+r.hints+' · Misses '+r.misses);
  const label=tag('span','',task),meter=tag('span','meter'),fill=tag('i');
  fill.style.width=percent(r.first/accepted);
  meter.append(fill);label.append(meter,tag('small','',detail));line.append(selected,label);list.append(line);
  lines.push('',task,detail);
 });
 const foot=tag('p','caption',tx('补练含已选步骤的截图与文字，下载后请检查再分享。','The refresher includes selected images and text. Check before sharing.'));
 const newId=DrillReturns.id();
 const downloadSubset=asProject=>{
  const picked=lesson.steps.filter((s,i)=>list.children[i].querySelector('input').checked);
  if(!picked.length){foot.textContent=tx('请至少选一步。','Choose at least one step.');return}
  const suffix=tx(' · 补练',' · Refresher');
  const name=lesson.title.slice(0,90-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix;
  const subset={version:1,title:name,lessonId:refresherId,steps:picked,lang,mode:'guide'};
  if(asProject)saveFile('ClickDrill-refresher.json',JSON.stringify(subset),'application/json');
  else saveFile('ClickDrill-refresher.html',playerFile(subset),'text/html;charset=utf-8');
 };
 let refresherId=newId;
 list.onchange=()=>{refresherId=DrillReturns.id()};
 const make=action(tx('下载勾选步骤的补练','Get selected refresher'),()=>downloadSubset(false),'primary');
 const companion=action(tx('保存补练项目','Save refresher project'),()=>downloadSubset(true));
 make.id='refresher';
 const summary=action(tx('保存汇总文字','Save group summary'),()=>saveFile('ClickDrill-summary.txt',lines.join('\n')+'\n','text/plain;charset=utf-8'));
 summary.id='summary';
 root.append(list,make,companion,summary,foot);
}

if(location.hash.endsWith('-review'))reviewClass(demos[lang],true);
if(location.hash.endsWith('-test'))startPlayer(el('demo'),demos[lang],'test');
if(location.hash.endsWith('-join'))show('learner');
if(location.hash.endsWith('-contact'))el('contact').click();
