'use strict';
function retireSource(p,id,note){
 for(const t of v30TaskList(p).filter(x=>!x.retired&&v30TaskHasSource(x,id))){
  const links=[{sourceId:t.sourceId,sourceDate:t.sourceDate,sourceKind:t.sourceKind,sourceRef:t.sourceRef},...(t.linkedSources||[])].filter(x=>x.sourceId!==id);
  if(links.length){
   Object.assign(t,links.shift());t.linkedSources=links;
   t.sourceNote='已移除失效来源，保留同项其他治疗的回访。'
  }else{
   t.retired=true;t.suspended=t.state!=='done';
   t.sourceNote=note+(t.suspended?' 未完成任务已暂停。':' 已完成记录保留。')
  }
  v30TaskEvent(t,'source-corrected',t.sourceNote,false,{actor:v30TaskActor(p)})
 }
}
function restoreFollowState(p){
 for(const c of p.rec.courses||[])for(const s of c.sessions||[])if(s.voided)retireSource(p,'course:'+c.id+':'+s.id,'原核销已作废。')
}
function fillVisitTasks(p,id,r,tpl){
 const matches=itemCourses(p,id).flatMap(c=>c.sessions.filter(s=>!s.voided&&s.date===r.date).map(s=>({c,s})));
 if(!matches.length)return v30TaskOnTreatment(p,id,r,r,tpl);
 return matches.reduce((count,{c,s})=>count+v30TaskOnCourseSession(p,c,s,tpl),0)
}
function pendingDay(p,day){
 return v30TaskList(p).filter(t=>t.state==='pending'&&!t.feedbackAt&&!t.retryAt&&t.due<=todayRec&&(!day||day===t.due))
}
function combinedButtons(p){
 const days=[...new Set(pendingDay(p).map(t=>t.due))].sort();
 return days.map(day=>{
  const rows=pendingDay(p,day);
  if(new Set(rows.map(t=>t.itemId)).size<2)return '';
  return '<div class="v30task-hint"><div class="v30task-row"><b>'+h(day)+' · '+rows.length+' 项</b><button class="primary" type="button" data-merge-day="'+h(day)+'" data-pid="'+p.id+'">合并填写</button></div><small>'+h(rows.map(t=>t.itemTitle).join('、'))+'</small></div>'
 }).join('')
}
function combinedOpen(p,day){
 if(!v30TaskPatientAllowed(p))return;
 const rows=pendingDay(p,day);if(rows.length<2)return;
 pop('合并填写回访','<form id="combinedFollow" class="v30task-panel" data-pid="'+p.id+'" data-day="'+h(day)+'"><p>'+h(day)+' · 共同问题只需回答一次，情况不同时可分开回答。</p>'+rows.map(t=>v30TaskPatientModal(p,t,true)).join('')+'<p class="qh-error" role="alert"></p><button type="submit" class="primary">一次提交 '+rows.length+' 项反馈</button></form>','rpop');patientCommon(document.querySelector('#combinedFollow'));d.scrollTop=0;d.querySelector('.panel').scrollTop=0
}
function redrawFeedback(p,t,form){
 const group=form.closest('#combinedFollow');
 if(!group)return v30TaskPatientModal(p,t);
 form.outerHTML=v30TaskPatientModal(p,t,true);patientCommon(group)
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-merge-day]');
 if(btn)combinedOpen(byId(+btn.dataset.pid),btn.dataset.mergeDay)
});
document.addEventListener('submit',e=>{
 const f=e.target;if(f.id!=='combinedFollow')return;
 e.preventDefault();
 const p=byId(+f.dataset.pid);
 if(!v30TaskPatientAllowed(p)||!f.isConnected)return;
 const copy=structuredClone(p),rows=pendingDay(copy,f.dataset.day);
 try{
  for(const block of f.querySelectorAll('.v30task-response')){
   const task=rows.find(t=>t.id===block.dataset.task);
   if(!task)throw Error('回访状态已更新，请重新打开。');
   try{v30TaskPatientSubmit(copy,task,block,true)}catch(err){throw Error(task.itemTitle+' · '+err.message)}
  }
  p.rec=copy.rec;d.close();render();toast('已提交，请等待医生分别处理')
 }catch(err){f.querySelector('.qh-error').textContent=err.message}
});
