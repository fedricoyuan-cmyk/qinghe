'use strict';
function traceRows(p,patient){
 const courses=v30CourseList(p),tasks=p.rec.followTasks||[],lookup=new Map(),byTask=new Map(),byOrder=new Map(),byCourse=new Map();
 for(const c of courses){
  byCourse.set('course:'+c.id,{c});
  for(const s of c.sessions)byCourse.set('course:'+c.id+':'+s.id,{c,s});
  if(c.orderId){if(!byOrder.has(c.orderId))byOrder.set(c.orderId,[]);byOrder.get(c.orderId).push(c)}
 }
 for(const t of tasks){
  for(const ref of [t,...(t.linkedSources||[])]){
   if(!lookup.has(ref.sourceId))lookup.set(ref.sourceId,[]);
   if(!t.suspended)lookup.get(ref.sourceId).push(t)
  }
  (t.events||[]).forEach((event,i)=>byTask.set('task:'+t.id+':'+i,{event,t}))
 }
 const payments=new Map((p.rec.orders||[]).map(o=>['order:'+o.id,o])),out=[];
 for(const e of v30TimelineRows(p,patient)){
  const src=e.sourceId||'',link=byTask.get(src),o=payments.get(src),{c,s}=byCourse.get(src)||{};
  if(link?.event.contactId&&!patient&&p.rec.contactBatches?.some(x=>x.id===link.event.contactId))continue;
  if(e.kind==='treatment'&&src.startsWith('treatment-current:')&&courses.some(x=>x.itemId===Number(e.itemId)&&x.sessions.some(y=>!y.voided&&y.date===e.at.slice(0,10))))continue;
  const row={...e,items:e.itemId?[String(e.itemId)]:[],orders:[],links:[],category:v30TimelineGroup(e.kind),caption:v30TimelineLabels[e.kind]||'记录'};
  if(c){
   row.items=[String(c.itemId)];row.orders=c.orderId?[c.orderId]:[];
   row.title=c.title+' · '+(s?(s.voided?'已作废 ': '核销 ')+courseUnits(s)+' 次':'购买 '+c.purchased+' 次');
   row.caption=s?'治疗':'购入';
   row.detail=(s?.voided?'已返还次数':s?'当前剩余 '+v30CourseRemaining(c)+' 次':'生效 '+c.start+(c.expires?' · 到期 '+c.expires:''));
   if(s&&!s.voided)row.links=lookup.get(src)||[];
   if(s&&!s.date){row.at='';row.title=c.title+' · 暂计使用 '+courseUnits(s)+' 次（待核对）'}
   const provisional=c.sessions.some(x=>!x.date&&!x.voided);
   if(!s?.voided)row.detail=(s?'':row.detail+' · ')+'本疗程共购 '+c.purchased+' 次 · '+(provisional?'暂计':'累计')+'已用 '+v30CourseUsed(c)+' 次 · 当前剩余 '+v30CourseRemaining(c)+' 次';
   if(s&&!s.voided&&!patient&&s.note&&s.date)row.detail+=' · '+s.note;
   if(s&&s.doctor==='未注明')row.actor='操作人未注明';
  }
  if(o){
   const id=o.ref||o.id;row.orders=[id];row.items=(byOrder.get(id)||[]).map(x=>String(x.itemId));
   row.caption=o.ref?'退款':o.source==='file'&&!p.rec.known?'待核费用':'收款';
   row.title=o.title;row.detail=o.ref?'退款单 #'+o.id:netFor(p,o)!==o.amount?'实付净额 '+money(netFor(p,o)):'';
  }
  if(link){
   const {t,event}=link;row.items=[String(t.itemId)];
   row.orders=[...new Set([t,...(t.linkedSources||[])].map(x=>byCourse.get(x.sourceId)?.c.orderId).filter(Boolean))];
   row.title=t.itemTitle+' · '+({created:'生成计划',feedback:'患者反馈',done:'已完成',reply:'医生回复',rescheduled:'改期',retry:'预约重拨',priority:'优先级变更','plan-edited':'修改计划'}[event.kind]||'回访变更');
   row.detail='治疗 '+t.sourceDate+' · '+event.detail;
   if(event.kind==='feedback'){row.category='feedback';row.actor='患者'}
   if(t.suspended)row.detail+=' · 原任务已暂停';else row.links=[t]
  }
  out.push(row)
 }
 if(!patient)for(const x of p.rec.contactBatches||[]){
  const ts=x.taskIds.map(id=>tasks.find(t=>t.id===id)).filter(Boolean);
  out.push({at:x.at,category:'followup',caption:'统一回访',title:x.names.join('、')+' · '+x.result,actor:x.actor,
   detail:x.channel+(x.when?' · '+x.when.replace('T',' '):'')+' · '+x.memo,items:ts.map(t=>String(t.itemId)),orders:[...new Set(ts.flatMap(t=>[t,...(t.linkedSources||[])].map(x=>byCourse.get(x.sourceId)?.c.orderId)).filter(Boolean))],links:ts.filter(t=>!t.suspended)})
 }
 return out.sort((a,b)=>b.at.localeCompare(a.at)||Number(b.caption==='统一回访')-Number(a.caption==='统一回访'))
}
function v30Timeline(p,patient=false){
 const rows=traceRows(p,patient),groups=v30TimelineGroups.filter(([k])=>!patient||k!=='payment'),days=new Map();
 const items=[...new Set(rows.flatMap(r=>r.items))],orders=patient?[]:[...new Set(rows.flatMap(r=>r.orders))];
 for(const r of rows){const day=r.at.slice(0,10);if(!days.has(day))days.set(day,[]);days.get(day).push(r)}
 const itemName=id=>itemFor(+id)?.name||id;
 const eventHtml=r=>{
  const time=r.at.slice(11,16),extra=[v30TimelineFieldText(r.fields),v30TimelinePhotoText(r.photos)].filter(Boolean);
  const refs=patient?'':r.orders.map(n=>'<button type="button" data-tr-order="'+h(n)+'" title="查看关联订单记录">订单 #'+h(n)+'</button>').join('');
  const related=r.links.map(t=>{
   const label=(r.links.length>1?t.itemTitle+' · ':'')+(t.state==='done'?'已完成':!patient&&t.priority?'优先处理':t.state==='feedback'?'已反馈':t.retryAt?'重拨':'计划')+' '+(t.state==='done'?t.completedAt?.slice(0,10)||t.due:t.retryAt?.replace('T',' ')||t.due);
   return v30TaskButtons(patient?'patient-view':'review',label+' ›','link',p.id,t.id)
  }).join('');
  return '<article class="tr-row" data-cat="'+r.category+'" data-projects="'+h(JSON.stringify(r.items.map(itemName)))+'" data-items="'+h(r.items.join(' '))+'" data-orders="'+(patient?'':h(r.orders.join(' ')))+'"><div class="tr-kind">'+h(r.caption)+(time?'<time>'+h(time)+'</time>':'')+'</div><div class="tr-body"><div class="tr-name"><b>'+h(r.title)+'</b>'+(Number.isFinite(r.amountFen)?'<strong>'+h((r.amountFen<0?'−':'')+money(Math.abs(r.amountFen)))+'</strong>':'')+'</div>'+
  (r.detail?'<p>'+h(r.detail)+'</p>':'')+extra.map(s=>'<p>'+h(s)+'</p>').join('')+
  '<div class="tr-meta">'+(r.actor?'<small>'+h(r.actor)+'</small>':'')+refs+related+'</div></div></article>'
 };
 return '<section class="trace"><div class="cf-row"><h3>长期时间轴</h3><button type="button" class="link" data-tr-fold>收起全部</button><b class="tr-count">'+days.size+' 组 · '+rows.length+' 条</b></div>'+
 '<div class="tr-tools"><select aria-label="按项目筛选" data-tr-item><option value="">全部项目</option>'+items.map(id=>v30TaskOptionHTML(id,itemFor(+id)?.name||id,'')).join('')+'</select>'+
 '<select aria-label="按记录类型筛选" data-tr-category>'+groups.map(([k,n])=>v30TaskOptionHTML(k,k==='all'?'全部类型':n,'all')).join('')+'</select>'+
 (orders.length?'<select aria-label="按订单筛选" data-tr-bill><option value="">全部订单</option>'+orders.map(id=>v30TaskOptionHTML(id,'订单 #'+id,'')).join('')+'</select>':'')+
 '<button type="button" class="link" data-tr-reset>重置</button></div>'+
 [...days].map(([day,list])=>'<details open class="tr-day"><summary class="tr-date"><time>'+h(day||'日期待核对')+'</time><b>'+h([...new Set(list.flatMap(r=>r.items.map(itemName)))].join('、'))+'</b><span>'+list.length+' 条</span></summary>'+list.map(eventHtml).join('')+'</details>').join('')+
 '<p class="tr-empty" '+(rows.length?'hidden':'')+'>没有匹配的记录</p></section>'
}
function traceFilter(root){
 const id=root.querySelector('[data-tr-item]').value,kind=root.querySelector('[data-tr-category]').value,bill=root.querySelector('[data-tr-bill]')?.value;
 let total=0,days=0;
 for(const group of root.querySelectorAll('.tr-day')){
  let count=0;const names=new Set();
  for(const x of group.querySelectorAll('.tr-row')){
   x.hidden=!!((kind!=='all'&&kind!==x.dataset.cat)||(id&&!x.dataset.items.split(' ').includes(id))||(bill&&!x.dataset.orders.split(' ').includes(bill)));
   if(!x.hidden){count++;JSON.parse(x.dataset.projects).forEach(n=>names.add(n))}
  }
  group.hidden=!count;group.open=true;group.querySelector('.tr-date b').textContent=[...names].join('、');if(count)days++;
  group.querySelector('.tr-date span').textContent=count+' 条';total+=count
 }
 root.querySelector('[data-tr-fold]').textContent='收起全部';root.querySelector('.tr-empty').hidden=!!total;
 root.querySelector('.tr-count').textContent=days+' 组 · '+total+' 条'
}
document.addEventListener('change',e=>{if(e.target.closest('.tr-tools'))traceFilter(e.target.closest('.trace'))});
document.addEventListener('click',e=>{
 const fold=e.target.closest('[data-tr-fold]');
 if(fold){
  const days=[...fold.closest('.trace').querySelectorAll('.tr-day:not([hidden])')],open=!days.some(d=>d.open);
  days.forEach(d=>d.open=open);fold.textContent=open?'收起全部':'展开全部';return
 }
 const b=e.target.closest('[data-tr-reset],[data-tr-order]');if(!b)return;
 const root=b.closest('.trace');root.querySelectorAll('.tr-tools select').forEach(x=>x.selectedIndex=0);
 if(b.dataset.trOrder)root.querySelector('[data-tr-bill]').value=b.dataset.trOrder;
 traceFilter(root);root.scrollIntoView({block:'start'})
});

document.addEventListener('toggle',e=>{
 if(!e.target.matches('.tr-day'))return;
 const root=e.target.closest('.trace');if(root)root.querySelector('[data-tr-fold]').textContent=root.querySelector('.tr-day[open]:not([hidden])')?'收起全部':'展开全部'
},true);
