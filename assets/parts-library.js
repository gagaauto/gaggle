'use strict';
// Original-page phase. No OCR labels, part quantities or torque values are inferred.
(() => {
 const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const asset=p=>window.MOTO_ASSET_URL?window.MOTO_ASSET_URL(p):p;
 function pageNumber(atlas,value){const n=Number(value);return Math.min(atlas.pages,Math.max(1,Number.isFinite(n)?Math.trunc(n):1));}
 function pageSource(atlas,value){return atlas.imageDir+'/'+String(pageNumber(atlas,value)).padStart(3,'0')+'.webp';}
 function render(model){
  const a=model.partsAtlas;if(!a)return '';
  const p=pageNumber(a,a.initialPage||1),groups=(a.groups||[]).filter(g=>Number.isInteger(g.page)&&g.page>0&&g.page<=a.pages);
  return `<section class="parts-library" aria-labelledby="parts-library-title"><header class="parts-library-head"><div><span class="garage-kicker">ORIGINAL PARTS CATALOG</span><h2 id="parts-library-title">${esc(model.name)} 原廠分解圖目錄</h2></div><a class="garage-secondary" href="${esc(asset(a.path))}" target="_blank" rel="noopener noreferrer">原始 PDF ↗</a></header><p class="parts-library-scope">${esc(a.scope)}</p><div class="parts-library-toolbar"><label class="parts-library-group-label">圖組 <select id="parts-library-group" aria-label="分解圖組快速跳頁"><option value="0">選擇圖組</option>${groups.map(g=>`<option value="${g.page}" ${g.page===p?'selected':''}>${esc(g.id)} · PDF p.${g.page}</option>`).join('')}</select></label><div class="parts-library-page-nav"><button id="parts-library-prev" type="button" aria-label="上一頁" ${p===1?'disabled':''}>‹</button><label>第 <input id="parts-library-page" type="number" min="1" max="${a.pages}" value="${p}" aria-label="分解目錄頁碼"> ／ ${a.pages} 頁</label><button id="parts-library-next" type="button" aria-label="下一頁" ${p===a.pages?'disabled':''}>›</button></div><div class="parts-library-zoom"><button id="parts-library-fit" type="button">適合畫面</button><button id="parts-library-zoom" type="button" aria-label="放大分解目錄原頁">放大 ＋</button></div></div><div class="parts-library-canvas" tabindex="0" aria-label="分解圖與原廠料號表，可捲動閱讀"><img id="parts-library-image" src="${esc(asset(pageSource(a,p)))}" alt="${esc(model.name)} 原廠零件目錄 PDF 第 ${p} 頁" decoding="async" draggable="false"></div><p id="parts-library-status" class="parts-library-status" role="status">原廠圖面與料號表完整保留；點位與扭力將於下一階段核對。</p></section>`;
 }
 function mount(model,root=document){
  const a=model.partsAtlas;if(!a)return;
  const $=s=>root.querySelector(s),img=$('#parts-library-image');if(!img)return;
  let current=pageNumber(a,a.initialPage||1),scale=100;
  const canvas=$('.parts-library-canvas'),field=$('#parts-library-page'),group=$('#parts-library-group'),status=$('#parts-library-status');
  function setPage(value){
   current=pageNumber(a,value);field.value=String(current);group.value=(a.groups||[]).some(g=>g.page===current)?String(current):'0';
   $('#parts-library-prev').disabled=current===1;$('#parts-library-next').disabled=current===a.pages;
   img.alt=model.name+' 原廠零件目錄 PDF 第 '+current+' 頁';img.src=asset(pageSource(a,current));canvas.scrollTop=0;canvas.scrollLeft=0;
   status.textContent='PDF 第 '+current+' ／ '+a.pages+' 頁 · 原廠圖面與料號表';
  }
  function setScale(n){scale=n;img.style.width=n+'%';$('#parts-library-zoom').textContent=n===100?'放大 ＋':n+'% ＋';}
  $('#parts-library-prev').onclick=()=>setPage(current-1);$('#parts-library-next').onclick=()=>setPage(current+1);
  field.onchange=()=>setPage(field.value);field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();setPage(field.value);}};
  group.onchange=()=>{if(Number(group.value)>0)setPage(group.value);};
  $('#parts-library-fit').onclick=()=>setScale(100);$('#parts-library-zoom').onclick=()=>setScale(scale>=225?100:scale===100?135:scale===135?175:225);
  img.onerror=()=>{status.textContent='此頁圖片載入失敗，請使用上方「原始 PDF」查閱。';};
 }
 window.MotoPartsLibrary={render,mount,pageNumber,pageSource};
})();
