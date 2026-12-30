'use strict';
let patientPage='home',patientKey=null,patientProject='';
function patientLink(page,title){
 return '<button type="button" data-pt-go="'+page+'" class="link">'+h(title)+' ›</button>'
}
function patientTaskLink(p,t,label){
 return v30TaskButtons('patient-view',label,'link',p.id,t.id)
}
function patientToday(p){
 const tasks=v30TaskRows(p).map(x=>x.t),open=tasks.filter(t=>t.state!=='done');
 const pending=pendingDay(p),later=open.filter(t=>!t.feedbackAt&&!t.retryAt&&t.due>todayRec).sort((a,b)=>a.due.localeCompare(b.due));
 const days=[...new Set(pending.map(t=>t.due))].sort();
 const waiting=open.filter(t=>t.feedbackAt&&!t.retryAt&&t.state==='feedback');
 const guide=qhActiveGuide(p);
 const action=day=>{
  const rows=pending.filter(t=>t.due===day);
  const names=rows.map(t=>t.itemTitle).join('、');
  return '<div class="pt-line"><div><strong>'+h(names)+'</strong><small>'+h(day)+(day===todayRec?' · 今日反馈':' · 待补填')+(rows.some(t=>['three','one'].includes(t.photos))?' · 需模拟拍照':'')+'</small></div>'+
  (rows.length>1?'<button class="primary" type="button" data-merge-day="'+h(day)+'" data-pid="'+p.id+'">合并填写</button>':v30TaskButtons('patient-view','填写反馈','primary',p.id,rows[0].id))+'</div>'
 };
 return '<section class="v30home-card pt-today"><div class="v30home-heading"><h3>今日待办</h3>'+(tasks.length?v30TaskButtons('patient-all','全部回访 ›','link',p.id):'')+'</div>'+
 (days.length?days.slice(0,2).map(action).join('')+(days.length>2?'<details><summary>另有 '+(days.length-2)+' 天待补填</summary>'+days.slice(2).map(action).join('')+'</details>':''):'<p>暂无待填写的项目回访</p>')+
 (waiting.length?'<div class="pt-line"><div><strong>'+waiting.length+' 项已提交，等待医生处理</strong><small>'+h(waiting.map(t=>t.itemTitle).join('、'))+'</small></div>'+patientLink('records','进度')+'</div>':'')+
 (later.length?'<small>下次回访　'+h(later[0].due)+' · '+h(later.filter(t=>t.due===later[0].due).map(t=>t.itemTitle).join('、'))+'</small>':'')+
 (guide?'<div class="pt-line"><b>'+(guide.readAt?'今日用药记录':'有新的用药指导')+'</b>'+patientLink('me','查看与打卡')+'</div>':'')+'</section>'
}
function patientInbox(p){
 const messages=[];
 for(const t of v30TaskList(p)){
  const event=(t.events||[]).filter(e=>e.kind==='reply'&&e.public===true).at(-1);
  if(t.reply&&event)messages.push({at:event.at,title:t.itemTitle+' · '+(event.actor||p.rec.owner),text:t.reply,t});
  if(t.state!=='done'&&t.retryAt)messages.push({at:t.retryAt.replace('T',' '),title:t.itemTitle+' · 电话回访',text:'已安排回拨',t});
  if(t.visitAt&&new Date(t.visitAt)>=new Date())messages.push({at:t.visitAt.replace('T',' '),title:t.itemTitle+' · 复诊',text:'已登记复诊时间',t})
 }
 if(p.reply)messages.push({at:'',title:'常规回访 · '+p.rec.owner,text:p.reply});
 if(p.next&&!p.done)messages.push({at:p.next.replace('T',' '),title:'电话回访',text:p.reminderNote||'已安排回拨'});
 if(!p.reply&&p.done&&!p.stopped&&p.note&&p.channel==='phone')messages.push({at:'',title:'电话回访摘要',text:p.note});
 messages.sort((a,b)=>b.at.localeCompare(a.at));
 const row=x=>'<div class="pt-message"><b>'+h(x.title)+'</b> <small>'+h(x.at.slice(0,16))+'</small><p>'+h(x.text)+'</p>'+(x.t?patientTaskLink(p,x.t,'查看回访'):'')+'</div>';
 return '<section class="v30home-card pt-inbox"><div class="v30home-heading"><h3>医生回复与提醒</h3>'+ic('MessageSquareText',19)+'</div>'+
 (messages.length?row(messages[0])+(messages.length>1?'<details><summary>另有 '+(messages.length-1)+' 条回复与提醒</summary>'+messages.slice(1).map(row).join('')+'</details>':''):'<p>'+(qhPhonePending(p)?'已收到您的回电请求。':'暂无新回复或预约提醒')+'</p>')+'</section>'
}
function patientProgress(p){
 const tasks=v30TaskRows(p).map(x=>x.t);
 return '<section class="v30home-card"><div class="pt-project-bar"><h3>项目回访进度</h3><select aria-label="筛选恢复记录项目" data-pt-project></select></div><div class="pt-project-back"><button class="link" type="button" data-pt-clear>全部项目</button><button class="link" type="button" data-pt-go="courses">查看疗程 ›</button></div><p class="pt-no-progress">暂无该项目的回访记录</p>'+ (tasks.map(t=>{
 const events=(t.events||[]).filter(e=>e.public),reply=events.findLastIndex(e=>e.kind==='reply'),sent=events.findLastIndex(e=>e.kind==='feedback');
 const status=t.state==='done'?'回访已完成':t.retryAt?'已安排回拨':reply>=0&&reply>sent?'医生已回复':t.feedbackAt?'已提交，等待医生处理':t.due>todayRec?'待回访':'待填写';
 return '<div class="pt-line" data-pt-task-item="'+h(t.itemId)+'"><div><strong>'+h(t.itemTitle)+'</strong><small>治疗 '+h(t.sourceDate)+'</small><small>'+h(t.state==='done'&&t.completedAt?t.completedAt.slice(0,10):v30TaskDue(t))+' · '+status+'</small></div>'+patientTaskLink(p,t,status==='待填写'?'去填写':'详情')+'</div>'
 }).join('')||'')+'</section>'
}
function patientShell(p,m,regular){
 if(patientKey!==p){patientKey=p;patientPage='home';patientProject=''}
 const last=[...v30CourseList(p).flatMap(c=>c.sessions.filter(s=>!s.voided).map(s=>s.date)),...Object.values(p.rec.items||{}).filter(i=>i.mark===1&&i.count>0).map(i=>i.date)].filter(x=>x&&x<=todayRec).sort().at(-1);
 const hero='<div class="pt-hero"><small>青禾 · 我的健康档案</small><h2>'+h(p.name)+'</h2><div>负责医生　<b>'+h(p.rec.owner)+'</b></div><div>最近治疗　<b>'+h(last||'暂无日期')+'</b></div>'+ptLatest(p,last)+'</div>';
 const sections=[
 ['home','首页','PanelsTopLeft',hero+patientToday(p)+patientInbox(p)+regular],
 ['courses','我的疗程','Layers','<section class="v30home-card">'+v30CoursePatient(p)+'</section>'],
 ['records','恢复记录','Images',patientProgress(p)+'<div class="pt-all-photos">'+v30PatientPhotoCompare(p)+'</div>'+'<section class="v30home-card">'+v30Timeline(p,true)+'</section>'],
 ['me','我的','FileHeart',hero+'<section class="v30home-card"><small>档案号　'+h(code(p))+'</small>'+qhPatientMed(p)+'</section>'+v30PatientContact(p,m)]
 ];
 return '<div class="v30patient-home pt-app">'+sections.map(([k,n,icon,body])=>'<div data-pt-pane="'+k+'" '+(k===patientPage?'':'hidden')+'>'+body+'</div>').join('')+
 '<p class="v30home-disclaimer">本机预览 · 不会发出真实电话或通知，照片为示意。</p><div class="pt-dock" role="navigation" aria-label="患者导航">'+sections.map(([k,n,icon])=>'<button type="button" data-pt-go="'+k+'" aria-current="'+(patientPage===k?'page':'false')+'">'+ic(icon,21)+n+'</button>').join('')+'</div>'
}
function patientDock(){
 const nav=document.querySelector('.pt-dock');if(!nav)return;
 const rect=nav.parentElement.getBoundingClientRect();
 nav.style.left=rect.left+'px';nav.style.width=rect.width+'px'
}
window.addEventListener('resize',patientDock);
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-pt-go]');if(!b)return;
 const root=b.closest('.pt-app');patientPage=b.dataset.ptGo;
 root.querySelectorAll('[data-pt-pane]').forEach(x=>x.hidden=x.dataset.ptPane!==patientPage);
 root.querySelectorAll('.pt-dock button').forEach(x=>x.setAttribute('aria-current',x.dataset.ptGo===patientPage?'page':'false'));
 window.scrollTo(0,0);patientDock()
});
function patientFoldUsed(){
 const root=document.querySelector('.v30CoursePatient .project-courses');if(!root)return;
 for(const el of root.querySelectorAll('.pc-entry')){
  if(+el.dataset.counts.split(',')[2]!==0||el.querySelector('.pt-used'))continue;
  const card=el.firstElementChild,box=document.createElement('details'),title=document.createElement('summary');
  box.className='pt-used';title.textContent=card.querySelector('h4').textContent+' · 已用完，查看记录';
  box.append(title,card);el.append(box)
 }
}


// Link identical prompts only when their drafts agree. Keep per-project inputs as the submission source.
function patientCommon(form){
 const map=new Map();
 for(const block of form.querySelectorAll('.v30task-response')){
  if(block.querySelector('.pt-note'))continue;
  const note=block.querySelector('[data-vtask-note]'),label=note?.closest('label');
  if(!label)continue;
  const detail=document.createElement('details');detail.className='pt-note';detail.open=!!note.value;
  detail.innerHTML='<summary>补充说明（选填）</summary>';
  label.before(detail);detail.append(label);
  block.querySelector('small.qh-muted')?.remove()
 }
 for(const x of form.querySelectorAll('[data-vtask-answer]')){
  const q=x.parentElement.firstChild.textContent.trim();
  if(!map.has(q))map.set(q,[]);
  map.get(q).push(x)
 }
 form.querySelectorAll('.pt-shared').forEach(x=>x.remove());
 const first=form.querySelector('.v30task-response');
 for(const [q,inputs] of map){
  if(inputs.length<2||new Set(inputs.map(x=>x.value)).size>1||form.splitAnswers?.has(q))continue;
  const box=document.createElement('div');box.className='pt-shared';
  const names=inputs.map(x=>x.closest('.v30task-response').querySelector('h3').textContent);
  box.innerHTML='<small>共同问题 · '+h(names.join('、'))+'</small><label>'+h(q)+'<textarea rows="2" required maxlength="600">'+h(inputs[0].value)+'</textarea></label><button class="link" type="button">分开回答</button>';
  inputs.forEach(x=>{x.parentElement.hidden=true;x.required=false});
  box.querySelector('textarea').oninput=e=>{
   for(const x of inputs){x.value=e.target.value;x.dispatchEvent(new Event('input',{bubbles:true}))}
  };
  box.querySelector('button').onclick=()=>{
   (form.splitAnswers??=new Set()).add(q);
   for(const x of inputs){x.parentElement.hidden=false;x.required=true}
   box.remove();inputs[0].focus()
  };
  form.insertBefore(box,first)
 }
}


function ptHistoryButton(id,title,label){
 if(id==null)return '';
 return '<button type="button" class="link pt-history" data-pt-go="records" data-pt-history="'+h(id)+'" aria-label="查看'+h(title)+'的全部项目记录">'+h(label)+' ›</button>'
}
function ptLatest(p,date){
 if(!date)return '';
 const names=new Map();
 for(const c of v30CourseList(p))if(c.sessions.some(s=>s.date===date&&!s.voided))names.set(c.itemId,c.title);
 for(const i of activeItems(p)){
  const x=p.rec.items[i.id];
  if(x?.date===date&&x.mark===1&&x.count>0&&!names.has(i.id))names.set(i.id,i.name)
 }
 return '<div class="pt-recent">'+[...names].map(([id,name])=>ptHistoryButton(id,name,name)).join('')+'</div>'
}
function ptCourseNext(p,c){
 const sessions=c.sessions.filter(s=>!s.voided),last=sessions.map(s=>s.date).filter(x=>x&&x<=todayRec).sort().at(-1);
 const refs=new Set(sessions.map(s=>'course:'+c.id+':'+s.id));
 const related=v30TaskList(p).filter(t=>!t.retired&&t.state!=='done'&&[t,...(t.linkedSources||[])].some(r=>refs.has(r.sourceId)));
 const next=related.filter(t=>t.retryAt||!t.feedbackAt).sort((a,b)=>(a.retryAt||a.due).localeCompare(b.retryAt||b.due))[0];
 const waiting=related.filter(t=>t.state==='feedback'&&!t.retryAt).length;
 const when=next?.retryAt?'预约回拨':next?.due<todayRec?'待补填':next?.due===todayRec?'今日反馈':'下次回访';
 return '<div class="pt-course-next"><div><span>最近治疗</span><b>'+h(last||(sessions.length?'日期待核对':'暂无记录'))+'</b></div>'+
 (next?'<div><span>'+when+'</span>'+patientTaskLink(p,next,(next.retryAt||next.due).replace('T',' ')+' ›')+'</div>':'')+
 (waiting?'<small>'+waiting+' 项已提交，等待医生处理</small>':'')+
 ptHistoryButton(c.itemId,c.title,'查看'+c.title+'全部记录')+'</div>'
}
function ptApplyProject(root,id){
 const trace=root.querySelector('.trace'),select=trace.querySelector('[data-tr-item]');
 select.value=id;patientProject=select.value||'';
 if(!patientProject)select.value='';
 const upper=root.querySelector('[data-pt-project]');upper.value=patientProject;
 let n=0;
 for(const row of root.querySelectorAll('[data-pt-task-item]')){
  row.hidden=!!patientProject&&row.dataset.ptTaskItem!==patientProject;
  if(!row.hidden)n++
 }
 root.querySelector('.pt-no-progress').hidden=n>0;
 root.querySelector('.pt-all-photos').hidden=!!patientProject;
 root.querySelector('.pt-project-back').hidden=!patientProject;
 root.querySelector('.pt-project-back [data-pt-go]').hidden=![...root.querySelectorAll('[data-pt-course]')].some(x=>x.dataset.ptCourse===patientProject);
 traceFilter(trace)
}
function ptSetup(){
 const root=document.querySelector('.pt-app');if(!root)return;
 const select=root.querySelector('[data-pt-project]');
 select.innerHTML=root.querySelector('[data-tr-item]').innerHTML;
 ptApplyProject(root,patientProject)
}
document.addEventListener('change',e=>{
 const root=e.target.closest('.pt-app');
 if(!root||!e.target.matches('[data-pt-project],[data-tr-item]'))return;
 if(e.target.matches('[data-pt-project]'))root.querySelector('[data-tr-category]').value='all';
 ptApplyProject(root,e.target.value)
});
document.addEventListener('click',e=>{
 const root=e.target.closest('.pt-app');if(!root)return;
 const go=e.target.closest('[data-pt-history]'),reset=e.target.closest('[data-pt-clear],[data-tr-reset]');
 if(e.target.closest('.pt-project-back [data-pt-go]')){
  const card=[...root.querySelectorAll('[data-pt-course]')].find(x=>x.dataset.ptCourse===patientProject);
  if(!card)return;
  const set=card.closest('.pc-set'),courses=set.closest('.project-courses'),family=courses.querySelector('[data-course-family]');
  if(family)family.value='';
  courseFilter(courses,Number(set.dataset.courseSet));
  for(const box of set.querySelectorAll('.pt-used'))box.open=true;
  return
 }
 if(!go&&!reset)return;
 root.querySelector('[data-tr-category]').value='all';
 ptApplyProject(root,go?.dataset.ptHistory||'');
 if(go)root.querySelector('[data-pt-project]').focus({preventScroll:true})
});
