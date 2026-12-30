'use strict';
// Group existing entitlements for display only. Each purchase retains its own actions.
function courseBrowser(p,patient,renderCard){
 const groups=new Map(),families=new Set();
 for(const c of v30CourseList(p)){
  const name=String(c.title||itemFor(c.itemId)?.name||'未命名项目').trim();
  const family=String(c.group||'').trim();
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(c);
  if(family)families.add(family)
 }
 const courses=v30CourseList(p);
 const hasUnknown=c=>c.sessions?.some(s=>!s.date&&!s.voided);
 const totals=cs=>[cs.reduce((n,c)=>n+Number(c.purchased),0),cs.reduce((n,c)=>n+v30CourseUsed(c),0),cs.reduce((n,c)=>n+v30CourseRemaining(c),0),cs.reduce((n,c)=>n+usableCount(p,c),0)];
 const counts=totals(courses);
 const chip=(title,idx,cs)=>'<button type="button" data-course-project="'+idx+'" aria-pressed="'+(idx===-1)+'"><b>'+h(title)+'</b><small>'+(idx===-1?groups.size+' 个项目':'可用 '+totals(cs)[3]+' 次')+'</small></button>';
 const opts=families.size>1?'<select data-course-family aria-label="按项目大类筛选"><option value="">全部大类</option>'+[...families].map(f=>'<option value="'+h(f)+'">'+h(f)+'</option>').join('')+(courses.some(c=>!c.group)?'<option value="__other">未分类</option>':'')+'</select>':'';
 const orders=comboSummary(p,patient);
 return '<section class="project-courses"><div class="pc-head"><h4>项目分类</h4>'+opts+'<span class="pc-count" aria-live="polite">'+courses.length+' 个疗程</span></div>'+
 '<div class="pc-options" role="group" aria-label="按已购项目筛选">'+chip('全部项目',-1,courses)+[...groups].map(([name,cs],i)=>chip(name,i,cs)).join('')+'</div>'+
 '<div class="pc-stats">'+['购买次数','累计已用','账面剩余','当前可用'].map((label,i)=>'<div>'+label+'<b>'+counts[i]+'</b></div>').join('')+'</div>'+
 '<small class="pc-check" '+(courses.some(hasUnknown)?'':'hidden')+'>含日期待核对的使用记录，次数为暂计。</small>'+
 [...groups].map(([name,cs],i)=>'<div class="pc-set" data-course-set="'+i+'">'+
 (cs.length>1?'<div class="pc-group"><b>'+h(name)+'</b><span>'+cs.length+' 个疗程 · 购 '+totals(cs)[0]+' 次 · 已用 '+totals(cs)[1]+' 次 · 余 '+totals(cs)[2]+' 次</span></div>':'')+
 cs.map(c=>'<div class="pc-entry" data-family="'+h(String(c.group||'').trim()||'__other')+'" data-counts="'+totals([c]).join(',')+'" data-uncertain="'+(hasUnknown(c)?1:0)+'">'+renderCard(c)+'</div>').join('')+'</div>').join('')+
 (orders?'<div class="pc-orders"><h4>组合订单</h4>'+orders+'</div>':'')+'</section>'
}
function courseFilter(root,current){
 const family=root.querySelector('[data-course-family]')?.value||'',chips=[...root.querySelectorAll('[data-course-project]')],sum=[0,0,0,0];
 let count=0,uncertain=false,names=0;
 for(const set of root.querySelectorAll('[data-course-set]')){
  const i=Number(set.dataset.courseSet),entries=[...set.querySelectorAll('.pc-entry')],subtotal=[0,0,0,0];
  let n=0;
  for(const el of entries){
   el.hidden=!!family&&el.dataset.family!==family;
   if(el.hidden)continue;
   n++;el.dataset.counts.split(',').forEach((s,k)=>subtotal[k]+=Number(s))
  }
  const chip=chips[i+1];chip.hidden=!n;
  if(n)names++;
  chip.querySelector('small').textContent='可用 '+subtotal[3]+' 次';
  set.hidden=!n||(current!==-1&&i!==current);
  if(set.hidden)continue;
  const group=set.querySelector('.pc-group');
  if(group){
   group.hidden=n<2;
   group.querySelector('span').textContent=n+' 个疗程 · 购 '+subtotal[0]+' 次 · 已用 '+subtotal[1]+' 次 · 余 '+subtotal[2]+' 次'
  }
  count+=n;uncertain ||= entries.some(x=>!x.hidden&&x.dataset.uncertain==='1');
  subtotal.forEach((s,k)=>sum[k]+=s)
 }
 chips[0].querySelector('small').textContent=names+' 个项目';
 chips.forEach(x=>x.setAttribute('aria-pressed',String(Number(x.dataset.courseProject)===current)));
 root.querySelector('.pc-count').textContent=count+' 个疗程';
 root.querySelectorAll('.pc-stats b').forEach((x,i)=>x.textContent=sum[i]);
 root.querySelector('.pc-check').hidden=!uncertain;
 const orders=root.querySelector('.pc-orders');if(orders)orders.hidden=!!family||current!==-1
}
document.addEventListener('click',e=>{
 const chip=e.target.closest('[data-course-project]');if(!chip)return;
 courseFilter(chip.closest('.project-courses'),Number(chip.dataset.courseProject))
});
document.addEventListener('change',e=>{
 if(e.target.matches('[data-course-family]'))courseFilter(e.target.closest('.project-courses'),-1)
});
