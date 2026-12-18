/* Ortak çekirdek: masaüstü (Electron) ve Android aynı veri birleştirme ve önbellekli sorgu mantığını kullanır */
'use strict';
// Veri güncellemesinin sonucunu (res) güncel veriye uygula; kullanıcı bu sırada düzenleme yapmış olabilir
function applyRefresh(data, res, why, only) {
  // Yamaları güncel veriye uygula (kullanıcı bu sırada düzenleme yapmış olabilir)
  data.assets = data.assets || {};
  for (const [id, p] of Object.entries(res.patches || {})) { if (!data.assets[id]) continue; data.assets[id] = { ...data.assets[id], ...p }; } // güncelleme sürerken silinen varlık geri gelmesin
  for (const [id, n] of Object.entries(res.news || {})) { data.news = data.news || {}; data.news[id] = n; }
  if (res.radar) { data.radar = { main: res.radar }; }
  if (res.bench) { data.bench = { main: res.bench }; }
  if (res.cal) { data.cal = { main: res.cal }; }
  if (res.fonlar) { data.fonlar = { main: res.fonlar }; }
  if (res.risk) { data.risk = { main: res.risk }; }
  if (res.mk) { data.mk = { main: res.mk }; }
  if (res.health) {   // kaynak başına son başarılı çekim korunur, son çalışmanın sonucu üzerine yazılır
    const H = (data.health && data.health.main) || { src: {} }, at = new Date().toISOString();
    for (const [k, v] of Object.entries(res.health)) { const o = H.src[k] || {}; H.src[k] = { lastOk: v.lastOk || o.lastOk || null, run: { ok: v.ok, fail: v.fail, nf: v.nf || 0, nfLast: v.lastNf || null, err: v.fail ? v.lastErr : null, errPath: v.fail ? v.lastErrPath || null : null, at }, lastErr: v.lastErr || o.lastErr || null, lastErrAt: v.lastErrAt || o.lastErrAt || null }; }
    H.at = at; if (res.full) H.fullAt = at; data.health = { main: H };
  }
  if (res.logos) { data.logos = { main: { ...((data.logos && data.logos.main) || {}), ...res.logos } }; }
  if (res.subHold) data.subHold = { main: { ...((data.subHold && data.subHold.main) || {}), ...res.subHold } };
  if (res.etfHold) data.etfHold = { main: { ...((data.etfHold && data.etfHold.main) || {}), ...res.etfHold } };
  if (res.secmap) { const old = (data.secmap && data.secmap.main && data.secmap.main.map) || {}; data.secmap = { main: { map: { ...old, ...res.secmap }, at: new Date().toISOString() } }; }
  if (res.macro) {
    const mm = { ...((data.macro || {}).main || {}) };
    if (res.macro.ufe) Object.assign(mm, { ufe: res.macro.ufe, tufe: res.macro.tufe, at: res.macro.at });
    if (res.macro.pka) mm.pka = { ...res.macro.pka, at: new Date().toISOString() };
    if (res.macro.tufeY) mm.tufeY = res.macro.tufeY;
    if (res.macro.ppk) { mm.ppk = res.macro.ppk; mm.mpx = res.macro.px; mm.mAt = new Date().toISOString(); }
    if (res.macro.stress && Object.keys(res.macro.stress).length) mm.stress = res.macro.stress;
    data.macro = { main: mm };
    // TÜFE tablosunu otomatik tamamla (elle girilen aylar korunur)
    const st = data.settings = data.settings || {}; const cur = (st.cpi && st.cpi.m) || {};
    const m = { ...cur }; let add = 0; for (const [k, v] of Object.entries(res.macro.tufe || {})) if (k >= '2015-01' && m[k] == null) { m[k] = v; add++; }
    if (add) st.cpi = { m, updated: new Date().toISOString().slice(0, 10), src: 'TCMB / TÜİK aylık TÜFE değişimi' };
  }
  data.settings = data.settings || {};
  const kapOk = !only && !(res.errors || []).some(e => e.startsWith('KAP'));
  const info = { at: new Date().toISOString(), why, errors: res.errors || [], updated: res.updated || [], ...(res.lite ? { lite: true } : {}) };
  data.settings.main = { ...(data.settings.main || {}), [only ? 'lastPartial' : 'lastRefresh']: info, ...(kapOk ? { kapSince: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10) } : {}) };
  return data;
}

// Önbellekli tek seferlik sorgular (masaüstünde IPC, Android'de doğrudan çağrı)
function makeApi(sources) {
  const C = {}, cache = (name, ms) => { const m = C[name] || (C[name] = new Map()); return { get: k => { const c = m.get(k); return c && Date.now() - c.t < ms ? c.v : undefined; }, set: (k, v) => m.set(k, { t: Date.now(), v }) }; };
  const okSym = s => typeof s === 'string' && /^[A-Za-z0-9.^=\-]{1,20}$/.test(s);
  const det = cache('det', 864e5 * 365), mv = cache('mv', 6 * 3600e3), qc = cache('qc', 30 * 60e3), pr = cache('pr', 12 * 3600e3), hc = cache('hc', 10 * 60e3), lv = cache('lv', 10 * 60e3), it = cache('it', 10 * 60e3), ig = cache('ig', 10 * 60e3), fpc = cache('fpc', 6 * 3600e3);
  return {
    async detail(index) { index = parseInt(index, 10); if (!(index > 0)) throw new Error('geçersiz bildirim'); const c = det.get(index); if (c) return c; const d = await sources.kapDetail(index); det.set(index, d); return d; },
    async marketView(kinds, coins) {
      const ok = x => Array.isArray(x) && x.length <= 4 && x.every(s => typeof s === 'string' && /^[A-Za-z0-9]{1,12}$/.test(s));
      if (!ok(kinds) || !ok(coins)) return null; const key = kinds.join(',') + '|' + coins.join(','), c = mv.get(key); if (c) return c;
      try { const v = await sources.marketView(kinds, coins); mv.set(key, v); return v; } catch (err) { return null; }
    },
    async quickChart(sym) {
      if (!okSym(sym)) return null; const c = qc.get(sym); if (c) return c;
      try { const r = await sources.yahoo(sym, '1y'); const v = { px: r.map(x => [x[0], x[4]]), hi: Math.max(...r.map(x => x[2])), lo: Math.min(...r.map(x => x[3])), cur: r.currency || null, name: r.name || null }; qc.set(sym, v); return v; } catch (err) { return null; }
    },
    async pressNews(sym, name) {
      if (typeof sym !== 'string' || !/^[A-Z0-9.]{2,12}$/.test(sym)) return []; const c = pr.get(sym); if (c) return c;
      try { const v = await sources.pressNews(sym, typeof name === 'string' ? name.slice(0, 80) : ''); pr.set(sym, v); return v; } catch (err) { return []; }
    },
    // BES/fon fiyat serileri (TEFAS, 5 yıl). Yalnız fon kodu (3 harf/rakam) kabul edilir.
    async fundPrices(codes) {
      if (!Array.isArray(codes)) return {}; codes = [...new Set(codes.filter(c => typeof c === 'string' && /^[A-Z0-9]{3}$/.test(c)))].slice(0, 20);
      const out = {};
      for (const c of codes) { const h = fpc.get(c); if (h) { out[c] = h; continue; } try { const r = await sources.tefas(c, 60); const v = { px: r.rows.map(x => [x[0], x[4]]), name: r.name || '' }; if (v.px.length) fpc.set(c, v); out[c] = v; } catch (err) { out[c] = { err: String(err.message || err) }; } }
      return out;
    },
    async histCloses(syms) {
      if (!Array.isArray(syms)) return {}; syms = syms.filter(okSym).slice(0, 80);
      const out = {}, todo = []; let k = 0;
      for (const s of syms) { const c = hc.get(s); if (c) out[s] = c; else todo.push(s); }
      const worker = async () => { while (k < todo.length) { const s = todo[k++]; try { const r = await sources.yahoo(s, '6mo'); const v = r.map(x => [x[0], x[4]]); hc.set(s, v); out[s] = v; } catch (err) { } } };
      await Promise.all([worker(), worker(), worker(), worker()]); return out;
    },
    // Gün içi: her gün TSİ 18:00'deki (15:00 UTC) fiyat ve şu anki fiyat. Yabancı varlıklı fonlar bu saatteki fiyatla değerleniyor.
    async intraday(syms) {
      if (!Array.isArray(syms)) return {}; syms = syms.filter(okSym).slice(0, 60);
      const out = {}, todo = []; let k = 0;
      for (const s of syms) { const c = it.get(s); if (c) out[s] = c; else todo.push(s); }
      const worker = async () => { while (k < todo.length) { const s = todo[k++]; try { const v = await sources.intraday18(s); it.set(s, v); out[s] = v; } catch (err) { } } };
      await Promise.all([worker(), worker(), worker(), worker()]); return out;
    },
    // Değerleme anı ızgarası (5 dk): fonların değerlendiği saati bulmak ve o saatteki fiyatla tahmin için
    async intradayGrid(syms) {
      if (!Array.isArray(syms)) return {}; syms = syms.filter(okSym).slice(0, 60);
      const out = {}, todo = []; let k = 0;
      for (const s of syms) { const c = ig.get(s); if (c) out[s] = c; else todo.push(s); }
      const worker = async () => { while (k < todo.length) { const s = todo[k++]; try { const v = await sources.intradayGrid(s); ig.set(s, v); out[s] = v; } catch (err) { } } };
      await Promise.all([worker(), worker(), worker(), worker()]); return out;
    },
    async liveMoves(syms) {
      if (!Array.isArray(syms)) return {}; syms = syms.filter(okSym).slice(0, 80);
      const key = syms.slice().sort().join(','), c = lv.get(key); if (c) return c;
      const v = await sources.liveMoves(syms); lv.set(key, v); return v;
    },
    // Toplu sinyal testi fiyatları: önbellek nesnesi dışarıdan (dosya / cihaz deposu) verilir
    async bulkPrices(syms, cache) {
      if (!Array.isArray(syms) || syms.length > 150 || !syms.every(x => typeof x === 'string' && /^[A-Z0-9]{3,6}$/.test(x))) return null;
      const fresh = s => cache[s] && Date.now() - cache[s].t < 24 * 3600e3, todo = syms.filter(s => !fresh(s)); let k = 0;
      const worker = async () => { while (k < todo.length) { const s = todo[k++]; try { const r = await sources.yahoo(s + '.IS', '5y'); cache[s] = { t: Date.now(), px: r.map(x => [x[0], x[1], x[2], x[3], x[4], x[5]]) }; } catch (err) { } } };
      await Promise.all([worker(), worker(), worker(), worker()]);
      const out = {}; for (const s of syms) if (cache[s]) out[s] = cache[s].px; return out;
    }
  };
}
module.exports = { applyRefresh, makeApi };
