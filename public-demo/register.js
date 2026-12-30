'use strict';
// Local BIFF8 reader for a single flat register. Only literal cell values are read.
function registerGrid(buffer){
 const view=a=>new DataView(a.buffer,a.byteOffset,a.length),bytes=new Uint8Array(buffer),v=view(bytes);
 const u=(x,i)=>x.getUint32(i,true),w=(x,i)=>x.getUint16(i,true);
 const fail=()=>{throw Error('无法读取该表。请选择原格式的单页 XLS 登记表，不支持加密文件或公式。')};
 if(u(v,0)!==0xe011cfd0||![9,12].includes(w(v,30))||u(v,44)>109)fail();
 const size=1<<w(v,30),sector=i=>{if((i+2)*size>bytes.length)fail();return bytes.subarray((i+1)*size,(i+2)*size)};
 const fat=[];
 for(let i=0;i<u(v,44);i++){const a=view(sector(u(v,76+i*4)));for(let j=0;j<size;j+=4)fat.push(u(a,j))}
 function chain(i){
  const seen=new Set();while(i!==0xfffffffe){if(seen.has(i)||i>=fat.length)fail();seen.add(i);i=fat[i]}
  const result=new Uint8Array(seen.size*size);let pos=0;
  for(const index of seen){result.set(sector(index),pos);pos+=size}return result
 }
 const dir=chain(u(v,48)),text=new TextDecoder('utf-16le');let book;
 for(let k=0;k+128<=dir.length;k+=128){
  if(text.decode(dir.subarray(k,k+64)).split('\0')[0]==='Workbook')book=chain(u(view(dir),k+116))
 }
 if(!book)fail();const b=view(book),strings=[],rows=[];let sheet=0;
 const rk=i=>{const a=u(b,i);let n;if(a&2)n=a>>2;else{const d=new DataView(new ArrayBuffer(8));d.setUint32(4,a&~3,true);n=d.getFloat64(0,true)}return a&1?n/100:n};
 for(let pos=0;pos+4<=book.length;){
  const type=w(b,pos),k=pos+4;pos=k+w(b,pos+2);if(pos>book.length)fail();
  if(type===0x809&&w(b,k+2)===16)sheet++;
  if(type===0x2f||type===6)fail();
  if(type===0xfc){
   let t=k+8;const count=u(b,k+4);if(count>50000)fail();
   for(let j=0;j<count;j++){
    const n=w(b,t),flags=book[t+2];t+=3;
    const rich=flags&8?w(b,t):0;if(flags&8)t+=2;
    const ext=flags&4?u(b,t):0;if(flags&4)t+=4;
    const end=t+n*(1+(flags&1));if(end>pos)fail();
    const data=book.subarray(t,end);strings.push(flags&1?text.decode(data):Array.from(data,x=>String.fromCharCode(x)).join(''));t=end+4*rich+ext
   }
  }
  if(![0xfd,0x27e,0x203,0xbd].includes(type))continue;
  if(sheet!==1)fail();
  const row=w(b,k),col=w(b,k+2);if(row>5000||col>100)fail();
  const out=rows[row]??=[];
  if(type===0xbd){for(let a=k+4,i=col;a+6<=pos-2;a+=6)out[i++]=rk(a+2)}
  else out[col]=type===0xfd?strings[u(b,k+6)]:type===0x27e?rk(k+6):b.getFloat64(k+6,true)
 }
 return rows
}
function regDay(v,year){
 if(typeof v==='number'&&v>10000&&v<80000)return new Date((v-25569)*86400000).toISOString().slice(0,10);
 const m=String(v).trim().match(/^(?:(\d{2,4})[.\/年-])?(\d{1,2})[.\/月-](\d{1,2})/);if(!m)return '';
 const y=m[1]?(m[1].length===2?'20':'')+m[1]:year;
 const val=y+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
 return v30TaskDateOK(val)?val:''
}
function parseRegister(grid){
 if(!grid[0]||![ [2,'档案'],[3,'开单日期'],[4,'姓名'],[9,'项目'],[11,'费用'],[14,'治疗时间1'] ].every(([i,key])=>String(grid[0][i]).trim()===key))throw Error('表头不符，请选择包含档案、开单日期、项目、费用及治疗时间列的原表。');
 const ids=new Set(),out=[];
 grid.forEach((row,i)=>{
  if(!i||!row?.some(x=>x!==''&&x!=null))return;
  const get=k=>String(row[k]??'').trim(),id=get(2),day=regDay(row[3]),name=get(4),issues=[];
  const fail=msg=>{throw Error('第 '+(i+1)+' 行'+msg+'，未替换已有档案。')};
  if(!/^[A-Za-z0-9-]{1,24}$/.test(id)||ids.has(id)||!name||!day||day>todayRec)fail('请核对档案号、姓名或开单日期');
  ids.add(id);
  if(!/^\d+(?:\.\d{1,2})?(?:\s*\+\s*\d+(?:\.\d{1,2})?)*$/.test(get(11)))fail('费用无法确认');
  const amount=get(11).split('+').reduce((n,x)=>n+Math.round(Number(x)*100),0);
  const dob=regDay(row[6]),age=dob?Number(todayRec.slice(0,4))-Number(dob.slice(0,4))-(todayRec.slice(5)<dob.slice(5)?1:0):Number(get(6));
  if(!(age>0&&age<121))fail('年龄或出生日期无效');
  const phone=/^1\d{10}$/.test(get(7))?get(7):'';
  if(!phone)issues.push('电话栏格式异常，未作为电话号码导入');
  const specs=new Map(),raw=get(9),expiry=regDay(row[12]);
  if((raw.includes('年卡')||get(12))&&!expiry)issues.push('有效期待核对，暂不开放核销');
  let order=raw.replace(/([^、，+（）\d]+)\d+（换([^）]+)）/g,'$2');
  for(const m of order.matchAll(/([\u4e00-\u9fff]+)\s*[*×]?\s*(\d+)/g)){
   const title=m[1].replace(/^送/,''),n=Number(m[2]);if(!title||!n||n>999)fail('项目次数无效');
   if(!specs.has(title))specs.set(title,{title,n:0,visits:[]});
   specs.get(title).n+=n
  }
  if(!specs.size)fail('未识别到购买次数');
  if(raw.includes('换'))issues.push('已按换后项目统计，赠品按原文保留');
  const source=[];
  for(let j=14;j<row.length;j++){
   const line=get(j);if(!line)continue;source.push(line);
   if(/^余/.test(line)){issues.push('余次备注与原项目名称需核对，以分项治疗记录暂计');continue}
   let date=regDay(row[j],day.slice(0,4));
   if(date&&/^\d{1,2}[.\/]\d{1,2}(?![\d.\/])/.test(line))issues.push('第 '+(j-13)+' 次治疗年份按开单年暂记');
   if(!date||date<day||date>todayRec){date='';issues.push('第 '+(j-13)+' 次治疗日期缺失或异常')}
   let found=0;
   for(const x of specs.values()){
    const term=line.includes(x.title)?x.title:specs.size===1&&line.includes('治疗')?'治疗':null;
    if(!term)continue;
    const number=Number(line.split(term)[1].match(/^\s*[*×]?\s*(\d+)/)?.[1]||x.visits.length+1);
    if(number>x.n||number<=x.visits.length)fail('治疗序号重复或超过购买次数');
    while(x.visits.length+1<number){issues.push(x.title+' 第 '+(x.visits.length+1)+' 次按后续序号暂计，日期待核对');x.visits.push({date:'',note:'按后续序号暂计'})}
    x.visits.push({date,note:line,column:j-13,assumed:!!date&&/^\d{1,2}[.\/]\d{1,2}(?![\d.\/])/.test(line)});found++
   }
   if(!found)issues.push('治疗栏第 '+(j-13)+' 格只保留原文')
  }
  out.push({id,name,sex:get(5),age,tail:phone.slice(-4),topic:get(8),doctor:get(13),manager:get(1),follow:get(0),day,amount,fee:get(11),raw,remark:get(10),expiry,hold:!!((raw.includes('年卡')||get(12))&&!expiry),specs:[...specs.values()],issues,source,row:i+1})
 });
 if(!out.length)throw Error('未找到患者档案');return out
}

function registerLoad(records){
 const old={list,catalogue,archiveId,ledgerId,qhState,selected,mini};
 try{
  list=[];catalogue=[];installHT();ledgerId=1000;mini=newMini();
  const doctors=[...new Set(records.map(r=>r.doctor||'门诊'))];
  qhState=qhFresh();qhState.doctors=doctors.map((name,i)=>({...qhDocRecord(String(i+1).padStart(3,'0')),name}));qhState.docMatch=qhState.doctors[0].id;
  qhState.register=true;
  const extra={id:catalogue.length,name:'登记表项目',items:[]};catalogue.push(extra);
  let next=1+Math.max(...allItems().map(i=>i.id));
  for(const r of records){
   const p=qhCreatePatient({code:r.id,name:r.name,age:r.age,sex:r.sex,owner:r.doctor||'门诊',topic:r.topic,tail:r.tail,known:false}),rec=p.rec;
   const orderId=ledgerId++;
   p.at='';p.w=0;rec.fileDate=r.day;rec.log=[];rec.courses=[];rec.picks={};rec.register=r;rec.individualPicks=true;
   rec.orders=[{id:orderId,amount:r.amount,day:r.day,title:r.raw,remark:'登记表费用 '+r.fee+' 元 · 收款待核',sn:'',ref:null,combo:true,source:'file'}];
   rec.remark=[r.manager&&'回访负责人 '+r.manager,r.follow,r.remark].filter(Boolean).join(' · ');
   for(const spec of r.specs){
    let item=allItems().find(x=>x.name===spec.title);
    if(!item){item={id:next++,name:spec.title};extra.items.push(item)}
    const cat=catalogue.find(c=>c.items.includes(item));linkTreatment(p,cat,item);
    const id='X-'+r.row+'-'+item.id;
    const c={id,orderId,itemId:item.id,catalogKey:item.ht||'item-'+item.id,title:spec.title,group:cat.name,purchased:spec.n,start:r.day,expires:r.expiry,doctor:r.doctor,createdAt:'',edits:[],verifyExpiry:r.hold,sessions:spec.visits.map((v,j)=>({id:id+'-'+j,date:v.date,count:1,recordedAt:'',doctor:'未注明',note:v.note,voided:false,edits:[]}))};
    rec.courses.push(c)
   }
   ensureCourseSummary(p);
   profileLog(p,'登记表导入','原表第 '+r.row+' 行 · '+r.raw)
  }
  list.reverse();selected=archiveId=list[0].id;qhSelectDoc(list[0]);qhDocSearch='';qhDocFilter='all';tabRec='items';searchRec='';filterGrade=-1;
  const json=JSON.stringify({list,cfg,catalogue,archiveId,mini,ledgerId,oldPolicy});
  skinStore.setItem(keyRec,json);qhSave()
 }catch(err){({list,catalogue,archiveId,ledgerId,qhState,selected,mini}=old);throw err}
}
function registerStats(){
 const imported=list.filter(p=>p.rec.register);
 if(!imported.length)return '';
 return '<div class="reg-stats"><b>脱敏示例 · 日期按月 · '+imported.length+' 份档案</b><span>原表费用 '+money(imported.reduce((sum,p)=>sum+Math.round(p.rec.register.fee.split("+").reduce((n,a)=>n+Number(a),0)*100),0))+'</span><span>'+imported.filter(p=>verifyPending(p).length).length+' 份待核对</span></div>'
}
function registerDetail(p){
 const r=p.rec.register;if(!r)return '';
 return verifyBadge(p)+verifyHistory(p)+'<details class="reg-detail"><summary>原表第 '+r.row+' 行 · 查看原始登记记录'+'</summary><p>开单 '+h(r.day)+' · '+h(r.raw)+' · 费用 '+h(r.fee)+' 元</p>'+
 r.issues.map(x=>'<p>导入时提示 · '+h(x)+'</p>').join('')+'<ol>'+r.source.map(x=>'<li>'+h(x)+'</li>').join('')+'</ol></details>'
}
function registerPanel(){
 return '<section class="box reg-box"><div><h2>本机登记表</h2>'+registerStats()+'<p>选取原格式 XLS，只在当前标签页读取。数据不上传，关闭标签页后更改可能丢失。仅限授权人员操作。</p></div><label class="primary" tabindex="0" role="button" id="regLabel">'+(list.length?'更换登记表':'选择 XLS 登记表')+'<input id="regFile" type="file" accept=".xls" hidden></label><p id="regError" role="alert"></p></section>'
}
document.addEventListener('keydown',e=>{if(e.target.id==='regLabel'&&[' ','Enter'].includes(e.key)){e.preventDefault();$('#regFile').click()}});
document.addEventListener('change',async e=>{
 if(e.target.id!=='regFile')return;
 const file=e.target.files[0];if(!file)return;
 const error=$('#regError');error.textContent='';
 try{
  if(file.size>4*1024*1024)throw Error('请使用不超过 4 MB 的原表。');
  const rows=parseRegister(registerGrid(await file.arrayBuffer()));
  if(!e.target.isConnected)return;
  if(list.length&&!confirm('用 '+rows.length+' 份登记表档案替换本标签页内的档案、流水和回访安排？原有修改与模板将不再显示，请先导出备份。'))return;
  registerLoad(rows);qhGo('doctor','docPatients');toast('已载入 '+rows.length+' 份档案，费用与疑点请核对')
 }catch(err){error.textContent=err.message||'无法读取登记表。'}finally{e.target.value=''}
});
function registerRole(role){
 const doc=role==='doctor',options=doc?qhState.doctors.filter(d=>d.enabled):list;
 return '<section class="qh-match box"><h1>'+ (doc?'选择门诊医生':'患者端预览')+'</h1><p>本机查看，仅限授权操作。此处为视图切换，不验证身份。</p><div class="reg-options">'+options.map(x=>'<button type="button" class="outline" data-regrole="'+role+'" data-id="'+h(x.id)+'">'+h(x.name)+(doc?'':' · '+h(code(x)))+'</button>').join('')+'</div></section>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-regrole]');if(!b)return;
 if(b.dataset.regrole==='doctor')qhState.docMatch=b.dataset.id;
 else{const p=byId(+b.dataset.id);qhState.patientMatch=qhIdentity(p);mini=qhRestoreDraft(p)}
 qhGo(b.dataset.regrole)
});

