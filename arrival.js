'use strict';
function arrivalButton(p){
 return '<button class="primary" type="button" data-arrival="'+p.id+'">'+ic('CalendarDays',16)+'本次到店</button>'
}
function arrivalReason(p,c){
 if(!v30CourseRemaining(c))return '次数已用完';
 if(c.start>todayRec)return '尚未生效';
 if(c.expires&&c.expires<todayRec)return '已到期 · '+c.expires;
 if(!usableCount(p,c))return '暂无可用次数，请核对退款与权益';
 if(comboHasSession(p,c.itemId,todayRec))return '今日已登记，请到疗程管理更正';
 return ''
}
function arrivalOpen(p){
 if(!v30CourseCanEdit()||p.id!==qhDoctorPatient)return;
 const all=v30CourseList(p),available=all.filter(c=>!arrivalReason(p,c)),blocked=all.filter(c=>arrivalReason(p,c));
 const lines=available.map(c=>'<div class="ar-row"><div><strong>'+h(c.title)+'</strong><small>'+h(c.orderId?'订单 #'+c.orderId:'生效 '+c.start)+' · 可用 '+usableCount(p,c)+' 次</small></div>'+usageStepper(usableCount(p,c),0)+'<output></output><div class="co-plan"></div></div>').join('');
 pop('本次到店','<form id="arrivalForm"><div class="ar-title"><b>'+h(p.name)+' · '+h(code(p))+'</b><span>'+todayRec+'</span></div><p class="ar-tip">只扣已购次数，不再收费。用 + 选择今天实际完成的项目。</p>'+
 (lines?'<div id="arFav"></div><div id="arRows">'+lines+'</div>':'<div class="none">今天暂无可直接核销的疗程</div>')+
 (blocked.length?'<details class="ar-block" '+(!lines?'open':'')+'><summary>不可直接核销 · '+blocked.length+' 项</summary>'+blocked.map(c=>'<p>'+h(c.title)+' · '+h(arrivalReason(p,c))+'</p>').join('')+'</details>':'')+
 '<div id="arError" role="alert" class="qh-error"></div><div class="co-actions"><strong aria-live="polite" id="arTotal"></strong>'+btn('close','取消','outline')+(lines?'<button type="submit" class="primary" disabled>确认核销</button>':'<button type="button" id="arPurchase" class="primary">组合消费</button>')+'</div></form>','rpop combo-dialog');
 if(!lines){$('#arPurchase').onclick=()=>{d.close();comboOpenForm(p)};return}
 const form=$('#arrivalForm'),rows=Array.from($('#arRows').children).map((row,i)=>({row,c:available[i],input:row.querySelector('.co-units'),item:itemFor(available[i].itemId)}));
 const read=()=>rows.map(x=>({...x,used:+x.input.value,n:usableCount(p,x.c)}));
 function update(){
  $('#arError').textContent='';
  let units=0,projects=0,nodes=0;
  for(const x of read()){
   const tpl=comboVisit(x,todayRec);
   x.row.classList.toggle('ar-active',!!x.used);
   x.row.querySelector('output').textContent='余 '+(x.n-x.used)+' 次';
   if(x.used){units+=x.used;projects++;nodes+=tpl?.steps.length||0;
    if(!x.row.querySelector('.visit-plan'))x.row.querySelector('.co-plan').textContent='未启用方案，本次不生成回访'}
  }
  $('#arTotal').textContent=projects+' 项 · 核销 '+units+' 次 · 回访 '+nodes+' 项';
  form.querySelector('[type=submit]').disabled=!units
 }
 form.oninput=update;form.onchange=update;update();
 wireFavorites($('#arFav'),()=>read().filter(x=>x.used),entries=>{
  const targets=entries.map(a=>{
   const candidates=rows.filter(x=>x.c.itemId===a.id);
   if(candidates.length!==1||+candidates[0].input.max<a.used)throw Error(itemFor(a.id).name+' 无可用次数、余额不足或涉及多笔订单，请手动选取。');
   return candidates[0]
  });
  for(const x of rows){x.input.value=0;syncStepper(x.input,+x.input.max)}
  update();
  targets.forEach((x,i)=>{x.input.value=entries[i].used;syncStepper(x.input,+x.input.max)});
  update();return targets.map(x=>x.row)
 },update,todayRec,true);
 form.onsubmit=e=>{
  e.preventDefault();if(!form.isConnected||!v30CourseCanEdit()||p.id!==qhDoctorPatient)return;
  try{
   const picked=read().filter(x=>x.used);
   if(!picked.length)throw Error('请选择实际使用次数');
   const copy=structuredClone(p),at=v30CourseNow(),doctor=v30CourseActor();const visitKey='arrival-'+v30TaskId();let units=0,plans=0;
   for(const x of picked){
    const c=v30CourseGet(copy,x.c.id);
    if(!c||arrivalReason(copy,c)||x.used>usableCount(copy,c))throw Error(x.c.title+' 请核对可用次数，同一个项目当天只选一笔订单。');
    const plan=readVisit(x.row),session=v30CourseRecordSession(c,todayRec,'本次到店',doctor,at,todayRec,x.used);
    session.visitKey=visitKey;comboSyncItem(copy,c,session);plans+=v30TaskOnCourseSession(copy,c,session,plan);units+=x.used;
   }
   profileLog(copy,'本次到店',todayRec+' · '+picked.map(x=>x.c.title+' × '+x.used).join('、')+' · 未重复收款');
   const next=list.map(x=>x.id===p.id?copy:x);
   try{sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}))}catch{throw Error('存储空间不足，本次未扣减。')}
   p.rec=copy.rec;d.close();qhDocTab='items';refreshRecords();toast('已核销 '+units+' 次，新增 '+plans+' 项回访，未重复收款')
  }catch(err){$('#arError').textContent=err.message;$('#arError').scrollIntoView({block:'nearest'})}
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-arrival]');if(b)arrivalOpen(byId(+b.dataset.arrival))
});
// A favorite holds only reusable item quantities, relative dates and links to physician plans.
function wireFavorites(host,read,apply,update,day,batch=false){
 const doctor=qhDoctor(),bank=qhState.visitFavorites??={},mine=bank[doctor.id]??=[];
 host.innerHTML='<details class="ar-fav"><summary></summary><div class="ar-picks"></div><div class="ar-line"><input type="text" maxlength="24" aria-label="常用组合名称" placeholder="输入组合名称"><button type="button" class="outline">收藏当前组合</button></div><small>只保存项目、次数和回访设置，不保存患者资料和金额。回访问题沿用方案最新版本。</small><div role="status"></div></details>';
 const output=host.querySelector('[role=status]'),name=host.querySelector('input');
 const renderList=()=>{
  host.querySelector('summary').textContent='我的常用组合 · '+mine.length;
  host.querySelector('.ar-picks').innerHTML=mine.map((f,i)=>'<div><button type="button" class="link" data-usefav="'+i+'">'+h(f.title)+' · '+f.items.length+' 项</button><button type="button" data-removefav="'+i+'" aria-label="移除收藏 '+h(f.title)+'">×</button></div>').join('')
 };
 renderList();
 host.querySelector('.ar-line button').onclick=()=>{
  try{
   const title=name.value.trim();if(!title||mine.some(x=>x.title===title))throw Error('请输入不重复的组合名称');
   const seen=new Set(),items=read().map(x=>{
    if(!x.item||!Number.isInteger(x.n)||x.n<1||x.n>999||seen.has(x.item.id))throw Error('请先选择项目、核对次数并合并重复项目');
    seen.add(x.item.id);
    const t=readVisit(x.row);
    return {id:x.item.id,n:batch?x.used:x.n,used:x.used,key:t?.key||'',version:t?.version,days:t?.steps.map(s=>s.offset)}
   });
   if(!items.length)throw Error('先用 + 选择项目');
   mine.push({title,items});qhSave();renderList();name.value='';output.textContent='已收藏 '+title
  }catch(e){output.textContent=e.message}
 };
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-removefav')){
   const i=+b.dataset.removefav;if(confirm('移除收藏「'+mine[i].title+'」？')){mine.splice(i,1);qhSave();renderList();output.textContent='已移除收藏'}return
  }
  if(!b.hasAttribute('data-usefav'))return;
  try{
   const f=mine[+b.dataset.usefav],entries=f.items.map(x=>({...x,used:batch?x.used||1:x.used}));
   if(entries.some(x=>!itemFor(x.id)))throw Error('项目库已变化，请重新选择项目');
   if(read().some(x=>batch?x.used:x.item||x.used)&&!confirm('用收藏替换当前项目及用量？'))return;
   const rows=apply(entries);let changed=false;
   rows.forEach((row,i)=>{
    const a=entries[i],root=row.querySelector('.visit-plan');
    if(!root){if(a.key)changed=true;return}
    if(!a.used||(!a.key&&!a.days&&batch&&!f.items[i].used))return;
    const sel=root.querySelector('select');sel.value=a.key;
    if(sel.selectedIndex<0){sel.value='';changed=true}
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    const t=visitChoice(root);
    if(!t)return;
    if(t.version!==a.version){changed=true;return}
    root.querySelectorAll('input[type=date]').forEach((el,j)=>{
     el.value=v30TaskAddDays(root.dataset.day,a.days[j]);el.dispatchEvent(new Event('input',{bubbles:true}))
    })
   });
   update();output.textContent=changed?'方案已更新或暂停，请逐项核对回访。':'已载入，请核对本次实际用量。';
  }catch(err){output.textContent=err.message}
 }
}
