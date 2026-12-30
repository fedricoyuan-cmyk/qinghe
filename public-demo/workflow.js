'use strict';
// This file runs in the website and in the verified, local-only archive view.
function installClinicWorkflow(){
 const store=typeof skinStore==='undefined'?sessionStorage:skinStore;
 const productName=t=>String(t||'').replace(/(?:肽和|太活|冭活)?泡泡/g,'冭活泡泡');
 const water=t=>/冭活泡泡|(?:^|[+＋])泡泡$|水光|嗨体|玻玻|玻波|三文鱼|胶原|润致|缇透|剔透/.test(t);
 const idWater=k=>k==='LOCAL-8'||/^D3-0[3-9]$/.test(k);
 for(const row of htData){
  if(idWater(row.key))row.group='水光类';
  else if(row.group==='水光除皱类')row.group='除皱类';
  if(row.key==='LOCAL-8')Object.assign(row,{name:'冭活泡泡',title:'冭活泡泡',rawName:'冭活泡泡',alias:'泡泡 冭活泡泡 太活泡泡 肽和泡泡',note:'水光类，按支登记，历史价格保留原记录。'});
 }
 htGroups.splice(0,htGroups.length,...new Set(htData.map(x=>x.group)));
 const previousInstall=installHT;
 installHT=function(){
  for(const c of catalogue){
   if(c.htGroup==='水光产品')c.htGroup=c.name='水光类';
   if(c.htGroup==='水光除皱类')c.htGroup=c.name='除皱类';
  }
  previousInstall();
  const target=catalogue.find(c=>c.htGroup==='水光类');
  for(const c of catalogue){
   for(const item of c.items.slice()){
    if(item.ht==='LOCAL-8'||/^(?:肽和|太活|冭活)?泡泡$/.test(item.name))item.name='冭活泡泡';
    if(!target||target===c||(!idWater(item.ht)&&item.name!=='冭活泡泡'))continue;
    c.items.splice(c.items.indexOf(item),1);
    target.items.push(item);
    for(const p of list){
     if(!p.rec?.cats?.includes(c.id))continue;
     const picks=p.rec.picks?.[c.id];
     if(picks?!picks.includes(item.id):!p.rec.items[item.id])continue;
     if(picks)p.rec.picks[c.id]=picks.filter(n=>n!==item.id);
     linkTreatment(p,target,item);
    }
   }
  }
 };
 const normalize=normalizeProjects;
 normalizeProjects=function(p){
  normalize(p);
  for(const c of p.rec.courses||[]){
   c.title=productName(c.title);
   if(idWater(c.catalogKey)||water(c.title))c.group='水光类';
   else if(c.group==='水光除皱类')c.group='除皱类';
  }
 };
 const priorChoices=comboChoices;
 comboChoices=function(){
  const sel=document.createElement('select');sel.innerHTML=priorChoices();
  const has=new Set();
  for(const op of [...sel.options]){
   const i=itemFor(+op.value);if(!i)continue;
   if(i.name==='冭活泡泡'&&has.has(i.name))op.remove();
   has.add(i.name);
  }
  return sel.innerHTML;
 };
 const css=document.createElement('style');
 css.textContent='.wk-line,.wk-days,.wk-picks{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.wk-line{justify-content:space-between;margin:12px 0}.wk-days{background:#edf7f3;border-radius:12px;padding:12px;margin:12px 0}.wk-days button,.wk-picks button{border:1px solid #c8ded7;color:#095f53;background:white;border-radius:9px;font-size:14px;min-height:36px;padding:7px 11px}.wk-days button.sel,.wk-picks button.sel{background:#08766b;color:white}.wk-days input[type=date]{width:auto;max-width:100%;margin:0}.wk-days small,.wk-note{font-size:14px;color:#516d66}.wk-days small{width:100%}.wk-picks{max-height:165px;overflow:auto;padding:3px 0 8px}.wk-line input{flex:1;min-width:135px;margin:0}.wk-more{cursor:pointer;color:#076858;font-weight:600}.wk-stats{font-size:14px;color:#12685c;font-weight:600;margin:6px 0}.wk-row .co-plan{grid-column:1/-1}.wk-row .co-plan:empty{display:none}.wk-row:not(.ar-active) .co-plan{display:none}#arrivalForm .ar-active{background:#edf8f4}#arrivalForm .wk-row{padding:10px 6px}#careForm .cf-group{padding:10px 12px;margin:9px 0}#careForm .cf-top{margin:0;flex-wrap:wrap}#careForm .cf-top b{font-size:14px}#careForm .cf-group details{margin-top:6px}#careForm .cf-group summary{color:#08766b;cursor:pointer;font-size:14px}#careForm .cf-group:has(.cf-use:not(:checked)) details{display:none}#careForm .cf-group .cf-choice:only-child{max-width:100%}#careForm .co-actions,#arrivalForm .co-actions{position:sticky;bottom:0;z-index:2;background:white;padding:12px 0;margin-top:14px}#careForm .wk-days{position:relative}.wk-owner{font-weight:600}.wk-picks:empty{display:none}@media(max-width:520px){.wk-days button,.wk-picks button{padding:7px 9px}.wk-days{gap:6px}.wk-line input{width:100%;flex-basis:100%}.wk-row output{font-size:14px}.wk-days input[type=date]{font-size:16px}}';
 document.head.appendChild(css);
 function dayBar(arrival){
  return '<div class="wk-days"><b>'+(arrival?'回访安排':'统一首访')+'</b>'+(arrival?'<button type="button" data-wk="auto" class="sel">按方案</button>':'')+
  [[0,'今天'],[1,'明天'],[3,'3天后'],[7,'7天后']].map(([n,l])=>'<button type="button" data-wk="'+n+'">'+l+'</button>').join('')+
  '<input aria-label="自选回访日期" type="date" min="'+todayRec+'" max="'+v30TaskAddDays(todayRec,730)+'" id="wkDate">'+(arrival?'<button type="button" data-wk="off">不回访</button>':'')+
  '<small>'+(arrival?'按方案沿用医生默认设置。选日期可为今天选中的项目各安排一次回访。':'选日期可统一调整已勾选项目的首次回访，后续安排保留。')+'</small></div>'
 }
 function wireDay(f,apply){
  const bar=f.querySelector('.wk-days'),input=bar.querySelector('input');
  function run(k,day){
   for(const b of bar.querySelectorAll('button'))b.classList.toggle('sel',b.dataset.wk===k);
   input.value=day;apply(day||k);
  }
  bar.onclick=e=>{const k=e.target.closest('[data-wk]')?.dataset.wk;if(k!=null)run(k,/^\d+$/.test(k)?v30TaskAddDays(todayRec,+k):'')};
  input.onchange=()=>{if(input.value&&input.checkValidity())run('custom',input.value);else if(!input.value&&bar.querySelector('[data-wk=auto]'))run('auto','')};
 }
 const oldCare=careOpen;
 careButton=p=>'<button type="button" class="primary" data-care="'+p.id+'">'+ic('CalendarDays',17)+'设置回访</button>';
 careOpen=function(p){
  oldCare(p);
  const f=$('#careForm');if(!f)return;
  const blocks=[...f.querySelectorAll('.cf-group')];if(!blocks.length)return;
  f.querySelector('.cf-facts')?.remove();
  for(const el of f.querySelectorAll('p.cf-context'))if(el.textContent.startsWith('以下为自动草稿'))el.remove();
  const ok=f.querySelector('#cf-ok');ok.required=false;ok.closest('label').hidden=true;ok.closest('label').style.display='none';
  const owner=f.querySelector('#cf-owner');owner.closest('label').classList.add('wk-owner');
  blocks[0].insertAdjacentHTML('beforebegin',dayBar(false));
  for(const b of blocks){
   const detail=document.createElement('details'),summary=document.createElement('summary');
   detail.append(summary,b.querySelector('fieldset'));b.append(detail);
   if(b.querySelector('.cf-choice').options.length===1)b.querySelector('.cf-choice').closest('label').hidden=true;
  }
  function describe(){
   let n=0;
   for(const b of blocks){
    const lines=[...b.querySelectorAll('.cf-node')];
    if(b.querySelector('.cf-use').checked)n+=lines.length;
    b.querySelector('summary').textContent=lines.map(x=>(x.querySelector('.cf-day').value||'请选择日期')+' · '+x.querySelector('.cf-method').selectedOptions[0].textContent).join('，')+'　编辑';
   }
   f.querySelector('button[type=submit]').textContent=n?'确认生成 '+n+' 项回访':'保存无需回访';
  }
  wireDay(f,day=>{
   if(!day)return;
   for(const b of blocks)if(b.querySelector('.cf-use').checked){
    const date=b.querySelector('.cf-day');date.value=day;date.dispatchEvent(new Event('input',{bubbles:true}));
   }
   describe()
  });
  f.addEventListener('input',describe);f.addEventListener('change',describe);f.addEventListener('click',()=>queueMicrotask(describe));
  f.addEventListener('invalid',e=>{const panel=e.target.closest('details');if(panel)panel.open=true},true);
  f.addEventListener('submit',()=>{for(const b of blocks)if(b.querySelector('.cf-use').checked&&[...b.querySelectorAll('textarea')].some(x=>!x.value.trim()))b.querySelector('details').open=true},true);
  describe()
 };


 const oldVisits=treatmentVisits;
 treatmentVisits=function(p){
  const out=oldVisits(p);
  for(const row of p.rec.walkins||[]){
   for(const v of out.visits)if(v.day===row.day&&!v.key)v.lines=v.lines.filter(l=>l.itemId!==row.itemId||l.count!=null);
   let v=out.visits.find(v=>v.key===row.key);
   if(!v){v={day:row.day,key:row.key,lines:[],orders:new Set(),tasks:new Set(),doctors:new Set()};out.visits.push(v)}
   v.lines.push({itemId:row.itemId,name:row.name,count:row.count});v.doctors.add(row.doctor);
   for(const t of v30TaskList(p))if(!t.retired&&t.itemId===row.itemId&&t.sourceDate===row.day)v.tasks.add(t)
  }
  out.visits=out.visits.filter(x=>x.lines.length).sort((a,b)=>b.day.localeCompare(a.day));
  return out
 };
 arrivalButton=p=>'<button class="primary" type="button" data-arrival="'+p.id+'">'+ic('CalendarDays',16)+'今日到店</button>';
 function itemKey(i){
  if(acneItem(i))return '清痘';
  const t=productName(i.name).replace(/ · .*$/,'').trim();
  if(i.ht==='LOCAL-6')return '美颜针';
  if(i.ht==='D3-06')return '嗨体2.5';
  if(i.ht==='D3-05')return '嗨体1.5';
  if(i.ht==='D2-19')return '黄金微针';
  if(t==='舒敏之星')return '舒敏';
  if(t==='强脉冲超光子全面部嫩肤')return '光子';
  if(t==='红蓝光/红黄光')return '红蓝光';
  return t.replace(/（支）$/,'')
 }
 arrivalOpen=function(p){
  if(!v30CourseCanEdit()||p.id!==qhDoctorPatient)return;
  const courses=v30CourseList(p),usable=courses.filter(c=>!arrivalReason(p,c)),blocked=courses.filter(c=>arrivalReason(p,c));
  const done=new Set(activeItems(p).filter(i=>getItem(p,i.id).date===todayRec&&getItem(p,i.id).mark===1).map(itemKey));
  const availKeys=new Set(usable.map(c=>itemFor(c.itemId)).filter(Boolean).map(itemKey));
  const options=new Map();
  const favs=['LOCAL-8','D2-10','LOCAL-4','LOCAL-5','D2-19'].map(k=>allItems().find(i=>i.ht===k)).filter(Boolean);
  for(const i of [...activeItems(p),...favs,...comboQuick(),...allItems()]){
   const k=itemKey(i);
   if(!done.has(k)&&!availKeys.has(k)&&!options.has(k))options.set(k,i)
  }
  pop('今日到店','<form id="arrivalForm"><div class="ar-title"><b>'+h(p.name)+' · '+h(code(p))+'</b><span>'+todayRec+'</span></div>'+
   '<p class="ar-tip">选择本次实际完成的项目。有可用疗程时按次数核销，其他项目只记治疗。</p>'+
   '<div id="arFav"></div><div id="arRows"></div><div class="wk-line"><b>'+(usable.length?'其他项目':'选择项目')+'</b><input type="search" placeholder="输入项目名称" aria-label="查找项目" id="wkQuery"></div>'+
   '<div class="wk-picks"></div><button type="button" class="link" id="wkAll">展开全部项目</button>'+
   (blocked.length?'<details class="ar-block"><summary>不可核销 · '+blocked.length+' 项</summary>'+blocked.map(c=>'<p>'+h(c.title)+' · '+h(arrivalReason(p,c))+'</p>').join('')+'</details>':'')+
   dayBar(true)+'<div id="arError" class="qh-error" role="alert"></div><div class="co-actions"><strong id="arTotal" aria-live="polite"></strong>'+btn('close','取消','outline')+'<button class="primary" type="submit" disabled>保存到店</button></div></form>','rpop combo-dialog');
  const form=$('#arrivalForm'),rows=[],panel=$('#arRows'),chips=form.querySelector('.wk-picks'),search=$('#wkQuery'),more=$('#wkAll');
  let mode='auto',expanded=false;
  form.onkeydown=e=>{if(e.target===search&&e.key==='Enter'){e.preventDefault();if(chips.children.length===1)chips.querySelector('button')?.click()}};
  function add(item,c=null){
   const row=document.createElement('div'),max=c?usableCount(p,c):999;
   row.className='ar-row wk-row';
   row.innerHTML='<div><strong>'+h(c?.title||item.name)+'</strong><small>'+h(c?'可用 '+max+' 次 · '+(c.expires?'到期 '+c.expires:'生效 '+c.start):'本次登记')+'</small></div>'+usageStepper(max,c?0:1,0)+'<output></output><div class="co-plan"></div>';
   panel.appendChild(row);
   const entry={row,item,c,n:max,input:row.querySelector('.co-units')};rows.push(entry);return entry
  }
  usable.forEach(c=>{const i=itemFor(c.itemId);if(i)add(i,c)});
  const read=()=>rows.map(x=>({...x,used:Number(x.input.value)}));
  const chosen=()=>read().filter(x=>x.used);
  function picks(){
   const word=productName(search.value).toLowerCase().trim();
   const matches=[...options].filter(([k,i])=>(k+' '+i.name+(k==='清痘'?' 针清':'')).toLowerCase().includes(word));
   more.hidden=!!word||matches.length<=10;more.textContent=expanded?'收起项目':'展开全部项目';
   chips.innerHTML=matches.slice(0,word||expanded?matches.length:10).map(([k,i])=>'<button type="button" data-add-item="'+i.id+'" class="'+(rows.some(x=>x.item===i&&+x.input.value>0)?'sel':'')+'">'+h(k==='清痘'?'清痘（针清）':k.length<10?k:i.name)+'</button>').join('')||(word?'<span class="wk-note">没有可新增的匹配项，请核对已购疗程或今日记录。</span>':'')
  }
  function update(){
   $('#arError').textContent='';let total=0,nodes=0;
   for(const x of read()){
    const box=x.row.querySelector('.co-plan');
    x.row.classList.toggle('ar-active',!!x.used);
    x.row.querySelector('output').textContent=x.c?'余 '+(x.n-x.used)+' 次':x.used+' 次';
    if(!x.c)x.row.hidden=!x.used;
    if(mode==='auto'){
     const tpl=comboVisit(x,todayRec);
     if(x.used&&!box.querySelector('.visit-plan'))box.textContent='无默认方案，可在下方直接选回访日期';
     if(tpl)nodes+=tpl.steps.length;
    }else{box.replaceChildren();delete box.dataset.item;if(x.used&&mode!=='off')nodes++}
    total+=x.used
   }
   $('#arTotal').textContent=chosen().length+' 项 · '+total+' 次 · 回访 '+nodes+' 项';
   form.querySelector('[type=submit]').disabled=!total;
   picks()
  }
  search.oninput=picks;more.onclick=()=>{expanded=!expanded;picks()};
  form.oninput=e=>{if(e.target!==search&&e.target.id!=='wkDate')update()};
  form.onchange=e=>{if(e.target.matches('.visit-choice'))queueMicrotask(update)};
  chips.onclick=e=>{
   const b=e.target.closest('[data-add-item]');if(!b)return;
   const item=itemFor(+b.dataset.addItem),prior=rows.find(x=>x.item===item);
   if(prior){prior.input.value=+prior.input.value?0:1;syncStepper(prior.input,prior.n)}else add(item);
   search.value='';update()
  };
  wireDay(form,k=>{mode=k;update()});
  wireFavorites($('#arFav'),chosen,entries=>{
   const targets=entries.map(a=>{
    const item=itemFor(a.id),hits=rows.filter(x=>x.item===item);
    if(!hits.length&&options.get(itemKey(item))===item){const extra=add(item);extra.input.value=0;extra.row.hidden=true;hits.push(extra)}
    if(hits.length!==1||a.used>hits[0].n)throw Error('请手动核对项目和可用次数');
    return hits[0]
   });
   for(const x of rows){x.input.value=0;syncStepper(x.input,x.n)}
   targets.forEach((x,i)=>{x.input.value=entries[i].used;syncStepper(x.input,x.n)});
   update();return targets.map(x=>x.row)
  },update,todayRec,true);
  update();
  form.onsubmit=e=>{
   e.preventDefault();
   if(!form.isConnected||!v30CourseCanEdit()||qhDoctorPatient!==p.id)return;
   try{
    const selected=chosen(),seen=new Set(),copy=structuredClone(p),doctor=v30CourseActor(),at=v30CourseNow(),key='arrival-'+v30TaskId();
    if(!selected.length)throw Error('请先选择本次完成的项目');
    let count=0;
    for(const x of selected){
     const id=x.item.id,k=itemKey(x.item);
     if(seen.has(k)||done.has(k)||comboHasSession(copy,id,todayRec))throw Error(k+' 今天已登记或重复选择，请核对。');
     if(!Number.isInteger(x.used)||x.used<1||x.used>x.n)throw Error('请核对次数');
     seen.add(k);
     const plan=mode==='auto'?readVisit(x.row):mode==='off'?null:{confirmed:true,version:1,doctor,key:v30TaskId(),name:'到店回访',assignee:careOwner(copy),steps:[{offset:v30TaskDayDistance(todayRec,mode),method:'text',photos:'none',questions:[k.slice(0,48)+'治疗后，您有哪些变化或问题希望反馈给医生？']}]};
     if(x.c){
      const c=v30CourseGet(copy,x.c.id);
      if(!c||arrivalReason(copy,c)||x.used>usableCount(copy,c))throw Error('疗程可用次数已变化，请重新选择。');
      const session=v30CourseRecordSession(c,todayRec,'今日到店',doctor,at,todayRec,x.used);
      session.visitKey=key;comboSyncItem(copy,c,session);count+=v30TaskOnCourseSession(copy,c,session,plan);
     }else{
      const cat=catalogue.find(a=>a.items.includes(x.item));linkTreatment(copy,cat,x.item);
      const old=getItem(copy,id),prev=old.mark===1?Number(old.count)||0:0;
      const next={...old,mark:1,date:todayRec,count:prev+x.used};
      const base=copy.rec.courseBase??={};
      base[id]={date:todayRec,count:(base[id]?.count??Math.max(0,prev-itemCourses(copy,id).reduce((a,c)=>a+v30CourseUsed(c),0)))+x.used};
      copy.rec.items[id]=next;
      (copy.rec.walkins??=[]).push({key,itemId:id,day:todayRec,count:x.used,name:x.item.name,doctor});
      v30TimelineAdd(copy,'treatment',x.item.name+' × '+x.used,{title:'今日到店',itemId:id,actor:doctor,at,public:true,origin:todayRec});
      count+=v30TaskOnTreatment(copy,id,old,next,plan);
     }
    }
    profileLog(copy,'今日到店',todayRec+' · '+selected.map(x=>x.item.name+' × '+x.used).join('、'));
    const next=list.map(t=>t.id===p.id?copy:t);
    store.setItem(keyRec,JSON.stringify({list:next,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}));
    p.rec=copy.rec;d.close();qhDocTab='items';refreshRecords();toast('已登记 '+selected.length+' 项，新增 '+count+' 项回访')
   }catch(err){$('#arError').textContent=err.message}
  }
 };
}


function updateClinicRates(){
const rows=[{"key":"D6-3","group":"水光类","title":"富勒烯·炫白","name":"富勒烯·炫白 · 单次","spec":"单次","price":1980,"single":1980,"original":null,"fee":1000,"goods":980,"unit":"次","count":1,"discount":"单次不打折","card":"","rawName":"富勒烯·炫白","product":"炫白臻品","sheet":"水光新品","row":3,"method":"产品+机打","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-7","group":"水光类","title":"富勒烯·炫白","name":"富勒烯·炫白 · 季卡 3次 · 8折","spec":"季卡 3次 · 8折","price":4752,"single":1980,"original":5940,"fee":1000,"goods":980,"unit":"套","count":3,"discount":"8折","card":"季卡","rawName":"富勒烯·炫白","product":"富勒烯.炫白","sheet":"水光新品","row":7,"method":"产品+机打","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-11","group":"水光类","title":"富勒烯·炫白","name":"富勒烯·炫白 · 半年卡 6次 · 7折","spec":"半年卡 6次 · 7折","price":8316,"single":1980,"original":11880,"fee":1000,"goods":980,"unit":"套","count":6,"discount":"7折","card":"半年卡","rawName":"富勒烯·炫白","product":"富勒烯.炫白","sheet":"水光新品","row":11,"method":"产品+机打","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-15","group":"水光类","title":"富勒烯·炫白","name":"富勒烯·炫白 · 年卡 12次 · 6折","spec":"年卡 12次 · 6折","price":14256,"single":1980,"original":23760,"fee":1000,"goods":980,"unit":"套","count":12,"discount":"6折","card":"年卡","rawName":"富勒烯·炫白","product":"富勒烯.炫白","sheet":"水光新品","row":15,"method":"产品+机打","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-18","group":"水光类","title":"富勒烯·述白","name":"富勒烯·述白 · 单次","spec":"单次","price":1280,"single":1280,"original":null,"fee":1000,"goods":280,"unit":"次","count":1,"discount":"单次不打折","card":"","rawName":"富勒烯·述白","product":"富勒烯.述白","sheet":"水光新品","row":18,"method":"产品+滚针","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-22","group":"水光类","title":"富勒烯·述白","name":"富勒烯·述白 · 季卡 3次 · 9折","spec":"季卡 3次 · 9折","price":3456,"single":1280,"original":3840,"fee":1000,"goods":280,"unit":"套","count":3,"discount":"9折","card":"季卡","rawName":"富勒烯·述白","product":"富勒烯.述白","sheet":"水光新品","row":22,"method":"产品+滚针","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-26","group":"水光类","title":"富勒烯·述白","name":"富勒烯·述白 · 半年卡 6次 · 8折","spec":"半年卡 6次 · 8折","price":6144,"single":1280,"original":7680,"fee":1000,"goods":280,"unit":"套","count":6,"discount":"8折","card":"半年卡","rawName":"富勒烯·述白","product":"富勒烯.述白","sheet":"水光新品","row":26,"method":"产品+滚针","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-30","group":"水光类","title":"富勒烯·述白","name":"富勒烯·述白 · 年卡 12次 · 7折","spec":"年卡 12次 · 7折","price":10752,"single":1280,"original":15360,"fee":1000,"goods":280,"unit":"套","count":12,"discount":"7折","card":"年卡","rawName":"富勒烯·述白","product":"富勒烯.述白","sheet":"水光新品","row":30,"method":"产品+滚针","duration":"15分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-33","group":"水光类","title":"富勒烯·童颜","name":"富勒烯·童颜 · 单次","spec":"单次","price":1980,"single":1980,"original":null,"fee":1500,"goods":480,"unit":"次","count":1,"discount":"单次不打折","card":"","rawName":"富勒烯·童颜","product":"富勒烯.童颜","sheet":"水光新品","row":33,"method":"产品+机打","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-37","group":"水光类","title":"富勒烯·童颜","name":"富勒烯·童颜 · 季卡 3次 · 9折","spec":"季卡 3次 · 9折","price":5346,"single":1980,"original":5940,"fee":1500,"goods":480,"unit":"套","count":3,"discount":"9折","card":"季卡","rawName":"富勒烯·童颜","product":"富勒烯.童颜","sheet":"水光新品","row":37,"method":"产品+机打","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-41","group":"水光类","title":"富勒烯·童颜","name":"富勒烯·童颜 · 半年卡 6次 · 8折","spec":"半年卡 6次 · 8折","price":9504,"single":1980,"original":11880,"fee":1500,"goods":480,"unit":"套","count":6,"discount":"8折","card":"半年卡","rawName":"富勒烯·童颜","product":"富勒烯.童颜","sheet":"水光新品","row":41,"method":"产品+机打","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D6-45","group":"水光类","title":"富勒烯·童颜","name":"富勒烯·童颜 · 年卡 12次 · 7折","spec":"年卡 12次 · 7折","price":16632,"single":1980,"original":23760,"fee":1500,"goods":480,"unit":"套","count":12,"discount":"7折","card":"年卡","rawName":"富勒烯·童颜","product":"富勒烯.童颜","sheet":"水光新品","row":45,"method":"产品+机打","duration":"20分钟","note":"按水光新品表折扣价计费，单次不打折。"},{"key":"D3-alt12","name":"富勒烯·述白 · 机打","group":"水光类","title":"富勒烯·述白","sheet":"水光除皱类","row":12,"unit":"支","goods":480,"fee":1500,"price":1980,"method":"机打","spec":"机打","rawName":"富勒烯·述白","note":"机打单次，套餐折扣仅适用于滚针。"}];
for(const x of rows){x.group='水光类 · 富勒烯新品';for(const k of ['name','title','rawName'])x[k]=x[k].replace('炫白','炫白臻品');if(x.title.includes('述白')&&x.key.startsWith('D6-')){x.name+=' · 滚针';x.spec+=' · 滚针'}htData.push(x);htByKey.set(x.key,x)}
for(const x of htData){
 if(/^D3-0[789]$/.test(x.key))x.row+=1;
 if(/^D3-1[0-3]$/.test(x.key))x.row+=4;
 if(x.key==='LOCAL-8')Object.assign(x,{single:1390,price:1390,sheet:'水光除皱类',row:7,spec:'2.5ml/支',rawPrice:'产品 ¥590 ＋ 操作服务费 ¥800',goods:590,fee:800});
 if(x.card&&x.original&&!x.key.startsWith('D6-')){const off=Math.round(100*x.price/x.original)/10;if(off>0&&off<10&&!x.spec.includes('折')){x.spec+=' · '+off+'折';x.name+=' · '+off+'折'}}
}
const orig=installHT;
installHT=function(){orig();for(const i of allItems()){const x=htByKey.get(i.ht);if(x?.card)i.name=x.name}}
}