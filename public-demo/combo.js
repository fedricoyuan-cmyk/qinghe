'use strict';
// Reuse the clinic's project IDs so the existing template, timeline and export paths still apply.
function comboInstall(){
 const missing=['水光','针清','刷酸'].filter(name=>!allItems().some(i=>i.name===name));
 if(!missing.length)return;
 let id=1+allItems().reduce((n,i)=>Math.max(i.id,n),0);
 catalogue.push({id:catalogue.length,name:'随访单项',combo:true,items:missing.map(name=>({id:id++,name}))});
}
function comboButton(p,main=false){
 return '<button type="button" '+(main?'id="comboOpen" ':'')+'class="'+(main?'primary':'outline')+'" data-combo-pid="'+p.id+'">'+ic('WalletCards',17)+'组合消费</button>';
}
function comboSummary(p,patient=false){
 const orders=p.rec.orders.filter(o=>o.combo);
 if(!orders.length)return '';
 return orders.map((o,index)=>{
  const courses=v30CourseList(p).filter(c=>c.orderId===o.id);
  const bought=courses.reduce((n,c)=>n+c.purchased,0),used=courses.reduce((n,c)=>n+v30CourseUsed(c),0);
  return '<details class="combo-summary" '+(!index?'open':'')+'><summary>'+h(o.day)+' · 组合消费 #'+o.id+(patient?'':'　'+money(o.amount))+'</summary>'+
   '<strong>购买 '+bought+' 次　已用 '+used+' 次　剩余 '+(bought-used)+' 次</strong>'+
   (netFor(p,o)!==o.amount?'<small>退款后当前可用 '+courses.reduce((n,c)=>n+usableCount(p,c),0)+' 次，账面剩余未扣除退款权益。</small>':'')+
   '<div class="combo-balances">'+courses.map(c=>'<span>'+h(c.title)+' <b>'+v30CourseRemaining(c)+' / '+c.purchased+'</b></span>').join('')+'</div><small>各项目显示剩余次数 / 购买次数</small>'+
   (patient?'':'<small>'+'原单'+h(o.remark)+(netFor(p,o)!==o.amount?' · 存在退款，请核对剩余权益。':'')+'</small>')+'</details>';
 }).join('');
}
function acneItem(i){return !!i&&(['LOCAL-2','LOCAL-3','LOCAL-7'].includes(i.ht)||['清痘','针清','清痘（针清）','清痘＋针清','清痘+针清'].includes(i.name))}
function oneAcneChoice(i){return !acneItem(i)||i.ht==='LOCAL-2'}
function comboQuick(){
 return ['水光','D2-06','LOCAL-2','刷酸','D2-05','D3-06'].map(k=>allItems().find(i=>i.ht===k||i.name===k)).filter(Boolean);
}
function comboChoices(){
 const quick=comboQuick();
 const group=(name,items)=>items.length?'<optgroup label="'+h(name)+'">'+items.map(i=>'<option value="'+i.id+'">'+h(i.name)+'</option>').join('')+'</optgroup>':'';
 return '<option value="">选择项目</option>'+group('常用项目',quick)+catalogue.map(c=>group(c.name,c.items.filter(i=>!quick.includes(i)&&oneAcneChoice(i)))).join('');
}
function comboOpenForm(p){
 if(!v30CourseCanEdit()||p.id!==qhDoctorPatient)return;
 pop('组合消费与项目核销',`<form id="comboForm">
 <div class="co-person"><div><b>${h(p.name)}</b>　${h(code(p))}</div><button class="link" type="button" id="comboSample">填入 5800 元示例</button></div>
 <div id="purchaseFav"></div><div class="co-fields">
 <label>整单实收（元）<input name="amount" required type="number" inputmode="decimal" min="0.01" step="0.01" max="9999999" placeholder="0.00"></label>
 <label>消费及核销日期<input name="day" type="date" required value="${todayRec}" max="${todayRec}"></label>
 <label>流水单号（选填）<input name="sn" maxlength="24" placeholder="留空自动编号"></label>
 <label>统一到期日（选填）<input name="expiry" type="date" min="${todayRec}"></label>
 </div>
 <div class="co-intro">只登记一笔本机收款。未填到期日的项目按次数管理，不设到期限制。</div>
 <div class="co-grid co-labels"><span>治疗项目</span><span>购买次数</span><span>当日使用次数</span><span>剩余</span><span></span></div>
 <div id="comboRows"></div>
 <button class="link" id="comboAdd" type="button">${ic('Plus')}添加项目</button>
 <div class="co-total"><small id="comboHint"></small></div>
 <p class="co-intro">用 − / + 调整当日使用次数，未使用保留 0 次。未启用模板的项目不自动生成回访。请勿再到后台重复入账。</p>
 <div role="alert" class="qh-error" id="comboError"></div>
 <div class="co-actions"><strong id="comboTotal" aria-live="polite"></strong>${btn('close','取消','outline')}<button class="primary" id="comboSave" type="submit">保存并核销</button></div>
 </form>`,'rpop combo-dialog');
 const form=$('#comboForm'),root=$('#comboRows'),fields=form.elements,options=comboChoices();
 const rows=()=>Array.from(root.children);
 function add(item=null,n=1,used=0){
  const row=document.createElement('div');
  row.className='co-grid co-row';
  row.innerHTML='<select aria-label="治疗项目" required>'+options+'</select><label><span>购买次数</span><input aria-label="购买次数" type="number" inputmode="numeric" min="1" max="999" step="1" required value="'+n+'"></label><div class="co-use"><span>当日使用</span>'+usageStepper(n,used,0)+'</div><output></output><button class="square" type="button" aria-label="移除项目">'+ic('X')+'</button><div class="co-plan"></div>';
  if(item)row.querySelector('select').value=item.id;
  row.querySelector('.square').onclick=()=>{row.remove();if(!root.children.length)add();update()};
  root.append(row);return row;
 }
 function read(){
  return rows().map(row=>({item:itemFor(+row.querySelector('select').value),n:Number(row.querySelector('input').value),used:Number(row.querySelector('.co-units').value),row}));
 }
 function update(){
  fields.expiry.min=fields.day.value;$('#comboError').textContent='';
  let bought=0,used=0,missing=[],plans=0;
  for(const x of read()){
   const select=x.row.querySelector('.co-units');
   const valid=Number.isInteger(x.n)&&x.n>0&&x.n<=999,ok=x.item&&valid;
   syncStepper(select,valid?x.n:null);
   x.used=+select.value;
   const tpl=comboVisit(x,fields.day.value);
   x.row.classList.toggle('has-use',!!x.used);
   x.row.querySelector('output').textContent='剩 '+(ok?x.n-Number(x.used):'—');
   if(!ok)continue;
   bought+=x.n;if(!x.used)continue;
   used+=x.used;if(tpl)plans+=tpl.steps.length;else missing.push(x.item.name);
  }
  $('#comboTotal').textContent='共 '+bought+' 次　当日核销 '+used+' 次　剩余 '+(bought-used)+' 次';
  $('#comboHint').textContent=(plans?'匹配 '+plans+' 个模板节点，同日同项自动去重。':'')+(missing.length?'本次不生成回访：'+missing.join('、'):'');
  $('#comboSave').textContent=used?'保存并核销':'保存组合消费';
 }
 add();update();
 wireFavorites($('#purchaseFav'),read,entries=>{
  root.replaceChildren();
  const rows=entries.map(a=>add(itemFor(a.id),a.n,a.used));update();return rows
 },update,fields.day.value);
 form.oninput=update;form.onchange=update;
 $('#comboAdd').onclick=()=>{const row=add();update();row.querySelector('select').focus()};
 $('#comboSample').onclick=()=>{
  if((fields.amount.value||fields.sn.value||fields.expiry.value||read().some(x=>x.item||x.used||x.n!==1))&&!confirm('用示例替换当前未保存的内容？'))return;
  form.reset();root.replaceChildren();fields.amount.value='5800';
  const common=comboQuick();
  [2,2,1,1,3].forEach((n,i)=>add(common[i],n,i>=2?1:0));update()
 };
 form.onsubmit=e=>{
  e.preventDefault();if(!form.isConnected||!v30CourseCanEdit()||p.id!==qhDoctorPatient)return;
  let result;
  try{result=comboSaveOrder(p,read().map(x=>({...x,plan:readVisit(x.row)})),fields.day.value,fields.expiry.value,fields.sn.value.trim(),Math.round(Number(fields.amount.value)*100))}
  catch(err){$('#comboError').textContent=err.message;$('#comboError').scrollIntoView({block:'nearest'});return}
  d.close();qhDocTab='courses';refreshRecords();
  $('.combo-summary')?.scrollIntoView({block:'nearest'});
  toast('已记 1 笔 '+money(result.amount)+'，核销 '+result.used+' 次，剩余 '+result.left+' 次')
 };
}

// Adjust the treatment summary on explicit redemption, correction or reversal only.
function comboHasSession(p,itemId,day){
 if(acneItem(itemFor(itemId))&&v30CourseList(p).some(c=>acneItem(itemFor(c.itemId))&&c.sessions?.some(x=>!x.voided&&x.date===day)))return true;
 return p.rec.courseBase?.[itemId]?.date===day||getItem(p,itemId).date===day||v30CourseList(p).some(c=>c.itemId===itemId&&c.sessions?.some(x=>!x.voided&&x.date===day))
}
function comboSyncItem(p,c,session,previous){
 if(!c.itemId)return;
 const id=c.itemId,old=getItem(p,id);
 const active=v30CourseList(p).filter(x=>x.itemId===id).flatMap(x=>x.sessions.filter(s=>!s.voided));
 const base=(p.rec.courseBase??={})[id]??={count:old.mark===1?old.count||0:0,date:old.date||''};
 const count=base.count+active.reduce((n,s)=>n+courseUnits(s),0);
 const date=[base.date,...active.map(s=>s.date)].filter(Boolean).sort().at(-1)||'';
 p.rec.items[id]={...old,mark:count?1:2,count,date:count?date:''};
}
function comboSaveOrder(p,rows,day,expires,sn,amount){
 if(!v30CourseValidDay(day)||day>todayRec||expires&&(!v30CourseValidDay(expires)||expires<day))throw Error('请核对消费日期与到期日。');
 if(!Number.isSafeInteger(amount)||amount<1||amount>999999900)throw Error('请填写有效的整单实收金额。');
 if(!rows.length||rows.some(x=>!x.item||!Number.isInteger(x.n)||x.n<1||x.n>999))throw Error('请选择项目并填写 1 至 999 的整数次数。');
 if(rows.some(x=>!Number.isInteger(x.used)||x.used<0||x.used>x.n))throw Error("当日使用次数不能超过购买次数。");
 if(rows.filter(x=>acneItem(x.item)).length>1)throw Error('清痘和针清是同一项目，请只选一次。');
 if(new Set(rows.map(x=>x.item.id)).size!==rows.length)throw Error('同一项目请合并填写购买次数，不能重复添加。');
 if(sn&&list.some(t=>t.rec.orders.some(o=>o.sn===sn)))throw Error('流水单号已存在，未重复入账。');
 if(p.rec.orders.some(o=>o.day===day&&o.amount===amount&&!sn))throw Error('已有同日同金额的收款，请先到消费记录核对。若为另一笔，请填写不同的流水单号。');
 const copy=structuredClone(p),r=copy.rec,doctor=v30CourseActor(),at=v30CourseNow(),id=ledgerId;
 const courses=[],used=rows.reduce((n,x)=>n+x.used,0),left=rows.reduce((n,x)=>n+x.n,0)-used;
 const title='组合消费 · '+rows.map(x=>x.item.name+' × '+x.n).join('、');
 const remark='当日核销：'+(rows.filter(x=>x.used).map(x=>x.item.name+' × '+x.used).join('、')||'无');
 for(const {item,n,used:use,plan} of rows){
  const group=catalogue.find(g=>g.items.includes(item)),before=getItem(copy,item.id);
  if(use&&comboHasSession(copy,item.id,day))throw Error(item.name+' 当天已有治疗记录，请核对后再登记，避免重复计次。');
  linkTreatment(copy,group,item);
  if(before.mark!==1)r.items[item.id]={...before,mark:2,count:0,date:''};
  r.comboPrior??={};r.comboPrior[item.id]??=before.date||'';
  const c={id:'C-'+p.id+'-O'+id+'-'+item.id,orderId:id,itemId:item.id,catalogKey:item.ht||'item-'+item.id,title:item.name,group:group.name,purchased:n,start:day,expires,doctor,createdAt:at,sessions:[],edits:[]};
  (r.courses??=[]).push(c);courses.push(c);
  if(use){
   const session=v30CourseRecordSession(c,day,'组合消费 #'+id,doctor,at,todayRec,use);
   session.visitKey='order-'+id;comboSyncItem(copy,c,session);v30TaskOnCourseSession(copy,c,session,plan);
   profileLog(copy,'疗程核销',item.name+' · '+day+' · '+use+' 次 · 组合消费 #'+id)
  }
 }
 r.courses=[...courses,...r.courses.filter(c=>c.orderId!==id)];
 r.orders.unshift({id,amount,day,title,remark,sn,ref:null,combo:true});
 profileLog(copy,'组合消费 #'+id,title+' · '+money(amount)+' · '+remark);
 // Stage all records together. A storage failure must leave the live patient untouched.
 const next=list.map(x=>x.id===p.id?copy:x);
 try{sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId:id+1,oldPolicy}))}
 catch{throw Error('浏览器存储空间不足，整单未保存。请先导出备份。')}
 p.rec=r;ledgerId=id+1;return {amount,used,left};
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-combo-pid]');if(!b||!v30CourseCanEdit())return;
 const p=byId(+b.dataset.comboPid);if(p)comboOpenForm(p)
});

