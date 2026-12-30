function clinicBulk(){
const columns=[
'档案号|档案编号|病历号|患者编号|患者ID|门诊号|卡号','姓名|患者姓名|患者称呼|名字|客户姓名','年龄|岁数','性别','手机号|联系电话|电话|手机号码|联系尾号|手机尾号|联系方式','负责医生|主诊医生|医生|开单医生|接诊医生|治疗医生','就诊事由|主诉|需求|科派需求|就诊原因','消费日期|购买日期|登记日期|日期|开单日期|建档日期|到店日期','治疗项目|项目名称|项目|消费项目|购买项目|套餐名称','购买次数|总次数|购买数量|次数|疗程次数','已用次数|已使用次数|已做次数|已治疗次数|使用次数','治疗日期|使用日期|治疗记录|治疗时间','实收金额|实收|金额|费用|消费金额|实付|实收金额元','流水单号|单号|订单号|流水号|收据号','到期日期|有效期至|到期日','回访负责人|回访人|负责人','回访记录|回访内容|随访记录|患者反馈','备注|说明|补充说明','赠送次数|赠次|赠送','剩余次数|剩余|余次'];
const headers=columns.map(c=>c.split('|')[0]),example=['QH-880001','示例患者甲','32','女','0123','示例医生','补水','2026-10-01','舒敏','5','2','2026-10-01、2026-10-15','580','EX-001','2027-10-01','示例医生','已联系','示例行，请替换','1','4'];
const key=v=>String(v??'').trim().normalize('NFKC').replace(/[\s*()：:]/g,'').toUpperCase();
const field=v=>columns.findIndex(c=>c.split('|').some(n=>key(n)===key(v)));
const date=(s,year)=>{if(!s)return '';let str=String(s).trim().replace(/(?:T|\s)\d\d?:\d\d.*$/,'');if(/^\d{8}$/.test(str))str=str.slice(0,4)+'-'+str.slice(4,6)+'-'+str.slice(6);if(/^\d{5}(?:\.0+)?$/.test(str))str=+str;else if(!/^(?:\d{2,4}[-./年])?\d{1,2}[-./月]\d{1,2}日?$/.test(str))throw Error('日期格式不正确');const day=regDay(str,year);if(!day)throw Error('日期无效，请填写完整年月日');return day};
const qty=s=>{if(!/^\d{1,4}$/.test(s)||+s>1000)throw Error('次数需为 0 到 1000 的整数');return +s};
function parse(rows){
 const head=rows.findIndex(r=>r&&r.some(v=>field(v)===1||field(v)===0));
 if(head<0)throw Error('没有找到姓名或档案号列，请检查表头。');
 const map=Array.from(rows[head],field),extra=rows[head].map((n,i)=>/^第?\d+次(?:治疗|使用)?(?:日期|时间)?$/.test(key(n))?i:-1).filter(i=>i>=0);
 const dup=map.find((k,i)=>k>=0&&map.indexOf(k)!==i);if(dup!==undefined)throw Error('存在多个「'+headers[dup]+'」列，请只保留一列。');
 const existing=new Map(list.map(p=>[key(code(p)),p])),names=new Map(),good=[],bad=[],serial=new Set(list.flatMap(p=>[...p.rec.orders.map(o=>key(o.sn)),...(p.rec.importRefs||[]).map(key)].filter(Boolean)));
 let records=0;
 rows.forEach((row,i)=>{
 if(i<=head||!row?.some(v=>String(v??'').trim()))return;records++;
 try{
 const cell=j=>String(row[j]??'').trim(),v=columns.map((_,k)=>cell(map.indexOf(k)));
 let [id,name,age,sex,phone,owner,topic,day,raw,buy,used,dates,fee,sn,expires,manager,follow,remark,gift,left]=v;
 id=key(id);const p=existing.get(id);
 if(!name&&!p&&!names.has(id))throw Error('新档案需要姓名');
 if(!id){let hash=0;for(const ch of [name,phone,age,sex,day,raw,sn].join('|'))hash=(Math.imul(31,hash)+ch.charCodeAt(0))>>>0;id='AUTO-'+hash;if(existing.has(id)||names.has(id))throw Error('疑似重复，需填写档案号区分')}
 if(!/^[\w.\-\u4e00-\u9fff]{1,48}$/.test(id))throw Error('档案号格式不正确');
 const prev=p?.name||names.get(id);if(prev&&name&&prev!==name)throw Error('档案号对应姓名不一致');name=name||prev;
 if(sn&&serial.has(key(sn)))throw Error('流水单号重复');
 if(p&&(!sn||(!raw&&!fee&&!follow&&!remark)))throw Error('已有档案，请填唯一流水单号和新增内容');
 if(age&&(!/^\d{1,3}$/.test(age)||+age>120))throw Error('年龄不正确');
 if(sex&&!['男','女','未知','未注明'].includes(sex))throw Error('性别请填男或女');
 phone=phone.replace(/[\s-]/g,'');if(phone&&!/^\d{1,4}$|^\d{7,15}$/.test(phone))throw Error('电话或尾号不正确');
 day=date(day);expires=date(expires,day.slice(0,4));if(day&&expires&&expires<day)throw Error('到期日在购买日期之前');
 const visits=[...dates.split(/[、,，;；\n]+/),...extra.map(cell)].filter(Boolean).map(s=>date(s,day.slice(0,4)));
 if(!day&&visits.length)day=visits.slice().sort()[0];
 if((fee||raw)&&!day)throw Error('项目或金额需要日期');
 let amount=null;if(fee){let f=fee.normalize('NFKC').replace(/[¥元,￥\s]/g,'').replace(/医保/g,'').replace(/^\+|\+$/g,'');if(!/^\d+(\.\d{1,2})?([*xX×+]\d+(\.\d{1,2})?)*$/.test(f))throw Error('金额或算式不明确');amount=Math.round(f.split('+').reduce((n,s)=>n+s.split(/[*xX×]/).reduce((a,b)=>a*Number(b),1),0)*100);if(!Number.isSafeInteger(amount)||amount>1e11)throw Error('金额超出范围')}
 const parts=raw.split(/[、，,;；\n]+/).map(s=>s.trim()).filter(Boolean);
 if(parts.length!==1&&(buy||used||visits.length||gift||left))throw Error('次数或日期请分项目填写，每行一个项目');
 const specs=parts.map(s=>{
 const m=s.match(/^(.*?)(?:[*×xX]\s*(\d+)(?:\+(\d+))?次?)?$/);let title=m[1].trim();if(!title||title.length>120)throw Error('检查项目名称');
 let pack=buy.match(/^(\d+)\+(\d+)$/);if(buy&&m[2]||gift&&(pack||m[3]))throw Error('购买或赠送次数重复填写');
 const n=qty(pack?.[1]||buy||m[2]||'1')+qty(pack?.[2]||gift||m[3]||'0'),u=used?qty(used):left?n-qty(left):visits.length;
 if(!n||u<0||u>n||u<visits.length||left&&qty(left)!==n-u)throw Error('购买、已用、剩余次数或治疗日期不一致');
 return {title,n,u}
 });
 good.push({id,name,age,sex,tail:phone?phone.slice(-4).padStart(4,'0'):'',owner,topic,day,specs,visits,amount,sn,expires,manager,follow,remark,existing:!!p,line:i+1});names.set(id,name);if(sn)serial.add(key(sn))
 }catch(e){bad.push([i+1,e.message])}
 });
 if(!records)throw Error('表格没有数据行');
 return {good,bad,matched:map.filter(k=>k>=0).map(k=>headers[k]),ignored:rows[head].filter((s,i)=>s&&map[i]<0&&!extra.includes(i))}
}


function apply(rows){
 const before={list,catalogue,archiveId,ledgerId},index=new Map(list.map(p=>[key(code(p)),p]));
 list=list.slice();catalogue=structuredClone(catalogue);
 const touched=new Set();
 try{
 let next=1+Math.max(0,...allItems().map(x=>x.id));
 for(const v of rows){
 let p=index.get(v.id);
 if(!p){p=qhCreatePatient({code:v.id,...v,age:v.age?+v.age:'',owner:v.owner||'未分配'});index.set(v.id,p);if(v.day)p.rec.fileDate=v.day}
 else if(!touched.has(v.id)){const pos=list.indexOf(p);p=structuredClone(p);list[pos]=p;index.set(v.id,p)}
 touched.add(v.id);
 const r=p.rec;r.courses??=[];r.importRefs??=[];if(v.sn)r.importRefs.push(v.sn);
 const note=[v.manager&&'回访负责人 '+v.manager,v.follow&&'回访记录 '+v.follow,v.remark].filter(Boolean).join(' · ');
 if(note)r.remark=[r.remark,note].filter(Boolean).join('\n');
 const oid=++ledgerId,orderId=v.amount===null?null:oid;
 if(orderId)r.orders.push({id:orderId,amount:v.amount,day:v.day,title:v.specs.map(x=>x.title).join('、')||'导入消费',remark:v.remark,sn:v.sn,ref:null,combo:true,source:'file'});
 for(const s of v.specs){
 let item=allItems().find(x=>x.name===s.title),cat=item&&catalogue.find(c=>c.items.includes(item));
 if(!item){cat=catalogue.find(c=>c.name==='登记表项目');if(!cat){cat={id:Math.max(0,...catalogue.map(c=>c.id))+1,name:'登记表项目',items:[]};catalogue.push(cat)}item={id:next++,name:s.title};cat.items.push(item)}
 linkTreatment(p,cat,item);
 const id='B-'+oid+'-'+item.id+'-'+r.courses.length,doctor=v.owner||r.owner;
 const sessions=v.visits.map((date,i)=>({id:id+'-'+i,date,count:1,doctor,note:'表格导入',recordedAt:'',voided:false,edits:[]}));
 if(s.u>sessions.length)sessions.push({id:id+'-pending',date:'',count:s.u-sessions.length,doctor,note:'历史已用，日期待核实',recordedAt:'',voided:false,edits:[]});
 r.courses.push({id,orderId,itemId:item.id,catalogKey:item.ht||'item-'+item.id,title:s.title,group:cat.name,purchased:s.n,start:v.day,expires:v.expires,doctor,createdAt:'',edits:[],verifyExpiry:false,sessions})
 }
 ensureCourseSummary(p);profileLog(p,'批量导入','第 '+v.line+' 行 '+v.sn+' '+note)
 }
 archiveId=index.get(rows[0].id).id;
 skinStore.setItem(keyRec,JSON.stringify({list,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy}));
 }catch(e){({list,catalogue,archiveId,ledgerId}=before);throw Error('未写入，请检查存储空间和数据格式。'+e.message)}
 qhDocFilter='all';qhDocSearch='';searchRec='';filterGrade=-1;d.close();
 if(qhRole==='doctor'){qhSelectDoc(byId(archiveId));section='docPatients'}else section='records';
 render(true);toast('已导入 '+rows.length+' 行，涉及 '+touched.size+' 份档案')
}
function open(){
 pop('批量导入档案与疗程','<div id="bulkPanel" style="display:grid;gap:14px;max-width:100%;line-height:1.7"><div>支持 Excel（.xlsx、.xls）和 CSV，可调整列顺序。新患者填写姓名，已有患者按档案号和唯一流水单号追加。只保存电话后四位。</div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary" id="bulkPick">选择表格</button><button class="outline" id="bulkTemplate">下载 Excel 模板</button><button class="outline" id="bulkExample">预览示例</button><button class="outline" id="bulkOld">原项目与消费导入</button></div><input hidden type="file" id="bulkFile" accept=".xls,.xlsx,.csv"><select id="bulkSheet" hidden aria-label="选择工作表"></select><small>一行一个项目，按同一档案号归并。一次付款只填一次金额。治疗日期用顿号分隔，缺失日期保留待核。回访内容写入备注与变更记录。</small><div id="bulkPreview" role="status" style="overflow:auto;max-height:40vh"></div><button id="bulkApply" class="primary" disabled>确认导入</button></div>','importDlg');
 const file=$('#bulkFile'),sel=$('#bulkSheet'),box=$('#bulkPreview'),ok=$('#bulkApply');
 let sheets=[],current,token=0;
 function reset(){ok.disabled=true;ok.textContent='确认导入';current=null;box.textContent=''}
 function preview(rows){reset();try{
 const {good,bad,matched,ignored}=parse(rows);current=rows;
 const newCount=new Set(good.filter(v=>!v.existing).map(v=>v.id)).size;
 box.innerHTML='<b>可导入 '+good.length+' 行 · 新建 '+newCount+' 人 · 追加 '+good.filter(v=>v.existing).length+' 行 · 跳过 '+bad.length+' 行</b><div>实收合计 '+money(good.reduce((n,v)=>n+(v.amount||0),0))+' · 缺金额 '+good.filter(v=>v.amount===null).length+' 行</div><small>已识别 '+h(matched.join('、'))+'</small>'+(ignored.length?'<p>忽略列 '+h(ignored.join('、'))+'</p>':'')+(bad.length?'<details open><summary>待修正行</summary>'+bad.map(([i,msg])=>'<div>第 '+i+' 行　'+h(msg)+'</div>').join('')+'</details>':'')+'<table class="qh-table"><thead><tr><th>行</th><th>姓名 / 档案号</th><th>医生</th><th>项目（已用 / 总次）</th><th>实收</th></tr></thead><tbody>'+good.slice(0,30).map(v=>'<tr><td>'+v.line+'</td><td>'+h(v.name)+'<br>'+h(v.id)+'</td><td>'+h(v.owner||'—')+'</td><td>'+h(v.specs.map(s=>s.title+' '+s.u+'/'+s.n).join('、'))+'</td><td>'+(v.amount===null?'—':money(v.amount))+'</td></tr>').join('')+'</tbody></table>'+(good.length>30?'仅预览前 30 行':'');
 ok.disabled=!good.length;ok.textContent='确认导入 '+good.length+' 行'+(bad.length?'，跳过 '+bad.length+' 行':'')
 }catch(e){box.textContent=e.message}}
 $('#bulkPick').onclick=()=>file.click();
 $('#bulkTemplate').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(qhXlsx([['档案与疗程',[headers]],['填写示例',[headers,example]]]));a.download='青禾随访-综合导入模板.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
 $('#bulkOld').onclick=()=>{d.close();startImport()};
 $('#bulkExample').onclick=()=>{token++;sel.hidden=true;preview([headers,example])};
 sel.onchange=()=>preview(sheets[sel.value].rows);
 file.onchange=async()=>{let f=file.files[0];if(!f)return;const t=++token;file.value='';reset();sel.hidden=true;box.textContent='正在读取…';
 try{if(f.size>8388608)throw Error('文件超过 8 MB，请拆分。');const result=/\.xls$/i.test(f.name)?[{name:'首张工作表',rows:registerGrid(await f.arrayBuffer())}]:await readClinicFile(f);if(t!==token)return;sheets=result;sel.innerHTML=sheets.map((s,i)=>'<option value="'+i+'">'+h(s.name||'工作表 '+(i+1))+'</option>').join('');sel.hidden=sheets.length<2;preview(sheets[0].rows)}catch(e){if(t===token)box.textContent=e.message}};
 ok.onclick=()=>{if(!current||ok.disabled)return;ok.disabled=true;try{let {good}=parse(current);if(!good.length)return preview(current);apply(good)}catch(e){box.textContent=e.message}}
}
document.addEventListener('click',e=>{if(e.target.closest('[data-qh="patientImport"],[data-bulk-open]')){e.stopImmediatePropagation();e.preventDefault();open()}},true);
}

