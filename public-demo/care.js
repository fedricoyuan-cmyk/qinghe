'use strict';
function careNext(p){
 const dates=v30TaskList(p).filter(t=>t.state!=='done').map(t=>(t.retryAt||t.due).slice(0,10));
 if(p.next)dates.push(p.next.slice(0,10));
 return dates.sort()[0]||''
}
function careOwner(p){return p.rec.careOwner||p.rec.register?.manager||p.rec.owner||qhDoctor()?.name||''}
function careFacts(p){
 const r=p.rec,orders=r.orders.filter(o=>!o.ref),pending=orders.filter(o=>!r.known&&o.source==='file'),paid=orders.filter(o=>!pending.includes(o)),net=rows=>money(rows.reduce((a,o)=>a+netFor(p,o),0));
 const next=careNext(p),nextTask=v30TaskList(p).find(t=>t.state!=='done'&&(t.retryAt||t.due).slice(0,10)===next),last=activeItems(p).map(i=>getItem(p,i.id).date).filter(Boolean).sort().at(-1);
 const cell=(title,value,style='',extra='')=>'<div class="cf-cell '+style+'"><small>'+title+'</small><b>'+h(value||'—')+'</b>'+(extra?'<small>'+h(extra)+'</small>':'')+'</div>';
 return '<div class="cf-facts">'+cell('下次回访',next||'待制定',next&&next<todayRec?'cf-warn':'cf-strong',next&&next<todayRec?'已逾期':next===todayRec?'今天':'')+
 cell('最近治疗',last||'暂无日期','',r.fileDate?'建档 '+r.fileDate:'')+cell('负责医生',r.owner,'','回访负责人 '+(nextTask?.assignee||careOwner(p)))+
 cell(pending.length?'待核费用':'已登记净额',pending.length?net(pending):paid.length?net(paid):'—','cf-cost',pending.length&&paid.length?'另有已登记净额 '+net(paid):orders.length?'最近开单 '+orders.map(x=>x.day).sort().at(-1):'未登记费用')+'</div>'
}
function careButton(p){
 return '<button type="button" class="primary" data-care="'+p.id+'">'+ic('CalendarDays',17)+'制定回访计划</button>'
}
function careSuggestions(p){
 const tasks=v30TaskList(p),groups=[],warnings=[],existing=[];
 for(const item of activeItems(p)){
  const a=getItem(p,item.id),sessions=itemCourses(p,item.id).flatMap(c=>c.sessions.filter(s=>!s.voided));
  if(a.mark!==1||!a.count)continue;
  const date=a.date;
  if(!v30TaskDateOK(date)||date>todayRec){warnings.push(item.name+' 没有可用的治疗日期，请先补录');continue}
  if(sessions.some(s=>!s.date))warnings.push(item.name+' 有日期待核，仅按最近一条有效日期起算');
  const hit=tasks.filter(t=>!t.retired&&t.itemId===item.id&&(t.sourceDate===date||t.linkedSources?.some(x=>x.sourceDate===date)));
  if(hit.length){existing.push(item.name+' · '+date+' 已有 '+hit.length+' 项回访');continue}
  const plans=plansFor(item.id).filter(enabledPlan);
  const base=defaultPlan(item.id)||(plans.length===1?plans[0]:null);
  groups.push({item,date,plans,base,skip:p.rec.careSkip?.[item.id]===date})
 }
 return {groups,existing,warnings}
}
function careAuto(p,g,t){
 const callback=qhPhonePending(p)||v30TaskList(p).some(x=>x.state!=='done'&&x.callback);
 const urgent=p.urgent&&!p.done, booked=p.next&&p.next.slice(0,10)>=todayRec;
 const valid=t?t.steps.filter(s=>v30TaskAddDays(g.date,s.offset)>=todayRec):[];
 const lines=valid.map(s=>({...s,due:v30TaskAddDays(g.date,s.offset)}));
 const why=['距最近治疗 '+v30TaskDayDistance(g.date,todayRec)+' 天'];
 if(t)why.push('按「'+t.name+'」排期'+(valid.length<t.steps.length?'，略过已过期节点':''));
 if(!lines.length){
  const phone=callback||urgent,day=booked?p.next.slice(0,10):todayRec;
  lines.push({due:day,method:phone?'phone':'text',photos:'none',questions:[phone?'请告知方便联系的时间。':g.date+' 的'+g.item.name.slice(0,46)+'治疗后，您有哪些变化或问题希望反馈给医生？']});
  why.push(booked?'沿用已有回拨日，请核对是否重复':callback?'患者有回电需求，建议今天联系':urgent?'医生已标记优先，建议今天联系':'建议今天确认近况，未指定后续治疗时间')
 }else if(callback||urgent)why.push('请核对回电需求及首次联系日期');
 return {lines,reason:why.join('。')}
}
function careLine(s){
 const opts=(obj,val)=>Object.entries(obj).map(([key,text])=>v30TaskOptionHTML(key,text,val)).join('');
 return '<div class="cf-node"><div class="cf-fields"><label>回访日期<input class="cf-day" type="date" required min="'+todayRec+'" value="'+h(s.due)+'"></label><label>回访方式<select class="cf-method">'+opts(v30TaskMethods,s.method)+'</select></label><button type="button" class="link" data-cf-remove>移除</button></div>'+
 '<label class="cf-photos" '+(['mixed','photo'].includes(s.method)?'':'hidden')+'>照片要求<select>'+opts({one:v30TaskPhotos.one,three:v30TaskPhotos.three},s.photos)+'</select></label>'+
 '<label>回访问题（每行一个）<textarea rows="2" maxlength="1200">'+h(s.questions.join('\n'))+'</textarea></label></div>'
}
function careOpen(p){
 if(!v30TaskDoctorAllowed()||qhDoctorPatient!==p.id)return;
 const {groups,existing,warnings}=careSuggestions(p);
 const risks=[p.urgent&&!p.done?'医生已标记优先':'',qhPhonePending(p)?'有电话联系需求':'',p.next?'预约回拨 '+p.next.replace('T',' '):'',verifyPending(p).length?'原表有待核信息，请核实日期和项目':'',...warnings].filter(Boolean);
 const parts=groups.map(({item,date,plans,base,skip},i)=>
 '<section class="cf-group"><div class="cf-top"><label><input class="cf-use" type="checkbox" '+(skip?'':'checked')+'>'+h(item.name)+'</label><b>治疗 '+h(date)+'</b></div><fieldset>'+
 '<label>回访方案<select class="cf-choice">'+v30TaskOptionHTML('','单次联系确认',base?'x':'')+plans.map(t=>v30TaskOptionHTML(t.key,t.name,base?.key)).join('')+'</select></label>'+
 '<p class="cf-why"></p><div class="cf-nodes"></div><button type="button" class="link" data-cf-add>＋ 增加回访日期</button></fieldset></section>').join('');
 pop('制定回访计划 · '+h(p.name),'<form id="careForm">'+careFacts(p)+
 '<div class="cf-context"><strong>'+h(p.rec.topic)+'</strong> · '+h(medLabels[p.rec.condition])+' · '+h(code(p))+'</div>'+
 (risks.length?'<p class="cf-risk">'+h(risks.join('；'))+'</p>':'')+
 (existing.length?'<p class="cf-context">'+h(existing.join('；'))+'。已有任务保留，可在「项目回访」单独改期。</p>':'')+
 (groups.length?'<p class="cf-context">以下为自动草稿，按各项目最近一次治疗生成。取消勾选表示本次无需回访。确认前患者不可见。</p>'+
 '<label>回访负责人<input id="cf-owner" required maxlength="24" value="'+h(careOwner(p))+'"></label>'+parts+
 '<div id="cf-review"></div><label class="cf-approve"><input id="cf-ok" type="checkbox" required>已核对日期、负责人和问题，确认本次安排</label>':
 '<p class="cf-context">'+(existing.length?'当前没有需要新建的计划。':'暂无可排期的治疗，请先核对治疗项目与实际日期。')+'</p>')+
 '<div class="qh-error" role="alert"></div><div class="co-actions"><strong id="cf-count" aria-live="polite"></strong>'+btn('close','取消','outline')+(parts?'<button type="submit" class="primary">确认计划</button>':'<button type="button" id="cf-view" class="primary">查看项目回访</button>')+'</div></form>','rpop combo-dialog');
 if(!groups.length){$('#cf-view').onclick=()=>{d.close();qhDocTab='v30plan';refreshRecords()};return}
 const f=$('#careForm'),blocks=[...f.querySelectorAll('.cf-group')],error=f.querySelector('[role=alert]');
 const use=b=>b.querySelector('.cf-use').checked,choice=(b,i)=>groups[i].plans.find(x=>x.key===b.querySelector('.cf-choice').value);
 function populate(b,i){
  const a=careAuto(p,groups[i],choice(b,i));
  b.querySelector('.cf-why').textContent=a.reason;
  b.querySelector('.cf-nodes').innerHTML=a.lines.map(careLine).join('');
  b.querySelector('fieldset').disabled=!use(b)
 }
 function refresh(){
  error.textContent='';$('#cf-ok').checked=false;
  const days=new Map();
  for(const b of blocks.filter(use))for(const el of b.querySelectorAll('.cf-day'))if(el.value)days.set(el.value,(days.get(el.value)||0)+1);
  $('#cf-review').textContent=[...days].sort().map(([date,n])=>date+' · '+n+' 项').join('　')||'本次无需回访';
  $('#cf-count').textContent=blocks.filter(use).length+' 个项目 · '+days.size+' 个回访日'
 }
 blocks.forEach((b,i)=>{
  populate(b,i);
  b.querySelector('.cf-choice').onchange=()=>{populate(b,i);refresh()};
  b.querySelector('.cf-use').onchange=()=>{b.querySelector('fieldset').disabled=!use(b);refresh()};
  b.onclick=e=>{
   if(e.target.closest('[data-cf-add]')){
    if(b.querySelectorAll('.cf-node').length>=12){error.textContent='每个项目最多 12 次回访';return}
    b.querySelector('.cf-nodes').insertAdjacentHTML('beforeend',careLine({due:'',method:'text',questions:[],photos:'none'}));refresh()
   }
   if(e.target.closest('[data-cf-remove]')){
    if(b.querySelectorAll('.cf-node').length===1){b.querySelector('.cf-use').click();return}
    e.target.closest('.cf-node').remove();refresh()
   }
  }
 });
 f.oninput=e=>{
  if(e.target.id==='cf-ok')return;
  if(e.target.matches('.cf-method'))e.target.closest('.cf-node').querySelector('.cf-photos').hidden=!['mixed','photo'].includes(e.target.value);
  refresh()
 };
 refresh();
 f.onsubmit=e=>{
  e.preventDefault();if(!f.isConnected||!v30TaskDoctorAllowed()||p.id!==qhDoctorPatient)return;
  try{
   const owner=$('#cf-owner').value.trim();if(!owner)throw Error('请填写回访负责人');
   const copy=structuredClone(p),r=copy.rec,doc=qhDoctor();r.careSkip??={};r.careOwner=owner;
   let count=0;
   for(const [i,b] of blocks.entries()){
    const {item,date}=groups[i];
    if(!use(b)){r.careSkip[item.id]=date;continue}
    delete r.careSkip[item.id];
    const base=choice(b,i),steps=v30TaskNormalizeSteps([...b.querySelectorAll('.cf-node')].map(node=>{
     const due=node.querySelector('.cf-day').value,method=node.querySelector('.cf-method').value;
     if(!v30TaskDateOK(due)||due<todayRec)throw Error('请核对回访日期');
     if(v30TaskList(copy).some(t=>t.state!=='done'&&t.itemId===item.id&&t.method===method&&t.due===due))throw Error(item.name+' 该日期已有相同方式的回访');
     return {offset:v30TaskDayDistance(date,due),method,photos:['mixed','photo'].includes(method)?node.querySelector('.cf-photos select').value:'none',questions:node.querySelector('textarea').value}
    }));
    const tpl={confirmed:true,name:base?.name||'单次联系确认',doctor:doc.name,version:base?.version||1,key:base?.key||v30TaskId(),steps,assignee:owner};
    const n=fillVisitTasks(copy,item.id,getItem(copy,item.id),tpl);
    if(n!==steps.length)throw Error(item.name+' 已有计划，请在项目回访核对。');
    count+=n
   }
   profileLog(copy,'确认患者回访计划',doc.name+' · 负责人 '+owner+' · 新增 '+count+' 项');
   const next=list.map(x=>x.id===p.id?copy:x);
   try{sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}))}catch{throw Error('本机空间不足，计划未保存。')}
   p.rec=r;d.close();qhDocTab='v30plan';refreshRecords();toast(count?'已生成 '+count+' 项回访':'已记录本次无需回访')
  }catch(err){error.textContent=err.message;error.scrollIntoView({block:'nearest'})}
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-care]');if(b)careOpen(byId(+b.dataset.care))})


function careChangeAllowed(t){
 return t.state==='pending'&&!t.feedbackAt&&!t.retryAt&&!t.draft&&!t.retired
}
function careEditButton(p,t){
 return careChangeAllowed(t)?'<button class="link" type="button" data-adjust-care="'+h(t.id)+'" data-pid="'+p.id+'">修改计划</button>':''
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-adjust-care]');if(!b||!v30TaskDoctorAllowed())return;
 const {p,t}=v30TaskFind(b.dataset.pid,b.dataset.adjustCare);
 if(!t||!careChangeAllowed(t))return;
 pop('修改计划 · '+h(t.itemTitle),'<form id="careForm" class="cf-edit">'+careFacts(p)+
 '<div class="cf-context"><b>'+h(p.name)+'</b> · 治疗 '+h(t.sourceDate)+' · 原定 '+h(t.due)+'</div>'+
 '<label>本项回访负责人<input id="cf-owner" required maxlength="24" value="'+h(t.assignee||careOwner(p))+'"></label>'+
 careLine({...t,due:t.due<todayRec?todayRec:t.due})+'<p class="cf-context">只修改这一项，其他患者和原模板不变。</p><div role="alert" class="qh-error"></div><div class="co-actions">'+btn('close','取消','outline')+'<button type="submit" class="primary">保存修改</button></div></form>','rpop combo-dialog');
 const f=$('#careForm'),method=f.querySelector('.cf-method');f.querySelector('[data-cf-remove]').remove();
 method.onchange=()=>f.querySelector('.cf-photos').hidden=!['photo','mixed'].includes(method.value);
 f.onsubmit=ev=>{
  ev.preventDefault();if(!f.isConnected||!v30TaskDoctorAllowed()||!careChangeAllowed(t))return;
  try{
   const due=f.querySelector('.cf-day').value,owner=$('#cf-owner').value.trim(),m=method.value;
   if(!owner||!v30TaskDateOK(due)||due<todayRec)throw Error('请核对回访日期和负责人');
   if(v30TaskList(p).some(x=>x.id!==t.id&&x.state!=='done'&&x.itemId===t.itemId&&x.method===m&&x.due===due))throw Error('同日已有同项目、同方式回访，请核对日期。');
   const step=v30TaskStepValidate({offset:v30TaskDayDistance(t.sourceDate,due),method:m,photos:['photo','mixed'].includes(m)?f.querySelector('.cf-photos select').value:'none',questions:f.querySelector('textarea').value});
   const copy=structuredClone(p),target=v30TaskList(copy).find(x=>x.id===t.id);
   v30TaskEvent(target,'plan-edited','回访安排已更新 · '+due+' · '+v30TaskMethods[m],true,{actor:qhDoctor().name});
   profileLog(copy,'修改回访计划',t.itemTitle+' · '+t.due+' → '+due+' · '+owner);
   Object.assign(target,step,{assignee:owner,due,manualDue:true});
   const next=list.map(x=>x.id===p.id?copy:x);
   sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}));
   p.rec=copy.rec;d.close();render();toast('已更新本项回访')
  }catch(err){f.querySelector('[role=alert]').textContent=err.message}
 }
});

