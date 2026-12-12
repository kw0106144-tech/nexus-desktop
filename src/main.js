/* NEXUS للكمبيوتر: نفس السيستم في تطبيق ويندوز، بيفضل شغال جنب الساعة عشان إشعارات الطوارئ توصل */
const { app, BrowserWindow, shell, Menu, Tray, Notification, ipcMain, nativeImage, session, dialog } = require('electron');
const path = require('path'), fs = require('fs'), upd = require('./updater');
const HOST = process.env.NX_HOST || 'srv2142320.hstgr.cloud', HOME = process.env.NX_HOME || `https://${HOST}/me/`;
app.setAppUserModelId('com.elhouseni.nexus');
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
let win = null, tray = null, quitting = false;
const stFile = () => path.join(app.getPath('userData'), 'window.json');
const loadSt = () => { try { return JSON.parse(fs.readFileSync(stFile(), 'utf8')); } catch (e) { return {}; } };
const saveSt = () => { if (!win || win.isMinimized() || win.isFullScreen()) return; try { fs.writeFileSync(stFile(), JSON.stringify({ b: win.getBounds(), max: win.isMaximized() })); } catch (e) {} };
const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png'));
const inside = (u) => { try { const x = new URL(u); return (x.protocol === 'https:' || process.env.NX_HOME) && x.hostname === HOST; } catch (e) { return false; } };
const isMail = (u) => { try { return inside(u) && new URL(u).pathname.startsWith('/roundcube'); } catch (e) { return false; } };
const OXIS_HOST = 'tenders.elhousenigroup.com';
const isOxis = (u) => { try { const x = new URL(u); return (x.protocol === 'https:' || process.env.NX_OXIS) && x.hostname === (process.env.NX_OXIS || OXIS_HOST); } catch (e) { return false; } };
const ext = (url) => { if (/^(https?|mailto|tel|whatsapp):/.test(url)) shell.openExternal(url); };
function ctxMenu(w) {
  w.webContents.on('context-menu', (e, p) => {
    const t = [];
    if (p.isEditable) t.push({ role: 'cut', label: 'قص' }, { role: 'copy', label: 'نسخ' }, { role: 'paste', label: 'لصق' }, { type: 'separator' }, { role: 'selectAll', label: 'تحديد الكل' });
    else if (p.selectionText) t.push({ role: 'copy', label: 'نسخ' });
    if (p.linkURL) t.push({ label: 'نسخ اللينك', click: () => require('electron').clipboard.writeText(p.linkURL) });
    const h = w.webContents.navigationHistory;
    t.push({ type: 'separator' }, { label: 'رجوع', enabled: h.canGoBack(), click: () => h.goBack() }, { label: 'تحديث الصفحة', click: () => w.webContents.reload() });
    Menu.buildFromTemplate(t).popup();
  });
  /* رجوع وتقدّم: Alt+الأسهم وزرار الماوس الجانبي */
  w.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown' || !i.alt) return; const h = w.webContents.navigationHistory;
    if (i.key === 'ArrowLeft' && h.canGoBack()) { h.goBack(); e.preventDefault(); }
    if (i.key === 'ArrowRight' && h.canGoForward()) { h.goForward(); e.preventDefault(); }
  });
  w.on('app-command', (e, cmd) => { const h = w.webContents.navigationHistory; if (cmd === 'browser-backward' && h.canGoBack()) h.goBack(); if (cmd === 'browser-forward' && h.canGoForward()) h.goForward(); });
}
/* «إرفاق ملف»: الشباك بيفتح اختيار الملفات بتاع الويندوز بنفسه ويحط الملفات في الصفحة */
function pickFiles(w) {
  const d = w.webContents.debugger;
  const on = async () => { try { if (!d.isAttached()) d.attach('1.3'); await d.sendCommand('Page.enable'); await d.sendCommand('Page.setInterceptFileChooserDialog', { enabled: true }); } catch (e) {} };
  d.on('message', async (e, m, p) => {
    if (m !== 'Page.fileChooserOpened' || p.backendNodeId === undefined) return;
    try {
      const r = process.env.NX_PICK_TEST ? { canceled: false, filePaths: process.env.NX_PICK_TEST.split('|') }
        : await dialog.showOpenDialog(w, { title: 'اختار الملفات', properties: p.mode === 'selectMultiple' ? ['openFile', 'multiSelections'] : ['openFile'] });
      if (!r.canceled && r.filePaths.length) await d.sendCommand('DOM.setFileInputFiles', { files: r.filePaths, backendNodeId: p.backendNodeId });
    } catch (err) {}
  });
  d.on('detach', () => setTimeout(() => { if (!quitting && !w.isDestroyed()) on(); }, 500));
  w.on('close', () => { try { if (d.isAttached()) d.detach(); } catch (e) {} });
  w.webContents.on('did-start-navigation', (e, u, inPlace, isMain) => { if (isMain && !inPlace) on(); });
  on();
}
/* البريد (AI Mailbox) بيفتح في شباك لوحده، وNEXUS بيفضل زي ما هو */
let mailWin = null;
const BACKBTN = (act) => `(()=>{if(document.getElementById('nxback'))return;const b=document.createElement('button');b.id='nxback';b.type='button';b.textContent='→ رجوع لـ NEXUS';b.title='قفل البريد والرجوع للسيستم';b.style.cssText='position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#fff;color:#0d5fb0;border:2px solid #fff;border-radius:999px;padding:7px 22px;font:800 15px Segoe UI,Tahoma,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3);direction:rtl';b.onclick=()=>{${act}};(document.body||document.documentElement).appendChild(b)})()`;
function openMail(url) {
  if (mailWin && !mailWin.isDestroyed()) { mailWin.loadURL(url); if (mailWin.isMinimized()) mailWin.restore(); mailWin.show(); mailWin.focus(); return; }
  const b = win ? win.getBounds() : { x: undefined, y: undefined };
  mailWin = new BrowserWindow({ width: 1200, height: 820, x: b.x !== undefined ? b.x + 40 : undefined, y: b.y !== undefined ? b.y + 30 : undefined, title: 'AI Mailbox · NEXUS', icon, backgroundColor: '#ffffff', autoHideMenuBar: false, webPreferences: { contextIsolation: true, spellcheck: true } });
  mailWin.webContents.setUserAgent(mailWin.webContents.getUserAgent().replace(/Electron\/\S+\s?/, '') + ' NexusDesktop/1.0');
  mailWin.webContents.setWindowOpenHandler(({ url: u }) => { if (isOxis(u)) openOxis(u); else if (inside(u) && !isMail(u)) { show(); win.loadURL(u); } else if (inside(u)) mailWin.loadURL(u); else ext(u); return { action: 'deny' }; });
  mailWin.webContents.on('will-navigate', (e, u) => { if (isOxis(u)) { e.preventDefault(); openOxis(u); } else if (!inside(u)) { e.preventDefault(); ext(u); } else if (!isMail(u)) { e.preventDefault(); show(); win.loadURL(u); mailWin.close(); } });
  /* زرار الرجوع في شريط فوق الصفحة نفسها (مش طاير فوق البريد عشان مايغطّيش أي زرار فيه) */
  mailWin.setAutoHideMenuBar(false);
  mailWin.setMenu(Menu.buildFromTemplate([
    { label: '→  رجوع لـ NEXUS', click: () => { if (mailWin) mailWin.close(); } },
    { label: 'تحديث', accelerator: 'F5', click: () => { if (mailWin) mailWin.webContents.reload(); } }
  ]));
  mailWin.setMenuBarVisibility(true);
  pickFiles(mailWin);
  mailWin.on('page-title-updated', (e) => { e.preventDefault(); });
  ctxMenu(mailWin);
  mailWin.on('closed', () => { mailWin = null; show(); });
  mailWin.loadURL(url);
}
/* OXIS A — مكتب البيانات: بيفتح في شباك جوه البرنامج بدل كروم */
let oxWin = null;
function openOxis(url) {
  if (oxWin && !oxWin.isDestroyed()) { oxWin.loadURL(url); if (oxWin.isMinimized()) oxWin.restore(); oxWin.show(); oxWin.focus(); return; }
  const b = win ? win.getBounds() : { x: undefined, y: undefined };
  oxWin = new BrowserWindow({ width: 1280, height: 840, x: b.x !== undefined ? b.x + 60 : undefined, y: b.y !== undefined ? b.y + 40 : undefined, title: 'OXIS A · مكتب البيانات', icon, backgroundColor: '#ffffff', autoHideMenuBar: false, webPreferences: { contextIsolation: true, spellcheck: true } });
  oxWin.setMenu(Menu.buildFromTemplate([
    { label: '→  رجوع لـ NEXUS', click: () => { if (oxWin) oxWin.close(); } },
    { label: 'تحديث', accelerator: 'F5', click: () => { if (oxWin) oxWin.webContents.reload(); } }
  ]));
  oxWin.setMenuBarVisibility(true);
  oxWin.webContents.setUserAgent(oxWin.webContents.getUserAgent().replace(/Electron\/\S+\s?/, '') + ' NexusDesktop/1.0');
  oxWin.webContents.setWindowOpenHandler(({ url: u }) => { if (isOxis(u)) oxWin.loadURL(u); else if (isMail(u)) openMail(u); else if (inside(u)) { show(); win.loadURL(u); } else ext(u); return { action: 'deny' }; });
  oxWin.webContents.on('will-navigate', (e, u) => { if (isOxis(u)) return; e.preventDefault(); if (isMail(u)) openMail(u); else if (inside(u)) { show(); win.loadURL(u); } else ext(u); });
  oxWin.on('page-title-updated', (e) => { e.preventDefault(); });
  pickFiles(oxWin); ctxMenu(oxWin);
  oxWin.on('closed', () => { oxWin = null; show(); });
  oxWin.loadURL(url);
}
function show() { if (!win) return create(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function create() {
  const st = loadSt();
  win = new BrowserWindow(Object.assign({ width: 1366, height: 860, minWidth: 380, minHeight: 500 }, st.b || {}, {
    title: 'NEXUS', icon, backgroundColor: '#0d1014', show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false, spellcheck: false, backgroundThrottling: false }
  }));
  win.setMenuBarVisibility(false);
  if (st.max) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.setUserAgent(win.webContents.getUserAgent().replace(/Electron\/\S+\s?/, '') + ' NexusDesktop/1.0');
  pickFiles(win);
  win.loadURL(HOME);
  /* لينكات السيستم جوه التطبيق، وأي حاجة برّه في المتصفح */
  win.webContents.setWindowOpenHandler(({ url }) => { if (isOxis(url)) openOxis(url); else if (isMail(url)) openMail(url); else if (inside(url)) win.loadURL(url); else ext(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (isOxis(url)) { e.preventDefault(); openOxis(url); } else if (isMail(url)) { e.preventDefault(); openMail(url); } else if (!inside(url) && !url.startsWith('file:')) { e.preventDefault(); ext(url); } });
  /* أي طريقة البريد يتفتح بيها في الشباك الأساسي (تحويل من السيرفر أو لينك): يتنقل لشباك البريد، والسيستم يرجع مكانه */
  win.webContents.on('will-redirect', (e, url, inPlace, isMain) => { if (isMain && isMail(url)) { e.preventDefault(); openMail(url); } });
  win.webContents.on('did-navigate', (e, url) => {
    if (!isMail(url)) return;
    openMail(url); const h = win.webContents.navigationHistory;
    if (h.canGoBack()) h.goBack(); else win.loadURL(HOME);
  });
  /* احتياطي: لو صفحة البريد فضلت في الشباك الأساسي، زرار يرجّع للسيستم */
  win.webContents.on('did-finish-load', () => { if (isMail(win.webContents.getURL())) win.webContents.executeJavaScript(BACKBTN("location.href='/me/'")).catch(() => 0); });
  win.webContents.on('did-fail-load', (e, code, desc, url, main) => { if (main && code !== -3) win.loadFile(path.join(__dirname, 'offline.html')); });
  win.webContents.on('page-title-updated', (e) => { e.preventDefault(); win.setTitle('NEXUS'); });
  ctxMenu(win);
  /* اختصارات: F5 تحديث، Ctrl +/- تكبير */
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F5' || (i.control && i.key.toLowerCase() === 'r')) { win.webContents.reload(); e.preventDefault(); }
    if (i.control && (i.key === '=' || i.key === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    if (i.control && i.key === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    if (i.control && i.key === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  /* قفل الشباك بيخلّي التطبيق شغال جنب الساعة */
  win.on('close', (e) => { saveSt(); if (!quitting) { e.preventDefault(); win.hide(); if (!loadSt().told) { try { fs.writeFileSync(stFile(), JSON.stringify(Object.assign(loadSt(), { told: 1 }))); } catch (x) {} new Notification({ title: 'NEXUS لسه شغال', body: 'التطبيق جنب الساعة عشان إشعارات الطوارئ توصلك. للخروج: كليك يمين على أيقونته ← خروج.', icon }).show(); } } });
  win.on('resize', saveSt); win.on('move', saveSt);
  win.on('closed', () => { win = null; });
}
/* إشعار طوارئ وصل والشباك مستخبي: إشعار ويندوز ويظهر الشباك */
ipcMain.on('nx-emergency', (e, d) => {
  if (!win) return;
  const vis = win.isVisible() && !win.isMinimized() && win.isFocused();
  if (!vis) {
    const n = new Notification({ title: 'إشعار طوارئ · NEXUS', body: String(d && d.text || '').slice(0, 240), icon, urgency: 'critical', timeoutType: 'never' });
    n.on('click', show); n.show();
    win.flashFrame(true); show();
  }
});
ipcMain.on('nx-retry', () => win && win.loadURL(HOME));
function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'tray.png')));
  tray.setToolTip('NEXUS ' + app.getVersion());
  const menu = () => Menu.buildFromTemplate([
    { label: 'افتح NEXUS', click: show },
    { label: 'الإصدار ' + app.getVersion(), enabled: false },
    { label: 'شيّك على تحديثات', click: () => upd.check(() => win, true) },
    { label: 'تحديث', click: () => { show(); win && win.webContents.reload(); } },
    { type: 'separator' },
    { label: 'يفتح مع تشغيل الويندوز', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: (m) => app.setLoginItemSettings({ openAtLogin: m.checked, args: ['--hidden'] }) },
    { type: 'separator' },
    { label: 'خروج', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu()); tray.on('click', show); tray.on('right-click', () => tray.setContextMenu(menu()));
}
app.on('second-instance', show);
app.on('before-quit', () => { quitting = true; BrowserWindow.getAllWindows().forEach((w) => { try { if (w.webContents.debugger.isAttached()) w.webContents.debugger.detach(); } catch (e) {} }); });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  /* تسجيل الدخول يفضل محفوظ بعد قفل البرنامج: كوكيز الجلسة بتاعة السيستم والبريد بتتحفظ 30 يوم بدل ما تتمسح */
  const ORIGIN = new URL(HOME).origin, keep = (c) => c.session && (c.domain || '').replace(/^\./, '') === HOST;
  const persist = (c) => session.defaultSession.cookies.set({ url: ORIGIN + (c.path || '/'), name: c.name, value: c.value, path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite === 'unspecified' ? undefined : c.sameSite, expirationDate: Date.now() / 1000 + 30 * 86400 }).catch(() => 0);
  session.defaultSession.cookies.on('changed', (e, c, cause, removed) => { if (!removed && keep(c)) persist(c); });
  session.defaultSession.cookies.get({}).then((l) => l.filter(keep).forEach(persist)).catch(() => 0);
  app.on('before-quit', () => { session.defaultSession.cookies.flushStore().catch(() => 0); });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['notifications', 'clipboard-sanitized-write', 'media', 'fullscreen'].includes(perm)));
  /* التنزيلات: بيسأل يحفظ فين، وبيفتح الملف بعد ما يخلص */
  session.defaultSession.on('will-download', (e, item) => {
    item.once('done', (ev, state) => { if (state === 'completed') { const n = new Notification({ title: 'اتنزّل الملف', body: path.basename(item.getSavePath()), icon }); n.on('click', () => shell.showItemInFolder(item.getSavePath())); n.show(); } });
  });
  buildTray(); create();
  setTimeout(() => upd.check(() => win, false), 8000);
  setInterval(() => upd.check(() => win, false), 6 * 3600e3);
  if (process.argv.includes('--hidden')) win.once('ready-to-show', () => win.hide());
});
app.on('window-all-closed', (e) => { /* بيفضل شغال جنب الساعة */ });
