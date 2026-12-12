/* بيخلّي السيستم يكمّل يشيّك على إشعارات الطوارئ حتى لو الشباك متصغّر، ويبلّغ التطبيق أول ما إشعار يظهر */
const { ipcRenderer, webFrame } = require('electron');
webFrame.executeJavaScript(`try{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'})}catch(e){}`);
window.addEventListener('DOMContentLoaded', () => {
  const seen = new WeakSet();
  const check = () => { const d = document.getElementById('emd'); if (d && !seen.has(d)) { seen.add(d); const t = d.querySelector('.emt'); ipcRenderer.send('nx-emergency', { text: t ? t.textContent : '' }); } };
  new MutationObserver(check).observe(document.documentElement, { childList: true, subtree: true });
  const r = document.getElementById('nxretry'); if (r) r.onclick = () => ipcRenderer.send('nx-retry');
});
