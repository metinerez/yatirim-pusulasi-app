/* Android "ana süreç": masaüstündeki main.js'in telefondaki karşılığı.
   Renderer (app.js) yalnızca window.pusula arayüzünü kullanır; burada aynı arayüz cihaz depolamasıyla sağlanır.
   Ağ istekleri Capacitor'ın yerel HTTP katmanından geçer (tarayıcı CORS kısıtı yok). */
import { Buffer } from 'buffer';
globalThis.Buffer = Buffer;
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { FileOpener } from '@capawesome-team/capacitor-file-opener';
import { BackgroundRunner } from '@capacitor/background-runner';
import { Browser } from '@capacitor/browser';
import { registerPlugin } from '@capacitor/core';
const WidgetBridge = registerPlugin('WidgetBridge');   // yerel: ana ekran widget'ını hemen yeniler
const BG = 'com.metinerez.yatirimpusulasi.arkaplan';
// pdf.js: KAP portföy raporları için; uygulamanın içinden yüklenir
globalThis.__pdfjs = async () => { const m = await import('/pdfjs/pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs'; return m; };
const sources = require('../sources');
const core = require('../core');
const api = core.makeApi(sources);
// PC ↔ telefon eşitlemesi (Dropbox); anahtar uygulamanın kendi deposunda
const syncStore = { get: async n => { const v = (await Preferences.get({ key: 'es-' + n })).value; return v ? JSON.parse(v) : null; }, set: async (n, v) => Preferences.set({ key: 'es-' + n, value: JSON.stringify(v) }), del: async n => Preferences.remove({ key: 'es-' + n }) };
const cbSync = [];
const CL = require('../claude');   // Claude (Anthropic) API; anahtar yalnız bu telefonda (Preferences 'claude')
Preferences.remove({ key: 'gemini' }).catch(() => { });   // Gemini kaldırıldı (1.41.0)
const syncer = require('../sync').makeSync({ store: syncStore, dev: 'telefon', getData: () => data, openUrl: u => Browser.open({ url: u }),
  applied: async (added, info) => { await write(); emitData(); cbSync.forEach(f => f(info)); if (added.length) setTimeout(() => refresh('eşitleme', added), 1500); } });
let syncT = null; const syncSoon = ms => { clearTimeout(syncT); syncT = setTimeout(() => syncer.sync('değişiklik').then(r => cbSync.forEach(f => f(r))), ms); };
const VERSION = __APP_VERSION__;
const FILE = 'pusula-veri.json';

let data = null, refreshing = false, queued = null, fullAgain = null;
const cbData = [], cbRefresh = [], cbUpdate = [];
const cnt = d => d ? `${Object.keys(d.assets || {}).length} varlık, ${Object.keys(d.txns || {}).length} işlem` : 'boş';
const emitData = () => { console.log('PUSULA_EMIT ' + cnt(data)); cbData.forEach(f => { try { f(data); } catch (e) { console.error('PUSULA_EMIT_HATA ' + e.message); } }); };
const emitRefresh = s => cbRefresh.forEach(f => { try { f(s); } catch (e) { } });

async function load() {
  try { const r = await Filesystem.readFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8 }); data = JSON.parse(r.data); }
  catch (e) { data = {}; }
  console.log('PUSULA_LOAD ' + cnt(data));
  return data;
}
// Kayıt: 200 ms içinde gelen istekler birleşir, yazmalar sırayla yapılır; bekleyen her çağrı yazma bitince sonuçlanır
let wT = null, wWait = [], wQ = Promise.resolve(), wN = 0;
async function doWrite() {
  const s = JSON.stringify(data), tmp = FILE + '.' + (++wN) + '.tmp';
  await Filesystem.writeFile({ path: tmp, directory: Directory.Data, data: s, encoding: Encoding.UTF8 });
  await Filesystem.rename({ from: tmp, to: FILE, directory: Directory.Data, toDirectory: Directory.Data });
  // Günlük yerel yedek (son 14 gün)
  const day = 'yedek/pusula-' + new Date().toISOString().slice(0, 10) + '.json';
  try { await Filesystem.stat({ path: day, directory: Directory.Data }); } catch (e) { await Filesystem.writeFile({ path: day, directory: Directory.Data, data: s, encoding: Encoding.UTF8, recursive: true }); }
}
function write() {
  return new Promise(res => {
    wWait.push(res); clearTimeout(wT);
    wT = setTimeout(() => { const ws = wWait; wWait = []; wQ = wQ.then(doWrite).catch(e => console.error('kayıt hatası', e)).then(() => ws.forEach(f => f())); }, 200);
  });
}

function lastRefresh() { return data && data.settings && data.settings.main && data.settings.main.lastRefresh; }
// Telefonda güncelleme ancak uygulama açılınca başlar (masaüstü akşam kendiliğinden yeniler) ve tam tur birkaç dakika sürer.
// Bu yüzden önce yalnız eldeki varlıkların fiyatı çekilip ekrana basılır (~10–20 sn), ardından tam tur arkadan gelir.
function heldSyms() { const q = {}; for (const t of Object.values(data.txns || {})) { if (!t || !t.sym) continue; const k = String(t.sym).toUpperCase(), n = +t.qty || 0; q[k] = (q[k] || 0) + (/sat|sell/i.test(t.side || t.kind || '') ? -n : n); } return Object.keys(q).filter(k => q[k] > 1e-9 && data.assets && Object.values(data.assets).some(a => a && String(a.sym).toUpperCase() === k)); }
async function quickThenFull(why) { const h = heldSyms(); if (h.length) { await refresh(why + ' · hızlı', h, true); } return refresh(why); }
function due() {
  const lr = lastRefresh(); if (!lr) return true;
  const last = new Date(lr.at), now = new Date();
  if ((now - last) / 36e5 >= 12) return true;
  return now.getHours() >= 19 && last.toDateString() !== now.toDateString();
}
async function refresh(why, only, fast) {
  if (refreshing) { if (fast) return { busy: true }; if (only && only.length) queued = [...new Set([...(queued || []), ...only])]; else fullAgain = why; return { busy: true }; }
  refreshing = true; emitRefresh({ running: true, msg: fast ? 'Eldeki varlıkların fiyatları çekiliyor…' : 'Veriler çekiliyor…' }); const t0 = Date.now();
  let res;
  const clone = JSON.parse(JSON.stringify(data)), st = data.settings && data.settings.main || {};
  if (!only && st.liteMobile !== false && (await netType()) !== 'wifi') clone.__lite = true;
  if (fast) clone.__fast = true;   // mobil veride ağır indirmeler Wi-Fi'a ertelenir
  const LIM = fast || only ? 5 * 60e3 : 20 * 60e3;   // takılan kaynak "güncelleniyor" durumunu kilitlemesin
  try { res = await Promise.race([sources.refreshAll(clone, msg => emitRefresh({ running: true, msg }), only), new Promise((_, rj) => setTimeout(() => rj(new Error('güncelleme ' + LIM / 60e3 + ' dakikada bitmedi, yarıda kesildi')), LIM))]); }
  catch (e) { res = { patches: {}, errors: [String(e && e.message || e)], updated: [] }; }
  try { core.applyRefresh(data, res, why, only); if (fast) { data.settings.main = { ...(data.settings.main || {}), lastFast: new Date().toISOString() }; } } catch (e) { console.error('applyRefresh', e); }
  try { await write(); } catch (e) { console.error('write', e); } emitData();
  try { const A = data.assets || {}; console.log('PUSULA_OZET ' + JSON.stringify({ why, sn: Math.round((Date.now() - t0) / 1000), varlik: Object.keys(A).length, fiyatli: Object.values(A).filter(a => (a.px || []).length).length, icerikli: Object.values(A).filter(a => (a.hold || []).length).length, hata: (res.errors || []).slice(0, 15), guncellenen: (res.updated || []).length })); } catch (e) { }
  refreshing = false; emitRefresh({ running: false });
  if (fullAgain) { const w = fullAgain; fullAgain = queued = null; setTimeout(() => refresh(w), 500); }
  else if (queued) { const q = queued; queued = null; setTimeout(() => refresh('yeni varlık', q), 500); }
  return { errors: res.errors, updated: res.updated };
}

// Yedekten içe aktarma: .json ya da şifreli .pyk (masaüstüyle aynı biçim: AES-256-GCM, PBKDF2-SHA256)
let rsPend = null;
const { pyDecrypt, rsCheck } = require('../yedek-web');   // masaüstüyle aynı biçim; uyum tests/yedek.test.js ile denenir
function pickFile() {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,.pyk,application/json,application/octet-stream,*/*';
    i.onchange = () => res(i.files && i.files[0] || null); i.addEventListener('cancel', () => res(null)); i.click();
  });
}

// Uygulama içi güncelleme: GitHub'daki "android" sürüm kaydında yeni APK var mı?
// Wi-Fi'da kendiliğinden indirilir; mobil veride önce kullanıcıya sorulur.
const REL = 'https://api.github.com/repos/metinerez/yatirim-pusulasi-app/releases/tags/android';
let updateInfo = null, updAt = 0, dling = false;
const vnum = v => String(v || '0').split('.').map(Number).reduce((a, b) => a * 1000 + (b || 0), 0);
const emitUpd = () => cbUpdate.forEach(f => { try { f(updateInfo); } catch (e) { } });
async function netType() { try { return (await Network.getStatus()).connectionType; } catch (e) { return 'unknown'; } }
async function updDownload() {
  if (!updateInfo || dling) return; dling = true; updateInfo = { ...updateInfo, state: 'downloading', percent: 0 }; emitUpd();
  try {
    const h = await Filesystem.addListener('progress', p => { if (p.contentLength) { updateInfo.percent = Math.round(p.bytes / p.contentLength * 100); emitUpd(); } });
    const r = await Filesystem.downloadFile({ url: updateInfo.url, path: 'guncelleme.apk', directory: Directory.Cache, progress: true });
    try { h.remove(); } catch (e) { }
    updateInfo = { ...updateInfo, state: 'ready', path: r.path || (await Filesystem.getUri({ path: 'guncelleme.apk', directory: Directory.Cache })).uri };
  } catch (e) { updateInfo = { ...updateInfo, state: 'error', message: String(e.message || e).slice(0, 160) }; }
  dling = false; emitUpd();
}
async function updateCheck(manual, asIf) {
  try {
    updAt = Date.now();
    const r = await fetch(REL, { headers: { Accept: 'application/vnd.github+json' } }); const j = await r.json();
    const v = ((j.name || '').match(/(\d+\.\d+\.\d+)/) || [])[1], asset = (j.assets || []).find(a => /\.apk$/.test(a.name));
    if (!(v && asset && vnum(v) > vnum(asIf || VERSION))) return { state: 'none', version: VERSION, current: VERSION };
    if (updateInfo && updateInfo.version === v && /ready|downloading/.test(updateInfo.state)) return { ...updateInfo, current: VERSION };
    const net = await netType();
    updateInfo = { state: net === 'wifi' ? 'available' : 'ask', version: v, url: asset.browser_download_url, mb: Math.round(asset.size / 1e5) / 10, net };
    if (net === 'wifi') updDownload(); else emitUpd();
    return { ...updateInfo, current: VERSION };
  } catch (e) { return { state: 'error', message: String(e.message || e) }; }
}
async function updateInstall() {
  if (!updateInfo) return false;
  if (updateInfo.state !== 'ready') { await updDownload(); if (!updateInfo || updateInfo.state !== 'ready') return false; }
  try { await FileOpener.openFile({ path: updateInfo.path, mimeType: 'application/vnd.android.package-archive' }); }
  catch (e) { console.log('kurulum ekranı açılamadı, tarayıcıya geçiliyor ' + e); try { await Browser.open({ url: updateInfo.url }); } catch (x) { window.open(updateInfo.url, '_blank'); } }
  return true;
}
// Mobil veride bekleyen güncelleme, Wi-Fi'a geçince kendiliğinden iner
Network.addListener('networkStatusChange', st => {
  if (st.connectionType !== 'wifi') return;
  if (updateInfo && updateInfo.state === 'ask') updDownload();
  // Mobil veride hafif güncelleme yapıldıysa Wi-Fi gelince ertelenen ağır kısmı tamamla
  const lr = lastRefresh(); if (lr && lr.lite && data && data.assets && Object.keys(data.assets).length) setTimeout(() => refresh('Wi-Fi bağlandı'), 3000);
});

const notSup = async () => null;
window.pusula = {
  platform: 'android',
  // Ana ekran widget'ı için özet (yalnız biçimlenmiş metinler; adet ve maliyet yok)
  widget: async o => { if (!o || typeof o !== 'object') return false; const v = JSON.stringify({ v: String(o.v || '').slice(0, 24), d: String(o.d || '').slice(0, 24), p: String(o.p || '').slice(0, 12), up: o.up == null ? null : !!o.up, b: String(o.b || '').slice(0, 24), at: String(o.at || '').slice(0, 16) }); await Preferences.set({ key: 'widget', value: v }); let ok = 'yenilendi'; try { await WidgetBridge.refresh(); } catch (e) { ok = 'köprü yok: ' + (e && e.message); } console.log('PUSULA_WIDGET ' + ok + ' ' + v.length); return true; },
  load: async () => { if (!data) await load(); return data; },
  save: async d => { if (d && typeof d === 'object') { data = d; await write(); syncSoon(15000); } return true; },
  syncStatus: () => syncer.status(), syncAuth: () => syncer.authUrl(), syncConnect: async c => { try { return await syncer.connect(c); } catch (e) { return { err: String(e.message || e) }; } }, syncNow: () => syncer.sync('elle'), syncDisconnect: () => syncer.disconnect(), onSync: cb => cbSync.push(cb),
  refresh: only => refresh(Array.isArray(only) && only.length ? (only[0] === '__RADAR' ? 'fırsat radarı' : 'yeni varlık') : 'elle', Array.isArray(only) && only.length ? only : undefined),
  detail: i => api.detail(i), histCloses: s => api.histCloses(s), fundPrices: c => api.fundPrices(c), intraday: s => api.intraday(s), intradayGrid: s => api.intradayGrid(s), liveMoves: s => api.liveMoves(s), pressNews: (s, n) => api.pressNews(s, n), quickChart: s => api.quickChart(s), marketView: (k, c) => api.marketView(k, c),
  bulkPrices: async syms => { let cache = {}; try { cache = JSON.parse((await Filesystem.readFile({ path: 'toplu-fiyat.json', directory: Directory.Cache, encoding: Encoding.UTF8 })).data); } catch (e) { } const out = await api.bulkPrices(syms, cache); if (out) try { await Filesystem.writeFile({ path: 'toplu-fiyat.json', directory: Directory.Cache, data: JSON.stringify(cache), encoding: Encoding.UTF8 }); } catch (e) { } return out; },
  // EVDS anahtarı: yalnızca bu telefonda, uygulamanın kendi deposunda
  evdsKeySet: async k => { if (typeof k !== 'string' || !/^[A-Za-z0-9]{6,80}$/.test(k.trim())) return { ok: false, err: 'Anahtar biçimi geçersiz (yalnız harf ve rakam).' }; k = k.trim(); await Preferences.set({ key: 'evds', value: k }); try { const t = await sources.evdsTest(k); return { ok: true, test: t, enc: false }; } catch (e) { return { ok: true, testErr: String(e.message || e), enc: false }; } },
  aiKeySet: async (k, m) => { k = CL.clean(k); if (!CL.keyOk(k)) return { ok: false, err: 'Anahtar biçimi tanınmadı. Claude Console\'daki API anahtarının tamamını (sk-ant- ile başlar) kopyalayıp yapıştır.' }; const t = await CL.test(k, m); if (!t.ok) return t; await Preferences.set({ key: 'claude', value: k }); return { ...t, enc: true }; },
  aiKeyStatus: async () => { const k = (await Preferences.get({ key: 'claude' })).value; return k ? { set: true, masked: k.slice(0, 10) + '•••' + k.slice(-3) } : { set: false }; },
  aiKeyDel: async () => { await Preferences.remove({ key: 'claude' }); return true; },
  aiChat: async q => { const k = (await Preferences.get({ key: 'claude' })).value; if (!k) return { err: 'Claude anahtarı kayıtlı değil. Daha → Ayarlar → Yapay zekâ.' }; try { return await CL.chat(k, q); } catch (e) { return { err: String(e.message || e) }; } },
  fundFees: async codes => { if (!Array.isArray(codes)) return {}; try { return await sources.fundFeesMany(codes.slice(0, 15)); } catch (e) { return { err: String(e.message || e) }; } },
  aiTest: async m => { const k = (await Preferences.get({ key: 'claude' })).value; return k ? CL.test(k, m) : { ok: false, err: 'Anahtar kayıtlı değil.' }; },
  aiAsk: async q => { const k = (await Preferences.get({ key: 'claude' })).value; if (!k) return { err: 'Claude anahtarı kayıtlı değil. Daha → Ayarlar → Yapay zekâ.' }; try { return await CL.ask(k, q); } catch (e) { return { err: String(e.message || e) }; } },
  evdsKeyStatus: async () => { const k = (await Preferences.get({ key: 'evds' })).value; return k ? { set: true, masked: k.slice(0, 3) + '•••' + k.slice(-2) } : { set: false }; },
  evdsKeyDel: async () => { await Preferences.remove({ key: 'evds' }); return true; },
  evdsTest: async () => { const k = (await Preferences.get({ key: 'evds' })).value; if (!k) return { ok: false, err: 'Anahtar kayıtlı değil.' }; try { return await sources.evdsTest(k); } catch (e) { return { ok: false, err: String(e.message || e) }; } },
  evdsMacro: async force => {
    const k = (await Preferences.get({ key: 'evds' })).value; if (!k) return null;
    try { const c = JSON.parse((await Filesystem.readFile({ path: 'evds-makro.json', directory: Directory.Cache, encoding: Encoding.UTF8 })).data); if (!force && Date.now() - Date.parse(c.at) < 12 * 3600e3) return c; } catch (e) { }
    try { const v = await sources.evdsMacro(k); if (Object.keys(v.s).length) await Filesystem.writeFile({ path: 'evds-makro.json', directory: Directory.Cache, data: JSON.stringify(v), encoding: Encoding.UTF8 }); return v; } catch (e) { return { err: String(e.message || e) }; }
  },
  bkRestorePick: async () => {
    const f = await pickFile(); if (!f) return null;
    try { const txt = await f.text(), j = JSON.parse(txt); if (j && j.pusula === 'sifreli-yedek') { rsPend = { enc: j }; return { file: f.name, need: true, at: j.at }; } const c = rsCheck(txt); rsPend = { d: c.d }; return { file: f.name, need: false, n: c.n, t: c.t }; }
    catch (e) { return { err: String(e.message || e) }; }
  },
  bkRestoreUnlock: async pass => { if (!rsPend || !rsPend.enc) return { err: 'Önce dosya seç.' }; try { const c = rsCheck(await pyDecrypt(rsPend.enc, pass)); rsPend.d = c.d; return { ok: true, n: c.n, t: c.t }; } catch (e) { return { err: /operation|decrypt/i.test(String(e.name + e.message)) ? 'Parola yanlış ya da dosya bozuk.' : String(e.message || e) }; } },
  bkRestoreDo: async () => {
    if (!rsPend || !rsPend.d) return { err: 'Geri yüklenecek veri hazır değil.' };
    try { if (data && data.assets && Object.keys(data.assets).length) await Filesystem.writeFile({ path: 'yedek/geri-yukleme-oncesi-' + Date.now() + '.json', directory: Directory.Data, data: JSON.stringify(data), encoding: Encoding.UTF8, recursive: true }); } catch (e) { }
    data = rsPend.d; rsPend = null; await write(); emitData(); setTimeout(() => refresh('geri yükleme'), 1500); return { ok: true };
  },
  bkPassStatus: async () => ({ on: false, plain: 0, dir: false, android: true }), bkPassSet: notSup, bkPassDel: notSup, bkPlainClean: notSup,
  backupVerify: notSup, writeMobile: async () => true, mobileStatus: async () => ({ android: true }),
  pickBackupDir: notSup, backupNow: notSup, loginItem: notSup, openFolder: notSup,
  attachment: async o => { if (o && o.url) { try { await Browser.open({ url: o.url }); } catch (e) { window.open(o.url, '_blank'); } } return null; },
  updateStatus: async () => updateInfo, updateCheck: () => updateCheck(true), updateInstall, onUpdate: cb => cbUpdate.push(cb),
  notify: async (title, body, sym) => { try { const p = await LocalNotifications.checkPermissions(); if (p.display !== 'granted') await LocalNotifications.requestPermissions(); await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Math.random() * 2e9), title: String(title).slice(0, 80), body: String(body).slice(0, 400), autoCancel: true, extra: { sym: sym ? String(sym).slice(0, 24) : '' } }] }); } catch (e) { } return true; },
  // Arka plan bildirimleri: ekran portföy özetini ve alarmları arka plan görevine iletir
  bgConfig: async cfg => { try { await BackgroundRunner.dispatchEvent({ label: BG, event: 'config', details: cfg }); return true; } catch (e) { console.log('ARKAPLAN config hatası ' + e); return false; } },
  bgPerm: async () => { try { const p = await BackgroundRunner.checkPermissions(); if (p.notifications !== 'granted') await BackgroundRunner.requestPermissions({ apis: ['notifications'] }); } catch (e) { } try { const q = await LocalNotifications.checkPermissions(); if (q.display !== 'granted') await LocalNotifications.requestPermissions(); } catch (e) { } return true; },
  bgLog: async () => { try { return await BackgroundRunner.dispatchEvent({ label: BG, event: 'log', details: {} }); } catch (e) { return { log: [] }; } },
  bgTest: async () => { try { await BackgroundRunner.dispatchEvent({ label: BG, event: 'check', details: { test: true } }); return true; } catch (e) { return String(e.message || e); } },
  version: async () => VERSION,
  onData: cb => cbData.push(cb), onRefresh: cb => cbRefresh.push(cb)
};

// Dış bağlantılar (KAP, haber, rapor) uygulama içi tarayıcı sekmesinde açılsın
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="http"]'); if (!a) return; e.preventDefault(); Browser.open({ url: a.href }).catch(() => window.open(a.href, '_blank')); }, true);

// Açılış: veri yükle, gerekiyorsa güncelle; uygulama öne gelince yeniden kontrol et
(async () => {
  await load();
  setTimeout(() => { if (data && data.assets && Object.keys(data.assets).length && due()) quickThenFull('açılış'); }, 4000);
  setTimeout(updateCheck, 15000);
  setTimeout(() => syncer.sync('açılış').then(r => cbSync.forEach(f => f(r))), 6000); setInterval(() => { if (!document.hidden) syncer.sync('düzenli'); }, 10 * 60e3);
  App.addListener('resume', () => { syncer.sync('uygulama açıldı').then(r => cbSync.forEach(f => f(r))); if (Date.now() - updAt > 6 * 3600e3) updateCheck(); if (data && data.assets && Object.keys(data.assets).length && due()) quickThenFull('uygulama açıldı'); });
  // Test bağlantıları yalnızca derlemeye özel rastgele anahtarla çalışır (başka uygulama ya da web sayfası tetikleyemesin)
  const TT = typeof __TEST_TOKEN__ !== 'undefined' ? __TEST_TOKEN__ : '', testOk = u => TT.length >= 16 && new RegExp('[?&]k=' + TT + '(&|$)').test(u);
  // Test ve kısayol bağlantıları: yatirimpusulasi://ornek (yalnız boş uygulamada örnek veri), yatirimpusulasi://git/<sayfa>
  // Bildirime dokunma: uygulama içi bildirimler (LocalNotifications) ve arka plan bildirimleri (yatirimpusulasi://bildirim?t=pusula:SEMBOL)
  const notifTap = async sym => { for (let k = 0; k < 40 && !window.pusulaNotifTap; k++) await new Promise(r => setTimeout(r, 250)); const r = window.pusulaNotifTap ? await window.pusulaNotifTap(sym) : 'hazır değil'; console.log('PUSULA_BILDIRIM_DOKUNMA ' + (sym || '-') + ' → ' + r); };
  const notifUrl = u => { const m = String(u || '').match(/\/\/bildirim\?t=([^&#]*)/); if (!m) return false; notifTap(decodeURIComponent(m[1]).replace(/^pusula:/, '')); return true; };
  LocalNotifications.addListener('localNotificationActionPerformed', a => { const x = a && a.notification && a.notification.extra; notifTap(x && x.sym || ''); }).catch(() => { });
  // Android geri tuşu/hareketi: açık panel ya da çekmece varsa kapat; yoksa uygulama içinde bir önceki ekrana dön (ör. hisseden fona); en başta uygulamayı arka plana al
  App.addListener('backButton', ({ canGoBack }) => {
    const q = s => document.querySelector(s), bp = q('#bellPanel'), hp = q('#hlPanel'), ds = q('#dahaSheet'), dr = document.querySelector('.drawer.on');
    let r;
    if (bp && !bp.hidden) { bp.hidden = true; r = 'bildirim paneli'; }
    else if (dr) { dr.classList.remove('on'); dr.setAttribute('aria-hidden', 'true'); r = 'çekmece'; }
    else if (ds && !ds.hidden) { ds.hidden = true; r = 'daha'; }
    else if (hp && !hp.hidden) { hp.hidden = true; r = 'özet paneli'; }
    else if (canGoBack || history.length > 1 && location.hash && location.hash !== '#ana') { history.back(); r = 'geri'; }
    else if (location.hash && location.hash !== '#ana') { location.hash = 'ana'; r = 'ana'; }
    else { App.minimizeApp().catch(() => { }); r = 'arka plan'; }
    if (TT) console.log('PUSULA_GERI ' + r + ' ' + canGoBack + ' ' + location.hash);
  }).catch(() => { });
  App.getLaunchUrl().then(r => r && r.url && notifUrl(r.url)).catch(() => { });
  App.addListener('appUrlOpen', async ev => {
    const u = String(ev.url || ''); if (notifUrl(u)) return;
    if (/\/\/ornek/.test(u) && testOk(u)) setTimeout(async () => { try { const f = await sources.bistFind('DMLKT'), h = f ? await sources.bistHist(f.code, null) : []; console.log('PUSULA_BIST ' + JSON.stringify({ f, n: h.length, son: h[h.length - 1] })); } catch (e) { console.log('PUSULA_BIST HATA ' + (e && e.message)); } }, 5000);
    if (/\/\/ornek/.test(u) && testOk(u) && !(data && data.txns && Object.keys(data.txns).length)) { const r = await (window.CapacitorWebFetch || fetch)('/data/ornek-test.json'), demo = await r.json(); data = { ...(data || {}), assets: { ...((data && data.assets) || {}), ...demo.assets }, txns: demo.txns }; await write(); emitData(); setTimeout(() => refresh('örnek veri'), 1500); return; }
    const m = u.match(/\/\/git\/([a-z0-9-]+)/i); if (m) { location.hash = m[1]; setTimeout(() => scrollTo(0, 0), 300); }
    const an = u.match(/\/\/analiz\/([A-Za-z0-9.-]+)/); if (an && window.pusulaGo) window.pusulaGo(an[1].toUpperCase());
    if (/\/\/guncellehizli/.test(u) && testOk(u)) { for (let k = 0; k < 120 && refreshing; k++) await new Promise(r => setTimeout(r, 2000)); quickThenFull('test'); }
    else if (/\/\/guncelle/.test(u)) refresh('test');
    // Test: uygulama kendini eski sürüm sanıp yayındaki APK'yı indirir ve kurulum ekranını açar
    if (/\/\/guncellemetest/.test(u) && testOk(u)) { await updateCheck(true, '0.0.1'); for (let k = 0; k < 60 && updateInfo && updateInfo.state !== 'ready'; k++) { if (updateInfo.state === 'ask' || updateInfo.state === 'available') updDownload(); await new Promise(r => setTimeout(r, 2000)); } console.log('GUNCELLEME_TEST ' + JSON.stringify(updateInfo)); if (updateInfo && updateInfo.state === 'ready') { const ok = await updateInstall(); console.log('GUNCELLEME_TEST kurulum açıldı ' + ok); } }
    if (/\/\/dropboxtest/.test(u) && testOk(u)) { try { await syncStore.set('dropbox-pkce', { v: 'testdogrulayici0123456789abcdefghijklmnopqrstuvwxyz', at: Date.now() }); const r = await syncer.connect('gecersizkod1234567890'); console.log('PUSULA_DBX ' + JSON.stringify(r)); } catch (e) { console.log('PUSULA_DBX hata ' + (e.message || e)); } }
    if (/\/\/bgtest/.test(u) && testOk(u)) { const r = await window.pusula.bgTest(); console.log('ARKAPLAN test tetiklendi ' + r); }
  });
})();
