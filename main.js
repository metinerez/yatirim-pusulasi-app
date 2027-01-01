// Yatırım Pusulası — masaüstü ana süreç
const { app, BrowserWindow, ipcMain, shell, Notification, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const sources = require('./sources');
const core = require('./core'), api = core.makeApi(sources);
// PC ↔ telefon eşitlemesi (Dropbox). Dropbox anahtarı işletim sisteminin şifreli deposunda (safeStorage) durur.
// İşletim sisteminin şifreli deposu (Windows'ta DPAPI). Electron'un yeni (eşzamansız) işlevleri; eski sürümle şifrelenmiş veriyi de açar.
// Açılamayan veri için null döner; çağıran taraf asla şifresiz yazmaya geri dönmez.
const SEC = { avail: null };
async function secAvail() { const { safeStorage } = require('electron'); if (SEC.avail == null) { try { SEC.avail = safeStorage.isAsyncEncryptionAvailable ? await safeStorage.isAsyncEncryptionAvailable() : safeStorage.isEncryptionAvailable(); } catch (e) { SEC.avail = false; } } return SEC.avail; }
async function secEnc(str) { const { safeStorage } = require('electron'); if (!(await secAvail())) return null; return safeStorage.encryptStringAsync ? await safeStorage.encryptStringAsync(String(str)) : safeStorage.encryptString(String(str)); }
async function secDec(buf, file) { const { safeStorage } = require('electron');
  if (safeStorage.decryptStringAsync) { const r = await safeStorage.decryptStringAsync(buf); const v = typeof r === 'string' ? r : r && r.result; if (r && r.shouldReEncrypt && file && v != null) { try { const b = await secEnc(v); if (b) fs.writeFileSync(file, b, { mode: 0o600 }); } catch (e) { } } return v; }
  return safeStorage.decryptString(buf); }
// Anahtar dosyası: şifreli (ikili) ya da şifreleme yoksa {"k": ...} düz JSON
async function keyRead(file) { try { const b = fs.readFileSync(file); if (b[0] === 0x7b) return JSON.parse(b.toString()).k; return await secDec(b, file); } catch (e) { return null; } }
async function keyWrite(file, k) { const b = await secEnc(k); fs.writeFileSync(file, b || Buffer.from(JSON.stringify({ k })), { mode: 0o600 }); return !!b; }
const SYNC_DIR = () => path.join(app.getPath('userData'), 'esitleme');
const syncStore = {
  async get(n) { try { const f = path.join(SYNC_DIR(), n + '.json'), b = fs.readFileSync(f); return JSON.parse(n === 'dropbox' && b[0] !== 0x7b ? await secDec(b, f) : b.toString()); } catch (e) { return null; } },
  async set(n, v) { fs.mkdirSync(SYNC_DIR(), { recursive: true }); const s = JSON.stringify(v), enc = n === 'dropbox' ? await secEnc(s) : null; fs.writeFileSync(path.join(SYNC_DIR(), n + '.json'), enc || s, { mode: 0o600 }); },
  async del(n) { try { fs.unlinkSync(path.join(SYNC_DIR(), n + '.json')); } catch (e) { } }
};
const syncer = require('./sync').makeSync({ store: syncStore, dev: 'pc', getData: () => data, openUrl: u => shell.openExternal(u),
  applied: async (added, info) => { write(); send('data', data); send('sync', info); if (added.length) setTimeout(() => refresh('eşitleme', added), 1500); } });
let syncT = null; const syncSoon = ms => { clearTimeout(syncT); syncT = setTimeout(() => syncer.sync('değişiklik').then(r => send('sync', r)), ms); };
let autoUpdater = null; try { ({ autoUpdater } = require('electron-updater')); } catch (e) { }

const SELFTEST = process.argv.includes('--selftest');
const HIDDEN = process.argv.includes('--gizli');
if (SELFTEST) app.setPath('userData', path.join(process.cwd(), 'selftest-data'));
app.setAppUserModelId('com.metinerez.yatirimpusulasi');

if (!SELFTEST && !app.requestSingleInstanceLock()) { app.quit(); }

let win = null, data = null, refreshing = false;
const DATA = () => path.join(app.getPath('userData'), 'pusula-veri.json');
const send = (ch, payload) => { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); };

/* ---------- Yerel depolama ---------- */
function load() {
  try { data = JSON.parse(fs.readFileSync(DATA(), 'utf8')); } catch (e) { data = null; }
  if (!data) {
    try { data = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'baslangic.json'), 'utf8')); } catch (e) { data = {}; }
    write();
  }
  return data;
}
function write() {
  const f = DATA(), tmp = f + '.tmp';
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, f);
  backup();
}
function backup() {
  try {
    const dir = path.join(app.getPath('userData'), 'yedek'); fs.mkdirSync(dir, { recursive: true });
    const name = `pusula-${new Date().toISOString().slice(0, 10)}.json`, f = path.join(dir, name);
    if (!fs.existsSync(f)) fs.copyFileSync(DATA(), f);
    const all = fs.readdirSync(dir).filter(x => x.startsWith('pusula-')).sort();
    for (const old of all.slice(0, Math.max(0, all.length - 30))) fs.unlinkSync(path.join(dir, old));
  } catch (e) { }
  extBackup();
}
// Seçilen klasörün adı zaten YatirimPusulasi ise içine yeni bir YatirimPusulasi açma
const subDir = dir => /^yatirimpusulasi$/i.test(path.basename(dir)) ? dir : path.join(dir, 'YatirimPusulasi');
// Kullanıcının seçtiği klasöre (OneDrive / Google Drive gibi) ikinci yedek: güncel kopya + günlük kopyalar
let extAt = 0;
function extBackup(force) {
  try {
    const dir = data && data.settings && data.settings.main && data.settings.main.backupDir; if (!dir || !fs.existsSync(dir)) return;
    if (!force && Date.now() - extAt < 10 * 60e3) return; extAt = Date.now();
    const sub = subDir(dir); fs.mkdirSync(sub, { recursive: true });
    const K = bkKey();
    if (!K && fs.existsSync(BK_F())) { console.error('yedek atlandı: şifreli yedek anahtarı henüz açılamadı (şifresiz yazılmaz)'); return; }
    if (K) { const enc = bkEncrypt(fs.readFileSync(DATA()), K); fs.writeFileSync(path.join(sub, 'pusula-veri.pyk'), enc); const day = path.join(sub, `pusula-${new Date().toISOString().slice(0, 10)}.pyk`); if (!fs.existsSync(day)) fs.writeFileSync(day, enc); }
    else { fs.copyFileSync(DATA(), path.join(sub, 'pusula-veri.json')); const day = path.join(sub, `pusula-${new Date().toISOString().slice(0, 10)}.json`); if (!fs.existsSync(day)) fs.copyFileSync(DATA(), day); }
    const all = fs.readdirSync(sub).filter(x => /^pusula-\d{4}/.test(x)).sort();
    for (const old of all.slice(0, Math.max(0, all.length - 30))) fs.unlinkSync(path.join(sub, old));
    data.settings.main.backupAt = new Date().toISOString();
  } catch (e) { }
}
// Şifreli yedek: AES-256-GCM, anahtar paroladan PBKDF2-SHA256 (600 bin tur) ile türetilir. Parola saklanmaz;
// türetilmiş anahtar yalnız bu bilgisayarda işletim sisteminin şifreli deposunda (safeStorage) durur.
const crypto = require('crypto');
const BK_F = () => path.join(app.getPath('userData'), 'yedek-sifre.key'), BK_IT = 600000;
let bkCache;
// Yedek anahtarı açılışta (eşzamansız) belleğe alınır. bkKey(): yüklü değilse undefined, dosya yoksa null.
async function bkLoad() {
  if (!fs.existsSync(BK_F())) { bkCache = null; return null; }
  try { const b = fs.readFileSync(BK_F()); const j = JSON.parse(b[0] === 0x7b ? b.toString() : await secDec(b, BK_F())); bkCache = { salt: Buffer.from(j.salt, 'base64'), key: Buffer.from(j.key, 'base64'), it: j.it }; }
  catch (e) { bkCache = undefined; console.error('yedek anahtarı açılamadı', e && e.message); }
  return bkCache;
}
function bkKey() { return bkCache; }
const { bkEncrypt, bkDecrypt: bkDecrypt0, bkDerive } = require('./yedek-node');
const bkDecrypt = (j, pass) => bkDecrypt0(j, pass, BK_IT);
function bkPlainFiles() { const dir = data && data.settings && data.settings.main && data.settings.main.backupDir; if (!dir || !fs.existsSync(dir)) return []; const sub = subDir(dir); try { return fs.readdirSync(sub).filter(x => /^pusula-(veri|\d{4}-\d{2}-\d{2})\.json$/.test(x)).map(x => path.join(sub, x)); } catch (e) { return []; } }
ipcMain.handle('bk-pass-status', () => ({ on: !!bkKey(), plain: bkPlainFiles().length, dir: !!(data && data.settings && data.settings.main && data.settings.main.backupDir) }));
ipcMain.handle('bk-pass-set', async (e, pass) => {
  pass = String(pass || ''); if (pass.length < 8) return { ok: false, err: 'Parola en az 8 karakter olmalı.' };
  const { salt, key } = await bkDerive(pass, BK_IT);
  const j = JSON.stringify({ salt: salt.toString('base64'), key: key.toString('base64'), it: BK_IT });
  const encB = await secEnc(j); fs.writeFileSync(BK_F(), encB || Buffer.from(j), { mode: 0o600 }); bkCache = undefined; await bkLoad();
  // Kendi kendini doğrula: şifrele → aynı parolayla çöz
  try { const t = JSON.parse(bkEncrypt(Buffer.from('dogrulama'), bkKey())); if (bkDecrypt(t, pass).toString() !== 'dogrulama') throw new Error('doğrulama'); } catch (err) { try { fs.unlinkSync(BK_F()); } catch (x) { } bkCache = undefined; return { ok: false, err: 'Şifreleme doğrulanamadı: ' + err.message }; }
  extBackup(true); return { ok: true, enc: !!encB, plain: bkPlainFiles().length };
});
ipcMain.handle('bk-pass-del', () => { try { fs.unlinkSync(BK_F()); } catch (e) { } bkCache = undefined; return true; });
// Şifreli kopyalar yazıldıktan sonra bulut klasöründeki eski şifresiz kopyaları kaldır (yalnız kullanıcı isteyince)
ipcMain.handle('bk-plain-clean', () => {
  if (!bkKey()) return { ok: false, err: 'Önce yedek parolası belirle.' };
  const dir = subDir(data.settings.main.backupDir); if (!fs.existsSync(path.join(dir, 'pusula-veri.pyk'))) return { ok: false, err: 'Şifreli yedek henüz yazılmamış; önce "Şimdi yedekle".' };
  let n = 0; for (const f of bkPlainFiles()) { try { fs.unlinkSync(f); n++; } catch (e) { } } return { ok: true, n };
});
// Geri yükleme: .json (şifresiz) ya da .pyk (şifreli) yedeği seç, doğrula, önce mevcut veriyi kenara kopyala, sonra yükle
let rsPend = null;
function rsCheck(buf) { const d = JSON.parse(buf.toString('utf8')); if (!d || typeof d !== 'object' || !d.assets || typeof d.assets !== 'object') throw new Error('Bu dosya bir Yatırım Pusulası yedeği değil.'); return { d, n: Object.keys(d.assets).length, t: Object.keys(d.txns || {}).length }; }
ipcMain.handle('bk-restore-pick', async (e, testPath) => {
  let f = testPath && SELFTEST ? testPath : null;
  if (!f) { const r = await dialog.showOpenDialog(win, { title: 'Geri yüklenecek yedeği seç', filters: [{ name: 'Pusula yedeği', extensions: ['json', 'pyk'] }], properties: ['openFile'] }); if (r.canceled) return null; f = r.filePaths[0]; }
  try {
    const raw = fs.readFileSync(f), j = JSON.parse(raw.toString('utf8'));
    if (j && j.pusula === 'sifreli-yedek') { rsPend = { f, enc: j }; return { file: path.basename(f), need: true, at: j.at }; }
    const c = rsCheck(raw); rsPend = { f, d: c.d }; return { file: path.basename(f), need: false, n: c.n, t: c.t };
  } catch (err) { return { err: String(err.message || err) }; }
});
ipcMain.handle('bk-restore-unlock', (e, pass) => {
  if (!rsPend || !rsPend.enc) return { err: 'Önce dosya seç.' };
  try { const c = rsCheck(bkDecrypt(rsPend.enc, pass)); rsPend.d = c.d; return { ok: true, n: c.n, t: c.t }; } catch (err) { return { err: /auth|unable|bad decrypt/i.test(String(err.message)) ? 'Parola yanlış ya da dosya bozuk.' : String(err.message || err) }; }
});
ipcMain.handle('bk-restore-do', () => {
  if (!rsPend || !rsPend.d) return { err: 'Geri yüklenecek veri hazır değil.' };
  try {
    const dir = path.join(app.getPath('userData'), 'yedek'); fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(DATA(), path.join(dir, `geri-yukleme-oncesi-${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
    const keep = data && data.settings && data.settings.main ? { backupDir: data.settings.main.backupDir } : {};
    data = rsPend.d; rsPend = null; data.settings = data.settings || {}; data.settings.main = { ...(data.settings.main || {}), ...Object.fromEntries(Object.entries(keep).filter(([, v]) => v)) };
    write(); send('data', data); if (!SELFTEST) setTimeout(() => win && win.reload(), 600); return { ok: true };
  } catch (err) { return { err: String(err.message || err) }; }
});
// Telefon için özet: bulut klasörüne pusula-mobil.json (yalnız yedek klasörü seçiliyse)
let mobAt = 0, mobPend = null, mobTimer = null, mobStat = { at: null, err: null, path: null };
function mobWrite() {
  mobTimer = null; const json = mobPend; mobPend = null; if (!json) return;
  try {
    const dir = data && data.settings && data.settings.main && data.settings.main.backupDir;
    if (!dir) { mobStat = { at: null, err: 'Yedek klasörü seçilmemiş', path: null }; return; }
    if (!fs.existsSync(dir)) { mobStat = { at: null, err: 'Yedek klasörüne ulaşılamıyor: ' + dir, path: null }; return; }
    mobAt = Date.now(); const sub = subDir(dir); fs.mkdirSync(sub, { recursive: true });
    const f = path.join(sub, 'pusula-mobil.json'), tmp = f + '.tmp'; fs.writeFileSync(tmp, json); fs.renameSync(tmp, f);
    mobStat = { at: new Date().toISOString(), err: null, path: f, size: json.length };
  } catch (err) { mobStat = { at: null, err: String(err && err.message || err), path: null }; }
}
ipcMain.handle('write-mobile', (e, json, now) => {
  if (typeof json !== 'string' || json.length > 8e6) return mobStat;
  try { if (SELFTEST) fs.writeFileSync(path.join(app.getPath('userData'), 'pusula-mobil.json'), json); } catch (err) { }
  mobPend = json;
  if (now) { clearTimeout(mobTimer); mobWrite(); return mobStat; }
  if (!mobTimer) mobTimer = setTimeout(mobWrite, Math.max(0, 60e3 - (Date.now() - mobAt)));
  return mobStat;
});
ipcMain.handle('mobile-status', () => mobStat);
ipcMain.handle('pick-backup-dir', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Yedek klasörünü seç (ör. OneDrive)', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('backup-now', () => { extBackup(true); return data.settings && data.settings.main && data.settings.main.backupAt; });

/* ---------- Veri güncelleme ---------- */
function lastRefresh() { return data && data.settings && data.settings.main && data.settings.main.lastRefresh; }
function due() {
  const lr = lastRefresh(); if (!lr) return true;
  const last = new Date(lr.at), now = new Date();
  if ((now - last) / 36e5 >= 12) return true;
  return now.getHours() >= 19 && last.toDateString() !== now.toDateString();
}
let queued = null;
async function refresh(why, only) {
  if (refreshing) { if (only && only.length) queued = [...new Set([...(queued || []), ...only])]; return { busy: true }; }
  refreshing = true; send('refresh-state', { running: true, msg: 'Veriler çekiliyor…' });
  let res;
  // Güvence: bir kaynak takılsa ya da uygulama sırasında hata çıksa bile "güncelleniyor" durumu kilitli kalmaz (önceden program yeniden açılana dek güncelleme yapılmıyordu)
  const LIM = only ? 5 * 60e3 : 20 * 60e3;
  try {
    try { res = await Promise.race([sources.refreshAll(JSON.parse(JSON.stringify(data)), msg => send('refresh-state', { running: true, msg }), only), new Promise((_, rj) => setTimeout(() => rj(new Error('güncelleme ' + LIM / 60e3 + ' dakikada bitmedi, yarıda kesildi')), LIM))]); }
    catch (e) { res = { patches: {}, errors: [String(e && e.message || e)], updated: [] }; }
    try { core.applyRefresh(data, res, why, only); } catch (e) { console.error('applyRefresh', e); (data.settings ||= {}).lastRefreshErr = { at: new Date().toISOString(), msg: String(e && e.message || e).slice(0, 300) }; }
    try { write(); } catch (e) { console.error('write', e); }
    send('data', data);
  } finally { refreshing = false; send('refresh-state', { running: false }); }
  if (queued) { const q = queued; queued = null; setTimeout(() => refresh('yeni varlık', q), 500); }
  return { errors: res.errors, updated: res.updated };
}

/* ---------- IPC ---------- */
ipcMain.handle('load', () => data);
ipcMain.handle('save', (e, d) => { if (d && typeof d === 'object') { data = d; write(); syncSoon(20000); } return true; });
ipcMain.handle('sync-status', () => syncer.status());
ipcMain.handle('sync-auth', () => syncer.authUrl());
ipcMain.handle('sync-connect', async (e, code) => { try { return await syncer.connect(code); } catch (err) { return { err: String(err.message || err) }; } });
ipcMain.handle('sync-now', () => syncer.sync('elle'));
ipcMain.handle('sync-disconnect', () => syncer.disconnect());
ipcMain.handle('refresh', (e, only) => refresh(Array.isArray(only) && only.length ? (only[0] === '__RADAR' ? 'fırsat radarı' : 'yeni varlık') : 'elle', Array.isArray(only) ? only.map(String).slice(0, 50) : null));
ipcMain.handle('open-folder', () => shell.openPath(app.getPath('userData')));
ipcMain.handle('version', () => app.getVersion());
ipcMain.handle('login-item', (e, on) => {
  if (on === true || on === false) app.setLoginItemSettings({ openAtLogin: on, args: ['--gizli'] });
  return app.getLoginItemSettings({ args: ['--gizli'] }).openAtLogin;
});
// KAP bildirim detayı ve ekleri (uygulama içinde)
ipcMain.handle('detail', (e, index) => api.detail(index));
// Toplu sinyal testi için BIST fiyatları (5 yıl günlük; diskte 24 saat önbellek)
ipcMain.handle('bulk-prices', async (e, syms) => {
  const f = path.join(app.getPath('userData'), 'toplu-fiyat.json'); let cache = {};
  try { cache = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (err) { }
  const out = await api.bulkPrices(syms, cache); if (out) try { fs.writeFileSync(f, JSON.stringify(cache)); } catch (err) { } return out;
});
// TCMB EVDS anahtarı: yalnızca bu bilgisayarda, işletim sisteminin şifreli deposuyla (yedeğe ve telefona gitmez)
const EVDS_F = () => path.join(app.getPath('userData'), 'evds.key');
function evdsKey() { return keyRead(EVDS_F()); }
ipcMain.handle('evds-key-set', async (e, k) => {
  if (typeof k !== 'string' || !/^[A-Za-z0-9]{6,80}$/.test(k.trim())) return { ok: false, err: 'Anahtar biçimi geçersiz (yalnız harf ve rakam).' };
  k = k.trim(); const enc = await keyWrite(EVDS_F(), k);
  try { const t = await sources.evdsTest(k); return { ok: true, test: t, enc }; } catch (err) { return { ok: true, testErr: String(err.message || err), enc }; }
});
ipcMain.handle('evds-key-status', async () => { const k = await evdsKey(); return k ? { set: true, masked: k.slice(0, 3) + '•••' + k.slice(-2) } : { set: false }; });
ipcMain.handle('evds-key-del', async () => { try { fs.unlinkSync(EVDS_F()); } catch (e) { } return true; });
ipcMain.handle('evds-macro', async (e, force) => {
  const k = await evdsKey(); if (!k) return null; const f = path.join(app.getPath('userData'), 'evds-makro.json');
  try { const c = JSON.parse(fs.readFileSync(f, 'utf8')); if (!force && Date.now() - Date.parse(c.at) < 12 * 3600e3) return c; } catch (err) { }
  try { const v = await sources.evdsMacro(k); if (Object.keys(v.s).length) fs.writeFileSync(f, JSON.stringify(v)); return v; } catch (err) { return { err: String(err.message || err) }; }
});
// Claude (Anthropic) API anahtarı: yalnızca bu bilgisayarda, işletim sisteminin şifreli deposunda. Kullandıkça ödenir; Claude Pro aboneliğinden ayrıdır.
const CL = require('./claude');
const CLA_F = () => path.join(app.getPath('userData'), 'claude.key');
function claKey() { return keyRead(CLA_F()); }
try { const g = path.join(app.getPath('userData'), 'gemini.key'); if (fs.existsSync(g)) fs.unlinkSync(g); } catch (e) { }   // Gemini kaldırıldı (1.41.0): eski anahtar silinir
const mdl = m => (CL.MODELS[m] ? m : 'opus');
ipcMain.handle('ai-key-set', async (e, k, model) => {
  k = CL.clean(k); if (!CL.keyOk(k)) return { ok: false, err: 'Anahtar biçimi tanınmadı. Claude Console\'daki API anahtarının tamamını (sk-ant- ile başlar) kopyalayıp yapıştır.' }; const t = await CL.test(k, mdl(model)); if (!t.ok) return t;
  const enc = await keyWrite(CLA_F(), k); return { ...t, enc };
});
ipcMain.handle('ai-key-status', async () => { const k = await claKey(); return k ? { set: true, masked: k.slice(0, 10) + '•••' + k.slice(-3) } : { set: false }; });
ipcMain.handle('ai-key-del', async () => { try { fs.unlinkSync(CLA_F()); } catch (e) { } return true; });
ipcMain.handle('ai-test', async (e, model) => { const k = await claKey(); return k ? CL.test(k, mdl(model)) : { ok: false, err: 'Anahtar kayıtlı değil.' }; });
ipcMain.handle('fund-fees', async (e, codes) => { if (!Array.isArray(codes)) return {}; try { return await sources.fundFeesMany(codes.slice(0, 15)); } catch (err) { return { err: String(err.message || err) }; } });
ipcMain.handle('ai-chat', async (e, q) => {
  const k = await claKey(); if (!k) return { err: 'Claude anahtarı kayıtlı değil. Ayarlar → Yapay zekâ.' };
  if (!q || typeof q.system !== 'string' || !Array.isArray(q.messages) || q.messages.length > 60 || JSON.stringify(q.messages).length > 200000) return { err: 'Geçersiz istek.' };
  try { return await CL.chat(k, { system: q.system, messages: q.messages, search: !!q.search, model: mdl(q.model) }); } catch (err) { return { err: String(err.message || err) }; }
});
ipcMain.handle('ai-ask', async (e, q) => {
  const k = await claKey(); if (!k) return { err: 'Claude anahtarı kayıtlı değil. Ayarlar → Yapay zekâ.' };
  if (!q || typeof q.prompt !== 'string' || typeof q.system !== 'string' || q.prompt.length > 60000) return { err: 'Geçersiz istek.' };
  if (q.image != null && (typeof q.image !== 'string' || q.image.length > 4e6 || !/^[A-Za-z0-9+/=]+$/.test(q.image))) return { err: 'Geçersiz resim.' };
  try { return await CL.ask(k, { system: q.system, prompt: q.prompt, maxTokens: q.maxTokens, image: q.image || undefined, model: mdl(q.model) }); } catch (err) { return { err: String(err.message || err) }; }
});
ipcMain.handle('evds-test', async () => { const k = await evdsKey(); if (!k) return { ok: false, err: 'Anahtar kayıtlı değil.' }; try { return await sources.evdsTest(k); } catch (err) { return { ok: false, err: String(err.message || err) }; } });
// Yedek doğrulama: en son günlük yedeği aç, sayıları bugünkü veriyle karşılaştır
ipcMain.handle('backup-verify', async () => {
  try {
    const dir = path.join(app.getPath('userData'), 'yedek'); const L = fs.readdirSync(dir).filter(x => x.startsWith('pusula-')).sort(); if (!L.length) return { ok: false, err: 'Henüz günlük yedek yok.' };
    const f = L[L.length - 1], d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), cnt = x => Object.keys((x && x.assets) || {}).length + '/' + Object.keys((x && x.txns) || {}).length;
    return { ok: true, file: f, n: L.length, backup: cnt(d), now: cnt(data), ext: !!(data.settings && data.settings.main && data.settings.main.backupDir) };
  } catch (err) { return { ok: false, err: String(err.message || err) }; }
});
// Takip listesine yeni eklenen emtia/kripto için anlık etkenler (6 saat önbellek)
ipcMain.handle('market-view', (e, kinds, coins) => api.marketView(kinds, coins));
ipcMain.handle('quick-chart', (e, sym) => api.quickChart(sym));
ipcMain.handle('press-news', (e, sym, name) => api.pressNews(sym, name));
ipcMain.handle('fund-prices', (e, codes) => api.fundPrices(codes));
ipcMain.handle('hist-closes', (e, syms) => api.histCloses(syms));
ipcMain.handle('live-moves', (e, syms) => api.liveMoves(syms));
ipcMain.handle('intraday', (e, syms) => api.intraday(syms));
ipcMain.handle('intraday-grid', (e, syms) => api.intradayGrid(syms));
// Yalnızca programın kendi dosyalarına (ve indirilen ek klasörüne) gidilebilir
const appFileUrl = url => { try { const u = new URL(url); if (u.protocol !== 'file:') return false; const f = path.resolve(require('url').fileURLToPath(u)).toLowerCase(); return [__dirname, path.join(app.getPath('userData'), 'ekler')].some(d => f.startsWith(path.resolve(d).toLowerCase() + path.sep)); } catch (e) { return false; } };
// Genel güvenlik: hiçbir pencere uzak sayfaya gitmesin, yeni pencere açmasın, izin (kamera, konum…) istemesin
app.on('web-contents-created', (e, wc) => {
  wc.on('will-attach-webview', ev => ev.preventDefault());
  wc.on('will-navigate', (ev, url) => { if (!appFileUrl(url)) { ev.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  wc.on('will-redirect', (ev, url) => { if (!appFileUrl(url) && !/^https:\/\//.test(url)) ev.preventDefault(); });
  wc.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
});
app.whenReady().then(() => { try { require('electron').session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'notifications')); } catch (e) { } });
function viewer(file, title) {
  const w = new BrowserWindow({ width: 1000, height: 860, title, icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, parent: win || undefined,
    webPreferences: { plugins: true, contextIsolation: true, nodeIntegration: false, sandbox: true } });
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.loadFile(file);
}
const safeName = s => String(s || 'ek').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
ipcMain.handle('attachment', async (e, { id, name, index }) => {
  const dir = path.join(app.getPath('userData'), 'ekler'); fs.mkdirSync(dir, { recursive: true });
  let r, fname;
  if (index) { const buf = Buffer.from(await (await fetch(`https://www.kap.org.tr/tr/api/BildirimPdf/${parseInt(index, 10)}`, { signal: AbortSignal.timeout(60000) })).arrayBuffer()); const p = require('./pdr').unwrap(buf); r = { kind: p ? 'pdf' : 'bin', buf: p || buf }; fname = `KAP-${parseInt(index, 10)}.pdf`; }
  else { if (!/^[0-9a-fA-F]{20,64}$/.test(String(id))) throw new Error('geçersiz ek'); r = await sources.kapAttachment(id); fname = safeName(name || id); if (r.kind === 'pdf' && !/\.pdf$/i.test(fname)) fname += '.pdf'; }
  const file = path.join(dir, fname); fs.writeFileSync(file, r.buf);
  if (r.kind === 'pdf') viewer(file, fname); else await shell.openPath(file);
  return { ok: true, file };
});
// Otomatik güncelleme: GitHub Releases (latest.yml) → arka planda indir → kullanıcı onayıyla kur
let updateInfo = null;
function setupUpdater() {
  if (!autoUpdater || !app.isPackaged || SELFTEST) return;
  autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', info => { updateInfo = { version: info.version }; send('update', { state: 'ready', version: info.version }); });
  autoUpdater.on('download-progress', p => send('update', { state: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('error', e => send('update', { state: 'error', message: String(e && e.message || e).slice(0, 200) }));
  const check = () => autoUpdater.checkForUpdates().catch(() => { });
  setTimeout(check, 15000); setInterval(check, 6 * 3600e3);
}
ipcMain.handle('update-status', () => updateInfo);
ipcMain.handle('update-install', () => { if (autoUpdater && updateInfo) { setImmediate(() => autoUpdater.quitAndInstall(true, true)); return true; } return false; });
ipcMain.handle('update-check', async () => { if (!autoUpdater || !app.isPackaged) return { state: 'dev' }; try { const r = await autoUpdater.checkForUpdates(); return { state: 'checked', version: r && r.updateInfo && r.updateInfo.version, current: app.getVersion() }; } catch (e) { return { state: 'error', message: String(e.message || e) }; } });
// Bildirime tıklanınca pencere öne gelir; varlığı varsa analizine, yoksa bildirim merkezine gider
ipcMain.handle('notify', (e, { title, body, sym }) => { if (!Notification.isSupported()) return; const n = new Notification({ title, body, icon: path.join(__dirname, 'build', 'icon.png') }); const s = /^[A-Za-z0-9.\-]{0,24}$/.test(String(sym || '')) ? String(sym || '') : ''; n.on('click', () => { if (!win || win.isDestroyed()) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.webContents.executeJavaScript('window.pusulaNotifTap && window.pusulaNotifTap(' + JSON.stringify(s) + ')').catch(() => { }); }); n.show(); });

/* ---------- Pencere ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1320, height: 900, minWidth: 900, minHeight: 600, title: 'Yatırım Pusulası',
    icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true, show: false,
    backgroundColor: '#f4f2ed',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!appFileUrl(url)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { if (HIDDEN) { win.showInactive(); win.minimize(); } else win.show(); });
  win.on('closed', () => { win = null; });
}
Menu.setApplicationMenu(null);

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(async () => {
  try { await bkLoad(); } catch (e) { }
  load();
  createWindow();
  if (SELFTEST) return selftest();
  setupUpdater();
  setTimeout(() => { if (due()) refresh('açılış'); }, 6000);
  setInterval(() => { if (due()) refresh('akşam'); }, 20 * 60e3);
  setTimeout(() => syncer.sync('açılış').then(r => send('sync', r)), 8000); setInterval(() => syncer.sync('düzenli').then(r => send('sync', r)), 10 * 60e3);
});
app.on('window-all-closed', () => app.quit());

/* ---------- Otomatik test (derleme sırasında) ---------- */
async function selftest() {
  const out = path.join(process.cwd(), process.env.SELFTEST_OUT || 'selftest'); fs.mkdirSync(out, { recursive: true });
  const logs = [];
  win.webContents.on('console-message', e => { const L = { info: 1, warning: 2, error: 3, debug: 0, verbose: 0 }; const lv = typeof e.level === 'string' ? (L[e.level] ?? 1) : (e.level ?? 1); logs.push({ level: lv, message: e.message, line: e.lineNumber, src: String(e.sourceId || '').split('/').pop() }); });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async name => { try { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); } catch (e) { logs.push({ level: 9, message: 'shot ' + e }); } };
  const result = { started: new Date().toISOString() };
  try {
    await new Promise(r => win.webContents.once('did-finish-load', r));
    await wait(4000); await shot('1-ana');
    // Uydurma test portföyü (gerçek veri değil) + canlı kaynakları deneyen geçici varlıklar (yalnızca test klasöründe)
    try { const demo = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'ornek-test.json'), 'utf8')); data.txns = { ...(data.txns || {}), ...demo.txns }; data.assets = { ...(data.assets || {}), ...demo.assets }; } catch (e) { }
    data.assets = { ...data.assets, THYAO: { sym: 'THYAO', name: 'Test hissesi', type: 'hisse', px: [], fin: [], hold: [] }, ALTIN: { sym: 'ALTIN', name: 'Gram altın', type: 'emtia', px: [], fin: [], hold: [] }, BTC: { sym: 'BTC', name: 'Bitcoin', type: 'coin', px: [], fin: [], hold: [] }, AKBNK: { sym: 'AKBNK', name: 'Test bankası', type: 'hisse', px: [], fin: [], hold: [] }, NVDA: { sym: 'NVDA', name: '', type: 'hisse', mkt: 'US', px: [], fin: [], hold: [] }, 'ASML.AS': { sym: 'ASML.AS', name: '', type: 'hisse', mkt: 'US', px: [], fin: [], hold: [] }, CEYREK: { sym: 'CEYREK', name: '', type: 'emtia', px: [], fin: [], hold: [] }, CUMHURIYET: { sym: 'CUMHURIYET', name: '', type: 'emtia', px: [], fin: [], hold: [], prem: 2 } };
    data.txns = { ...data.txns, tNV1: { id: 'tNV1', sym: 'NVDA', side: 'AL', d: '2025-02-03', qty: 5, price: 4300, fee: 10 }, tNV2: { id: 'tNV2', sym: 'NVDA', side: 'SAT', d: '2026-06-15', qty: 3, price: 7000, fee: 10 } };
    data.settings = data.settings || {}; data.settings.main = { ...(data.settings.main || {}), monthly: 20000, dcaDay: 1, kapSince: new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10) };
    data.assets.ASELS = { sym: 'ASELS', name: 'Test (bedelsiz)', type: 'hisse', px: [], fin: [] }; data.txns.tAS1 = { id: 'tAS1', sym: 'ASELS', side: 'AL', d: '2023-01-10', qty: 100, price: 40, fee: 0 };
    data.settings.main.cash = [{ name: 'Vadeli mevduat', amt: 50000, cur: 'TRY', rate: 40 }, { name: 'Dolar hesabı', amt: 1000, cur: 'USD' }];
    send('data', data);
    for (let k = 0; k < 120 && refreshing; k++) await wait(2000);  // açılıştaki güncelleme bitsin, test verisi de çekilsin
    const t0 = Date.now(); result.refresh = await refresh('test'); result.refreshMs = Date.now() - t0;
    result.news = Object.entries(data.news || {}).filter(([k]) => k.startsWith('k')).slice(0, 10);
    try { result.kapLink = (await fetch('https://www.kap.org.tr/tr/Bildirim/1702071', { signal: AbortSignal.timeout(20000) })).status; } catch (e) { result.kapLink = String(e); }
    await wait(3000); await shot('2-ana-guncel');
    { const th = t => win.webContents.executeJavaScript(`document.querySelector('#thm [data-t="${t}"]').click()`);
      await win.webContents.executeJavaScript("location.hash='varliklar'"); await wait(2000); await shot('20-varliklar');
      await th('gray'); await wait(800); await shot('21-varliklar-gri'); await win.webContents.executeJavaScript("location.hash='ana'"); await wait(2000); await shot('22-ana-gri');
      await th('dark'); await wait(800); await shot('23-ana-koyu'); await win.webContents.executeJavaScript("location.hash='hisseler'"); await wait(2000); await shot('24-hisseler-koyu');
      await win.webContents.executeJavaScript("location.hash='karne'"); for (let k = 0; k < 60; k++) { await wait(1000); if (await win.webContents.executeJavaScript("!!document.querySelector('#krGecmis table')")) break; } await shot('25-karne');
      result.secimler = await win.webContents.executeJavaScript("document.querySelector('#krSecim')?.innerText.slice(0,1500)||null"); await win.webContents.executeJavaScript("document.querySelector('#krSecim')?.scrollIntoView()"); await wait(300); await shot('25c-secimler');
      await win.webContents.executeJavaScript("location.hash='fonsec'"); await wait(1500); result.fonUcret = await win.webContents.executeJavaScript("document.querySelector('#fsUcret')?.innerText.slice(0,900)||null"); await win.webContents.executeJavaScript("document.querySelector('#fsUcret')?.scrollIntoView()"); await wait(300); await shot('28-fon-ucret'); await win.webContents.executeJavaScript("location.hash='karne'"); await wait(800);
      result.formulAyari = await win.webContents.executeJavaScript("document.querySelector('#krAyar')?.innerText.slice(0,1500)||null"); await win.webContents.executeJavaScript("document.querySelector('#krAyar')?.scrollIntoView()"); await wait(400); await shot('25b-formul-ayari');
      try { result.geriNav = await win.webContents.executeJavaScript("(async()=>{const W=t=>new Promise(r=>setTimeout(r,t));const o={};const L=[...document.querySelectorAll('#aSel option')];location.hash='fonlar';await W(400);window.pusulaGo('KUT');await W(700);o.a=location.hash;window.pusulaGo('THYAO');await W(700);o.b=location.hash;o.geri=document.querySelector('#aBack').textContent;document.querySelector('#aBack').click();await W(900);o.c=location.hash+' '+document.querySelector('#aSel').value;history.back();await W(900);o.d=location.hash;o.dokun1=await window.pusulaNotifTap('THYAO');o.e=location.hash;o.dokun2=await window.pusulaNotifTap('');o.merkez=!document.querySelector('#bellPanel').hidden;document.querySelector('#bellPanel').hidden=true;return o;})()"); } catch (e) { result.geriNav = 'HATA: ' + e.message; }
      try { const f = await sources.bistFind('DMLKT'), h = f ? await sources.bistHist(f.code, null) : []; result.bistBulten = { f, n: h.length, son: h[h.length - 1] }; } catch (e) { result.bistBulten = 'HATA: ' + e.message; }
      try { result.proGrafik = await win.webContents.executeJavaScript("(async()=>{const W=t=>new Promise(r=>setTimeout(r,t));location.hash='analiz';await W(300);const s=document.querySelector('#aSel');const o=[...s.options].find(x=>x.value==='THYAO')||s.options[0];s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));await W(2500);const f=document.querySelector('#fP');const r={lwc:!!(window.ProChart&&window.ProChart.ok),tuval:f?f.querySelectorAll('canvas').length:0,bilgi:(document.querySelector('.pcLegend')||{}).innerText||null,arac:!!document.querySelector('[data-chai]')};document.querySelector('.chbar')?.scrollIntoView();return r;})()"); await wait(800); await shot('31-pro-grafik');
        await win.webContents.executeJavaScript("document.querySelector('[data-chtf=W]')?.click()"); await wait(2000); await win.webContents.executeJavaScript("document.querySelector('.chbar')?.scrollIntoView()"); await wait(500); await shot('31b-pro-grafik-hafta');
        await win.webContents.executeJavaScript("document.querySelector('[data-chtf=D]')?.click()"); await wait(1500);
        result.proGrafikAI = await win.webContents.executeJavaScript("(async()=>{document.querySelector('[data-chai]')?.click();await new Promise(r=>setTimeout(r,4000));return (document.querySelector('#aiChartBox')||{}).innerText||null;})()"); } catch (e) { result.proGrafik = 'HATA: ' + e.message; }
      try { result.fonTahminTest = await win.webContents.executeJavaScript("(async()=>{const o={};for(const k of ['AFT','YAY','KUT','YJK','OTJ','APJ','DNF','ARL']){try{const t0=Date.now();o[k]=await Promise.race([window.__fundBT(k),new Promise(r=>setTimeout(()=>r('zaman aşımı'),180000))]);if(o[k]&&typeof o[k]==='object')o[k].sn=Math.round((Date.now()-t0)/1000);}catch(e){o[k]='HATA '+e.message;}}return o;})()"); } catch (e) { result.fonTahminTest = 'HATA: ' + e.message; }
      try { result.bes = await win.webContents.executeJavaScript("(async()=>{const W=t=>new Promise(r=>setTimeout(r,t)),q=s=>document.querySelector(s),set=(s,v)=>{const e=q(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));};location.hash='bes';await W(800);if(!q('#bsBas')){q('[data-bes=hes-yeni]')?.click();await W(300);}set('#bsAd','Test BES');set('#bsBas','2019-05-10');set('#bsDog','1980');set('#bsAyl','1500');q('[data-bes=hes-kaydet]').click();await W(500);set('#bkTab','YZD\\t0,054903\\t49443\\nAMZ\\t0,630693\\t45018\\nALR\\t2,095093\\t44084\\nDevlet Katkısı\\nAMF\\t0,099173\\t36014');set('#bkKp','150000');set('#bkD',new Date(Date.now()-7*864e5).toISOString().slice(0,10));for(let k=0;k<20;k++){await W(1000);if(/Devlet katkısı/.test(q('#bkPrev')?.innerText||'')&&!/aranıyor/.test(q('#bkPrev').innerText))break;}window.__besPrev=q('#bkPrev')?.innerText||'';q('[data-bes=kayit-kaydet]').click();for(let k=0;k<40;k++){await W(1000);const t=q('#besBody').innerText;if(/[+−]?%\\d/.test(t.split('Fonların')[1]||''))break;}q('[data-bes=katki-yeni]')?.click();await W(400);set('#bcT','6500');await W(300);window.__besK=q('#bcPrev')?.innerText||'';q('[data-bes=katki-kaydet]')?.click();await W(1500);return 'ONIZLEME: '+window.__besPrev.slice(0,600)+' ||| KATKI: '+window.__besK.slice(0,500)+' ||| '+q('#besBody').innerText.slice(0,2500);})()"); await shot('29-bes'); await win.webContents.executeJavaScript("document.querySelector('.besGrid')?.scrollIntoView()"); await wait(500); await shot('29b-bes-grafik'); result.besAna = await win.webContents.executeJavaScript("location.hash='varliklar'; new Promise(r=>setTimeout(()=>{document.querySelector('#anaBes')?.scrollIntoView();r(document.querySelector('#anaBes')?.innerText||null)},2000))"); await wait(600); await shot('29c-bes-ana'); } catch (e) { result.bes = 'HATA: ' + e.message; }
      result.yontemKarnesi = await win.webContents.executeJavaScript("(document.querySelector('#krOzet')?.innerText||'')+' ||| '+(document.querySelector('#krGecmis')?.innerText||'').slice(0,2500)");
      await win.webContents.executeJavaScript("location.hash='ana'"); await wait(1500); await win.webContents.executeJavaScript("document.querySelector('#anSig')?.scrollIntoView()"); await wait(600); await shot('26-ana-analiz');
      await win.webContents.executeJavaScript("location.hash='veri'"); await wait(1500); result.yapayZekaAyar = await win.webContents.executeJavaScript("document.querySelector('#aiBox')?.innerText.slice(0,400)||null"); await win.webContents.executeJavaScript("document.querySelector('#aiSet')?.scrollIntoView()"); await wait(400); await shot('27-yapay-zeka-ayar');
      await win.webContents.executeJavaScript("location.hash='ana'"); await wait(1000);
      result.anaAnaliz = await win.webContents.executeJavaScript("document.querySelector('#anSig')?.innerText.slice(0,600)||null"); result.kaynakGostergesi = await win.webContents.executeJavaScript("document.querySelector('#hlChip')?.innerText||null");
      await th('light'); await wait(500); result.tema = await win.webContents.executeJavaScript("({side:!!document.querySelector('#side nav'),dk:document.body.classList.contains('dk'),w:innerWidth,vl:document.querySelectorAll('#vlList .vlr').length})"); }
    await win.webContents.executeJavaScript("location.hash='fonlar'"); await wait(2500); await shot('3-fonlar');
    await win.webContents.executeJavaScript("location.hash='veri'"); await wait(1500); await shot('4-veri');
    await win.webContents.executeJavaScript("location.hash='emtia'"); await wait(2000); await shot('7-emtia');
    await win.webContents.executeJavaScript("location.hash='ana'"); await wait(1500); await win.webContents.executeJavaScript("document.querySelector('#clsMini').scrollIntoView()"); await wait(800); await shot('8-ana-mini');
    await win.webContents.executeJavaScript("location.hash='hisseler'"); await wait(2000); await shot('5-hisseler');
    await win.webContents.executeJavaScript("location.hash='mali'"); await wait(2000); await shot('6-mali');
    await win.webContents.executeJavaScript("location.hash='dolayli'"); await wait(2500); await shot('9-dolayli');
    await win.webContents.executeJavaScript("location.hash='plan'"); await wait(2500); await shot('15-plan');
    result.plan = await win.webContents.executeJavaScript("(()=>({bm:[...document.querySelectorAll('#bmTable tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' ')),risk:document.querySelector('#riskWarn')?.innerText.slice(0,400),sc:[...document.querySelectorAll('#scTable tbody tr')].map(r=>r.innerText.replace(/\\s+/g,' '))}))()");
    await win.webContents.executeJavaScript("location.hash='radar'"); await wait(2000); await shot('12-radar');
    await win.webContents.executeJavaScript("location.hash='incele'"); await wait(2000); await shot('13-incele');
    await win.webContents.executeJavaScript("document.querySelector('[data-gom=NVDA]')?.click()"); await wait(2000); await shot('14-nvda-mali');
    result.radar = data.radar && data.radar.main ? { n: Object.keys(data.radar.main.rows || {}).length, top: (data.radar.main.top100 || []).length, tech: Object.keys(data.radar.main.tech || {}).length, ornek: data.radar.main.rows.THYAO } : null;
    // Analist beklentileri / karne / takvim
    await win.webContents.executeJavaScript("window.pusulaGo('THYAO')"); await wait(2500);
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Analist'))?.scrollIntoView()"); await wait(800); await shot('16-analist-thyao');
    await win.webContents.executeJavaScript("window.pusulaGo('NVDA')"); await wait(1500);
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Analist'))?.scrollIntoView()"); await wait(800); await shot('17-analist-nvda');
    await win.webContents.executeJavaScript("location.hash='mali'; setTimeout(()=>{const s=document.querySelector('#mSel'); s.value='THYAO'; s.dispatchEvent(new Event('change'));},300)"); await wait(2500);
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#mBody h3')].find(h=>h.textContent.startsWith('Nakit'))?.scrollIntoView()"); await wait(800); await shot('18-mali-nakit');
    result.ins = Object.fromEntries(Object.entries(data.assets || {}).filter(([, a]) => a.ins).map(([k, a]) => [k, { y: a.ins.y && { n: a.ins.y.n, mean: a.ins.y.mean, rec: a.ins.y.rec, earn: a.ins.y.earn }, i: a.ins.i && { oneri: a.ins.i.oneri, hedef: a.ins.i.hedef, tahmin: !!a.ins.i.tahmin }, finVer: a.finVer, cfo: (a.fin || []).slice(-1)[0]?.cfo }]));
    result.cal = data.cal && data.cal.main ? { n: data.cal.main.items.length, ornek: data.cal.main.items.slice(0, 3) } : null;
    result.karne = await win.webContents.executeJavaScript("document.querySelector('#mBody')?.innerText.split('Karne')[1]?.slice(0,900)||null");
    // Fon seçici, vergi, aylık rapor, plan (simülatör + temettü)
    await win.webContents.executeJavaScript("location.hash='fonsec'; scrollTo(0,0)"); await wait(2500); await shot('19-fonsec');
    await win.webContents.executeJavaScript("location.hash='vergi'; scrollTo(0,0)"); await wait(2000); await shot('20-vergi');
    await win.webContents.executeJavaScript("location.hash='rapor'; scrollTo(0,0)"); await wait(2500); await shot('21-rapor');
    await win.webContents.executeJavaScript("location.hash='plan'"); await wait(2000); await win.webContents.executeJavaScript("document.querySelector('#simBox')?.closest('.card')?.scrollIntoView()"); await wait(800); await shot('22-plan-sim');
    result.yeni = await win.webContents.executeJavaScript("(()=>({fon:document.querySelectorAll('#fsTable tbody tr').length, mine:document.querySelector('#fsMine')?.innerText.slice(0,300), vergi:document.querySelector('#vgFor')?.innerText.slice(0,500), vsum:document.querySelector('#vgSum')?.innerText.slice(0,300), rapor:document.querySelector('#rpBody')?.innerText.slice(0,500), sim:document.querySelector('#simBox')?.innerText.slice(0,300), div:document.querySelector('#divTable')?.innerText.slice(0,300)}))()");
    result.macro = data.macro && data.macro.main ? { ufe: Object.keys(data.macro.main.ufe || {}).length, pka: data.macro.main.pka, cpi: Object.keys((data.settings.cpi || {}).m || {}).length } : null;
    result.fonlar = data.fonlar && data.fonlar.main ? data.fonlar.main.rows.length : null;
    // Haberler ve risk: radar ve hisse analizi
    result.risk = data.risk && data.risk.main ? { n: Object.keys(data.risk.main.items).length, ornek: Object.entries(data.risk.main.items).slice(0, 4).map(([k, L]) => [k, L[0] && L[0].t.slice(0, 90)]), ralyh: (data.risk.main.items.RALYH || []).slice(0, 3) } : null;
    result.gn = Object.fromEntries(Object.values(data.assets || {}).filter(a => a.gn).map(a => [a.sym, { n: a.gn.length, risk: a.gn.filter(x => x.r).length, ilk: a.gn[0] && a.gn[0].t.slice(0, 80) }]));
    await win.webContents.executeJavaScript("window.pusulaGo('THYAO')"); await wait(2500); await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Haberler'))?.scrollIntoView()"); await wait(600); await shot('36-haberler');
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('THYAO')"); await wait(2000);
    await win.webContents.executeJavaScript("document.querySelector('[data-cht=candle]')?.click()"); await wait(1500);
    await win.webContents.executeJavaScript("document.querySelector('#fP')?.closest('.card')?.scrollIntoView()"); await wait(600); await shot('38-grafik-mum');
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Al/sat'))?.scrollIntoView()"); await wait(600); await shot('39-sinyal-gecmisi');
    result.sinyalGecmisi = await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Al/sat'))?.closest('.card')?.innerText.slice(0,500)||null");
    await win.webContents.executeJavaScript("document.querySelector('[data-cht=line]')?.click()"); await wait(800);
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('ALTIN')"); await wait(3000);
    await win.webContents.executeJavaScript("document.querySelector('#mkBox')?.scrollIntoView()"); await wait(800); await shot('40-altin-etkenler');
    await win.webContents.executeJavaScript("document.querySelector('#mkBox .card:nth-of-type(1)')?.parentElement?.nextElementSibling?.scrollIntoView()"); await wait(600); await shot('41-altin-etken-tablo');
    result.emtiaEtken = await win.webContents.executeJavaScript("document.querySelector('#mkBox')?.innerText.slice(0,1500)||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('BTC')"); await wait(3000);
    await win.webContents.executeJavaScript("document.querySelector('#mkBox')?.scrollIntoView()"); await wait(800); await shot('42-btc-gostergeler');
    result.coinGosterge = await win.webContents.executeJavaScript("document.querySelector('#mkBox')?.innerText.slice(0,1500)||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='hisseler'"); await wait(1500);
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#sSig [data-risky]')].pop()?.click()"); await wait(1200);
    await win.webContents.executeJavaScript("document.querySelector('#sSig')?.scrollIntoView()"); await wait(500); await shot('43-riskli-liste');
    result.riskliListe = await win.webContents.executeJavaScript("[...document.querySelectorAll('#sSig tr.grp')].map(x=>x.innerText).join(' | ')+' · unwatch:'+document.querySelectorAll('#sSig [data-unwatch]').length");
    await win.webContents.executeJavaScript("document.querySelector('#sSig tr.risky [data-risky]')?.click()"); await wait(800);
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='hisseler'"); await wait(1500);
    await win.webContents.executeJavaScript("document.querySelector('#sCorp')?.scrollIntoView()"); await wait(500); await shot('44-bedelsiz-temettu');
    result.bedelsiz = await win.webContents.executeJavaScript("document.querySelector('#sCorp')?.innerText.slice(0,900)||null");
    await win.webContents.executeJavaScript("document.querySelector('[data-spl$=\"|1\"]')?.click()"); await wait(1500);
    result.bedelsizSonra = await win.webContents.executeJavaScript("[...document.querySelectorAll('#posTable tr')].find(r=>r.innerText.includes('ASELS'))?.innerText.replace(/\\s+/g,' ').slice(0,160)||null");
    await win.webContents.executeJavaScript("document.querySelector('[data-dvok]')?.click()"); await wait(1500);
    await win.webContents.executeJavaScript("document.querySelector('#sCorp')?.scrollIntoView()"); await wait(500); await shot('45-temettu-kayit');
    result.temettu = await win.webContents.executeJavaScript("document.querySelector('#sCorp')?.innerText.slice(0,500)||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='ana'"); await wait(2000); await shot('46-ana-nakit');
    result.dikkat = await win.webContents.executeJavaScript("document.querySelector('#dikkat')?.innerText.slice(0,900)||null");
    result.clsBar = await win.webContents.executeJavaScript("document.querySelector('#clsBar')?.innerText.slice(0,300)||null");
    await win.webContents.executeJavaScript("location.hash='plan'"); await wait(1500); await win.webContents.executeJavaScript("document.querySelector('#cashBox')?.scrollIntoView()"); await wait(400); await shot('47-plan-nakit');
    await wait(15000); await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='coin'"); await wait(2500); await win.webContents.executeJavaScript("document.querySelector('#sSig')?.scrollIntoView()"); await wait(500); await shot('48-coin-liste');
    result.coinListe = await win.webContents.executeJavaScript("[...document.querySelectorAll('#sSig tr')].map(r=>r.innerText.split('\\n')[0]).join(' | ').slice(0,400)");
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('THYAO')"); await wait(2000); await shot('49-sinyal-degisim');
    result.sinyalDegisim = await win.webContents.executeJavaScript("document.querySelector('#aBody .note')?.innerText||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='plan'"); await wait(1500);
    await win.webContents.executeJavaScript("(()=>{const i=document.querySelector('#alAmt'); i.value='25000'; i.dispatchEvent(new Event('input',{bubbles:true})); })()"); await wait(1500);
    await win.webContents.executeJavaScript("document.querySelector('#alBox')?.closest('.card')?.scrollIntoView()"); await wait(400); await shot('50-yatirim-dagitici');
    result.dagitici = await win.webContents.executeJavaScript("document.querySelector('#alBox')?.innerText.slice(0,1800)||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='veri'"); await wait(2500); await shot('51-veri-sagligi');
    result.veriSagligi = await win.webContents.executeJavaScript("document.querySelector('#hlBox')?.innerText.slice(0,1500)||null");
    result.evds = await win.webContents.executeJavaScript("document.querySelector('#evBox')?.innerText.slice(0,300)||null");
    await win.webContents.executeJavaScript("document.querySelector('[data-bkv]')?.click()"); await wait(1500);
    // Şifreli yedek: test bulut klasörü, parola belirle, .pyk yaz, yanlış/doğru parolayla aç
    try {
      const bd = path.join(app.getPath('userData'), 'bulut-test'); fs.mkdirSync(bd, { recursive: true }); data.settings.main = data.settings.main || {}; data.settings.main.backupDir = bd;
      const fp = d => JSON.stringify({ a: Object.keys(d.assets || {}).sort(), t: d.txns || {}, g: (d.settings && d.settings.main && d.settings.main.targets) || null });
      try { write(); } catch (e) { }   // diskteki veri bellektekiyle aynı olsun (yedek diskten alınır)
      const before = fp(data);
      const r1 = await win.webContents.executeJavaScript("window.pusula.bkPassSet('test-parola-123')");
      const pyk = path.join(subDir(bd), 'pusula-veri.pyk'), has = fs.existsSync(pyk), raw = has ? fs.readFileSync(pyk, 'utf8') : '';
      const p1 = await win.webContents.executeJavaScript(`window.pusula.bkRestorePick(${JSON.stringify(pyk)})`);
      const bad = await win.webContents.executeJavaScript("window.pusula.bkRestoreUnlock('yanlis-parola')");
      const good = await win.webContents.executeJavaScript("window.pusula.bkRestoreUnlock('test-parola-123')");
      result.sifreliYedek = { set: r1, pykVar: has, boyut: raw.length, duzMetinYok: has && !raw.includes('"assets"'), secim: p1, yanlis: bad, dogru: good };
      // Tam geri yükleme provası: yedekten geri yükle, veri birebir aynı mı, öncesi kopya alındı mı
      const nPre = (() => { try { return fs.readdirSync(path.join(app.getPath('userData'), 'yedek')).filter(x => /^geri-yukleme-oncesi/.test(x)).length; } catch (e) { return 0; } })();
      const rd = await win.webContents.executeJavaScript("window.pusula.bkRestoreDo()"); await wait(1500);
      const nPost = (() => { try { return fs.readdirSync(path.join(app.getPath('userData'), 'yedek')).filter(x => /^geri-yukleme-oncesi/.test(x)).length; } catch (e) { return 0; } })();
      const diskD = JSON.parse(fs.readFileSync(DATA(), 'utf8'));
      result.geriYukleme = { ok: !!(rd && rd.ok), bellekAyni: fp(data) === before, diskAyni: fp(diskD) === before, oncesiKopya: nPost > nPre, varlik: Object.keys(data.assets || {}).length, islem: Object.keys(data.txns || {}).length };
      await win.webContents.executeJavaScript("location.hash='veri'"); await wait(1200);
      await win.webContents.executeJavaScript("document.querySelector('#bkPassBox')?.scrollIntoView()"); await wait(400); await shot('63-sifreli-yedek');
    } catch (err) { result.sifreliYedek = 'HATA ' + err.message; }
    result.yedekDogrula = await win.webContents.executeJavaScript("document.querySelector('#bkvOut')?.innerText||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='makro'"); await wait(2500); await shot('52-makro');
    await win.webContents.executeJavaScript("document.querySelector('#mkPanel .grid.g2')?.scrollIntoView()"); await wait(500); await shot('53-makro-grafik');
    // EVDS paneli örnek veriyle (testte anahtar yok)
    result.evdsPanel = await win.webContents.executeJavaScript(`(()=>{ try { const w=(n,f,v0,st)=>Array.from({length:n},(_,i)=>{const d=new Date(Date.UTC(2023,0,6+i*(st||7)));return [d.toISOString().slice(0,10), v0+f(i)];}); const m=(n,v0,f)=>Array.from({length:n},(_,i)=>{const d=new Date(Date.UTC(2023,i,1));return [d.toISOString().slice(0,7), v0+f(i)];});
      const E={res:w(200,i=>i*300,80000),fStk:w(200,i=>Math.sin(i)*300,0),fBond:w(200,i=>Math.cos(i)*200,0),dep3:w(200,i=>-i*.02,48),depAll:w(200,i=>0,45),lCons:w(200,i=>-i*.03,65),lCom:w(200,i=>-i*.02,55),reer:m(46,90,i=>i*.4),ca:m(45,-3000,i=>i*50),kko:m(46,74,i=>0),conf:m(46,80,i=>i*.1),ip:m(45,100,i=>i*.3),unemp:m(46,9,i=>-i*.02),card:w(200,i=>i*1e6,5e8)};
      const h=evdsPanel(E); document.querySelector('#evBox2').innerHTML=h; return document.querySelector('#evBox2').innerText.slice(0,900); } catch(e) { return 'HATA '+e.message; } })()`);
    await win.webContents.executeJavaScript("document.querySelector('#evBox2')?.scrollIntoView()"); await wait(500); await shot('58-evds-ornek');
    result.makro = await win.webContents.executeJavaScript("document.querySelector('#mkPanel')?.innerText.slice(0,2000)||null");
    for (const f of ['KUT', 'YAY', 'AFT', 'YJK']) { await win.webContents.executeJavaScript(`scrollTo(0,0); window.pusulaGo('${f}')`); for (let k = 0; k < 15; k++) { await wait(2000); const t = await win.webContents.executeJavaScript("document.querySelector('#fLive')?.innerText||''"); if (!/alınıyor|hesaplanıyor|^$/.test(t)) break; } result['fonTahmin' + f] = await win.webContents.executeJavaScript("document.querySelector('#fLive')?.innerText.slice(0,900)||null"); }
    await win.webContents.executeJavaScript("document.querySelector('#fLive')?.scrollIntoView()"); await wait(400); await shot('59-fon-tahmin');
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='ana'"); for (let k = 0; k < 15; k++) { await wait(2000); const t = await win.webContents.executeJavaScript("document.querySelector('#liveBox')?.innerText||''"); if (/Anlık tahmini/.test(t)) break; }
    await shot('60-ana-canli'); result.anaCanli = await win.webContents.executeJavaScript("document.querySelector('#liveBox')?.innerText||null");
    await win.webContents.executeJavaScript("document.querySelector('#distBox')?.scrollIntoView()"); await wait(500); await shot('61-ana-dagilim');
    result.anaDagilim = await win.webContents.executeJavaScript("document.querySelector('#distBox')?.innerText.slice(0,900)||null");
    result.fonSepeti = { ic: Object.fromEntries(Object.entries((data.subHold && data.subHold.main) || {}).map(([k, v]) => [k, (v.items || []).length + ' kalem ' + (v.date || '')])), etf: Object.fromEntries(Object.entries((data.etfHold && data.etfHold.main) || {}).map(([k, v]) => [k, v.miss ? 'yok' : (v.top || []).length + ' pozisyon, ' + (v.sec || []).length + ' sektör'])) };
    result.fonSepetiTema = await win.webContents.executeJavaScript("(()=>{ try { const {lt}=window.pusulaLT(); return lt.rows.slice(0,14).map(r=>r.key+' '+r.cat+' %'+(r.w*100).toFixed(1)).join(' | '); } catch(e) { return 'HATA '+e.message; } })()");
    result.haberOzet = await win.webContents.executeJavaScript("document.querySelector('#newsBrief')?.hidden ? 'gizli (gelişme yok)' : document.querySelector('#newsBrief')?.innerText.slice(0,1200)");
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('THYAO')"); await wait(2000);
    await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Al/sat'))?.scrollIntoView()"); await wait(500); await shot('55-sinyal-testi');
    result.sinyalTesti = await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Al/sat'))?.closest('.card')?.innerText.slice(0,1400)||null");
    await win.webContents.executeJavaScript("document.querySelector('#aBody .brk')?.scrollIntoView()"); await wait(500); await shot('62-kurum-hedefleri');
    result.kurumHedefTHYAO = await win.webContents.executeJavaScript("document.querySelector('#aBody .brk')?.innerText.slice(0,1500)||'kart yok'");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='sintest'"); await wait(1500); await win.webContents.executeJavaScript("document.querySelector('[data-bulk]')?.click()");
    for (let k = 0; k < 60; k++) { await wait(3000); const done = await win.webContents.executeJavaScript("!!document.querySelector('#btBulk table')"); if (done) break; }
    await shot('56-toplu-test'); result.topluTest = await win.webContents.executeJavaScript("document.querySelector('#btBulk')?.innerText.slice(0,1500)||null");
    await win.webContents.executeJavaScript("scrollTo(0,0); location.hash='plan'"); await wait(2000); await win.webContents.executeJavaScript("document.querySelector('#riskPro')?.closest('.card')?.scrollIntoView()"); await wait(500); await shot('57-portfoy-riski');
    result.portfoyRiski = await win.webContents.executeJavaScript("document.querySelector('#riskPro')?.innerText.slice(0,2000)||null");
    for (const sym of ['THYAO', 'AKBNK']) {
      await win.webContents.executeJavaScript(`scrollTo(0,0); window.pusulaGo('${sym}')`); await wait(2500);
      await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Değerleme'))?.scrollIntoView()"); await wait(600); await shot('54-degerleme-' + sym);
      result['degerleme' + sym] = await win.webContents.executeJavaScript("[...document.querySelectorAll('#aBody h3')].find(h=>h.textContent.startsWith('Değerleme'))?.closest('.card')?.innerText.slice(0,1800)||null");
    }
    await win.webContents.executeJavaScript("(()=>{const b=document.querySelector('#sSig [data-unwatch=\"ASML.AS\"]'); b?.click(); setTimeout(()=>document.querySelector('#sSig [data-unwatch=\"ASML.AS\"]')?.click(),300);})()"); await wait(2500);
    result.takiptenCikar = await win.webContents.executeJavaScript("!document.querySelector('#sSig [data-unwatch=\"ASML.AS\"]') && !Object.keys(window.__pusulaS?.assets||{}).includes('ASML.AS') ? 'silindi' : 'duruyor'");
    await wait(1500); result.takiptenCikarDiskte = Object.keys(data.assets || {}).filter(k => k.startsWith('ASML')).join(',') || 'yok';
    await win.webContents.executeJavaScript("location.hash='radar'; scrollTo(0,0)"); await wait(1500);
    result.radarRisk = await win.webContents.executeJavaScript("document.querySelector('#rdRiskN')?.textContent||null");
    // Yeni menü: fon grubu alt sekmeleri
    await win.webContents.executeJavaScript("location.hash='fonlar'; scrollTo(0,0)"); await wait(1500); await shot('35-menu-fonlar');
    result.menu = await win.webContents.executeJavaScript("({nav:[...document.querySelectorAll('#nav a')].map(a=>a.textContent), sub:[...document.querySelectorAll('#subnav a')].map(a=>a.textContent+(a.classList.contains('on')?'*':''))})");
    // Fon içeriği (fon detayı), sektör, senaryo, karar karnesi
    await win.webContents.executeJavaScript("scrollTo(0,0); window.pusulaGo('AFT')"); await wait(6000); await shot('23-fon-gunluk');
    result.fonGunluk = await win.webContents.executeJavaScript("document.querySelector('#fonGunluk')?.innerText.slice(0,1500)||null");
    await win.webContents.executeJavaScript("document.querySelector('#fonIcerik')?.scrollIntoView()"); await wait(800); await shot('23-fon-icerik');
    result.fonOrtusme = await win.webContents.executeJavaScript("document.querySelector('#fonIcerik p')?.innerText||null");
    await win.webContents.executeJavaScript("document.querySelector('#fonIcerik [data-qc]')?.click()"); await wait(4000); await shot('37-fon-hisse-grafik');
    result.hizliBakis = await win.webContents.executeJavaScript("document.querySelector('#detB')?.innerText.slice(0,400)||null");
    await win.webContents.executeJavaScript("document.querySelector('#det [data-close]')?.click()"); await wait(400);
    await win.webContents.executeJavaScript("location.hash='dolayli'"); await wait(2000); await win.webContents.executeJavaScript("[...document.querySelectorAll('#dBody h3')].find(h=>h.textContent.startsWith('Sektör'))?.scrollIntoView()"); await wait(800); await shot('24-sektor');
    await win.webContents.executeJavaScript("location.hash='plan'"); await wait(2000); await win.webContents.executeJavaScript("document.querySelector('#scnBox')?.closest('.card')?.scrollIntoView()"); await wait(800); await shot('25-senaryo');
    await win.webContents.executeJavaScript("document.querySelector('#auBox')?.closest('.card')?.scrollIntoView()"); await wait(800); await shot('26-karne');
    result.yeni2 = await win.webContents.executeJavaScript("(()=>({fon:document.querySelector('#fonIcerik')?.innerText.slice(0,700)||null, scn:document.querySelector('#scnBox')?.innerText.slice(0,400), au:document.querySelector('#auBox')?.innerText.slice(0,500), bm:document.querySelector('#bmNote')?.innerText.slice(0,300), sek:[...document.querySelectorAll('#dBody .card')].find(c=>c.innerText.startsWith('Sektör'))?.innerText.slice(0,400)||null}))()");
    result.secmap = data.secmap && data.secmap.main ? { n: Object.keys(data.secmap.main.map).length, ornek: Object.entries(data.secmap.main.map).slice(0, 5) } : null;
    { const html = fs.readFileSync(path.join(__dirname, 'renderer', 'index.html'), 'utf8'); const bad = []; for (const m of html.matchAll(/<section data-v="(\w+)">([\s\S]*?)<\/section>/g)) { const o = (m[2].match(/<div\b/g) || []).length, c = (m[2].match(/<\/div>/g) || []).length; if (o !== c) bad.push(`${m[1]} ${o}/${c}`); } result.htmlDenge = bad.length ? bad : 'tamam'; }
    // Telefon görünümü: özet dosyası ve mobil sayfa (arka plan fon tahminleri bitsin)
    await win.webContents.executeJavaScript("location.hash='ana'"); await wait(30000);
    try {
      const mf = path.join(app.getPath('userData'), 'pusula-mobil.json'), mj = fs.existsSync(mf) ? fs.readFileSync(mf, 'utf8') : null;
      result.mobilDurum = await win.webContents.executeJavaScript("document.querySelector('#mobInfo')?.innerText||null").catch(() => null);
      result.mobil = mj ? { err: JSON.parse(mj).err, boyut: mj.length, fon: Object.keys(JSON.parse(mj).funds || {}), poz: (JSON.parse(mj).pos || []).length } : null;
      if (mj) {
        const mw = new BrowserWindow({ width: 412, height: 880, show: false, webPreferences: { contextIsolation: true, sandbox: true } });
        await mw.loadFile(path.join(__dirname, 'mobile', 'index.html'));
        await mw.webContents.executeJavaScript(`localStorage.setItem('pusula-mobil-v1', ${JSON.stringify(mj)}); location.reload();`).catch(() => { });
        await wait(1500);
        const mshot = async n => { const im = await mw.webContents.capturePage(); fs.writeFileSync(path.join(out, n + '.png'), im.toPNG()); };
        await mshot('30-mobil-ozet');
        await mw.webContents.executeJavaScript("document.querySelector('nav button[data-t=fon]').click()"); await wait(500); await mshot('31-mobil-fonlar');
        await mw.webContents.executeJavaScript("document.querySelector('[data-f]')?.click()"); await wait(500); await mshot('32-mobil-fon-detay');
        await mw.webContents.executeJavaScript("scrollTo(0, 900)"); await wait(400); await mshot('33-mobil-fon-icerik');
        result.mobilSayfa = await mw.webContents.executeJavaScript("document.querySelector('main').innerText.slice(0,400)");
        await mw.webContents.executeJavaScript("document.querySelector('nav button[data-t=var]').click(); setTimeout(()=>document.querySelector('[data-v]')?.click(),200)"); await wait(800); await mshot('34-mobil-hisse');
        result.mobilHisse = await mw.webContents.executeJavaScript("document.querySelector('main').innerText.slice(0,600)");
        mw.destroy();
      }
    } catch (err) { result.mobilHata = String(err && err.stack || err); }
    await win.webContents.executeJavaScript("location.hash='dolayli'"); await wait(1500);
    // Bildirim detayı paneli: ilk KAP bildirimine tıkla
    result.detailClick = await win.webContents.executeJavaScript("(()=>{const a=[...document.querySelectorAll('[data-det]')].find(x=>x.offsetParent); if(!a) return 'görünür bağlantı yok'; a.click(); return a.dataset.det;})()");
    await wait(5000); await shot('10-detay');
    try { const idx = (Object.values(data.news || {}).find(n => n.kat === 'kap' && n.tip !== 'pdr') || {}).u?.match(/(\d+)$/)?.[1]; if (idx) { const d = await sources.kapDetail(+idx); result.detail = { idx, summary: d.summary, blocks: d.blocks.length, fields: d.fields.length, files: d.files, first: (d.blocks[0] || '').slice(0, 300) }; } } catch (e) { result.detail = String(e); }
    await win.webContents.executeJavaScript("document.querySelector('#det [data-close]')?.click(); document.querySelector('#thm [data-t=dark]')?.click(); location.hash='ana'"); await wait(2000); await shot('11-koyu');
    result.assets = Object.fromEntries(Object.entries(data.assets || {}).map(([k, a]) => [k, { type: a.type, name: a.name, px: (a.px || []).length, last: a.last, lastDate: a.lastDate, shares: a.shares, fin: (a.fin || []).map(f => `${f.y}/${f.m} rev=${f.rev} ni=${f.ni} ta=${f.ta} eq=${f.eq} tl=${f.tl}`), hold: (a.hold || []).map(h => ({ date: h.date, src: h.src, n: h.items.length, sum: h.sum, top: h.items.slice().sort((x, y) => y.w - x.w).slice(0, 5).map(i => `${i.code || ''} ${i.name} ${i.w}`) })) }]));
    result.status = await win.webContents.executeJavaScript("document.querySelector('#st').textContent");
  } catch (e) { result.error = String(e && e.stack || e); }
  result.logs = logs;
  fs.writeFileSync(path.join(out, 'sonuc.json'), JSON.stringify(result, null, 1));
  app.quit();
}
