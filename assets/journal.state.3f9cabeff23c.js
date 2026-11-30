'use strict';
(() => {
 const KEY='gaggle:owner-journal:v1';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={fuel:'油耗紀錄',care:'改裝／保養維護'};
 const trips=['通勤','出遊','跑山','越野'],fuelTypes=['92','95','98','酒精汽油','其他'];
 const careOptions=['換機油','換機油濾芯','換輪胎','鏈條保養','更換鏈條／齒盤','煞車保養','換空氣濾芯','換火星塞','換電瓶','改裝零件'];
 const photoKinds={before:'改裝前',after:'改裝後',other:'其他照片'};
 function validPhotos(photos){return Array.isArray(photos)&&photos.length<=6&&new Set(photos.map(p=>p?.id)).size===photos.length&&photos.every(p=>p&&typeof p.id==='string'&&p.id.length>0&&p.id.length<=200&&Object.hasOwn(photoKinds,p.kind)&&typeof p.data==='string'&&p.data.length<=160000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.data)&&Number.isInteger(p.width)&&p.width>0&&p.width<=1280&&Number.isInteger(p.height)&&p.height>0&&p.height<=1280);}
 let dialog,tab='fuel',selectedVehicle='',editing=null,pendingDelete=null,pendingVehicle=null,pendingImport=null,backupGeneration=0,returnFocus=null;
 function read(){
  const raw=localStorage.getItem(KEY);
  if(raw===null)return [];
  const data=JSON.parse(raw);
  const numeric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  if(data?.version!==1||!Array.isArray(data.records)||data.records.some(r=>!r||typeof r.id!=='string'||!Object.hasOwn(labels,r.type)||typeof r.vehicle!=='string'||typeof r.title!=='string'||typeof r.notes!=='string'||typeof r.created!=='string'||typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||(r.cost!==null&&!numeric(r.cost))||(r.odometer!==null&&!numeric(r.odometer))||(r.type==='fuel'&&(!numeric(r.odometer)||!numeric(r.liters)||r.liters<=0||typeof r.full!=='boolean'))))throw Error('invalid journal');
  const ids=new Set();
  for(const record of data.records){if(!record.id||ids.has(record.id))throw Error('duplicate journal id');ids.add(record.id);}
  return data.records;
 }
 function fuelStats(records){
  const result=new Map(),cars=new Map();
  for(const r of records.filter(r=>r.type==='fuel')){if(!cars.has(r.vehicle))cars.set(r.vehicle,[]);cars.get(r.vehicle).push(r);}
  for(const rows of cars.values()){
   rows.sort((a,b)=>a.date.localeCompare(b.date)||a.odometer-b.odometer||a.created.localeCompare(b.created));
   let base=null,liters=0,previous=null;
   for(const r of rows){
    if(previous!==null&&r.odometer<previous){base=null;liters=0;}
    previous=r.odometer;
    if(base!==null){liters+=r.liters;if(r.full&&r.odometer>base&&liters>0)result.set(r.id,{distance:r.odometer-base,liters,kmL:(r.odometer-base)/liters});}
    if(r.full){base=r.odometer;liters=0;}
   }
  }
  return result;
 }
 function averageSummary(records,stats){
  const cars=new Map();
  for(const r of records.filter(r=>r.type==='fuel')){
   if(!cars.has(r.vehicle))cars.set(r.vehicle,{distance:0,liters:0,count:0});
   const stat=stats.get(r.id);if(!stat)continue;
   const total=cars.get(r.vehicle);total.distance+=stat.distance;total.liters+=stat.liters;total.count++;
  }
  const empty='<p class="journal-average-empty">記錄兩次加滿油，就能算出平均油耗。</p>';
  return `<section class="journal-average" aria-labelledby="journal-average-title"><div class="journal-average-head"><h3 id="journal-average-title">平均油耗</h3><button type="button" class="journal-primary" data-journal-new>＋ 新增紀錄</button></div>${cars.size?[...cars].map(([vehicle,total])=>`<div class="journal-average-car"><span>${esc(vehicle)}</span><div><strong>${total.count?(total.distance/total.liters).toFixed(2):'—'}</strong><span>公里／公升 <small>km/L</small></span></div>${total.count?'':empty}</div>`).join(''):`<div class="journal-average-car"><div><strong>—</strong><span>公里／公升 <small>km/L</small></span></div>${empty}</div>`}</section>`;
 }
 function homeCard(){
  let count='開始記錄愛車的日常';try{const n=read().length;if(n)count='已保存 '+n+' 筆紀錄';}catch{count='開啟日誌查看紀錄';}
  return `<section class="journal-entry" aria-labelledby="journal-entry-title"><span class="journal-overline">MY MOTORCYCLE JOURNAL</span><h2 id="journal-entry-title">騎乘及保養日誌</h2><p>油耗紀錄・改裝／保養維護</p><div><small data-journal-count>${count}</small><button type="button" data-journal-open>開啟日誌 <span aria-hidden="true">↗</span></button></div></section>`;
 }
 function ensureDialog(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.className='journal-dialog';dialog.setAttribute('aria-labelledby','journal-title');
  document.body.append(dialog);
  dialog.addEventListener('click',e=>{
   if(e.target.closest('[data-journal-close]'))dialog.close();
   const t=e.target.closest('[data-journal-tab]');if(t){tab=t.dataset.journalTab;renderList();}
   if(e.target.closest('[data-journal-new]'))renderForm();
   if(e.target.closest('[data-journal-new-car]')){renderForm();dialog.querySelector('[name="vehicle"]').value='';dialog.querySelector('[name="vehicle"]').focus();}
   if(e.target.closest('[data-journal-rename-car]'))manageVehicle('rename');
   if(e.target.closest('[data-journal-delete-car]'))manageVehicle('delete');
   if(e.target.closest('[data-journal-confirm-delete-car]'))saveVehicle('delete');
   if(e.target.closest('[data-journal-export]'))exportBackup();
   if(e.target.closest('[data-journal-import]'))dialog.querySelector('[data-journal-backup-file]').click();
   if(e.target.closest('[data-journal-confirm-import]'))confirmImport();
   if(e.target.closest('[data-journal-cancel]'))renderList();
   const remove=e.target.closest('[data-journal-delete]');if(remove){requestDelete(remove.dataset.journalDelete);return;}
   if(e.target.closest('[data-journal-confirm-delete]')){confirmDelete();return;}
   const edit=e.target.closest('[data-journal-edit]');if(edit){try{const r=read().find(r=>r.id===edit.dataset.journalEdit);if(r)renderForm(r);}catch{showError('無法讀取紀錄，請保留目前瀏覽器資料並稍後重試。');}}
  });
  dialog.addEventListener('change',e=>{if(e.target.matches('[data-journal-vehicle]')){selectedVehicle=e.target.value;renderList();}if(e.target.matches('[data-journal-backup-file]')){const file=e.target.files?.[0];e.target.value='';if(file)previewImport(file);}});
  dialog.addEventListener('close',()=>{backupGeneration++;pendingImport=null;returnFocus?.focus();});
 }
 function frame(content){
  // A completed file read must not replace a view opened after the import began.
  backupGeneration++;
  dialog.innerHTML=`<header class="journal-head"><div><span class="journal-overline">MY MOTORCYCLE JOURNAL</span><h2 id="journal-title">騎乘及保養日誌</h2></div><button class="journal-close" type="button" data-journal-close aria-label="關閉日誌">×</button></header>${content}<p class="journal-local">紀錄保存在目前瀏覽器；更換手機、瀏覽器或清除網站資料前，請先匯出備份。</p>`;
  dialog.scrollTop=0;
 }
 function showError(message){const el=dialog.querySelector('[data-journal-error]');if(el){el.textContent=message;el.hidden=false;}}
 function parseBackup(text){
  const data=JSON.parse(text),validString=(s,max)=>typeof s==='string'&&s.length<=max;
  const number=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
  if(data?.format!=='gaggle-journal-backup'||![1,2].includes(data.version)||!Array.isArray(data.records)||data.records.length>20000)throw Error('format');
  const ids=new Set();
  return data.records.map(r=>{
   if(!r||!validString(r.id,200)||!r.id||ids.has(r.id)||!Object.hasOwn(labels,r.type)||!validString(r.vehicle,80)||!r.vehicle.trim()||!validString(r.title,1000)||!r.title.trim()||!validString(r.notes,5000)||!validString(r.date,10)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date||!validString(r.created,40)||!Number.isFinite(Date.parse(r.created))||(r.updated!==undefined&&(!validString(r.updated,40)||!Number.isFinite(Date.parse(r.updated))))||(r.cost!==null&&!number(r.cost))||(r.odometer!==null&&!number(r.odometer)))throw Error('record');
   ids.add(r.id);
   const out={id:r.id,type:r.type,vehicle:r.vehicle,title:r.title,notes:r.notes,date:r.date,created:r.created,cost:r.cost,odometer:r.odometer};
   if(r.updated!==undefined)out.updated=r.updated;
   if(r.type==='fuel'){
    if(!number(r.odometer)||!number(r.liters)||r.liters<=0||typeof r.full!=='boolean'||(r.fuelType!==undefined&&!fuelTypes.includes(r.fuelType)))throw Error('fuel');
    Object.assign(out,{liters:r.liters,full:r.full});if(r.fuelType!==undefined)out.fuelType=r.fuelType;
   }else{
    if(r.careItems!==undefined){if(!Array.isArray(r.careItems)||r.careItems.length>careOptions.length||r.careItems.some(item=>!careOptions.includes(item))||!validString(r.careCustom,120))throw Error('care');out.careItems=[...r.careItems];out.careCustom=r.careCustom;}
    if(r.photos!==undefined){if(!validPhotos(r.photos))throw Error('photos');out.photos=r.photos.map(p=>({id:p.id,kind:p.kind,data:p.data,width:p.width,height:p.height}));}
   }
   return out;
  });
 }
 const ordered=value=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])])):value;
 const canonical=value=>JSON.stringify(ordered(value));
 function importPlan(existing,incoming,replace=false){
  const merged=new Map(existing.map(r=>[r.id,r]));let added=0,same=0,conflicts=0;
  for(const r of incoming){const old=merged.get(r.id);if(!old){merged.set(r.id,r);added++;}else if(canonical(old)===canonical(r))same++;else{conflicts++;if(replace)merged.set(r.id,r);}}
  return {records:[...merged.values()],added,same,conflicts};
 }
 function exportBackup(){
  let url;
  try{
   const records=read(),text=JSON.stringify({format:'gaggle-journal-backup',version:2,exportedAt:new Date().toISOString(),vehicles:[...new Set(records.map(r=>r.vehicle))],records},null,2);
   parseBackup(text);
   url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download='GAGGLE_日誌備份_'+localDate()+'.json';document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),10000);
   renderList('已送出備份下載，請確認檔案已存妥。');
  }catch{if(url)URL.revokeObjectURL(url);showError('無法匯出備份，請確認原有紀錄可正常讀取。');}
 }
 async function previewImport(file){
  const generation=++backupGeneration;
  try{
   if(file.size>20*1024*1024)throw Error('size');
   const text=await file.text();if(generation!==backupGeneration||!dialog.open)return;
   const incoming=parseBackup(text),existing=read(),plan=importPlan(existing,incoming);
   pendingImport={incoming,snapshot:JSON.stringify(existing)};
   frame(`<section class="journal-import-preview"><h3>確認匯入日誌備份</h3><p>備份包含 <strong>${new Set(incoming.map(r=>r.vehicle)).size} 台愛車、${incoming.length} 筆紀錄、${incoming.reduce((sum,r)=>sum+(r.photos?.length||0),0)} 張照片</strong>。</p><p>新增 ${plan.added} 筆 · 相同紀錄略過 ${plan.same} 筆 · 內容衝突 ${plan.conflicts} 筆</p>${plan.conflicts?'<label>同一筆紀錄內容不同時<select data-journal-import-policy><option value="keep" selected>保留目前瀏覽器的紀錄</option><option value="backup">改用備份中的紀錄</option></select></label>':''}<p>現有其他紀錄會保留。同名愛車會歸在一起；若是不同車，請先修改名稱再匯入。</p><p class="journal-error" data-journal-error role="alert" hidden></p><div class="journal-form-actions"><button type="button" data-journal-cancel autofocus>取消</button><button type="button" class="journal-primary" data-journal-confirm-import>確認匯入</button></div></section>`);
   dialog.querySelector('[data-journal-cancel]').focus();
  }catch{if(generation===backupGeneration&&dialog.open)showError('無法匯入：請選擇有效的 GAGGLE 日誌 JSON 備份（上限 20 MB）。原有資料未變更。');}
 }
 function confirmImport(){
  if(!pendingImport)return;
  try{
   const existing=read();if(JSON.stringify(existing)!==pendingImport.snapshot){showError('目前紀錄已在其他視窗變更，請取消後重新匯入。');return;}
   const replace=dialog.querySelector('[data-journal-import-policy]')?.value==='backup';
   const plan=importPlan(existing,pendingImport.incoming,replace);
   localStorage.setItem(KEY,JSON.stringify({version:1,records:plan.records}));
   selectedVehicle='';renderList('備份已匯入');
   const count=document.querySelector('[data-journal-count]');if(count)count.textContent='已保存 '+plan.records.length+' 筆紀錄';
  }catch{showError('匯入儲存失敗，原有資料仍保留。請確認瀏覽器允許儲存資料或空間是否足夠。');}
 }
 function manageVehicle(action){
  if(!selectedVehicle)return;
  try{
   const records=read().filter(r=>r.vehicle===selectedVehicle);
   if(!records.length){renderList('這台愛車已無紀錄');return;}
   pendingVehicle={name:selectedVehicle,snapshot:JSON.stringify(records)};
   if(action==='rename'){
    frame(`<form class="journal-car-form"><h3>修改愛車名稱</h3><p>這台車的 ${records.length} 筆紀錄會一併更新名稱。</p><div class="journal-fields"><label class="journal-wide">愛車名稱＊<input name="carName" maxlength="80" required value="${esc(selectedVehicle)}"></label></div><p class="journal-error" data-journal-error role="alert" hidden></p><div class="journal-form-actions"><button type="button" data-journal-cancel>取消</button><button type="submit" class="journal-primary">儲存名稱</button></div></form>`);
    const form=dialog.querySelector('form');form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity())saveVehicle('rename',form.elements.carName.value.trim());});
    form.elements.carName.focus();
   }else{
    const fuel=records.filter(r=>r.type==='fuel').length;
    frame(`<section class="journal-delete-confirm"><h3>確定刪除這台愛車？</h3><strong>${esc(selectedVehicle)}</strong><p>將一併刪除這台車的全部 ${records.length} 筆紀錄：<br>油耗紀錄 ${fuel} 筆<br>改裝／保養維護 ${records.length-fuel} 筆</p><p>刪除後無法復原，其他愛車的紀錄會保留。</p><p class="journal-error" data-journal-error role="alert" hidden></p><div class="journal-form-actions"><button type="button" data-journal-cancel autofocus>取消</button><button type="button" class="journal-danger" data-journal-confirm-delete-car>確定刪除愛車及紀錄</button></div></section>`);
    dialog.querySelector('[data-journal-cancel]').focus();
   }
  }catch{showError('無法讀取愛車紀錄，尚未變更任何資料。');}
 }
 function saveVehicle(action,newName=''){
  if(!pendingVehicle)return;
  if(action==='rename'&&!newName){showError('請填寫愛車名稱。');return;}
  try{
   const all=read(),name=pendingVehicle.name,current=all.filter(r=>r.vehicle===name);
   if(JSON.stringify(current)!==pendingVehicle.snapshot){showError('這台愛車的紀錄已在其他視窗變更，請取消後重新操作。');return;}
   if(action==='rename'&&newName!==name&&all.some(r=>r.vehicle===newName)){showError('已有同名愛車，請使用不同名稱，以免混在一起。');return;}
   const records=action==='rename'?all.map(r=>r.vehicle===name?{...r,vehicle:newName}:r):all.filter(r=>r.vehicle!==name);
   localStorage.setItem(KEY,JSON.stringify({version:1,records}));
  }catch{showError('儲存失敗，原有愛車與紀錄仍保留。請確認瀏覽器允許儲存資料。');return;}
  selectedVehicle=action==='rename'?newName:'';
  renderList(action==='rename'?'愛車名稱已更新':'愛車與相關紀錄已刪除');
  try{const count=document.querySelector('[data-journal-count]');if(count)count.textContent='已保存 '+read().length+' 筆紀錄';}catch{}
 }
 function requestDelete(id){
  try{
   const record=read().find(r=>r.id===id);if(!record){renderList('這筆紀錄已不存在');return;}
   pendingDelete=JSON.stringify(record);
   frame(`<section class="journal-delete-confirm" aria-labelledby="journal-delete-title"><h3 id="journal-delete-title">確定刪除這筆紀錄？</h3><p>${esc(record.date)} · ${esc(record.vehicle)}</p><strong>${esc(record.title)}</strong><p>刪除後無法復原。${record.type==='fuel'?'平均油耗會依剩餘紀錄重新計算。':''}</p><p class="journal-error" data-journal-error role="alert" hidden></p><div class="journal-form-actions"><button type="button" data-journal-cancel autofocus>取消</button><button type="button" class="journal-danger" data-journal-confirm-delete>確定刪除</button></div></section>`);
   dialog.querySelector('[data-journal-cancel]').focus();
  }catch{showError('無法讀取這筆紀錄，尚未刪除任何資料。');}
 }
 function confirmDelete(){
  if(!pendingDelete)return;
  try{
   const record=JSON.parse(pendingDelete),all=read(),index=all.findIndex(r=>r.id===record.id);
   if(index<0||JSON.stringify(all[index])!==pendingDelete){showError('這筆紀錄已在其他視窗變更，請取消後重新確認。');return;}
   all.splice(index,1);
   localStorage.setItem(KEY,JSON.stringify({version:1,records:all}));
  }catch{showError('刪除失敗，原有紀錄仍保留。請確認瀏覽器允許儲存資料。');return;}
  renderList('紀錄已刪除');
  try{const count=document.querySelector('[data-journal-count]');if(count)count.textContent='已保存 '+read().length+' 筆紀錄';}catch{}
 }
 function renderList(message=''){
  editing=null;pendingDelete=null;pendingVehicle=null;pendingImport=null;
  let records=[],failed=false;try{records=read();}catch{failed=true;}
  const cars=[...new Set(records.map(r=>r.vehicle))];
  if(!cars.includes(selectedVehicle))selectedVehicle='';
  const visible=selectedVehicle?records.filter(r=>r.vehicle===selectedVehicle):records;
  const vehiclePicker=`<div class="journal-vehicle-picker"><label for="journal-vehicle-filter">我的愛車 <small>${cars.length} 台</small></label><div><select id="journal-vehicle-filter" data-journal-vehicle aria-label="切換愛車" ${failed?'disabled':''}><option value="" ${selectedVehicle===''?'selected':''}>全部愛車</option>${cars.map(car=>`<option value="${esc(car)}" ${car===selectedVehicle?'selected':''}>${esc(car)}</option>`).join('')}</select><button type="button" data-journal-new-car ${failed?'disabled':''}>＋ 新增愛車</button></div><div class="journal-vehicle-actions"><button type="button" data-journal-rename-car ${!selectedVehicle||failed?'disabled':''}>修改名稱</button><button type="button" data-journal-delete-car ${!selectedVehicle||failed?'disabled':''}>刪除愛車</button></div><p>${selectedVehicle?'每台車分開記錄與計算油耗；同款車可用不同暱稱區分。':'先選擇一台愛車，即可修改名稱或刪除。'}</p></div>`;
  const stats=fuelStats(visible),rows=visible.filter(r=>r.type===tab).sort((a,b)=>b.date.localeCompare(a.date)||b.created.localeCompare(a.created));
  frame(`<div class="journal-backup-actions"><button type="button" data-journal-export ${failed?'disabled':''}>匯出備份</button><button type="button" data-journal-import ${failed?'disabled':''}>匯入備份</button><input type="file" data-journal-backup-file accept=".json,application/json" hidden></div>${vehiclePicker}<div class="journal-tabs" aria-label="日誌分類">${Object.entries(labels).map(([id,name])=>`<button type="button" data-journal-tab="${id}" aria-pressed="${id===tab}">${name}</button>`).join('')}</div>${tab==='fuel'&&!failed?averageSummary(visible,stats):''}${tab==='fuel'&&!failed?`<p class="journal-record-count">${rows.length} 筆紀錄</p>`:`<div class="journal-toolbar"><span>${rows.length} 筆紀錄</span><button type="button" class="journal-primary" data-journal-new ${failed?'disabled':''}>＋ 新增紀錄</button></div>`}<p class="journal-message" role="status">${esc(message)}</p><p class="journal-error" data-journal-error role="alert" ${failed?'':'hidden'}>${failed?'目前無法讀取日誌，已停止寫入以保留原有資料。請確認瀏覽器允許儲存網站資料。':''}</p><div class="journal-records">${rows.length?rows.map(r=>{
   const stat=stats.get(r.id);
   const fuel=r.type==='fuel'?`<div class="journal-result">${stat?`<strong>${stat.kmL.toFixed(2)} <small>km/L</small></strong><span>${stat.distance.toLocaleString()} km ÷ ${Number(stat.liters.toFixed(3))} L</span>`:`<span>${r.full?'已記下滿箱里程，待下次滿箱計算油耗':'本次未加滿，油量將累計至下次滿箱'}</span>`}</div>`:'';
   return `<article class="journal-record"><div class="journal-record-top"><span>${esc(r.date)} · ${esc(r.vehicle)}</span><div class="journal-record-actions"><button type="button" data-journal-edit="${esc(r.id)}" aria-label="編輯 ${esc(r.title)}">編輯</button><button type="button" class="journal-delete-button" data-journal-delete="${esc(r.id)}" aria-label="刪除 ${esc(r.title)}">刪除</button></div></div><h3>${esc(r.title)}</h3><div class="journal-meta">${r.odometer!==null?`<span>儀表總里程 ${Number(r.odometer).toLocaleString()} km</span>`:''}${r.type==='fuel'?`<span>${esc(r.fuelType||'未記錄油種')} · 加油 ${r.liters} L · ${r.full?'滿箱':'未加滿'}</span>`:''}${r.cost!==null?`<span>NT$ ${Number(r.cost).toLocaleString()}</span>`:''}</div>${r.notes?`<p class="journal-notes">${esc(r.notes)}</p>`:''}${fuel}</article>`;
  }).join(''):`<div class="journal-empty"><strong>尚無${labels[tab]}</strong><p>${tab==='fuel'?'記下里程與加油量，從第一次滿箱開始累積油耗紀錄。':'把這次的保養、維修與改裝，一起記下來。'}</p></div>`}</div>${tab==='fuel'?'<p class="journal-help">每次加油時，照抄儀表的 ODO／總里程，填入本次加油公升數。加到滿箱時勾選「本次加至滿箱」。同一台車記錄兩次滿箱後，系統就會算出每公升跑幾公里；中途未加滿的油量也會一併累計。</p>':''}`);
 }
 function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
 function renderForm(record=null){
  editing=record?JSON.stringify(record):null;
  const r=record||{type:tab,date:localDate(),vehicle:'',title:'',odometer:null,liters:null,cost:null,notes:'',full:false};
  const fuel=r.type==='fuel';
  const selectedCare=new Set(Array.isArray(r.careItems)?r.careItems.filter(item=>careOptions.includes(item)):[]);
  const customCare=Array.isArray(r.careItems)?r.careCustom||'':r.title;
  let cars=[];try{const saved=read();cars=[...new Set(saved.map(x=>x.vehicle))];if(!record&&saved.length)r.vehicle=saved.reduce((last,item)=>(item.updated||item.created)>=(last.updated||last.created)?item:last).vehicle;}catch{}
  if(!record&&selectedVehicle)r.vehicle=selectedVehicle;
  const choices=(name,legend,options,value)=>`<fieldset class="journal-choices journal-wide"><legend>${legend}${name==='title'?'（選填）':'＊'}</legend><input type="hidden" name="${name}" value="${esc(value==='加油紀錄'?'':value)}"><div>${options.map(option=>`<button type="button" data-journal-choice="${name}" data-value="${esc(option)}" aria-pressed="${value===option}">${esc(option)}</button>`).join('')}</div>${name==='title'&&value&&value!=='加油紀錄'&&!options.includes(value)?`<small>原紀錄：${esc(value)}（可點選上方按鈕更換）</small>`:''}</fieldset>`;
  frame(`<form class="journal-form"><div class="journal-form-title"><h3>${record?'編輯':'新增'}${labels[r.type]}</h3><span>＊ 為必填</span></div><div class="journal-fields">
   ${fuel?choices('title','騎乘用途',trips,r.title):''}
   <label>日期＊<input name="date" type="date" required value="${esc(r.date)}"></label>
   <label>愛車名稱＊<input name="vehicle" list="journal-vehicles" maxlength="80" required placeholder="例如：CT125 / JA65" value="${esc(r.vehicle)}"><datalist id="journal-vehicles">${cars.map(c=>`<option value="${esc(c)}"></option>`).join('')}</datalist></label>
   ${cars.length?`<div class="journal-saved-cars journal-wide" aria-label="選擇已記錄的愛車">${cars.map(car=>`<button type="button" data-journal-car="${esc(car)}">${esc(car)}</button>`).join('')}</div>`:''}
   ${fuel?choices('fuelType','加油種類',fuelTypes,r.fuelType||''):`<fieldset class="journal-choices journal-wide"><legend>常用項目（可複選）</legend><div>${careOptions.map(item=>`<button type="button" data-journal-care="${esc(item)}" aria-pressed="${selectedCare.has(item)}">${esc(item)}</button>`).join('')}</div><small>可選常用項目、自己填寫，或兩者一起使用。</small></fieldset><label class="journal-wide">自行填寫其他項目<input name="title" maxlength="120" placeholder="例如：更換後避震、加裝行車記錄器" value="${esc(customCare)}"></label>`}
   <label>${fuel?'儀表上顯示的總里程（km）＊':'換油／保養當時的里程（km）'}<input name="odometer" type="number" inputmode="decimal" min="0" max="9999999" step="0.1" placeholder="例如：12350" aria-describedby="journal-odometer-help" ${fuel?'required':''} value="${r.odometer??''}"><small class="journal-field-help" id="journal-odometer-help">${fuel?'照抄儀表的 ODO／總里程數字即可。':'填寫這次換油或保養時，儀表顯示的總公里數。'}<br>例如顯示 12350 km，就填 <strong>12350</strong>。</small></label>
   <label>金額（NT$）<input name="cost" type="number" min="0" max="99999999" step="0.01" value="${r.cost??''}"></label>
   ${fuel?`<label>加油量（L）＊<input name="liters" type="number" min="0.001" max="999" step="0.001" required value="${r.liters??''}"></label><label class="journal-check"><input name="full" type="checkbox" ${r.full?'checked':''}>本次加至滿箱</label>`:''}
   <label class="journal-wide">${fuel?'騎乘路線／備註':'零件、施工內容／使用心得'}<textarea name="notes" maxlength="5000" rows="4" placeholder="${fuel?'例如：市區通勤、雙載、路況':'可一起記錄這次的保養與改裝項目'}">${esc(r.notes)}</textarea></label>
   </div><p class="journal-error" data-journal-error role="alert" hidden></p><div class="journal-form-actions"><button type="button" data-journal-cancel>取消</button><button class="journal-primary" type="submit">儲存紀錄</button></div></form>`);
  const form=dialog.querySelector('form');
  form.addEventListener('click',e=>{
   const choice=e.target.closest('[data-journal-choice]');
   if(choice){const field=form.elements[choice.dataset.journalChoice];field.value=choice.dataset.journalChoice==='title'&&field.value===choice.dataset.value?'':choice.dataset.value;choice.closest('fieldset').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(field.value===button.dataset.value)));}
   const car=e.target.closest('[data-journal-car]');if(car)form.elements.vehicle.value=car.dataset.journalCar;
   const care=e.target.closest('[data-journal-care]');if(care){const item=care.dataset.journalCare;if(selectedCare.has(item))selectedCare.delete(item);else selectedCare.add(item);care.setAttribute('aria-pressed',String(selectedCare.has(item)));}
  });
  form.addEventListener('submit',e=>{
   e.preventDefault();if(!form.reportValidity())return;
   const f=form.elements,vehicle=f.vehicle.value.trim(),customTitle=f.title.value.trim();
   const careItems=careOptions.filter(item=>selectedCare.has(item));
   const title=fuel?(customTitle||'加油紀錄'):[...careItems,customTitle].filter(Boolean).join('、');
   if(!vehicle||!title){showError(fuel?'請填寫愛車名稱。':'請填寫愛車名稱與紀錄項目。');return;}
   if(fuel&&!fuelTypes.includes(f.fuelType.value)){showError('請選擇加油種類。');return;}
   const number=name=>f[name].value===''?null:Number(f[name].value);
   const now=new Date().toISOString();
   const entry={id:record?.id||(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),type:r.type,date:f.date.value,vehicle,title,odometer:number('odometer'),cost:number('cost'),notes:f.notes.value.trim(),created:record?.created||now,updated:now,...(fuel?{liters:number('liters'),full:f.full.checked,fuelType:f.fuelType.value}:{careItems,careCustom:customTitle,...(record?.photos!==undefined?{photos:record.photos}:{})})};
   try{
    const all=read(),index=record?all.findIndex(x=>x.id===record.id):-1;
    if(record&&(index<0||JSON.stringify(all[index])!==editing)){showError('這筆紀錄已在其他視窗變更，請先取消並重新開啟，避免覆蓋。');return;}
    if(record)all[index]=entry;else all.push(entry);
    localStorage.setItem(KEY,JSON.stringify({version:1,records:all}));
   }catch{showError('儲存失敗，內容仍留在表單中。請確認瀏覽器允許儲存資料，或儲存空間是否已滿。');return;}
   if(selectedVehicle)selectedVehicle=vehicle;
   tab=r.type;renderList('紀錄已儲存');
   try{const count=document.querySelector('[data-journal-count]');if(count)count.textContent='已保存 '+read().length+' 筆紀錄';}catch{}
  });
 }
 document.addEventListener('click',e=>{const button=e.target.closest('[data-journal-open]');if(!button)return;returnFocus=button;ensureDialog();renderList();dialog.showModal();});
 /* JOURNAL_STATE_REFRESH_20261130 */
 function refreshJournalState(){let text='開啟日誌查看紀錄';try{const n=read().length;text=n?'已保存 '+n+' 筆紀錄':'開始記錄愛車的日常'}catch{}document.querySelectorAll('[data-journal-count]').forEach(el=>el.textContent=text);if(dialog?.open&&!editing&&!pendingDelete&&!pendingVehicle&&!pendingImport&&!dialog.querySelector('form'))renderList('紀錄已更新');}
 window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)refreshJournalState()});
 window.addEventListener('pageshow',refreshJournalState);window.addEventListener('focus',refreshJournalState);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshJournalState()});
 window.MotoJournal={homeCard};
})();
