'use strict';
function canContact(t){
 if(t.state==='done'||t.suspended||t.retired)return false;
 if(t.retryAt)return new Date(t.retryAt)<=new Date();
 return t.due<=todayRec||t.state==='feedback'||!!t.feedbackAt
}
function contactGroup(rows,editable){
 if(!rows.length)return '<div class="empty">当前分类暂无回访任务。</div>';
 const groups=new Map();
 for(const {p,t} of rows){if(!groups.has(p))groups.set(p,[]);groups.get(p).push(t)}
 const rank=t=>t.state==='done'?5:t.priority?0:t.state==='feedback'?1:canContact(t)?2:3;
 return '<div class="cc-list">'+[...groups].sort((a,b)=>Math.min(...a[1].map(rank))-Math.min(...b[1].map(rank))).map(([p,tasks])=>{
  const active=tasks.filter(canContact),selectable=editable&&active.length;
  return '<article class="cc-person" data-person="'+p.id+'"><div class="cc-header"><div><b>'+h(p.name)+'</b>　'+h(code(p))+'<small>负责医生 '+h(p.rec.owner)+' · '+tasks.length+' 项，当前可处理 '+active.length+' 项</small></div>'+
   (editable?vaOpenButton(p)+'<button type="button" class="link" data-history-pid="'+p.id+'">查看时间轴 →</button>':'')+'</div>'+
   tasks.map(t=>{
    const date=t.retryAt?t.retryAt.replace("T"," "):t.due;
    const badge=t.state==='done'?'已完成':t.retryAt?(canContact(t)?'到时重拨':'预约重拨'):t.state==='feedback'?'新反馈':t.due<todayRec?'已逾期':t.due===todayRec?'今日回访':'待回访';
    const last=t.feedbacks?.at(-1),excerpt=last?[...(last.answers||[]),last.note].filter(Boolean).join(' · '):'';
    return '<div class="cc-line"><label class="cc-select">'+(editable&&canContact(t)?'<input type="checkbox" data-choose="'+h(t.id)+'" aria-label="选择'+h(t.itemTitle)+' '+h(date)+'">':'')+
    '<span><b>'+h(t.itemTitle)+'</b><small>治疗 '+h(t.sourceDate)+' · '+h(v30TaskMethods[t.method])+'</small></span></label>'+
    '<div class="cc-when"><b>'+h(date)+'</b><small>'+h(t.assignee||careOwner(p))+' · '+(t.priority&&t.state!=='done'?'优先 · ':'')+badge+'</small></div>'+
    '<div class="cc-controls">'+v30TaskButtons('review',editable&&t.state!=='done'?'处理本项':'查看详情','outline',p.id,t.id)+(editable?careEditButton(p,t):'')+
    (editable&&t.state!=='done'&&!t.retryAt?'<button type="button" class="link" data-pid="'+p.id+'" data-shift-task="'+h(t.id)+'">调整日期</button>':'')+'</div>'+
    (t.callback&&t.state!=='done'||t.sourceNote||excerpt||t.lastContact?'<div class="cc-note">'+h([t.callback&&t.state!=='done'?'需回电':'',t.sourceNote,excerpt,t.lastContact].filter(Boolean).join(' · '))+'</div>':'')+'</div>'
   }).join('')+
   (selectable?'<div class="cc-bottom"><label><input type="checkbox" data-selectall> 全选可处理项</label><button class="primary" type="button" data-contact disabled>统一处理（0）</button></div>':'')+'</article>'
 }).join('')+'</div>'
}
const contactResults={normal:'正常，继续观察',escalate:'有异常，提交医生处理',retry:'未接通，预约重拨',visit:'已预约复诊',close:'本次无需继续回访'};
function contactDialog(p,tasks){
 if(!tasks.length||!v30TaskDoctorAllowed()||!tasks.every(canContact))return;
 const proposed=Object.keys(contactResults).map(k=>v30TaskOptionHTML(k,contactResults[k],'')).join('');
 pop('统一回访 · '+h(p.name),'<form id="contactForm"><p class="cc-summary">'+h(code(p))+'　负责医生 '+h(p.rec.owner)+'　'+tasks.length+' 项</p>'+
 tasks.map(t=>'<div class="cc-check"><b>'+h(t.itemTitle)+'</b> · 治疗 '+h(t.sourceDate)+' · 回访 '+h(v30TaskDue(t))+
 '<small>'+h(t.assignee||careOwner(p))+' · '+h(v30TaskMethods[t.method])+(t.callback?' · 需回电':'')+'</small>'+
 (t.questions||[]).map((q,i)=>'<p>'+h(q)+'　'+h(t.answers?.[i]||'未填写')+'</p>').join('')+
 (t.feedbacks?.at(-1)?.note?'<p>'+h(t.feedbacks.at(-1).note)+'</p>':'')+'</div>').join('')+
 '<label>联系渠道<select name="channel" required><option value="">选择实际渠道</option><option>电话</option><option>微信</option><option>当面</option><option>线上反馈</option></select></label>'+
 '<label>统一回访结果<select name="outcome" required><option value="">请选择结果</option>'+proposed+'</select></label>'+
 '<label id="cc-schedule" hidden><span></span><input type="datetime-local" name="schedule"></label>'+
 '<label>内部回访记录<textarea name="memo" rows="3" required maxlength="500" placeholder="仅医护和后台可见，结果不同的项目请分开处理"></textarea></label>'+
 '<p class="cc-tip">仅处理勾选的任务。未接通保留重拨，异常转为优先待办，其他结果完成所选任务。不会发出消息或在院方系统挂号。</p>'+
 '<label class="cc-confirm"><input type="checkbox" required>已核对所选项目适用同一结果，需回电事项已按实际情况处理</label>'+
 '<p class="qh-error" role="alert"></p><div class="co-actions">'+btn('close','取消','outline')+'<button type="submit" class="primary">确认处理 '+tasks.length+' 项</button></div></form>','rpop combo-dialog');
 const f=$('#contactForm'),{outcome,channel,schedule}=f.elements;
 outcome.onchange=()=>{
  const retry=outcome.value==='retry',need=retry||outcome.value==='visit';
  $('#cc-schedule').hidden=!need;schedule.disabled=!need;schedule.required=need;
  $('#cc-schedule span').textContent=retry?'下次重拨时间':'已约复诊时间';
  if(retry)channel.value='电话';
  f.querySelector('.cc-confirm input').checked=false
 };
 f.onsubmit=e=>{
  e.preventDefault();if(!v30TaskDoctorAllowed()||!f.isConnected)return;
  try{
   const data=Object.fromEntries(new FormData(f)),k=data.outcome,label=contactResults[k],memo=data.memo.trim(),when=['visit','retry'].includes(k)?data.schedule:'';
   if(!label||!memo||!data.channel)throw Error('请填写完整的处理结果和记录。');
   if(['retry','visit'].includes(k)&&(!when||!Number.isFinite(Date.parse(when))||new Date(when)<=new Date()))throw Error('请选择未来的日期和时间。');
   if(k==='retry'&&data.channel!=='电话')throw Error('未接通请使用电话渠道。');
   if(['normal','visit','close'].includes(k)&&data.channel!=='电话'&&tasks.some(t=>t.retryAt||t.method==='phone'||t.callback))throw Error('包含电话任务，请先实际回电或分开处理。');
   const copy=structuredClone(p);vaBatch(copy,tasks,k,label,when,memo,data.channel);
   const next=list.map(x=>x.id===p.id?copy:x);
   try{sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}))}catch{throw Error('存储空间不足，所选任务均未修改。')}
   p.rec=copy.rec;d.close();render();toast('已处理 '+tasks.length+' 项 · '+label)
  }catch(err){f.querySelector('[role=alert]').textContent=err.message}
 }
}
document.addEventListener('change',e=>{
 const card=e.target.closest('.cc-person');if(!card)return;
 const boxes=[...card.querySelectorAll('[data-choose]')];
 if(e.target.matches('[data-selectall]'))boxes.forEach(x=>x.checked=e.target.checked);
 const n=boxes.filter(x=>x.checked).length,all=card.querySelector('[data-selectall]'),button=card.querySelector('[data-contact]');
 all.checked=n===boxes.length;all.indeterminate=n>0&&!all.checked;
 button.disabled=!n;button.textContent='统一处理（'+n+'）'
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-contact],[data-history-pid]');if(!b||!v30TaskDoctorAllowed())return;
 if(b.dataset.historyPid){
  const p=byId(+b.dataset.historyPid);qhDocSearch='';qhDocFilter='all';qhSelectDoc(p);section='docPatients';qhDocTab='timeline';render();$('.recordBody')?.scrollIntoView();return
 }
 const card=b.closest('.cc-person'),p=byId(+card.dataset.person);
 contactDialog(p,[...card.querySelectorAll('[data-choose]:checked')].map(x=>v30TaskList(p).find(t=>t.id===x.dataset.choose)).filter(Boolean))
});
function contactHistory(p){
 return (p.rec.contactBatches||[]).map(x=>'<div class="cc-check"><b>'+h(x.at)+' · '+h(x.channel)+'</b><p>'+h(x.names.join('、'))+'</p><strong>'+h(x.result)+' '+h(x.when.replace('T',' '))+'</strong><p>'+h(x.memo)+'</p><small>处理人 '+h(x.actor)+'</small></div>').join('')
}

function vaBatch(copy,tasks,k,label,when,memo,channel,flags=new Set(),followAt=""){
   const id=v30TaskId(),actor=qhDoctor().name,at=v30TaskNow(),names=[],summary=label+(when?' · '+when.replace('T',' '):'');
   for(const task of tasks){
    const t=v30TaskList(copy).find(x=>x.id===task.id);
    if(!t||!canContact(t))throw Error('任务状态已变更，请重新选择。');
    names.push(t.itemTitle);
    const meta={actor,contactId:id,at};
    const outcome=flags.has(t.id)?'需跟进 · '+followAt.replace('T',' '):summary;
    t.lastContact=outcome;t.feedbackReadAt=at;
    if(flags.has(t.id)){
     t.priority=true;t.state='retry';t.callback=true;t.retryAt=followAt;t.retryNote='已安排电话跟进';t.assignee=copy.rec.owner||actor;
     v30TaskEvent(t,'retry','电话跟进 '+followAt.replace('T',' '),true,meta)
    }else if(k==='retry'){
     t.state='retry';t.callback=true;t.retryAt=when;t.retryNote=summary;
     v30TaskEvent(t,'retry',summary,true,meta)
    }else if(k==='escalate'){
     t.priority=true;t.state=t.feedbackAt?'feedback':'pending';t.retryAt='';t.retryNote='';t.assignee=copy.rec.owner||actor;
     v30TaskEvent(t,'priority',summary+' · 待 '+t.assignee+' 处理',false,meta)
    }else{
     t.state='done';t.retryAt='';t.retryNote='';t.callback=false;t.completedAt=at;t.completedBy=actor;t.completionResult=summary;t.completionNote='';
     if(k==='visit')t.visitAt=when;
     v30TaskEvent(t,'done',k==='visit'?summary:'本项回访已完成',true,meta)
    }
    v30TaskEvent(t,'contact-note',channel+' · '+outcome+' · '+memo,false,meta)
   }
   if(flags.size){
    const completed=tasks.filter(t=>!flags.has(t.id)).map(t=>t.itemTitle);
    label=(completed.length?'已完成 '+completed.join('、')+' · ':'')+'需跟进 '+tasks.filter(t=>flags.has(t.id)).map(t=>t.itemTitle).join('、');
    when=followAt
   }
   (copy.rec.contactBatches??=[]).unshift({id,at,actor,channel:channel,result:label,when,memo,taskIds:tasks.map(t=>t.id),names});
   profileLog(copy,'统一回访',flags.size?label+' '+when.replace('T',' '):names.join('、')+' · '+summary);
}
