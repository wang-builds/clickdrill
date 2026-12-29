// Decision practice. A single exercise with two views: the calls and a trainer's desk.
// The screenshot project in the kit has the same prompts, answer order and lesson ID.
const course = JSON.parse(el('content').textContent);
lang=course.lang;
labels();
const site='https://wang-builds.github.io/clickdrill/';
const web=site+'support-'+lang+'.html';
const {steps}=course;
const count=steps.length;
const all=steps.map((_,i)=>i);
const coreSteps=steps.map(s=>({ prompt:s.prompt, target:{x:0,y:s.key/3,w:1,h:1/3} }));
const subset=(indices)=>web+'#retry-'+indices.map(i=>i+1).join('-');
const pad=n=>String(n).padStart(2,'0');
const focusOn=node=>node.focus({preventScroll:true});
const reveal=node=>node.scrollIntoView({block:'nearest'});
const detail=el('coach');
let session,original=null,mistakes=[],inTrial=false;
const button=(label,fn,cls)=>action(label,fn,cls);
const codeOf=s=>DrillReturns.toCode(DrillReturns.create(course.lessonId,s));
const copyBtn=(id,text)=>copyText(el(id),text,tx('手动复制','Copy by hand'));
function hideMessage(){
 el('message').hidden=true;
 el('nextTicket').hidden=true;
 el('explain').textContent='';
}
function message(kind,txt){
 const panel=el('message');
 panel.className=kind;
 panel.hidden=false;
 const done=kind==='good';
 el('nextTicket').hidden=!done;
 el('nextTicket').textContent=session.done?tx('看复盘','Review'):tx('下一单 →','Next ticket →');
 el('explain').textContent=txt;
 reveal(panel);
 if(done)focusOn(el('nextTicket'));
}
function begin(indices=null,focus=true){
 inTrial=!!indices;
 if(!inTrial){
  original=null;
  el('useMine').hidden=true;
 }
 session=DrillCore.start(coreSteps,inTrial?'retry':'test',indices||all);
 mistakes=[];
 el('workbench').hidden=false;
 el('finishCase').hidden=true;
 show(focus);
}
function show(focus){
 const s=steps[session.index];
 hideMessage();
 el('position').textContent=(inTrial?tx('补练 ','Retry '):'')+pad(session.progress+1)+' / '+pad(session.total);
 el('issue').textContent=s.name;
 el('ref').textContent=s.ticket;
 el('question').textContent=s.prompt;
 el('briefing').textContent=s.intro;
 el('records').replaceChildren();
 el('meter').replaceChildren();
 el('clue').disabled=false;
 for(let i=0;i<session.total;i++){
  el('meter').append(tag('li',i<session.progress?'past':i===session.progress?'current':''));
 }
 for(const [at,team,parcel,action] of s.rows){
  const line=tag('li'),who=tag('span');
  who.append(tag('b','',parcel),document.createTextNode(team));
  line.append(tag('time','',at),who,tag('em','',action));
  el('records').append(line);
 }
 const rows=el('choices');
 rows.replaceChildren();
 s.answers.forEach(([answer,explanation],i)=>{
  const btn=button('',()=>{
   if(btn.disabled||!rows.contains(btn)||session.done)return;
   const index=session.index;
   if(!session.attempt(.5,(i+.5)/3)){
    mistakes.push({index,i});
    btn.classList.add('mistake');
    btn.disabled=true;
    btn.querySelector('b').textContent='×';
    message('missed',tx('再想想。','Try again. ')+explanation);
    const other=rows.querySelector('button:not(:disabled)');
    if(other)focusOn(other);
    return;
   }
   btn.classList.add('right');
   btn.querySelector('b').textContent='✓';
   for(const option of rows.children)option.disabled=true;
   el('clue').disabled=true;
   message('good',tx('答对了。','That works. ')+explanation);
  },'choice');
  btn.dataset.index=i;
  btn.append(tag('b','',String.fromCharCode(65+i)),tag('span','',answer));
  rows.append(btn);
 });
 if(focus){
  el('workbench').scrollIntoView({block:'start'});
  focusOn(el('question'));
 }
}
el('clue').onclick=()=>{
 if(el('clue').disabled||session.done)return;
 session.hint();
 message('clue',tx('提示 · ','Hint · ')+steps[session.index].hint);
};
el('nextTicket').onclick=()=>{
 if(el('nextTicket').hidden)return;
 session.done?finish():show(true);
};
function report(){
 const notes=session.report(course.title,steps,lang);
 return notes+'\n'+session.results().map(r=>{
  const s=steps[r.index];
  const selected=mistakes.filter(m=>m.index===r.index).map(m=>s.answers[m.i][1]);
  return [s.ticket+' · '+s.name,...selected,tx('核实后可以这样说：','Suggested reply: ')+s.answers[s.key][0],s.rule].join('\n');
 }).join('\n\n')+'\n';
}
function finish(){
 if(!session.done)return;
 hideMessage();
 if(!inTrial){
  original={code:codeOf(session),report:report()};
  el('useMine').hidden=false;
 }
 el('workbench').hidden=true;
 el('finishCase').hidden=false;
 const rows=session.results(),failed=session.retry();
 const matched=rows.filter(r=>r.first).length;
 el('score').textContent=tx('独立答对 ','First try ')+matched+' / '+rows.length;
 el('roundLabel').textContent=inTrial?tx('本轮补练 · 不改写首轮回条','Follow-up · Original return unchanged'):tx('首轮复盘 · 第一次选对，且没有看提示','First round · Correct on first try without a hint');
 el('concept').textContent=failed.length?steps[failed[0]].rule:tx('现在到模拟售后台，亲手找出回执，再给客户写一句话。','Now try explaining the answer to a teammate without looking at the choices.');
 el('notes').replaceChildren();
 for(const r of rows){
  const item=tag('li'),step=steps[r.index];
  const result=r.first?tx('独立答对','First try'):[
    r.misses?tx('误选 '+r.misses+' 次',r.misses+' missed'):null,
    r.hinted?tx('看过提示','Hint used'):null
  ].filter(Boolean).join(' · ');
  item.append(tag('strong','',step.ticket+'  '+step.name),tag('span',r.first?'ok':'',result),tag('p','',step.rule));
  el('notes').append(item);
 }
 el('again').hidden=!failed.length;
 el('again').textContent=tx('只重练这 '+failed.length+' 单','Retry '+failed.length+' ticket'+(failed.length===1?'':'s'));
 el('again').onclick=()=>begin(failed);
 el('startOver').onclick=()=>{
  if(original&&!confirm(tx('重新开始会清除首轮回条。要继续吗？','Restart and clear your first-round return?')))return;
  if (location.hash.startsWith('#retry-')) {
   el('caseIntro').querySelector('p').textContent=course.summary;
  }
  begin();
 };
 el('slip').hidden=!original;
 el('slip').textContent=tx('复制首轮回条码','Copy first return');
 el('slips').querySelector('p').hidden=inTrial&&!original;
 el('slip').onclick=()=>{if(original)copyBtn('slip',original.code)};
 el('localReport').onclick=()=>saveFile('ClickDrill-support-'+lang+'.txt',
  (inTrial&&original?original.report+'\n':'')+report(),'text/plain;charset=utf-8');
 el('finishCase').scrollIntoView({block:'start'});
 focusOn(el('score'));
}
el('copyLesson').onclick=()=>copyBtn('copyLesson',web);
el('assign').onclick=()=>copyBtn('assign',tx(
 '试着处理这四通客户来电。先别看提示，读完仓库和物流的记录，再选你会怎么答。完成后，愿意的话把「首轮回条码」发给讲师。别附上真实订单。\n',
 'Try the four calls without hints. Read the depot and carrier records and choose your reply. When done you can send your first return code to the trainer. Leave out real orders.\n')+web);

const codes=el('codes'),group=el('groupResults');
const clearResults=()=>{group.hidden=true;group.replaceChildren()};
codes.oninput=clearResults;
el('useMine').onclick=()=>{
 if(!original)return;
 clearResults();
 const lines=codes.value.trim().split(/\r?\n/).filter(Boolean);
 if(!lines.some(x=>x.trim()===original.code))lines.push(original.code);
 codes.value=lines.join('\n');
 el('analyse').click();
};
el('clearCodes').onclick=()=>{codes.value='';clearResults();codes.focus()};
el('analyse').onclick=()=>{
 clearResults();
 const text=codes.value.trim();
 group.hidden=false;
 if(!text||text.length>61000){
  group.append(tag('p','',!text?tx('先贴入一行回条码。','Paste a return code first.'):tx('内容太长。请只粘贴回条码，最多 200 行。','Too much text. Paste up to 200 codes.')));
  reveal(group);return;
 }
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(lines.length>200){
  group.append(tag('p','',tx('一次最多汇总 200 行。','Up to 200 lines per batch.')));reveal(group);return;
 }
 const s=DrillReturns.aggregate(course.lessonId,count,lines.map(line=>DrillReturns.fromCode(line)));
 const title=tx('计入 '+s.accepted+' 轮',s.accepted+' accepted');
 const summary=tx('重复 '+s.duplicate+' · 版本不符 '+s.other+' · 无效 '+s.invalid,
  'Duplicates '+s.duplicate+' · Other versions '+s.other+' · Invalid '+s.invalid);
 const out=[course.title,title,summary];
 group.append(tag('h3','',title),tag('p','',summary));
 if(s.accepted){
  const list=tag('ul'),need=[];
  s.steps.forEach((row,i)=>{
   const s1=steps[i].ticket+' · '+steps[i].name+'  '+tx('独立答对 ','First try ')+row.first+'/'+s.accepted;
   const s2=row.needsHelp?steps[i].rule:'';
   if(row.needsHelp)need.push(i);
   out.push(s1+'  '+s2);
   const item=tag('li','',s1+'  '+s2);
   list.append(item);
  });
  group.append(list);
  const actions=tag('div','row');
  if(need.length){
   const link=subset(need);
   out.push('',tx('补练链接，仅含题号','Practice link, ticket numbers only'),link);
   const retry=button(tx('复制补练链接','Copy retry link'),()=>copyText(retry,link,tx('手动复制','Copy manually')),'primary');
   retry.id='copyRetry';
   actions.append(retry);
   group.append(tag('p','',tx('有误选或提示就纳入补练。链接只带题号，不含回条。补练不发新回条。','Any miss or hint puts a ticket on the follow-up list. The link includes only ticket numbers. A follow-up never issues a new return.')));
  }else group.append(tag('p','',tx('这批无需补练。让学员说说回执变化时如何改口。','No retries needed. Ask the team to explain how a new scan could change a reply.')));
  const save=button(tx('保存带练小结','Save team summary'),()=>saveFile('ClickDrill-team-'+lang+'.txt',out.join('\n')+'\n','text/plain;charset=utf-8'),'quiet');
  save.id='teamSummary';
  actions.append(save);
  group.append(actions);
 }
 reveal(group);
};
const contactAddress='a3152557994@gmail.com';
el('contactAddress').textContent=contactAddress;
const notes={
 pilot:[tx('培训试做','Training pilot'),tx('想教会谁完成什么任务？\n大家最容易在哪一步出错？\n需要手机、电脑还是离线交付？','Who needs to learn which task?\nWhich step trips them up?\nPhone, desktop or offline delivery?')],
 job:[tx('岗位沟通','Role enquiry'),tx('岗位和工作地点\n要负责的系统或用户\n职位链接或主要职责','Role and location\nProduct or team\nJob link or main duties')],
 feedback:[tx('试用反馈','Practice feedback'),tx('我试到的工单编号\n让我犹豫的地方\n希望改进的地方','Ticket I tried\nWhere I hesitated\nWhat would make this more useful')]
};
function chooseReason(reason){
 const [subject,body]=notes[reason];
 for(const b of el('reasons').children)b.setAttribute('aria-pressed',String(b.dataset.kind===reason));
 el('requestText').textContent=body;
 const title=tx('点练 · 售后工单 · ','ClickDrill · Support · ')+subject;
 el('compose').href='mailto:'+contactAddress+'?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(body);
 el('copyBrief').onclick=()=>copyBtn('copyBrief',[contactAddress,title,body].join('\n'));
}
for(const b of el('reasons').children)b.onclick=()=>chooseReason(b.dataset.kind);
chooseReason('pilot');
function expand(which){
 const node=el(which);
 node.open=true;
 node.scrollIntoView({block:'start'});
 focusOn(node.querySelector('summary'));
}
el('feedback').onclick=e=>{e.preventDefault();chooseReason('feedback');expand('workWith')};
el('toCoach').onclick=e=>{e.preventDefault();expand('coach')};
el('toWork').onclick=e=>{e.preventDefault();chooseReason('pilot');expand('workWith')};
if(location.protocol==='file:')el('kit').hidden=true;
const retryHash=/^#retry-([1-4](?:-[1-4]){0,3})$/.exec(location.hash);
const requested=retryHash?new Set(retryHash[1].split('-').map(n=>Number(n)-1)):null;
begin(requested?all.filter(i=>requested.has(i)):null,false);
if(requested){
 el('caseIntro').querySelector('p').textContent=tx(
  '只重练讲师选出的工单。补练会显示本轮复盘，不生成首轮回条。',
  'Practice the selected tickets. You get a local review without a new first-round return.');
 el('copyLesson').textContent=tx('复制完整练习链接','Copy full exercise');
}
if(location.hash==='#coach')expand('coach');
if(['#workWith','#job','#feedback'].includes(location.hash)){
 chooseReason(location.hash==='#job'?'job':location.hash==='#feedback'?'feedback':'pilot');
 expand('workWith');
}
