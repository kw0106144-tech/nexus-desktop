/* تحديث تلقائي من GitHub Releases: بيشيّك على نسخة أحدث، ينزّلها ويثبّتها بصمت ويفتح التطبيق تاني */
const { app, dialog, net, shell } = require('electron');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const REPO = 'kw0106144-tech/nexus-desktop';
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
let busy = false, skipped = '';
const RAW = `https://raw.githubusercontent.com/${REPO}/updates/`;
async function latest() {
  /* قناة التحديثات: ملف latest.json وجنبه ملف التثبيت في فرع updates */
  try {
    const r = await net.fetch((process.env.NX_UPD_RAW || RAW) + 'latest.json?t=' + Date.now(), { headers: { 'User-Agent': 'NEXUS-Desktop', 'Cache-Control': 'no-cache' } });
    if (r.ok) { const j = await r.json(); if (j.version && j.file) return { v: String(j.version), url: (process.env.NX_UPD_RAW || RAW) + encodeURIComponent(j.file), size: Number(j.size) || 0, sha256: String(j.sha256 || ''), notes: String(j.notes || '').slice(0, 600) }; }
  } catch (e) { /* نجرّب الـ Releases */ }
  const r = await net.fetch((process.env.NX_UPD_API || 'https://api.github.com/repos/') + `${REPO}/releases/latest`, { headers: { 'User-Agent': 'NEXUS-Desktop', Accept: 'application/vnd.github+json' } });
  if (!r.ok) return null;
  const j = await r.json(), v = String(j.tag_name || '').replace(/^v/, ''), a = (j.assets || []).find((x) => /\.exe$/i.test(x.name));
  return v && a ? { v, url: a.browser_download_url, size: a.size, sha256: '', notes: String(j.body || '').slice(0, 600) } : null;
}
async function download(u, dest, win, sha) {
  const r = await net.fetch(u, { headers: { 'User-Agent': 'NEXUS-Desktop' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const total = Number(r.headers.get('content-length')) || 0, out = fs.createWriteStream(dest), rd = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.write(Buffer.from(value)); got += value.length; if (win && total) win.setProgressBar(got / total); }
  await new Promise((res, rej) => { out.end(res); out.on('error', rej); });
  if (win) win.setProgressBar(-1);
  if (total && fs.statSync(dest).size !== total) throw new Error('الملف مانزلش كامل');
  if (sha) { const h = require('crypto').createHash('sha256').update(fs.readFileSync(dest)).digest('hex'); if (h !== sha.toLowerCase()) { fs.unlinkSync(dest); throw new Error('ملف التحديث مش سليم'); } }
}
async function check(getWin, manual) {
  if (busy || process.platform !== 'win32' && !process.env.NX_UPD_TEST) return;
  busy = true;
  try {
    const l = await latest(), cur = app.getVersion();
    if (!l || !newer(l.v, cur)) { if (manual) dialog.showMessageBox({ type: 'info', title: 'NEXUS', message: 'عندك آخر نسخة', detail: 'الإصدار ' + cur, buttons: ['تمام'] }); return; }
    if (!manual && skipped === l.v) return;
    const win = getWin();
    const { response } = process.env.NX_UPD_TEST ? { response: 0 } : await dialog.showMessageBox(win && win.isVisible() ? win : null, { type: 'info', title: 'تحديث NEXUS', message: `فيه تحديث جديد لـ NEXUS (${l.v})`, detail: (l.notes ? l.notes + '\n\n' : '') + `الإصدار اللي عندك ${cur}. التحديث بياخد دقيقة، والتطبيق هيقفل ويفتح تاني لوحده.`, buttons: ['حدّث دلوقتي', 'بعدين'], defaultId: 0, cancelId: 1 });
    if (response !== 0) { skipped = l.v; return; }
    const dest = path.join(app.getPath('temp'), `NEXUS-Setup-${l.v}.exe`);
    await download(l.url, dest, win, l.sha256);
    if (process.env.NX_UPD_TEST) { console.log('UPDATE DOWNLOADED', dest, fs.statSync(dest).size); return; }
    spawn(dest, ['/S', '/UPDATE'], { detached: true, stdio: 'ignore' }).unref();
    app.exit(0);
  } catch (e) {
    if (process.env.NX_UPD_TEST) console.log('UPDATE ERROR', e && e.stack || e);
    if (manual) dialog.showMessageBox({ type: 'warning', title: 'NEXUS', message: 'مقدرتش أحدّث دلوقتي', detail: String(e.message || e) + '\nجرّب تاني بعد شوية.', buttons: ['تمام'] });
  } finally { busy = false; }
}
module.exports = { check, newer };
