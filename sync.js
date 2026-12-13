/* PC ↔ telefon eşitlemesi (Dropbox, yalnız uygulama klasörü). Masaüstü ve Android aynı kodu kullanır.
   Eşitlenen: kullanıcının girdiği veriler (işlemler, temettüler, varlık tanımları ve notları, ayarlar, enflasyon tablosu).
   Eşitlenmeyen: piyasa verisi (fiyat, mali tablo, fon içerikleri…); her cihaz bunları kendisi çeker.
   Yöntem: üç yönlü birleştirme (son eşitleme = taban, yerel, uzak). Aynı kaydı iki cihaz farklı değiştirdiyse en son
   değiştirilen kazanır; bir taraf silip öteki değiştirdiyse değişiklik korunur. */
'use strict';
const APP_KEY = 'b51g7e04dtymzss', PATH = '/pusula-esitleme.json';
const A_KEYS = ['sym', 'name', 'type', 'mkt', 'src', 'cur', 'noAuto', 'risky', 'riskNote', 'splDo', 'divNo', 'stopaj', 'alarms', 'unit', 'note', 'tags'];
const DEV_KEYS = new Set(['backupDir', 'lastRefresh', 'lastPartial', 'kapSince', 'liteMobile', 'deskLogin']);
const J = v => v === undefined ? undefined : JSON.stringify(v, Object.keys(v || {}).length ? undefined : undefined);
const stable = v => v === undefined ? '∅' : JSON.stringify(sortKeys(v));
function sortKeys(v) { if (Array.isArray(v)) return v.map(sortKeys); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort()) if (v[k] !== undefined) o[k] = sortKeys(v[k]); return o; } return v; }

function userPart(d) {
  d = d || {}; const assets = {};
  for (const [id, a] of Object.entries(d.assets || {})) { if (!a || !a.sym) continue; const o = {}; for (const k of A_KEYS) if (a[k] !== undefined && a[k] !== null && a[k] !== '') o[k] = a[k]; assets[id] = o; }
  const main = (d.settings && d.settings.main) || {}, set = {}; for (const [k, v] of Object.entries(main)) if (!DEV_KEYS.has(k) && v !== undefined) set[k] = v;
  return { assets, txns: { ...(d.txns || {}) }, divs: { ...(d.divs || {}) }, set, cpi: (d.settings && d.settings.cpi) || null };
}
// Üç yönlü birleştirme: kayıt kayıt
function merge3(B, L, R, preferL) {
  B = B || {}; L = L || {}; R = R || {}; const out = {}; let conflicts = 0;
  for (const k of new Set([...Object.keys(B), ...Object.keys(L), ...Object.keys(R)])) {
    const b = stable(B[k]), l = stable(L[k]), r = stable(R[k]); let v;
    if (l === r) v = L[k]; else if (l === b) v = R[k]; else if (r === b) v = L[k];
    else { conflicts++; v = L[k] === undefined ? R[k] : R[k] === undefined ? L[k] : (preferL ? L[k] : R[k]); }
    if (v !== undefined) out[k] = v;
  }
  return { out, conflicts };
}
function mergeAll(base, loc, rem, preferL) {
  base = base || {}; let c = 0; const m = {};
  for (const k of ['assets', 'txns', 'divs', 'set']) { const r = merge3(base[k], loc[k], rem[k], preferL); m[k] = r.out; c += r.conflicts; }
  const b = stable(base.cpi), l = stable(loc.cpi), r = stable(rem.cpi); m.cpi = l === r || r === b ? loc.cpi : l === b ? rem.cpi : (preferL ? loc.cpi : rem.cpi);
  return { m, conflicts: c };
}
// Birleşmiş kullanıcı verisini cihazdaki tam veriye uygula; yeni eklenen varlıkların sembollerini döndür
function applyUser(d, M) {
  M = JSON.parse(JSON.stringify(M));   // cihaz verisi tabanla aynı nesneleri paylaşmasın
  d.txns = M.txns || {}; d.divs = M.divs || {};
  d.settings = d.settings || {}; const main = d.settings.main || {}, keep = {}; for (const k of DEV_KEYS) if (main[k] !== undefined) keep[k] = main[k];
  d.settings.main = { ...M.set, ...keep }; if (M.cpi) d.settings.cpi = M.cpi;
  d.assets = d.assets || {}; const added = [];
  for (const id of Object.keys(d.assets)) if (!M.assets[id]) delete d.assets[id];
  for (const [id, u] of Object.entries(M.assets)) {
    const a = d.assets[id];
    if (!a) { d.assets[id] = { ...u, px: [], fin: [], hold: [] }; added.push(u.sym); continue; }
    for (const k of A_KEYS) { if (u[k] === undefined) delete a[k]; else a[k] = u[k]; }
  }
  return added;
}

// Dropbox istemcisi + eşitleme. env: { store: {get,set,del}(ad) (anahtar şifreli saklanır), getData(), applied(added, info), openUrl(url), dev }
function makeSync(env) {
  const enc = s => btoa(String.fromCharCode(...new Uint8Array(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let tok = null, busy = null, last = null;
  const status = async () => { const t = await env.store.get('dropbox'); const m = (await env.store.get('esitleme-durum')) || {}; return { connected: !!(t && t.refresh), last: m.at || null, err: m.err || null, conflicts: m.conflicts || 0, dev: env.dev }; };
  async function authUrl() {
    const v = enc(crypto.getRandomValues(new Uint8Array(48))), ch = enc(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    await env.store.set('dropbox-pkce', { v, at: Date.now() });
    const u = `https://www.dropbox.com/oauth2/authorize?client_id=${APP_KEY}&response_type=code&code_challenge=${ch}&code_challenge_method=S256&token_access_type=offline`;
    if (env.openUrl) await env.openUrl(u); return u;
  }
  async function form(body) { const r = await fetch('https://api.dropboxapi.com/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body).toString() }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error_description || j.error || ('Dropbox ' + r.status)); return j; }
  async function connect(code) {
    const p = await env.store.get('dropbox-pkce'); if (!p) throw new Error('Önce "Dropbox ile bağlan" düğmesine bas.');
    const j = await form({ code: String(code || '').trim(), grant_type: 'authorization_code', code_verifier: p.v, client_id: APP_KEY });
    if (!j.refresh_token) throw new Error('Dropbox kalıcı izin vermedi.');
    await env.store.set('dropbox', { refresh: j.refresh_token, uid: j.account_id || null }); await env.store.del('dropbox-pkce');
    tok = { a: j.access_token, exp: Date.now() + (j.expires_in || 14400) * 1000 - 60000 };
    return sync('bağlantı');
  }
  async function disconnect() { await env.store.del('dropbox'); await env.store.del('esitleme-taban'); await env.store.set('esitleme-durum', {}); tok = null; return true; }
  async function access() {
    if (tok && tok.exp > Date.now()) return tok.a;
    const t = await env.store.get('dropbox'); if (!t || !t.refresh) throw new Error('Dropbox bağlı değil.');
    const j = await form({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: APP_KEY });
    tok = { a: j.access_token, exp: Date.now() + (j.expires_in || 14400) * 1000 - 60000 }; return tok.a;
  }
  const argH = o => JSON.stringify(o).replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  async function download() {
    const a = await access();
    const m = await fetch('https://api.dropboxapi.com/2/files/get_metadata', { method: 'POST', headers: { Authorization: 'Bearer ' + a, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: PATH }) });
    if (m.status === 409) return { rev: null, data: null };
    if (!m.ok) throw new Error('Dropbox ' + m.status); const meta = await m.json();
    const r = await fetch('https://content.dropboxapi.com/2/files/download', { method: 'POST', headers: { Authorization: 'Bearer ' + a, 'Dropbox-API-Arg': argH({ path: 'rev:' + meta.rev }) } });
    if (!r.ok) throw new Error('Dropbox indirme ' + r.status);
    return { rev: meta.rev, data: JSON.parse(await r.text()) };
  }
  async function upload(obj, rev) {
    const a = await access();
    const r = await fetch('https://content.dropboxapi.com/2/files/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + a, 'Content-Type': 'application/octet-stream', 'Dropbox-API-Arg': argH({ path: PATH, mode: rev ? { '.tag': 'update', update: rev } : 'add', autorename: false, mute: true }) }, body: JSON.stringify(obj) });
    if (r.status === 409) return null; if (!r.ok) throw new Error('Dropbox yükleme ' + r.status); return (await r.json()).rev;
  }
  async function once(why) {
    const d = env.getData(); if (!d) return { skip: true };
    const loc = userPart(d), base = await env.store.get('esitleme-taban'), meta = (await env.store.get('esitleme-yerel')) || {};
    // Yerel değişiklik zamanı: kullanıcı verisi son bakıştan beri değiştiyse şimdi say
    const lj = stable(loc); if (meta.j !== lj) { meta.j = lj; meta.at = Date.now(); await env.store.set('esitleme-yerel', meta); }
    const R = await download(), rem = R.data && R.data.u ? R.data.u : null;
    let M, conflicts = 0;
    if (!rem) M = loc;
    else if (!base) { const x = mergeAll({}, loc, rem, false); M = x.m; conflicts = x.conflicts; }   // ilk bağlantı: iki taraf birleşir, aynı kayıtta uzak kazanır
    else { const x = mergeAll(base, loc, rem, (meta.at || 0) > (R.data.at || 0)); M = x.m; conflicts = x.conflicts; }
    const changedLocal = stable(M) !== lj, changedRemote = !rem || stable(M) !== stable(rem);
    if (changedRemote) { const rv = await upload({ v: 1, at: Date.now(), dev: env.dev, u: M }, R.rev); if (rv === null) return { retry: true }; }
    let added = [];
    if (changedLocal) { added = applyUser(d, M); meta.j = stable(userPart(d)); meta.at = Date.now(); await env.store.set('esitleme-yerel', meta); }
    await env.store.set('esitleme-taban', M);
    const info = { at: new Date().toISOString(), why, up: changedRemote, down: changedLocal, added: added.length, conflicts, n: Object.keys(M.txns).length };
    await env.store.set('esitleme-durum', info);
    if (changedLocal) await env.applied(added, info);
    return info;
  }
  async function sync(why) {
    if (busy) return busy;
    busy = (async () => {
      try { if (!(await status()).connected) return { off: true }; for (let k = 0; k < 3; k++) { const r = await once(why); if (!r.retry) { last = r; return r; } } throw new Error('Dropbox dosyası aynı anda değişti; tekrar denenecek.'); }
      catch (e) { const m = (await env.store.get('esitleme-durum')) || {}; await env.store.set('esitleme-durum', { ...m, err: String(e.message || e), errAt: new Date().toISOString() }); return { err: String(e.message || e) }; }
      finally { busy = null; }
    })();
    return busy;
  }
  return { status, authUrl, connect, disconnect, sync };
}
module.exports = { makeSync, userPart, mergeAll, applyUser, merge3 };
