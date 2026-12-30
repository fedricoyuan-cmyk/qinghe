'use strict';
function verifyPending(p){
 const r=p.rec,src=r.register,entries=[];
 if(!src)return entries;
 const add=x=>{if(!r.checkedImport?.[x.id])entries.push(x)};
 const issues=src.issues||[],dates=new Set(),cs=v30CourseList(p).filter(c=>c.id.startsWith('X-'+src.row+'-'));
 for(const c of cs){
  const spec=src.specs.find(x=>x.title===c.title);
  (spec?.visits||[]).forEach((row,i)=>{
   const s=c.sessions.find(x=>x.id===c.id+'-'+i);if(!s||s.voided)return;
   const short=/^\d{1,2}[.\/]\d{1,2}(?![\d.\/])/.test(row.note||'');
   if(row.date&&!short&&!row.assumed)return;
   const n=row.column||src.source.indexOf(row.note)+1;
   dates.add(n);
   add({id:'day:'+s.id,type:'day',cid:c.id,sid:s.id,title:c.title+' · 第 '+(i+1)+' 次治疗日期',value:s.date||'',min:c.start,max:c.expires&&c.expires<todayRec?c.expires:todayRec,reason:s.date?'请确认日期和年份':'请按实际治疗记录补填'})
  })
 }
 const order=r.orders.find(o=>o.source==='file'&&!o.ref);
 if(order&&!r.known)add({id:'fee:'+order.id,type:'fee',oid:order.id,title:'消费金额（元）',value:String(order.amount/100),reason:'原订单 #'+order.id+' · '+order.day});
 if(cs.some(c=>c.verifyExpiry))add({id:'expiry',type:'expiry',title:'疗程有效期至',value:'',min:src.day,reason:'适用于本次登记中有效期待核的疗程'});
 issues.forEach((title,i)=>{
  if(title.startsWith('有效期待核对')||title.includes('按后续序号暂计'))return;
  const m=title.match(/^第 (\d+) 次治疗(日期缺失或异常|年份按开单年暂记)/);
  if(m&&dates.has(+m[1]))return;
  if(title.startsWith('电话栏'))add({id:'phone',type:'phone',title:'核实联系电话后填尾号',value:r.tail||'',reason:'原表格式异常，仅记录后四位'});
  else add({id:'issue:'+i,type:'note',title,value:'',reason:'请核对原表，确认当前记录无误后勾选'})
 });
 return entries
}
function verifyBadge(p){
 const n=verifyPending(p).length;
 return n?'<span class="verify-badge" tabindex="0" role="button" aria-label="核对'+h(p.name)+'的 '+n+' 项资料" data-verify="'+p.id+'">待核对 '+n+' 项 ›</span> ':''
}
function verifyHistory(p){
 const logs=p.rec.verificationLog||[];
 if(!logs.length)return '';
 return '<details class="vr-log"><summary>核实记录 · '+logs.length+' 次</summary>'+logs.map(x=>'<p><b>'+h(x.actor)+'</b>　'+h(x.at)+'</p>'+x.changes.map(t=>'<div>'+h(t)+'</div>').join('')).join('')+'</details>'
}
function verifyField(x,i){
 const type=x.type==='day'||x.type==='expiry'?'date':x.type==='fee'?'number':'text';
 const attr=type==='date'?'min="'+h(x.min)+'" '+(x.max?'max="'+h(x.max)+'"':''):type==='number'?'min="0" max="9999999" step="0.01"':'maxlength="4" inputmode="numeric" pattern="[0-9]{4}"';
 return '<section class="vr-line" data-index="'+i+'"><div class="vr-heading"><label for="vr-input'+i+'">'+h(x.title)+'</label><label class="vr-check"><input type="checkbox" data-ok><span>待确认</span></label></div>'+
 (x.type==='note'?'':'<input id="vr-input'+i+'" data-value type="'+type+'" '+attr+' value="'+h(x.value)+'">')+
 '<small>'+h(x.reason)+'</small></section>'
}
function verifyOpen(p){
 if(!p||!(v30TaskDoctorAllowed()||qhRole==='data'))return;
 const rows=verifyPending(p);if(!rows.length)return;
 const role=qhRole,actor=role==='doctor'?qhDoctor().name:'',r=p.rec;
 const more=rows.some(x=>x.type==='fee')&&r.orders.length>1;
 pop('核实患者资料','<form id="verifyForm"><div class="vr-name"><b>'+h(p.name)+'</b>　'+h(code(p))+' · '+rows.length+' 项待核对</div>'+
 '<p>新填写的内容自动勾选。预填值请勾选确认，未选项保留提醒。</p>'+
 rows.map(verifyField).join('')+
 (more?'<details open class="vr-log"><summary>确认金额前请核对全部流水</summary>'+r.orders.map(o=>'<div>'+h(o.day)+' #'+h(o.id)+'　'+h(o.title)+'　'+h(money(o.amount))+'</div>').join('')+'</details>':'')+
 (rows.some(x=>x.type==='fee')?'<small>确认金额后，已登记流水将纳入消费排名和服务分级。原表内容保留备查。</small>':'')+
 '<details class="vr-log"><summary>查看原表记录</summary><p>'+h(r.register.raw)+' · '+h(r.register.fee)+' 元</p>'+r.register.source.map(s=>'<div>'+h(s)+'</div>').join('')+'</details>'+verifyHistory(p)+
 '<label class="vr-person">核实人<input id="vrActor" value="'+h(actor)+'" '+(actor?'readonly':'required')+' maxlength="30" placeholder="填写实际核实人姓名"></label>'+
 '<small>当前标签页暂存，关闭前请导出备份。</small><div class="vr-footer"><div role="alert"></div><button type="submit" class="primary wide">保存并完成核实</button></div></form>','rpop vr-dialog');
 const form=$('#verifyForm'),lines=[...form.querySelectorAll('.vr-line')],error=form.querySelector('[role=alert]');
 const checked=()=>lines.filter(el=>el.querySelector('[data-ok]').checked);
 function refresh(){
  error.textContent='';
  for(const el of lines)el.querySelector('.vr-check span').textContent=el.querySelector('[data-ok]').checked?'已选':'待确认';
  const n=checked().length;
  for(const el of lines){
   const field=el.querySelector('[data-value]');
   if(field)field.required=el.querySelector('[data-ok]').checked
  }
  form.querySelector('[type=submit]').textContent=n&&n<rows.length?'保存已核实的 '+n+' 项':'保存并完成核实'
 }
 form.oninput=e=>{
  if(e.target.matches('[data-value]'))e.target.closest('.vr-line').querySelector('[data-ok]').checked=!!e.target.value;
  refresh()
 };
 form.onchange=refresh;
 form.onsubmit=e=>{
  e.preventDefault();if(!form.isConnected||role!==qhRole||byId(p.id)!==p||r!==p.rec)return;
  try{
   const name=actor||$('#vrActor').value.trim(),at=v30TaskNow();
   if(!name)throw Error('请填写核实人姓名');
   if(!checked().length)throw Error('请填写或勾选至少一项已核实的资料');
   const copy=structuredClone(p),rec=copy.rec,changes=[];
   for(const el of checked()){
    const x=rows[+el.dataset.index],v=el.querySelector('[data-value]')?.value.trim()||'';
    if(x.type!=='note'&&!v)throw Error('请填写'+x.title);
    if(x.type==='day'){
     const c=v30CourseGet(copy,x.cid),s=v30CourseSessionGet(c,x.sid);
     if(v!==s.date){
      const old=v30CourseCorrectSession(c,s,v,s.note,'核实登记表',name,at);
      v30TaskOnCourseCorrection(copy,c,s,old)
     }
    }else if(x.type==='expiry'){
     for(const c of v30CourseList(copy))if(c.verifyExpiry&&c.id.startsWith('X-'+rec.register.row+'-'))v30CourseAmend(c,{...c,expires:v},'核实登记表有效期',name,at)
    }else if(x.type==='fee'){
     if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error('金额请填写非负数字，最多两位小数');
     const o=rec.orders.find(o=>o.id===x.oid),amount=Math.round(Number(v)*100);
     if(amount<o.amount-netFor(copy,o))throw Error('核实金额不能低于已退金额');
     o.amount=amount;o.remark='原表费用 '+rec.register.fee+' 元 · 已核实 '+money(amount);rec.known=true
    }else if(x.type==='phone'){
     if(!/^\d{4}$/.test(v))throw Error('请填写电话号码后四位');
     rec.tail=v
    }
    const fmt=y=>x.type==='fee'?money(Math.round(Number(y)*100)):y;
    const change=x.title+' · '+(x.type==='note'?'已确认':(x.value&&x.value!==v?fmt(x.value)+' → ':'')+fmt(v));
    changes.push(change);(rec.checkedImport??={})[x.id]={actor:name,at,before:x.value,after:v}
   }
   for(const el of checked()){
    const x=rows[+el.dataset.index];if(x.type!=='day')continue;
    const c=v30CourseGet(copy,x.cid),series=c.sessions.filter(s=>!s.voided&&s.date&&s.id.startsWith(c.id+'-'));
    const i=series.findIndex(s=>s.id===x.sid);
    if(i>=0&&(series[i-1]?.date>series[i].date||series[i+1]?.date<series[i].date))throw Error(x.title+'与前后治疗顺序不符，请核对。')
   }
   ensureCourseSummary(copy);
   (rec.verificationLog??=[]).unshift({actor:name,at,changes});
   rec.log.unshift({title:'核实登记资料',time:at,by:name,descr:changes.join('；')});
   const next=list.map(a=>a===p?copy:a);
   try{sessionStorage.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}))}catch{throw Error('暂存空间不足，本次未保存。')}
   p.rec=rec;
   const left=verifyPending(p).length;
   d.close();
   if(role==='doctor'&&section==='docPatients')qhRefreshDocResults();
   else if(role==='data'&&section==='records')previewFilter();
   else render();
   toast(left?'已保存 '+changes.length+' 项，剩余 '+left+' 项待核对':'全部核实完成')
  }catch(err){error.textContent=err.message}
 };
 d.scrollTop=0;d.querySelector('.panel').scrollTop=0
}
for(const type of ['click','keydown'])document.addEventListener(type,e=>{
 const b=e.target.closest('[data-verify]');if(!b||type==='keydown'&&!['Enter',' '].includes(e.key))return;
 e.preventDefault();e.stopImmediatePropagation();verifyOpen(byId(Number(b.dataset.verify)))
},true)

