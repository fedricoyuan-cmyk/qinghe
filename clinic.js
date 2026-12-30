'use strict';
function clinicFiles(){
 return '<div class="cl-actions"><button type="button" class="primary" data-clinic-open>导入并保存档案</button><input type="file" accept=".html" hidden id="clFile"><label class="outline" tabindex="0" id="regLabel">导入 XLS<input id="regFile" type="file" accept=".xls" hidden></label><span id="regError" role="alert"></span></div>';
}
function clinicOverview(){
 return '<section class="box cl-summary"><div class="cl-head"><h2>门诊概览</h2><span>2026 年 12 月 29 日汇总</span><button class="link" type="button" data-cl-expand aria-expanded="false">查看金额明细</button></div>'+
 '<div class="cl-numbers">'+[['1,373','登记记录'],['1,892','疗程项目'],['3,093','治疗记录'],['80','金额待核']].map(([n,t])=>'<div><b>'+n+'</b><span>'+t+'</span></div>').join('')+'</div>'+
 '<div id="clBreak" hidden><div class="cl-bar"><i></i><i></i><i></i></div><div class="cl-key"><span>账面登记 1,049 条　<b>¥3,579,108.60</b></span><span>参考补价 244 条　<b>¥1,291,794</b></span><span>未定金额 80 条</span></div><small>按登记记录数统计。账面金额含已知小计，参考补价单列，仍需核实实收。</small></div>'+
 '<div class="cl-bottom"><div><b>脱敏示例 · 日期按月显示，原档案优先'+(list.length?' · '+list.length+' 份档案':'')+'</b><p>选择「青禾随访-重新导入核对版.html」切换为完整档案。</p></div>'+clinicFiles()+'</div></section>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cl-expand]');
 if(b){const d=document.querySelector('#clBreak');d.hidden=!d.hidden;b.textContent=d.hidden?'查看金额明细':'收起金额明细';b.setAttribute('aria-expanded',String(!d.hidden))}
 if(e.target.closest('[data-clinic-open]'))document.querySelector('#clFile').click()
});
const clinicDB='qinghe.archive.v1';
function archiveFile(data){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open(clinicDB,1);
  req.onupgradeneeded=()=>req.result.createObjectStore('source');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('source',data?'readwrite':'readonly'),store=tx.objectStore('source');
   const op=data?store.put(data,'current'):store.get('current');
   tx.oncomplete=()=>{db.close();resolve(op.result)};
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
async function showClinic(data,save=false){
 const warning=document.querySelector('#regError');
 try{
 if(!data||document.querySelector('.cl-work'))return;
 if(warning)warning.textContent='正在载入档案…';
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!=='2a2469c9ef59194ce1f8bb968a186e218361671dd62878101048bd1cbb1edf34')throw Error('请选择「青禾随访-重新导入核对版.html」。');
 if(save)await archiveFile(data);
 const holder=document.createElement('section');
 holder.className='cl-work';
 holder.innerHTML='<div><b>青禾随访 · 本机档案</b><small id="clSync">正在载入…</small><button type="button" class="outline">进入医生端</button></div><iframe title="青禾随访本机档案" referrerpolicy="no-referrer"></iframe>';
 const frame=holder.querySelector('iframe');
 const inject=clinicBulk.toString()+";clinicBulk();"+installClinicWorkflow.toString()+'\n'+updateClinicRates.toString()+'\nupdateClinicRates();installClinicWorkflow();';
 const html=new TextDecoder().decode(data).replaceAll("qhButton('patientImport','导入患者档案'","qhButton('patientImport','综合导入'").replace("qhButton('docNew',ic('UserRoundPlus',17)+'新建档案'","'<button class=\"outline\" data-bulk-open>综合导入</button>'+qhButton('docNew',ic('UserRoundPlus',17)+'新建档案'").replace("if(clear&&role==='doctor')qhState.docMatch=null;","if(role==='doctor'&&!qhDoctor())qhState.docMatch=qhState.doctors.find(d=>d.enabled)?.id;").replace("doctor:'docHome'","doctor:'docPatients'").replace("history.pushState(null,'','#/'+role)","history.pushState(null,'','about:srcdoc#/'+role)").replace(/(?:肽和|太活)泡泡/g,'冭活泡泡').replace('htView.query=e.target.value;',"htView.query=e.target.value.replace(/(?:太活|肽和)泡泡/g,'冭活泡泡');")
  .replace('startRecords();if(window.registerSnapshot',()=>inject+'startRecords();if(window.registerSnapshot')
  .replaceAll('冭活泡泡 ¥800/支','冭活泡泡 ¥1,390/支')
  .replace('const v=sessionStorage.getItem(k);','const v=localStorage.getItem("clinic30:"+k)??sessionStorage.getItem(k);')
  .replace("return v?.startsWith('~')?LZString.decompressFromUTF16(v.slice(1)):v","return (v?.startsWith('~')?LZString.decompressFromUTF16(v.slice(1)):v)?.replace(/(?:太活|肽和)泡泡/g,'冭活泡泡')??null")
  .replace('sessionStorage.setItem(k,v.length','localStorage.setItem("clinic30:"+k,v.length')
  .replace('if(window.registerSnapshot&&!location.hash)qhGo("data","records");','window.clinicDoctor=()=>{qhState.docMatch=qhDoctor()?.id||qhState.doctors.find(d=>d.enabled)?.id;qhDocFilter="all";qhDocSearch="";qhGo("doctor","docPatients")};if(parent.location.hash==="#/data")qhGo("data","records");else if(parent.location.hash==="#/patient")qhGo("patient");else window.clinicDoctor();window.clinicCount=list.length;')
  .replace('当前标签页暂存','当前浏览器保存').replace('关闭标签页后更改可能丢失','当前浏览器自动保存，请定期导出备份');
 
 frame.onload=()=>{
  const n=frame.contentWindow.clinicCount;
  holder.querySelector('small').textContent=n?'已载入 '+n.toLocaleString('zh-CN')+' 条 · 仅此浏览器自动保存':'未完成加载，请检查浏览器存储空间';
 };
 frame.srcdoc=html;
 holder.querySelector('button').onclick=()=>{frame.contentWindow.clinicDoctor()};
 if(warning)warning.textContent='';
 document.querySelector('#main').inert=true;document.body.classList.add('cl-open');document.body.appendChild(holder);
 }catch(e){if(warning)warning.textContent=e.message||'浏览器暂时无法保存，请检查存储权限。'}
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='clFile')return;
 const file=e.target.files[0];if(!file)return;e.target.value='';
 if(file.size>8*1024*1024){document.querySelector('#regError').textContent='请使用核对版档案文件。';return}
 await showClinic(await file.arrayBuffer(),true)
});
window.addEventListener('DOMContentLoaded',async()=>{
 try{
 const data=await archiveFile();
 if(!data)return;
 document.querySelectorAll('[data-clinic-open]').forEach(btn=>{btn.textContent='进入已保存档案';btn.addEventListener('click',e=>{e.stopPropagation();showClinic(data)})});
 await showClinic(data);
 }catch{const w=document.querySelector('#regError');if(w)w.textContent='此浏览器未开启本地存储，无法自动载入。'}
});


