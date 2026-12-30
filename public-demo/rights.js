'use strict';
// Keep the pre-course clinical summary separate from the course ledger.
function ensureCourseSummary(p){
 const r=p.rec,ids=new Set(v30CourseList(p).map(c=>c.itemId).filter(Boolean));
 r.courseBase??={};
 for(const id of ids){
  const old=getItem(p,id),cs=v30CourseList(p).filter(c=>c.itemId===id);
  if(!r.courseBase[id]){
   const prior=cs.filter(c=>c.orderId).reduce((n,c)=>n+v30CourseUsed(c),0);
   const count=Math.max(0,(old.mark===1?Number(old.count)||0:0)-prior);
   r.courseBase[id]={count,date:count?(r.comboPrior?.[id]??old.date??''):''};
  }
  comboSyncItem(p,cs[0]);
 }
}
function rightState(p,c){
 if(c.verifyExpiry)return {balance:0,label:'有效期待核对，请更正疗程到期日'};
 const balance=v30CourseRemaining(c),o=c.orderId&&p.rec.orders.find(x=>x.id===c.orderId);
 if(!o)return {balance,label:''};
 const net=netFor(p,o);
 if(net===o.amount)return {balance,label:''};
 if(net<=0)return {balance:0,label:'已全额退款，未用权益已停用'};
 const last=c.rightChecks?.at(-1);
 if(!last||last.net!==net)return {balance:0,label:'部分退款，待核对权益',pending:true,net};
 return {balance:Math.max(0,balance-last.removed),label:'部分退款，已核对扣回 '+last.removed+' 次',net};
}
function rightBalance(p,c){return rightState(p,c).balance}
function usableCount(p,c){
 return todayRec<c.start||c.expires&&c.expires<todayRec?0:rightBalance(p,c)
}
function checkRight(p,c,date,n){
 if(n>rightBalance(p,c))throw Error(rightState(p,c).label||'本次核销超出剩余次数');
 if(!date||date<c.start||date>todayRec||c.expires&&date>c.expires)throw Error('请填写有效期内的实际治疗日期')
}
function rightAction(p,c){
 if(!rightBalance(p,c)||c.start>todayRec)return '';
 return v30CourseAction('session',p,c,null,c.expires&&c.expires<todayRec?'补录历史治疗':'核销','primary')
}
function rightInfo(p,c){
 const state=rightState(p,c);
 if(!state.label&&v30CourseRemaining(c)===usableCount(p,c))return '';
 const review=state.net!=null&&v30CourseCanEdit()?'<button type="button" class="outline" data-right="'+h(c.id)+'" data-patient="'+p.id+'">核对退款权益</button>':'';
 return '<div class="hint" style="flex-wrap:wrap"><span>'+h(state.label)+' 当前可用 '+usableCount(p,c)+' 次</span>'+review+'</div>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-right]');if(!b||!v30CourseCanEdit())return;
 const p=byId(+b.dataset.patient),c=v30CourseGet(p,b.dataset.right);if(!c)return;
 const state=rightState(p,c);if(state.net==null)return;
 const max=v30CourseRemaining(c);
 pop('核对退款权益','<form class="qh-form" id="rightCheck"><b>'+h(p.name)+' · '+h(c.title)+' · 组合单 #'+c.orderId+'</b><p>本项目账面剩余 '+max+' 次。请按退款约定核实当前项目保留的次数，不修改原购买记录和实际收费。</p><label>保留剩余次数<input type="number" name="keep" required min="0" max="'+max+'" step="1"></label><label>核对依据<textarea name="reason" maxlength="200" required></textarea></label><p role="alert" class="qh-error"></p><button type="submit" class="primary">确认保留次数</button></form>');
 const form=$('#rightCheck');
 form.onsubmit=ev=>{
  ev.preventDefault();if(!v30CourseCanEdit()||!form.isConnected)return;
  const keep=Number(form.elements.keep.value),reason=form.elements.reason.value.trim();
  if(!reason||!Number.isInteger(keep)||keep<0||keep>max||rightState(p,c).net!==state.net){form.querySelector('p[role=alert]').textContent='请核实次数、退款金额及依据';return}
  (c.rightChecks??=[]).push({keep,reason,removed:max-keep,net:state.net,doctor:v30CourseActor(),at:v30CourseNow()});
  profileLog(p,'核对退款权益',c.title+' · 原单 #'+c.orderId+' · 保留 '+keep+' 次 · '+reason);
  d.close();refreshRecords();toast('已核对本项目保留次数')
 }
});
