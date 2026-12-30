'use strict';
function usageStepper(max,value,min=1){
 return '<div class="usage-step" role="group" aria-label="当日使用次数">'+
  '<button type="button" aria-label="减少当日使用次数" data-step="-1" '+(value<=min?'disabled':'')+'>−</button>'+
  '<input class="co-units" aria-label="当日使用次数" type="number" name="count" readonly min="'+min+'" max="'+max+'" value="'+value+'">'+
  '<button type="button" aria-label="增加当日使用次数" data-step="1" '+(value>=max?'disabled':'')+'>+</button></div>'
}
function syncStepper(el,max){
 if(max!=null){el.max=max;el.value=Math.min(max,+el.value)}
 const group=el.parentElement;
 group.firstElementChild.disabled=max==null||+el.value<=+el.min;
 group.lastElementChild.disabled=max==null||+el.value>=max;
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-step]');if(!b||b.disabled)return;
 const el=b.parentElement.querySelector('.co-units');if(!el)return;
 el.value=Math.max(+el.min,Math.min(+el.max,+el.value+Number(b.dataset.step)));
 syncStepper(el,+el.max);
 el.dispatchEvent(new Event('input',{bubbles:true}))
});
function itemCourses(p,id){return (p.rec.courses||[]).filter(c=>c.itemId===id)}
function itemTotals(courses){
 const bought=courses.reduce((n,c)=>n+c.purchased,0),used=courses.reduce((n,c)=>n+v30CourseUsed(c),0);
 return {bought,used,left:bought-used}
}
function selectedProjects(p,fd){
 const ids=new Set(fd.getAll('treatmentId').map(Number));
 for(const c of p.rec.courses||[])ids.add(c.itemId);
 const r=p.rec;r.picks={};r.cats=[];
 for(const cat of catalogue){
  const keys=cat.items.filter(i=>ids.has(i.id)).map(i=>i.id);
  if(keys.length){r.cats.push(cat.id);r.picks[cat.id]=keys}
 }
}
function treatmentPicker(p){
 const selected=new Set(p?activeItems(p).map(i=>i.id):[]);
 const quick=comboQuick(),all=allItems().filter(i=>oneAcneChoice(i)||selected.has(i.id));
 const ordered=[...new Set([...all.filter(i=>selected.has(i.id)),...quick,...all])];
 return '<div class="tx-pick"><input type="search" autocomplete="off" placeholder="搜索项目名称或编码" aria-label="搜索治疗项目">'+
 '<div class="tx-selected" aria-live="polite">'+pickSummary(selected)+'</div><div class="tx-list">'+ordered.map(i=>{
  const locked=p&&itemCourses(p,i.id).length;
  return '<label><input type="checkbox" name="treatmentId" value="'+i.id+'" '+(selected.has(i.id)?'checked ':'')+(locked?'disabled':'')+'><span>'+h(i.name)+'</span><small>'+h(i.ht||'')+(locked?' 已购':'')+'</small></label>'
 }).join('')+'<p hidden>没有匹配项目，请换个关键词。</p></div></div>'
}
function pickSummary(ids){
 return '已选 '+ids.size+' 项'+(ids.size?' · '+[...ids].map(id=>h(itemFor(id).name)).join('、'):'')
}
document.addEventListener('input',e=>{
 const root=e.target.closest('.tx-pick');if(!root)return;
 if(e.target.type==='search'){
  const q=e.target.value.trim().toLowerCase();let matches=0;
  for(const row of root.querySelectorAll('.tx-list label')){
   row.hidden=!row.textContent.toLowerCase().includes(q);
   if(!row.hidden)matches++
  }
  root.querySelector('p').hidden=!!matches;root.querySelector('.tx-list').scrollTop=0;
 }else root.querySelector('.tx-selected').innerHTML=pickSummary(new Set([...root.querySelectorAll('input:checked')].map(x=>+x.value)))
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.tx-pick input[type=search]'))e.preventDefault()});
function treatmentPanel(p){
 const editable=v30CourseCanEdit(),courses=p.rec.courses||[],items=activeItems(p),sum=itemTotals(courses);
 const order=new Map();
 for(const c of courses)if(!order.has(c.itemId))order.set(c.itemId,order.size);
 items.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
 const stats=t=>'<span>购买 <b>'+t.bought+'</b> 次</span><span>已用 <b>'+t.used+'</b> 次</span><span>剩余 <b>'+t.left+'</b> 次</span>';
 const head='<div class="rFlex tx-head"><strong>治疗项目 · '+items.length+' 项</strong>'+(editable?callTo('assign','Plus','选择项目','outline'):'')+'</div>';
 const totals=courses.length?'<div class="tx-total"><strong>疗程合计</strong>'+stats(sum)+'</div>':'';
 const rows=items.map(i=>{
  const a=getItem(p,i.id),cs=itemCourses(p,i.id),t=itemTotals(cs);
  const dates=cs.flatMap(c=>c.sessions.filter(s=>!s.voided).map(s=>s.date));
  if(a.date)dates.push(a.date);
  const date=dates.sort().at(-1);
  const usable=cs.reduce((n,c)=>n+usableCount(p,c),0);
  const details=cs.length?stats(t)+(usable<t.left?'<strong>当前可用 '+usable+' 次 · '+h(cs.map(c=>rightState(p,c).label||(c.expires&&c.expires<todayRec?'已到期':c.start>todayRec?'未生效':'')).filter(Boolean).join('、'))+'</strong>':''):'<span>未登记购买次数</span><span>已做 <b>'+a.count+'</b> 次</span>';
  let action='';
  if(editable){
   if(!cs.length)action=btn('editItem:'+i.id,a.mark===1?'编辑记录':'登记治疗','outline');
   else if(cs.length===1&&t.left>0&&!dates.includes(todayRec))action=rightAction(p,cs[0])||qhButton('docTab:courses','查看疗程','outline');
   else action=qhButton('docTab:courses','查看疗程','outline')
  }
  return '<div class="tx-item irow"><div class="tx-name"><b>'+h(i.name)+'</b><small>'+h(date?'最近治疗 '+date:cs.length?'尚未核销':marks[a.mark])+'</small>'+(a.note?'<small>'+h(a.note)+'</small>':'')+'</div><div class="tx-count">'+details+'</div>'+action+'</div>'
 }).join('');
 return head+totals+(rows||'<div class="none">暂无治疗项目</div>')+(editable?'<p class="tx-note">选择项目只关联档案。登记购买次数请用「组合消费」或「疗程管理」。</p>':'')
}
function linkTreatment(p,cat,item){
 const r=p.rec;
 r.picks??={};
 r.picks[cat.id]??=r.cats.includes(cat.id)?patientItems(p,cat).map(i=>i.id):[];
 if(!r.cats.includes(cat.id))r.cats.push(cat.id);
 if(!r.picks[cat.id].includes(item.id))r.picks[cat.id].push(item.id)
}
function normalizeProjects(p){
 const r=p.rec;
 // Older sample profiles included untouched placeholders for other items in each group.
 if(!r.individualPicks&&p.demoFixture==='qh-v23-sample'){
  for(const ids of Object.values(r.picks||{})){
   for(const id of ids.slice(0,3)){
    const a=r.items[id];
    if(a&&[0,2].includes(a.mark)&&!a.note&&!a.count&&!a.date&&!itemCourses(p,id).length)ids.splice(ids.indexOf(id),1)
   }
  }
 }
 r.individualPicks=true;
 for(const c of r.courses||[]){
  const i=itemFor(c.itemId);
  if(i)linkTreatment(p,catalogue.find(cat=>cat.items.includes(i)),i)
 }
 r.cats=r.cats.filter(id=>category(id)&&patientItems(p,category(id)).length)
}
