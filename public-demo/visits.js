'use strict';
function treatmentVisits(p){
 const groups=new Map(),sources=new Map(),seen=new Set(),unknown=[];
 function add(day,key,sourceId,itemId,name,count,orderId,doctor){
  if(!day){unknown.push(name+' × '+count);return}
  const id=day+'|'+(key||'');
  if(!groups.has(id))groups.set(id,{day,key,lines:[],orders:new Set(),tasks:new Set(),doctors:new Set()});
  const v=groups.get(id);
  if(sourceId)sources.set(sourceId,v);
  if(orderId)v.orders.add(orderId);
  if(doctor&&doctor!=='未注明')v.doctors.add(doctor);
  v.lines.push({itemId,name,count});seen.add(day+'|'+itemId)
 }
 for(const c of v30CourseList(p))for(const s of c.sessions||[]){
  if(!s.voided)add(s.date,s.visitKey,'course:'+c.id+':'+s.id,c.itemId,c.title,courseUnits(s),c.orderId,s.doctor)
 }
 for(const i of activeItems(p)){
  const x=p.rec.items[i.id];
  if(x?.mark===1&&x.count&&x.date&&!seen.has(x.date+'|'+i.id))add(x.date,'',null,i.id,i.name,null)
 }
 for(const t of v30TaskList(p)){
  if(t.retired)continue;
  for(const ref of [t,...(t.linkedSources||[])]){
   let v=sources.get(ref.sourceId);
   if(!v&&ref.sourceId?.startsWith('treatment:')&&ref.sourceDate){
    const hits=[...groups.values()].filter(g=>g.day===ref.sourceDate&&g.lines.some(l=>+l.itemId===+t.itemId));
    if(!hits.length)v=add(ref.sourceDate,'',ref.sourceId,t.itemId,t.itemTitle,null);
    else if(hits.length===1)v=hits[0]
   }
   if(v)v.tasks.add(t)
  }
 }
 return {visits:[...groups.values()].sort((a,b)=>b.day.localeCompare(a.day)),unknown}
}
function vaOpenButton(p){
 return '<button type="button" class="link" data-va-open="'+p.id+'">治疗回访档案 ›</button>'
}
function vaStatus(t){
 return t.state==='done'?'已完成':t.retryAt&&!canContact(t)?'已约跟进':t.priority?'优先处理':t.state==='feedback'?'待复核':t.retryAt?'预约重拨':t.feedbackAt?'跟进中':t.due<todayRec?'已逾期':t.due===todayRec?'今日回访':'待回访'
}
function vaPanel(p){
 const {visits,unknown}=treatmentVisits(p);
 const todo=v=>[...v.tasks].filter(canContact);
 const first=visits.find(v=>todo(v).length)||visits[0];
 const orders=p.rec.orders||[];
 return '<section class="va-panel"><div class="va-top"><h3>治疗回访档案</h3>'+careButton(p)+'</div>'+
 '<p class="va-sub">共 '+visits.length+' 份 · 新登记按到店批次归档，历史记录按治疗日期汇总。订单金额仅供核对。</p>'+
 (unknown.length?'<details class="va-warn"><summary>日期待核对 · '+unknown.length+' 条</summary>'+h(unknown.join('、'))+qhButton('docTab:courses','核对疗程','link')+'</details>':'')+
 (visits.length?visits.map((v,i)=>{
  const ts=[...v.tasks].sort((a,b)=>(a.retryAt||a.due).localeCompare(b.retryAt||b.due)),n=todo(v).length;
  const titles=v.lines.map(l=>l.name+(l.count?' × '+l.count:'')).join('、');
  const fees=[...v.orders].map(id=>orders.find(o=>o.id===id)).filter(Boolean);
  const batch=visits.filter(x=>x.day===v.day);
  return '<details class="va-visit" '+(first===v?'open':'')+'><summary><div><b>'+h(v.day)+(batch.length>1?' · 记录 '+(batch.indexOf(v)+1):'')+'</b><strong>'+h(titles)+'</strong></div><span>'+(!ts.length?'暂无计划':n?n+' 项可处理':ts.every(t=>t.state==='done')?'全部完成':'待跟进')+'</span></summary>'+
  '<div class="va-body"><div class="va-meta">负责医生 <b>'+h(p.rec.owner)+'</b>'+(v.doctors.size?'　治疗登记 '+h([...v.doctors].join('、')):'')+'</div>'+
  fees.map(o=>'<div class="va-order"><span>'+h(o.day)+'　原订单 #'+h(o.id)+'</span><b>'+(o.source==='file'&&!p.rec.known?'登记待核 ':netFor(p,o)!==o.amount?'退款后净额 ':'订单金额 ')+h(money(netFor(p,o)))+'</b></div>').join('')+
  '<div class="va-top"><b>回访进度　'+ts.filter(t=>t.state==='done').length+' / '+ts.length+'</b>'+qhButton('docTab:timeline','长期时间轴 ›','link')+'</div>'+
  (ts.length?ts.map(t=>{
   const f=t.feedbacks?.at(-1),log=t.events?.filter(e=>e.kind==='contact-note').at(-1);
   const response=f?[...(f.answers||[]),f.note].filter(Boolean).join(' · '):'';
   const photos=f?.photoAngles?.filter(Boolean).length||0;
   return '<div class="va-task"><div class="va-top"><b>'+h(t.itemTitle)+'</b><span class="'+(canContact(t)?'va-active':'')+'">'+vaStatus(t)+'</span></div>'+
   '<div class="va-meta">'+h(v30TaskDue(t))+' · '+h(v30TaskMethods[t.method]||t.method)+' · '+h(t.assignee||p.rec.owner)+'</div>'+
   (f?'<p>患者反馈　'+h(response||'已提交')+(photos?' · 示意照片 '+photos+' 张':'')+'</p>':'')+
   (t.reply?'<p>医生回复　'+h(t.reply)+'</p>':'')+
   (t.state==='done'?'<p>处理结果　'+h(t.completionResult||'已完成')+' · '+h(t.completedBy||'')+'</p>':'')+
   (log?'<details class="va-log"><summary>内部回访记录 · '+h(log.at.slice(0,16))+'</summary><p>'+h(log.actor)+'　'+h(log.detail)+'</p></details>':'')+
   v30TaskButtons('review',t.state==='done'?'查看记录':'查看与处理','link',p.id,t.id)+'</div>'
  }).join(''):'<p class="va-sub">尚无关联回访。上方可为最近一次治疗制定计划。</p>')+
  (n?'<button type="button" class="primary" data-va-review="'+p.id+'" data-va-index="'+i+'">人工复核 · '+n+' 项可处理</button>':'')+'</div></details>'
 }).join(''):'<p class="empty">暂无有日期的治疗记录。登记实际治疗后会自动归档。</p>')+'</section>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-va-open],[data-va-review]');if(!b||!v30TaskDoctorAllowed())return;
 const p=byId(Number(b.dataset.vaOpen||b.dataset.vaReview));if(!p)return;
 if(b.hasAttribute('data-va-open')){
  qhDocSearch='';qhDocFilter='all';qhSelectDoc(p);section='docPatients';qhDocTab='visits';render();document.querySelector('.recordBody')?.scrollIntoView();return
 }
 const visit=treatmentVisits(p).visits[Number(b.dataset.vaIndex)];
 if(!visit)return;
 vaFocus={pid:p.id,ids:[...visit.tasks].map(t=>t.id),day:visit.day};
 selected=p.id;group='all';section='work';render(true);
 document.querySelector('.va-work')?.scrollIntoView({block:'start'})
});


let vaFocus=null;
function vaEligible(p){
 const ids=vaFocus?.pid===p.id?vaFocus.ids:null;
 return v30TaskList(p).filter(t=>canContact(t)&&(!ids||ids.includes(t.id)))
}
function vaReviewPanel(p){
 const tasks=vaEligible(p),scope=vaFocus?.pid===p.id;
 const calls=simpleCalls(p);
 if(!tasks.length&&!scope&&!calls.length)return detail(p);
 const rows=tasks.map(t=>{
  const f=t.feedbacks?.at(-1),text=f?[...(f.answers||[]),f.note].filter(Boolean).join(' · '):'';
  return '<div class="simple-row"><div><b>'+h(t.itemTitle)+'</b>　<small>'+h(t.sourceDate)+' 治疗</small>'+(text?'<p>'+h(text)+'</p>':'')+'</div>'+v30TaskButtons('review',vaStatus(t)+' ›','link',p.id,t.id)+'</div>'
 }).join('');
 return '<section class="va-work"><div class="va-top"><h3>'+h(p.name)+'　<small>'+h(code(p))+'</small></h3>'+vaOpenButton(p)+'</div>'+
 '<div class="va-sub">负责医生 '+h(p.rec.owner)+' · '+tasks.length+' 项待处理'+(scope?'　<button class="link" data-va-reset>全部待办</button>':'')+'</div>'+
 (p.raw?'<p class="simple-quote">'+h(p.raw)+'</p>':'')+
 (p.next?'<b>预约回电 '+h(p.next.replace('T',' '))+'</b>':'')+
 calls.map(t=>'<div class="simple-row"><b>'+h(t.itemTitle)+'</b>'+v30TaskButtons('review',h(t.retryAt.replace('T',' '))+' 跟进 ›','link',p.id,t.id)+'</div>').join('')+
 '<div>'+rows+'</div><div class="simple-actions">'+
 ((tasks.length||!p.done)?btn('phone',p.verify?'核实联系方式':'电话回访','primary'):'')+
 (!p.done?btn('review','文字回复','outline'):'')+'</div>'+
 (tasks.length?'<details><summary>其他处理方式与改期</summary>'+contactGroup(tasks.map(t=>({p,t})),true)+'</details>':'')+
 '<details><summary>患者资料与常规回访记录</summary>'+detail(p)+'</details></section>'
}
function vaPhoneChoices(p,initial){
 const tasks=vaEligible(p);
 if(!tasks.length)return '';
 return '<section class="va-pick" '+(initial==='done'?'':'hidden')+'><div class="va-top"><b>本次联系的项目</b><button type="button" class="link" data-va-all>全选</button></div>'+
 tasks.map(t=>'<div class="simple-pick"><label><input type="checkbox" data-va-sync value="'+h(t.id)+'"><span>'+h(t.itemTitle)+' <small>'+h(t.sourceDate)+' 治疗 · '+vaStatus(t)+'</small></span></label>'+
 '<button type="button" hidden class="link" data-va-flag aria-pressed="false">需跟进</button></div>').join('')+
 '<label hidden class="simple-time">下次电话跟进<input type="datetime-local" data-va-time disabled></label>'+
 '<small class="simple-result" aria-live="polite">'+(p.done?'请勾选本次联系的项目。':'不勾选时只登记常规电话。')+'</small></section>'
}
function vaPhoneSync(p,f,result,next,note){
 if(!['done','retry'].includes(result))return 0;
 const chosen=[...f.querySelectorAll('[data-va-sync]:checked')];
 if(!chosen.length)return 0;
 const tasks=chosen.map(b=>vaEligible(p).find(t=>t.id===b.value));
 if(tasks.some(t=>!t))throw Error('项目状态已更新，请重新核对。');
 const flags=new Set(chosen.filter(b=>result==='done'&&b.closest('.simple-pick').querySelector('[data-va-flag]').ariaPressed==='true').map(b=>b.value));
 const when=f.querySelector('[data-va-time]').value;
 if(flags.size&&(!Number.isFinite(Date.parse(when))||new Date(when)<=new Date()))throw Error('请选择未来的跟进时间。');
 vaBatch(p,tasks,result==='done'?'answered':'retry',result==='done'?'已接通，完成本次回访':'未接通，预约重拨',next,note,'电话',flags,when);
 return tasks.length
}
function simpleUpdate(f){
 const box=f.querySelector('.va-pick');if(!box)return;
 const mode=f.querySelector('#outcome').value,boxes=[...box.querySelectorAll('[data-va-sync]')];
 box.hidden=!['done','retry'].includes(mode);
 let n=0,flagged=0;
 for(const x of boxes){
  const flag=x.closest('.simple-pick').querySelector('[data-va-flag]');
  flag.hidden=!x.checked||mode!=='done';
  if(flag.hidden)flag.ariaPressed='false';
  flag.textContent=flag.ariaPressed==='true'?'跟进 ✓':'需跟进';
  if(flag.ariaPressed==='true')flagged++;
  if(x.checked)n++
 }
 const time=box.querySelector('[data-va-time]');
 time.disabled=!flagged;time.required=!!flagged;time.closest('label').hidden=!flagged;
 box.querySelector('[data-va-all]').textContent=n===boxes.length?'取消全选':'全选';
 box.querySelector('.simple-result').textContent=n?(mode==='retry'?'安排重拨 '+n+' 项':'完成 '+(n-flagged)+' 项'+(flagged?' · 优先跟进 '+flagged+' 项':' · 如有异常请点「需跟进」'))+' · 其余不变':(f.dataset.only?'请勾选本次联系的项目。':'不勾选时只登记常规电话。')
}
document.addEventListener('change',e=>{
 const x=e.target;
 if(x.matches('[data-va-extra]')){group=x.value;vaFocus=null;selected=ordered()[0]?.id;render();return}
 if(x.matches('[data-doc-more]')){if(x.value){qhDocTab=x.value;refreshRecords()}return}
 const f=x.closest('#review');if(!f)return;
 if(x.id==='outcome')f.querySelectorAll('[data-va-sync]').forEach(b=>b.checked=false);
 if(x.matches('#outcome,[data-va-sync]'))simpleUpdate(f)
});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-va-all],[data-va-flag]');if(b){
  const f=b.closest('form');
  if(b.hasAttribute('data-va-all')){
   const check=!!f.querySelector('[data-va-sync]:not(:checked)');
   f.querySelectorAll('[data-va-sync]').forEach(x=>x.checked=check)
  }else b.ariaPressed=b.ariaPressed==='true'?'false':'true';
  simpleUpdate(f)
 }
 if(e.target.closest('[data-va-reset]')&&v30TaskDoctorAllowed()){vaFocus=null;render()}
});
function simpleCalls(p){
 return v30TaskList(p).filter(t=>t.state!=='done'&&t.retryAt&&!canContact(t)).sort((a,b)=>a.retryAt.localeCompare(b.retryAt))
}
function simpleQueue(p,k){
 if(k==='projects')return v30TaskList(p).some(canContact);
 const pending=!p.done||v30TaskList(p).some(canContact)||simpleCalls(p).length>0;
 return k==='done'?!pending:pending&&(k==='all'||p.l===Number(k))
}
function simpleQueueRow(p){
 const tasks=v30TaskList(p).filter(canContact),calls=simpleCalls(p);
 const count=tasks.length;
 const label=count?count+' 项可处理':calls.length?'已约跟进':fnStatus(p);
 return '<div class="ql"><b>'+h(p.name)+'</b><span class="code">'+h(code(p))+'</span><span>'+h(label)+'</span></div><div class="ql">'+tag(p.l)+'<span>'+h(count?tasks.map(t=>t.itemTitle).join('、'):calls.length?calls[0].retryAt.replace('T',' '):p.urgent?'医生标记优先':reason(p))+'</span></div>'
}
function simpleFilters(){
 return ['all','done'].map(k=>btn('filter:'+k,(k==='all'?'待处理':'已处理')+' <b>'+list.filter(p=>simpleQueue(p,k)).length+'</b>','chip '+(group===k?'active':''))).join('')+
 '<select aria-label="按待办类型筛选" data-va-extra><option value="all">筛选待办</option>'+[['projects','项目待办'],['0','红色'],['1','黄色'],['2','待核实'],['3','绿色']].map(([k,n])=>v30TaskOptionHTML(k,n+' · '+list.filter(p=>simpleQueue(p,k)).length,String(group))).join('')+'</select>'
}
function simpleTabs(tabs){
 const main=tabs.slice(0,5),extra=tabs.slice(5);
 return main.map(([k,n])=>qhButton('docTab:'+k,k==='visits'?'回访档案':n,qhDocTab===k?'act':'')).join('')+
 '<select data-doc-more aria-label="更多患者功能"><option value="">更多</option>'+extra.map(([k,n])=>v30TaskOptionHTML(k,n,qhDocTab)).join('')+'</select>'
}
