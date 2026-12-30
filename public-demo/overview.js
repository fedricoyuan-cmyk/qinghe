'use strict';
function dailyOverview(){
 const groups=['今日待回访','逾期未回访','患者新反馈','30 天内到期','仅剩一次'].map(title=>({title,rows:[]}));
 for(const p of list){
  for(const t of v30TaskList(p)){
   if(t.state==='done')continue;
   const day=(t.retryAt||t.due).slice(0,10),k=t.state==='feedback'?2:day===todayRec?0:day<todayRec?1:-1;
   if(k>=0)groups[k].rows.push({p,tab:'v30plan',text:t.itemTitle+' · '+v30TaskDue(t)})
  }
  for(const c of v30CourseList(p)){
   const n=usableCount(p,c);if(!n)continue;
   const row={p,tab:'courses',text:c.title+' · 余 '+n+' 次'+(c.expires?' · '+c.expires:'')};
   if(c.expires&&c.expires<=v30TaskAddDays(todayRec,30))groups[3].rows.push(row);
   if(n===1)groups[4].rows.push(row)
  }
 }
 return '<section class="box qh-pane watch"><h2>工作提醒</h2><div class="watch-grid">'+groups.map(g=>'<details name="work-alerts"><summary>'+g.title+'<b>'+g.rows.length+'</b></summary><div>'+(g.rows.map(({p,tab,text})=>'<button type="button" data-watch="'+p.id+'" data-tab="'+tab+'">'+h(p.name)+' · '+h(text)+'</button>').join('')||'暂无提醒')+'</div></details>').join('')+'</div></section>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-watch]');if(!b||!v30CourseCanEdit())return;
 qhDocSearch='';qhDocFilter='all';qhSelectDoc(byId(+b.dataset.watch));qhDocTab=b.dataset.tab;section='docPatients';render();$('.recordBody')?.scrollIntoView()
});
function visitHistory(p,patient){
 const days=new Map(),entry=day=>{
  if(!days.has(day))days.set(day,{lines:[],fees:[],plans:new Set()});return days.get(day)
 };
 for(const c of v30CourseList(p))for(const s of c.sessions||[])if(!s.voided&&s.date)entry(s.date).lines.push(c.title+' × '+courseUnits(s)+' · '+s.doctor+' · 当前可用 '+usableCount(p,c)+' 次');
 for(const i of activeItems(p)){
  const x=getItem(p,i.id);if(x.mark===1&&x.date&&!itemCourses(p,i.id).some(c=>c.sessions.some(s=>!s.voided&&s.date===x.date)))entry(x.date).lines.push(i.name+' · 最近登记 · 累计 '+x.count+' 次')
 }
 if(!patient)for(const o of p.rec.orders)entry(o.day).fees.push((o.ref?'退款 ':'收款 ')+money(Math.abs(o.amount))+' #'+o.id);
 for(const t of v30TaskList(p))if(t.state!=='done'&&days.has(t.sourceDate))entry(t.sourceDate).plans.add(t.itemTitle+' · '+v30TaskDue(t));
 if(!days.size)return '';
 return '<details class="visit-log"><summary>到店记录 · '+days.size+' 个日期</summary>'+[...days.keys()].sort().reverse().map(date=>{
  const x=entry(date);return '<article><b>'+h(date)+'</b>'+[...x.fees,...x.lines,...Array.from(x.plans,s=>'回访 '+s)].map(s=>'<p>'+h(s)+'</p>').join('')+'</article>'
 }).join('')+'</details>'
}
