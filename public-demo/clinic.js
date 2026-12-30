'use strict';
function clinicFiles(){
 return '<div class="cl-actions"><button type="button" class="primary" data-clinic-open>打开本机档案</button><input type="file" accept=".html" hidden id="clFile"><label class="outline" tabindex="0" id="regLabel">导入 XLS<input id="regFile" type="file" accept=".xls" hidden></label><span id="regError" role="alert"></span></div>';
}
function clinicOverview(){
 return '<section class="box cl-summary"><div class="cl-head"><h2>门诊概览</h2><span>2026 年 12 月 29 日汇总</span><button class="link" type="button" data-cl-expand aria-expanded="false">查看金额明细</button></div>'+
 '<div class="cl-numbers">'+[['1,373','登记记录'],['1,892','疗程项目'],['3,093','治疗记录'],['80','金额待核']].map(([n,t])=>'<div><b>'+n+'</b><span>'+t+'</span></div>').join('')+'</div>'+
 '<div id="clBreak" hidden><div class="cl-bar"><i></i><i></i><i></i></div><div class="cl-key"><span>账面登记 1,049 条　<b>¥3,579,108.60</b></span><span>参考补价 244 条　<b>¥1,291,794</b></span><span>未定金额 80 条</span></div><small>按登记记录数统计。账面金额含已知小计，参考补价单列，仍需核实实收。</small></div>'+
 '<div class="cl-bottom"><div><b>本机工作区'+(list.length?' · '+list.length+' 份档案':'')+'</b><p>选择「青禾随访-重新导入核对版.html」查看完整档案。文件仅在本机读取。</p></div>'+clinicFiles()+'</div></section>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cl-expand]');
 if(b){const d=document.querySelector('#clBreak');d.hidden=!d.hidden;b.textContent=d.hidden?'查看金额明细':'收起金额明细';b.setAttribute('aria-expanded',String(!d.hidden))}
 if(e.target.closest('[data-clinic-open]'))document.querySelector('#clFile').click()
});
document.addEventListener('change',async e=>{
 if(e.target.id!=='clFile')return;
 const file=e.target.files[0];if(!file)return;
 e.target.value='';
 const warning=document.querySelector('#regError');
 try{
  warning.textContent='正在核对文件…';
  if(file.size>8*1024*1024)throw Error();
  const data=await file.arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!=='2a2469c9ef59194ce1f8bb968a186e218361671dd62878101048bd1cbb1edf34')throw Error();
  const holder=document.createElement('section');
  holder.className='cl-work';
  holder.innerHTML='<div><b>青禾随访 · 本机档案</b><small>修改暂存于本标签页，请及时导出。</small><button type="button" class="outline">返回公开页</button></div><iframe title="青禾随访本机档案" referrerpolicy="no-referrer"></iframe>';
  const frame=holder.querySelector('iframe');
  const html=new TextDecoder().decode(data).replaceAll('肽和泡泡','太活泡泡')
   .replace('startRecords();if(window.registerSnapshot',()=>installClinicWorkflow.toString()+'\ninstallClinicWorkflow();startRecords();if(window.registerSnapshot');
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  frame.src=url;
  const back=holder.querySelector('button');
  back.onclick=()=>{holder.remove();URL.revokeObjectURL(url);document.body.classList.remove('cl-open');document.querySelector('#main').inert=false};
  warning.textContent='';document.querySelector('#main').inert=true;document.body.classList.add('cl-open');document.body.appendChild(holder);
 }catch{warning.textContent='请选择本次生成的「青禾随访-重新导入核对版.html」。其他版本请直接在本机打开。'}
});
