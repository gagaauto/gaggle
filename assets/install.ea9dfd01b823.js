(() => {
  'use strict';
  let pendingPrompt = null;
  let sessionInstalled = false;
  const installed = () => sessionInstalled || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = () => /Line\/|FBAN|FBAV|Instagram|MicroMessenger/.test(navigator.userAgent);
  function mount() {
    const host = document.querySelector('#garage-content .honda-collection-signature');
    if (!host || host.querySelector('.gaggle-install-button')) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'gaggle-install-button';
    button.textContent = installed() ? '已加入桌面' : '加入手機桌面';
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', install);
    host.append(button);
  }
  function refresh() {
    document.querySelectorAll('.gaggle-install-button').forEach(button => {
      button.textContent = installed() ? '已加入桌面' : '加入手機桌面';
    });
  }
  function guidance() {
    let dialog = document.getElementById('gaggle-install-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.id = 'gaggle-install-dialog';
      dialog.className = 'home-reference-dialog gaggle-install-dialog';
      dialog.setAttribute('aria-labelledby', 'gaggle-install-title');
      dialog.innerHTML = '<header class="home-reference-header"><h2 id="gaggle-install-title">加入手機桌面</h2><form method="dialog"><button autofocus>關閉</button></form></header><div class="gaggle-install-body"></div>';
      document.body.append(dialog);
      dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if(event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
    }
    const body = dialog.querySelector('.gaggle-install-body');
    if (installed()) {
      body.innerHTML = '<p>已加入桌面，之後可從手機桌面的 GAGGLE 圖示進入。</p>';
    } else if (inApp()) {
      body.innerHTML = '<p>請先從目前 App 的選單選擇「在瀏覽器開啟」，再加入桌面。</p>' + (isIOS() ? iosGuide() : androidGuide());
    } else if (isIOS()) {
      body.innerHTML = iosGuide();
    } else if (/Android/.test(navigator.userAgent)) {
      body.innerHTML = androidGuide();
    } else {
      body.innerHTML = '<p>也能在電腦上安裝：</p><ol><li>使用 Chrome 或 Edge 開啟 GAGGLE。</li><li>在網址列點選安裝圖示，或從瀏覽器選單選擇「安裝 GAGGLE」。</li><li>依畫面提示完成，即可獨立開啟。</li></ol><p>手機請用 Safari 或 Chrome 開啟，再按「加入手機桌面」。</p>';
    }
    if (!installed()) body.insertAdjacentHTML('beforeend', '<p class="gaggle-install-note">加入後可從桌面直接開啟；查閱維修圖片與 PDF 仍需網路連線。</p>');
    dialog.showModal();
  }
  function iosGuide() { return '<p>iPhone／iPad 建議使用 Safari：</p><ol><li>點選瀏覽器的「分享」按鈕（方框向上箭頭）。</li><li>選擇「加入主畫面」。若未看到，向下捲動分享選單。</li><li>名稱保留 GAGGLE；若有「以網頁 App 開啟」，請保持開啟，再點「加入」。</li></ol>'; }
  function androidGuide() { return '<p>Android 請使用 Chrome：</p><ol><li>點右上角「⋮」選單。</li><li>選擇「安裝應用程式」或「加到主畫面」。</li><li>依畫面提示點選「安裝」或「新增」。</li></ol>'; }
  async function install() {
    if (installed() || !pendingPrompt) { guidance(); return; }
    const prompt = pendingPrompt; pendingPrompt = null;
    try { await prompt.prompt(); await prompt.userChoice; } catch (_) { guidance(); }
  }
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); pendingPrompt = event; refresh(); });
  window.addEventListener('appinstalled', () => { sessionInstalled = true; pendingPrompt = null; refresh(); const d = document.getElementById('gaggle-install-dialog'); if (d?.open) d.close(); });
  const start = () => { const root = document.getElementById('garage-content'); if (root) new MutationObserver(mount).observe(root, {childList:true}); mount(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true}); else start();
})();
