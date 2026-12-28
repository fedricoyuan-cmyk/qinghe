'use strict';
let editingPlan='';
function physicianPlans(){
 const doc=qhRole==='doctor'&&qhDoctor();
 if(!doc)return {};
 qhState.doctorPlans??={};
 if(!qhState.doctorPlans[doc.id]){
  const mine={};
  for(const [id,t] of Object.entries(qhState.v30Templates||{})){
   if(t.doctor===doc.name)mine[id]=[{...structuredClone(t),key:v30TaskId(),doctorId:doc.id,name:'原项目方案',primary:true}]
  }
  qhState.doctorPlans[doc.id]=mine;
 }
 return qhState.doctorPlans[doc.id]
}
function plansFor(id){return physicianPlans()[id]||[]}
function enabledPlan(t){return t?.confirmed&&!t.paused&&t.steps?.length}
function defaultPlan(id){return plansFor(id).find(t=>t.primary&&enabledPlan(t))||null}
function chosenPlan(id){
 const all=plansFor(id);
 return editingPlan==='new'?null:all.find(t=>t.key===editingPlan)||defaultPlan(id)||all[0]||null
}
function planHeader(id,t){
 const all=plansFor(id),base=defaultPlan(id);
 return '<section class="plan-header"><div class="v30task-row"><b>'+h(qhDoctor().name)+' · 我的回访方案</b><button type="button" class="outline" id="planNew">＋ 新建方案</button></div>'+
 '<div class="plan-fields"><label>选择方案<select id="planChoice">'+all.map(a=>v30TaskOptionHTML(a.key,a.name+(a.paused?'（暂停）':a.primary?'（默认）':''),t?.key)).join('')+v30TaskOptionHTML('new','新建方案',t?'':'new')+'</select></label>'+
 '<label>方案名称<input id="planName" maxlength="32" required value="'+h(t?.name||'方案 '+(all.length+1))+'"></label></div>'+
 '<label class="v30task-check"><input type="checkbox" id="planDefault" '+(!base||base===t?'checked':'')+'>作为我在此项目的默认方案</label>'+
 '<small>默认方案用于新登记的治疗。每次登记可另选方案，或单独调整日期。其他医生的方案独立保存。</small></section>'
}
function savePlan(id,steps){
 const all=physicianPlans()[id]??=[],prev=chosenPlan(id),doc=qhDoctor();
 const name=$('#planName').value.trim(),primary=$('#planDefault').checked;
 if(!name||all.some(t=>t!==prev&&t.name===name))throw Error('请输入不重复的方案名称。');
 const next={itemId:id,key:prev?.key||v30TaskId(),version:(prev?.version||0)+1,name,primary,confirmed:true,paused:false,doctor:doc.name,doctorId:doc.id,confirmedAt:v30TaskNow(),steps};
 if(primary)all.forEach(t=>t.primary=false);
 if(prev)all[all.indexOf(prev)]=next;else all.push(next);
 editingPlan=next.key;qhSave()
}
function showPlan(key){
 editingPlan=key;render();
 if(key==='new'){$('#planName').focus();$('#planName').select()}
}
function visitPicker(id,date){
 const plans=plansFor(id).filter(enabledPlan),def=defaultPlan(id);
 if(!plans.length)return '';
 return '<section class="visit-plan" data-item="'+id+'" data-day="'+h(date||'')+'"><label>本次回访方案<select class="visit-choice">'+
 v30TaskOptionHTML('','本次不生成回访',def?'x':'')+plans.map(t=>v30TaskOptionHTML(t.key,t.name+(t.primary?'（默认）':''),def?.key)).join('')+'</select></label>'+
 '<div class="visit-days">'+visitDays(def,date)+'</div></section>'
}
function visitDays(t,date){
 if(!t)return '';
 if(!v30TaskDateOK(date))return '<small>填写治疗日期后可单独调整本次回访日期。</small>';
 return '<small>只调整本次日期，不修改方案。</small>'+t.steps.map(s=>'<label><span>'+h(v30TaskMethods[s.method])+' · 第 <b>'+s.offset+'</b> 天</span><input type="date" required min="'+date+'" max="'+v30TaskAddDays(date,730)+'" value="'+v30TaskAddDays(date,s.offset)+'"></label>').join('')
}
function visitChoice(root){
 return plansFor(root.dataset.item).find(t=>enabledPlan(t)&&t.key===root.querySelector('.visit-choice').value)
}
function readVisit(container){
 const root=container.querySelector('.visit-plan');
 if(!root)return undefined;
 const tpl=visitChoice(root);if(!tpl)return null;
 const inputs=[...root.querySelectorAll('input[type=date]')];
 if(inputs.length!==tpl.steps.length)throw Error('请先填写实际治疗日期。');
 const steps=tpl.steps.map((s,i)=>({...s,offset:v30TaskDayDistance(root.dataset.day,inputs[i].value)}));
 return {...tpl,steps:v30TaskNormalizeSteps(steps)}
}
function updateVisit(root,date){
 if(!root||root.dataset.day===date)return;
 const tpl=visitChoice(root),days=[...root.querySelectorAll('.visit-days b')];
 root.dataset.day=date;
 const shifted=tpl&&days.length===tpl.steps.length?{...tpl,steps:tpl.steps.map((s,i)=>({...s,offset:Number(days[i].textContent)}))}:tpl;
 root.querySelector('.visit-days').innerHTML=visitDays(shifted,date)
}
function comboVisit(x,day){
 const box=x.row.querySelector('.co-plan'),id=x.used&&x.item?x.item.id:0;
 if(box.dataset.item!==String(id)){box.dataset.item=id;box.innerHTML=id?visitPicker(id,day):''}
 const root=box.querySelector('.visit-plan');
 updateVisit(root,day);
 return root?visitChoice(root):null
}
document.addEventListener('change',e=>{
 if(e.target.id==='planChoice'&&v30TaskDoctorAllowed())showPlan(e.target.value);
 if(e.target.matches('.visit-choice')){
  const root=e.target.closest('.visit-plan');
  root.querySelector('.visit-days').innerHTML=visitDays(visitChoice(root),root.dataset.day);
  if(root.closest('#projectForm'))syncFields();
 }
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.matches('#v30TemplateForm input:not(#v30template-confirm),#v30TemplateForm textarea,#v30TemplateForm select'))$('#v30template-confirm').checked=false;
 if(el.matches('.visit-days input')&&el.value)el.closest('label').querySelector('b').textContent=v30TaskDayDistance(el.closest('.visit-plan').dataset.day,el.value);
 if(el.matches('#projectForm [name=doneDay],#v30CourseForm [name=date]'))updateVisit(el.form.querySelector('.visit-plan'),el.value);
});
document.addEventListener('click',e=>{
 if(!v30TaskDoctorAllowed())return;
 if(e.target.closest('#planNew'))showPlan('new');
 const b=e.target.closest('[data-shift-task]');
 if(b){
  const {p,t}=v30TaskFind(b.dataset.pid,b.dataset.shiftTask);
  if(!t||t.state==='done'||t.retryAt)return;
  v30TaskDoctorModal(p,t);const kind=$('#v30review-kind');kind.value='reschedule';kind.dispatchEvent(new Event('change',{bubbles:true}));$('#v30review-due').focus()
 }
});
function backfillPlan(p,id,fromTemplate){
 const r=getItem(p,id);
 if(!plansFor(id).some(enabledPlan)||r.mark!==1||!v30TaskDateOK(r.date)||r.date>todayRec||r.count<1)throw Error('请先确认回访方案并登记实际日期。');
 pop('补建回访计划','<form class="rform" id="visitBackfill"><b>'+h(p.name)+' · '+h(itemFor(id).name)+' · '+h(r.date)+'</b>'+visitPicker(id,r.date)+'<p class="ferror" role="alert"></p><div class="fbuttons">'+btn('close','取消','outline')+'<button class="primary" type="submit">确认生成计划</button></div></form>','rpop');
 const f=$('#visitBackfill'),selected=fromTemplate&&chosenPlan(id);
 if(enabledPlan(selected)){const sel=f.querySelector('select');sel.value=selected.key;sel.dispatchEvent(new Event('change',{bubbles:true}))}
 f.onsubmit=e=>{
  e.preventDefault();e.stopPropagation();if(!v30TaskDoctorAllowed())return;
  try{
   const tpl=readVisit(f);if(!tpl)throw Error('请选择回访方案。');
   const n=v30TaskOnTreatment(p,id,r,r,tpl);d.close();render();toast(n?'已生成 '+n+' 条回访任务':'已有任务，保留原排期')
  }catch(err){f.querySelector('.ferror').textContent=err.message}
 }
}
