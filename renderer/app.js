{
const $ = s => document.querySelector(s);
const DESK = !!window.pusula, ANDROID = !!(window.pusula && window.pusula.platform === 'android'), HERE = ANDROID ? 'Bu telefonda' : 'Bu bilgisayarda';
const pRefresh = async only => { if (window.pusulaFlush) await window.pusulaFlush(); return window.pusula.refresh(only); };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = {};
const fmt = (n, d = 2) => n == null || !isFinite(n) ? '—' : (NF[d] || (NF[d] = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }))).format(n);
const fp = n => n == null || !isFinite(n) ? '—' : fmt(n, Math.abs(n) < 1 ? 4 : Math.abs(n) < 10 ? 3 : 2);
const fpct = (n, d = 1) => n == null || !isFinite(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + '%' + fmt(Math.abs(n) * 100, d);
const fbig = n => n == null || !isFinite(n) ? '—' : Math.abs(n) >= 1e9 ? fmt(n / 1e9, 2) + ' mlr' : Math.abs(n) >= 1e6 ? fmt(n / 1e6, 2) + ' mn' : fmt(n, 0);
const fpc = (n, d = 1) => n == null || !isFinite(n) ? '—' : (n < 0 ? '−' : '') + '%' + fmt(Math.abs(n) * 100, d);
const fc = n => n == null || !isFinite(n) ? '—' : Math.abs(n) >= 1e6 ? fmt(n / 1e6, Math.abs(n) >= 1e8 ? 0 : 2) + ' mn' : Math.abs(n) >= 1e4 ? fmt(n, 0) : fp(n);
const fm = (n, d = 0) => n == null || !isFinite(n) ? '—' : (n < 0 ? '−' : '') + '₺' + fmt(Math.abs(n), d);
const fx = (n, d = 2) => n == null || !isFinite(n) ? '—' : fmt(n, d) + 'x';
const cls = n => n > 0 ? 'up' : n < 0 ? 'dn' : '';
const TYPES = { hisse: 'Hisse', fon: 'Fon', emtia: 'Emtia', coin: 'Kripto' };
const pad = n => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const sid = s => String(s).toUpperCase().replace(/[^A-Z0-9_~:@+-]/g, '-').slice(0, 120) || 'X';
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const dshort = iso => iso ? `${+iso.slice(8, 10)} ${AYLAR[+iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}` : '';
const dtr = iso => iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';
const tagH = l => `<span class="tag t-${l.replace(/\s/g, '')}">${l}</span>`;
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); };

/* ---------------- Durum ve saklama ---------------- */
const S = { assets: {}, txns: {}, settings: { rf: '', infl: '' }, cpi: {}, news: [] };
let db = null; const LS = 'yatirim-pusulasi-v1';
const setSt = (txt, k) => { const c = $('#st'); c.className = 'chip ' + (k || ''); c.lastElementChild.textContent = txt; c.title = txt; };
function loadLocal() { try { const j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j) { S.assets = j.assets || {}; S.txns = j.txns || {}; S.settings = { ...S.settings, ...(j.settings || {}) }; S.cpi = j.cpi || {}; S.news = j.news || []; return true; } } catch (e) { } return false; }
function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { } }
const chain = {};
function w(path, data) {
  if (!db) { saveLocal(); return Promise.resolve(); }
  const p = (chain[path] || Promise.resolve()).then(() => data === null ? db.doc(path).delete() : db.doc(path).set(data))
    .catch(e => toast('Kaydedilemedi: ' + (e && (e.message || e.code) || e)));
  chain[path] = p; return p;
}
const putAsset = a => { S.assets[a.sym] = a; const id = sid(a.sym), extra = (AIDS[a.sym] || []).filter(x => x !== id); if (extra.length) { extra.forEach(x => w('assets/' + x, null)); AIDS[a.sym] = [id]; } return w('assets/' + id, a); };
var AIDS = {};
// Aynı varlığın eski sürümlerden kalma farklı anahtarlı kopyaları da silinir (yoksa silinen varlık geri gelir)
const delAsset = sym => { delete S.assets[sym]; const L = new Set([sid(sym), ...(AIDS[sym] || [])]); delete AIDS[sym]; return Promise.all([...L].map(id => w('assets/' + id, null))); };
const putTx = t => { S.txns[t.id] = t; return w('txns/' + t.id, t); };
const delTx = id => { delete S.txns[id]; return w('txns/' + id, null); };
const putSettings = () => w('settings/main', S.settings);
const putCpi = () => w('settings/cpi', { m: S.cpi, updated: today() });
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Fiziki altın birimleri (fiyatları gram altından hesaplanır; sources.js ile aynı liste)
const GOLD_UNITS = [['ALTIN', 'Gram altın (24 ayar)'], ['CEYREK', 'Çeyrek altın'], ['YARIM', 'Yarım altın'], ['TAM', 'Tam altın'], ['CUMHURIYET', 'Cumhuriyet altını'], ['ATA', 'Ata altın'], ['RESAT', 'Reşat altın'], ['GREMSE', 'Gremse (iki buçukluk)'], ['ATA5', 'Beşli ata'], ['BILEZIK', '22 ayar bilezik (gram)'], ['AYAR22', '22 ayar gram'], ['AYAR18', '18 ayar gram'], ['AYAR14', '14 ayar gram'], ['GUMUS', 'Gram gümüş']];
const GOLD_SET = new Set(GOLD_UNITS.map(u => u[0]).concat(['GRAM', 'HAS', 'BESLI']));
const trKey = x => String(x || '').toLocaleUpperCase('tr-TR').replace(/Ç/g, 'C').replace(/Ğ/g, 'G').replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ş/g, 'S').replace(/Ü/g, 'U').replace(/[^A-Z0-9]/g, '');
function guessType(sym) {
  if (GOLD_SET.has(trKey(sym))) return 'emtia';
  const s = String(sym).toUpperCase();
  if (/BTC|ETH|USDT|SOL|XRP|AVAX|DOGE|BNB|ADA/.test(s)) return 'coin';
  if (/XAU|XAG|ALTIN|GUMUS|GÜMÜŞ|GOLD|SILVER|ONS|BRENT|PETROL/.test(s)) return 'emtia';
  if (/^[A-Z]{3}$/.test(s)) return 'fon';
  return 'hisse';
}
function normType(v, sym) {
  const n = C.norm(v);
  if (/^(hisse|pay|stock|bist|equity)/.test(n)) return 'hisse';
  if (/^(fon|fund|tefas|byf|etf)/.test(n)) return 'fon';
  if (/^(emtia|altin|gumus|commodity|maden|gold|silver)/.test(n)) return 'emtia';
  if (/^(coin|kripto|crypto)/.test(n)) return 'coin';
  return guessType(sym);
}
function ensureAsset(sym, type) {
  const a = S.assets[sym];
  return a ? JSON.parse(JSON.stringify(a)) : { sym, name: '', type: type || guessType(sym), last: null, lastDate: null, shares: null, px: [], fin: [] };
}
function lastOf(a) {
  const p = a.px && a.px.length ? a.px[a.px.length - 1] : null;
  if (p && (!a.lastDate || p[0] >= a.lastDate)) return { v: p[4], d: p[0] };
  return { v: a.last, d: a.lastDate };
}
function mergePx(a, rows) {
  const m = new Map((a.px || []).map(r => [r[0], r]));
  for (const r of rows) m.set(r[0], r);
  a.px = [...m.values()].sort((x, y) => x[0].localeCompare(y[0])).slice(-2500);
  const l = a.px[a.px.length - 1];
  if (l && (!a.lastDate || l[0] >= a.lastDate)) { a.last = l[4]; a.lastDate = l[0]; }
}
const rf = () => (C.num(S.settings.rf) || 0) / 100;
const infl = () => (C.num(S.settings.infl) || S.macro?.pka?.tufe12 || 0) / 100;
const inflSrc = () => C.num(S.settings.infl) ? `%${S.settings.infl}, Ayarlar` : S.macro?.pka?.tufe12 ? `%${fmt(S.macro.pka.tufe12, 1)}, TCMB piyasa katılımcıları anketi` : '';

/* Hesap önbelleği: aynı nesne için bir kez hesapla */
let cache = new WeakMap();
/* ---- Sinyal izi: son günlerin puanı, eşikte onaylı etiket ve "neden değişti" ----
   Etiketin değişmesi için puan yeni bölgeye en az 5 puan girmeli ya da 2 gün üst üste orada kalmalı. */
const LBL = s => s >= 50 ? 'GÜÇLÜ AL' : s >= 20 ? 'AL' : s > -20 ? 'TUT' : s > -50 ? 'SAT' : 'GÜÇLÜ SAT';
function stabL(prevL, prevRaw, s) {
  const raw = LBL(s); if (!prevL || raw === prevL) return raw;
  if (LBL(s - 5) === raw && LBL(s + 5) === raw) return raw;
  if (prevRaw === raw) return raw;
  return prevL;
}
function trailOf(a, comb, n = 10) {
  const px = a.px || []; if (px.length < 45 || !comb) return null;
  const out = [];
  for (let k = n; k >= 1; k--) { const p = px.slice(0, px.length - k), last = p[p.length - 1]; const c = C.combined({ ...a, px: p, last: last[4] }, S.settings.sigW); if (c) out.push({ d: last[0], c: last[4], s: c.score, raw: c.label, t: c.t, f: c.f }); }
  out.push({ d: px[px.length - 1][0], c: comb.t ? comb.t.last : null, s: comb.score, raw: comb.label, t: comb.t, f: comb.f, now: 1 });
  let L = null, R = null; for (const e of out) { e.l = stabL(L, R, e.s); L = e.l; R = e.raw; }
  return out;
}
const PART_TXT = {
  'Trend': [v => v > 0 ? 'trend güçlendi' : 'trend zayıfladı'],
  'Momentum (MACD)': [v => v > 0 ? 'MACD toparlandı' : 'MACD zayıfladı'],
  'RSI': [v => v > 0 ? 'RSI ucuz bölgeye indi' : 'RSI yükseldi (pahalılaştı)'],
  'Bollinger': [v => v > 0 ? 'fiyat Bollinger alt bandına yaklaştı' : 'fiyat Bollinger alt bandından uzaklaştı'],
  'Destek/Direnç': [(v, a, b) => a > b ? (b === 0 && a === 1 ? 'desteğe yaklaştı' : 'direnç aşıldı') : (b === 1 && a === 0 ? 'destek kırıldı ya da uzaklaştı' : 'dirence dayandı')]
};
function changeOf(tr) {
  if (!tr || tr.length < 2) return null;
  const a = tr[tr.length - 1], b = tr[tr.length - 2], parts = [];
  if (a.t && b.t) for (const p of a.t.parts) { const q = b.t.parts.find(x => x.k === p.k); if (!q || q.v === p.v) continue; const d = (p.v - q.v) * p.w * (a.f && a.t ? .6 : 1); parts.push({ k: p.k, d, txt: PART_TXT[p.k] ? PART_TXT[p.k][0](p.v - q.v, p.v, q.v) : p.k }); }
  if (a.f && b.f && a.f.score !== b.f.score) parts.push({ k: 'Temel', d: (a.f.score - b.f.score) * .4, txt: 'temel puan değişti (fiyata bağlı oranlar ya da yeni bilanço)' });
  parts.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const pend = a.raw !== a.l;
  return { a, b, ds: a.s - b.s, dc: a.c && b.c ? a.c / b.c - 1 : null, parts, chg: a.l !== b.l, pend };
}
function changeHtml(ch) {
  if (!ch || (Math.abs(ch.ds) < 3 && !ch.chg && !ch.pend)) return '';
  const pr = ch.parts.map(p => `${esc(p.txt)} <span class="${cls(p.d)}">${p.d > 0 ? '+' : ''}${fmt(p.d, 0)}</span>`).join(' · ');
  return `<div class="note" style="margin-top:12px"><b>${ch.chg ? `Sinyal ${esc(ch.b.l)} → ${esc(ch.a.l)}` : 'Dünden bugüne'}:</b> puan ${ch.b.s > 0 ? '+' : ''}${ch.b.s} → ${ch.a.s > 0 ? '+' : ''}${ch.a.s}${ch.dc != null ? ` (fiyat ${fpct(ch.dc)})` : ''}. ${pr ? pr + '.' : 'Bileşenlerde değişiklik yok; puan fiyatla birlikte kaydı.'}
    ${ch.pend ? `<br><span class="sm">Puan ${esc(ch.a.raw)} bölgesine geçti ama eşiğe çok yakın; etiketin değişmesi için yarın da orada kalması ya da 5 puan daha ilerlemesi bekleniyor.</span>` : ''}</div>`;
}
function sig(a) {
  if (!a) return null;
  let c = cache.get(a);
  if (!c) { const v = { ...a, last: lastOf(a).v }, comb = C.combined(v, S.settings.sigW), tr = comb ? (() => { try { return trailOf(a, comb); } catch (e) { return null; } })() : null; if (tr && comb) { comb.raw = comb.label; comb.label = tr[tr.length - 1].l; } c = { comb, tr, ch: tr ? changeOf(tr) : null, st: a.px && a.px.length > 1 ? C.stats(a.px.map(r => r[0]), a.px.map(r => r[4]), a.type, rf()) : null, rat: a.type === 'hisse' ? C.ratios(v) : null }; cache.set(a, c); }
  return c;
}
function portfolio(type) {
  let pos = C.positions(TX());
  for (const p of pos) {
    const a = S.assets[p.sym]; const L = a ? lastOf(a).v : null;
    p.type = a ? a.type : guessType(p.sym); p.last = L;
    p.value = p.qty > 0 ? p.qty * (L ?? p.avg) : 0; p.missing = p.qty > 0 && L == null;
    p.unreal = p.qty > 0 && L != null ? p.value - p.cost : null;
  }
  if (type) pos = pos.filter(p => p.type === type);
  let value = 0, cost = 0, realized = 0, missing = 0;
  for (const p of pos) { value += p.value; cost += p.cost; realized += p.realized; if (p.missing) missing++; }
  pos.forEach(p => p.w = value ? p.value / value : 0);
  const syms = new Set(pos.map(p => p.sym)); let div = 0; for (const x of Object.values(S.divs || {})) if (syms.has(x.sym)) { div += +x.net || 0; const p = pos.find(q => q.sym === x.sym); p.div = (p.div || 0) + (+x.net || 0); }
  return { pos, value, cost, realized, unreal: value - cost, missing, div };
}

/* ---------------- Gezinme ---------------- */
const CLS = { fonlar: 'fon', hisseler: 'hisse', emtia: 'emtia', coin: 'coin' };
const CLS_HASH = { fon: 'fonlar', hisse: 'hisseler', emtia: 'emtia', coin: 'coin' };
const CLS_AD = { fon: 'Fonlar', hisse: 'Hisseler', emtia: 'Emtia', coin: 'Kripto', nakit: 'Nakit ve mevduat' };
const CLS_COL = { fon: 'var(--teal)', hisse: 'var(--blue)', emtia: 'var(--gold)', coin: 'var(--orange)', nakit: '#7a8a7e' };
const BADGE = { fon: ['#1f8a87', '<circle cx="12" cy="12.6" r="6.4" fill="#fff" opacity=".55"/><path d="M12 12.6V6.2a6.4 6.4 0 0 1 6.4 6.4z" fill="#fff"/><path d="M12.9 11.7V5.3a6.4 6.4 0 0 1 6.4 6.4z" fill="#fff" transform="translate(-.2 .2)" opacity="0"/><path d="M12 12.6l4.5 4.5A6.4 6.4 0 0 1 5.6 12.6z" fill="#fff" opacity=".85"/>'], hisse: ['#2f6bd8', '<path d="M7 6v12M12 4.5v13M17 8v10" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/><rect x="5.3" y="9" width="3.4" height="6" rx=".8" fill="#fff"/><rect x="10.3" y="7" width="3.4" height="7.5" rx=".8" fill="#fff" opacity=".7"/><rect x="15.3" y="10" width="3.4" height="5.5" rx=".8" fill="#fff"/>'], emtia: ['#c99a1e', '<path d="M4 18.5l1.8-4.6h5.6l1.8 4.6z" fill="#fff"/><path d="M10.8 18.5l1.8-4.6h5.6l1.8 4.6z" fill="#fff" opacity=".85"/><path d="M7.4 12.9l1.8-4.6h5.6l1.8 4.6z" fill="#fff"/><path d="M9.7 9.4h2.2" stroke="#c99a1e" stroke-width=".9" stroke-linecap="round"/>'], coin: ['#e8862a', '<circle cx="12" cy="12" r="7" fill="#fff"/><path d="M10 8v8M10 8h3.2a2 2 0 0 1 0 4H10m0 0h3.6a2 2 0 0 1 0 4H10M11.2 6.6V8M11.2 16v1.4M13 6.6V8M13 16v1.4" fill="none" stroke="#e8862a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'] };
const badgeSvg = (t, sz = 22) => BADGE[t] ? `<svg class="nb" viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true"><rect width="24" height="24" rx="6.5" fill="${BADGE[t][0]}"/>${BADGE[t][1]}</svg>` : '';
// Varlık simgesi: gerçek logo varsa o, yoksa türün renkli rozeti
const ico = (t, sym) => { const L = sym && S.logos && S.logos[sym] && S.logos[sym].u; if (L && /^data:image\//.test(L)) return `<img class="ti-img" src="${esc(L)}" alt="" loading="lazy">`; return BADGE[t] ? `<span class="ti" title="${CLS_AD[t] || ''}">${badgeSvg(t, 22)}</span>` : ''; };

const VIEWS = ['bes', 'asistan', 'karne', 'varliklar', 'ana', 'fonlar', 'hisseler', 'emtia', 'coin', 'analiz', 'mali', 'dolayli', 'plan', 'radar', 'sintest', 'fonsec', 'incele', 'vergi', 'rapor', 'makro', 'veri'];
const ALIAS = { pusula: 'ana', portfoy: 'fonlar' };
let view = 'ana', hash = 'ana', curType = null, selA = null, selM = null, range = 260, totRange = 99999, newsF = 'tum';
// Üst menü grupları ve her grubun alt sekmeleri
let aType = null;   // Analiz sekmesinin hangi varlık sınıfında açıldığı
const GRP = { varliklar: 'varliklar', ana: 'ana', fonlar: 'fonlar', dolayli: 'fonlar', fonsec: 'fonlar', hisseler: 'hisseler', mali: 'hisseler', radar: 'hisseler', sintest: 'hisseler', emtia: 'emtia', coin: 'coin', plan: 'plan', bes: 'plan', vergi: 'plan', rapor: 'plan', makro: 'plan', incele: 'incele', karne: 'karne', asistan: 'asistan', veri: 'veri' };
const SUB = {
  fonlar: [['fonlar', 'Fonlarım'], ['analiz', 'Fon detayı', 'fon'], ['dolayli', 'Dolaylı portföy'], ['fonsec', 'Fon seçici']],
  hisseler: [['hisseler', 'Hisselerim'], ['analiz', 'Analiz', 'hisse'], ['mali', 'Mali tablolar'], ['radar', 'Fırsat radarı'], ['sintest', 'Sinyal testi']],
  emtia: [['emtia', 'Emtialarım'], ['analiz', 'Analiz', 'emtia']],
  coin: [['coin', 'Kriptolarım'], ['analiz', 'Analiz', 'coin']],
  ...(window.pusula && window.pusula.platform === 'android' ? { piyasa: [['emtia', 'Emtia'], ['coin', 'Kripto'], ['analiz', 'Analiz', 'emtia']] } : {}),
  plan: [['plan', 'Plan ve risk'], ['bes', 'BES'], ['makro', 'Türkiye makro'], ['vergi', 'Vergi'], ['rapor', 'Aylık rapor']]
};
// Analiz sayfası adresi #analiz/SEMBOL: her açılış geçmişe girer; geri tuşu (Android geri ya da ← bağlantısı) bir önceki ekrana (ör. hissesine bakılan fona) döner
function goAnaliz(sym) { if (!S.assets[sym]) return; selA = sym; aType = S.assets[sym].type; const h = '#analiz/' + encodeURIComponent(sym); if (location.hash === h) route(); else location.hash = h.slice(1); }
const NAVH = [];   // [{ h: tam adres, y: kaydırma }] — geri dönüşte kaydırma yeri geri gelir
let aFrom = null;   // analizden analize geçildiyse önceki varlık
// Bildirime dokunulunca: varlığı varsa analizine, yoksa (günlük özet vb.) bildirim merkezine. Veri henüz yüklenmediyse kısa süre bekler
window.pusulaNotifTap = async sym => {
  for (let k = 0; k < 40 && !(S.assets && Object.keys(S.assets).length); k++) await new Promise(r => setTimeout(r, 250));
  sym = String(sym || '').toUpperCase(); if (sym && S.assets[sym]) { goAnaliz(sym); return 'analiz'; }
  if (location.hash !== '#ana') location.hash = 'ana'; await new Promise(r => setTimeout(r, 400));
  const p = $('#bellPanel'), b = $('#bell'); if (!p) return 'yok'; if (ANDROID && window.pusula.bgLog) await bgPull().catch(() => { }); p.hidden = false; if (b) b.setAttribute('aria-expanded', true); nbRender(); return 'merkez';
};
window.pusulaGo = goAnaliz; window.pusulaLT = () => lookThroughNow();
function route() {
  const full = location.hash || '#ana'; let back = false;
  if (NAVH.length) NAVH[NAVH.length - 1].y = scrollY;
  if (NAVH.length > 1 && NAVH[NAVH.length - 2].h === full) { NAVH.pop(); back = true; } else if (!NAVH.length || NAVH[NAVH.length - 1].h !== full) { NAVH.push({ h: full, y: 0 }); if (NAVH.length > 40) NAVH.shift(); }
  let h = location.hash.slice(1); const am = h.match(/^analiz\/(.+)$/);
  { const vm = h.match(/^varliklar-(all|fon|hisse|emtia|coin|bes)$/); if (vm) { vlF = vm[1]; h = 'varliklar'; } }   // kısayol: #varliklar-fon
  if (am) { const sy = decodeURIComponent(am[1]); if (S.assets[sy]) { selA = sy; aType = S.assets[sy].type; } h = 'analiz'; }
  h = ALIAS[h] || h; hash = VIEWS.includes(h) ? h : 'ana';
  { const pv = NAVH.length > 1 ? NAVH[NAVH.length - 2].h.match(/^#analiz\/(.+)$/) : null, ps = pv ? decodeURIComponent(pv[1]) : null; aFrom = h === 'analiz' && ps && ps !== selA && S.assets[ps] ? ps : null; }
  route.restoreY = back ? NAVH[NAVH.length - 1].y : 0;
  curType = CLS[hash] || null; view = curType ? 'sinif' : hash;
  if (view === 'analiz' && !aType) aType = S.assets[selA]?.type || 'fon';
  document.querySelectorAll('section[data-v]').forEach(s => s.classList.toggle('on', s.dataset.v === view)); document.body.dataset.view = view; scrollTo(0, 0);
  let navOn = view === 'analiz' ? CLS_HASH[aType] : GRP[hash] || hash;
  if (ANDROID) { const mN = { emtia: 'piyasa', coin: 'piyasa', fonlar: 'varliklar', hisseler: 'varliklar' }; const sb = navOn; navOn = mN[navOn] || navOn; document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.t === navOn)); const subK = sb === 'emtia' || sb === 'coin' ? 'piyasa' : sb; const sub = SUB[subK], sn = $('#subnav'); sn.hidden = !sub; if (sub) sn.innerHTML = sub.map(([v, l, t]) => `<a href="#${v}"${t ? ` data-at="${t}"` : ''} class="${(v === view || (v === hash && !t)) && (!t || t === aType) ? 'on' : ''}">${l}</a>`).join(''); if (curType && !$('#txSym').value) $('#txType').value = curType; render(); return; }
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.t === navOn));
  const sub = SUB[navOn], sn = $('#subnav');
  sn.hidden = !sub; if (sub) sn.innerHTML = sub.map(([v, l, t]) => `<a href="#${v}"${t ? ` data-at="${t}"` : ''} class="${(v === view || (v === hash && !t)) && (!t || t === aType) ? 'on' : ''}">${l}</a>`).join('');
  if (curType && !$('#txSym').value) $('#txType').value = curType;
  render();
  if (route.restoreY) { const y = route.restoreY; requestAnimationFrame(() => scrollTo(0, y)); setTimeout(() => scrollTo(0, y), 250); }
}
let raf = 0;
function renderNow() { try { if (DESK && window.deskStatus) setSt(...window.deskStatus()); renderLists(); try { rHlChip(); } catch (x) { } ({ varliklar: rVarlik, ana: rAna, sinif: () => rSinif(curType), analiz: rAnaliz, mali: rMali, dolayli: rDolayli, radar: rRadar, fonsec: rFonsec, incele: rIncele, vergi: rVergi, rapor: rRapor, makro: rMakro, sintest: rSintest, plan: rPlan, veri: rVeri, karne: rKarne, asistan: rAsistan, bes: rBes })[view](); } catch (e) { console.error(e); } }
function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderNow); }
function renderLists() {
  const syms = Object.keys(S.assets).sort();
  $('#symList').innerHTML = syms.map(s => `<option value="${esc(s)}">`).join('') + GOLD_UNITS.filter(u => !S.assets[u[0]]).map(u => `<option value="${u[0]}" label="${esc(u[1])}">`).join('');
  $('#fundList').innerHTML = syms.filter(s => S.assets[s].type === 'fon').map(s => `<option value="${esc(s)}">`).join('');
}
function kpis(P, title) {
  const open = P.pos.filter(p => p.qty > 0), up = P.cost ? P.unreal / P.cost : null, R = realNow(P);
  const real = !R ? `<div class="kpi"><span class="sm mut">Açık maliyet</span><b>${fm(P.cost)}</b><span class="sm mut">komisyon dahil</span></div>`
    : R.missing ? `<div class="kpi"><span class="sm mut">Enflasyona göre K/Z</span><b class="mut">—</b><span class="sm mut">${R.missing} varlıkta güncel fiyat eksik</span></div>`
    : `<div class="kpi"><span class="sm mut">Enflasyona göre K/Z</span><b class="${cls(R.real)}">${fm(R.real)}</b><span class="sm ${cls(R.real)}">${fpct(R.real / R.rcost)} · ${esc(cpiLabel())}'e kadar TÜFE</span></div>`;
  return `<div class="kpi"><span class="sm mut">${title}</span><b>${fm(P.value, 2)}</b><span class="sm mut">${open.length} açık pozisyon${P.missing ? ` · ${P.missing} varlıkta güncel fiyat yok, maliyetten sayıldı` : ''}</span></div>
    <div class="kpi"><span class="sm mut">Gerçekleşmemiş K/Z</span><b class="${P.missing ? 'mut' : cls(P.unreal)}">${P.missing && P.missing === open.length ? '—' : fm(P.unreal)}</b><span class="sm ${cls(up)}">${P.missing === open.length ? 'güncel fiyat gerekli' : fpct(up)}</span></div>
    ${real}
    <div class="kpi"><span class="sm mut">${P.realized ? 'Gerçekleşen K/Z' : 'Yatırılan (açık)'}</span><b class="${P.realized ? cls(P.realized) : ''}">${fm(P.realized || P.cost)}</b><span class="sm mut">${P.realized ? 'satışlardan' : 'komisyon dahil maliyet'}${P.div ? ` · <span class="up">+${fm(P.div)} temettü</span>` : ''}</span></div>`;
}

/* ---------------- Ana sayfa: yekün + haberler ---------------- */
function priceFn(sym) {
  const a = S.assets[sym] || {}, pts = [], est = !(a.px && a.px.length > 1);
  if (!est) a.px.forEach(r => pts.push([r[0], r[4]]));
  else TX().filter(t => t.sym === sym).forEach(t => pts.push([t.d, +t.price]));
  const L = lastOf(a); if (L.v != null && L.d) pts.push([L.d, L.v]);
  pts.sort((x, y) => x[0].localeCompare(y[0]));
  const ts = pts.map(p => Date.parse(p[0])), vs = pts.map(p => p[1]);
  return { est, noPrice: L.v == null && !(a.px && a.px.length), f: d => { const t = Date.parse(d); if (!ts.length) return null; if (t <= ts[0]) return vs[0]; if (t >= ts[ts.length - 1]) return vs[vs.length - 1]; let i = 1; while (ts[i] < t) i++; const k = (t - ts[i - 1]) / ((ts[i] - ts[i - 1]) || 1); return vs[i - 1] + k * (vs[i] - vs[i - 1]); } };
}
const prevYm = ym => { let [y, m] = ym.split('-').map(Number); m--; if (!m) { m = 12; y--; } return `${y}-${pad(m)}`; };
function totalSeries() {
  const tx = TX().filter(t => t.d).sort((a, b) => a.d.localeCompare(b.d));
  if (!tx.length) return null;
  const end = today(), set = new Set(tx.map(t => t.d)); set.add(end);
  for (let d = new Date(tx[0].d + 'T00:00:00Z'); ; d.setUTCDate(d.getUTCDate() + 7)) { const s = d.toISOString().slice(0, 10); if (s > end) break; set.add(s); }
  const D = [...set].sort(), PF = {}, qty = {}, costS = {}, lots = [], hasCpi = C.cpiMonths(S.cpi).length > 0, out = [];
  const TY = {};
  for (const s of new Set(tx.map(t => t.sym))) { PF[s] = priceFn(s); TY[s] = S.assets[s]?.type || guessType(s); }
  let inv = 0, k = 0;
  for (const dd of D) {
    while (k < tx.length && tx[k].d <= dd) {
      const t = tx[k++], amt = +t.qty * +t.price, sgn = t.side === 'AL' ? 1 : -1, net = amt + sgn * (+t.fee || 0);
      const q0 = qty[t.sym] || 0, c0 = costS[t.sym] || 0;
      costS[t.sym] = sgn > 0 ? c0 + net : (q0 > 0 ? c0 * Math.max(0, 1 - (+t.qty) / q0) : 0);
      qty[t.sym] = q0 + sgn * +t.qty; inv += sgn * net; lots.push({ d: t.d, a: sgn * net });
    }
    let val = 0; const byT = {};
    for (const [s, q] of Object.entries(qty)) if (q > 0) { const v = PF[s].noPrice ? (costS[s] || 0) : q * (PF[s].f(dd) || 0); val += v; const ty = TY[s]; byT[ty] = (byT[ty] || 0) + v; }
    let need = null;
    if (hasCpi) { const upTo = +dd.slice(8, 10) > 15 ? dd.slice(0, 7) : prevYm(dd.slice(0, 7)); need = lots.reduce((s, l) => s + l.a * (C.cpiFactor(S.cpi, l.d, upTo) ?? 1), 0); }
    out.push({ d: dd, val, inv, need, byT });
  }
  return { pts: out, est: Object.values(PF).some(p => p.est) };
}
function drawTotal(fig, ser) {
  const svg = fig.querySelector('svg'), tip = fig.querySelector('.tip');
  const from = new Date(Date.now() - totRange * 864e5).toISOString().slice(0, 10);
  const P = ser.pts.filter(p => p.d >= from); if (P.length < 2) { svg.innerHTML = ''; return; }
  let geo = null;
  observe(svg, () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const nar = W < 520, L = nar ? 50 : 66, R = nar ? 84 : 118, T = 12, Bm = 26, iw = W - L - R, ih = H - T - Bm;
    let lo = Infinity, hi = -Infinity; for (const p of P) for (const v of [p.val, p.inv, p.need]) if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    lo = Math.max(0, lo - (hi - lo) * .06); hi += (hi - lo) * .06;
    const t0 = Date.parse(P[0].d), t1 = Date.parse(P[P.length - 1].d), X = d => L + (Date.parse(d) - t0) / ((t1 - t0) || 1) * iw, Y = v => T + (hi - v) / ((hi - lo) || 1) * ih;
    const line = k => P.filter(p => p[k] != null).map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join('');
    const step = P.map((p, i) => i ? `H${X(p.d).toFixed(1)}V${Y(p.inv).toFixed(1)}` : `M${X(p.d).toFixed(1)} ${Y(p.inv).toFixed(1)}`).join('');
    let g = '';
    const okT = P[P.length - 1].val >= P[P.length - 1].inv, cT = okT ? COL.up : COL.dn, gT = 'tg' + Math.random().toString(36).slice(2, 8);
    g += `<defs><linearGradient id="${gT}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cT}" stop-opacity=".24"/><stop offset="1" stop-color="${cT}" stop-opacity=".02"/></linearGradient></defs>`;
    for (const v of ticks(lo, hi, nar ? 4 : 5)) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COL.line}" stroke-dasharray="2 4" opacity=".8"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="${nar ? 11 : 12}" fill="${COL.mut}" style="font-variant-numeric:tabular-nums">${esc(Math.abs(v) >= 1e6 ? fmt(v / 1e6, 2) + ' mn' : fmt(v / 1e3, 0) + ' bin')}</text>`;
    const nT = Math.max(2, Math.floor(iw / (nar ? 80 : 110))), every = Math.max(1, Math.ceil(P.length / nT));
    for (let i = 0; i < P.length; i += every) g += `<text x="${X(P[i].d)}" y="${H - 7}" text-anchor="middle" font-size="12" fill="${COL.mut}">${esc(dshort(P[i].d))}</text>`;
    g += `<path d="${line('val')}L${X(P[P.length - 1].d)} ${T + ih}L${X(P[0].d)} ${T + ih}Z" fill="url(#${gT})"/>`;
    g += `<path d="${step}" fill="none" stroke="${COL.mut}" stroke-width="1.4" stroke-dasharray="1 0" opacity=".85"/>`;
    if (P.some(p => p.need != null)) g += `<path d="${line('need')}" fill="none" stroke="${COL.s200}" stroke-width="2" stroke-dasharray="6 4"/>`;
    { const lp = P[P.length - 1]; g += `<path d="${line('val')}" fill="none" stroke="${cT}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(lp.d)}" cy="${Y(lp.val)}" r="7" fill="${cT}" opacity=".18"/><circle cx="${X(lp.d)}" cy="${Y(lp.val)}" r="3.5" fill="${cT}"/>`; }
    const last = P[P.length - 1], labs = [{ v: last.val, l: fbig(last.val), bg: cT, fg: '#fff' }, { v: last.inv, l: 'Yat. ' + fbig(last.inv), fg: COL.mut }];
    if (last.need != null) labs.push({ v: last.need, l: 'Gereken ' + fbig(last.need), fg: COL.s200 });
    labs.forEach(o => o.y = Y(o.v)); labs.sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) labs[i].y = Math.max(labs[i].y, labs[i - 1].y + 18);
    const over = labs[labs.length - 1].y - (T + ih); if (over > 0) labs.forEach(o => o.y -= over);
    for (const o of labs) g += (o.bg ? `<rect x="${L + iw + 4}" y="${o.y - 10}" width="${R - 6}" height="19" rx="4" fill="${o.bg}"/>` : '') + `<text x="${L + iw + 9}" y="${o.y + 4}" font-size="12" font-weight="700" fill="${o.fg}">${esc(nar ? o.l.replace('Gereken ', 'G ').replace('Yat. ', 'Y ') : o.l)}</text>`;
    g += `<g id="hvT"></g>`;
    svg.innerHTML = g; geo = { L, iw, T, ih, X, Y, W, t0, t1 };
  });
  svg.onmousemove = e => {
    if (!geo) return; const r = svg.getBoundingClientRect(), x = e.clientX - r.left;
    if (x < geo.L || x > geo.L + geo.iw) { tip.style.display = 'none'; return; }
    const t = geo.t0 + (x - geo.L) / geo.iw * (geo.t1 - geo.t0); let p = P[0]; for (const q of P) if (Math.abs(Date.parse(q.d) - t) < Math.abs(Date.parse(p.d) - t)) p = q;
    svg.querySelector('#hvT').innerHTML = `<line x1="${geo.X(p.d)}" x2="${geo.X(p.d)}" y1="${geo.T}" y2="${geo.T + geo.ih}" stroke="${COL.mut}" stroke-dasharray="2 3"/><circle cx="${geo.X(p.d)}" cy="${geo.Y(p.val)}" r="4" fill="${COL.ink}"/>`;
    tip.innerHTML = `<b>${esc(dtr(p.d))}</b><br>Değer ${esc(fm(p.val))}<br><span class="mut">Yatırılan ${esc(fm(p.inv))}</span>${p.need != null ? `<br><span style="color:var(--cpi)">Gereken ${esc(fm(p.need))}</span><br>Enflasyona göre <b class="${cls(p.val - p.need)}">${esc(fm(p.val - p.need))}</b>` : ''}`;
    tip.style.display = 'block'; const tw = tip.offsetWidth; tip.style.left = (x + 14 + tw > geo.W ? x - tw - 14 : x + 14) + 'px'; tip.style.top = '10px';
  };
  svg.onmouseleave = () => { tip.style.display = 'none'; const h = svg.querySelector('#hvT'); if (h) h.innerHTML = ''; };
}
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const dgun = iso => { const d = new Date(iso + 'T12:00:00Z'); return `${+iso.slice(8, 10)} ${AYLAR[+iso.slice(5, 7) - 1]} ${GUN[d.getUTCDay()]}`; };
const kapIdx = n => n.idx || ((/kap\.org\.tr\/tr\/Bildirim\/(\d+)/.exec(n.u || '') || [])[1]) || null;
const nlink = n => DESK && n.kat === 'kap' && kapIdx(n) ? `<a href="#" data-det="${esc(kapIdx(n))}" data-u="${esc(n.u || '')}">${esc(n.t)}</a>`
  : /^https:\/\//.test(n.u || '') ? `<a href="${esc(n.u)}" target="_blank" rel="noopener">${esc(n.t)}</a>` : esc(n.t);
function rGundem() {
  const t = today(), M = (S.news || []).filter(n => n && n.t && n.d && n.kat === 'makro');
  const yak = M.filter(n => n.d >= t).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6);
  const son = M.filter(n => n.d < t).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
  const row = n => `<div class="gi"><span class="d">${esc(dgun(n.d))}</span><div>${nlink(n)}${n.s ? `<div class="s">${esc(n.s)}</div>` : ''}</div></div>`;
  $('#gYak').innerHTML = yak.length ? yak.map(row).join('') : '<p class="sm mut">Takvimde yaklaşan önemli karar yok.</p>';
  $('#gSon').innerHTML = son.length ? son.map(row).join('') : '<p class="sm mut">Henüz kayıt yok.</p>';
}
const KAP_TIP = { bilanco: 'Bilanço', anlasma: 'Anlaşma', temettu: 'Temettü', pdr: 'Portföy raporu', fon: 'Fon bildirimi', bildirim: 'Bildirim' };
function rSinifNews(type) {
  const syms = new Set(Object.values(S.assets).filter(a => a.type === type).map(a => a.sym));
  const L = (S.news || []).filter(n => n && n.t && n.d && n.kat === 'kap' && (n.ilgili || []).some(s => syms.has(s))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 20);
  $('#sNews').innerHTML = L.length ? `<div class="card" style="padding-block:6px">${L.map(n => `<div class="gi"><span class="d">${esc(dtr(n.d))}</span><div><span class="k">${esc((n.ilgili || []).filter(s => syms.has(s)).join(', '))} · ${esc(KAP_TIP[n.tip] || 'Bildirim')}</span>${nlink(n)}</div></div>`).join('')}</div>`
    : `<div class="empty">${type === 'hisse' ? 'Hisselerinin KAP bildirimleri (bilanço, anlaşma, temettü) burada listelenecek.' : type === 'fon' ? 'Fonlarının KAP bildirimleri (portföy dağılım raporu, izahname değişikliği, genel açıklamalar) bir sonraki güncellemede burada listelenecek.' : 'Bu sınıf için bildirim yok.'}</div>`;
}
// Ana sayfa · Analiz: portföydeki varlıkların sinyalleri, değişenler önde
function rAnaSig() {
  const box = $('#anSig'); if (!box) return; const P = portfolio(), L = [];
  for (const p of P.pos.filter(p => p.qty > 0)) { const a = S.assets[p.sym]; if (!a || a.risky) continue; let x = null; try { x = sig(a); } catch (e) { } if (!x || !x.comb) continue; L.push({ a, p, x }); }
  const chg = o => o.x.ch && (o.x.ch.chg || o.x.ch.pend) ? 1 : 0;
  L.sort((u, v) => chg(v) - chg(u) || v.x.comb.score - u.x.comb.score);
  const nAl = L.filter(o => o.x.comb.score >= 20).length, nSat = L.filter(o => o.x.comb.score <= -20).length;
  const row = ({ a, p, x }) => { const c = x.ch; const note = c && c.chg ? `<small><b>Sinyal değişti:</b> ${esc(c.b.l)} → ${esc(c.a.l)}</small>` : c && c.pend ? `<small>Puan eşiğe yaklaştı (${c.b.s > 0 ? '+' : ''}${c.b.s} → ${c.a.s > 0 ? '+' : ''}${c.a.s})</small>` : `<small>${fm(p.value)} · %${fmt(p.value / (P.value || 1) * 100, 1)} pay</small>`;
    return `<a class="sgr" href="#analiz" data-go="${esc(a.sym)}"><span class="vli">${ico(a.type, a.sym)}</span><span><b>${esc(a.sym)}</b>${note}</span><span class="sc ${cls(x.comb.score)}">${x.comb.score > 0 ? '+' : ''}${x.comb.score}</span>${tagH(x.comb.label)}</a>`; };
  box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><h3 style="margin:0">Portföyündeki sinyaller</h3><span class="xs mut">${nAl} AL · ${L.length - nAl - nSat} TUT · ${nSat} SAT</span></div>
    ${L.length ? `<div style="margin-top:6px">${L.slice(0, 8).map(row).join('')}</div>${L.length > 8 ? `<p class="xs" style="margin:8px 0 0"><a href="#varliklar">Tümünü gör (${L.length})</a></p>` : ''}` : '<p class="sm mut">Sinyal için fiyat geçmişi olan bir pozisyon yok.</p>'}
    <p class="xs mut" style="margin:10px 0 0">Bu sinyaller geçmişte ne kadar isabetliydi? <a href="#karne">Yöntem karnesine bak</a>.</p>`;
}
// Ana sayfa · Analiz: risk özeti (ayrıntısı Plan → Portföy riski)
function rAnaRisk() {
  const box = $('#anRisk'); if (!box) return; let Q = null; try { Q = riskPro(); } catch (e) { console.error(e); }
  if (!Q) { box.innerHTML = '<h3>Risk özeti</h3><p class="sm mut" style="margin:0">En az iki varlıkta 3 aydan uzun fiyat geçmişi olunca hesaplanır.</p>'; return; }
  const F = fxBlock(Q), top = Q.R.map((x, i) => ({ sym: x.p.sym, w: Q.w[i], rc: Q.rc[i] })).sort((a, b) => b.rc - a.rc)[0];
  box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:baseline;gap:8px"><h3 style="margin:0">Risk özeti</h3><a class="xs" href="#plan" data-risk>Ayrıntı</a></div>
    <div class="grid g2" style="gap:12px;margin-top:10px">
      <div><span class="xs mut">Kötü bir ay (20 aydan birinde)</span><div style="font-size:20px;font-weight:800" class="dn">${Q.var21 != null ? fpct(-Q.var21) : '—'}</div><span class="xs mut">${Q.var21 != null ? 'yaklaşık ' + fm(Q.var21 * Q.tot) + ' ya da daha fazla kayıp' : ''}</span></div>
      <div><span class="xs mut">Yıllık oynaklık</span><div style="font-size:20px;font-weight:800">%${fmt(Q.volY * 100, 0)}</div><span class="xs mut">etkin varlık sayısı ${fmt(Q.effN, 1)}</span></div>
    </div>
    ${F ? `<p class="sm" style="margin:12px 0 0"><b>Dövize bağlılık: %${fmt(F.X.doviz * 100, 0)}</b>${F.bw ? ` · dolar/TL %10 yükselirse kur etkisi ≈ <b>${fpct(F.bw.b * .1)}</b>` : ''}</p>${F.html}` : ''}
    ${top && top.rc > top.w * 1.3 ? `<p class="sm" style="margin:10px 0 0"><b>${esc(top.sym)}</b> portföyün %${fmt(top.w * 100, 0)}'i ama riskin <b>%${fmt(top.rc * 100, 0)}</b>'ini taşıyor.</p>` : ''}
    <p class="xs mut" style="margin:8px 0 0">Son 1 yıl, bugünkü dağılım, nakit dahil. Geçmiş, gelecekteki riski tam göstermez.</p>`;
}
document.addEventListener('click', e => { if (e.target.closest('[data-risk]')) setTimeout(() => $('#riskPro')?.scrollIntoView({ behavior: 'smooth' }), 500); });
// Android ana ekran widget'ı: portföy değeri, bugünkü değişim (alım-satım hariç), BES. Ayarlardan tutarlar gizlenebilir.
let widgetKey = '';
function widgetPush(P) {
  if (!ANDROID || !window.pusula.widget) return; const ser = totalSeries(), pts = ser ? ser.pts : [], show = S.settings.wTutar !== false;
  let dv = null; if (pts.length > 1) { const a = pts[pts.length - 2], b = pts[pts.length - 1]; dv = (b.val - a.val) - (b.inv - a.inv); }
  const T = besTotals(), base = P.value - (dv || 0);
  const o = { v: show ? fm(P.value) : '₺ ••••', d: dv == null ? '' : show ? (dv >= 0 ? '+' : '−') + fm(Math.abs(dv)) : '', p: dv != null && base > 0 ? fpct(dv / base) : '', up: dv == null ? null : dv >= 0, b: T ? (show ? fm(T.t) : '₺ ••••') : '', at: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) };
  const k = JSON.stringify({ ...o, at: '' }); if (k === widgetKey) return; widgetKey = k; window.pusula.widget(o).catch(() => { });
}
function rAna() {
  try { rAnaSig(); } catch (e) { console.error(e); }
  try { rAnaRisk(); } catch (e) { console.error(e); }
  try { if (!rAnaBes.r) { rAnaBes.r = 1; besRemind(); } besPrices(); } catch (e) { console.error(e); }   // BES Varlıklar'da; burada yalnız hatırlatma ve widget için fiyat
  setTimeout(() => { try { rDist(); } catch (e) { console.error(e); } try { rNewsBrief(); } catch (e) { console.error(e); } rLive(); bgSync(); }, 0);
  clearRO();
  const P = portfolio(), open = P.pos.filter(p => p.qty > 0);
  $('#kpis').innerHTML = kpis(P, 'Portföy değeri');
  try { widgetPush(P); } catch (e) { }
  document.querySelectorAll('#totRng button').forEach(b => b.classList.toggle('on', +b.dataset.r === totRange));
  const ser = totalSeries();
  if (ser) drawTotal($('#fTot'), ser); else $('#fTot svg').innerHTML = '';
  const miss = open.filter(p => p.missing).map(p => p.sym);
  $('#totNote').innerHTML = !ser ? 'İşlem girildiğinde portföyün zaman içindeki değeri burada çizilir.' :
    [ser.est ? 'Fiyat geçmişi yüklenmemiş varlıklarda değer çizgisi alış fiyatları ve son girilen fiyat arasında tahmini çizildi.' : '',
     miss.length ? `${miss.length} varlıkta güncel fiyat yok (${miss.map(esc).join(', ')}); grafikte ve toplamda maliyetinden sayıldı.` : '',
     C.cpiMonths(S.cpi).length ? `"Gereken" çizgisi: yatırdığın her tutarın ${esc(cpiLabel())}'e kadarki TÜFE ile büyütülmüş hali.` : ''].filter(Boolean).join(' ');
  const byT = {}; open.forEach(p => byT[p.type] = (byT[p.type] || 0) + p.value); const cash = cashTL(); if (cash > 0) byT.nakit = cash;
  const ent = Object.entries(byT).sort((a, b) => b[1] - a[1]), TOT = P.value + (cash > 0 ? cash : 0);
  $('#clsBar').innerHTML = TOT ? `<div class="stk" role="img" aria-label="Varlık sınıfı dağılımı">${ent.map(([k, v]) => `<i style="width:${(v / TOT * 100).toFixed(2)}%;background:${CLS_COL[k] || 'var(--mut)'}"></i>`).join('')}</div>
    <div class="lgd">${ent.map(([k, v]) => `<a href="#${CLS_HASH[k] || 'plan'}"><i style="background:${CLS_COL[k] || 'var(--mut)'}"></i>${CLS_AD[k] || esc(k)} <b>%${fmt(v / TOT * 100, 1)}</b> <span class="mut">${fm(v)}</span></a>`).join('')}</div>${cash > 0 ? `<p class="xs mut" style="margin:6px 0 0">Nakit dahil toplam varlık ${fm(TOT)}.</p>` : ''}` : '';
  rMini(P, open, ser);
  rDikkat();
  rGundem();
}
function rMini(P, open, ser) {
  const from = new Date(Date.now() - totRange * 864e5).toISOString().slice(0, 10);
  const pts = ser ? ser.pts.filter(p => p.d >= from) : [];
  const cards = ['fon', 'hisse', 'emtia', 'coin'].map(k => {
    const ps = open.filter(p => p.type === k); if (!ps.length) return '';
    const v = ps.reduce((s, p) => s + p.value, 0), c = ps.reduce((s, p) => s + p.cost, 0), pl = v - c, pc = c ? pl / c : null;
    const ys = pts.map(p => (p.byT && p.byT[k]) || 0);
    let path = '';
    if (ys.length > 1) {
      const lo = Math.min(...ys), hi = Math.max(...ys), sp = hi - lo || 1;
      path = ys.map((y, i) => `${i ? 'L' : 'M'}${(i / (ys.length - 1) * 100).toFixed(2)},${(44 - (y - lo) / sp * 40).toFixed(2)}`).join(' ');
    }
    return `<a class="mc" href="#${CLS_HASH[k]}"><div class="h"><span class="sm">${CLS_AD[k]}</span><span class="xs mut">%${fmt(P.value ? v / P.value * 100 : 0, 1)}</span></div>
      <div class="h" style="margin-top:4px"><b>${fm(v)}</b><span class="sm ${cls(pl)}">${pc != null ? fpct(pc) : ''}</span></div>
      ${path ? `<svg viewBox="0 0 100 46" preserveAspectRatio="none" role="img" aria-label="${CLS_AD[k]} değer grafiği"><path d="${path}" fill="none" stroke="${CLS_COL[k]}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>` : '<svg viewBox="0 0 100 46"></svg>'}</a>`;
  }).join('');
  $('#clsMini').innerHTML = cards;
  $('#clsMini').hidden = !cards;
}
$('#totRng').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { totRange = +b.dataset.r; render(); } });

/* ---------------- Varlık sınıfı sekmesi ---------------- */
function rGold(type) {
  const box = $('#goldCard'); box.hidden = type !== 'emtia'; if (box.hidden) return;
  const mine = Object.values(S.assets).filter(a => GOLD_SET.has(a.sym) && a.sym !== 'GUMUS');
  box.innerHTML = `<h3>Fiziki altın</h3>
    <p class="sm mut" style="margin-top:0">İşlem eklerken sembol olarak birimi yaz: ${GOLD_UNITS.map(u => `<b>${u[0]}</b>`).join(', ')}. Fiyat, gram has altından birimin içerdiği saf altına göre hesaplanır (22 ayar = 0,916). Kuyumcu makası ve işçilik dahil değildir; aşağıdan her birime prim ekleyebilirsin.</p>
    ${mine.length ? `<div class="scroll"><table><thead><tr><th>Birim</th><th class="n">Hesaplanan fiyat</th><th class="n">Prim (%)</th></tr></thead><tbody>${mine.map(a => `<tr><td><b>${esc(a.sym)}</b> <span class="xs mut">${esc(a.name || '')}</span></td><td class="n">${fp(lastOf(a).v)}</td><td class="n"><input class="sm" style="width:80px;text-align:right" inputmode="decimal" data-prem="${esc(a.sym)}" value="${a.prem ? esc(String(a.prem).replace('.', ',')) : ''}" placeholder="0"></td></tr>`).join('')}</tbody></table></div><p class="xs mut" style="margin:8px 0 0">Prim değişince fiyat geçmişi bir sonraki güncellemede yeniden hesaplanır.</p>` : ''}`;
  box.querySelectorAll('[data-prem]').forEach(i => i.addEventListener('change', async () => {
    const x = ensureAsset(i.dataset.prem), v = C.num(i.value); x.prem = isFinite(v) ? v : 0; x.px = []; await putAsset(x);
    if (DESK) pRefresh([x.sym]).catch(() => { }); toast(`${x.sym} primi %${fmt(x.prem, 2)} olarak kaydedildi.`);
  }));
}
/* ---------- Plan ve risk ---------- */
const CLASSES = ['fon', 'hisse', 'emtia', 'coin'];
const dayDiff = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
function xirr(flows) {             // flows: [{d, a}] a<0 yatırılan, a>0 alınan (son değer dahil)
  const F = flows.filter(f => f.d && isFinite(f.a) && f.a !== 0); if (F.length < 2 || !F.some(f => f.a < 0) || !F.some(f => f.a > 0)) return null;
  const d0 = F.reduce((m, f) => f.d < m ? f.d : m, F[0].d), t = F.map(f => dayDiff(d0, f.d) / 365);
  const npv = r => F.reduce((s, f, i) => s + f.a / Math.pow(1 + r, t[i]), 0);
  let lo = -0.99, hi = 10, flo = npv(lo), fhi = npv(hi); if (flo * fhi > 0) return null;
  for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2, fm = npv(m); if (Math.abs(fm) < 1e-6) return m; if (flo * fm < 0) { hi = m; fhi = fm; } else { lo = m; flo = fm; } }
  return (lo + hi) / 2;
}
function at(series, d) {           // [[tarih, kapanış]] içinde d gününe kadarki son değer
  if (!series || !series.length) return null; if (d <= series[0][0]) return series[0][1];
  let lo = 0, hi = series.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (series[m][0] <= d) lo = m; else hi = m - 1; } return series[lo][1];
}
function txFlows() { return (TX().filter(t => t.d).map(t => ({ d: t.d, a: t.side === 'AL' ? -(+t.qty * +t.price + (+t.fee || 0)) : (+t.qty * +t.price - (+t.fee || 0)) }))).concat(Object.values(S.divs || {}).filter(x => x.d).map(x => ({ d: x.d, a: +x.net || 0 }))); }
function benchmarks() {
  const P = portfolio(), F = txFlows(), td = today(); if (!F.length) return null;
  const rows = [{ k: 'Senin portföyün', v: P.value, x: xirr([...F, { d: td, a: P.value }]), me: 1 }];
  const B = S.bench || {};
  for (const [k, ser] of [['Dolar (USD/TL)', B.usd], ['Gram altın', B.gold], ['BIST 100', B.xu100], ['Nasdaq 100 (TL bazında)', B.ndx], ['S&P 500 (TL bazında)', B.spx]]) {
    if (!ser || !ser.length) { rows.push({ k, na: 1 }); continue; }
    let u = 0; for (const f of F) { const p = at(ser, f.d); if (p) u += -f.a / p; }
    const v = u * at(ser, td); rows.push({ k, v, x: xirr([...F, { d: td, a: v }]) });
  }
  const r = (C.num(S.settings.depRate) || 36) / 100;
  const dep = F.reduce((s, f) => s + -f.a * Math.pow(1 + r, dayDiff(f.d, td) / 365), 0);
  rows.push({ k: `Mevduat (net %${fmt(r * 100, 1)})`, v: dep, x: xirr([...F, { d: td, a: dep }]) });
  const ser = totalSeries(), last = ser && ser.pts[ser.pts.length - 1];
  if (last && last.need) rows.push({ k: 'Enflasyon (TÜFE)', v: last.need, x: xirr([...F, { d: td, a: last.need }]), cpi: 1 });
  const net = -F.reduce((s, f) => s + f.a, 0); rows.forEach(r => { if (!r.na && net > 0) r.tr = r.v / net - 1; });
  return { rows, P, net };
}
function rBench() {
  const b = benchmarks();
  $('#bmAt').textContent = S.bench && S.bench.at ? '· seriler ' + new Date(S.bench.at).toLocaleDateString('tr-TR') : '';
  if (!b) { $('#bmTable').innerHTML = '<tbody><tr><td class="mut">İşlem girildiğinde hesaplanır.</td></tr></tbody>'; return; }
  const me = b.rows[0];
  $('#bmTable').innerHTML = `<thead><tr><th>Aynı alımlar şuraya yapılsaydı</th><th class="n">Bugünkü değer</th><th class="n">Toplam getiri</th><th class="n">Yıllık getiri (XIRR)</th><th class="n">Seninkiyle fark</th></tr></thead><tbody>${b.rows.map(r => r.na ? `<tr><td>${esc(r.k)}</td><td colspan="3" class="mut sm">seri henüz çekilmedi (bir sonraki tam güncellemede gelir)</td></tr>` :
    `<tr${r.me ? ' style="font-weight:700"' : ''}><td>${esc(r.k)}</td><td class="n">${fm(r.v)}</td><td class="n">${r.tr != null ? `<span class="${cls(r.tr)}">${fpct(r.tr)}</span>` : '—'}</td><td class="n">${r.x != null ? fpct(r.x) : '—'}</td><td class="n">${r.me ? '' : `<span class="${cls(me.v - r.v)}">${fm(me.v - r.v)}</span>`}</td></tr>`).join('')}</tbody>`;
  const best = b.rows.filter(r => !r.me && !r.na && !r.cpi).sort((x, y) => y.v - x.v)[0];
  const opp = best && me.tr != null && best.tr != null ? `<p class="note sm" style="margin:0 0 10px;color:var(--ink)"><b>Fırsat maliyeti:</b> portföyün toplamda ${fpct(me.tr)} getirdi. Aynı parayla aynı günlerde <b>${esc(best.k)}</b> alsaydın ${fpct(best.tr)} olurdu: ${me.v >= best.v ? `<span class="up">alternatiflerin hepsinin önündesin</span>` : `<span class="dn">${fmt(Math.abs(best.tr - me.tr) * 100, 1)} puan, yani ${fm(best.v - me.v)} geridesin</span>`}.${b.rows.find(r => r.cpi && r.v) ? ` Enflasyonu ${me.v >= b.rows.find(r => r.cpi).v ? '<span class="up">geçtin</span>' : '<span class="dn">geçemedin</span>'}.` : ''}</p>` : '';
  $('#bmNote').innerHTML = opp + (best ? (me.v >= best.v ? 'Portföyün bu dönemde karşılaştırılan seçeneklerin hepsinden iyi gitmiş.' : `Bu dönemde en iyi seçenek <b>${esc(best.k)}</b> olurdu. Kısa dönem karşılaştırmalar yanıltıcı olabilir; anlamlı sonuç için en az 2–3 yıla bak.`) + ' Komisyonlar dahil, vergiler hariç.' : '');
}
const targets = () => ({ fon: 0, hisse: 0, emtia: 0, coin: 0, nakit: 0, ...(S.settings.targets || {}) });
const TGC = ['fon', 'hisse', 'emtia', 'coin', 'nakit'];
function dcaPlan(P, amount) {      // satış yapmadan, yeni parayı hedefe en çok yaklaştıracak şekilde dağıt
  const T = targets(), tsum = CLASSES.reduce((s, k) => s + (+T[k] || 0), 0); if (!(tsum > 0) || !(amount > 0)) return null;
  const V = {}; CLASSES.forEach(k => V[k] = 0); P.pos.filter(p => p.qty > 0).forEach(p => { if (V[p.type] != null) V[p.type] += p.value; });
  const tot = Object.values(V).reduce((a, b) => a + b, 0) + amount;
  const need = {}; CLASSES.forEach(k => need[k] = Math.max(0, tot * (+T[k] || 0) / tsum - V[k]));
  const ns = Object.values(need).reduce((a, b) => a + b, 0), out = {};
  CLASSES.forEach(k => out[k] = ns > 0 ? amount * need[k] / ns : amount * (+T[k] || 0) / tsum);
  return { out, V, tot, T, tsum };
}
// Yeniden dengeleme denetimi: hedeften eşikten fazla sapan sınıf varsa uyarı + bu ayki alımın önerilen dağılımı
function rebalCheck() {
  const T = targets(), tsum = TGC.reduce((s, k) => s + (+T[k] || 0), 0); if (!(tsum > 0)) return null;
  const P = portfolio(), V = {}; TGC.forEach(k => V[k] = 0); P.pos.filter(p => p.qty > 0).forEach(p => { if (V[p.type] != null) V[p.type] += p.value; }); V.nakit = cashTL();
  const tot = Object.values(V).reduce((a, b) => a + b, 0); if (!(tot > 0)) return null;
  const band = +S.settings.band > 0 ? +S.settings.band : 5;
  const D = TGC.map(k => ({ k, w: V[k] / tot, t: (+T[k] || 0) / tsum })).map(x => ({ ...x, d: (x.w - x.t) * 100 })).filter(x => Math.abs(x.d) > band).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  if (!D.length) return null;
  const mon = +S.settings.monthly || 0, plan = mon ? dcaPlan(P, mon) : null;
  const over = D.filter(x => x.d > 0).sort((a, b) => b.d - a.d)[0], months = over && over.t > 0 && mon ? Math.max(0, (V[over.k] / over.t - tot) / mon) : null;
  return { D, band, plan, mon, months, over };
}
function rebalMsg(R) {
  const parts = R.D.map(x => `<b>${CLS_AD[x.k]}</b> ${x.d > 0 ? '+' : '−'}${fmt(Math.abs(x.d), 1)} puan`).join(', ');
  const pl = R.plan ? Object.entries(R.plan.out).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${CLS_AD[k]} ${fm(v)}`).join(' · ') : '';
  return `Dağılım hedeften ${R.band} puandan fazla saptı: ${parts}.${pl ? ` Bu ayki ${fm(R.mon)} alımı satış yapmadan hedefe yaklaştırmak için: ${pl}.` : ' <a href="#plan">Aylık alım tutarını gir</a>, öneri çıksın.'}${R.months != null && R.months > 6 ? ` Fark büyük: yalnızca yeni parayla kapanması yaklaşık ${fmt(R.months, 0)} ay sürer; kısmi satış düşünülebilir (vergi ve komisyonu hesaba kat).` : ''} <a href="#plan">Plan</a>`;
}
function rTargets() {
  const P = portfolio(), T = targets(), tsum = TGC.reduce((s, k) => s + (+T[k] || 0), 0);
  $('#tgForm').innerHTML = TGC.map(k => `<div><label for="tg_${k}">${CLS_AD[k]} %</label><input id="tg_${k}" data-tg="${k}" inputmode="decimal" style="width:90px" value="${T[k] ? esc(String(T[k]).replace('.', ',')) : ''}" placeholder="0"></div>`).join('') +
    `<div><label for="tgMon">Aylık alım tutarı (TL)</label><input id="tgMon" inputmode="decimal" style="width:150px" value="${S.settings.monthly ? esc(String(S.settings.monthly)) : ''}" placeholder="ör. 20000"></div><div><label for="tgBand">Uyarı eşiği (puan)</label><input id="tgBand" inputmode="decimal" style="width:90px" value="${S.settings.band ? esc(String(S.settings.band).replace('.', ',')) : ''}" placeholder="5"></div><div><label for="dcaDay">Alım günü (ayın kaçı)</label><input id="dcaDay" inputmode="numeric" style="width:90px" value="${S.settings.dcaDay ? esc(String(S.settings.dcaDay)) : ''}" placeholder="ör. 5"></div><span class="xs ${Math.abs(tsum - 100) > .01 && tsum ? 'dn' : 'mut'}">Toplam %${fmt(tsum, 0)}</span>`;
  const V = {}; TGC.forEach(k => V[k] = 0); P.pos.filter(p => p.qty > 0).forEach(p => { if (V[p.type] != null) V[p.type] += p.value; }); V.nakit = cashTL();
  const tot = Object.values(V).reduce((a, b) => a + b, 0);
  $('#tgTable').innerHTML = !tot ? '' : `<thead><tr><th>Sınıf</th><th class="n">Bugün</th><th class="n">Şu anki pay</th><th class="n">Hedef</th><th class="n">Sapma</th><th class="n">Hedefe göre fark</th></tr></thead><tbody>${TGC.filter(k => k !== 'nakit' || V.nakit || +T.nakit).map(k => {
    const w = V[k] / tot, t = tsum ? (+T[k] || 0) / tsum : null, dv = t != null ? t * tot - V[k] : null;
    return `<tr><td>${CLS_AD[k]}</td><td class="n">${fm(V[k])}</td><td class="n">%${fmt(w * 100, 1)}</td><td class="n">${t != null ? '%' + fmt(t * 100, 1) : '—'}</td><td class="n">${t != null ? `<span class="${Math.abs(w - t) * 100 > (+S.settings.band || 5) ? 'dn' : 'mut'}">${(w - t >= 0 ? '+' : '−') + fmt(Math.abs(w - t) * 100, 1)} puan</span>` : '—'}</td><td class="n">${dv != null ? (dv >= 0 ? `${fm(dv)} eksik` : `${fm(-dv)} fazla`) : '—'}</td></tr>`;
  }).join('')}</tbody>`;
  const plan = dcaPlan(P, C.num(S.settings.monthly));
  if (!plan) { $('#dcaBox').innerHTML = `<p class="sm mut">${tsum ? 'Aylık tutarı girince öneri burada çıkar.' : 'Önce hedef yüzdelerini gir.'}</p>`; return; }
  // sınıf içinde mevcut ağırlıkla dağıt
  const lines = [];
  for (const k of CLASSES) {
    const amt = plan.out[k]; if (amt < 1) continue;
    const ps = P.pos.filter(p => p.qty > 0 && p.type === k), sv = ps.reduce((s, p) => s + p.value, 0);
    const sub = ps.length ? ps.sort((a, b) => b.value - a.value).map(p => `${esc(p.sym)} ${fm(amt * p.value / sv)}${p.last ? ` <span class="xs mut">(~${fmt(amt * p.value / sv / p.last, p.last > 100 ? 2 : 0)} adet)</span>` : ''}${assetHint(p.sym)}`).join(' · ') : '<span class="mut">bu sınıfta pozisyonun yok; seçtiğin bir varlığa</span>';
    lines.push(`<tr><td><b>${CLS_AD[k]}</b></td><td class="n"><b>${fm(amt)}</b></td><td class="sm">${sub}</td></tr>`);
  }
  $('#dcaBox').innerHTML = `<h3>Bu ayki ${fm(C.num(S.settings.monthly))} için öneri</h3><div class="scroll"><table><tbody>${lines.join('')}</tbody></table></div><p class="xs mut" style="margin:8px 0 0">Önce hedefin en çok altında kalan sınıflara para gider; sınıf içinde şimdiki ağırlıklarına göre bölünür. Kendi tercihine göre değiştirebilirsin. Parantez içindeki uyarılar (sinyal SAT, ısınmış) o varlığa bu ay daha az ayırmayı düşünmen içindir; düzenli alımda asıl önemli olan aksatmamaktır.</p>${(() => { const d = dcaStatus(); if (!d) return ''; return `<div class="note" style="margin-top:12px"><b>${AYADI[+today().slice(5, 7) - 1]} durumu:</b> ${d.done > 0 ? `bu ay ${fm(d.done)} alım girdin${d.left > 0 ? `, ${fm(d.left)} kaldı` : ' <span class="up">✓ hedef tamam</span>'}` : 'bu ay henüz alım girmedin'}. Son 11 ayın ${d.hit}'inde alım yaptın${d.streak > 1 ? ` (üst üste ${d.streak} ay)` : ''}.${d.day ? ` Alım günün ayın ${d.day}'i${d.due ? ' — <b>bugün ya da geçti</b>' : ''}.` : ' Alım gününü yazarsan ana sayfada hatırlatırım.'}</div>`; })()}`;
}
function riskData() {
  const { P, lt } = lookThroughNow(); if (!P.value) return null;
  const R = lt.rows, total = lt.total || 1;
  const sum = f => R.filter(f).reduce((s, r) => s + r.total, 0);
  const usEq = sum(r => r.cat === 'Hisse · yurt dışı'), trEq = sum(r => /^Hisse/.test(r.cat) && r.cat !== 'Hisse · yurt dışı'),
    gold = sum(r => /Altın/.test(r.cat)), crypto = sum(r => r.cat === 'Kripto'),
    fx = sum(r => (r.cc && r.cc !== 'TR') || /Altın/.test(r.cat) || r.cat === 'Kripto');
  const warns = [];
  for (const r of R) if (r.key !== 'DIGER' && !/Nakit|Borçlanma/.test(r.cat) && r.w > .10) warns.push(`<b>${esc(r.name || r.key)}</b> portföyünün %${fmt(r.w * 100, 1)}'i${Object.keys(r.via || {}).length > 1 ? ` (${Object.keys(r.via).length} fon üzerinden)` : ''}. Tek varlıkta %10'u aşan pay, o varlıktaki bir düşüşü büyütür.`);
  if (fx / total > .7) warns.push(`Portföyünün <b>%${fmt(fx / total * 100, 0)}</b>'i TL dışı (yabancı hisse, altın, kripto, döviz). TL güçlenirse ya da yurt dışı piyasalar düşerse etkisi büyük olur.`);
  const held = P.pos.filter(p => p.qty > 0 && S.assets[p.sym]?.type === 'fon' && C.latestHold(S.assets[p.sym])).map(p => p.sym);
  for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) { const o = C.overlap(C.latestHold(S.assets[held[i]]), C.latestHold(S.assets[held[j]])); if (o > .5) warns.push(`<b>${esc(held[i])}</b> ile <b>${esc(held[j])}</b> fonlarının içeriği %${fmt(o * 100, 0)} aynı; ikisini birden tutmak çeşitlendirme sağlamıyor.`); }
  const T = targets(), tsum = CLASSES.reduce((s, k) => s + (+T[k] || 0), 0);
  if (tsum) { const V = {}; CLASSES.forEach(k => V[k] = 0); P.pos.filter(p => p.qty > 0).forEach(p => { if (V[p.type] != null) V[p.type] += p.value; }); for (const k of CLASSES) { const d = V[k] / P.value - (+T[k] || 0) / tsum; if (Math.abs(d) > .05) warns.push(`<b>${CLS_AD[k]}</b> hedefinden ${fmt(Math.abs(d) * 100, 1)} puan ${d > 0 ? 'fazla' : 'eksik'}.`); } }
  // zaman ağırlıklı getiri endeksi: en kötü düşüş ve oynaklık
  const ser = totalSeries(); let mdd = null, vol = null, ddFrom = null, ddTo = null;
  if (ser && ser.pts.length > 10) {
    const pts = ser.pts; let idx = 1, peak = 1, peakD = pts[0].d; const rs = [], gaps = []; mdd = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i]; if (!(a.val > 0)) continue;
      const flow = b.inv - a.inv, r = (b.val - flow) / a.val - 1; if (!isFinite(r) || Math.abs(r) > .8) continue;
      idx *= 1 + r; rs.push(r); gaps.push(Math.max(1, dayDiff(a.d, b.d)));
      if (idx > peak) { peak = idx; peakD = b.d; } const dd = idx / peak - 1; if (dd < mdd) { mdd = dd; ddFrom = peakD; ddTo = b.d; }
    }
    if (rs.length <= 5) { mdd = null; ddFrom = null; }
    if (rs.length > 5) { const m = rs.reduce((s, x) => s + x, 0) / rs.length, sd = Math.sqrt(rs.reduce((s, x) => s + (x - m) ** 2, 0) / (rs.length - 1)), g = gaps.reduce((s, x) => s + x, 0) / gaps.length; vol = sd / Math.sqrt(g / 365); }
  }
  const top = R.filter(r => r.key !== 'DIGER')[0];
  return { P, total, usEq, trEq, gold, crypto, fx, warns, mdd, vol, ddFrom, ddTo, top };
}
function rRisk() {
  const d = riskData();
  if (!d) { $('#riskWarn').innerHTML = '<p class="sm mut">Pozisyon girildiğinde hesaplanır.</p>'; $('#riskStats').innerHTML = ''; $('#scTable').innerHTML = ''; return; }
  $('#riskWarn').innerHTML = d.warns.length ? `<ul style="margin:0;padding-left:20px">${d.warns.map(w => `<li class="sm" style="margin-bottom:6px">${w}</li>`).join('')}</ul>` : '<p class="sm up">Belirgin bir yoğunlaşma uyarısı yok.</p>';
  const card = (t, v, s) => `<div class="kpi" style="background:var(--soft);border-radius:10px;padding:14px 16px"><div class="xs mut">${t}</div><b>${v}</b><div class="xs mut">${s}</div></div>`;
  $('#riskStats').innerHTML = [
    card('En kötü düşüş', d.mdd != null ? fpct(d.mdd) : '—', d.ddFrom ? `${dtr(d.ddFrom)} → ${dtr(d.ddTo)} (alımlar hariç)` : 'yeterli geçmiş yok'),
    card('Yıllık oynaklık', d.vol != null ? '%' + fmt(d.vol * 100, 0) : '—', 'değerin yılda tipik dalgalanması'),
    card('TL dışı varlık', '%' + fmt(d.fx / d.total * 100, 0), 'yabancı hisse, altın, kripto, döviz'),
    card('En büyük tek varlık', d.top ? '%' + fmt(d.top.w * 100, 1) : '—', d.top ? esc(d.top.name || d.top.key) : '')].join('');
  const sc = [
    ['Yurt dışı hisseler %30 düşer (dolar bazında)', d.usEq, -.30],
    ['Dolar/TL %20 yükselir', d.fx, .20],
    ['Kriz: yurt dışı hisse −%30, dolar/TL +%20 birlikte', null, null, d.usEq * (.7 * 1.2 - 1) + (d.fx - d.usEq) * .2],
    ['BIST hisseleri %20 düşer', d.trEq, -.20],
    ['Altın %15 düşer', d.gold, -.15],
    ['Kripto %50 düşer', d.crypto, -.50]].filter(s => (s[1] || 0) > 0 || s[3]);
  $('#scTable').innerHTML = `<thead><tr><th>Senaryo</th><th class="n">Etkilenen tutar</th><th class="n">Tahmini etki</th><th class="n">Portföye etkisi</th></tr></thead><tbody>${sc.map(([t, base, k, imp]) => { const e = imp != null ? imp : base * k; return `<tr><td>${esc(t)}</td><td class="n">${base != null ? fm(base) : '—'}</td><td class="n"><span class="${cls(e)}">${fm(e)}</span></td><td class="n"><span class="${cls(e)}">${fpct(e / d.total)}</span></td></tr>`; }).join('')}</tbody>`;
}
function rTax() {
  const P = portfolio('fon'), L = P.pos.filter(p => p.qty > 0);
  if (!L.length) { $('#taxTable').innerHTML = '<tbody><tr><td class="mut">Fon pozisyonun yok.</td></tr></tbody>'; return; }
  let tv = 0, tt = 0;
  const rows = L.map(p => { const a = S.assets[p.sym] || {}, rate = (C.num(a.stopaj) || 0) / 100, gain = p.value - p.cost, tax = Math.max(0, gain) * rate; tv += p.value; tt += tax; return `<tr><td><b>${esc(p.sym)}</b>${a.rank && a.rank.n ? `<br><span class="xs mut">kategori sırası ${a.rank.k}/${a.rank.n}</span>` : ''}</td><td class="n">${fm(p.value)}</td><td class="n"><span class="${cls(gain)}">${fm(gain)}</span></td><td class="n"><input class="sm" style="width:70px;text-align:right" inputmode="decimal" data-stopaj="${esc(p.sym)}" value="${a.stopaj != null && a.stopaj !== '' ? esc(String(a.stopaj).replace('.', ',')) : ''}" placeholder="0"></td><td class="n">${fm(tax)}</td><td class="n"><b>${fm(p.value - tax)}</b></td></tr>`; });
  $('#taxTable').innerHTML = `<thead><tr><th>Fon</th><th class="n">Değer</th><th class="n">Kazanç</th><th class="n">Stopaj %</th><th class="n">Tahmini vergi</th><th class="n">Net</th></tr></thead><tbody>${rows.join('')}<tr><td><b>Toplam</b></td><td class="n">${fm(tv)}</td><td></td><td></td><td class="n">${fm(tt)}</td><td class="n"><b>${fm(tv - tt)}</b></td></tr></tbody>`;
}
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dueTx = () => TX().filter(t => t.rev && t.rev <= today() && !t.revd && (t.note || t.exit));
function rJournal() {
  const L = TX().filter(t => t.note || t.exit).sort((a, b) => { const da = a.rev && a.rev <= today() && !a.revd, db = b.rev && b.rev <= today() && !b.revd; return (db - da) || b.d.localeCompare(a.d); });
  if (!L.length) { $('#jrBox').innerHTML = '<p class="sm mut">Henüz not yok. İşlem eklerken ya da bir işlemi düzenlerken "Neden?" alanını doldur.</p>'; return; }
  $('#jrBox').innerHTML = L.map(t => {
    const a = S.assets[t.sym], now = a ? lastOf(a).v : null, ch = now && t.price ? now / t.price - 1 : null, due = t.rev && t.rev <= today() && !t.revd;
    return `<div style="border-top:1px solid var(--line);padding:12px 0"><div class="row" style="justify-content:space-between;gap:10px"><div><b>${esc(t.sym)}</b> <span class="sm mut">${t.side === 'AL' ? 'alış' : 'satış'} · ${dtr(t.d)} · ${fp(+t.price)}${ch != null ? ` → bugün ${fp(now)} <span class="${cls(ch)}">${fpct(ch)}</span>` : ''}</span>${due ? ' <span class="chip warn" style="display:inline-flex"><i></i><span>gözden geçirme zamanı</span></span>' : t.revd ? ` <span class="xs mut">gözden geçirildi ${dtr(t.revd)}</span>` : t.rev ? ` <span class="xs mut">gözden geçirme ${dtr(t.rev)}</span>` : ''}</div>
      <div class="row" style="gap:6px">${due ? `<button class="ghost sm" data-revok="${esc(t.id)}">Gözden geçirdim</button><button class="ghost sm" data-revlater="${esc(t.id)}">3 ay sonra</button>` : ''}<button class="ghost sm" data-edit="${esc(t.id)}" data-jr="1">Düzenle</button></div></div>
      ${t.chk && t.chk.length ? `<p class="xs ${t.chk.length >= 4 ? 'up' : 'mut'}" style="margin:4px 0 0">Kontrol listesi ${t.chk.length}/5</p>` : ''}${t.note ? `<p class="sm" style="margin:6px 0 0"><span class="mut">Neden:</span> ${esc(t.note)}</p>` : ''}${t.exit ? `<p class="sm" style="margin:4px 0 0"><span class="mut">Satarım / bakarım:</span> ${esc(t.exit)}</p>` : ''}</div>`;
  }).join('');
}
function rAlarms() {
  const list = Object.values(S.assets).sort((a, b) => a.sym.localeCompare(b.sym));
  $('#alSym').innerHTML = list.map(a => `<option value="${esc(a.sym)}">${esc(a.sym)}${lastOf(a).v ? ' · ' + fp(lastOf(a).v) : ''}</option>`).join('');
  const rows = []; for (const a of list) (a.alarms || []).forEach((x, i) => rows.push({ a, x, i }));
  $('#alTable').innerHTML = !rows.length ? '<tbody><tr><td class="mut sm">Alarm yok.</td></tr></tbody>' : `<thead><tr><th>Varlık</th><th>Koşul</th><th class="n">Seviye</th><th class="n">Şimdi</th><th>Durum</th><th></th></tr></thead><tbody>${rows.map(({ a, x, i }) => `<tr><td><b>${esc(a.sym)}</b></td><td class="sm">${x.dir === 'ust' ? 'üstüne çıkarsa' : 'altına düşerse'}</td><td class="n">${fp(x.px)}</td><td class="n">${lastOf(a).v ? fp(lastOf(a).v) : '—'}</td><td class="sm">${x.fired ? `<span class="up">tetiklendi ${dtr(x.fired)}</span>` : 'bekliyor'}</td><td><button class="ghost sm" data-aldel="${esc(a.sym)}|${i}">Sil</button></td></tr>`).join('')}</tbody>`;
}
function rPlan() { try { rRiskPro(); } catch (e) { console.error(e); } { const i = $('#alAmt'); if (i && !i.value && S.settings.monthly) i.value = S.settings.monthly; } rAlloc(); rCash(); rBench(); rTargets(); rSim(); rDiv(); rRisk(); rScen(); rJournal(); rAudit(); rAlarms(); $('#depRate').value = S.settings.depRate || ''; }
// ana sayfadaki "dikkat" kutusu
const staleDays = a => { const L = lastOf(a); if (!L.d || a.noAuto) return null; const d = Math.floor(dayDiff(L.d, today())); return d > (a.type === 'coin' ? 2 : 4) ? d : null; };
function rDikkat() {
  const items = [], P = portfolio(), open = P.pos.filter(p => p.qty > 0), held0 = new Set(open.map(p => p.sym));
  const st = open.filter(p => S.assets[p.sym] && staleDays(S.assets[p.sym])).map(p => `${esc(p.sym)} (${staleDays(S.assets[p.sym])} gün)`);
  if (st.length) items.push(`Fiyatı eskimiş: ${st.join(', ')}. <a href="#veri">Verileri güncelle</a> ya da fiyatı elle gir.`);
  const man = open.filter(p => S.assets[p.sym]?.noAuto).map(p => esc(p.sym)); if (man.length) items.push(`Otomatik fiyatı olmayan: ${man.join(', ')} — son fiyatı elle güncel tut.`);
  const due = dueTx(); if (due.length) items.push(`${due.length} kararının gözden geçirme zamanı geldi (${[...new Set(due.map(t => esc(t.sym)))].join(', ')}). <a href="#plan">Yatırım günlüğü</a>`);
  const fired = []; Object.values(S.assets).forEach(a => (a.alarms || []).forEach(x => { if (x.fired && dayDiff(x.fired, today()) <= 3) fired.push(`${esc(a.sym)} ${x.dir === 'ust' ? '≥' : '≤'} ${fp(x.px)}`); }));
  if (fired.length) items.push(`Tetiklenen alarm: ${fired.join(', ')}.`);
  try { const rs = Object.values(S.assets).filter(a => a.type === 'hisse' && a.mkt !== 'US').map(a => [a, riskOf(a.sym, a)]).filter(([a, R]) => R.kap.some(x => dayDiff(x.d, today()) <= 45) || R.gn.some(x => dayDiff(x.d, today()) <= 14)); if (rs.length) items.unshift(`<span class="dn">⚠ Risk haberi:</span> ${rs.slice(0, 4).map(([a, R]) => `<a href="#" data-go="${esc(a.sym)}"><b>${esc(a.sym)}</b></a> (${esc(riskTags(R).slice(0, 2).join(', ') || 'risk')})`).join(', ')}. Haberlere analiz sayfasından bak.`); } catch (e) { }
  try { const rb = rebalCheck(); if (rb) items.push(rebalMsg(rb)); } catch (e) { console.error(e); }
  try { const d = dcaStatus(); if (d && d.due) items.push(`Aylık alım günün geldi: bu ay ${d.done > 0 ? fm(d.done) + ' alım girdin, ' + fm(d.left) + ' kaldı' : fm(d.mon) + ' alım planın var'}. <a href="#plan">Önerilen dağılım</a>`); } catch (e) { }
  if (+today().slice(8, 10) <= 7 && Object.keys(S.txns).length) items.push(`${AYADI[+prevYm(ymNow()).slice(5) - 1]} ayının raporu hazır. <a href="#rapor">Aylık rapor</a>`);
  try { const up = upcomingAll(); if (up.length) items.push('Yaklaşan: ' + up.slice(0, 5).map(x => `<b>${esc(x.sym)}</b> ${esc(x.t.toLocaleLowerCase('tr-TR'))} ${dtr(x.d)}`).join(' · ') + (up.length > 5 ? ` +${up.length - 5}` : '') + '.'); } catch (e) { }
  try { const bad = healthRows().filter(r => r.st === 'dn' && !/Logo|GitHub|Korku|OKX|CoinGecko|CFTC|Google Haberler/.test(r.k)); if (bad.length) items.push(`Veri kaynağı sorunu: ${bad.map(r => `<b>${esc(r.k)}</b> (son başarılı ${r.v.lastOk ? esc(dtr(r.v.lastOk.slice(0, 10))) : 'hiç'})`).join(', ')}. <a href="#veri">Ayarlar › Veri sağlığı</a>`); } catch (e) { }
  try { const ps = pendingSplits(); if (ps.length) items.push(`Bedelsiz/bölünme kontrolü bekleyen: ${ps.map(x => `<b>${esc(x.a.sym)}</b> (${dtr(x.d)})`).join(', ')}. <a href="#hisseler">Hisseler</a> sayfasında onayla; yoksa kâr/zarar yanlış görünür.`); } catch (e) { }
  try { const ds = divSuggest(); if (ds.length) items.push(`${ds.length} temettü ödemesi kaydedilmemiş (${[...new Set(ds.map(x => esc(x.a.sym)))].slice(0, 5).join(', ')}). <a href="#hisseler">Hisseler › Temettüler</a>`); } catch (e) { }
  try { const ch = Object.values(S.assets).filter(a => a.type !== 'fon' || held0.has(a.sym)).filter(a => held0.has(a.sym) || isWatch(a)).map(a => ({ a, c: sig(a)?.ch })).filter(x => x.c && x.c.chg && dayDiff(x.c.a.d, today()) <= 3);
    if (ch.length) items.push('Sinyali değişen: ' + ch.slice(0, 6).map(({ a, c }) => `<a href="#analiz" data-go="${esc(a.sym)}"><b>${esc(a.sym)}</b></a> ${esc(c.b.l)} → <b>${esc(c.a.l)}</b>${c.parts[0] ? ` <span class="xs mut">(${esc(c.parts[0].txt)})</span>` : ''}`).join(' · ') + (ch.length > 6 ? ` +${ch.length - 6}` : '') + '.'); } catch (e) { }
  try { const r = riskData(); if (r) r.warns.slice(0, 2).forEach(w => items.push(w)); if (r && r.warns.length > 2) items.push(`+${r.warns.length - 2} risk notu daha. <a href="#plan">Plan ve risk</a>`); } catch (e) { }
  lastDikkat = items; queueMobile(); clearTimeout(estT); estT = setTimeout(() => fundEstAll(), 20000);
  $('#dikkat').hidden = !items.length;
  $('#dikkat').innerHTML = items.length ? `<h3 style="margin-top:0">Dikkat</h3><ul style="margin:0;padding-left:20px">${items.map(x => `<li class="sm" style="margin-bottom:6px">${x}</li>`).join('')}</ul>` : '';
}
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset && t.dataset.tg) { S.settings.targets = { ...targets(), [t.dataset.tg]: C.num(t.value) || 0 }; await putSettings(); rTargets(); return; }
  if (t.id === 'tgBand') { const v = C.num(t.value); S.settings.band = v > 0 && v <= 50 ? v : null; await putSettings(); rTargets(); return; }
  if (t.id === 'dcaDay') { const v = Math.round(C.num(t.value)); S.settings.dcaDay = v >= 1 && v <= 28 ? v : null; await putSettings(); rTargets(); return; }
  if (t.id === 'tgMon') { S.settings.monthly = C.num(t.value) || null; await putSettings(); rTargets(); return; }
  if (t.id === 'depRate') { S.settings.depRate = t.value.trim(); await putSettings(); rBench(); return; }
  if (t.dataset && t.dataset.stopaj) { const a = ensureAsset(t.dataset.stopaj); const v = C.num(t.value); a.stopaj = isFinite(v) ? v : null; await putAsset(a); rTax(); return; }
});
document.addEventListener('click', async e => {
  const ok = e.target.closest('[data-revok]'); if (ok) { const t = S.txns[ok.dataset.revok]; if (t) { await putTx({ ...t, revd: today() }); rJournal(); } return; }
  const lt = e.target.closest('[data-revlater]'); if (lt) { const t = S.txns[lt.dataset.revlater]; if (t) { await putTx({ ...t, rev: addDays(today(), 90) }); rJournal(); toast('3 ay sonra yeniden hatırlatılacak.'); } return; }
  const ad = e.target.closest('[data-aldel]'); if (ad) { const [s, i] = ad.dataset.aldel.split('|'); const a = ensureAsset(s); a.alarms = (a.alarms || []).filter((x, k) => k !== +i); await putAsset(a); rAlarms(); return; }
  const jr = e.target.closest('[data-jr]'); if (jr) { const t = S.txns[jr.dataset.edit]; if (t) location.hash = CLS_HASH[S.assets[t.sym]?.type] || 'fonlar'; setTimeout(() => { const tt = S.txns[jr.dataset.edit]; if (tt) { $('#txHist').open = true; txEditMode(tt); } }, 150); }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'alForm') return; e.preventDefault();
  const s = $('#alSym').value, px = C.num($('#alPx').value); if (!s || !(px > 0)) return;
  const a = ensureAsset(s); a.alarms = [...(a.alarms || []), { dir: $('#alDir').value, px, on: true, fired: null, at: today() }]; await putAsset(a);
  $('#alPx').value = ''; rAlarms(); toast(`${s} alarmı eklendi.`);
});
// alarm ve KAP bildirimi kontrolü (masaüstü)
async function checkAlarms() {
  for (const a of Object.values(S.assets)) {
    const v = lastOf(a).v; if (!v || !(a.alarms || []).some(x => x.on)) continue; let ch = false;
    for (const x of a.alarms) if (x.on && ((x.dir === 'ust' && v >= x.px) || (x.dir === 'alt' && v <= x.px))) { x.on = false; x.fired = today(); ch = true; if (DESK) pushNotif(`${a.sym} alarmı`, `${a.sym} ${fp(v)} — ${x.dir === 'ust' ? 'üstüne çıktı' : 'altına düştü'}: ${fp(x.px)}`); }
    if (ch) await putAsset(a);
  }
}
// Excel'e aktar
function exportXlsx() {
  if (!window.XLSX) { toast('Excel kitaplığı yüklenemedi.'); return; }
  const P = portfolio(), wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.json_to_sheet(P.pos.map(p => ({ Sembol: p.sym, Ad: S.assets[p.sym]?.name || '', Tür: CLS_AD[p.type] || p.type, Adet: p.qty, 'Ort. maliyet': p.avg, 'Son fiyat': p.last, Değer: p.value, Maliyet: p.cost, 'Gerçekleşmemiş K/Z': p.unreal, 'Gerçekleşen K/Z': p.realized })));
  const ws2 = XLSX.utils.json_to_sheet(Object.values(S.txns).sort((a, b) => a.d.localeCompare(b.d)).map(t => ({ Tarih: t.d, Sembol: t.sym, İşlem: t.side, Adet: +t.qty, Fiyat: +t.price, Komisyon: +t.fee || 0, Tutar: +t.qty * +t.price, Neden: t.note || '', 'Satarım/bakarım': t.exit || '', 'Gözden geçirme': t.rev || '' })));
  const fin = []; Object.values(S.assets).filter(a => a.type === 'hisse').forEach(a => (a.fin || []).forEach(f => { const o = { Sembol: a.sym, Dönem: `${f.y}/${f.m}` }; C.FIN.forEach(([k, l]) => o[l] = f[k] ?? null); fin.push(o); }));
  const hold = []; Object.values(S.assets).filter(a => a.type === 'fon').forEach(a => { const h = C.latestHold(a); if (h) h.items.forEach(i => hold.push({ Fon: a.sym, Rapor: h.date, Kod: i.code || '', Ad: i.name || '', Grup: i.t || '', 'Ağırlık %': Math.round(i.w * 10000) / 100 })); });
  XLSX.utils.book_append_sheet(wb, ws1, 'Portföy'); XLSX.utils.book_append_sheet(wb, ws2, 'İşlemler');
  if (fin.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fin), 'Mali tablolar');
  if (hold.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(hold), 'Fon içerikleri');
  XLSX.writeFile(wb, `yatirim-pusulasi-${today()}.xlsx`);
}
document.addEventListener('click', async e => {
  if (e.target.closest('#xlsOut')) { exportXlsx(); return; }
  if (e.target.closest('#bkPick') && DESK) { const d = await window.pusula.pickBackupDir(); if (d) { S.settings.backupDir = d; await putSettings(); await window.pusulaFlush?.(); const at = await window.pusula.backupNow(); toast('Yedek klasörü kaydedildi.'); rBk(at); mobileNow(true); } return; }
  if (e.target.closest('#bkNow') && DESK) { await window.pusulaFlush?.(); const at = await window.pusula.backupNow(); rBk(at); mobileNow(true); toast(at ? 'Yedeklendi. Telefon dosyası da 1 dakika içinde yazılır.' : 'Yedeklenemedi; klasöre erişilebiliyor mu?'); return; }
  if (e.target.closest('#updChk') && DESK) { const b = e.target.closest('#updChk'); b.disabled = true; const r = await window.pusula.updateCheck(); b.disabled = false; toast(r.state === 'dev' ? 'Geliştirme sürümünde güncelleme denetlenmez.' : r.state === 'error' ? 'Denetlenemedi: ' + r.message : r.version && r.version !== r.current ? (r.state === 'ask' ? `Yeni sürüm ${r.version} var; mobil veride indirmeden önce sorulur.` : `Yeni sürüm ${r.version} indiriliyor; hazır olunca haber verilecek.`) : 'Program güncel.'); }
});
// Yedek parolası ve geri yükleme
async function rBkPass() {
  if (!DESK || !window.pusula.bkPassStatus || !$('#bkPassSt')) return; const st = await window.pusula.bkPassStatus();
  $('#bkPassSt').innerHTML = st.on ? '<span class="up">Açık</span> · bulut kopyaları şifreli yazılıyor' : '<span class="mut">Kapalı</span>' + (st.dir ? ' · bulut kopyaları şifresiz' : ' · önce yedek klasörü seç');
  $('#bkPSet').textContent = st.on ? 'Parolayı değiştir' : 'Parola belirle'; $('#bkPDel').hidden = !st.on; $('#bkPClean').hidden = !(st.on && st.plain); if (st.on && st.plain) $('#bkPClean').textContent = `Eski şifresiz kopyaları sil (${st.plain})`;
}
document.addEventListener('click', async e => {
  if (!DESK) return; const t = e.target;
  if (t.closest('#bkPSet')) { $('#bkPassForm').hidden = false; $('#bkP1').focus(); return; }
  if (t.closest('#bkPCancel')) { $('#bkPassForm').hidden = true; $('#bkP1').value = $('#bkP2').value = ''; return; }
  if (t.closest('#bkPSave')) {
    const a = $('#bkP1').value, b = $('#bkP2').value; if (a.length < 8) return toast('Parola en az 8 karakter olmalı.'); if (a !== b) return toast('Parolalar aynı değil.');
    const btn = t.closest('#bkPSave'); btn.disabled = true; btn.textContent = 'Anahtar üretiliyor…'; await window.pusulaFlush?.(); const r = await window.pusula.bkPassSet(a); btn.disabled = false; btn.textContent = 'Kaydet';
    if (!r.ok) return toast(r.err); $('#bkPassForm').hidden = true; $('#bkP1').value = $('#bkP2').value = ''; toast('Yedek parolası kaydedildi; bulut kopyası şifreli yazıldı.' + (r.plain ? ' Eski şifresiz kopyaları silebilirsin.' : '')); rBkPass(); rBk(); return;
  }
  if (t.closest('#bkPDel')) { if (!confirm('Şifreleme kapatılsın mı? Bundan sonraki bulut kopyaları şifresiz yazılır; mevcut .pyk dosyaları yine aynı parolayla açılır.')) return; await window.pusula.bkPassDel(); toast('Şifreleme kapatıldı.'); rBkPass(); return; }
  if (t.closest('#bkPClean')) { if (!confirm('Bulut klasöründeki şifresiz pusula-*.json kopyaları silinsin mi? Şifreli .pyk kopyaları ve bu bilgisayardaki yedekler kalır.')) return; const r = await window.pusula.bkPlainClean(); toast(r.ok ? `${r.n} şifresiz kopya silindi.` : r.err); rBkPass(); return; }
  if (t.closest('#rsPick')) {
    const r = await window.pusula.bkRestorePick(); if (!r) return; const B = $('#rsBox');
    if (r.err) { B.innerHTML = `<span class="dn">${esc(r.err)}</span>`; return; }
    if (r.need) { B.innerHTML = `<b>${esc(r.file)}</b> şifreli${r.at ? ` (${new Date(r.at).toLocaleString('tr-TR')})` : ''}. <div class="row" style="gap:8px;margin-top:6px"><input type="password" id="rsPass" placeholder="Yedek parolası" style="max-width:220px"><button id="rsUnlock" type="button" class="sm">Aç</button></div>`; $('#rsPass').focus(); return; }
    rsReady(r); return;
  }
  if (t.closest('#rsUnlock')) { const r = await window.pusula.bkRestoreUnlock($('#rsPass').value); if (r.err) return toast(r.err); rsReady({ ...r, file: '' }); return; }
  if (t.closest('#rsDo')) { if (!confirm('Mevcut veriler bu yedekle değiştirilsin mi? Şu anki veriler önce "yedek" klasörüne kopyalanır.')) return; const r = await window.pusula.bkRestoreDo(); if (r.err) return toast(r.err); $('#rsBox').innerHTML = '<span class="up">Geri yüklendi; program yeniden açılıyor…</span>'; }
});
function rsReady(r) { $('#rsBox').innerHTML = `${r.file ? `<b>${esc(r.file)}</b>: ` : '<span class="up">Parola doğru.</span> '}${r.n} varlık, ${r.t} işlem içeriyor. <button id="rsDo" type="button" class="sm" style="margin-left:8px">Bu yedeği geri yükle</button><div class="xs mut" style="margin-top:4px">Geri yüklemeden önce mevcut verin otomatik olarak kenara kopyalanır.</div>`; }
function rBk(at) { rBkPass(); const d = S.settings.backupDir; $('#bkInfo').textContent = d ? `${d}${at || S.settings.backupAt ? ' · son yedek ' + new Date(at || S.settings.backupAt).toLocaleString('tr-TR') : ''}` : 'Seçilmedi'; $('#bkNow').hidden = !d; }


/* ---------- İncele ve takip et ---------- */
const COINS = new Set(['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'ADA', 'DOGE', 'AVAX', 'DOT', 'LINK', 'TRX', 'TON', 'MATIC', 'POL', 'LTC', 'BCH', 'SHIB', 'PEPE', 'ATOM', 'NEAR', 'APT', 'ARB', 'OP', 'SUI', 'XLM', 'UNI', 'FET', 'RNDR', 'RENDER', 'INJ', 'HBAR', 'ICP', 'FIL', 'ETC', 'AAVE', 'USDT', 'USDC']);
function guessMkt(sym) {
  if (GOLD_SET.has(trKey(sym))) return 'emtia';
  if (COINS.has(sym)) return 'coin';
  if (S.radar && S.radar.rows && S.radar.rows[sym]) return 'bist';
  if (/^[A-Z]{5,6}$/.test(sym)) return 'bist';
  if (/^[A-Z]{3}$/.test(sym)) return 'fon';
  return 'us';
}
const isWatch = a => !TX().some(t => t.sym === a.sym);
function rIncele() {
  const L = Object.values(S.assets).filter(isWatch).sort((a, b) => (!!a.risky - !!b.risky) || a.sym.localeCompare(b.sym));
  const MK = a => a.type === 'hisse' ? (a.mkt === 'US' ? 'Yabancı hisse' + (a.cur ? ' · ' + a.cur : '') : 'BIST hisse') : CLS_AD[a.type] || a.type;
  $('#inTable').innerHTML = !L.length ? '<tbody><tr><td class="mut">Takip listen boş. Yukarıdan bir sembol getir ya da Fırsat radarındaki "Takibe al" düğmesini kullan.</td></tr></tbody>' :
    `<thead><tr><th>Varlık</th><th>Piyasa</th><th class="n">Son fiyat</th><th class="n">1 gün</th><th class="n">1 yıl</th><th>Sinyal</th><th class="n">F/K</th><th class="n">PD/DD</th><th class="n">ROE</th><th></th></tr></thead><tbody>${L.map(a => {
      const px = a.px || [], n = px.length, l = lastOf(a).v, s = sig(a), r = s?.rat;
      const d1 = n > 1 ? px[n - 1][4] / px[n - 2][4] - 1 : null, y1 = n > 250 ? px[n - 1][4] / px[n - 251][4] - 1 : null;
      const usd = a.mkt === 'US' && a.fx && l ? ` <br><span class="xs mut">${fmt(l / a.fx, 2)} ${esc(a.cur || 'USD')}</span>` : '';
      return `<tr${a.risky ? ' class="risky"' : ''}><td>${ico(a.type, a.sym)}<b>${esc(a.sym)}</b>${a.risky ? ' <span class="xs dn">riskli</span>' : ''}<br><span class="xs mut">${esc(a.name || '')}</span></td><td class="sm">${esc(MK(a))}</td>
      <td class="n">${l != null ? fp(l) : '<span class="mut xs">çekiliyor…</span>'}${usd}</td><td class="n">${d1 != null ? `<span class="${cls(d1)}">${fpct(d1)}</span>` : '—'}</td><td class="n">${y1 != null ? `<span class="${cls(y1)}">${fpct(y1)}</span>` : '—'}</td>
      <td>${s?.comb ? tagH(s.comb.label) : '<span class="xs mut">veri yok</span>'}</td>
      <td class="n">${r?.negNI ? '<span class="dn xs">zarar</span>' : r?.pe != null ? fmt(r.pe, 1) : '—'}</td><td class="n">${r?.pb != null ? fmt(r.pb, 1) : '—'}</td><td class="n">${r?.roe != null ? '%' + fmt(r.roe * 100, 0) : '—'}</td>
      <td style="white-space:nowrap"><button class="ghost sm" data-go="${esc(a.sym)}">Analiz</button> ${a.type === 'hisse' ? `<button class="ghost sm" data-gom="${esc(a.sym)}">Mali tablo</button> ` : ''}<button class="ghost sm" data-risky="${esc(a.sym)}">${a.risky ? 'Riskliden çıkar' : 'Riskli'}</button> <button class="ghost sm" data-unwatch="${esc(a.sym)}">Takipten çıkar</button></td></tr>`;
    }).join('')}</tbody>`;
}
document.addEventListener('submit', async e => {
  if (e.target.id !== 'inForm') return; e.preventDefault();
  let sym = $('#inSym').value.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ''); if (!sym) return;
  let mkt = $('#inMkt').value; if (mkt === 'auto') mkt = guessMkt(trKey(sym) && GOLD_SET.has(trKey(sym)) ? trKey(sym) : sym);
  if (mkt === 'emtia' && GOLD_SET.has(trKey(sym))) sym = trKey(sym);
  sym = sym.replace(/\.IS$/, '');
  if (S.assets[sym]) { toast(`${sym} zaten listende.`); goAnaliz(sym); return; }
  const type = { bist: 'hisse', us: 'hisse', coin: 'coin', fon: 'fon', emtia: 'emtia' }[mkt];
  const a = ensureAsset(sym, type); if (mkt === 'us') a.mkt = 'US';
  const gu = GOLD_UNITS.find(u => u[0] === sym); if (gu) a.name = gu[1];
  if (mkt === 'bist' && S.radar?.rows?.[sym]) a.name = S.radar.rows[sym].ad;
  await putAsset(a); $('#inSym').value = ''; rIncele();
  $('#inMsg').textContent = `${sym} getiriliyor (${{ bist: 'BIST', us: 'yabancı borsa', coin: 'coin', fon: 'TEFAS', emtia: 'emtia' }[mkt]})…`;
  if (DESK) { try { const r = await pRefresh([sym]); const errs = (r && r.errors || []).filter(x => x.startsWith(sym)); $('#inMsg').textContent = r && r.busy ? 'Başka bir güncelleme sürüyor; bittiğinde ' + sym + ' de çekilecek.' : errs.length ? errs.join(' · ') : `${sym} hazır. Analiz ve mali tablo düğmelerinden inceleyebilirsin.`; } catch (er) { $('#inMsg').textContent = 'Çekilemedi: ' + (er.message || er); } }
});
document.addEventListener('click', async e => {
  const u = e.target.closest('[data-unwatch]'); if (!u) return;
  const k = u.dataset.unwatch; if (!isWatch(S.assets[k] || {})) { toast('Bu varlıkta işlem var; önce işlemleri sil.'); return; }
  if (!u.dataset.arm) { const t0 = u.textContent; u.dataset.arm = 1; u.textContent = 'Emin misin? Tekrar tıkla'; setTimeout(() => { if (u.isConnected) { delete u.dataset.arm; u.textContent = t0; } }, 4000); return; }
  if (selA === k) selA = null; await delAsset(k); toast(`${k} takip listesinden çıkarıldı.`); renderNow();
});
// Riskli liste: kırmızıyla ayrı tutulur, sinyal ve uyarılarda ayrıca belirtilir
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-risky]'); if (!b) return; const a = S.assets[b.dataset.risky]; if (!a) return;
  if (a.risky) { delete a.risky; delete a.riskNote; await putAsset(a); toast(`${a.sym} riskli listeden çıkarıldı.`); renderNow(); return; }
  const rk = riskOf(a.sym, a), first = rk.kap[0] || rk.gn[0];
  a.risky = today(); a.riskNote = first ? 'Neden: ' + String(first.t || '').slice(0, 90) : 'Elle riskli olarak işaretlendi'; await putAsset(a); toast(`${a.sym} riskli listeye alındı (kırmızı).`); renderNow();
});

/* ---------- Fırsat radarı ---------- */
let rdUni = 'top', rdPre = 'skor', rdSek = '', rdSort = null;
const med = a => { const v = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
function radarRows() {
  const R = S.radar; if (!R || !R.rows) return [];
  const all = Object.values(R.rows).filter(r => r.px);
  const uni = rdUni === 'top' && R.top100 ? all.filter(r => R.top100.includes(r.k)) : all;
  // sektör medyanları tüm BIST üzerinden (kâr edenler)
  const bySek = {}; for (const r of all) (bySek[r.sek] = bySek[r.sek] || []).push(r);
  const sm = {}; for (const [k, L] of Object.entries(bySek)) sm[k] = { fk: med(L.filter(r => r.fk > 0).map(r => r.fk)), pddd: med(L.filter(r => r.pddd > 0).map(r => r.pddd)), n: L.length };
  const rows = uni.map(r => {
    const t = (R.tech || {})[r.k] || {};
    const roe = r.fk > 0 && r.pddd > 0 ? r.pddd / r.fk : null;
    const s = sm[r.sek] || {};
    return { ...r, ...t, roe, sfk: s.fk, spd: s.pddd, sn: s.n, iFk: r.fk > 0 && s.fk ? r.fk / s.fk - 1 : null, iPd: r.pddd > 0 && s.pddd ? r.pddd / s.pddd - 1 : null };
  });
  // ucuzluk skoru: evren içinde yüzdelik (düşük F/K, düşük PD/DD, düşük FD/FAVÖK, yüksek ROE); zarar edenler F/K'dan puan alamaz
  const pr = (key, asc, ok) => { const v = rows.filter(ok).map(r => r[key]).sort((a, b) => a - b); return r => { if (!ok(r)) return null; const i = v.findIndex(x => x >= r[key]); const p = v.length > 1 ? i / (v.length - 1) : .5; return asc ? 1 - p : p; }; };
  const pFk = pr('fk', true, r => r.fk > 0), pPd = pr('pddd', true, r => r.pddd > 0), pEv = pr('fdf', true, r => r.fdf > 0), pRoe = pr('roe', false, r => r.roe != null);
  for (const r of rows) {
    const parts = [pFk(r), pPd(r), pEv(r), pRoe(r)].filter(x => x != null);
    r.skor = parts.length >= 2 ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length * 100) : null;
    if (!(r.fk > 0)) r.skor = r.skor != null ? Math.round(r.skor * .5) : null;   // zarar eden: değer tuzağı riski
  }
  return rows;
}
const RD_PRE = {
  skor: ['Ucuzluk skoru', 'F/K, PD/DD, FD/FAVÖK düşüklüğü ve özkaynak kârlılığının evren içindeki sırasına göre 0–100 puan. Zarar eden şirketlerin puanı yarıya iner.', r => r.skor != null, (a, b) => b.skor - a.skor],
  sektor: ['Sektörüne göre iskontolu', 'F/K ve PD/DD\'si kendi sektörünün medyanından en az %30 düşük, kâr eden şirketler (sektörde en az 4 şirket varsa).', r => r.iFk != null && r.iPd != null && r.iFk < -.3 && r.iPd < -.3 && r.sn >= 4, (a, b) => (a.iFk + a.iPd) - (b.iFk + b.iPd)],
  kalite: ['Ucuz + kârlı', 'F/K 10\'un, PD/DD 2\'nin altında ve özkaynak kârlılığı (PD/DD ÷ F/K) %20\'nin üstünde.', r => r.fk > 0 && r.fk < 10 && r.pddd > 0 && r.pddd < 2 && r.roe > .2, (a, b) => b.roe - a.roe],
  dusen: ['Zirveden uzak', '52 haftalık zirvesinin en az %30 altında, kâr eden şirketler. Düşüşün sebebine mutlaka bak.', r => r.dHi != null && r.dHi < -.3 && r.fk > 0, (a, b) => a.dHi - b.dHi],
  tahmin: ['Kârı artması beklenen', 'İş Yatırım analistlerinin tahmini F/K\'sı bugünkü F/K\'nın en az %25 altında: kârın artması bekleniyor. Tahminler yanılabilir; yalnız İş Yatırım\'ın izlediği ~70 hisse.', r => r.fkT > 0 && r.fk > 0 && r.fkT < r.fk * .75, (a, b) => a.fkT / a.fk - b.fkT / b.fk],
  rsi: ['Aşırı satım', '14 günlük RSI 30\'un altında: kısa vadede sert satılmış hisseler. Trendin dönmesi garanti değildir.', r => r.rsi != null && r.rsi < 30, (a, b) => a.rsi - b.rsi]
};
function rRadar() {
  const R = S.radar;
  $('#rdInfo').innerHTML = R ? `Kaynak: İş Yatırım temel değerler ve oranlar · teknik: Yahoo · güncelleme ${esc(new Date(R.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))} · ${Object.keys(R.rows || {}).length} hisse` : 'Henüz radar verisi yok. "Radarı güncelle" ile çek (1–2 dakika sürer); sonra her akşamki güncellemede kendiliğinden yenilenir.';
  $('#rdBtn').hidden = !DESK;
  document.querySelectorAll('#rdUni button').forEach(b => b.classList.toggle('on', b.dataset.u === rdUni));
  document.querySelectorAll('#rdPre button').forEach(b => b.classList.toggle('on', b.dataset.p === rdPre));
  const rows = radarRows();
  const seks = [...new Set(rows.map(r => r.sek).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  $('#rdSek').innerHTML = '<option value="">Tüm sektörler</option>' + seks.map(x => `<option${x === rdSek ? ' selected' : ''}>${esc(x)}</option>`).join('');
  const [, desc, ok, cmp] = RD_PRE[rdPre];
  $('#rdDesc').textContent = desc + (rdUni === 'top' ? ' Evren: halka açık piyasa değerine göre en büyük 100 şirket (BIST 100\'e yakın bir liste).' : '');
  const rHide = S.settings.rdRiskShow !== true; if ($('#rdRisk')) $('#rdRisk').checked = rHide;
  const rN = rows.filter(r => riskOf(r.k).kap.length).length;
  let L = rows.filter(r => (!rdSek || r.sek === rdSek) && ok(r) && !(rHide && riskOf(r.k).kap.length)).sort(cmp);
  if ($('#rdRiskN')) $('#rdRiskN').textContent = rN ? `(${rN} hisse)` : '';
  if (rdSort) { const [k, dir] = rdSort; L.sort((a, b) => ((a[k] ?? (dir > 0 ? Infinity : -Infinity)) - (b[k] ?? (dir > 0 ? Infinity : -Infinity))) * dir); }
  L = L.slice(0, 60);
  const f1 = v => v == null ? '<span class="mut">—</span>' : fmt(v, 1), pc = v => v == null ? '<span class="mut">—</span>' : `<span class="${cls(v)}">${fpct(v)}</span>`;
  const iso = v => v == null ? '' : `<br><span class="xs ${v < 0 ? 'up' : 'mut'}">${v < 0 ? 'sektöre göre ' + fpct(v) : 'sektör üstü'}</span>`;
  const th = (k, t) => `<th class="n"><button type="button" class="linkbtn" data-sort="${k}" style="all:unset;cursor:pointer">${t}${rdSort && rdSort[0] === k ? (rdSort[1] > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
  $('#rdTable').innerHTML = !R ? '' : !L.length ? '<tbody><tr><td class="mut">Bu filtreye uyan hisse yok.</td></tr></tbody>' :
    `<thead><tr><th>Hisse</th><th>Sektör</th>${th('px', 'Fiyat')}${th('mc', 'Piyasa değeri')}${th('fk', 'F/K')}${th('pddd', 'PD/DD')}${th('fdf', 'FD/FAVÖK')}${th('roe', 'ROE*')}${th('gy', 'Yıl içi')}${th('dHi', 'Zirveden')}${th('rsi', 'RSI')}${th('skor', 'Skor')}<th></th></tr></thead><tbody>${L.map(r => {
      const mine = S.assets[r.k];
      const rk = riskOf(r.k).kap;
      return `<tr><td><b>${esc(r.k)}</b>${rk.length ? ` <span class="dn" title="${esc(rk.slice(0, 3).map(x => dtr(x.d) + ' ' + x.t).join('\n'))}">⚠ risk</span>` : ''}<br><span class="xs mut">${esc(r.ad || '')}</span></td><td class="sm">${esc(r.sek || '')}</td>
      <td class="n">${fp(r.px)}</td><td class="n">${r.mc != null ? fmt(r.mc / 1000, 1) + ' mr' : '—'}</td>
      <td class="n">${r.fk > 0 ? fmt(r.fk, 1) : '<span class="dn xs">zarar</span>'}${iso(r.iFk)}${r.fkT > 0 ? `<br><span class="xs mut" title="İş Yatırım analist tahminine göre ileriye dönük F/K">tahmin ${fmt(r.fkT, 1)}</span>` : ''}</td><td class="n">${f1(r.pddd)}${iso(r.iPd)}</td><td class="n">${f1(r.fdf)}</td>
      <td class="n">${r.roe != null ? '%' + fmt(r.roe * 100, 0) : '—'}</td><td class="n">${r.gy != null ? pc(r.gy / 100) : '—'}</td><td class="n">${pc(r.dHi)}</td>
      <td class="n">${r.rsi != null ? `<span class="${r.rsi < 30 ? 'up' : r.rsi > 70 ? 'dn' : ''}">${fmt(r.rsi, 0)}</span>` : '—'}</td>
      <td class="n"><b>${r.skor ?? '—'}</b></td>
      <td>${mine ? (mine.risky ? '<span class="xs dn">riskli listende</span>' : `<span class="xs mut">${mine.type === 'hisse' ? 'takipte' : ''}</span>`) : `<button class="ghost sm" style="white-space:nowrap" data-watch="${esc(r.k)}" data-ad="${esc(r.ad || '')}">Takibe al</button>`}</td></tr>`;
    }).join('')}</tbody>`;
}
document.addEventListener('click', async e => {
  const u = e.target.closest('#rdUni [data-u]'); if (u) { rdUni = u.dataset.u; rRadar(); return; }
  const p = e.target.closest('#rdPre [data-p]'); if (p) { rdPre = p.dataset.p; rdSort = null; rRadar(); return; }
  const so = e.target.closest('#rdTable [data-sort]'); if (so) { const k = so.dataset.sort; rdSort = rdSort && rdSort[0] === k ? [k, -rdSort[1]] : [k, ['px', 'mc', 'roe', 'skor', 'rsi', 'gy'].includes(k) && k !== 'rsi' ? -1 : 1]; rRadar(); return; }
  const w = e.target.closest('[data-watch]');
  if (w) { const k = w.dataset.watch; const a = ensureAsset(k, 'hisse'); if (!a.name) a.name = w.dataset.ad; await putAsset(a); toast(`${k} Hisseler sekmesine eklendi; fiyat ve mali tablolar çekiliyor.`); if (DESK) pRefresh([k]).catch(() => { }); rRadar(); return; }
  if (e.target.closest('#rdBtn')) { const b = $('#rdBtn'); b.disabled = true; b.textContent = 'Güncelleniyor…'; try { const r = await pRefresh(['__RADAR']); if (r && r.busy) toast('Başka bir güncelleme sürüyor, biraz sonra tekrar dene.'); else if (r && r.errors && r.errors.length) toast(r.errors.join(' · ')); } catch (er) { toast('Radar güncellenemedi: ' + (er.message || er)); } b.disabled = false; b.textContent = 'Radarı güncelle'; }
});
document.addEventListener('change', e => { if (e.target.id === 'rdSek') { rdSek = e.target.value; rRadar(); } });

function rSinif(type) {
  clearRO();
  if (!$('#txDate').value) $('#txDate').value = today();
  const P = portfolio(type), list = P.pos.slice().sort((a, b) => (b.qty > 0) - (a.qty > 0) || b.value - a.value), open = P.pos.filter(p => p.qty > 0);
  $('#sKpis').innerHTML = kpis(P, CLS_AD[type] + ' toplamı');
  // Elimdekiler: her varlığın tutarı ve sınıf içindeki payı bir bakışta (şerit + tutar listesi; dokununca analiz)
  { const H = open.filter(p => p.value > 0).sort((x, y) => y.value - x.value), hv = H.reduce((t, p) => t + p.value, 0), el = $('#sMine');
    el.hidden = !H.length;
    el.innerHTML = H.length ? `<div class="t">Elimdekiler · ${H.length} ${({ fon: 'fon', hisse: 'hisse', emtia: 'emtia', coin: 'kripto' })[type] || ''}</div>
    <div class="vlBar" role="img" aria-label="Payları">${H.map((p, i) => `<i style="width:${(p.value / hv * 100).toFixed(2)}%;background:${THEME_COL[i % THEME_COL.length]}" title="${esc(p.sym)} %${fmt(p.value / hv * 100, 1)}"></i>`).join('')}</div>
    <div class="mineL">${H.map((p, i) => { const a = S.assets[p.sym], px = a?.px || [], lo = a ? lastOf(a) : {}, pv = px.length > 1 ? px[px.length - 2][4] : null, d = lo.v && pv ? p.qty * (lo.v - pv) : null, kp = p.unreal != null && p.cost > 0 ? p.unreal / p.cost : null;
      return `<a class="mineR" data-go="${esc(p.sym)}" href="#analiz"><i style="background:${THEME_COL[i % THEME_COL.length]}"></i><span class="mn"><b>${esc(p.sym)}</b><small>${esc(a?.name || '')}</small></span><span class="mv"><b>${fm(p.value)}</b><small>%${fmt(p.value / hv * 100, 1)} pay</small></span><span class="mk"><b class="${cls(p.unreal)}">${p.unreal != null ? (p.unreal >= 0 ? '+' : '−') + fm(Math.abs(p.unreal)) : '—'}</b><small class="${cls(kp)}">${kp != null ? fpct(kp) : ''}${d != null ? ` · bugün <span class="${cls(d)}">${d >= 0 ? '+' : '−'}${fm(Math.abs(d))}</span>` : ''}</small></span></a>`; }).join('')}</div>` : ''; }
  $('#tefasCard').hidden = type !== 'fon';
  rGold(type);
  rSinifNews(type);
  const held = new Set(open.map(p => p.sym));
  const assets = Object.values(S.assets).filter(a => a.type === type).map(a => ({ a, s: sig(a) }))
    .sort((x, y) => (y.s.comb ? 1 : 0) - (x.s.comb ? 1 : 0) || (y.s.comb?.score ?? 0) - (x.s.comb?.score ?? 0) || x.a.sym.localeCompare(y.a.sym));
  const grpOf = ({ a }) => a.risky ? 2 : held.has(a.sym) ? 0 : 1;
  const G = [[], [], []]; assets.forEach(x => G[grpOf(x)].push(x));
  const GH = ['Portföyündekiler', 'Takip listesi', 'Riskli liste (ayrı tuttukların)'];
  const sigRow = ({ a, s }) => { const rk = riskOf(a.sym, a), w = !held.has(a.sym) && isWatch(a);
    return `<tr${a.risky ? ' class="risky"' : ''}><td>${ico(a.type, a.sym)}<b>${esc(a.sym)}</b>${held.has(a.sym) ? ' <span class="xs mut">· portföyde</span>' : ''}${rk.n && !a.risky ? ` <span class="tag dn xs" title="Son dönemde risk içeren haber/KAP bildirimi">⚠ risk haberi</span>` : ''}${a.name ? `<br><span class="xs mut">${esc(a.name)}</span>` : ''}${a.risky && a.riskNote ? `<br><span class="xs dn">${esc(a.riskNote)}</span>` : ''}</td><td class="n">${fp(lastOf(a).v)}</td>
    <td class="n ${cls(s.st?.r1m)}">${fpct(s.st?.r1m)}</td><td class="n">${s.comb?.t?.rsi != null ? fmt(s.comb.t.rsi, 0) : '—'}</td><td class="n">${s.comb ? `<b>${s.comb.score > 0 ? '+' : ''}${s.comb.score}</b>` : '—'}</td>
    <td>${s.comb ? tagH(s.comb.label) : `<span class="xs mut">${(a.px || []).length} gün fiyat; en az 30 gerekli</span>`}</td>
    <td class="n" style="white-space:nowrap"><button class="ghost sm" data-go="${esc(a.sym)}">Analiz</button>${type === 'hisse' ? ` <button class="ghost sm" data-gom="${esc(a.sym)}">Mali tablo</button>` : ''} <button class="ghost sm" data-risky="${esc(a.sym)}" title="${a.risky ? 'Riskli listeden çıkar' : 'Riskli listeye taşı (kırmızı)'}">${a.risky ? 'Riskliden çıkar' : 'Riskli'}</button>${w ? ` <button class="ghost sm" data-unwatch="${esc(a.sym)}">Takipten çıkar</button>` : ''}</td></tr>`; };
  { const box = $('#sCorp'); if (box) box.innerHTML = type === 'hisse' ? splitCard() + divCard() : ''; }
  $('#sSig').innerHTML = assets.length ? `<table class="stack"><thead><tr><th>Varlık</th><th class="n">Son fiyat</th><th class="n">1 ay</th><th class="n">RSI</th><th class="n">Skor</th><th>Sinyal</th><th></th></tr></thead><tbody>${G.map((L, i) => L.length ? `<tr class="grp${i === 2 ? ' rk' : ''}"><td colspan="7">${GH[i]} (${L.length})</td></tr>` + L.map(sigRow).join('') : '').join('')}</tbody></table>`
    : `<div class="empty">Bu sınıfta varlık yok. Aşağıdaki formla ilk işlemini gir ya da <a href="#veri">Excel'den yükle</a>.</div>`;
  $('#posTable').innerHTML = list.length ? `<table class="stack"><thead><tr><th>Varlık</th><th class="n">Adet</th><th class="n">Ort. maliyet</th><th class="n">Son fiyat</th><th class="n">Değer</th><th class="n">K/Z</th><th class="n">Ağırlık</th><th>Sinyal</th><th class="n">Stop</th></tr></thead><tbody>${list.map(p => {
    const a = S.assets[p.sym], s = a ? sig(a) : null, t = s?.comb?.t, kz = p.qty > 0 ? p.unreal : p.realized;
    return `<tr${a?.risky ? ' class="risky"' : ''}><td>${ico(p.type || a?.type, p.sym)}<b>${esc(p.sym)}</b>${p.qty > 0 ? '' : ' <span class="xs mut">kapalı</span>'}${a && a.noAuto && p.qty > 0 ? `<br><span class="xs mut" title="Bu araç için otomatik fiyat kaynağı yok; fiyatı yandaki kutuya yaz">elle fiyat${a.lastDate ? ' · ' + esc(dtr(a.lastDate)) : ''}</span>` : ''}${a && p.qty > 0 && staleDays(a) ? `<br><span class="xs dn">fiyat ${staleDays(a)} gün eski</span>` : ''}${a && a.rank && a.rank.n ? `<br><span class="xs mut" title="TEFAS kategori sıralaması">kategoride ${a.rank.k}/${a.rank.n}</span>` : ''}</td>
    <td class="n">${p.qty > 0 ? fmt(p.qty, p.qty % 1 ? 4 : 0) : '—'}</td><td class="n">${fp(p.avg)}</td>
    <td class="n">${p.qty > 0 && a && !a.noAuto && p.last != null ? `<b>${fp(p.last)}</b>` : p.qty > 0 ? `<input class="lp" data-s="${esc(p.sym)}" inputmode="decimal" value="${p.last != null ? esc(fmt(p.last, Math.abs(p.last) < 10 ? 4 : 2)) : ''}" placeholder="fiyat gir" style="width:9.5em;min-height:36px;padding:6px 8px;text-align:right" aria-label="${esc(p.sym)} son fiyat">` : '—'}</td>
    <td class="n">${p.qty > 0 ? `<b>${fmt(p.value, 0)}</b>` : '—'}</td>
    <td class="n ${cls(kz)}">${kz != null ? fmt(kz, 0) : '—'}${p.qty > 0 && p.cost && p.unreal != null ? `<br><span class="xs">${fpct(p.unreal / p.cost)}</span>` : p.qty > 0 ? '' : '<br><span class="xs mut">gerçekleşen</span>'}${p.div ? `<br><span class="xs up" title="Kayıtlı net temettü">+${fmt(p.div, 0)} tem.</span>` : ''}</td>
    <td class="n">${p.qty > 0 ? '%' + fmt(p.w * 100, 1) : ''}</td><td>${s?.comb ? tagH(s.comb.label) : '<span class="xs mut">veri yok</span>'}</td>
    <td class="n">${t && p.qty > 0 ? fp(t.stop) + `<br><span class="xs ${p.last < t.stop ? 'dn' : 'mut'}">${p.last < t.stop ? 'stop altında' : fpct(t.stop / p.last - 1)}</span>` : '—'}</td></tr>`;
  }).join('')}</tbody></table>` : `<div class="empty">Bu sınıfta pozisyon yok.</div>`;
  rInf(P);
  const tx = TX().filter(t => (S.assets[t.sym]?.type || guessType(t.sym)) === type).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  $('#txTable').innerHTML = tx.length ? `<table class="stack"><thead><tr><th>Tarih</th><th>Varlık</th><th>İşlem</th><th class="n">Adet</th><th class="n">Fiyat</th><th class="n">Komisyon</th><th class="n">Tutar</th><th></th></tr></thead><tbody>${tx.map(t => `
    <tr><td>${dtr(t.d)}</td><td><b>${esc(t.sym)}</b></td><td class="${t.side === 'AL' ? 'up' : 'dn'}">${t.side === 'AL' ? 'Alış' : 'Satış'}</td><td class="n">${fmt(+t.qty, +t.qty % 1 ? 4 : 0)}${t.adj ? ` <span class="xs mut" title="Bedelsiz/bölünmeye göre düzeltilmiş görünüm; kayıttaki değer ${fmt(+t.qty / t.adj, 4)} adet">düz.</span>` : ''}</td><td class="n">${fp(+t.price)}</td><td class="n">${fmt(+t.fee || 0)}</td><td class="n">${fmt(t.qty * t.price, 2)}</td>
    <td class="n" style="white-space:nowrap"><button class="ghost sm" data-edit="${esc(t.id)}">Düzenle</button> <button class="x" data-del="${esc(t.id)}" aria-label="İşlemi sil">×</button></td></tr>`).join('')}</tbody></table>` : '<p class="mut sm">Bu sınıfta kayıtlı işlem yok.</p>';
  $('#txSum').textContent = `İşlem geçmişi (${tx.length})`;
}

/* ---------------- Enflasyon ---------------- */
const AYADI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const cpiLabel = () => { const ms = C.cpiMonths(S.cpi), l = ms[ms.length - 1]; return l ? `${AYADI[+l.slice(5) - 1]} ${l.slice(0, 4)}` : ''; };
function realNow(P) {
  if (!C.cpiMonths(S.cpi).length) return null;
  const R = C.realPositions(TX(), S.cpi), byS = Object.fromEntries(R.map(r => [r.sym, r]));
  let rcost = 0, value = 0, missing = 0, rows = [];
  for (const p of P.pos.filter(p => p.qty > 0)) {
    const r = byS[p.sym]; if (!r) continue;
    const has = p.last != null; if (!has) missing++;
    rows.push({ ...r, last: p.last, value: has ? p.qty * p.last : null, type: p.type });
    if (has) { rcost += r.rcost; value += p.qty * p.last; }
  }
  return { rows, rcost, value, real: value - rcost, missing, gap: R.some(r => r.gap && r.qty > 0) };
}
function rInf(P) {
  const box = $('#infBox'), R = realNow(P);
  if (!R) { box.innerHTML = `<h2>Enflasyona karşı</h2><div class="empty">Karşılaştırma için <a href="#veri">Veri ve ayarlar</a> sekmesine aylık TÜFE oranlarını gir.</div>`; return; }
  if (!R.rows.length) { box.innerHTML = ''; return; }
  const tot = R.rows.reduce((s, r) => ({ c: s.c + r.cost, rc: s.rc + r.rcost }), { c: 0, rc: 0 });
  const beat = R.rows.filter(r => r.value != null && r.value >= r.rcost).length, priced = R.rows.filter(r => r.value != null).length;
  box.innerHTML = `<h2>Enflasyona karşı</h2>
  <p class="sm mut" style="margin-top:-6px">Her alım, alış ayından ${esc(cpiLabel())}'e kadarki TÜFE ile bugünün parasına çevrildi (ayın 1–15'i arası alımlarda o ayın enflasyonu da sayılır). Yatırdığın <b>${fm(tot.c)}</b>, enflasyonla bugün <b>${fm(tot.rc)}</b> ediyor; portföyün bunun üstündeyse alım gücün artmış demektir.${priced ? ` Fiyatı girilen ${priced} varlıktan <b>${beat}</b> tanesi enflasyonu geçiyor.` : ''}${R.gap ? ' <span class="dn">TÜFE tablosunda eksik ay var; sonuçlar eksik olabilir.</span>' : ''}</p>
  <div class="scroll"><table class="stack"><thead><tr><th>Varlık</th><th class="n">Yatırılan</th><th class="n">Enflasyonla karşılığı</th><th class="n">Başabaş fiyat</th><th class="n">Son fiyat</th><th class="n">Nominal K/Z</th><th class="n">Reel K/Z</th><th>Durum</th></tr></thead><tbody>
  ${R.rows.sort((a, b) => b.rcost - a.rcost).map(r => { const nom = r.value != null ? r.value - r.cost : null, real = r.value != null ? r.value - r.rcost : null;
    return `<tr><td><b>${esc(r.sym)}</b></td><td class="n">${fm(r.cost)}</td><td class="n">${fm(r.rcost)} <span class="xs mut">+%${fmt((r.rcost / r.cost - 1) * 100, 1)}</span></td><td class="n">${esc(fp(r.be))}</td><td class="n">${r.last != null ? esc(fp(r.last)) : '<span class="xs mut">fiyat gir</span>'}</td>
    <td class="n ${cls(nom)}">${nom != null ? fm(nom) + `<br><span class="xs">${fpct(nom / r.cost)}</span>` : '—'}</td><td class="n ${cls(real)}"><b>${real != null ? fm(real) : '—'}</b>${real != null ? `<br><span class="xs">${fpct(r.value / r.rcost - 1)}</span>` : ''}</td>
    <td>${real == null ? `<span class="xs mut">fiyat ${esc(fp(r.be))} üstündeyse geçiyor</span>` : real >= 0 ? '<span class="tag t-AL">Enflasyonu geçti</span>' : '<span class="tag t-SAT">Enflasyonun altında</span>'}</td></tr>`; }).join('')}
  </tbody></table></div>
  <p class="xs mut">Başabaş fiyat: fiyat bu seviyenin üzerindeyse o varlıktaki birikimin enflasyondan daha hızlı büyümüş demektir. Kasım enflasyonu 3 Aralık'ta açıklanınca tabloya eklenmeli.</p>`;
}

let editTx = null;
function txEditMode(t) {
  editTx = t ? t.id : null;
  $('#txTitle').textContent = t ? `İşlemi düzenle · ${t.sym} ${dtr(t.d)}` : 'İşlem ekle';
  $('#txBtn').textContent = t ? 'Değişiklikleri kaydet' : 'Kaydet'; $('#txCancel').hidden = !t;
  if (t) {
    $('#txSym').value = t.sym; $('#txType').value = S.assets[t.sym]?.type || guessType(t.sym); $('#txSide').value = t.side; $('#txDate').value = t.d;
    const dec = v => String(v).replace('.', ',');
    $('#txQty').value = dec(t.qty); $('#txPrice').value = dec(t.price); $('#txFee').value = +t.fee ? dec(t.fee) : '';
    $('#txNote').value = t.note || ''; $('#txExit').value = t.exit || ''; $('#txRev').value = t.rev || '';
    document.querySelectorAll('[data-chk]').forEach(x => x.checked = (t.chk || []).includes(+x.dataset.chk));
    $('#txForm').closest('.card').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else { $('#txQty').value = ''; $('#txPrice').value = ''; $('#txFee').value = ''; $('#txNote').value = ''; $('#txExit').value = ''; $('#txRev').value = ''; document.querySelectorAll('[data-chk]').forEach(x => x.checked = false); }
  try { txInfo(); } catch (e) { }
}
$('#txCancel').addEventListener('click', () => txEditMode(null));
$('#txForm').addEventListener('submit', async e => {
  e.preventDefault();
  const sym0 = $('#txSym').value.trim().toLocaleUpperCase('tr-TR'), sym = GOLD_SET.has(trKey(sym0)) ? trKey(sym0) : sym0.toUpperCase(), qty = C.num($('#txQty').value), price = C.num($('#txPrice').value), fee = C.num($('#txFee').value) || 0, side = $('#txSide').value, d = $('#txDate').value, type = $('#txType').value;
  if (!sym || !(qty > 0) || !(price > 0) || !d) { toast('Sembol, tarih, adet ve fiyat gerekli.'); return; }
  const others = TX().filter(t => t.id !== editTx);
  if (side === 'SAT') { const p = C.positions(others.filter(t => t.d <= d)).find(p => p.sym === sym); if (!p || p.qty + 1e-9 < qty) { toast(`${dtr(d)} tarihinde elinde ${p ? fmt(p.qty, 4) : 0} adet ${sym} vardı; daha fazlası satılamaz.`); return; } }
  const isNew = !S.assets[sym];
  if (isNew) { const a = ensureAsset(sym, type); a.last = price; a.lastDate = d; const gu = GOLD_UNITS.find(u => u[0] === sym); if (gu) a.name = gu[1]; await putAsset(a); }
  else {
    const a = ensureAsset(sym); let ch = false;
    if (a.type !== type) { a.type = type; ch = true; }
    if (!a.px.length && (!a.lastDate || d >= a.lastDate)) { a.last = price; a.lastDate = d; ch = true; }
    if (ch) await putAsset(a);
  }
  const wasEdit = !!editTx, old = editTx && S.txns[editTx];
  const note = $('#txNote').value.trim(), exit = $('#txExit').value.trim(); let rev = $('#txRev').value || '';
  if ((note || exit) && !rev) rev = addDays(d > today() ? d : today(), 90);
  const chk = side === 'AL' ? [...document.querySelectorAll('[data-chk]')].filter(x => x.checked).map(x => +x.dataset.chk) : [];
  await putTx({ ...(old || {}), id: editTx || newId(), sym, side, d, qty, price, fee, note, exit, rev, chk: chk.length ? chk : (old && old.chk) || null, ...(old && old.rev !== rev ? { revd: null } : {}) });
  if (old && old.sym !== sym && !TX().some(t => t.sym === old.sym) && S.assets[old.sym] && !(S.assets[old.sym].px || []).length) await delAsset(old.sym);
  txEditMode(null);
  if (DESK && (isNew || (old && old.sym !== sym))) setTimeout(() => pRefresh([sym]).catch(() => { }), 900);  // yeni varlık: fiyat geçmişi + (hisse ise) mali tablolar
  toast(wasEdit ? `${sym} işlemi güncellendi.` : `${sym} ${side === 'AL' ? 'alışı' : 'satışı'} kaydedildi.`);
  if (CLS_HASH[type] && CLS_HASH[type] !== hash) location.hash = CLS_HASH[type]; else render();
});
$('#txSym').addEventListener('change', () => { const v = $('#txSym').value.trim(), a = S.assets[v.toUpperCase()] || S.assets[trKey(v)]; if (a) $('#txType').value = a.type; else if (GOLD_SET.has(trKey(v))) $('#txType').value = 'emtia'; });
document.addEventListener('click', e => {
  const del = e.target.closest('[data-del]');
  if (del) { if (del.dataset.arm) { delTx(del.dataset.del); toast('İşlem silindi.'); render(); } else { del.dataset.arm = 1; del.textContent = 'Sil?'; del.classList.add('dn'); setTimeout(() => { if (del.isConnected) { delete del.dataset.arm; del.textContent = '×'; } }, 3000); } return; }
  const ed = e.target.closest('[data-edit]'); if (ed) { const t = S.txns[ed.dataset.edit]; if (t) { $('#txHist').open = true; txEditMode(t); } return; }
  const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); goAnaliz(go.dataset.go); }
  const gm = e.target.closest('[data-gom]'); if (gm) { selM = gm.dataset.gom; location.hash = 'mali'; }
});
document.addEventListener('change', e => {
  if (e.target.matches('input.lp')) {
    const v = C.num(e.target.value); if (!(v > 0)) return; const a = ensureAsset(e.target.dataset.s);
    a.last = v; a.lastDate = today(); putAsset(a); toast(`${a.sym} son fiyatı güncellendi.`); render();
  }
});

/* ---------------- Grafikler ---------------- */
let ROs = [];
const clearRO = () => { ROs.forEach(r => r.disconnect()); ROs = []; HOV = []; };
function observe(el, fn) { const r = new ResizeObserver(() => { try { fn(); } catch (e) { console.error(e); } }); r.observe(el); ROs.push(r); }
function ticks(lo, hi, n) {
  const raw = (hi - lo) / n, st = Math.pow(10, Math.floor(Math.log10(raw))), e = raw / st;
  const step = st * (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1), out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toPrecision(12));
  return out;
}
const COL = { ink: 'var(--ink)', mut: 'var(--mut)', line: 'var(--line)', up: 'var(--up)', dn: 'var(--dn)', blue: 'var(--blue)', s200: 'var(--cpi)', soft: 'var(--soft)' };
function frame(a, t) {
  const n = a.px.length, st = Math.max(0, n - range);
  return { n, st, idx: Array.from({ length: n - st }, (_, k) => k + st) };
}
// Grafik seçenekleri (Ayarlar'da saklanır): çizgi/mum ve katmanlar
const CH_DEF = { type: 'candle', tf: 'D', log: 0, l: { s20: 0, s50: 1, s200: 1, bb: 1, lv: 1, sg: 1, tx: 1, vol: 1, rsi: 1, macd: 1 } };
const chOpt = () => { const c = S.settings.chart || {}; return { type: c.type || CH_DEF.type, tf: c.tf || 'D', log: c.log ? 1 : 0, l: { ...CH_DEF.l, ...(c.l || {}) } }; };
let HOV = [];
function chartBar(a) {
  const o = chOpt(), ohlc = (a.px || []).slice(-30).some(r => r[2] != null && r[3] != null && r[2] !== r[3]), vol = (a.px || []).slice(-30).some(r => r[5] > 0);
  const L = [['s20', '20 gün', 'var(--up)'], ['s50', '50 gün', 'var(--blue)'], ['s200', '200 gün', 'var(--cpi)'], ['bb', 'Bollinger', 'var(--mut)'], ['lv', 'Destek/direnç', 'var(--mut)'], ['sg', 'Al/sat sinyalleri', 'var(--up)'], ['tx', 'İşlemlerim', 'var(--ink)']].concat(vol ? [['vol', 'Hacim', 'var(--mut)']] : []);
  const pro = window.ProChart && window.ProChart.ok, L2 = pro ? L.concat([['rsi', 'RSI', 'var(--cpi)'], ['macd', 'MACD', 'var(--blue)']]) : L;
  return `<div class="row sm chbar" style="gap:10px;margin-bottom:8px;flex-wrap:wrap;align-items:center">
    ${pro ? `<div class="seg" role="group" aria-label="Zaman dilimi">${[['D', 'Gün'], ['W', 'Hafta'], ['M', 'Ay']].map(([k, l]) => `<button type="button" data-chtf="${k}" class="${o.tf === k ? 'on' : ''}">${l}</button>`).join('')}</div><label class="chk-l"><input type="checkbox" data-chlog${o.log ? ' checked' : ''}>Log ölçek</label>` : ''}
    ${ohlc ? `<div class="seg" role="group" aria-label="Grafik türü"><button type="button" data-cht="line" class="${o.type !== 'candle' ? 'on' : ''}">Çizgi</button><button type="button" data-cht="candle" class="${o.type === 'candle' ? 'on' : ''}">Mum</button></div>` : ''}
    ${L2.map(([k, l, c]) => `<label class="chk-l"><input type="checkbox" data-chl="${k}"${o.l[k] ? ' checked' : ''}><i class="lg" style="background:${c}"></i>${l}</label>`).join('')}
    ${pro ? `<span class="row" style="gap:8px;margin-left:auto;align-items:center"><label class="chk-l" title="Kapalıysa yalnız sayısal veri gider; daha ucuz"><input type="checkbox" data-chimg${aiImg() ? ' checked' : ''}>Resimle</label><button type="button" class="sm" data-chai>✦ Claude ile analiz et</button></span>` : ''}
  </div>`;
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-cht]'); if (!b) return; S.settings.chart = { ...chOpt(), type: b.dataset.cht }; await putSettings(); render(); });
document.addEventListener('click', async e => { const b = e.target.closest('[data-chtf]'); if (!b) return; S.settings.chart = { ...chOpt(), tf: b.dataset.chtf }; await putSettings(); render(); });
document.addEventListener('change', async e => { if (!e.target.matches || !e.target.matches('[data-chlog]')) return; S.settings.chart = { ...chOpt(), log: e.target.checked ? 1 : 0 }; await putSettings(); render(); });
document.addEventListener('click', e => { if (e.target.closest('[data-chai]')) chartAI(); });
document.addEventListener('change', async e => { if (!e.target.matches || !e.target.matches('[data-chimg]')) return; S.settings.ai = { ...(S.settings.ai || {}), img: e.target.checked ? 1 : 0 }; await putSettings(); });
// Profesyonel grafik (Lightweight Charts): Analiz sayfasındaki ana grafik
let PC = null, PCsym = null;
function mountPro(fig, a, t, txns, hist) {
  if (!(window.ProChart && window.ProChart.ok)) return false; const o = chOpt();
  try { if (PC) PC.destroy(); } catch (e) { } PC = null;
  const mob = ANDROID || innerWidth < 700, h = window.ProChart.mount(fig, { rows: a.px, series: t.series, calc: C, type: o.type, tf: o.tf, log: o.log, layers: o.l, range, sup: t.sup, res: t.res, stop: t.stop, t1: t.t1, ev: hist ? hist.ev : [], tx: txns, title: a.sym, height: mob ? 300 : 420, subHeight: mob ? 90 : 110, compact: mob });
  if (!h) return false; PC = h; PCsym = a.sym; const prev = AIC.get(a.sym + '|' + o.tf); if (prev && prev.levels) PC.setAiLevels(prev.levels); return true;
}
// Claude grafik yorumu: grafiğin resmi (isteğe bağlı; kendi işlemlerin çıkarılmış) + sayısal özet. Adet, maliyet, portföy payı gönderilmez.
const AIC = new Map();
const CHART_SYS = `Sen deneyimli bir teknik analistsin. Kullanıcı sana bir varlığın fiyat grafiğinin resmini ve aynı grafiğin sayısal özetini veriyor. Türkçe, sade ve dürüst yaz; emin olmadığın formasyonu uydurma, yoksa "belirgin formasyon yok" de. Yatırım tavsiyesi verme; senaryolar koşullu olsun. Yalnız şu JSON'u döndür:
{"ozet": "2-3 cümle", "trend": {"yon": "yükseliş|düşüş|yatay", "guc": "güçlü|orta|zayıf", "aciklama": "1 cümle"}, "formasyonlar": [{"ad": "", "aciklama": ""}], "destekler": [sayı], "direncler": [sayı], "gostergeler": ["RSI, MACD, hacim, ortalamalar ve Bollinger hakkında kısa maddeler"], "senaryolar": {"yukari": "hangi seviye aşılırsa ne beklenir", "asagi": "hangi seviye kırılırsa ne beklenir"}, "izlenecek": ["kısa maddeler"], "riskler": ["kısa maddeler"], "gorus": "olumlu|nötr|olumsuz", "guven": 0-100}`;
async function chartAI() {
  const a = S.assets[selA], box = $('#aiChartBox'); if (!a || !PC || !box) return;
  const o = chOpt(), key = a.sym + '|' + o.tf; box.hidden = false;
  if (!window.pusula.aiAsk) { box.innerHTML = '<p class="sm mut">Bu sürümde kullanılamıyor.</p>'; return; }
  box.innerHTML = `<h3>✦ Claude grafik yorumu · ${esc(a.sym)}</h3><p class="sm mut">${aiImg() ? 'Grafik resmi ve göstergeler' : 'Göstergeler (resimsiz)'} ${esc(AIM[aiM()][0])} modeline gönderildi, yanıt bekleniyor…</p>`;
  const img = aiImg() ? PC.shot() : null, data = PC.summary(80);
  const prompt = `Varlık: ${a.sym}${a.name ? ' (' + a.name + ')' : ''} · tür: ${CLS_AD[a.type] || a.type}${a.mkt ? ' · piyasa: ' + a.mkt : ''}\nGrafik: ${data.zamanDilimi} mumlar${o.log ? ', logaritmik ölçek' : ''}. Uygulamanın kendi teknik sinyali: ${String(sig(a).comb?.label || '—').replace(/<[^>]+>/g, '')} (skor ${sig(a).comb?.score ?? '—'}/100).\nSayısal özet (JSON; mumlar: tarih, açılış, yüksek, düşük, kapanış, hacim):\n${JSON.stringify(data)}\n${img ? 'Ekteki resim aynı grafiğin şu anki görünümü. Formasyonları ve trendi resimden, kesin değerleri sayısal özetten al.' : 'Resim gönderilmedi; trendi ve olası formasyonları mum verisinden çıkar, emin olmadığın formasyonu yazma.'}`;
  const r = await window.pusula.aiAsk({ system: CHART_SYS, prompt, image: img ? img.split(',')[1] : undefined, maxTokens: 4096, model: aiM() });
  if (!r || r.err) { box.innerHTML = `<h3>✦ Claude grafik yorumu</h3><p class="sm dn">${esc(r ? r.err : 'Yanıt alınamadı.')}</p>${/anahtar/i.test(r?.err || '') ? '<p class="sm"><a href="#veri">Ayarlar → Yapay zekâ</a> bölümünden Claude API anahtarını ekleyebilirsin.</p>' : ''}`; return; }
  let j; try { const tx = String(r.text), i0 = tx.indexOf('{'), i1 = tx.lastIndexOf('}'); j = JSON.parse(i0 >= 0 && i1 > i0 ? tx.slice(i0, i1 + 1) : tx); } catch (e) { box.innerHTML = `<h3>✦ Claude grafik yorumu</h3><p class="sm dn">Yanıt okunamadı${r.finish === 'MAX_TOKENS' ? ' (yanıt yarıda kesildi)' : ''}. Yeniden dene; sürerse bu satırı ilet: ${esc((r.model || '') + ' · ' + (r.finish || '') + ' · ' + String(r.text || '').slice(0, 160))}</p>`; return; }
  const lv = [...(j.destekler || []).map(v => ({ v: +v, t: 'AI destek' })), ...(j.direncler || []).map(v => ({ v: +v, t: 'AI direnç' }))].filter(x => x.v > 0);
  AIC.set(key, { j, levels: lv, at: new Date(), model: r.model, cost: r.cost, img: !!img }); if (PCsym === a.sym) PC.setAiLevels(lv); rChartAI();
}
function rChartAI() {
  const a = S.assets[selA], box = $('#aiChartBox'); if (!a || !box) return; const c = AIC.get(a.sym + '|' + chOpt().tf); if (!c) { box.hidden = true; return; }
  const j = c.j, li = arr => (arr || []).filter(Boolean).map(x => `<li>${esc(typeof x === 'string' ? x : x.ad ? `${x.ad}: ${x.aciklama || ''}` : JSON.stringify(x))}</li>`).join(''), gc = j.gorus === 'olumlu' ? 'up' : j.gorus === 'olumsuz' ? 'dn' : '';
  box.hidden = false;
  box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="margin:0">✦ Claude grafik yorumu · ${esc(a.sym)}</h3><span class="xs mut">${esc(c.model || '')}${c.img ? '' : ' · resimsiz'}${esc(aiCost(c.cost))} · ${c.at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} · <a href="#analiz" data-chai>yenile</a></span></div>
    <p style="margin:10px 0">${esc(j.ozet || '')}</p>
    <div class="grid g3" style="gap:16px">
      <div><div class="lv"><span>Trend</span><span><b>${esc(j.trend?.yon || '—')}</b> · ${esc(j.trend?.guc || '')}</span><span>Görüş</span><span class="${gc}"><b>${esc(j.gorus || '—')}</b>${j.guven != null ? ` · güven %${esc(String(j.guven))}` : ''}</span><span>Destek</span><span>${(j.destekler || []).map(v => esc(fp(+v))).join(' · ') || '—'}</span><span>Direnç</span><span>${(j.direncler || []).map(v => esc(fp(+v))).join(' · ') || '—'}</span></div><p class="xs mut" style="margin:8px 0 0">${esc(j.trend?.aciklama || '')}</p></div>
      <div><b class="sm">Formasyonlar</b><ul class="sm">${li(j.formasyonlar) || '<li>Belirgin formasyon yok</li>'}</ul><b class="sm">Göstergeler</b><ul class="sm">${li(j.gostergeler)}</ul></div>
      <div><b class="sm">Senaryolar</b><ul class="sm">${j.senaryolar?.yukari ? `<li class="up">${esc(j.senaryolar.yukari)}</li>` : ''}${j.senaryolar?.asagi ? `<li class="dn">${esc(j.senaryolar.asagi)}</li>` : ''}</ul><b class="sm">İzlenecek</b><ul class="sm">${li(j.izlenecek)}</ul><b class="sm">Riskler</b><ul class="sm">${li(j.riskler)}</ul></div>
    </div>
    <p class="xs mut" style="margin:10px 0 0">Claude'un seviyeleri grafikte mor noktalı çizgiyle gösterilir. Claude'a yalnız grafiğin resmi (seçiliyse; kendi işlemlerin çıkarılarak) ve herkese açık fiyat/gösterge verisi gider; adet, maliyet ve portföy payı gitmez. Yapay zekâ yanılabilir; yatırım tavsiyesi değildir.</p>`;
}
document.addEventListener('change', async e => { const c = e.target.closest('[data-chl]'); if (!c) return; const o = chOpt(); o.l[c.dataset.chl] = c.checked ? 1 : 0; S.settings.chart = o; await putSettings(); render(); });
function drawPrice(fig, a, t, txns, hist) {
  const svg = fig.querySelector('svg'), tip = fig.querySelector('.tip'), px = a.px, { n, st, idx } = frame(a, t), { s20, s50, s200, B } = t.series, o = chOpt();
  const candle = o.type === 'candle' && px.slice(-30).some(r => r[2] !== r[3]), vol = o.l.vol && idx.some(i => px[i][5] > 0);
  const evAt = new Map((hist?.ev || []).map(e => [e.i, e]));
  let geo = null;
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const nar = W < 520, L = nar ? 52 : 66, R = nar ? 74 : 104, T = 12, Bm = 26, iw = W - L - R, ihAll = H - T - Bm, vh = vol ? Math.round(ihAll * .16) : 0, ih = ihAll - vh;
    let lo = Infinity, hi = -Infinity;
    for (const i of idx) { lo = Math.min(lo, px[i][3] ?? px[i][4], o.l.bb ? B.lo[i] ?? Infinity : Infinity); hi = Math.max(hi, px[i][2] ?? px[i][4], o.l.bb ? B.up[i] ?? -Infinity : -Infinity); }
    lo = Math.min(lo, t.stop); hi = Math.max(hi, t.t1); const pd = (hi - lo) * .05; lo -= pd; hi += pd;
    const X = i => L + (i - st + .5) / Math.max(1, n - st) * iw, Y = v => T + (hi - v) / (hi - lo) * ih, cw = Math.max(1, iw / Math.max(1, n - st) * .7);
    const path = arr => { let s = '', pen = false; for (const i of idx) { const v = arr[i]; if (v == null) { pen = false; continue; } s += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; } return s; };
    let g = '';
    const first = px[idx[0]][4], lastC = px[idx[idx.length - 1]][4], dirC = lastC >= first ? COL.up : COL.dn, gid = 'pg' + Math.random().toString(36).slice(2, 8);
    g += `<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${dirC}" stop-opacity=".22"/><stop offset="1" stop-color="${dirC}" stop-opacity="0"/></linearGradient></defs>`;
    for (const v of ticks(lo, hi, nar ? 4 : 6)) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COL.line}" stroke-dasharray="2 4" opacity=".8"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="${nar ? 11 : 12}" fill="${COL.mut}" style="font-variant-numeric:tabular-nums">${esc(nar && Math.abs(v) >= 1e6 ? fmt(v / 1e6, 1) + 'mn' : fc(v))}</text>`;
    const every = Math.max(1, Math.ceil(idx.length / Math.max(2, Math.floor(iw / (nar ? 80 : 110)))));
    for (let k = 0; k < idx.length; k += every) { const i = idx[k]; g += `<text x="${X(i)}" y="${H - 7}" text-anchor="middle" font-size="12" fill="${COL.mut}">${esc(dshort(px[i][0]))}</text>`; }
    // Sinyal dönemleri: AL ile SAT arasını hafifçe boya
    if (o.l.sg && hist) { let s0 = null; for (const e of hist.ev) { if (e.k === 'AL') s0 = e.i; else if (s0 != null) { if (e.i >= st) g += `<rect x="${X(Math.max(s0, st))}" width="${Math.max(1, X(e.i) - X(Math.max(s0, st)))}" y="${T}" height="${ih}" fill="${COL.up}" opacity=".05"/>`; s0 = null; } } if (s0 != null) g += `<rect x="${X(Math.max(s0, st))}" width="${Math.max(1, X(n - 1) - X(Math.max(s0, st)))}" y="${T}" height="${ih}" fill="${COL.up}" opacity=".05"/>`; }
    g += `<rect x="${L}" width="${iw}" y="${Y(t.zone[1])}" height="${Math.max(2, Y(t.zone[0]) - Y(t.zone[1]))}" fill="${COL.up}" opacity=".14"/>`;
    if (o.l.bb) { const bi = idx.filter(i => B.up[i] != null); if (bi.length) g += `<path d="M${bi.map(i => X(i).toFixed(1) + ' ' + Y(B.up[i]).toFixed(1)).join('L')}L${bi.slice().reverse().map(i => X(i).toFixed(1) + ' ' + Y(B.lo[i]).toFixed(1)).join('L')}Z" fill="${COL.blue}" opacity=".07"/>`; }
    if (o.l.lv) for (const [arr, c, lb] of [[t.sup, COL.up, 'D'], [t.res, COL.dn, 'R']]) arr.forEach((x, k) => { if (x.v > lo && x.v < hi) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(x.v)}" y2="${Y(x.v)}" stroke="${c}" stroke-dasharray="1 4" opacity=".8"/><text x="${L + 4}" y="${Y(x.v) - 3}" font-size="10" fill="${c}">${lb}${k + 1} ${esc(fc(x.v))}</text>`; });
    if (o.l.s200) g += `<path d="${path(s200)}" fill="none" stroke="${COL.s200}" stroke-width="1.5"/>`;
    if (o.l.s50) g += `<path d="${path(s50)}" fill="none" stroke="${COL.blue}" stroke-width="1.5"/>`;
    if (o.l.s20) g += `<path d="${path(s20)}" fill="none" stroke="${COL.up}" stroke-width="1.2" opacity=".8"/>`;
    if (candle) for (const i of idx) { const [, op, h, l, c] = px[i], up = c >= op, col = up ? COL.up : COL.dn; g += `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(h)}" y2="${Y(l)}" stroke="${col}"/><rect x="${X(i) - cw / 2}" width="${cw}" y="${Y(Math.max(op, c))}" height="${Math.max(1, Math.abs(Y(op) - Y(c)))}" fill="${up ? 'var(--card)' : col}" stroke="${col}"/>`; }
    else { const pl = path(px.map(r => r[4])), i0 = idx[0], i1 = idx[idx.length - 1]; g += `<path d="${pl}L${X(i1).toFixed(1)} ${T + ih}L${X(i0).toFixed(1)} ${T + ih}Z" fill="url(#${gid})"/><path d="${pl}" fill="none" stroke="${dirC}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(i1)}" cy="${Y(px[i1][4])}" r="7" fill="${dirC}" opacity=".18"/><circle cx="${X(i1)}" cy="${Y(px[i1][4])}" r="3.5" fill="${dirC}"/>`; }
    if (vol) { let vm = 0; for (const i of idx) vm = Math.max(vm, px[i][5] || 0); const y0 = T + ih + vh; for (const i of idx) { const v = px[i][5] || 0; if (!v) continue; const hh = v / vm * (vh - 4); g += `<rect x="${X(i) - cw / 2}" width="${cw}" y="${y0 - hh}" height="${hh}" fill="${px[i][4] >= px[i][1] ? COL.up : COL.dn}" opacity=".35"/>`; } g += `<text x="${L - 8}" y="${T + ih + 12}" text-anchor="end" font-size="11" fill="${COL.mut}">hacim</text>`; }
    for (const x of [{ v: t.stop, c: COL.dn }, { v: t.t1, c: COL.up }]) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(x.v)}" y2="${Y(x.v)}" stroke="${x.c}" stroke-dasharray="4 4"/>`;
    if (o.l.sg && hist) for (const e of hist.ev) { if (e.i < st) continue; const cx = X(e.i), al = e.k === 'AL', cy = al ? Y(px[e.i][3] ?? px[e.i][4]) + 14 : Y(px[e.i][2] ?? px[e.i][4]) - 14; g += `<g><circle cx="${cx}" cy="${cy}" r="8" fill="${al ? COL.up : COL.dn}"/><text x="${cx}" y="${cy + 3.5}" text-anchor="middle" font-size="9" font-weight="700" fill="var(--card)">${al ? 'AL' : 'S'}</text></g>`; }
    if (o.l.tx) for (const x of txns) { const i = idx.find(j => px[j][0] >= x.d); if (i == null) continue; const cx = X(i), cy = Y(+x.price), s = 6; g += x.side === 'AL' ? `<path d="M${cx} ${cy + 2}l${s} ${s * 1.6}h${-2 * s}z" fill="${COL.up}" stroke="var(--ink)" stroke-width="1"/>` : `<path d="M${cx} ${cy - 2}l${s} ${-s * 1.6}h${-2 * s}z" fill="${COL.dn}" stroke="var(--ink)" stroke-width="1"/>`; }
    const labs = [{ v: t.last, l: fc(t.last), bg: dirC, fg: '#fff' }, { v: t.stop, l: 'Stop ' + fc(t.stop), fg: COL.dn }, { v: t.t1, l: 'H1 ' + fc(t.t1), fg: COL.up }, { v: (t.zone[0] + t.zone[1]) / 2, l: 'Alım', fg: COL.up }].map(o => ({ ...o, y: Y(o.v) })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < labs.length; k++) labs[k].y = Math.max(labs[k].y, labs[k - 1].y + 17);
    const over = labs[labs.length - 1].y - (T + ih); if (over > 0) labs.forEach(o => o.y -= over);
    for (const o of labs) g += (o.bg ? `<rect x="${L + iw + 4}" y="${o.y - 10}" width="${R - 6}" height="19" rx="4" fill="${o.bg}"/>` : '') + `<text x="${L + iw + 9}" y="${o.y + 4}" font-size="12" font-weight="700" fill="${o.fg}">${esc(nar ? o.l.replace('Stop ', 'S ') : o.l)}</text>`;
    g += `<g class="hv"></g><rect x="${L}" y="${T}" width="${iw}" height="${ihAll}" fill="transparent"/>`;
    svg.innerHTML = g; geo = { L, iw, T, ih: ihAll, X, Y, W };
  };
  observe(svg, draw);
  const hv = i => { const h = svg.querySelector('.hv'); if (!h || !geo) return; const yy = i == null ? 0 : geo.Y(px[i][4]); h.innerHTML = i == null ? '' : `<line x1="${geo.X(i)}" x2="${geo.X(i)}" y1="${geo.T}" y2="${geo.T + geo.ih}" stroke="${COL.mut}" stroke-dasharray="2 3"/><line x1="${geo.L}" x2="${geo.L + geo.iw}" y1="${yy}" y2="${yy}" stroke="${COL.mut}" stroke-dasharray="2 3" opacity=".7"/><circle cx="${geo.X(i)}" cy="${yy}" r="5" fill="var(--card)" stroke="${COL.ink}" stroke-width="2"/>`; };
  const move = cx => {
    if (!geo) return; const r = svg.getBoundingClientRect(), x = cx - r.left;
    if (x < geo.L || x > geo.L + geo.iw) { tip.style.display = 'none'; HOV.forEach(f => f(null)); hv(null); return; }
    const i = Math.max(st, Math.min(n - 1, Math.floor(st + (x - geo.L) / geo.iw * (n - st)))), p = px[i], prev = px[i - 1], e = evAt.get(i), sc = hist?.sc[i];
    hv(i); HOV.forEach(f => f(i));
    tip.innerHTML = `<b>${esc(dtr(p[0]))}</b>${prev ? ` <span class="${cls(p[4] - prev[4])}">${fpct(p[4] / prev[4] - 1)}</span>` : ''}<br>${p[2] !== p[3] ? `A ${esc(fp(p[1]))} · Y ${esc(fp(p[2]))}<br>D ${esc(fp(p[3]))} · K <b>${esc(fp(p[4]))}</b>` : `Kapanış <b>${esc(fp(p[4]))}</b>`}${p[5] > 0 ? `<br><span class="mut">Hacim ${esc(fmt(p[5], 0))}</span>` : ''}${s50[i] ? `<br><span style="color:var(--blue)">50G ${esc(fp(s50[i]))}</span>` : ''}${s200[i] ? ` · <span style="color:var(--cpi)">200G ${esc(fp(s200[i]))}</span>` : ''}${t.series.R[i] != null ? `<br>RSI ${fmt(t.series.R[i], 0)}` : ''}${sc != null ? ` · skor <b class="${cls(sc)}">${sc > 0 ? '+' : ''}${sc}</b>` : ''}${e ? `<br><b class="${e.k === 'AL' ? 'up' : 'dn'}">${e.k} sinyali</b>` : ''}`;
    tip.style.display = 'block'; const tw = tip.offsetWidth; tip.style.left = (x + 14 + tw > geo.W ? x - tw - 14 : x + 14) + 'px'; tip.style.top = '10px';
  };
  svg.addEventListener('mousemove', e => move(e.clientX));
  svg.addEventListener('touchstart', e => { if (e.touches[0]) move(e.touches[0].clientX); }, { passive: true });
  svg.addEventListener('touchmove', e => { if (e.touches[0]) move(e.touches[0].clientX); }, { passive: true });
  const leave = () => { tip.style.display = 'none'; hv(null); HOV.forEach(f => f(null)); };
  svg.addEventListener('mouseleave', leave); svg.addEventListener('touchend', () => setTimeout(leave, 1800), { passive: true });
}
function drawSub(svg, a, t, kind, hist) {
  const { n, st, idx } = frame(a, t); let geo = null;
  observe(svg, () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const nar = W < 520, L = nar ? 52 : 66, R = nar ? 74 : 104, T = 8, Bm = 8, iw = W - L - R, ih = H - T - Bm;
    const X = i => L + (i - st + .5) / Math.max(1, n - st) * iw;
    const pathOf = (arr, Y) => { let s = '', pen = false; for (const i of idx) { if (arr[i] == null) { pen = false; continue; } s += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(arr[i]).toFixed(1); pen = true; } return s; };
    let g = '';
    if (kind === 'rsi') {
      const Y = v => T + (100 - v) / 100 * ih, R2 = t.series.R;
      g += `<rect x="${L}" width="${iw}" y="${Y(70)}" height="${Y(30) - Y(70)}" fill="${COL.soft}"/>`;
      for (const v of [30, 50, 70]) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COL.line}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="${COL.mut}">${v}</text>`;
      g += `<path d="${pathOf(R2, Y)}" fill="none" stroke="${COL.ink}" stroke-width="1.5"/><text x="${L + iw + 9}" y="${Y(t.rsi ?? 50) + 4}" font-size="12" font-weight="700" fill="${COL.ink}">RSI ${t.rsi != null ? fmt(t.rsi, 0) : '—'}</text>`;
    } else if (kind === 'score') {
      const sc = hist?.sc || [], Y = v => T + (100 - v) / 200 * ih;
      g += `<rect x="${L}" width="${iw}" y="${Y(100)}" height="${Y(20) - Y(100)}" fill="${COL.up}" opacity=".07"/><rect x="${L}" width="${iw}" y="${Y(-20)}" height="${Y(-100) - Y(-20)}" fill="${COL.dn}" opacity=".07"/>`;
      for (const v of [-20, 0, 20]) g += `<line x1="${L}" x2="${L + iw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COL.line}"${v ? ' stroke-dasharray="3 3"' : ''}/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="${COL.mut}">${v > 0 ? '+' : ''}${v}</text>`;
      const bw = Math.max(1, iw / Math.max(1, n - st) * .8);
      for (const i of idx) { const v = sc[i]; if (v == null) continue; g += `<rect x="${X(i) - bw / 2}" width="${bw}" y="${Math.min(Y(v), Y(0))}" height="${Math.abs(Y(v) - Y(0))}" fill="${v >= 20 ? COL.up : v <= -20 ? COL.dn : COL.mut}" opacity="${Math.abs(v) >= 20 ? .7 : .35}"/>`; }
      const lv = sc[n - 1]; g += `<text x="${L + iw + 9}" y="${Y(lv ?? 0) + 4}" font-size="12" font-weight="700" fill="${COL.ink}">Skor ${lv != null ? (lv > 0 ? '+' : '') + lv : '—'}</text>`;
    } else {
      const M = t.series.M; let mx = 0; for (const i of idx) mx = Math.max(mx, Math.abs(M.m[i] || 0), Math.abs(M.s[i] || 0), Math.abs(M.h[i] || 0));
      mx = mx || 1; const Y = v => T + (mx - v) / (2 * mx) * ih, bw = Math.max(1, iw / idx.length * .7);
      g += `<line x1="${L}" x2="${L + iw}" y1="${Y(0)}" y2="${Y(0)}" stroke="${COL.line}"/><text x="${L - 8}" y="${Y(0) + 4}" text-anchor="end" font-size="12" fill="${COL.mut}">0</text>`;
      for (const i of idx) { const h = M.h[i]; if (h == null) continue; g += `<rect x="${X(i) - bw / 2}" width="${bw}" y="${Math.min(Y(h), Y(0))}" height="${Math.abs(Y(h) - Y(0))}" fill="${h >= 0 ? COL.up : COL.dn}" opacity=".55"/>`; }
      g += `<path d="${pathOf(M.m, Y)}" fill="none" stroke="${COL.ink}" stroke-width="1.4"/><path d="${pathOf(M.s, Y)}" fill="none" stroke="${COL.s200}" stroke-width="1.4"/><text x="${L + iw + 9}" y="${T + 14}" font-size="12" font-weight="700" fill="${COL.ink}">MACD</text>`;
    }
    g += '<g class="hv"></g>';
    svg.innerHTML = g; geo = { X, T, ih };
  });
  HOV.push(i => { const h = svg.querySelector('.hv'); if (!h || !geo) return; h.innerHTML = i == null ? '' : `<line x1="${geo.X(i)}" x2="${geo.X(i)}" y1="${geo.T}" y2="${geo.T + geo.ih}" stroke="${COL.mut}" stroke-dasharray="2 3"/>`; });
}

/* ---------------- Teknik analiz ---------------- */
function fillSel(sel, list, cur) {
  sel.innerHTML = list.length ? list.map(a => `<option value="${esc(a.sym)}"${a.sym === cur ? ' selected' : ''}>${esc(a.sym)}${a.name ? ' · ' + esc(a.name) : ''} (${TYPES[a.type] || ''})</option>`).join('') : '<option value="">Varlık yok</option>';
}
function rAnaliz() { rAnaliz0(); try { aiMount(S.assets[selA]); } catch (e) { console.error(e); } }
function rAnaliz0() {
  clearRO();
  const all = Object.values(S.assets), list = all.filter(a => !aType || a.type === aType).sort((a, b) => (isWatch(a) - isWatch(b)) || a.sym.localeCompare(b.sym));
  if (!selA || !S.assets[selA] || (aType && S.assets[selA].type !== aType)) selA = (list.find(a => !isWatch(a) && a.px && a.px.length >= 30) || list.find(a => a.px && a.px.length >= 30) || list[0] || {}).sym || null;
  fillSel($('#aSel'), list, selA); $('#aSelL').textContent = ({ fon: 'Fon', hisse: 'Hisse', emtia: 'Emtia', coin: 'Kripto' })[aType] || 'Varlık';
  document.querySelectorAll('#rng button').forEach(b => b.classList.toggle('on', +b.dataset.r === range));
  const a = S.assets[selA], body = $('#aBody');
  { const t = a?.type, fb = aFrom && S.assets[aFrom] ? aFrom : null; $('#aBack').href = fb ? '#analiz/' + encodeURIComponent(fb) : '#' + (CLS_HASH[t] || 'ana'); $('#aBack').dataset.hb = fb ? '1' : ''; $('#aBack').hidden = !fb;   /* yalnız başka bir varlıktan gelindiyse görünür: ← KUT */ $('#aBack').textContent = '← ' + (fb ? fb : (CLS_AD[t] || 'Ana sayfa')); document.querySelectorAll('#nav a').forEach(x => x.classList.toggle('on', x.dataset.t === CLS_HASH[t])); }
  if (!a) { body.innerHTML = `<div class="empty">Henüz varlık yok. <a href="#veri">Excel yükle</a> ya da <a href="#fonlar">işlem ekle</a>.</div>`; return; }
  const s = sig(a), t = s.comb?.t;
  if (!t) { body.innerHTML = `<div class="empty">${esc(a.sym)} için ${a.px?.length || 0} günlük fiyat var; teknik analiz için en az 30 gün gerekli. <a href="#veri">Fiyat geçmişi ekle</a>.</div>${a.type === 'fon' ? '<div style="margin-top:22px">' + fundDailyCard(a) + fundHoldCard(a) + '</div>' : ''}${insightGrid(a)}${newsCardHtml(a)}`; if (a.type === 'fon') fundLiveFill(a); if (a.type === 'hisse') { const b = $('#aBody'); b.insertAdjacentHTML('afterbegin', `<div id="riskTop">${riskBanner(a)}</div>`); pressFill(a); } return; }
  const comb = s.comb, f = comb.f, st = s.st || {}, tx = TX().filter(x => x.sym === a.sym);
  const pos = C.positions(tx)[0], hist = C.sigHistory(a.px, t.series, ...thOf(a.type));
  const real = st.cagr != null && infl() ? (1 + st.cagr) / (1 + infl()) - 1 : null;
  body.innerHTML = `${a.type === 'hisse' ? `<div id="riskTop">${riskBanner(a)}</div>` : ''}${a.type === 'fon' ? fundDailyCard(a) + fundHoldCard(a) : ''}
  <div class="grid g3">
    <div class="card"><span class="sm mut">${ico(a.type, a.sym)}${esc(a.sym)} · ${dtr(t.date)} kapanışı ${esc(fp(t.last))}</span>
      <div class="row" style="margin:8px 0 14px;gap:14px"><span class="big">${comb.label}</span><span class="sm mut">skor ${comb.score > 0 ? '+' : ''}${comb.score} / 100</span></div>
      <div class="meter" role="img" aria-label="Skor ${comb.score}"><i style="left:${(comb.score + 100) / 2}%"></i></div>
      <div class="row xs mut" style="justify-content:space-between;margin-top:6px"><span>Güçlü sat</span><span>Tut</span><span>Güçlü al</span></div>
      ${changeHtml(s.ch)}${a.type === 'hisse' ? splitDoneList(a) : ''}
      <p class="sm" style="margin:12px 0 0">Teknik skor <b>${t.score > 0 ? '+' : ''}${t.score}</b>${f ? ` · temel skor <b>${f.score > 0 ? '+' : ''}${f.score}</b> (ağırlık %60 / %40)` : a.type === 'hisse' ? ' · <a href="#mali">mali tablo ekle</a>, temel skor da katılsın' : ''}</p>
    </div>
    <div class="card"><h3>Al-sat seviyeleri</h3><div class="lv">
      <span>Alım bölgesi</span><span class="up">${esc(fp(t.zone[0]))} – ${esc(fp(t.zone[1]))}</span>
      <span>Zarar kes (stop)</span><span class="dn">${esc(fp(t.stop))} <span class="xs">${fpct(t.stop / t.last - 1)}</span></span>
      <span>Hedef 1</span><span class="up">${esc(fp(t.t1))} <span class="xs">${fpct(t.t1 / t.last - 1)}</span></span>
      <span>Hedef 2</span><span class="up">${esc(fp(t.t2))} <span class="xs">${fpct(t.t2 / t.last - 1)}</span></span>
      <span>Risk / ödül</span><span>${t.rr != null ? '1 : ' + fmt(t.rr, 1) : '—'}</span>
      <span>ATR (14)</span><span>${esc(fp(t.atr))} <span class="xs mut">%${fmt(t.atr / t.last * 100, 1)}</span></span>
      ${pos && pos.qty > 0 ? `<span>Senin maliyetin</span><span>${esc(fp(pos.avg))} <span class="xs ${cls(t.last - pos.avg)}">${fpct(t.last / pos.avg - 1)}</span></span>` : ''}
    </div><p class="xs mut" style="margin:10px 0 0">Stop en yakın desteğin 0,75 ATR altına, hedefler sıradaki dirençlere konur.${t.rr != null && t.rr < 1.5 ? ' Risk/ödül 1,5\'in altında: yeni alım için cazip değil.' : ''}</p></div>
    <div class="card"><h3>Getiri</h3><div class="lv">
      ${[['1 hafta', st.r1w], ['1 ay', st.r1m], ['3 ay', st.r3m], ['6 ay', st.r6m], ['1 yıl', st.r1y], ['Yılbaşından beri', st.ytd]].map(([k, v]) => `<span>${k}</span><span class="${cls(v)}">${fpct(v)}</span>`).join('')}
    </div></div>
  </div>
  <div class="card" style="margin-top:24px">
    ${chartBar(a)}
    <div class="fig" id="fP"><svg role="img" aria-label="${esc(a.sym)} fiyat grafiği"></svg><div class="tip"></div></div>
    <div class="xs mut" style="margin:2px 0 0 4px">Sinyal skoru: +20 üstü al, −20 altı sat bölgesi</div>
    <div class="fig s" id="fS"><svg role="img" aria-label="Sinyal skoru geçmişi"></svg></div>
    <div class="fig s" id="fR"><svg role="img" aria-label="RSI"></svg></div>
    <div class="fig s" id="fM"><svg role="img" aria-label="MACD"></svg></div>
  </div>
  <div class="card aiChart" id="aiChartBox" hidden style="margin-top:16px"></div>
  <div class="grid g2" style="margin-top:24px">
    <div class="card"><h3>Sinyalin gerekçeleri</h3><ul class="why">${t.why.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      <table style="margin-top:14px"><thead><tr><th>Bileşen</th><th class="n">Ağırlık</th><th class="n">Katkı</th></tr></thead><tbody>${t.parts.map(p => `<tr><td>${p.k}</td><td class="n">%${p.w}</td><td class="n ${cls(p.v)}">${p.v * p.w > 0 ? '+' : ''}${fmt(p.v * p.w, 0)}</td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h3>Risk</h3><div class="lv">
      <span>Yıllık volatilite</span><span>${fpc(st.vol)}</span>
      <span>Yıllık bileşik getiri</span><span class="${cls(st.cagr)}">${fpct(st.cagr)}</span>
      ${real != null ? `<span>Reel getiri (enflasyon sonrası)</span><span class="${cls(real)}">${fpct(real)}</span>` : ''}
      <span>Sharpe</span><span>${st.sharpe != null ? fmt(st.sharpe, 2) : '—'}</span><span>Sortino</span><span>${st.sortino != null ? fmt(st.sortino, 2) : '—'}</span>
      <span>En büyük düşüş</span><span class="dn">${fpct(st.mdd)}</span>
      <span>Ortalama 50 / 200 gün</span><span>${esc(fp(t.s50))} / ${esc(fp(t.s200))}</span>
    </div>
    <h3 style="margin-top:18px">Destek ve dirençler</h3><div class="lv">
      ${t.res.slice().reverse().map(x => `<span class="dn">Direnç</span><span>${esc(fp(x.v))} <span class="xs mut">${fpct(x.v / t.last - 1)}</span></span>`).join('')}
      ${t.sup.map(x => `<span class="up">Destek</span><span>${esc(fp(x.v))} <span class="xs mut">${fpct(x.v / t.last - 1)}</span></span>`).join('')}
    </div><p class="xs mut" style="margin:10px 0 0">${(a.px || []).length} günlük veri, ${dtr(a.px[0][0])} – ${dtr(t.date)}. ${S.settings.rf ? `Risksiz faiz %${esc(S.settings.rf)}.` : 'Sharpe için risksiz faizi Ayarlar\'dan gir.'}</p></div>
  </div>${alarmCard(a)}${btCard(a, t, hist)}${macroCardHtml(a)}${valCard(a)}${insightGrid(a)}${newsCardHtml(a)}`;
  if (a.type === 'fon') fundLiveFill(a);
  if (a.type === 'hisse') pressFill(a);
  if (a.type === 'emtia' || a.type === 'coin') macroFill(a);
  if (mountPro($('#fP'), a, t, tx, hist)) { $('#fP').classList.add('pcWrap'); $('#fR').hidden = true; $('#fM').hidden = true; drawSub($('#fS svg'), a, t, 'score', hist); try { rChartAI(); } catch (e) { } }
  else { drawPrice($('#fP'), a, t, tx, hist); drawSub($('#fS svg'), a, t, 'score', hist); drawSub($('#fR svg'), a, t, 'rsi'); drawSub($('#fM svg'), a, t, 'macd'); }
}
$('#aSel').addEventListener('change', e => { selA = e.target.value; aFrom = null; try { history.replaceState(null, '', '#analiz/' + encodeURIComponent(selA)); if (NAVH.length) NAVH[NAVH.length - 1].h = location.hash; } catch (x) { } render(); });
// ← önceki varlık: tarayıcı geçmişinde bir adım geri (Android geri tuşuyla aynı)
$('#aBack').addEventListener('click', e => { if ($('#aBack').dataset.hb) { e.preventDefault(); history.back(); } });
$('#rng').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { range = +b.dataset.r; render(); } });

/* ================= Portföy düzeyinde risk ölçümü ================= */
const STRESS = [['2018 kur şoku', '2018-07-31', '2018-09-03'], ['Covid çöküşü', '2020-02-19', '2020-03-23'], ['Aralık 2021 TL krizi', '2021-11-01', '2021-12-20'], ['2022 küresel faiz şoku', '2022-01-03', '2022-06-16'], ['Mart 2025 siyasi şok', '2025-03-18', '2025-04-08']];
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return null; for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } } return M.map((r, i) => r[n] / r[i]); }
function retMap(ser) { const m = new Map(); for (let i = 1; i < (ser || []).length; i++) if (ser[i - 1][1] > 0) m.set(ser[i][0], ser[i][1] / ser[i - 1][1] - 1); return m; }
function tlSeries(usdSer, fx) { const fm = new Map(fx || []); let lf = null; return (usdSer || []).map(([d, v]) => { lf = fm.get(d) ?? lf; return lf ? [d, v * lf] : null; }).filter(Boolean); }
function riskPro() {
  const P = portfolio(), open = P.pos.filter(p => p.qty > 0 && p.value > 0), tot = open.reduce((s, p) => s + p.value, 0); if (open.length < 2 || !tot) return null;
  const from = new Date(Date.now() - 372 * 864e5).toISOString().slice(0, 10);
  const R = open.map(p => ({ p, w: p.value / tot, r: retMap((S.assets[p.sym]?.px || []).filter(x => x[0] >= from).map(x => [x[0], x[4]])) })).filter(x => x.r.size > 60);
  if (R.length < 2) return null;
  // ortak günler: varlıkların çoğunun fiyatı olan iş günleri; eksik gün 0 getiri sayılır (fonlar ve hafta sonu kripto için)
  const cnt = new Map(); R.forEach(x => x.r.forEach((v, d) => cnt.set(d, (cnt.get(d) || 0) + 1)));
  const days = [...cnt.entries()].filter(([, c]) => c >= Math.ceil(R.length * .6)).map(([d]) => d).sort();
  // nakit: TL nakit sıfır getiri; döviz nakit o paranın TL kurundaki değişimle
  let cashSum = 0; { const byC = {}; for (const c of cashItems()) if (c.tl > 0) { const k = String(c.cur || 'TRY').toUpperCase(); byC[k] = (byC[k] || 0) + c.tl; }
    const B0 = S.bench || {}; for (const [k, v] of Object.entries(byC)) { cashSum += v; const ser = k === 'USD' ? B0.usd : k === 'EUR' ? B0.eur : null; R.push({ p: { sym: k === 'TRY' ? 'Nakit (TL)' : 'Nakit (' + k + ')', value: v, cash: 1 }, w: v / tot, r: ser ? retMap(ser.filter(x => x[0] >= from)) : new Map() }); } }
  const X = R.map(x => days.map(d => x.r.get(d) ?? 0)), n = days.length, k = R.length, W = R.map(x => x.w), ws = W.reduce((a, b) => a + b, 0), w = W.map(v => v / ws);
  const mean = X.map(a => a.reduce((s, v) => s + v, 0) / n), cov = X.map((a, i) => X.map((b, j) => { let s = 0; for (let t = 0; t < n; t++) s += (a[t] - mean[i]) * (b[t] - mean[j]); return s / (n - 1); }));
  const sd = cov.map((r, i) => Math.sqrt(r[i])), cor = cov.map((r, i) => r.map((v, j) => sd[i] && sd[j] ? v / (sd[i] * sd[j]) : 0));
  const Sw = cov.map(r => r.reduce((s, v, j) => s + v * w[j], 0)), varP = w.reduce((s, v, i) => s + v * Sw[i], 0), sdP = Math.sqrt(varP);
  const rc = w.map((v, i) => varP ? v * Sw[i] / varP : 0);
  const port = days.map((d, t) => X.reduce((s, a, i) => s + w[i] * a[t], 0)), srt = port.slice().sort((a, b) => a - b), q5 = Math.floor(n * .05);
  const var1 = -srt[q5], cvar1 = -srt.slice(0, q5 + 1).reduce((s, v) => s + v, 0) / (q5 + 1);
  const m21 = []; for (let t = 21; t < n; t += 1) { let f = 1; for (let u = t - 21; u < t; u++) f *= 1 + port[u]; m21.push(f - 1); } m21.sort((a, b) => a - b); const var21 = m21.length > 20 ? -m21[Math.floor(m21.length * .05)] : null;
  const effN = 1 / w.reduce((s, v) => s + v * v, 0), dr = sdP ? w.reduce((s, v, i) => s + v * sd[i], 0) / sdP : null;
  // etkenler (TL): BIST 100, dolar/TL, gram altın, S&P 500 (TL), Bitcoin (TL)
  const B = S.bench || {}, M = S.macro || {}, st = M.stress || {}, usd = B.usd || [];
  const F = { 'BIST 100': B.xu100 || M.mpx?.['XU100.IS'], 'Dolar/TL': usd, 'Gram altın': B.gold, 'S&P 500 (TL)': B.spx, 'Bitcoin (TL)': (() => { const b = Object.values(S.assets).find(a => a.type === 'coin' && coinB(a.sym) === 'BTC'); return b ? b.px.map(x => [x[0], x[4]]) : M.stress?.['BTC-USD'] ? tlSeries(M.stress['BTC-USD'], usd) : null; })() };
  const fk = Object.keys(F).filter(f => F[f] && F[f].length > 100), FR = fk.map(f => retMap(F[f].filter(x => x[0] >= from)));
  const beta = {}; fk.forEach((f, j) => { let sxy = 0, sxx = 0, mx = 0, my = 0, c = 0; days.forEach((d, t) => { const x = FR[j].get(d); if (x == null) return; mx += x; my += port[t]; c++; }); if (c < 60) return; mx /= c; my /= c; days.forEach((d, t) => { const x = FR[j].get(d); if (x == null) return; sxy += (x - mx) * (port[t] - my); sxx += (x - mx) ** 2; }); beta[f] = sxx ? sxy / sxx : null; });
  // haftalık duyarlılık: fon fiyatları bir gün gecikmeli oluştuğu için günlük beta düşük çıkar; 5 günlük bloklarla ölçülür
  const betaW = {}; fk.forEach((f, j) => { const xs = [], ys = []; for (let t = 0; t + 5 <= n; t += 5) { let a = 1, b = 1, ok = 0; for (let u = t; u < t + 5; u++) { const x = FR[j].get(days[u]); if (x != null) { a *= 1 + x; ok++; } b *= 1 + port[u]; } if (ok >= 3) { xs.push(a - 1); ys.push(b - 1); } } if (xs.length < 20) return; const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length; let sxy = 0, sxx = 0, syy = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; }); betaW[f] = sxx ? { b: sxy / sxx, r2: syy ? sxy * sxy / (sxx * syy) : 0, n: xs.length } : null; });
  // çok etkenli regresyonla stres tahmini (varlık bazında)
  const stF = { 'BIST 100': st['XU100.IS'], 'Dolar/TL': st['USDTRY=X'], 'Gram altın': st['GC=F'] && st['USDTRY=X'] ? tlSeries(st['GC=F'], st['USDTRY=X']) : null, 'S&P 500 (TL)': st['^GSPC'] && st['USDTRY=X'] ? tlSeries(st['^GSPC'], st['USDTRY=X']) : null, 'Bitcoin (TL)': st['BTC-USD'] && st['USDTRY=X'] ? tlSeries(st['BTC-USD'], st['USDTRY=X']) : null };
  const winRet = (ser, a, b) => { if (!ser) return null; const s0 = ser.filter(x => x[0] <= a).pop() || ser.find(x => x[0] >= a), s1 = ser.filter(x => x[0] <= b).pop(); return s0 && s1 && s0[0] < s1[0] ? s1[1] / s0[1] - 1 : null; };
  const fUse = fk.filter(f => stF[f]); let stress = null;
  if (fUse.length >= 2) {
    const FRu = fUse.map(f => FR[fk.indexOf(f)]), cd = days.filter(d => FRu.every(m => m.has(d)));
    const Xf = cd.map(d => [1, ...FRu.map(m => m.get(d))]), XtX = Xf[0].map((_, i) => Xf[0].map((_, j) => Xf.reduce((s, r) => s + r[i] * r[j], 0)));
    const coefs = R.map((x, i) => { const y = cd.map(d => x.r.get(d) ?? 0), Xty = Xf[0].map((_, j) => Xf.reduce((s, r, t) => s + r[j] * y[t], 0)); return solve(XtX.map((r, a) => r.map((v, b) => v + (a === b && a > 0 ? 1e-6 : 0))), Xty); });
    stress = STRESS.map(([nm, a, b]) => { const fr = fUse.map(f => winRet(stF[f], a, b)); if (fr.some(v => v == null)) return { nm, a, b, na: 1 }; const per = R.map((x, i) => coefs[i] ? Math.max(-.95, fUse.reduce((s, f, j) => s + coefs[i][j + 1] * fr[j], 0)) : 0); return { nm, a, b, fr: Object.fromEntries(fUse.map((f, j) => [f, fr[j]])), port: per.reduce((s, v, i) => s + w[i] * v, 0), worst: R.map((x, i) => [x.p.sym, per[i]]).sort((p, q) => p[1] - q[1]).slice(0, 3) }; });
  }
  // likidite (BIST hisseleri): 20 günlük ortalama işlem hacmi
  const liq = open.filter(p => S.assets[p.sym]?.type === 'hisse' && S.assets[p.sym]?.mkt !== 'US').map(p => { const px = (S.assets[p.sym].px || []).slice(-20), adv = px.length ? px.reduce((s, x) => s + (x[5] || 0) * x[4], 0) / px.length : 0; return { sym: p.sym, value: p.value, adv, days: adv ? p.value / (adv * .1) : null }; });
  return { R, w, sd, cor, rc, sdP, volY: sdP * Math.sqrt(252), var1, cvar1, var21, effN, dr, beta, stress, liq, n, tot: tot + cashSum, cashSum, betaW };
}
// Dövize bağlılık: yapısal (fonların içine bakarak) + ölçülen (son 1 yılda haftalık dolar/TL duyarlılığı)
function fxBlock(Q) {
  let X = null, est = 0;
  try {
    const { lt } = lookThroughNow(), usd = (S.bench || {}).usd || [], um = new Map(usd), from = new Date(Date.now() - 372 * 864e5).toISOString().slice(0, 10);
    // içeriği bilinmeyen doğrudan varlıklar: kendi fiyatının dolar/TL'ye haftalık duyarlılığıyla (0–1) dolar ve TL'ye bölünür
    const fxB = sym => { const px = (S.assets[sym]?.px || []).filter(x => x[0] >= from); if (px.length < 120 || usd.length < 120) return null; const xs = [], ys = []; let lu = null, i0 = 0; const lv = d => { const v = um.get(d); if (v) lu = v; return lu; };
      for (let i = 5; i < px.length; i += 5) { const a = lv(px[i0][0]), b = lv(px[i][0]); if (a && b) { xs.push(b / a - 1); ys.push(px[i][4] / px[i0][4] - 1); } i0 = i; }
      if (xs.length < 20) return null; const mx = xs.reduce((s, v) => s + v, 0) / xs.length, my = ys.reduce((s, v) => s + v, 0) / ys.length; let sxy = 0, sxx = 0; xs.forEach((x, k) => { sxy += (x - mx) * (ys[k] - my); sxx += (x - mx) ** 2; }); return sxx ? Math.max(0, Math.min(1, sxy / sxx)) : null; };
    const rows = []; for (const r of lt.rows) { if (C.ccyOf(r) === 'BILINMIYOR' && S.assets[r.key]) { const b = fxB(r.key); if (b != null) { est += r.total; rows.push({ ...r, cat: 'Kripto', total: r.total * b }, { ...r, cat: 'Nakit', cc: 'TR', total: r.total * (1 - b) }); continue; } } rows.push(r); }
    X = C.fxExposure({ rows }, cashItems());
  } catch (e) { console.error(e); } if (!X || !X.total) return null; X.est = est / X.total;
  const bw = Q && Q.betaW && Q.betaW['Dolar/TL'], bx = Q && Q.betaW && Q.betaW['BIST 100'];
  const seg = [['TRY', 'TL', 'var(--teal)'], ['USD', 'Dolar', 'var(--gold)'], ['EUR', 'Avro', 'var(--blue)'], ['DIGER', 'Diğer döviz', 'var(--orange)'], ['BILINMIYOR', 'Bilinmiyor', 'var(--line)']].filter(([k]) => X.sh[k] > .001);
  return { X, bw, bx, html: `<div style="display:flex;height:14px;border-radius:7px;overflow:hidden;margin:8px 0 6px">${seg.map(([k, , c]) => `<span style="width:${X.sh[k] * 100}%;background:${c}" title="${k}"></span>`).join('')}</div>
    <div class="row sm" style="gap:6px 16px;flex-wrap:wrap">${seg.map(([k, ad, c]) => `<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${c};margin-right:5px"></i>${ad} <b>%${fmt(X.sh[k] * 100, 0)}</b></span>`).join('')}</div>` };
}
function rRiskPro() {
  const b = $('#riskPro'); if (!b) return; let Q = null; try { Q = riskPro(); } catch (e) { console.error(e); }
  if (!Q) { b.innerHTML = '<p class="sm mut" style="margin:0">En az iki varlıkta 3 aydan uzun fiyat geçmişi olunca hesaplanır.</p>'; return; }
  const top = Q.R.map((x, i) => ({ sym: x.p.sym, w: Q.w[i], rc: Q.rc[i], vol: Q.sd[i] * Math.sqrt(252), i })).sort((p, q) => q.w - p.w), T = top.slice(0, 10);
  const heat = v => `background:color-mix(in srgb,${v >= 0 ? 'var(--dn)' : 'var(--blue)'} ${Math.round(Math.abs(v) * 60)}%,transparent)`;
  const hiCor = []; for (let i = 0; i < Q.R.length; i++) for (let j = i + 1; j < Q.R.length; j++) if (Q.cor[i][j] > .7) hiCor.push([Q.R[i].p.sym, Q.R[j].p.sym, Q.cor[i][j]]);
  const notes = [];
  const rcTop = top.filter(x => x.rc > .25 && x.rc > x.w * 1.4); rcTop.forEach(x => notes.push(`<b>${esc(x.sym)}</b> portföyün %${fmt(x.w * 100, 0)}'i ama riskin <b>%${fmt(x.rc * 100, 0)}</b>'ini taşıyor.`));
  if (Q.effN < 4) notes.push(`Etkin varlık sayısı ${fmt(Q.effN, 1)}: ağırlıklar birkaç varlıkta toplanmış.`);
  if (hiCor.length) notes.push(`Birlikte hareket eden çiftler (korelasyon > 0,7): ${hiCor.slice(0, 5).map(([a, c, v]) => `${esc(a)}–${esc(c)} (${fmt(v, 2)})`).join(', ')}. Bunlar ayrı varlık gibi görünse de çeşitlendirme sağlamıyor.`);
  Q.liq.filter(x => x.days > 1).forEach(x => notes.push(`<b>${esc(x.sym)}</b>: pozisyonun günlük işlem hacminin %10'uyla ${fmt(x.days, 1)} günde satılabilir; likidite riski.`));
  b.innerHTML = `<div class="grid g4">${[['Yıllık oynaklık', '%' + fmt(Q.volY * 100, 1), 'Son 1 yılda bugünkü ağırlıklarla'], ['1 günlük riske maruz değer (%95)', `${fpct(-Q.var1)} · ${fm(Q.var1 * Q.tot)}`, 'Günlerin %95\'inde kayıp bundan az oldu'], ['Beklenen kayıp (kötü %5 gün)', `${fpct(-Q.cvar1)} · ${fm(Q.cvar1 * Q.tot)}`, 'En kötü %5 günün ortalaması'], ['1 aylık riske maruz değer (%95)', Q.var21 != null ? `${fpct(-Q.var21)} · ${fm(Q.var21 * Q.tot)}` : '—', '21 iş günlük dönemler'], ['Etkin varlık sayısı', fmt(Q.effN, 1), `${Q.R.length} varlık; 1/Σağırlık²`], ['Çeşitlendirme oranı', Q.dr ? fmt(Q.dr, 2) : '—', '1 ise hiç çeşitlendirme yok; yükseldikçe iyi'], ...Object.entries(Q.beta).filter(([f, v]) => v != null && (f === 'BIST 100' || f === 'S&P 500 (TL)')).map(([f, v]) => [`${f} betası`, fmt(v, 2), `${f} %10 hareket edince portföy ~%${fmt(v * 10, 1)}`])].map(([l, v, s]) => `<div class="card mkpi"><span class="sm mut">${l}</span><b>${v}</b><span class="xs mut">${s}</span></div>`).join('')}</div>
    ${notes.length ? `<div class="note" style="margin-top:14px"><ul class="why" style="margin:0">${notes.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}
    <div class="grid g2" style="margin-top:18px"><div><h3>Riske katkı</h3><table><thead><tr><th>Varlık</th><th class="n">Ağırlık</th><th class="n">Riske katkı</th><th class="n">Oynaklık</th></tr></thead><tbody>${top.map(x => `<tr><td>${ico(S.assets[x.sym]?.type, x.sym)}<b>${esc(x.sym)}</b></td><td class="n">%${fmt(x.w * 100, 1)}</td><td class="n ${x.rc > x.w * 1.4 && x.rc > .1 ? 'dn' : ''}"><b>%${fmt(x.rc * 100, 1)}</b></td><td class="n">%${fmt(x.vol * 100, 0)}</td></tr>`).join('')}</tbody></table><p class="xs mut" style="margin:6px 0 0">Riske katkı ağırlıktan çok büyükse o varlık hem oynak hem diğerleriyle aynı yönde hareket ediyor demektir.</p></div>
      <div><h3>Korelasyon (en büyük ${T.length})</h3><div class="scroll"><table class="xs"><thead><tr><th></th>${T.map(x => `<th class="n">${esc(x.sym.slice(0, 6))}</th>`).join('')}</tr></thead><tbody>${T.map(a => `<tr><td><b>${esc(a.sym.slice(0, 8))}</b></td>${T.map(c => `<td class="n" style="${a.i === c.i ? '' : heat(Q.cor[a.i][c.i])}">${a.i === c.i ? '—' : fmt(Q.cor[a.i][c.i], 2)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="xs mut" style="margin:6px 0 0">Kırmızı: birlikte hareket; mavi: ters hareket (riski azaltır).</p></div></div>
    ${(() => { const F = fxBlock(Q); if (!F) return ''; return `<h3 style="margin-top:18px">Dövize bağlılık</h3><p class="sm" style="margin:0">Fonların içi dahil, varlıkların hangi paraya bağlı olduğu (nakit dahil): <b>%${fmt(F.X.doviz * 100, 0)} döviz</b>.</p>${F.html}${F.X.est > .01 ? `<p class="xs mut" style="margin:4px 0 0">Portföyün %${fmt(F.X.est * 100, 0)}'inin içeriği bilinmiyor; bu kısım, fiyatının son 1 yılda dolar/TL ile ne kadar birlikte hareket ettiğine göre tahmin edildi.</p>` : ''}
      ${F.bw ? `<p class="sm" style="margin:10px 0 0">Ölçülen: son 1 yılda dolar/TL haftalık %1 değiştiğinde portföy ortalama <b>%${fmt(F.bw.b, 2)}</b> değişti (açıklama gücü %${fmt(F.bw.r2 * 100, 0)}). Kabaca: dolar/TL %10 yükselirse kur kaynaklı etki <b>${fpct(F.bw.b * .1)}</b>.</p>` : ''}
      ${F.bx ? `<p class="sm" style="margin:6px 0 0">BIST 100 haftalık %1 değiştiğinde portföy ortalama <b>%${fmt(F.bx.b, 2)}</b> değişti.</p>` : ''}
      <p class="xs mut" style="margin:6px 0 0">Altın, gümüş ve kripto dolarla fiyatlandığı için dolar sayıldı. Türkiye'nin dolar cinsi eurobondları (fon içinde) ayırt edilemediği için TL göründü; gerçek döviz payı biraz daha yüksek olabilir. Ölçülen duyarlılık, yapısal paydan düşükse bunun nedeni genelde TL varlıkların da kurla birlikte hareket etmesi ya da dolar varlıkların kur dışı oynamasıdır.</p>`; })()}
    ${Q.stress ? `<h3 style="margin-top:18px">Tarihsel kriz senaryoları <span class="hap" tabindex="0" title="Her varlığın son 1 yıldaki BIST 100, dolar/TL, altın, S&P 500 ve Bitcoin'e duyarlılığı (çok etkenli regresyon) hesaplanıp o dönemlerde bu etkenlerin yaşadığı hareket uygulandı. Kaba bir tahmindir.">?</span></h3><div class="scroll"><table><thead><tr><th>Senaryo</th><th>Dönem</th><th class="n">Bugünkü portföyde tahmini etki</th><th>Etkenler</th><th>En çok etkilenecekler</th></tr></thead><tbody>${Q.stress.map(x => x.na ? `<tr><td>${esc(x.nm)}</td><td class="xs">${dtr(x.a)} – ${dtr(x.b)}</td><td colspan="3" class="mut sm">veri yok</td></tr>` : `<tr><td><b>${esc(x.nm)}</b></td><td class="xs">${dtr(x.a)} – ${dtr(x.b)}</td><td class="n ${cls(x.port)}"><b>${fpct(x.port)}</b><br><span class="xs mut">${fm(x.port * Q.tot)}</span></td><td class="xs">${Object.entries(x.fr).map(([f, v]) => `${esc(f)} ${fpct(v)}`).join(' · ')}</td><td class="xs">${x.worst.map(([s, v]) => `${esc(s)} ${fpct(v)}`).join(' · ')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <p class="xs mut" style="margin:8px 0 0">Son 1 yılın ${Q.n} ortak işlem günü, bugünkü ağırlıklarla. Geçmiş oynaklık gelecekteki riski tam yansıtmaz. Nakit dahil: TL nakit oynamaz sayıldı, döviz nakit kurla.</p>`;
}

/* ================= Profesyonel sinyal testi (varlık ve toplu) ================= */
const btOpt = () => ({ cost: 0.25, flt: 0, th: {}, ...(S.settings.bt || {}) });
const thOf = type => { const t = btOpt().th[type]; return t && t.length === 2 ? t : [20, -20]; };
function btCard(a, t, hist) {
  const o = btOpt(), [inT, outT] = thOf(a.type), { st } = frame(a, t);
  let R = null; try { R = C.proTest(a.px, t.series, { cost: o.cost, flt: !!o.flt, inT, outT, from: st }); } catch (e) { }
  if (!R || !R.S.n) return '';
  const S1 = R.S, B = R.B, T2 = R.T, W = R.wf, px = a.px, n = px.length, hs = R.h, last = (hist || hs).ev.slice(-1)[0], cur = (hist || hs).sc[n - 1];
  const p = v => v == null ? '—' : fpct(v), f2 = v => v == null ? '—' : fmt(v, 2), better = (x, y, hi = 1) => x == null || y == null ? '' : (hi ? x > y : x < y) ? ' class="up"' : '';
  const row = (l, a1, b1, fm, hi = 1, hap) => `<tr><td>${l}${hap ? ` <span class="hap" tabindex="0" title="${esc(hap)}">?</span>` : ''}</td><td class="n"${better(a1, b1, hi)}><b>${fm(a1)}</b></td><td class="n">${fm(b1)}</td></tr>`;
  const mode = W ? (() => { const cnt = {}; W.picks.forEach(x => { const k = x.a + '/' + x.b; cnt[k] = (cnt[k] || 0) + 1; }); return Object.entries(cnt).sort((x, y) => y[1] - x[1])[0]; })() : null;
  const verdict = S1.sharpe != null && B.sharpe != null ? (S1.sharpe > B.sharpe + .2 && (!W || (W.S.sharpe ?? -9) > (W.B.sharpe ?? -9)) ? '<span class="tag up">bu varlıkta sinyaller işe yaramış</span>' : S1.sharpe < B.sharpe - .2 ? '<span class="tag dn">bu varlıkta al-tut daha iyi</span>' : '<span class="tag">belirgin fark yok</span>') : '';
  return `<div class="card" style="margin-top:24px"><h3>Al/sat sinyalleri geçmişte nasıl çalıştı? ${verdict}</h3>
    <p class="sm" style="margin-top:0">${last ? `Son sinyal <b class="${last.k === 'AL' ? 'up' : 'dn'}">${last.k}</b>: ${dtr(px[last.i][0])}, o günden bu yana fiyat <b class="${cls(px[n - 1][4] / px[last.i][4] - 1)}">${fpct(px[n - 1][4] / px[last.i][4] - 1)}</b>. ` : ''}Bugünkü skor <b class="${cls(cur)}">${cur > 0 ? '+' : ''}${cur ?? '—'}</b>. Kural: skor ${inT > 0 ? '+' : ''}${inT} üstüne çıkınca al, ${outT} altına inince sat${R.flt ? '; yalnız fiyat 150 günlük ortalamanın üstündeyken alım (haftalık trend filtresi)' : ''}; her işlemde %${fmt(R.cost * 100, 2)} komisyon ve kayma.</p>
    <div class="grid g2"><div><table><thead><tr><th>Seçili dönem</th><th class="n">Sinyallere uyma</th><th class="n">Al ve tut</th></tr></thead><tbody>
      ${row('Toplam getiri', S1.tot, B.tot, p)}${row('Yıllık getiri', S1.cagr, B.cagr, p)}${row('Oynaklık (yıllık)', S1.vol, B.vol, p, 0)}${row('Sharpe', S1.sharpe, B.sharpe, f2, 1, 'Birim risk başına getiri (risksiz faiz 0 kabul edildi). 1 üstü iyi sayılır.')}${row('Sortino', S1.sortino, B.sortino, f2, 1, 'Yalnız aşağı yönlü oynaklığa göre getiri.')}${row('En büyük düşüş', S1.mdd, B.mdd, p, 1)}${row('Calmar', S1.calmar, B.calmar, f2, 1, 'Yıllık getiri / en büyük düşüş.')}${row('Piyasada kalma', S1.exposure, 1, p)}
    </tbody></table></div><div>
      <div class="lv"><span>İşlem sayısı</span><span>${T2.n}</span>${T2.n ? `<span>Kârlı işlem oranı <span class="hap" tabindex="0" title="Parantez içi %95 güven aralığı: işlem sayısı azsa aralık geniştir, sonuç tesadüf olabilir.">?</span></span><span>%${fmt(T2.hit * 100, 0)} <span class="xs mut">(%${fmt(T2.hitLo * 100, 0)}–%${fmt(T2.hitHi * 100, 0)})</span></span><span>Ortalama kazanç / kayıp</span><span><span class="up">${p(T2.avgW)}</span> / <span class="dn">${p(T2.avgL)}</span></span><span>Kâr faktörü <span class="hap" tabindex="0" title="Toplam kazanç / toplam kayıp. 1 üstü kârlı.">?</span></span><span>${f2(T2.pf)}</span>` : ''}</div>
      ${W ? `<h3 style="margin-top:14px;font-size:15px">Kayan pencere testi <span class="hap" tabindex="0" title="Eşikler her seferinde önceki 12 ayda en iyi Sharpe'a göre seçilip sonraki 6 ayda (görmediği dönemde) denendi. Aşırı uyuma karşı daha dürüst bir ölçü.">?</span></h3><div class="lv"><span>Görülmemiş dönemde yıllık</span><span><b class="${cls((W.S.cagr ?? 0) - (W.B.cagr ?? 0))}">${p(W.S.cagr)}</b> <span class="xs mut">al-tut ${p(W.B.cagr)}</span></span><span>Sharpe</span><span>${f2(W.S.sharpe)} <span class="xs mut">al-tut ${f2(W.B.sharpe)}</span></span><span>En sık seçilen eşik</span><span>${mode ? `${esc(mode[0].replace('/', ' / '))} (${mode[1]}/${W.picks.length} pencere)` : '—'}</span></div>` : '<p class="xs mut">Kayan pencere testi için en az ~1,5 yıllık veri gerekir; aralığı 3Y ya da Tümü yap.</p>'}
    </div></div>
    ${T2.n && T2.n < 8 ? '<p class="sm dn" style="margin:10px 0 0">İşlem sayısı az: sonuç istatistik olarak güvenilir değil.</p>' : ''}
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">
      <div><label for="btCost">Komisyon + kayma (% işlem başı)</label><input id="btCost" data-bt="cost" inputmode="decimal" style="width:90px" value="${esc(String(o.cost))}"></div>
      <div><label for="btTh">Eşik (${esc(CLS_AD[a.type] || a.type)})</label><select id="btTh" data-bt="th">${[[10, -10], [20, -20], [30, -20], [20, -30], [30, -30], [40, -20], [10, -30]].map(([x, y]) => `<option value="${x}/${y}"${x === inT && y === outT ? ' selected' : ''}>al ${x > 0 ? '+' : ''}${x} / sat ${y}</option>`).join('')}</select></div>
      <label class="chk-l"><input type="checkbox" data-bt="flt"${o.flt ? ' checked' : ''}> Haftalık trend filtresi</label>
      ${mode && mode[0] !== inT + '/' + outT ? `<button class="ghost sm" data-btuse="${esc(mode[0])}">${esc(mode[0].replace('/', ' / '))} eşiğini bu varlık türünde kullan</button>` : ''}
    </div>
    <p class="xs mut" style="margin:8px 0 0">Eşik seçimi bu varlık türünün (${esc(CLS_AD[a.type] || a.type)}) grafiğindeki sinyal işaretlerine ve bu teste uygulanır; listelerdeki AL/TUT etiketleri değişmez. Geçmiş sonuç geleceği garanti etmez.</p></div>`;
}
document.addEventListener('change', async e => {
  const c = e.target.closest('[data-bt]'); if (!c) return; const o = btOpt(), k = c.dataset.bt;
  if (k === 'cost') { const v = C.num(c.value); if (!(v >= 0 && v < 5)) return; o.cost = v; } else if (k === 'flt') o.flt = c.checked ? 1 : 0;
  else if (k === 'th') { const a = S.assets[selA]; if (!a) return; o.th = { ...o.th, [a.type]: c.value.split('/').map(Number) }; }
  S.settings.bt = o; await putSettings(); render();
});
document.addEventListener('click', async e => { const b = e.target.closest('[data-btuse]'); if (!b) return; const a = S.assets[selA]; if (!a) return; const o = btOpt(); o.th = { ...o.th, [a.type]: b.dataset.btuse.split('/').map(Number) }; S.settings.bt = o; await putSettings(); toast(`${CLS_AD[a.type]} için eşik ${b.dataset.btuse.replace('/', ' / ')} oldu.`); render(); });

// Toplu test: BIST'in piyasa değeri en büyük 100 hissesi
let bulkRes = null, bulkBusy = false;
async function runBulk() {
  if (bulkBusy || !DESK) return; const R = S.radar?.rows; if (!R) { toast('Önce fırsat radarı verisi gelmeli (tam güncelleme).'); return; }
  const syms = Object.values(R).filter(r => r.mc > 0).sort((x, y) => y.mc - x.mc).slice(0, 100).map(r => r.k);
  bulkBusy = true; $('#btBulk').innerHTML = `<p class="sm">Fiyatlar alınıyor (${syms.length} hisse, ilk seferde 1–2 dakika)…</p>`;
  const data = await window.pusula.bulkPrices(syms).catch(() => null); if (!data) { bulkBusy = false; $('#btBulk').innerHTML = '<p class="dn sm">Fiyatlar alınamadı.</p>'; return; }
  const o = btOpt(), out = []; let i = 0;
  for (const s of syms) {
    const px = data[s]; if (!px || px.length < 400) continue;
    try {
      const t = C.technical(px), base = C.proTest(px, t.series, { cost: o.cost, inT: 20, outT: -20, from: 30 }), fl = C.proTest(px, t.series, { cost: o.cost, inT: 20, outT: -20, from: 30, flt: true });
      out.push({ s, sek: R[s]?.sek || '', base, fl });
    } catch (e) { }
    if (++i % 10 === 0) { $('#btBulk').innerHTML = `<p class="sm">Test ediliyor: ${i}/${syms.length}</p>`; await new Promise(r => setTimeout(r, 0)); }
  }
  bulkRes = { at: new Date().toISOString(), out, cost: o.cost }; bulkBusy = false; rBulk();
}
function rBulk() {
  const b = $('#btBulk'); if (!b) return; if (!bulkRes) { b.innerHTML = '<p class="sm mut" style="margin:0">Aynı al/sat kuralını BIST\'in en büyük 100 hissesinde son 5 yıl üzerinde dener; sinyalin hangi hisse ve sektörlerde işe yaradığını gösterir.</p>'; return; }
  const L = bulkRes.out, med = a => { const v = a.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : null; };
  const win = (k, sel) => L.filter(x => sel(x)[k] != null).length ? L.filter(x => (sel(x).S[k] ?? -9) > (sel(x).B[k] ?? -9)).length / L.length : null;
  const sum = (sel, nm) => `<tr><td>${nm}</td><td class="n">%${fmt((L.filter(x => (sel(x).S.sharpe ?? -9) > (sel(x).B.sharpe ?? -9)).length / L.length) * 100, 0)}</td><td class="n">%${fmt((L.filter(x => (sel(x).S.cagr ?? -9) > (sel(x).B.cagr ?? -9)).length / L.length) * 100, 0)}</td><td class="n">${fmt(med(L.map(x => sel(x).S.sharpe)), 2)} / ${fmt(med(L.map(x => sel(x).B.sharpe)), 2)}</td><td class="n">${fpct(med(L.map(x => sel(x).S.mdd)))} / ${fpct(med(L.map(x => sel(x).B.mdd)))}</td><td class="n">${L.filter(x => sel(x).wf).length ? '%' + fmt(L.filter(x => sel(x).wf && (sel(x).wf.S.sharpe ?? -9) > (sel(x).wf.B.sharpe ?? -9)).length / L.filter(x => sel(x).wf).length * 100, 0) : '—'}</td></tr>`;
  const bySek = {}; L.forEach(x => (bySek[x.sek] = bySek[x.sek] || []).push(x));
  const vol = L.map(x => x.base.B.vol).sort((p, q) => p - q), v1 = vol[Math.floor(vol.length / 3)], v2 = vol[Math.floor(vol.length * 2 / 3)];
  const vb = [['Düşük oynaklık', x => x.base.B.vol <= v1], ['Orta', x => x.base.B.vol > v1 && x.base.B.vol <= v2], ['Yüksek oynaklık', x => x.base.B.vol > v2]];
  b.innerHTML = `<p class="sm" style="margin-top:0">${L.length} hisse test edildi · işlem başı maliyet %${fmt(bulkRes.cost, 2)} · ${esc(new Date(bulkRes.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))}</p>
    <div class="scroll"><table><thead><tr><th>Kural</th><th class="n">Sharpe'ta al-tutu geçen</th><th class="n">Getiride geçen</th><th class="n">Medyan Sharpe (sinyal / al-tut)</th><th class="n">Medyan en büyük düşüş</th><th class="n">Görülmemiş dönemde geçen</th></tr></thead><tbody>${sum(x => x.base, '+20 / −20')}${sum(x => x.fl, '+20 / −20 ve trend filtresi')}</tbody></table></div>
    <div class="grid g2" style="margin-top:16px"><div><h3 style="font-size:15px">Oynaklığa göre (Sharpe'ta al-tutu geçen oran)</h3><div class="lv">${vb.map(([n, f]) => { const g = L.filter(f); return `<span>${n} (${g.length})</span><span>%${fmt(g.filter(x => (x.base.S.sharpe ?? -9) > (x.base.B.sharpe ?? -9)).length / (g.length || 1) * 100, 0)} · filtreli %${fmt(g.filter(x => (x.fl.S.sharpe ?? -9) > (x.fl.B.sharpe ?? -9)).length / (g.length || 1) * 100, 0)}</span>`; }).join('')}</div></div>
      <div><h3 style="font-size:15px">Sektöre göre</h3><div class="lv">${Object.entries(bySek).filter(([, g]) => g.length >= 3).sort((p, q) => q[1].length - p[1].length).slice(0, 10).map(([k, g]) => `<span>${esc(k || '—')} (${g.length})</span><span>%${fmt(g.filter(x => (x.base.S.sharpe ?? -9) > (x.base.B.sharpe ?? -9)).length / g.length * 100, 0)}</span>`).join('')}</div></div></div>
    <details style="margin-top:12px"><summary class="sm">Hisse hisse sonuçlar</summary><div class="scroll"><table><thead><tr><th>Hisse</th><th>Sektör</th><th class="n">Sinyal yıllık</th><th class="n">Al-tut yıllık</th><th class="n">Sharpe S/A</th><th class="n">İşlem</th></tr></thead><tbody>${L.slice().sort((p, q) => ((q.base.S.sharpe ?? -9) - (q.base.B.sharpe ?? -9)) - ((p.base.S.sharpe ?? -9) - (p.base.B.sharpe ?? -9))).map(x => `<tr><td><b>${esc(x.s)}</b></td><td class="xs">${esc(x.sek)}</td><td class="n ${cls(x.base.S.cagr)}">${fpct(x.base.S.cagr)}</td><td class="n ${cls(x.base.B.cagr)}">${fpct(x.base.B.cagr)}</td><td class="n">${fmt(x.base.S.sharpe, 2)} / ${fmt(x.base.B.sharpe, 2)}</td><td class="n">${x.base.T.n}</td></tr>`).join('')}</tbody></table></div></details>
    <p class="xs mut" style="margin:8px 0 0">Hayatta kalma yanılgısı var: bugün BIST'in en büyükleri olan hisseler test ediliyor, geçmişte düşüp küçülenler listede yok; bu al-tut sonuçlarını olduğundan iyi gösterir.</p>`;
}
function rSintest() { const b = $('#btBulk'); if (!b) return; if (!b.dataset.init) { b.dataset.init = 1; } rBulk(); }
document.addEventListener('click', e => { if (e.target.closest('[data-bulk]')) runBulk(); });

/* ================= Değerleme ve adil değer (hisse) ================= */
const VAL_AD = { pe_hist: 'Kendi 5 yıllık F/K medyanı', pb_hist: 'Kendi 5 yıllık PD/DD medyanı', ev_hist: 'Kendi 5 yıllık FD/FAVÖK medyanı', pe_sec: 'Sektör F/K medyanı', pb_sec: 'Sektör PD/DD medyanı', pb_just: 'Kârlılığa göre hak edilen PD/DD', dcf: 'İndirgenmiş nakit akışı (basit)', graham: 'Graham formülü', analyst: 'Analist hedef ortalaması' };
function valOf(a) {
  const v = { ...a, last: lastOf(a).v }, o = S.settings.val || {}, sk = sektorOf(a), y = a.ins?.y, i = a.ins?.i;
  const target = i?.hedef > 0 && y?.mean > 0 ? (i.hedef + y.mean) / 2 : i?.hedef > 0 ? i.hedef : y?.mean > 0 && y?.n >= 2 ? y.mean : null;
  // BIST şirketleri 2023'ten beri enflasyona göre düzeltilmiş (TMS 29) tablolar yayımlıyor: özkaynak kârlılığı zaten reel. Yabancılarda ~%3 enflasyon düşülür.
  try { return C.fairValue(v, { sk, inf: isBist(a) ? 0 : .03, rReal: o.r ?? 12, gReal: o.g ?? 2, target }); } catch (e) { return null; }
}
function bandBar(st, fmtv) {
  if (!st) return '<span class="mut">—</span>';
  const lo = st.min, hi = st.max, X = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo || 1) * 100));
  return `<div style="position:relative;height:14px;background:var(--soft);border-radius:7px;min-width:140px" title="en düşük ${fmtv(st.min)} · çeyrekler ${fmtv(st.q1)} – ${fmtv(st.q3)} · en yüksek ${fmtv(st.max)}"><div style="position:absolute;left:${X(st.q1)}%;width:${X(st.q3) - X(st.q1)}%;top:3px;bottom:3px;background:color-mix(in srgb,var(--blue) 25%,transparent);border-radius:4px"></div><div style="position:absolute;left:${X(st.med)}%;top:1px;bottom:1px;width:2px;background:var(--blue)"></div>${st.cur != null ? `<div style="position:absolute;left:calc(${X(st.cur)}% - 5px);top:2px;width:10px;height:10px;border-radius:50%;background:var(--ink);border:2px solid var(--card)"></div>` : ''}</div>`;
}
function valCard(a) {
  if (a.type !== 'hisse') return '';
  const V = valOf(a); if (!V) return '';
  const o = S.settings.val || {}, P = V.P, H = V.H, cp = V.cp, x = n => fmt(n, n >= 100 ? 0 : 2);
  const lbl = V.mos == null ? '' : V.mos > .2 ? '<span class="tag up">ucuz görünüyor</span>' : V.mos < -.15 ? '<span class="tag dn">pahalı görünüyor</span>' : '<span class="tag">makul aralıkta</span>';
  const mrow = (k, st, f) => `<tr><td>${k}</td><td class="n"><b>${st && st.cur != null ? f(st.cur) : '—'}</b></td><td class="n">${st ? f(st.med) : '—'}</td><td>${bandBar(st, f)}</td><td class="n">${st && st.rank != null ? `%${fmt(st.rank * 100, 0)}` : '—'}</td></tr>`;
  const fx1 = v => fmt(v, 1) + 'x', fx2 = v => fmt(v, 2) + 'x';
  const asum = m => m.k === 'pb_just' ? `${isBist(a) ? 'özkaynak kârlılığı (enflasyona göre düzeltilmiş tablolar)' : 'reel özkaynak kârlılığı'} %${fmt(m.a.roeR * 100, 1)}, iskonto %${o.r ?? 12}, büyüme %${o.g ?? 2} → ${fmt(m.a.pbj, 2)}x` : m.k === 'pe_hist' || m.k === 'pe_sec' ? `${fmt(m.a.m, 1)}x × hisse başı kâr ${fmt(m.a.e, 2)}` : m.k === 'pb_hist' || m.k === 'pb_sec' ? `${fmt(m.a.m, 2)}x × hisse başı özkaynak ${fmt(V.bvps, 2)}` : m.k === 'ev_hist' ? `${fmt(m.a.m, 1)}x × FAVÖK − net borç` : m.k === 'pb_just' ? `reel ÖK kârlılığı %${fmt(m.a.roeR * 100, 1)}, iskonto %${o.r ?? 12}, büyüme %${o.g ?? 2} → ${fmt(m.a.pbj, 2)}x` : m.k === 'dcf' ? `serbest nakit akışı ${fmt(m.a.fcf / 1e6, 0)} mn, 5 yıl reel %4, sonra %${o.g ?? 2}` : m.k === 'graham' ? '√(22,5 × kâr × özkaynak); düşük enflasyon için tasarlanmıştır' : 'İş Yatırım ve Yahoo analist hedefleri';
  const core = cp && Math.abs(cp.oneShare || 0) > .25 ? `<div class="note" style="margin-top:14px"><b>Tek seferlik / faaliyet dışı etki:</b> son 12 ayın vergi öncesi kârının %${fmt(Math.abs(cp.oneShare) * 100, 0)}'i diğer faaliyet, yatırım faaliyeti ve diğer kalemlerden geliyor (${fmt(cp.one / 1e6, 0)} mn TL). Bunlar çıkarılıp %25 vergiyle normalleştirilince çekirdek net kâr <b>${fmt(cp.coreNi / 1e6, 0)} mn TL</b> (raporlanan ${fmt(cp.ni / 1e6, 0)} mn). ${cp.coreNi <= 0 ? `<b class="dn">Esas faaliyet bu kalemler olmadan zarar ediyor</b>; kârın tamamı faaliyet dışı/diğer kalemlerden. Adil değerde raporlanan kâr kullanıldı, bu yüzden kâra dayalı yöntemleri temkinli oku.` : cp.coreNi < cp.ni ? `F/K buna göre ${fmt(P / V.coreEps, 1)}x (raporlanana göre ${V.eps > 0 ? fmt(P / V.eps, 1) + 'x' : '—'}); adil değer hesabında çekirdek kâr kullanıldı.` : 'Çekirdek kâr raporlanandan yüksek: faaliyet dışı kalemler kârı aşağı çekmiş.'}<br><span class="xs">Dağılım: diğer faaliyet gelir/gideri ${fmt(cp.oth / 1e6, 0)} mn · yatırım faaliyeti ${fmt(cp.invA / 1e6, 0)} mn · vergi öncesi diğer (parasal kazanç dahil olabilir) ${fmt(cp.oth2 / 1e6, 0)} mn${cp.dtax ? ` · ertelenmiş vergi ${fmt(cp.dtax / 1e6, 0)} mn` : ''}</span><br><span class="xs mut">Diğer faaliyet gelirleri kur farkı gibi tekrarlayan kalemler de içerebilir; dipnotlara bakmak gerekir.</span></div>` : cp ? `<p class="xs mut" style="margin:10px 0 0">Kârın büyük kısmı esas faaliyetten geliyor (faaliyet dışı kalemlerin payı %${fmt(Math.abs(cp.oneShare || 0) * 100, 0)}).</p>` : '';
  const br = V.bank ? C.bankRatios({ ...a }) : null;
  const bankH = br ? `<h3 style="margin-top:18px">Banka oranları</h3><div class="lv">${[['Net faiz marjı (yaklaşık)', br.nim, 'Net faiz geliri / ortalama aktif'], ['Gider / gelir', br.ci, 'Faaliyet giderleri / faaliyet gelirleri; düşük olması iyi'], ['Karşılık / gelir', br.provInc, 'Kredi karşılıkları / faaliyet gelirleri; yükselmesi aktif kalitesinin bozulduğunu gösterebilir'], ['Özkaynak kârlılığı', br.roe], ['Aktif kârlılığı', br.roa], ['Özkaynak / aktif', br.eqTa], ['Mevduat / aktif', br.depTa], ['Net faiz geliri büyümesi', br.niiG], ['Komisyon büyümesi', br.feeG], ['Parasal pozisyonun kâra etkisi', br.monShare, 'Enflasyon muhasebesinden gelen net parasal pozisyon kâr/zararının vergi öncesi kâra oranı']].filter(r => r[1] != null && isFinite(r[1])).map(([l, v, h]) => `<span>${l}${h ? ` <span class="hap" tabindex="0" title="${esc(h)}">?</span>` : ''}</span><span>${l.includes('büyüme') ? fpct(v) : '%' + fmt(v * 100, 1)}</span>`).join('')}</div>` : '';
  return `<div class="card" style="margin-top:24px"><h3>Değerleme ve adil değer ${lbl}</h3>
    ${V.few ? '<p class="sm mut">Adil değer için yeterli veri yok (en az iki yöntem gerekir: mali tablo geçmişi, sektör verisi ya da analist hedefi).</p>' : `<div class="row" style="gap:28px;flex-wrap:wrap;align-items:baseline"><div><span class="sm mut">Adil değer (ağırlıklı medyan)</span><br><b style="font-size:26px">${x(V.fv)} TL</b> <span class="sm mut">aralık ${x(V.lo)} – ${x(V.hi)}</span></div><div><span class="sm mut">Bugünkü fiyat</span><br><b style="font-size:20px">${x(P)}</b></div><div><span class="sm mut">Güvenlik marjı</span><br><b style="font-size:20px" class="${cls(V.mos)}">${fpct(V.mos)}</b></div></div>
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Yöntem</th><th class="n">Değer</th><th class="n">Bugüne göre</th><th>Varsayım</th></tr></thead><tbody>${V.M.slice().sort((p, q) => q.w - p.w).map(m => `<tr><td>${esc(VAL_AD[m.k] || m.k)}${m.w < .7 ? ' <span class="xs mut">(düşük ağırlık)</span>' : ''}</td><td class="n"><b>${x(m.v)}</b></td><td class="n ${cls(m.v / P - 1)}">${fpct(m.v / P - 1)}</td><td class="xs">${esc(asum(m))}</td></tr>`).join('')}</tbody></table></div>`}
    ${H && (H.pe || H.pb || H.ev) ? `<h3 style="margin-top:18px">Kendi geçmişine göre (son ${H.pe?.from ? Math.round(dayDiff(H.pe.from, today()) / 365) || 1 : 5} yıl)</h3><div class="scroll"><table><thead><tr><th>Çarpan</th><th class="n">Bugün</th><th class="n">Medyan</th><th>Aralık <span class="hap" tabindex="0" title="Gri: en düşük–en yüksek; mavi bant: orta %50; mavi çizgi: medyan; siyah nokta: bugün">?</span></th><th class="n">Yüzdelik <span class="hap" tabindex="0" title="Geçmiş günlerin yüzde kaçında çarpan bugünkünden düşüktü. %20 altı tarihsel olarak ucuz, %80 üstü pahalı bölge.">?</span></th></tr></thead><tbody>${mrow('F/K', H.pe, fx1)}${mrow('PD/DD', H.pb, fx2)}${V.bank ? '' : mrow('FD/FAVÖK', H.ev, fx1)}</tbody></table></div>
      ${H.ser.pe.length > 30 ? `<div style="margin-top:10px">${multiLine([{ n: 'F/K', c: 'var(--ink)', pts: H.ser.pe }, { n: 'medyan', c: 'var(--blue)', dash: 1, pts: [[H.ser.pe[0][0], H.pe.med], [H.ser.pe[H.ser.pe.length - 1][0], H.pe.med]] }], { h: 170, label: 'F/K geçmişi' })}</div>` : ''}` : ''}
    ${core}${bankH}
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:14px"><div><label for="valR">Reel iskonto oranı %</label><input id="valR" data-val="r" inputmode="decimal" style="width:90px" value="${esc(String(o.r ?? 12))}"></div><div><label for="valG">Uzun vade reel büyüme %</label><input id="valG" data-val="g" inputmode="decimal" style="width:90px" value="${esc(String(o.g ?? 2))}"></div><span class="xs mut" style="max-width:520px">Tarihsel çarpanlar bugünkü pay adedi ve bölünmeye göre düzeltilmiş fiyatlarla hesaplanır; 2023 sonrası enflasyon muhasebesi geçmiş yıllarla karşılaştırmayı bozabilir. Kurallara dayalı tahmindir, yatırım tavsiyesi değildir.</span></div></div>`;
}
document.addEventListener('change', async e => { const i = e.target.closest('[data-val]'); if (!i) return; const v = C.num(i.value); if (!(v >= 0 && v < 50)) return; S.settings.val = { ...(S.settings.val || {}), [i.dataset.val]: v }; await putSettings(); render(); });

/* ================= Ana sayfa: anlık tahmini değer ve dağılım grafikleri ================= */
// Her varlık için Yahoo sembolü: değeri, kayıtlı son fiyatın tarihinden bugüne oranla güncellenir
function liveSym(a) {
  if (a.type === 'hisse') return a.mkt === 'US' ? { y: a.src || a.sym, fx: true } : a.noAuto ? null : { y: (a.src || a.sym + '.IS'), fx: false };
  if (a.type === 'coin') { const b = coinB(a.sym); return { y: b === 'UNI' ? 'UNI7083-USD' : b + '-USD', fx: true }; }
  if (a.type === 'emtia') { if (a.src) return { y: a.src, fx: !/\.IS$|TRY/.test(a.src) }; const s = (a.sym + ' ' + (a.name || '')).toUpperCase(); return /GÜMÜŞ|GUMUS|XAG|SILVER/.test(s) ? { y: 'SI=F', fx: true } : GOLD_SET.has(trKey(a.sym)) || /ALTIN|XAU|GOLD/.test(s) ? { y: 'GC=F', fx: true } : null; }
  return null;
}
// Fiyat alarmı: üst/alt eşik ve günlük % hareket. Telefonda uygulama kapalıyken de arka planda (~15 dk) kontrol edilir.
function alarmCard(a) {
  if (!DESK) return ''; const A = (S.settings.alarms || {})[a.sym] || {}, ls = liveSym(a), on = A.hi > 0 || A.lo > 0 || A.pct > 0, last = lastOf(a).v;
  return `<div class="card" style="margin-top:18px" data-alarm="${esc(a.sym)}"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">🔔 Fiyat alarmı</h3>${on ? '<span class="sm up"><b>Açık</b></span>' : '<span class="sm mut">Kapalı</span>'}</div>
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:10px">
      <label class="sm" style="display:grid;gap:4px">Üstüne çıkarsa<input type="number" step="any" inputmode="decimal" data-al="hi" value="${A.hi || ''}" placeholder="${last ? fmt(last * 1.1, 2) : ''}" style="max-width:150px"></label>
      <label class="sm" style="display:grid;gap:4px">Altına inerse<input type="number" step="any" inputmode="decimal" data-al="lo" value="${A.lo || ''}" placeholder="${last ? fmt(last * .9, 2) : ''}" style="max-width:150px"></label>
      <label class="sm" style="display:grid;gap:4px">Günlük hareket ≥ %<input type="number" step="any" inputmode="decimal" data-al="pct" value="${A.pct || ''}" placeholder="5" style="max-width:110px"></label>
    </div>
    <div class="row" style="gap:8px;margin-top:10px"><button type="button" class="sm" data-alsave>Kaydet</button>${on ? '<button type="button" class="ghost sm" data-aldel>Alarmı kaldır</button>' : ''}</div>
    <p class="xs mut" style="margin:8px 0 0">Son fiyat ${last ? fp(last) : '—'}. ${ls ? (ANDROID ? 'Uygulama kapalıyken de yaklaşık 15 dakikada bir canlı fiyatla kontrol edilir; her alarm günde bir kez bildirilir.' : 'Program açıkken 5 dakikada bir canlı fiyatla kontrol edilir; her alarm günde bir kez bildirilir.') : 'Bu varlığın canlı fiyatı yok; alarm günlük fiyat güncellemesinde kontrol edilir.'}</p></div>`;
}
document.addEventListener('click', async e => {
  const c = e.target.closest('[data-alarm]'); if (!c) return; const sym = c.dataset.alarm;
  if (e.target.closest('[data-alsave]') || e.target.closest('[data-aldel]')) {
    const al = S.settings.alarms = { ...(S.settings.alarms || {}) };
    if (e.target.closest('[data-aldel]')) delete al[sym];
    else { const v = k => { const x = parseFloat(String(c.querySelector(`[data-al="${k}"]`).value).replace(',', '.')); return x > 0 ? x : 0; }; const o = { hi: v('hi'), lo: v('lo'), pct: v('pct') }; if (!(o.hi || o.lo || o.pct)) return toast('En az bir eşik gir.'); if (o.hi && o.lo && o.lo >= o.hi) return toast('Alt eşik üst eşikten küçük olmalı.'); al[sym] = o; if (ANDROID) window.pusula.bgPerm(); }
    await putSettings(); toast(al[sym] ? 'Alarm kaydedildi.' : 'Alarm kaldırıldı.'); bgSync(true); if (selA) renderNow();
  }
});
// Ön planda alarm kontrolü (masaüstü ve telefon açıkken): anlık değer satırlarından
function alarmFg(rows) {
  const al = S.settings.alarms || {}; if (!Object.keys(al).length) return; let F = {}; try { F = JSON.parse(localStorage.getItem('alarmGun') || '{}'); } catch (e) { } const td = today();
  for (const r of rows || []) { const A = al[r.sym], a = S.assets[r.sym]; if (!A || !a || r.r == null) continue; const v = lastOf(a).v * (1 + r.r);
    for (const [k, ok, msg] of [['hi', A.hi > 0 && v >= A.hi, `${fp(A.hi)} üstüne çıktı`], ['lo', A.lo > 0 && v <= A.lo, `${fp(A.lo)} altına indi`]]) if (ok && F[r.sym + ':' + k] !== td) { F[r.sym + ':' + k] = td; pushNotif(`Fiyat alarmı: ${r.sym}`, `${r.sym} ${msg}. Tahmini fiyat ${fp(v)}.`); }
  }
  try { localStorage.setItem('alarmGun', JSON.stringify(F)); } catch (e) { }
}
// Telefonda arka plan görevine portföy özeti, alarmlar ve takip edilen BIST hisseleri gönderilir
var bgAt = 0;
async function bgSync(force) {
  if (!ANDROID || !window.pusula.bgConfig) return; if (!force && Date.now() - bgAt < 10 * 60e3) return; bgAt = Date.now();
  try {
    const P = portfolio(), al = S.settings.alarms || {}, syms = new Set([...P.pos.filter(p => p.qty > 0).map(p => p.sym), ...Object.keys(al)]), ys = new Set(['USDTRY=X']), L = [];
    for (const sym of syms) { const a = S.assets[sym]; if (!a) continue; const ls = liveSym(a); if (ls) ys.add(ls.y); L.push({ a, ls }); }
    const H = await window.pusula.histCloses([...ys]).catch(() => ({})) || {}, at = (ser, d) => { let v = null; for (const r of ser || []) { if (r[0] > d) break; v = r[1]; } return v; };
    const items = L.map(({ a, ls }) => { const lo = lastOf(a), p = P.pos.find(x => x.sym === a.sym); return { sym: a.sym, name: (a.name || a.sym).slice(0, 40), type: a.type, qty: p ? p.qty : 0, val: p ? p.value : 0, last: lo.v || null, y: ls ? ls.y : null, fx: !!(ls && ls.fx), ref: ls ? at(H[ls.y], lo.d) : null, fxRef: ls && ls.fx ? at(H['USDTRY=X'], lo.d) : null, alarm: al[a.sym] || null, cur: a.mkt === 'US' ? ' ' + (a.cur || 'USD') : ' TL' }; });
    const kap = Object.values(S.assets).filter(a => a.type === 'hisse' && a.mkt !== 'US').map(a => a.sym);
    const cfg = { v: 1, at: Date.now(), tz: -new Date().getTimezoneOffset(), items, kap, kapOn: S.settings.newsNotif !== 0, imp: NEWS_RULES.map(r => r[0].source).join('|'), risk: 'konkordato|iflas|yakın izleme|tedbir|brüt takas|tek fiyat|işlem yasağı|soruşturma|gözaltı|tutukla|suç duyurusu|kayyum|kayyım|haciz|temerrüt|borca batık|manipülasyon|aklama|masak|el konul|dolandırıcılık|vurgun', daily: S.settings.dailySum !== false, dailyAt: S.settings.dailyAt || '19:30' };
    await window.pusula.bgConfig(cfg);
  } catch (e) { console.log('bgSync hatası ' + e.message); }
}

// Bildirim merkezi: sol üstteki zil; tüm bildirimler (alarm, önemli gelişme, sinyal, eşitleme, arka plan) yeniden eskiye
var NB = null, APPV = ''; if (window.pusula && window.pusula.version) window.pusula.version().then(v => { APPV = v || ''; }).catch(() => { });
function nbLoad() { if (NB) return NB; try { NB = JSON.parse(localStorage.getItem('bildirimMerkezi') || '[]'); } catch (e) { NB = []; } return NB; }
function nbSave() { try { localStorage.setItem('bildirimMerkezi', JSON.stringify(NB.slice(0, 150))); } catch (e) { } nbBadge(); }
function nbAdd(o) { nbLoad(); const id = o.id || (o.title + '|' + o.body).slice(0, 160); if (NB.some(x => x.id === id)) return false; NB.unshift({ id, at: o.at || Date.now(), title: o.title, body: o.body || '', sym: o.sym || null, read: false }); NB.sort((a, b) => b.at - a.at); nbSave(); return true; }
function pushNotif(title, body, sym, silent) { const fresh = nbAdd({ title, body, sym }); if (fresh && !silent && DESK) window.pusula.notify(title, body, sym); if ($('#bellPanel') && !$('#bellPanel').hidden) nbRender(); }
function nbBadge() { const n = nbLoad().filter(x => !x.read).length, b = $('#bellN'); if (!b) return; b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }
function nbRender() {
  const p = $('#bellPanel'); if (!p) return; const L = nbLoad().slice(0, 60);
  p.innerHTML = (L.length ? L.map((x, i) => `<a class="bi${x.read ? '' : ' new'}" data-nbi="${i}"><b>${esc(x.title)}</b>${x.body ? `<span>${esc(String(x.body).slice(0, 220))}</span>` : ''}<i>${new Date(x.at).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${x.sym ? ' · ' + esc(x.sym) : ''}</i></a>`).join('') : '<p class="sm mut" style="margin:10px 14px">Henüz bildirim yok. Fiyat alarmları, önemli gelişmeler, sinyal değişiklikleri ve eşitleme haberleri burada listelenir.</p>')
    + (L.length ? '<div class="row" style="justify-content:space-between;padding:8px 14px 4px"><button type="button" class="ghost sm" data-nbclr>Tümünü temizle</button><button type="button" class="ghost sm" data-nbx>Kapat</button></div>' : '')
    + (DESK ? `<div class="nbv"><span id="nbVer">Sürüm ${esc(APPV || '')}</span><button type="button" class="ghost sm" data-nbchk>Güncellemeleri denetle</button></div>` : '');
}
document.addEventListener('click', e => {
  const bell = e.target.closest('#bell'), p = $('#bellPanel'); if (!p) return;
  if (bell) { const open = p.hidden; p.hidden = !open; bell.setAttribute('aria-expanded', open); if (open) { nbRender(); setTimeout(() => { nbLoad().forEach(x => x.read = true); nbSave(); }, 1500); if (ANDROID && window.pusula.bgLog) bgPull().then(() => !p.hidden && nbRender()); } return; }
  if (e.target.closest('[data-nbx]')) { p.hidden = true; return; }
  const ck = e.target.closest('[data-nbchk]'); if (ck) { ck.disabled = true; ck.textContent = 'Denetleniyor…'; window.pusula.updateCheck().then(r => { const v = $('#nbVer'); r = r || {}; if (r.state === 'error') { v.innerHTML = `<span class="dn">Denetlenemedi: ${esc(r.message || '')}</span>`; ck.textContent = 'Tekrar dene'; ck.disabled = false; return; } if (r.version && r.current && r.version !== r.current) { v.innerHTML = `<b>Yeni sürüm ${esc(r.version)}</b>${r.state === 'ask' ? ' · mobil veride sorar' : ''}`; ck.textContent = ANDROID ? (r.state === 'ready' ? 'Kur' : 'İndir ve kur') : 'İndiriliyor…'; ck.disabled = !ANDROID; ck.removeAttribute('data-nbchk'); if (ANDROID) ck.onclick = () => { ck.disabled = true; ck.textContent = 'İndiriliyor…'; window.pusula.updateInstall(); }; } else { v.innerHTML = `Sürüm ${esc(r.current || APPV || '')} · <b class="up">güncel</b>`; ck.textContent = 'Güncel'; } }).catch(err => { ck.disabled = false; ck.textContent = 'Tekrar dene'; }); return; }
  if (e.target.closest('[data-nbclr]')) { NB = []; nbSave(); nbRender(); return; }
  const it = e.target.closest('[data-nbi]'); if (it) { const x = nbLoad()[+it.dataset.nbi]; p.hidden = true; if (x && x.sym && S.assets[x.sym] && window.pusulaGo) window.pusulaGo(x.sym); return; }
  if (!p.hidden && !e.target.closest('#bellPanel')) p.hidden = true;
});
// Telefonda arka plan görevinin gönderdiği bildirimleri listeye al
async function bgPull() { try { const r = await window.pusula.bgLog(); for (const x of (r && r.log) || []) nbAdd({ id: 'bg' + x.id, at: x.at, title: x.title, body: x.body, sym: x.sym }); } catch (e) { } }
setTimeout(() => { nbBadge(); if (ANDROID && window.pusula && window.pusula.bgLog) bgPull(); }, 1500);

// ---------- Telefon: 5'li alt menü, "Daha" sayfası, Varlıklar listesi ----------
const NAVI = { ana: '<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>', varliklar: '<path d="M4 6h16M4 12h16M4 18h10"/>', piyasa: '<path d="M3 17l5-6 4 3 6-8 3 3"/>', plan: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8l6 3"/>', daha: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>' };
function androidNav() {
  if (!ANDROID) return; const n = $('#nav'); if (!n || n.dataset.mob) return; n.dataset.mob = 1;
  const it = (h, t, l) => `<a href="#${h}" data-t="${t}"><svg class="ni" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAVI[t]}</svg>${l}</a>`;
  n.innerHTML = it('ana', 'ana', 'Ana sayfa') + it('varliklar', 'varliklar', 'Varlıklar') + it('emtia', 'piyasa', 'Piyasa') + it('plan', 'plan', 'Plan') + `<a href="#daha" data-t="daha" id="dahaBtn"><svg class="ni" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${NAVI.daha}</svg>Daha</a>`;
  const sh = document.createElement('div'); sh.id = 'dahaSheet'; sh.hidden = true; sh.innerHTML = `<div class="dsh" role="dialog" aria-label="Diğer sayfalar"><b>Diğer sayfalar</b>${[['asistan', 'Asistan (yapay zekâ)'], ['fonlar', 'Fonlarım'], ['hisseler', 'Hisselerim'], ['coin', 'Kripto'], ['dolayli', 'Dolaylı portföy'], ['radar', 'Fırsat radarı'], ['makro', 'Türkiye makro'], ['karne', 'Yöntem karnesi'], ['bes', 'Bireysel emeklilik (BES)'], ['incele', 'İncele'], ['veri', 'Ayarlar ve yedek']].map(([h, l]) => `<a href="#${h}">${l}<span aria-hidden="true">›</span></a>`).join('')}</div>`;
  document.body.appendChild(sh);
  document.addEventListener('click', e => {
    if (e.target.closest('#dahaBtn')) { e.preventDefault(); sh.hidden = !sh.hidden; return; }
    if (!sh.hidden && (e.target.closest('#dahaSheet a') || !e.target.closest('.dsh'))) sh.hidden = true;
  });
}
var vlF = 'all', vlS = 'val';
function rVarlik() {
  const P = portfolio(), held = new Map(P.pos.filter(p => p.qty > 0).map(p => [p.sym, p])), q = ($('#vlQ').value || '').trim().toLocaleUpperCase('tr-TR');
  const all = Object.values(S.assets).filter(a => !a.risky).map(a => ({ a, p: held.get(a.sym), s: sig(a) }));
  const cnt = t => all.filter(x => t === 'all' || x.a.type === t).length;
  const nB = besList().length;
  $('#vlF').innerHTML = [['all', 'Tümü'], ['fon', 'Fon'], ['hisse', 'Hisse'], ['emtia', 'Emtia'], ['coin', 'Kripto']].map(([t, l]) => `<button type="button" data-vlf="${t}" class="${vlF === t ? 'on' : ''}">${l} ${cnt(t)}</button>`).join('') + (nB ? `<button type="button" data-vlf="bes" class="${vlF === 'bes' ? 'on' : ''}">BES</button>` : '');
  if (ANDROID) { const so = $('#vlSo') || (() => { const d = document.createElement('div'); d.id = 'vlSo'; d.className = 'vlso'; $('#vlF').after(d); return d; })();
    so.hidden = vlF === 'bes'; so.innerHTML = '<span class="xs mut">Sırala:</span>' + [['val', 'Tutar'], ['gun', 'Bugün'], ['ay', '1 ay'], ['skor', 'Skor']].map(([k, l]) => `<button type="button" data-vls="${k}" class="${vlS === k ? 'on' : ''}">${l}</button>`).join(''); }
  try { rAnaBes(); } catch (e) { console.error(e); } $('#vlList').hidden = vlF === 'bes'; if (vlF === 'bes') { $('#vlSum').hidden = true; return; }
  const dayCh = a => { const px = a.px || [], lo = lastOf(a), pv = px.length > 1 ? px[px.length - 2][4] : null; return lo.v && pv ? lo.v / pv - 1 : -1e9; };
  const SK = { val: x => x.p?.value || 0, gun: x => dayCh(x.a), ay: x => x.s.st?.r1m ?? -1e9, rsi: x => x.s.comb?.t?.rsi ?? -1e9, skor: x => x.s.comb?.score ?? -1e9 };
  const L = all.filter(x => (vlF === 'all' || x.a.type === vlF) && (!q || x.a.sym.includes(q) || String(x.a.name || '').toLocaleUpperCase('tr-TR').includes(q)))
    .sort((x, y) => (vlS !== 'val' ? SK[vlS](y) - SK[vlS](x) : 0) || (!!y.p - !!x.p) || (y.p?.value || 0) - (x.p?.value || 0) || x.a.sym.localeCompare(y.a.sym));
  // Seçili sınıfın özeti: toplam tutar, kâr/zarar, bugünkü değişim ve her varlığın payı (şerit + liste)
  const HP = L.filter(x => x.p && x.p.value > 0), hv = HP.reduce((t, x) => t + x.p.value, 0), colOf = new Map(HP.map((x, i) => [x.a.sym, THEME_COL[i % THEME_COL.length]]));
  { const el = $('#vlSum'), nm = { all: 'Portföy toplamı', fon: 'Fonlar toplamı', hisse: 'Hisseler toplamı', emtia: 'Emtia toplamı', coin: 'Kripto toplamı' }[vlF] || 'Toplam';
    if (!HP.length || q) { el.hidden = true; el.innerHTML = ''; }
    else { const hc = HP.reduce((t, x) => t + (x.p.cost || 0), 0), kz = hv - hc;
      let dTL = 0, dBase = 0; for (const x of HP) { const px = x.a.px || [], lo = lastOf(x.a), pv = px.length > 1 ? px[px.length - 2][4] : null; if (lo.v && pv) { dTL += x.p.qty * (lo.v - pv); dBase += x.p.qty * pv; } }
      el.hidden = false;
      el.innerHTML = `<div class="t">${nm} · ${HP.length} pozisyon</div><div class="v">${fm(hv)}</div>
      <div class="kv"><span>Kâr/zarar <b class="${cls(kz)}">${kz >= 0 ? '+' : '−'}${fm(Math.abs(kz))}</b>${hc > 0 ? ` <span class="${cls(kz)}">(${fpct(kz / hc)})</span>` : ''}</span>${dBase ? `<span>Bugün <b class="${cls(dTL)}">${dTL >= 0 ? '+' : '−'}${fm(Math.abs(dTL))}</b> <span class="${cls(dTL)}">(${fpct(dTL / dBase)})</span></span>` : ''}${vlF !== 'all' && P.value ? `<span>Portföyün <b>%${fmt(hv / P.value * 100, 1)}</b>'i</span>` : ''}<span class="mut">Maliyet ${fm(hc)}</span></div>
      <div class="vlBar" role="img" aria-label="Varlıkların payı">${HP.map(x => `<i style="width:${(x.p.value / hv * 100).toFixed(2)}%;background:${colOf.get(x.a.sym)}" title="${esc(x.a.sym)} %${fmt(x.p.value / hv * 100, 1)}"></i>`).join('')}</div>
      <div class="vlLeg">${HP.map(x => `<a data-go="${esc(x.a.sym)}" href="#analiz"><i style="background:${colOf.get(x.a.sym)}"></i><span><b>${esc(x.a.sym)}</b> <small>%${fmt(x.p.value / hv * 100, 1)}</small></span><b>${fm(x.p.value)}</b></a>`).join('')}</div>`; } }
  const row = ({ a, p, s }) => {
    const px = (a.px || []).slice(-23), lo = lastOf(a), prev = px.length > 1 ? px[px.length - 2][4] : null, d = lo.v && prev ? lo.v / prev - 1 : null;
    let sp = ''; if (px.length > 4) { const v = px.map(r => r[4]), mn = Math.min(...v), mx = Math.max(...v), w = 56, h = 20; sp = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${v.map((y, i) => `${i ? 'L' : 'M'}${(i / (v.length - 1) * w).toFixed(1)} ${(h - 2 - (mx > mn ? (y - mn) / (mx - mn) : .5) * (h - 4)).toFixed(1)}`).join('')}" fill="none" stroke="${v[v.length - 1] >= v[0] ? COL.up : COL.dn}" stroke-width="1.8" stroke-linecap="round"/></svg>`; }
    const lb = s.comb ? s.comb.label : null;
    if (!ANDROID) { const rs = s.comb?.t?.rsi, sc = s.comb?.score;
      return `<a class="vlr" data-go="${esc(a.sym)}" href="#analiz"><span class="vli">${ico(a.type, a.sym)}</span><span class="vln"><b>${esc(a.sym)}</b><small>${esc(a.name || CLS_AD[a.type] || '')}</small></span><span class="vn">${p ? `${fm(p.value)}<small>%${fmt(p.value / (P.value || 1) * 100, 1)} pay</small>` : '<span class="mut">—</span>'}</span><span class="vn"><b>${lo.v ? fp(lo.v) : '—'}</b></span><span class="vn ${cls(d)}">${d != null ? fpct(d) : ''}</span><span class="vls">${sp}</span><span class="vn ${cls(s.st?.r1m)}">${s.st?.r1m != null ? fpct(s.st.r1m) : '—'}</span><span class="vn">${rs != null ? fmt(rs, 0) : '—'}</span><span class="vn">${sc != null ? `<b>${sc > 0 ? '+' : ''}${sc}</b>` : '—'}</span><span class="vlg">${lb ? tagH(lb) : ''}</span></a>`; }
    return `<a class="vlr" data-go="${esc(a.sym)}" href="#analiz"><span class="vli">${ico(a.type, a.sym)}</span><span class="vln"><b>${esc(a.sym)}</b>${p && p.value > 0 && hv ? `<small class="vlv">${fm(p.value)} <em>· %${fmt(p.value / hv * 100, 0)}</em></small><span class="vlw"><i style="width:${(p.value / hv * 100).toFixed(1)}%;background:${colOf.get(a.sym)}"></i></span>` : `<small>${esc(a.name || CLS_AD[a.type] || '')}</small>`}</span><span class="vls">${sp}</span><span class="vlp"><b>${lo.v ? fp(lo.v) : '—'}</b><small class="${cls(d)}">${d != null ? fpct(d) : ''}</small></span><span class="vlg">${lb ? tagH(lb) : ''}</span></a>`;
  };
  const box = $('#vlList'); box.classList.toggle('w', !ANDROID);
  const hd = (k, l) => `<span class="vn${vlS === k ? ' on' : ''}" data-vls="${k}" title="Bu sütuna göre sırala">${l}${vlS === k ? ' ↓' : ''}</span>`;
  const head = ANDROID ? `<div class="vlh"><span></span><span>Varlık</span><span>1 ay</span><span>Fiyat · gün</span><span>Sinyal</span></div>`
    : `<div class="vlh"><span></span><span>Varlık</span>${hd('val', 'Portföyde')}<span class="vn">Son fiyat</span>${hd('gun', 'Gün')}<span class="vls">1 ay grafik</span>${hd('ay', '1 ay')}${hd('rsi', 'RSI')}${hd('skor', 'Skor')}<span style="text-align:right">Sinyal</span></div>`;
  box.innerHTML = L.length ? head + L.map(row).join('') : '<div class="empty">Eşleşen varlık yok.</div>';
}
// Tutarlılık taraması: işlemi olup kaydı olmayan sembolü tek dokunuşla varlık olarak ekle (tür işlemden ya da sembolden tahmin edilir), fiyatı çekilir
document.addEventListener('click', async e => { const m = e.target.closest('[data-mkasset]'); if (!m) return; e.preventDefault(); const k = m.dataset.mkasset, t0 = Object.values(S.txns).find(t => t.sym === k), a = ensureAsset(k, (t0 && t0.type) || guessType(k)); await putAsset(a); toast(`${k} varlık olarak eklendi; fiyatı çekiliyor.`); try { await pRefresh([k]); } catch (x) { } renderNow(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-vlf]'); if (b) { vlF = b.dataset.vlf; rVarlik(); } const h = e.target.closest('[data-vls]'); if (h) { vlS = h.dataset.vls; rVarlik(); } });
document.addEventListener('input', e => { if (e.target.id === 'vlQ') rVarlik(); });
setTimeout(androidNav, 0);
// Masaüstü: geniş ekranda sol menü (başlık, menü ve tema solda; yenile ve zil sağ üstte)
function deskLayout() {
  if (ANDROID || $('#side')) return;
  const side = document.createElement('aside'); side.id = 'side'; side.setAttribute('aria-label', 'Ana menü');
  const h1 = document.querySelector('header .ttl h1'), nav = $('#nav'), thm = $('#thm'), ttl = h1.parentNode, wrap = nav.parentNode, tools = thm.parentNode;
  const foot = document.createElement('div'); foot.className = 'sfoot'; foot.innerHTML = '<span class="xs mut">Görünüm</span>';
  document.body.prepend(side); document.body.classList.add('dk');
  const mq = matchMedia('(min-width: 1000px)');
  const place = () => {
    if (mq.matches) { side.append(h1, nav, foot); foot.append(thm); }
    else { ttl.prepend(h1); wrap.insertBefore(nav, $('#subnav')); tools.prepend(thm); }
  };
  place(); mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place);
}
setTimeout(deskLayout, 0);
// Telefon: varlık sayfasında başparmak hizasında sabit düğmeler
if (ANDROID) setTimeout(() => {
  const b = document.createElement('div'); b.id = 'aAct'; b.innerHTML = '<button type="button" class="ghost" id="aActAl"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0v4l2 3H4l2-3z"/></svg>Alarm kur</button><button type="button" id="aActTx">İşlem ekle</button>'; document.body.appendChild(b);
  b.addEventListener('click', e => {
    if (e.target.closest('#aActAl')) { const c = document.querySelector('[data-alarm]'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); const i = c.querySelector('input'); setTimeout(() => i && i.focus(), 400); } else toast('Bu varlık için alarm kurulamıyor.'); }
    if (e.target.closest('#aActTx')) { const a = S.assets[selA]; if (!a) return; location.hash = CLS_HASH[a.type]; setTimeout(() => { $('#txSym').value = a.sym; $('#txType').value = a.type; const f = $('#txSym').closest('.card') || $('#txSym'); f.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#txQty') && $('#txQty').focus(); }, 300); }
  });
}, 0);
var liveV = null, liveT = null;
async function liveValue() {
  if (!DESK) return null; const P = portfolio(), open = P.pos.filter(p => p.qty > 0 && p.value > 0);
  const L = open.map(p => ({ p, a: S.assets[p.sym] })), syms = new Set(['USDTRY=X']);
  L.forEach(x => { if (!x.a) return; const s = liveSym(x.a); if (s) { x.s = s; syms.add(s.y); } });
  const H = await window.pusula.histCloses([...syms]).catch(() => null); if (!H) return null;
  const at = (ser, d) => { let v = null; for (const r of ser || []) { if (r[0] > d) break; v = r[1]; } return v; }, lastOfS = ser => ser && ser.length ? ser[ser.length - 1] : null, fx = H['USDTRY=X'];
  const rows = [];
  for (const x of L) {
    const base = x.p.value; if (!x.a) { rows.push({ sym: x.p.sym, type: '', base, now: base, r: null, src: 'kayıt yok' }); continue; } const d0 = lastOf(x.a).d || '';
    if (x.a.type === 'fon') { let e = null, t = null; try { const R = await fundEst(x.a); if (R && R.M && R.target > d0) { e = R.M.e; t = R.target; } } catch (er) { } rows.push({ sym: x.p.sym, type: 'fon', base, now: base * (1 + (e || 0)), r: e, src: e != null ? `tahmin (${dtr(t)})` : 'TEFAS fiyatı' }); continue; }
    if (!x.s || !H[x.s.y]) { rows.push({ sym: x.p.sym, type: x.a.type, base, now: base, r: null, src: 'canlı fiyat yok' }); continue; }
    const s = H[x.s.y], p0 = at(s, d0), p1 = lastOfS(s); let r = p0 && p1 ? p1[1] / p0 - 1 : 0;
    if (x.s.fx && fx) { const f0 = at(fx, d0), f1 = lastOfS(fx); if (f0 && f1) r = (1 + r) * (f1[1] / f0) - 1; }
    if (!isFinite(r) || Math.abs(r) > .5) r = 0;
    rows.push({ sym: x.p.sym, type: x.a.type, base, now: base * (1 + r), r, src: p1 ? dtr(p1[0]) : '' });
  }
  const b = rows.reduce((s, x) => s + x.base, 0), n = rows.reduce((s, x) => s + x.now, 0);
  return { at: new Date(), rows, base: b, now: n, d: n - b };
}
// Telefon arka plandayken zamanlayıcılar durur: öne gelince anlık değer 5 dk'dan eskiyse beklemeden yeniden hesaplanır
document.addEventListener('visibilitychange', () => { if (document.hidden || !DESK) return; if (!liveV || Date.now() - liveV.at > 2 * 60e3) { liveV = liveV && { ...liveV, at: 0 }; if (view === 'ana') rLive(); } });
async function rLive() {
  const box = $('#liveBox'); if (!box || !DESK) return;
  if (!liveV || Date.now() - liveV.at > 5 * 60e3) { box.innerHTML = liveV ? box.innerHTML : '<p class="sm mut" style="margin:0">Anlık fiyatlar alınıyor…</p>'; const v = await liveValue().catch(() => null); if (v) { liveV = v; try { alarmFg(v.rows); } catch (e) { } } }
  if (!liveV) { box.innerHTML = '<p class="sm mut" style="margin:0">Anlık fiyat alınamadı.</p>'; return; }
  const V = liveV, byT = {}; V.rows.forEach(x => { const o = byT[x.type] = byT[x.type] || { b: 0, n: 0 }; o.b += x.base; o.n += x.now; });
  const mv = V.rows.filter(x => x.r != null && Math.abs(x.now - x.base) > 1).sort((p, q) => Math.abs(q.now - q.base) - Math.abs(p.now - p.base)).slice(0, 6);
  box.innerHTML = `<div class="row" style="gap:28px;flex-wrap:wrap;align-items:baseline"><div><span class="sm mut">Anlık tahmini değer</span><br><b style="font-size:24px">${fm(V.now)}</b></div><div><span class="sm mut">Kayıtlı son fiyatlara göre</span><br><b style="font-size:20px" class="${cls(V.d)}">${V.d >= 0 ? '+' : '−'}${fm(Math.abs(V.d))} (${fpct(V.base ? V.d / V.base : 0)})</b></div>
    <div class="sm" style="display:flex;flex-wrap:wrap;gap:6px 16px;width:100%">${Object.entries(byT).map(([k, o]) => `<span style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap">${badgeSvg(k, 14)} ${CLS_AD[k] || k} <b class="${cls(o.n - o.b)}">${fpct(o.b ? o.n / o.b - 1 : 0)}</b></span>`).join('')}</div></div>
    ${mv.length ? (ANDROID ? `<div class="mvh">Bugün en çok hareket edenler</div>${mv.slice(0, 4).map(x => { const a = S.assets[x.sym]; return `<a class="vlr mv" data-go="${esc(x.sym)}" href="#analiz"><span class="vli">${ico(x.type, x.sym)}</span><span class="vln"><b>${esc(x.sym)}</b><small>${fm(x.now)}${a && a.name ? ' · ' + esc(a.name) : ''}</small></span><span class="vlp"><b class="${cls(x.r)}">${fpct(x.r)}</b><small class="${cls(x.now - x.base)}">${x.now - x.base >= 0 ? '+' : '−'}${fm(Math.abs(x.now - x.base))}</small></span></a>`; }).join('')}` : `<p class="xs" style="margin:8px 0 0">En çok etkileyen: ${mv.map(x => `<b>${esc(x.sym)}</b> <span class="${cls(x.r)}">${fpct(x.r)}</span>`).join(' · ')}</p>`) : ''}
    <p class="xs mut" style="margin:6px 0 0">${V.at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} itibarıyla Yahoo anlık fiyatları; fonlarda içeriklerine göre tahmin. Kayıtlı değer günlük güncellemede netleşir. 5 dakikada bir yenilenir.</p>`;
  clearTimeout(liveT); liveT = setTimeout(() => { if (view === 'ana' && !document.hidden) rLive(); }, 5 * 60e3 + 1000);
}
function donut(parts, total, label) {
  const R = 70, r = 44, C2 = 90; let a0 = -Math.PI / 2, g = '';
  for (const [, v, c] of parts) { const a1 = a0 + v / total * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, P = (rr, a) => `${(C2 + rr * Math.cos(a)).toFixed(2)} ${(C2 + rr * Math.sin(a)).toFixed(2)}`;
    if (v / total > .9999) g += `<circle cx="${C2}" cy="${C2}" r="${(R + r) / 2}" fill="none" stroke="${c}" stroke-width="${R - r}"/>`; else g += `<path d="M${P(R, a0)}A${R} ${R} 0 ${big} 1 ${P(R, a1)}L${P(r, a1)}A${r} ${r} 0 ${big} 0 ${P(r, a0)}Z" fill="${c}"/>`; a0 = a1; }
  return `<svg viewBox="0 0 180 180" width="170" height="170" role="img" aria-label="${esc(label)}">${g}</svg>`;
}
const THEME_COL = ['#2f6bd8', '#c99a1e', '#1f8a87', '#e8862a', '#8a5cc2', '#c2410c', '#0f766e', '#64748b', '#b91c1c', '#4d7c0f', '#9333ea', '#0369a1', '#a16207', '#be185d'];
function themeParts() {
  const { lt } = lookThroughNow(); if (!lt.total) return null; const g = {};
  for (const r of lt.rows) {
    let k; const s = secOf(r), nm = (r.name || r.key || '').toLocaleLowerCase('tr');
    if (r.cat === 'Altın / kıymetli maden' || r.cat === 'Altın (dolar bazlı)') k = /gümüş|gumus|silver|xag|gmstr|\bslv|sivr|zsilv/.test(nm) ? 'Gümüş' : 'Altın';
    else if (r.cat === 'Kripto') k = 'Kripto';
    else if (r.cat === 'Borçlanma araçları') k = 'Tahvil / borçlanma';
    else if (r.cat === 'Nakit / para piyasası') k = 'Nakit / para piyasası';
    else if (s.eq) { const sec = s.sec || 'Diğer hisse'; k = /savunma|aerospace|defen/i.test((s.ind || '') + ' ' + sec + ' ' + nm) || /^ASELS|^SDTTR|^ONRYT|^PAPIL|^OTKAR/.test(r.key) ? 'Savunma' : /yarı iletken|semicond/i.test((s.ind || '') + (s.th || '')) ? 'Yarı iletken' : /teknoloji|technology|iletişim|communication|yazılım|software|internet/i.test(sec + ' ' + (s.ind || '')) ? 'Teknoloji' : /banka|bank/i.test(sec) ? 'Bankacılık' : /holding/i.test(sec) ? 'Holding' : (s.tr ? sec : 'Yabancı · ' + sec); }
    else if (r.key === 'DIGER') k = 'Diğer / dağılımı bilinmeyen'; else k = r.cat || 'Diğer';
    g[k] = (g[k] || 0) + r.total;
  }
  const cash = cashTL(); if (cash > 0) g['Nakit / mevduat (hesaplar)'] = (g['Nakit / mevduat (hesaplar)'] || 0) + cash;
  const tot = Object.values(g).reduce((a, b) => a + b, 0), E = Object.entries(g).sort((a, b) => b[1] - a[1]);
  const top = E.slice(0, 11), rest = E.slice(11).reduce((s, x) => s + x[1], 0); if (rest > 0) top.push(['Diğer', rest]);
  return { parts: top.map(([k, v], i) => [k, v, THEME_COL[i % THEME_COL.length]]), tot };
}
function rDist() {
  const box = $('#distBox'); if (!box) return; const P = portfolio(), byT = {}; P.pos.filter(p => p.qty > 0).forEach(p => byT[p.type] = (byT[p.type] || 0) + p.value); const cash = cashTL(); if (cash > 0) byT.nakit = cash;
  const ct = Object.values(byT).reduce((a, b) => a + b, 0); if (!ct) { box.innerHTML = ''; return; }
  const cp = Object.entries(byT).sort((a, b) => b[1] - a[1]).map(([k, v]) => [CLS_AD[k] || k, v, ({ fon: '#1f8a87', hisse: '#2f6bd8', emtia: '#c99a1e', coin: '#e8862a', nakit: '#7a8a7e' })[k] || '#64748b']);
  const T = themeParts(), leg = (parts, tot) => `<div class="lgd" style="flex-direction:column;align-items:flex-start;gap:4px">${parts.map(([k, v, c]) => `<span class="sm"><i style="background:${c}"></i>${esc(k)} <b>%${fmt(v / tot * 100, 1)}</b> <span class="mut xs">${fm(v)}</span></span>`).join('')}</div>`;
  box.innerHTML = `<div class="grid g2"><div class="card"><h3>Varlık sınıfları</h3><div class="row" style="gap:18px;align-items:center;flex-wrap:wrap">${donut(cp, ct, 'Varlık sınıfları')}${leg(cp, ct)}</div></div>
    ${T ? `<div class="card"><h3>Gerçekte neye yatırım yapıyorsun? <span class="hap" tabindex="0" title="Fonların içindeki varlıklar dahil (KAP portföy raporları): sektör, tema, altın, gümüş, tahvil ve nakit dağılımı.">?</span></h3><div class="row" style="gap:18px;align-items:center;flex-wrap:wrap">${donut(T.parts, T.tot, 'Tema dağılımı')}${leg(T.parts, T.tot)}</div></div>` : ''}</div>`;
}

/* ================= Önemli gelişmeler: haber, etki ön analizi ve bildirim (kurallara dayalı) ================= */
const NEWS_RULES = [
  [/bedelsiz/i, 'Bedelsiz sermaye artırımı', 0, 'Pay sayısı artar, fiyat aynı oranda bölünür; değer değişmez. Gerçekleşince Hisseler sayfasındaki bedelsiz kontrolünden adetlerini düzelt.'],
  [/bedelli|tahsisli|sermaye art[ıi]r[ıi]m/i, 'Bedelli / tahsisli sermaye artırımı', -1, 'Yeni pay ihracı kısa vadede fiyatı baskılayabilir ve payını sulandırır; rüçhan hakkı kullanmak ek nakit ister.'],
  [/geri al[ıi]m/i, 'Pay geri alımı', 1, 'Şirket kendi payını alıyor: yönetim hisseyi ucuz buluyor sinyali, arz azalır.'],
  [/temett[üu]|kâr pay[ıi]|kar pay[ıi]/i, 'Temettü', 1, 'Nakit getirisi; hak kullanım günü fiyat temettü kadar düşer. Ödemeden sonra Temettüler kartından kaydet.'],
  [/s[öo]zle[şs]me|ihale|sipari[şs]|anla[şs]ma|i[şs] ili[şs]kisi|ihracat/i, 'Yeni iş / sözleşme', 1, 'Gelirleri artırabilir; etkisini anlamak için tutarı yıllık ciroyla karşılaştır.'],
  [/finansal rapor|faaliyet raporu|bilan[çc]o|finansal tablo/i, 'Finansal sonuçlar', 0, 'Yeni mali tablolar geldi: karne, değerleme ve adil değer bir sonraki güncellemede yenilenir; analiz sayfasına bak.'],
  [/pay sat[ıi][şs]|blok sat|ortakl[ıi]k yap[ıi]s|hisse sat/i, 'Ortak / blok satışı', -1, 'Büyük ortağın satışı arz baskısı yaratabilir; satışın fiyatı ve alıcısı önemli.'],
  [/birle[şs]me|devral|sat[ıi]n al|iştirak edin|iştirak al/i, 'Birleşme / satın alma', 0, 'Etkisi ödenen fiyata ve finansmana bağlı; ayrıntıyı oku.'],
  [/yat[ıi]r[ıi]m karar|kapasite|tesis|fabrika/i, 'Yatırım / kapasite', 1, 'Büyüme potansiyeli; nasıl finanse edileceğine dikkat.'],
  [/derecelendirme|kredi notu/i, 'Kredi notu', 0, 'Not artışı borçlanma maliyetini düşürür, düşüş artırır; yönüne bak.'],
  [/fiyat istikrar|kald[ıi]ra[çc]|borçlanma arac[ıi] ihrac|tahvil ihrac|bono ihrac/i, 'Borçlanma', 0, 'Yeni borçlanma: maliyeti ve kullanım amacı önemli.']
];
function exposureMap() {
  const out = {}, P = portfolio(), cash = cashTL(), tot = P.value + Math.max(0, cash); if (!tot) return { out, tot };
  for (const p of P.pos.filter(p => p.qty > 0)) { const k = p.sym; out[k] = out[k] || { d: 0, i: 0, via: [] }; out[k].d += p.value / tot; }
  try { for (const f of P.pos.filter(p => p.qty > 0 && p.type === 'fon')) { const a = S.assets[f.sym]; const lt = C.lookThrough([{ sym: f.sym, value: f.value }], S.assets, LTX()); for (const r of lt.rows) { if (!/^Hisse · Türkiye|^Hisse$/.test(r.cat)) continue; const k = /^TRA/.test(r.key) ? (S.radar?.rows?.[r.key.slice(3, 8)] ? r.key.slice(3, 8) : r.key.slice(3, 7)) : r.key; out[k] = out[k] || { d: 0, i: 0, via: [] }; out[k].i += r.total / tot; out[k].via.push(f.sym); } } } catch (e) { }
  return { out, tot };
}
function newsBrief() {
  const td = today(), E = exposureMap().out, items = [], seenT = new Set(), watch = new Set(Object.values(S.assets).filter(isWatch).map(a => a.sym));
  const rel = sym => { const e = E[sym]; return e ? e.d + e.i : 0; };
  const add = (o) => { const k = (o.sym || '') + '|' + String(o.t).slice(0, 60).toLowerCase(); if (seenT.has(k)) return; seenT.add(k); items.push(o); };
  const analyze = (sym, t, isRiskN) => {
    const rule = isRiskN ? ['', 'Risk / hukuki gelişme', -1, 'Olumsuz bir gelişme: riskli listeye almayı ve pozisyon büyüklüğünü gözden geçirmeyi düşün.'] : NEWS_RULES.find(r => r[0].test(t)) || null;
    const e = E[sym] || { d: 0, i: 0, via: [] }, w = e.d + e.i, a = S.assets[sym], s = a ? sig(a) : null, V = a && a.type === 'hisse' ? (() => { try { return valOf(a); } catch (er) { return null; } })() : null, adv = [];
    if (w > 0) adv.push(`Portföyünün <b>%${fmt(w * 100, 1)}</b>'i${e.i > .0005 ? ` (doğrudan %${fmt(e.d * 100, 1)}, fonlar üzerinden %${fmt(e.i * 100, 1)}: ${[...new Set(e.via)].slice(0, 3).map(esc).join(', ')})` : ''}.`);
    else if (watch.has(sym)) adv.push('Takip listende; portföyünde yok.');
    const dir = rule ? rule[2] : 0;
    if (dir < 0 && w > .05) adv.push('Payın yüksek: pozisyon büyüklüğünü ve stop seviyesini gözden geçir.');
    if (dir > 0 && w > .15) adv.push('Ağırlık zaten yüksek; olumlu habere rağmen ek alım riski artırır.');
    if (dir >= 0 && V && !V.few && V.mos > .2) adv.push(`Değerleme ucuz görünüyor (güvenlik marjı ${fpct(V.mos)}).`);
    if (dir >= 0 && V && !V.few && V.mos < -.15) adv.push(`Fiyat adil değerin üstünde (${fpct(V.mos)}); olumlu haber fiyatlanmış olabilir.`);
    if (s?.comb) adv.push(`Sinyal: ${s.comb.label}.`);
    return { cat: rule ? rule[1] : 'Bildirim', dir, why: rule ? rule[3] : '', adv, w };
  };
  for (const n of (S.news || []).filter(n => n && n.kat === 'kap' && n.d && dayDiff(n.d, td) <= 3)) for (const sym of (n.ilgili || [])) { if (!(rel(sym) > .002 || watch.has(sym))) continue; const r = isRiskTxt(n.t); if (!r && !NEWS_RULES.some(x => x[0].test(n.t))) continue; const A = analyze(sym, n.t, r); add({ id: 'k:' + (n.u || n.t), d: n.d, sym, t: n.t, u: n.u, src: 'KAP', ...A }); }
  for (const [sym, L] of Object.entries(S.risk?.items || {})) { if (!(rel(sym) > .002 || watch.has(sym))) continue; for (const x of L.filter(x => dayDiff(x.d, td) <= 3)) add({ id: 'r:' + sym + x.d + x.t, d: x.d, sym, t: x.t, src: 'KAP risk taraması', ...analyze(sym, x.t, true) }); }
  for (const a of Object.values(S.assets)) { if (!(rel(a.sym) > .01) || !(a.gn || []).length) continue; for (const g of a.gn.filter(g => dayDiff(g.d, td) <= 2 && (g.r || NEWS_RULES.some(r => r[0].test(g.t))))) add({ id: 'g:' + (g.u || g.t), d: g.d, sym: a.sym, t: g.t, u: g.u, src: g.src || 'Basın', ...analyze(a.sym, g.t, !!g.r) }); }
  // Aracı kurum hedef/tavsiye değişiklikleri (son 3 gün)
  for (const a of Object.values(S.assets)) { if (a.type !== 'hisse' || !(rel(a.sym) > .002 || watch.has(a.sym))) continue; const B = brokerAgg(a); if (!B) continue; for (const x of B.L.filter(x => dayDiff(x.d, td) <= 3)) { const p = x.ph || (x.prev.find(y => y.h > 0) || {}).h, ch = p && x.h ? x.h / p - 1 : null, pr = x.prev[0], recCh = pr && pr.rn != null && x.rn != null && pr.rn !== x.rn ? x.rn - pr.rn : 0; const dir = recCh ? Math.sign(recCh) : ch != null && Math.abs(ch) > .005 ? Math.sign(ch) : 0; const cur = a.mkt === 'US' ? ' ' + (a.cur || 'USD') : ' TL'; const t = `${x.k}: ${x.h ? `hedef ${p && Math.abs(ch) > .005 ? fmt(p, 2) + ' → ' : ''}${fmt(x.h, 2)}${cur}` : ''}${x.r ? `, tavsiye ${x.r}` : ''}${recCh ? ` (önceden ${pr.r})` : ''}`; const A = analyze(a.sym, t, false); const up = x.h && B.px ? x.h / B.px - 1 : null; add({ id: 'b:' + a.sym + x.k + x.d, d: x.d, sym: a.sym, t, src: B.src, ...A, cat: 'Aracı kurum', dir, why: `${dir > 0 ? 'Kurum görüşünü olumlu yönde güncelledi.' : dir < 0 ? 'Kurum görüşünü olumsuz yönde güncelledi.' : 'Kurum görüşünü korudu.'}${up != null ? ` Bu hedef bugünkü fiyatın ${fpct(up)} ${up >= 0 ? 'üstünde' : 'altında'}` : ''}${B.n >= 3 ? `; ${B.n} kurumun medyan hedefi ${fpct(B.up)}.` : '.'}` }); } }
  // Makro: politika faizi kararı
  const ppk = S.macro?.ppk || []; if (ppk.length > 1) { const [d, v] = ppk[ppk.length - 1], pv = ppk[ppk.length - 2][1]; if (dayDiff(d, td) <= 4 && v !== pv) { const th = themeParts(), part = k => th ? (th.parts.find(p => p[0] === k)?.[1] || 0) / th.tot : 0, cut = v < pv; add({ id: 'ppk:' + d, d, sym: 'TCMB', t: `Politika faizi %${fmt(pv, 2)} → %${fmt(v, 2)}`, src: 'TCMB', cat: cut ? 'Faiz indirimi' : 'Faiz artırımı', dir: 0, w: 1, why: cut ? 'İndirim genelde bankalar, borçlu şirketler ve hisse piyasası için olumlu; mevduat ve para piyasası fonlarının getirisini düşürür.' : 'Artırım TL mevduat ve para piyasası getirisini yükseltir; hisse değerlemelerini baskılayabilir.', adv: [`Portföyünde bankacılık %${fmt(part('Bankacılık') * 100, 1)}, nakit/para piyasası %${fmt((part('Nakit / para piyasası') + part('Nakit / mevduat (hesaplar)')) * 100, 1)}, tahvil %${fmt(part('Tahvil / borçlanma') * 100, 1)}.`] }); } }
  return items.sort((p, q) => q.d.localeCompare(p.d) || (q.dir < 0) - (p.dir < 0) || q.w - p.w).slice(0, 25);
}
function isRiskTxt(t) { try { return /konkordato|iflas|yakın izleme|tedbir|brüt takas|tek fiyat|işlem yasağı|soruşturma|gözaltı|tutukla|suç duyurusu|kayyum|kayyım|haciz|temerrüt|borca batık|manipülasyon|aklama|masak|el konul|dolandırıcılık|vurgun/i.test(t); } catch (e) { return false; } }
function rNewsBrief() {
  const box = $('#newsBrief'); if (!box) return; let L = []; try { L = newsBrief(); } catch (e) { console.error(e); }
  const on = S.settings.newsNotif !== 0;
  if (!L.length) { box.hidden = true; return; } box.hidden = false;
  const tag = d => d > 0 ? '<span class="tag up">olumlu</span>' : d < 0 ? '<span class="tag dn">olumsuz</span>' : '<span class="tag">nötr</span>';
  box.innerHTML = `<h3>Önemli gelişmeler <span class="xs mut">(son 3 gün, portföyünü ve takip listeni ilgilendirenler)</span></h3>
    <ul class="li2" style="margin:0">${L.slice(0, 10).map(x => `<li><span class="xs mut">${dtr(x.d)} · ${esc(x.src)}</span> ${tag(x.dir)} <b>${esc(x.sym)}</b> · ${esc(x.cat)}<br>${x.u ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(String(x.t).slice(0, 200))}</a>` : esc(String(x.t).slice(0, 200))}${x.why ? `<br><span class="sm">${esc(x.why)}</span>` : ''}${x.adv.length ? `<br><span class="sm"><b>Senin için:</b> ${x.adv.join(' ')}</span>` : ''}${S.assets[x.sym] ? ` <a href="#" data-go="${esc(x.sym)}" class="xs">analiz</a>` : ''}</li>`).join('')}</ul>
    ${L.length > 10 ? `<p class="xs mut">+${L.length - 10} gelişme daha</p>` : ''}
    <div class="row" style="gap:12px;margin-top:10px;align-items:center"><label class="chk-l"><input type="checkbox" data-nnot${on ? ' checked' : ''}> Yeni önemli gelişmelerde masaüstü bildirimi gönder</label></div>
    <p class="xs mut" style="margin:6px 0 0">Ön analiz kurallara dayanır (haber türü, portföydeki doğrudan ve fonlar üzerinden payın, sinyal ve değerleme); yatırım tavsiyesi değildir, haberin kendisini oku.</p>`;
}
document.addEventListener('change', async e => { const c = e.target.closest('[data-nnot]'); if (!c) return; S.settings.newsNotif = c.checked ? 1 : 0; await putSettings(); });
function checkNews() {
  if (!DESK || S.settings.newsNotif === 0) return; let L = []; try { L = newsBrief(); } catch (e) { return; }
  let seen; try { seen = JSON.parse(localStorage.getItem('gorulenGelisme') || 'null'); } catch (e) { seen = null; }
  const ids = L.map(x => x.id); if (!seen) { try { localStorage.setItem('gorulenGelisme', JSON.stringify(ids)); } catch (e) { } return; }
  const set = new Set(seen), fresh = L.filter(x => !set.has(x.id) && (x.dir !== 0 || x.w > .02 || x.sym === 'TCMB'));
  fresh.slice(3).forEach(x => nbAdd({ title: `${x.sym} · ${x.cat}`, body: String(x.t).slice(0, 200), sym: x.sym })); fresh.slice(0, 3).forEach(x => pushNotif(`${x.sym} · ${x.cat}${x.dir < 0 ? ' (olumsuz)' : x.dir > 0 ? ' (olumlu)' : ''}`, `${String(x.t).slice(0, 120)}${x.w > 0 && x.w < 1 ? ` — portföyünün %${fmt(x.w * 100, 1)}'i` : ''}`));
  try { localStorage.setItem('gorulenGelisme', JSON.stringify([...new Set([...ids, ...seen])].slice(0, 500))); } catch (e) { }
}

/* ================= Türkiye makro paneli ================= */
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
function cpiYoY() {   // aylık TÜFE (Ayarlar + TCMB) → yıllık seri
  const ty = S.macro?.tufeY; if (ty && Object.keys(ty).length > 12) return Object.entries(ty).sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => [k, v / 100]);
  const ms = C.cpiMonths(S.cpi), out = []; for (let i = 11; i < ms.length; i++) out.push([ms[i], ms.slice(i - 11, i + 1).reduce((f, m) => f * (1 + (+S.cpi[m] || 0) / 100), 1) - 1]); return out;
}
function rateAt(ppk, d) { let v = null; for (const [dd, r] of ppk) { if (dd > d) break; v = r; } return v; }
function multiLine(series, opt = {}) {
  const W = 680, H = opt.h || 220, L = 44, R = 10, T = 10, B = 24, all = series.flatMap(s => s.pts.map(p => p[1])).filter(v => v != null && isFinite(v)); if (!all.length) return '';
  let mn = Math.min(...all), mx = Math.max(...all); if (opt.zero) mn = Math.min(mn, 0); const pd = (mx - mn) * .06 || 1; mn -= pd; mx += pd;
  const xs = [...new Set(series.flatMap(s => s.pts.map(p => p[0])))].sort(), X = d => L + xs.indexOf(d) / Math.max(1, xs.length - 1) * (W - L - R), Y = v => T + (mx - v) / (mx - mn) * (H - T - B);
  let g = ''; for (const v of ticks(mn, mx, 4)) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${COL.line}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="${COL.mut}">${esc(opt.pct ? '%' + fmt(v * 100, 0) : fmt(v, v >= 100 ? 0 : 1))}</text>`;
  const step = Math.max(1, Math.ceil(xs.length / 6)); for (let i = 0; i < xs.length; i += step) g += `<text x="${X(xs[i])}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${COL.mut}">${esc(xs[i].length === 7 ? xs[i].slice(5) + '/' + xs[i].slice(2, 4) : dshort(xs[i]))}</text>`;
  for (const s of series) { const pts = s.pts.filter(p => p[1] != null && isFinite(p[1])); if (!pts.length) continue; g += `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="${s.w || 1.8}"${s.dash ? ' stroke-dasharray="4 3"' : ''} stroke-linejoin="round"${s.step ? '' : ''}/>`; }
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(opt.label || 'grafik')}">${g}</svg><div class="row xs" style="gap:14px;flex-wrap:wrap;margin-top:4px">${series.map(s => `<span><i class="lg" style="background:${s.c};display:inline-block;width:12px;height:3px;vertical-align:3px"></i> ${esc(s.n)}</span>`).join('')}</div>`;
}
function rMakro() {
  const box = $('#mkPanel'); if (!box) return; const M = S.macro || {}, ppk = M.ppk || [], pka = M.pka, yoy = cpiYoY(), usd = S.bench?.usd || [], px = M.mpx || {};
  if (!ppk.length && !yoy.length) { box.innerHTML = '<div class="note">Makro veriler ilk tam güncellemede gelir (sağ üstten "Verileri güncelle").</div>'; return; }
  const pr = ppk.length ? ppk[ppk.length - 1] : null, prPrev = ppk.length > 1 ? ppk[ppk.length - 2] : null;
  const cpi = yoy.length ? yoy[yoy.length - 1] : null, cpiPrev = yoy.length > 1 ? yoy[yoy.length - 2] : null, cpi12a = yoy.length > 12 ? yoy[yoy.length - 13] : null;
  const mon = S.cpi && cpi ? +S.cpi[cpi[0]] : null, exp12 = pka?.tufe12 != null ? pka.tufe12 / 100 : null;
  const realExp = pr && exp12 != null ? (1 + pr[1] / 100) / (1 + exp12) - 1 : null, realPast = pr && cpi ? (1 + pr[1] / 100) / (1 + cpi[1]) - 1 : null;
  const chg = (ser, n) => ser && ser.length > n ? ser[ser.length - 1][1] / ser[ser.length - 1 - n][1] - 1 : null;
  const u1 = chg(usd, 21), u12 = chg(usd, 250), xu = px['XU100.IS'], xuUsd = xu && usd.length ? (() => { const um = new Map(usd); let lu = null; return xu.map(([d, v]) => { lu = um.get(d) ?? lu; return lu ? [d, v / lu] : null; }).filter(Boolean); })() : null;
  const realFx = u12 != null && cpi ? (1 + u12) / (1 + cpi[1]) - 1 : null;
  const k = (l, v, sub, hap) => `<div class="card mkpi"><span class="sm mut">${l}${hap ? ` <span class="hap" tabindex="0" title="${esc(hap)}">?</span>` : ''}</span><b>${v}</b><span class="xs mut">${sub || ''}</span></div>`;
  const notes = [];
  if (realExp != null) notes.push(realExp > .03 ? `<b>Reel faiz pozitif</b> (beklenen enflasyona göre %${fmt(realExp * 100, 1)}): para politikası sıkı. TL mevduat ve kısa vadeli TL fonlar enflasyonu yenebiliyor; kredi ve büyüme yavaşlar, hisselerde değerleme baskısı olabilir.` : realExp < 0 ? `<b>Reel faiz negatif</b>: TL'de tutmak enflasyona karşı eriyebilir; döviz, altın ve hisse gibi reel varlıklara talep artar.` : 'Reel faiz sıfıra yakın: para politikası nötr bölgede.');
  if (pr && prPrev) notes.push(pr[1] < prPrev[1] ? `Son karar <b>indirim</b> (${dtr(pr[0])}, %${fmt(prPrev[1], 2)} → %${fmt(pr[1], 2)}): faiz indirim döngüsü genelde bankalar ve borçlu şirketler için olumlu, mevduat getirisi için olumsuz.` : pr[1] > prPrev[1] ? `Son karar <b>artırım</b> (${dtr(pr[0])}): sıkılaşma, TL varlık getirilerini artırır, hisse piyasasını baskılayabilir.` : `Son kararda faiz sabit (${dtr(pr[0])}).`);
  if (cpi && cpi12a) notes.push(cpi[1] < cpi12a[1] ? `Yıllık enflasyon bir yıl önceki %${fmt(cpi12a[1] * 100, 1)} seviyesinden %${fmt(cpi[1] * 100, 1)}'e geriledi: <b>dezenflasyon</b> sürüyor; faiz indirimi beklentisini destekler.` : `Yıllık enflasyon bir yıl öncesine göre yükseldi (%${fmt(cpi12a[1] * 100, 1)} → %${fmt(cpi[1] * 100, 1)}).`);
  if (realFx != null) notes.push(realFx < -.03 ? `Dolar/TL son 1 yılda enflasyondan az arttı (reel %${fmt(realFx * 100, 1)}): <b>TL reel olarak değerleniyor</b>. Dolar bazlı varlıkların TL getirisi enflasyonun gerisinde kalabilir; ihracatçılar zorlanır.` : realFx > .03 ? 'Dolar/TL son 1 yılda enflasyondan hızlı arttı: TL reel olarak değer kaybetti; ihracatçılar ve dolar bazlı varlıklar avantajlı.' : 'Dolar/TL son 1 yılda enflasyona yakın arttı: reel kur yatay.');
  if (xuUsd && xuUsd.length > 250) { const r = xuUsd[xuUsd.length - 1][1] / xuUsd[xuUsd.length - 251][1] - 1; notes.push(`BIST 100 dolar bazında son 1 yılda <b class="${cls(r)}">${fpct(r)}</b>${r < 0 ? ': TL getirisi kur artışını karşılamadı.' : '.'}`); }
  const from = ymAdd(today().slice(0, 7), -48);
  const rateM = yoy.filter(([m]) => m >= from).map(([m]) => [m, (rateAt(ppk, m + '-28') || 0) / 100]);
  const n100 = (ser, from) => { const s = (ser || []).filter(p => p[0] >= from); if (!s.length) return []; const b = s[0][1]; return s.map(([d, v]) => [d, v / b * 100]); };
  const f3 = new Date(Date.now() - 3 * 365 * 864e5).toISOString().slice(0, 10), cpiIdx = (() => { const ms = C.cpiMonths(S.cpi); let f = 1; const m = new Map(); for (const k of ms) { f *= 1 + (+S.cpi[k] || 0) / 100; m.set(k, f); } return m; })();
  const xuReal = (() => { const s = (xu || []).filter(p => p[0] >= f3); if (!s.length) return []; const c0 = cpiIdx.get(s[0][0].slice(0, 7)) || cpiIdx.get(ymAdd(s[0][0].slice(0, 7), -1)); let last = c0; return s.map(([d, v]) => { const c = cpiIdx.get(d.slice(0, 7)) || last; last = c; return [d, c0 && c ? v / s[0][1] * 100 / (c / c0) : null]; }); })();
  const nextCpi = (() => { const d = new Date(); let t = new Date(d.getFullYear(), d.getMonth() + (d.getDate() > 3 ? 1 : 0), 3, 10); return t; })();
  box.innerHTML = `<div class="grid g4">${k('Politika faizi', pr ? '%' + fmt(pr[1], 2) : '—', pr ? `son karar ${dtr(pr[0])}${prPrev ? ` (önce %${fmt(prPrev[1], 2)})` : ''}` : '', 'TCMB bir hafta vadeli repo ihale faizi. Tüm TL faizlerin (mevduat, kredi, tahvil) çıpası.')}
    ${k('Yıllık enflasyon (TÜFE)', cpi ? '%' + fmt(cpi[1] * 100, 1) : '—', cpi ? `${cpi[0].slice(5)}/${cpi[0].slice(0, 4)}${mon != null && !isNaN(mon) ? ` · aylık %${fmt(mon, 2)}` : ''}${cpiPrev ? ` · önceki ay %${fmt(cpiPrev[1] * 100, 1)}` : ''}` : '', 'Tüketici fiyatlarının son 12 aydaki artışı (TÜİK, TCMB sayfasından).')}
    ${k('12 ay sonrası beklenti', exp12 != null ? '%' + fmt(exp12 * 100, 1) : '—', pka ? `piyasa katılımcıları anketi${pka.ay ? ' · ' + esc(pka.ay) : ''}` : '', 'TCMB anketinde ekonomistlerin 12 ay sonrası için yıllık enflasyon beklentisi.')}
    ${k('Reel politika faizi', realExp != null ? `<span class="${cls(realExp)}">%${fmt(realExp * 100, 1)}</span>` : '—', realPast != null ? `beklentiye göre · gerçekleşene göre %${fmt(realPast * 100, 1)}` : '', 'Politika faizinin enflasyondan arındırılmış hali: (1+faiz)/(1+enflasyon)−1. Pozitifse para politikası sıkı.')}
    ${k('Dolar/TL', usd.length ? fmt(usd[usd.length - 1][1], 4) : '—', `1 ay ${fpct(u1)} · 1 yıl ${fpct(u12)}`, 'Kurun 1 aylık ve 1 yıllık değişimi.')}
    ${k('Reel kur değişimi (1 yıl)', realFx != null ? `<span class="${cls(-realFx)}">${fpct(realFx)}</span>` : '—', 'dolar/TL artışı − enflasyon', 'Eksi değer TL\'nin enflasyona göre reel değer kazandığını gösterir.')}
    ${k('Beklenen politika faizi', pka?.faiz != null ? '%' + fmt(pka.faiz, 2) : '—', 'anket: 12 ay sonrası', 'Anket katılımcılarının 12 ay sonrası için politika faizi beklentisi.')}
    ${k('Beklenen dolar/TL', pka?.usd12 != null ? fmt(pka.usd12, 2) : '—', usd.length && pka?.usd12 ? `bugüne göre ${fpct(pka.usd12 / usd[usd.length - 1][1] - 1)}` : 'anket: 12 ay sonrası', 'Anket katılımcılarının 12 ay sonrası dolar/TL beklentisi.')}</div>
  <div class="card" style="margin-top:24px"><h3>Ne anlatıyor?</h3><ul class="why" style="margin:0">${notes.map(n => `<li>${n}</li>`).join('')}</ul><p class="xs mut" style="margin:8px 0 0">Kurallara dayalı otomatik yorum; yatırım tavsiyesi değildir.</p></div>
  <div class="grid g2" style="margin-top:24px">
    <div class="card"><h3>Politika faizi ve yıllık enflasyon</h3>${multiLine([{ n: 'Politika faizi', c: 'var(--blue)', pts: rateM }, { n: 'Yıllık TÜFE', c: 'var(--dn)', pts: yoy.filter(([m]) => m >= from) }, ...(exp12 != null ? [{ n: '12 ay beklenti', c: 'var(--mut)', dash: 1, pts: [[yoy[yoy.length - 1][0], exp12], [ymAdd(yoy[yoy.length - 1][0], 12), exp12]] }] : [])], { pct: 1, label: 'Politika faizi ve enflasyon' })}<p class="xs mut" style="margin:6px 0 0">Mavi çizgi kırmızının üstündeyse reel faiz pozitiftir.</p></div>
    <div class="card"><h3>BIST 100: TL, dolar ve reel (3 yıl, başlangıç = 100)</h3>${multiLine([{ n: 'TL', c: 'var(--ink)', pts: n100(xu, f3) }, { n: 'Dolar bazında', c: 'var(--blue)', pts: n100(xuUsd, f3) }, { n: 'Enflasyondan arındırılmış', c: 'var(--gold)', pts: xuReal }], { label: 'BIST 100' })}<p class="xs mut" style="margin:6px 0 0">Dolar ve reel çizgiler borsanın kur ve enflasyon karşısındaki gerçek performansını gösterir.</p></div>
  </div>
  <div class="grid g2" style="margin-top:24px">
    <div class="card"><h3>Sektör endeksleri (1 yıl, başlangıç = 100)</h3>${(() => { const f1 = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10); return multiLine([{ n: 'BIST 100', c: 'var(--ink)', pts: n100(xu, f1) }, { n: 'Banka', c: 'var(--blue)', pts: n100(px['XBANK.IS'], f1) }, { n: 'Sanayi', c: 'var(--gold)', pts: n100(px['XUSIN.IS'], f1) }, { n: 'MSCI Türkiye ETF (dolar)', c: 'var(--teal)', dash: 1, pts: n100(px.TUR, f1) }], { label: 'Sektör endeksleri' }); })()}<p class="xs mut" style="margin:6px 0 0">Faiz indirim dönemlerinde bankalar genelde endeksten iyi gider; MSCI Türkiye ETF yabancı yatırımcının dolar bazlı bakışını yansıtır.</p></div>
    <div class="card"><h3>Takvim ve EVDS</h3><ul class="li2" style="margin:0"><li>Sonraki TÜFE açıklaması (TÜİK): <b>${nextCpi.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</b> 10:00 <span class="xs mut">(her ayın 3'ü; resmî tatilde kayabilir)</span></li><li>Piyasa katılımcıları anketi: her ay ortasında TCMB.</li><li>PPK kararları: TCMB yıllık takviminde; son karar ${pr ? dtr(pr[0]) : '—'}.</li></ul>
      <div id="evMacro" style="margin-top:12px"></div></div>
  </div>
  <div id="evBox2"></div>
  <p class="xs mut" style="margin:10px 0 0">Kaynaklar: TCMB (faiz kararları, fiyat endeksleri, piyasa katılımcıları anketi), Yahoo Finance (kurlar, BIST endeksleri, MSCI Türkiye ETF).${M.mAt ? ' Güncelleme ' + esc(dtr(M.mAt.slice(0, 10))) + '.' : ''}</p>`;
  evMacroFill();
}
async function evMacroFill() {
  const b = $('#evMacro'); if (!b || !DESK) return; const st = await window.pusula.evdsKeyStatus().catch(() => ({ set: false }));
  if (!st.set) { b.innerHTML = '<p class="sm mut" style="margin:0">Rezervler, yabancı yatırımcı akımları, mevduat ve kredi faizleri, cari denge ve öncü göstergeler için <a href="#veri">Ayarlar</a>\'a TCMB EVDS anahtarını gir.</p>'; $('#evBox2') && ($('#evBox2').innerHTML = ''); return; }
  b.innerHTML = '<p class="sm mut" style="margin:0">TCMB EVDS verileri alınıyor…</p>';
  const r = await window.pusula.evdsMacro(false).catch(() => null);
  if (!r || !r.s) { b.innerHTML = `<p class="sm dn" style="margin:0">EVDS verisi alınamadı${r && r.err ? ': ' + esc(r.err) : ''}.</p>`; return; }
  b.innerHTML = `<p class="sm" style="margin:0">EVDS verileri ${esc(new Date(r.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))} tarihli.${r.errs && r.errs.length ? ` <span class="dn xs">${r.errs.length} seri alınamadı.</span>` : ''}</p>`;
  const box = $('#evBox2'); if (box) box.innerHTML = evdsPanel(r.s);
}
function evdsPanel(E) {
  const last = a => a && a.length ? a[a.length - 1] : null, back = (a, n) => a && a.length > n ? a[a.length - 1 - n] : null;
  const sumLast = (a, n) => a && a.length ? a.slice(-n).reduce((s, x) => s + x[1], 0) : null;
  const k = (l, v, sub, hap) => `<div class="card mkpi"><span class="sm mut">${l}${hap ? ` <span class="hap" tabindex="0" title="${esc(hap)}">?</span>` : ''}</span><b>${v}</b><span class="xs mut">${sub || ''}</span></div>`;
  const dd = d => d.length === 7 ? d.slice(5) + '/' + d.slice(0, 4) : dtr(d);
  const res = E.res || [], rl = last(res), r4 = back(res, 4), r52 = back(res, 52);
  const fs = E.fStk || [], fb = E.fBond || [], fs4 = sumLast(fs, 4), fb4 = sumLast(fb, 4), fs13 = sumLast(fs, 13), fb13 = sumLast(fb, 13);
  const ca = E.ca || [], ca12 = ca.length >= 12 ? ca.slice(-12).reduce((s, x) => s + x[1], 0) : null, ca12p = ca.length >= 24 ? ca.slice(-24, -12).reduce((s, x) => s + x[1], 0) : null;
  const reer = E.reer || [], re = last(reer), re12 = back(reer, 12);
  const ip = E.ip || [], ipY = ip.length > 12 ? last(ip)[1] / back(ip, 12)[1] - 1 : null;
  const card = E.card || [], c4 = card.length >= 56 ? sumLast(card, 4) / card.slice(-56, -52).reduce((s, x) => s + x[1], 0) - 1 : null, cpiY = (() => { const y = cpiYoY(); return y.length ? y[y.length - 1][1] : null; })();
  const pr = (S.macro?.ppk || []).slice(-1)[0], dep = last(E.dep3), lc = last(E.lCons), lm = last(E.lCom), un = last(E.unemp), kko = last(E.kko), cf = last(E.conf), cf12 = back(E.conf, 12);
  const fmB = v => v == null ? '—' : `${v >= 0 ? '+' : '−'}${fmt(Math.abs(v) / 1000, 2)} mlr $`, fmM = v => v == null ? '—' : `<span class="${cls(v)}">${v >= 0 ? '+' : '−'}${fmt(Math.abs(v), 0)} mn $</span>`;
  const notes = [];
  if (fs4 != null) notes.push(`Yabancılar son 4 haftada hisse senedinde ${fs4 >= 0 ? '<b class="up">net alıcı</b>' : '<b class="dn">net satıcı</b>'} (${fmM(fs4)}), DİBS'te ${fb4 >= 0 ? 'net alıcı' : 'net satıcı'} (${fmM(fb4)}). Yabancı girişleri genelde BIST ve TL'yi destekler.`);
  if (rl && r4) notes.push(`TCMB brüt rezervleri son 4 haftada ${fmB(rl[1] - r4[1])}${r52 ? `, son 1 yılda ${fmB(rl[1] - r52[1])}` : ''}. Rezerv artışı kur istikrarı için olumlu sinyal.`);
  if (dep && pr) notes.push(`3 aya kadar TL mevduat faizi %${fmt(dep[1], 2)}, politika faizi %${fmt(pr[1], 2)}${cpiY != null ? `; yıllık enflasyona göre mevduatın reel getirisi yaklaşık %${fmt(((1 + dep[1] / 100) / (1 + cpiY) - 1) * 100, 1)} (stopaj öncesi)` : ''}.`);
  if (ca12 != null) notes.push(`Son 12 ayın cari dengesi ${fmB(ca12)}${ca12p != null ? ` (bir önceki 12 ay ${fmB(ca12p)})` : ''}. Cari açığın daralması TL için olumlu.`);
  if (c4 != null && cpiY != null) notes.push(`Kartlı harcamalar son 4 haftada yıllık %${fmt(c4 * 100, 1)} arttı; enflasyondan arındırılınca ${c4 > cpiY ? '<b>reel artış</b>: iç talep güçlü' : '<b>reel düşüş</b>: iç talep yavaşlıyor'} (perakende ve tüketim şirketleri için ipucu).`);
  const bars = (a, n) => { const L = (a || []).slice(-n); if (!L.length) return ''; const mx = Math.max(...L.map(x => Math.abs(x[1]))) || 1, W = 300, H = 60, bw = W / L.length; return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="haftalık akım"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="var(--line)"/>${L.map((x, i) => { const h = Math.abs(x[1]) / mx * (H / 2 - 2); return `<rect x="${i * bw + 1}" width="${bw - 2}" y="${x[1] >= 0 ? H / 2 - h : H / 2}" height="${h}" fill="${x[1] >= 0 ? 'var(--up)' : 'var(--dn)'}" opacity=".7"><title>${dtr(x[0])}: ${fmt(x[1], 0)} mn $</title></rect>`; }).join('')}</svg>`; };
  const yr2 = new Date(Date.now() - 2 * 365 * 864e5).toISOString().slice(0, 10);
  return `<div class="grid g4" style="margin-top:24px">
    ${k('TCMB brüt rezervleri', rl ? fmt(rl[1] / 1000, 1) + ' mlr $' : '—', rl ? `${dtr(rl[0])} · 4 hafta ${fmB(r4 ? rl[1] - r4[1] : null)}` : '', 'Altın ve döviz dahil brüt rezervler (haftalık, TCMB).')}
    ${k('Yabancı hisse akımı', fmM(fs4), `son 4 hafta · 13 hafta ${fs13 != null ? fmt(fs13, 0) + ' mn $' : '—'}`, 'Yurt dışı yerleşiklerin BIST\'te fiyat etkisinden arındırılmış net hisse alımı.')}
    ${k('Yabancı DİBS akımı', fmM(fb4), `son 4 hafta · 13 hafta ${fb13 != null ? fmt(fb13, 0) + ' mn $' : '—'}`, 'Yurt dışı yerleşiklerin devlet tahvili net alımı (kesin alım).')}
    ${k('TL mevduat faizi (3 ay)', dep ? '%' + fmt(dep[1], 2) : '—', dep ? dtr(dep[0]) + ' haftası' : '', 'Bankaların yeni açılan 3 aya kadar vadeli TL mevduata verdiği ortalama faiz.')}
    ${k('Tüketici / ticari kredi faizi', lc && lm ? `%${fmt(lc[1], 1)} / %${fmt(lm[1], 1)}` : '—', 'yeni açılan krediler', 'Yeni kullandırılan TL kredilerin ortalama faizi.')}
    ${k('Cari denge (12 ay)', fmB(ca12), ca.length ? 'son veri ' + dd(last(ca)[0]) : '', 'Son 12 ayın cari işlemler dengesi toplamı.')}
    ${k('Reel efektif kur (TÜFE)', re ? fmt(re[1], 1) : '—', re && re12 ? `12 ayda ${fpct(re[1] / re12[1] - 1)} · yükselme TL'nin reel değerlenmesi` : '', 'TL\'nin enflasyon farkına göre düzeltilmiş değeri (2025=100).')}
    ${k('Sanayi üretimi', ipY != null ? `<span class="${cls(ipY)}">${fpct(ipY)}</span>` : '—', ip.length ? 'yıllık · ' + dd(last(ip)[0]) : '', 'Mevsim ve takvim etkisinden arındırılmış sanayi üretim endeksinin yıllık değişimi.')}
    ${k('Kapasite kullanımı', kko ? '%' + fmt(kko[1], 1) : '—', kko ? dd(kko[0]) : '', 'İmalat sanayinde kapasite kullanım oranı.')}
    ${k('Tüketici güveni', cf ? fmt(cf[1], 1) : '—', cf && cf12 ? `bir yıl önce ${fmt(cf12[1], 1)} · 100 altı kötümser` : '', 'TÜİK-TCMB tüketici güven endeksi.')}
    ${k('İşsizlik oranı', un ? '%' + fmt(un[1], 1) : '—', un ? dd(un[0]) + ' · mevsimsellikten arındırılmış' : '', 'TÜİK işgücü istatistikleri.')}
    ${k('Kartlı harcama (yıllık)', c4 != null ? fpct(c4) : '—', cpiY != null && c4 != null ? `enflasyon %${fmt(cpiY * 100, 1)}` : '', 'Son 4 haftanın kartlı harcama tutarının geçen yılın aynı dönemine göre değişimi.')}
  </div>
  ${notes.length ? `<div class="card" style="margin-top:24px"><h3>EVDS göstergeleri ne anlatıyor?</h3><ul class="why" style="margin:0">${notes.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''}
  <div class="grid g2" style="margin-top:24px">
    <div class="card"><h3>Yabancı akımları (haftalık, son 26 hafta)</h3><p class="xs mut" style="margin:0 0 4px">Hisse senedi</p>${bars(fs, 26)}<p class="xs mut" style="margin:8px 0 4px">DİBS</p>${bars(fb, 26)}</div>
    <div class="card"><h3>Faizler (2 yıl)</h3>${multiLine([{ n: 'Politika faizi', c: 'var(--blue)', pts: (S.macro?.ppk || []).filter(x => x[0] >= yr2).map(x => [x[0], x[1] / 100]) }, { n: 'TL mevduat (3 ay)', c: 'var(--up)', pts: (E.dep3 || []).filter(x => x[0] >= yr2).map(x => [x[0], x[1] / 100]) }, { n: 'Tüketici kredisi', c: 'var(--dn)', pts: (E.lCons || []).filter(x => x[0] >= yr2).map(x => [x[0], x[1] / 100]) }], { pct: 1, label: 'Faizler', h: 190 })}</div>
  </div>
  <div class="card" style="margin-top:24px"><h3>TCMB brüt rezervleri (2 yıl, milyar $)</h3>${multiLine([{ n: 'Brüt rezerv', c: 'var(--gold)', pts: res.filter(x => x[0] >= yr2).map(x => [x[0], x[1] / 1000]) }], { label: 'Rezervler', h: 170 })}</div>
  <p class="xs mut" style="margin:8px 0 0">Kaynak: TCMB EVDS (rezervler, menkul kıymet istatistikleri, faiz istatistikleri, ödemeler dengesi, reel efektif kur, TÜİK sanayi üretimi ve işgücü, tüketici güveni, kart harcamaları). Veriler 12 saatte bir yenilenir.</p>`;
}

/* ================= Veri sağlığı, tutarlılık taraması ve gerçek veriyle kontrol ================= */
const hAge = iso => iso ? (Date.now() - Date.parse(iso)) / 864e5 : Infinity;
function healthRows() {
  const H = S.health && S.health.src; if (!H) return [];
  return Object.entries(H).map(([k, v]) => { const age = hAge(v.lastOk), R = v.run || {}, allNf = R.nf && !R.ok && !R.fail, bad = R.fail && !R.ok, some = R.fail && R.fail / ((R.ok || 0) + R.fail) > .1; return { k, v, age, st: bad || age > 7 ? 'dn' : age > 2 || some || allNf ? 'warn' : 'up' }; }).sort((a, b) => ({ dn: 0, warn: 1, up: 2 })[a.st] - ({ dn: 0, warn: 1, up: 2 })[b.st] || a.k.localeCompare(b.k));
}
// Üst çubuktaki kaynak göstergesi + sorun varsa her sayfanın üstünde şerit
const HL_MINOR = /Logo|GitHub|Korku|OKX|CoinGecko|CFTC|Google Haberler|yedek/i;
function hlState() {
  const all = healthRows(), imp = all.filter(r => !HL_MINOR.test(r.k)), H = S.health || {};
  const dn = imp.filter(r => r.st === 'dn'), warn = imp.filter(r => r.st === 'warn'), lastFull = hAge(H.fullAt);
  const st = !all.length ? 'mut' : dn.length ? 'dn' : (warn.length || lastFull > 3) ? 'warn' : 'up';
  return { all, imp, dn, warn, st, lastFull, okN: imp.filter(r => r.st === 'up').length };
}
function rHlChip() {
  const c = $('#hlChip'); if (!c) return; const h = hlState();
  c.className = 'hlchip ' + h.st;
  c.querySelector('.hlt').textContent = !h.all.length ? 'Kaynaklar' : h.dn.length ? `${h.dn.length} kaynak çalışmıyor` : h.warn.length ? `Kaynaklar · ${h.warn.length} uyarı` : `Kaynaklar ${h.okN}/${h.imp.length}`;
  c.title = 'Veri kaynaklarının durumu: tıkla';
  const b = $('#hlBan'); if (!b) return; const key = h.dn.map(r => r.k).join('|'); let hid = ''; try { hid = localStorage.getItem('hlGizle') || ''; } catch (e) { }
  const showBan = h.dn.length && hid !== today() + ':' + key;
  b.hidden = !showBan; b.className = '';
  if (showBan) b.innerHTML = `<span><b>Veri kaynağı çalışmıyor:</b> ${h.dn.map(r => esc(r.k)).join(', ')}. Bu kaynağa dayanan fiyat, sinyal ve analizler eski kalabilir.</span><span class="row" style="gap:8px"><button type="button" class="ghost sm" data-hlopen>Ayrıntı</button><button type="button" class="ghost sm" data-hlhide>Bugün gizle</button></span>`;
}
function hlPanel() {
  const p = $('#hlPanel'), h = hlState(), H = S.health || {}, when = iso => iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : 'hiç';
  const ago = d => d === Infinity ? 'hiç' : d < 1 / 24 ? 'az önce' : d < 1 ? Math.round(d * 24) + ' sa önce' : Math.round(d) + ' gün önce';
  const row = r => { const R = r.v.run || {}, cnt = R.ok != null ? `Son güncellemede ${R.ok || 0} başarılı${R.fail ? `, ${R.fail} hata` : ''}${R.nf ? `, ${R.nf} "veri yok"` : ''}` : '';
    const er = R.fail && R.err ? `Hata: ${R.err}${R.errPath ? ' · ' + R.errPath : ''}` : '', nf = R.nf && R.nfLast ? `Veri yok (normal; o sembolde bu bilgi yok): ${R.nfLast}` : '';
    return `<div class="hr"><span class="hdot ${r.st}" aria-hidden="true"></span><span><b>${esc(r.k)}</b>${r.st !== 'up' || R.fail ? `<small>${esc([cnt, er, nf].filter(Boolean).join(' · '))}</small>` : ''}</span><span class="ag">${ago(r.age)}</span></div>`; };
  const minor = h.all.filter(r => HL_MINOR.test(r.k));
  p.innerHTML = `<div class="hh">${!h.all.length ? 'Kaynak durumu ilk tam güncellemeden sonra görünür.' : `<b>${h.okN}/${h.imp.length}</b> ana kaynak son 2 günde sorunsuz çalıştı.${h.dn.length ? ` <span class="dn"><b>${h.dn.length} kaynak çalışmıyor.</b></span>` : ''}${h.warn.length ? ` <span>${h.warn.length} kaynakta uyarı.</span>` : ''}`}<br><span class="mut">Son tam güncelleme: ${when(H.fullAt)}. Sağdaki süre, kaynaktan en son başarıyla veri alınan zaman.</span></div>
    ${h.imp.map(row).join('')}${minor.length ? `<div class="hh mut" style="border-top:1px solid var(--line)">Yardımcı kaynaklar (logo, haber, duyarlılık)</div>${minor.map(row).join('')}` : ''}
    <div class="hf"><span class="mut">Yeşil: son 2 günde çalıştı · Sarı: isteklerin %10'undan fazlası hata verdi ya da 2–7 gündür veri yok · Kırmızı: hiç çalışmadı ya da 7 günü geçti. "Veri yok" (404) hata sayılmaz</span><a href="#veri" data-hlx>Tüm ayrıntı</a></div>`;
}
document.addEventListener('click', e => {
  const p = $('#hlPanel'); if (!p) return;
  if (e.target.closest('#hlChip') || e.target.closest('[data-hlopen]')) { const open = p.hidden; if (open) hlPanel(); p.hidden = !open; $('#hlChip').setAttribute('aria-expanded', String(open)); const bp = $('#bellPanel'); if (bp) bp.hidden = true; if (open && e.target.closest('[data-hlopen]')) scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (e.target.closest('[data-hlhide]')) { try { localStorage.setItem('hlGizle', today() + ':' + hlState().dn.map(r => r.k).join('|')); } catch (x) { } rHlChip(); return; }
  if (e.target.closest('[data-hlx]')) { p.hidden = true; return; }
  if (!p.hidden && !e.target.closest('#hlPanel')) p.hidden = true;
});
function dataChecks() {
  const out = [], tx = Object.values(S.txns), P = portfolio(), td = today();
  const add = (lvl, txt, sym) => out.push({ lvl, txt, sym });
  for (const p of P.pos) if (p.qty < -1e-6) add('dn', `<b>${esc(p.sym)}</b>: elindekinden fazla satış görünüyor (adet ${fmt(p.qty, 4)}). Bir alış eksik ya da bedelsiz düzeltmesi gerekiyor olabilir.`, p.sym);
  const seen = new Map();
  for (const t of tx) {
    if (!(+t.qty > 0)) add('dn', `<b>${esc(t.sym)}</b> ${dtr(t.d)} işleminde adet yok ya da sıfır.`, t.sym);
    if (!(+t.price >= 0) || (t.side === 'SAT' && !(+t.price > 0))) add('warn', `<b>${esc(t.sym)}</b> ${dtr(t.d)} ${t.side} işleminde fiyat eksik.`, t.sym);
    if (t.d > td) add('warn', `<b>${esc(t.sym)}</b> işleminin tarihi ileride (${dtr(t.d)}).`, t.sym);
    if (!S.assets[t.sym]) add('dn', `<b>${esc(t.sym)}</b> işlemi var ama varlık kaydı yok.`, t.sym);
    const k = [t.sym, t.d, t.side, +t.qty, +t.price].join('|'); if (seen.has(k)) add('warn', `<b>${esc(t.sym)}</b> ${dtr(t.d)} tarihinde aynı ${t.side} işlemi iki kez girilmiş olabilir.`, t.sym); else seen.set(k, 1);
  }
  for (const p of P.pos.filter(p => p.qty > 0)) {
    const a = S.assets[p.sym]; if (!a) continue; const sd = staleDays(a);
    if (!lastOf(a).v) add('dn', `<b>${esc(p.sym)}</b>: elinde var ama fiyatı yok; portföy değerine katılamıyor.`, p.sym);
    else if (sd) add('warn', `<b>${esc(p.sym)}</b>: fiyat ${sd} gündür güncellenmemiş.`, p.sym);
    if (a.type === 'hisse' && !(a.fin || []).length && !a.noAuto) add('info', `<b>${esc(p.sym)}</b>: mali tablo gelmemiş; temel puan ve karne eksik kalır.`, p.sym);
    if (a.type === 'fon' && !C.latestHold(a)) add('info', `<b>${esc(p.sym)}</b>: KAP portföy dağılım raporu yok; gerçek maruziyette "diğer" sayılır.`, p.sym);
  }
  try { for (const x of pendingSplits()) add('warn', `<b>${esc(x.a.sym)}</b>: ${dtr(x.d)} bedelsiz/bölünme kararı bekliyor.`, x.a.sym); } catch (e) { }
  return out;
}
const CK_LIST = [
  ['pos', 'Her pozisyonun adedini aracı kurum ekstresiyle karşılaştır (Fonlar, Hisseler, Emtia, Kripto sayfaları).'],
  ['cost', 'Ortalama maliyetleri ekstredeki maliyetle karşılaştır; fark varsa komisyon ve bedelsiz kayıtlarına bak.'],
  ['split', 'Bedelsiz/bölünme kontrolü kartı çıktıysa her satırı doğrula (Hisseler sayfası).'],
  ['div', 'Son 1 yılın temettülerini hesap ekstrendeki net tutarlarla karşılaştırıp kaydet.'],
  ['val', 'Ana sayfadaki toplam değeri aracı kurum uygulamasındaki toplamla karşılaştır (gün sonu fiyatlarıyla).'],
  ['fund', 'Fonlarda TEFAS fiyat tarihini kontrol et: fon fiyatı bir gün geriden gelir.'],
  ['tax', 'Vergi sayfasında yurt dışı satışların alış-satış tarihlerini ve kurları kontrol et.'],
  ['cash', 'Nakit ve mevduat hesaplarını Plan sayfasına gir; dağılım ve dağıtıcı buna göre hesaplanır.'],
  ['bk', '"Yedeği doğrula" ile günlük yedeğin açıldığını gör.']
];
function rHealth() {
  const hb = $('#hlBox'); if (!hb) return;
  const R = healthRows(), H = S.health, C2 = dataChecks(), ck = S.settings.ck2 || {};
  const dot = st => `<span class="hdot ${st}" aria-hidden="true"></span>`;
  hb.innerHTML = `${R.length ? `<div class="scroll"><table><thead><tr><th>Kaynak</th><th>Son başarılı çekim</th><th>Son güncellemede</th><th>Son hata</th></tr></thead><tbody>${R.map(({ k, v, st }) => `<tr><td>${dot(st)} <b>${esc(k)}</b></td><td>${v.lastOk ? esc(new Date(v.lastOk).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })) : '<span class="dn">hiç</span>'}</td><td>${v.run ? `<span class="up">${v.run.ok} başarılı</span>${v.run.fail ? ` · <span class="dn">${v.run.fail} hata</span>` : ''}` : '—'}</td><td class="xs ${v.lastErr ? 'mut' : ''}">${v.lastErr ? esc(v.lastErr) + (v.lastErrAt ? ' · ' + esc(dtr(v.lastErrAt.slice(0, 10))) : '') : '—'}</td></tr>`).join('')}</tbody></table></div>
    <p class="xs mut" style="margin:6px 0 0">Yeşil: son 2 günde çalıştı. Sarı: arada hata var ya da 2–7 gündür veri yok. Kırmızı: son güncellemede hiç çalışmadı ya da 7 günü geçti. ${H && H.fullAt ? 'Son tam güncelleme ' + esc(new Date(H.fullAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })) + '.' : ''}</p>` : '<p class="sm mut">Kaynak durumu ilk tam güncellemeden sonra görünür.</p>'}
    <h3 style="margin-top:18px">Tutarlılık taraması</h3>
    ${C2.length ? `<ul class="li2" style="margin:0">${C2.slice(0, 40).map(x => `<li>${dot(x.lvl === 'info' ? 'mut' : x.lvl)} ${x.txt}${x.sym && S.assets[x.sym] ? ` <a href="#" data-go="${esc(x.sym)}" class="xs">aç</a>` : x.sym && /varlık kaydı yok/.test(x.txt) ? ` <a href="#" data-mkasset="${esc(x.sym)}" class="xs">varlık olarak ekle</a>` : ''}</li>`).join('')}</ul>${C2.length > 40 ? `<p class="xs mut">+${C2.length - 40} madde daha</p>` : ''}` : '<p class="sm up" style="margin:0">Sorun bulunmadı: eksi adet, eksik fiyat, mükerrer işlem ya da sahipsiz kayıt yok.</p>'}
    <h3 style="margin-top:18px">Gerçek veriyle kontrol listesi</h3>
    <p class="sm mut" style="margin-top:0">Uygulamaya güvenmeden önce bir kez aracı kurum ekstrenle karşılaştır. İşaretlediklerin hatırlanır.</p>
    <ul class="li2" style="margin:0;list-style:none;padding:0">${CK_LIST.map(([k, t]) => `<li><label class="chk-l" style="white-space:normal"><input type="checkbox" data-ck2="${k}"${ck[k] ? ' checked' : ''}> ${esc(t)}</label></li>`).join('')}</ul>
    <p class="sm" style="margin:8px 0 0">${Object.keys(ck).filter(k => ck[k]).length}/${CK_LIST.length} tamamlandı.</p>
    <div class="row" style="gap:10px;margin-top:12px;flex-wrap:wrap"><button class="ghost sm" data-bkv>Yedeği doğrula</button><button class="ghost sm" data-diag>Tanılama dosyası indir</button><span id="bkvOut" class="sm"></span></div>
    <p class="xs mut" style="margin:6px 0 0">Tanılama dosyası sürüm, kaynak durumu, sayımlar ve son hataları içerir; adet, fiyat, maliyet ve tutar içermez. Sorun bildirmek için kullanabilirsin.</p>`;
}
async function rEvds() {
  try { rAiSet(); } catch (e) { }
  const b = $('#evBox'); if (!b || !DESK) return;
  const st = await window.pusula.evdsKeyStatus().catch(() => ({ set: false }));
  b.innerHTML = st.set ? `<p class="sm" style="margin:0 0 10px">Anahtar kayıtlı: <b>${esc(st.masked)}</b>. Yalnızca bu bilgisayarda, şifreli saklanıyor; yedeğe ve telefon dosyasına gitmez.</p><div class="row" style="gap:10px"><button class="ghost sm" data-evtest>Bağlantıyı test et</button><button class="ghost sm" data-evdel>Anahtarı sil</button></div><p id="evOut" class="sm" style="margin:8px 0 0"></p>`
    : `<p class="sm" style="margin:0 0 10px">Türkiye makro verileri (faiz, enflasyon, rezervler, yabancı akımları) için TCMB'nin ücretsiz veri servisi anahtarı. EVDS'de oturum aç → kullanıcı adın → Profilim → "API KEY KOPYALA".</p><div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap"><div><label for="evKey">EVDS anahtarı</label><input id="evKey" type="password" autocomplete="off" spellcheck="false" style="width:240px"></div><button class="sm" data-evsave>Kaydet ve test et</button></div><p id="evOut" class="sm" style="margin:8px 0 0"></p>`;
}
const evMsg = r => r.ok ? `<span class="up">Bağlantı çalışıyor</span> (${esc(r.base)}): son dolar kuru ${r.last ? esc(dtr(r.last[0])) + ' ' + fmt(r.last[1], 4) : '—'}.` : `<span class="dn">Bağlantı kurulamadı:</span> ${esc(r.err || 'veri gelmedi')}`;
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-evsave]')) { const k = $('#evKey').value; $('#evOut').textContent = 'Kaydediliyor…'; const r = await window.pusula.evdsKeySet(k); if (!r.ok) { $('#evOut').innerHTML = `<span class="dn">${esc(r.err)}</span>`; return; } await rEvds(); $('#evOut').innerHTML = r.test ? evMsg(r.test) : `<span class="dn">Anahtar kaydedildi ama test başarısız:</span> ${esc(r.testErr || '')}`; }
  else if (t.closest('[data-evtest]')) { $('#evOut').textContent = 'Deneniyor…'; $('#evOut').innerHTML = evMsg(await window.pusula.evdsTest()); }
  else if (t.closest('[data-evdel]')) { await window.pusula.evdsKeyDel(); toast('EVDS anahtarı silindi.'); rEvds(); }
  else if (t.closest('[data-bkv]')) { const r = await window.pusula.backupVerify(); $('#bkvOut').innerHTML = r.ok ? `<span class="up">Yedek açıldı</span>: ${esc(r.file)} (varlık/işlem ${esc(r.backup)}; şu an ${esc(r.now)}; ${r.n} günlük yedek${r.ext ? ', bulut klasörüne de kopyalanıyor' : ', bulut klasörü seçilmemiş'}).` : `<span class="dn">${esc(r.err)}</span>`; }
  else if (t.closest('[data-diag]')) {
    if (DESK && !S.ver) S.ver = await window.pusula.version().catch(() => null);
    const by = {}; Object.values(S.assets).forEach(a => by[a.type] = (by[a.type] || 0) + 1);
    const d = { app: S.ver || null, at: new Date().toISOString(), counts: { assets: by, txns: Object.keys(S.txns).length, divs: Object.keys(S.divs || {}).length, cash: (S.settings.cash || []).length }, health: S.health || null, lastRefresh: S.settings.lastRefresh ? { at: S.settings.lastRefresh.at, errors: (S.settings.lastRefresh.errors || []).slice(0, 40) } : null, checks: dataChecks().map(x => ({ lvl: x.lvl, txt: strip(x.txt).replace(/\d[\d.,]*/g, '#') })) };
    const blob = new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }), u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = `pusula-tanilama-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }
});
document.addEventListener('change', async e => { const c = e.target.closest('[data-ck2]'); if (!c) return; S.settings.ck2 = { ...(S.settings.ck2 || {}), [c.dataset.ck2]: c.checked ? today() : 0 }; await putSettings(); rHealth(); });

/* ================= Yatırım dağıtıcı: tutarı hedeflere ve metriklere göre dağıtır, nedenleriyle ================= */
const strip = h => String(h || '').replace(/<[^>]+>/g, '');
function fundMetric(sym) {
  const all = fonRows(); if (!all.length) return null; const r = all.find(x => x.kod === sym); if (!r || r.g1y == null) return null;
  const L = all.filter(x => x.tip === r.tip && x.tur === r.tur && x.g1y != null).sort((a, b) => b.g1y - a.g1y), i = L.findIndex(x => x.kod === sym);
  const med = L.length ? L[L.length >> 1].g1y : null, c12 = cpiN(12);
  return { g: r.g1y / 100, rank: i + 1, n: L.length, med: med != null ? med / 100 : null, real: c12 != null ? (1 + r.g1y / 100) / (1 + c12) - 1 : null, tur: r.tur };
}
function scoreAsset(a, P, w) {
  const s = sig(a), c = s?.comb, t = c?.t, pro = [], con = []; let sc = 50, out = null;
  if (a.risky) out = 'riskli listende';
  else if (a.type === 'hisse' && riskOf(a.sym, a).n) out = 'son dönemde risk haberi var';
  else if (staleDays(a)) out = `fiyatı ${staleDays(a)} gündür güncellenmemiş`;
  else if (c && (c.label === 'SAT' || c.label === 'GÜÇLÜ SAT')) out = `sinyal ${c.label} (puan ${c.score})`;
  if (out) return { out };
  if (c) { sc += c.score * .5; (c.score >= 20 ? pro : c.score <= -5 ? con : []).push(`sinyal ${c.label} (${c.score > 0 ? '+' : ''}${c.score})`); }
  else con.push('sinyal için fiyat geçmişi az');
  if (t && t.rsi != null) { if (t.rsi > 75) { sc -= 15; con.push(`RSI ${fmt(t.rsi, 0)}: kısa vadede ısınmış`); } else if (t.rsi < 35) { sc += 8; pro.push(`RSI ${fmt(t.rsi, 0)}: ucuzlamış`); } }
  if (t && t.last && t.zone && t.last <= t.zone[1] * 1.01) { sc += 6; pro.push('fiyat alım bölgesinde'); }
  if (s?.ch?.pend) con.push('sinyal değişimi onay bekliyor');
  if (a.type === 'hisse') {
    const k = karne(a); sc += Math.min(4, k.good.length) * 5 - Math.min(4, k.bad.length) * 6;
    const V = valOf(a); if (V && V.mos != null && !V.few) { if (V.mos > .2) { sc += 10; pro.push(`fiyat adil değerin %${fmt(V.mos / (1 + V.mos) * 100, 0)} altında`); } else if (V.mos < -.15) { sc -= 10; con.push(`fiyat adil değerin %${fmt(-V.mos / (1 + V.mos) * 100, 0)} üstünde`); } }
    k.good.slice(0, 2).forEach(x => pro.push(strip(x).replace(/\.$/, ''))); k.bad.slice(0, 2).forEach(x => con.push(strip(x).replace(/\.$/, '')));
  } else if (a.type === 'fon') {
    const f = fundMetric(a.sym);
    if (f) { const q = f.rank / f.n; if (q <= .25) { sc += 15; pro.push(`türünde ilk %25 (${f.rank}/${f.n}, 1 yıl ${fpct(f.g)})`); } else if (q > .75) { sc -= 15; con.push(`türünde son %25 (${f.rank}/${f.n})`); } else pro.push(`türünde ${f.rank}/${f.n}`);
      if (f.real != null) { if (f.real < 0) { sc -= 10; con.push(`son 1 yılda enflasyonun altında (reel ${fpct(f.real)})`); } else if (f.real > .1) { sc += 5; pro.push(`reel getiri ${fpct(f.real)}`); } } }
  }
  if (w > .15) { sc -= 20; con.push(`zaten portföyün %${fmt(w * 100, 0)}'i`); } else if (w > .10) { sc -= 8; con.push(`portföyün %${fmt(w * 100, 0)}'i`); }
  return { sc: Math.max(0, Math.min(120, sc)), pro, con };
}
function allocate(amount, withWatch) {
  let RQ = null; try { RQ = riskPro(); } catch (e) { } const rcOf = sym => { if (!RQ) return null; const i = RQ.R.findIndex(x => x.p.sym === sym); return i >= 0 ? { rc: RQ.rc[i], w: RQ.w[i] } : null; };
  const P = portfolio(), T = targets(), cash = cashTL(), tsum = TGC.reduce((s, k) => s + (+T[k] || 0), 0);
  const V = {}; TGC.forEach(k => V[k] = 0); P.pos.filter(p => p.qty > 0).forEach(p => { if (V[p.type] != null) V[p.type] += p.value; }); V.nakit = cash;
  const tot = Object.values(V).reduce((a, b) => a + b, 0), after = tot + amount, cls = {}, why = {};
  if (tsum > 0) {
    const need = {}; TGC.forEach(k => need[k] = Math.max(0, after * (+T[k] || 0) / tsum - V[k])); const ns = Object.values(need).reduce((a, b) => a + b, 0);
    TGC.forEach(k => { cls[k] = ns > 0 ? amount * need[k] / ns : amount * (+T[k] || 0) / tsum; const cur = tot ? V[k] / tot : 0, tg = (+T[k] || 0) / tsum; why[k] = `şu an %${fmt(cur * 100, 1)}, hedef %${fmt(tg * 100, 0)}`; });
  } else {
    const base = CLASSES.filter(k => V[k] > 0); const bs = base.reduce((s, k) => s + V[k], 0);
    CLASSES.forEach(k => { cls[k] = bs ? amount * V[k] / bs : amount / CLASSES.length; why[k] = 'hedef dağılım girilmediği için bugünkü ağırlığa göre'; });
  }
  const lines = [], skipped = [], moved = [];
  const order = TGC.filter(k => cls[k] >= 1).sort((a, b) => cls[b] - cls[a]);
  let carry = 0;
  for (const k of order) {
    let amt = cls[k]; if (k === 'nakit') { lines.push({ k, amt, rows: [], note: 'Nakit payın hedefin altında; bu kısmı mevduatta/para piyasasında tut.' }); continue; }
    const held = P.pos.filter(p => p.qty > 0 && p.type === k).map(p => p.sym);
    const cand = Object.values(S.assets).filter(a => a.type === k && (held.includes(a.sym) || (withWatch && isWatch(a) && (a.px || []).length >= 30)));
    const scored = [];
    for (const a of cand) { const p = P.pos.find(q => q.sym === a.sym), w = p && tot ? p.value / tot : 0, r = scoreAsset(a, P, w); if (r.out) { skipped.push({ a, why: r.out }); continue; } const rq = rcOf(a.sym); if (rq && rq.rc > .2 && rq.rc > rq.w * 1.4) { r.sc = Math.max(0, r.sc - 12); r.con.push(`riskin %${fmt(rq.rc * 100, 0)}'ini taşıyor (ağırlığı %${fmt(rq.w * 100, 0)})`); } if (!held.includes(a.sym) && (!sig(a)?.comb || sig(a).comb.score < 20)) continue; scored.push({ a, w, ...r, held: held.includes(a.sym) }); }
    const ok = scored.filter(x => x.sc > 0);
    if (!ok.length) { carry += amt; moved.push(k); continue; }
    let ssum = ok.reduce((s, x) => s + x.sc, 0); ok.forEach(x => x.amt = amt * x.sc / ssum);
    const cap = ok.length > 1 ? amt * .5 : amt; let extra = 0; ok.forEach(x => { if (x.amt > cap) { extra += x.amt - cap; x.amt = cap; } });
    if (extra) { const rest = ok.filter(x => x.amt < cap), rs = rest.reduce((s, x) => s + x.sc, 0); rest.forEach(x => x.amt += rs ? extra * x.sc / rs : 0); }
    const minA = Math.max(250, amt * .05); let small = ok.filter(x => x.amt < minA); if (small.length && small.length < ok.length) { const sm = small.reduce((s, x) => s + x.amt, 0); const big = ok.filter(x => x.amt >= minA), bs = big.reduce((s, x) => s + x.amt, 0); big.forEach(x => x.amt += sm * x.amt / bs); small.forEach(x => { x.amt = 0; x.con.push('payı çok küçük kaldığı için bu ay atlandı'); }); }
    lines.push({ k, amt, rows: ok.filter(x => x.amt > 0).sort((p, q) => q.amt - p.amt) });
  }
  if (carry > 0) { const L = lines.filter(l => l.k !== 'nakit' && l.rows.length); const ls = L.reduce((s, l) => s + l.amt, 0); if (ls) L.forEach(l => { const add = carry * l.amt / ls; l.amt += add; l.rows.forEach(r => r.amt += add * r.amt / (l.amt - add)); }); else lines.push({ k: 'nakit', amt: carry, rows: [], note: 'Uygun aday bulunamayan sınıfların payı: nakitte beklet.' }); }
  return { amount, lines, skipped, moved, why, cls, T, tsum, V, tot };
}
function rAlloc() {
  const box = $('#alBox'); if (!box) return;
  const amt = C.num($('#alAmt')?.value), ww = $('#alWatch')?.checked;
  if (!(amt > 0)) { box.innerHTML = '<p class="sm mut" style="margin:0">Yatırmayı düşündüğün tutarı yaz; hedef dağılımına, sinyallere, değerlemeye, fon sıralamasına ve risk uyarılarına göre nereye ne kadar koyabileceğini nedenleriyle göstereyim.</p>'; return; }
  const R = allocate(amt, ww), unit = (a, v) => { const L = lastOf(a).v; if (!L) return ''; const q = v / L; return a.type === 'hisse' ? (q >= 1 ? `~${fmt(Math.floor(q), 0)} adet` : '<span class="dn">1 adet bile değil</span>') : a.type === 'fon' ? `~${fmt(q, 0)} pay` : `~${fmt(q, q < 1 ? 4 : 2)} ${a.type === 'emtia' ? 'birim' : ''}`; };
  box.innerHTML = `<div class="scroll"><table><thead><tr><th>Varlık</th><th class="n">Tutar</th><th class="n">Yaklaşık</th><th>Neden</th></tr></thead><tbody>${R.lines.map(l => `<tr class="grp"><td colspan="2">${badgeSvg(l.k, 16) || ''} ${CLS_AD[l.k] || l.k}: ${fm(l.amt)}</td><td colspan="2" class="xs" style="font-weight:400">${esc(R.why[l.k] || '')}${R.moved.length && l.k !== 'nakit' ? '' : ''}</td></tr>` + (l.note ? `<tr><td colspan="4" class="sm">${esc(l.note)}</td></tr>` : '') + l.rows.map(x => `<tr><td>${ico(x.a.type, x.a.sym)}<b>${esc(x.a.sym)}</b>${x.held ? '' : ' <span class="tag xs">yeni</span>'}<br><span class="xs mut">puan ${fmt(x.sc, 0)}</span></td><td class="n"><b>${fm(x.amt)}</b><br><span class="xs mut">%${fmt(x.amt / R.amount * 100, 0)}</span></td><td class="n sm">${unit(x.a, x.amt)}</td>
    <td class="sm">${x.pro.slice(0, 3).map(p => `<span class="up">+</span> ${esc(p)}`).join('<br>')}${x.con.length ? (x.pro.length ? '<br>' : '') + x.con.slice(0, 3).map(p => `<span class="dn">−</span> ${esc(p)}`).join('<br>') : ''}</td></tr>`).join('')).join('')}</tbody></table></div>
    ${R.moved.length ? `<p class="sm" style="margin:10px 0 0">${R.moved.map(k => CLS_AD[k]).join(', ')} için uygun aday çıkmadı (hepsi SAT sinyalinde, riskli ya da fiyatı eski); o pay diğer sınıflara dağıtıldı.</p>` : ''}
    ${R.skipped.length ? `<details style="margin-top:10px"><summary class="sm">Bu ay dışarıda bırakılanlar (${R.skipped.length})</summary><ul class="li2">${R.skipped.map(x => `<li><b>${esc(x.a.sym)}</b>: ${esc(x.why)}</li>`).join('')}</ul></details>` : ''}
    <p class="xs mut" style="margin:10px 0 0">Nasıl dağıttım: önce sınıflar arasında hedefin altında kalanlara (hedef yoksa bugünkü ağırlığa göre); sonra sınıf içinde puana göre. Puan 50'den başlar; sinyal puanının yarısı eklenir, RSI, alım bölgesi, karne (hisse) ya da türündeki sıralama ve reel getiri (fon) ile portföydeki ağırlık puanı artırır ya da azaltır. SAT sinyalli, riskli listedeki, risk haberli ve fiyatı eski olanlar alınmaz; bir varlığa sınıf payının yarısından fazlası gitmez. Kurallara dayalı bir hesap, yatırım tavsiyesi değildir; komisyon dahil değildir.</p>`;
}
document.addEventListener('input', e => { if (e.target.id === 'alAmt') { clearTimeout(window.__alT); window.__alT = setTimeout(rAlloc, 300); } });
document.addEventListener('change', e => { if (e.target.id === 'alWatch') rAlloc(); });

/* ================= Bedelsiz/bölünme, temettü ve nakit ================= */
// İşlemlerin bedelsiz/bölünmeye göre düzeltilmiş görünümü (kayıtlar değişmez; onaylanan olaylar uygulanır)
var txC = { k: null, a: null, v: null };
function splitF(a, d) { let f = 1; for (const [sd, r] of (a && a.spl) || []) if (sd > d && a.splDo && a.splDo[sd] === 1) f *= r; return f; }
function TX() {
  if (txC.k === S.txns && txC.a === S.assets && txC.v) return txC.v;
  const v = Object.values(S.txns).map(t => { const a = S.assets[t.sym], f = a && a.spl ? splitF(a, t.d) : 1; return f === 1 ? t : { ...t, qty: +t.qty * f, price: +t.price / f, adj: f }; });
  txC = { k: S.txns, a: S.assets, v }; return v;
}
const invalTX = () => { txC.v = null; };
function pendingSplits() {
  const out = [], td = today();
  for (const a of Object.values(S.assets)) {
    if (!a.spl || !a.spl.length) continue; const tx = Object.values(S.txns).filter(t => t.sym === a.sym && t.d); if (!tx.length) continue;
    const first = tx.reduce((m, t) => t.d < m ? t.d : m, '9999');
    for (const [d, r] of a.spl) {
      if (!(d > first && d <= td) || (a.splDo && a.splDo[d] != null)) continue;
      const q = tx.filter(t => t.d < d).reduce((s, t) => s + (t.side === 'AL' ? +t.qty : -t.qty) * splitF({ ...a, spl: a.spl.filter(x => x[0] < d) }, t.d), 0);
      if (q <= 1e-9) continue;
      const zero = tx.find(t => t.side === 'AL' && !(+t.price > 0) && Math.abs(dayDiff(t.d, d)) <= 45);
      out.push({ a, d, r, q, zero });
    }
  }
  return out;
}
function splitCard() {
  const L = pendingSplits(); if (!L.length) return '';
  return `<div class="card" style="margin-top:24px;border-color:var(--gold)"><h3>Bedelsiz / bölünme kontrolü</h3>
    <p class="sm" style="margin-top:0">Bu hisselerde, ilk alışından sonra bedelsiz sermaye artırımı ya da bölünme olmuş. Fiyat geçmişi buna göre düzeltilmiş geliyor; senin adet ve maliyetin de düzeltilmezse kâr/zarar yanlış görünür. Düzeltme kayıtlarını değiştirmez, toplam maliyetin aynı kalır; yalnızca adet artar ve adet başı maliyet düşer. Geri alınabilir.</p>
    <table><tbody>${L.map(x => `<tr><td>${ico('hisse', x.a.sym)}<b>${esc(x.a.sym)}</b><br><span class="xs mut">${dtr(x.d)}</span></td>
      <td class="sm">${x.r > 1 ? `%${fmt((x.r - 1) * 100, 2)} bedelsiz / bölünme: 1 hisse → ${fmt(x.r, 4)} hisse` : `Hisse birleşmesi: ${fmt(1 / x.r, 2)} hisse → 1 hisse`}<br>O tarihte elindeki <b>${fmt(x.q, 2)}</b> adet → <b>${fmt(x.q * x.r, 2)}</b> adet olur.${x.zero ? `<br><span class="dn">${dtr(x.zero.d)} tarihinde ${fmt(+x.zero.qty, 2)} adet 0 fiyatlı alış girmişsin; bedelsizi zaten girdiysen "Zaten girdim"i seç.</span>` : ''}</td>
      <td class="n" style="white-space:nowrap"><button class="sm" data-spl="${esc(x.a.sym)}|${x.d}|1">Düzelt</button> <button class="ghost sm" data-spl="${esc(x.a.sym)}|${x.d}|0">Zaten girdim</button></td></tr>`).join('')}</tbody></table></div>`;
}
function splitDoneList(a) {
  const L = Object.entries(a.splDo || {}); if (!L.length) return '';
  return `<p class="xs mut" style="margin:8px 0 0">Bedelsiz/bölünme: ${L.map(([d, v]) => `${dtr(d)} ${v === 1 ? 'uygulandı' : 'yoksayıldı'} <a href="#" data-splundo="${esc(a.sym)}|${d}">geri al</a>`).join(' · ')}</p>`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-spl],[data-splundo]'); if (!b) return; e.preventDefault();
  const [sym, d, v] = (b.dataset.spl || b.dataset.splundo).split('|'), a = S.assets[sym]; if (!a) return;
  a.splDo = { ...(a.splDo || {}) }; if (b.dataset.splundo) delete a.splDo[d]; else a.splDo[d] = +v;
  invalTX(); cache.clear && cache.clear(); await putAsset(a); toast(b.dataset.splundo ? `${sym} ${dtr(d)} kararı geri alındı.` : +v ? `${sym} adet ve maliyeti ${dtr(d)} bedelsizine göre düzeltildi.` : `${sym} ${dtr(d)} olayı yoksayıldı.`); renderNow();
});

// Temettüler: ayrı koleksiyonda (işlem listesini etkilemez)
const DIV_TAX = { TRY: .15, USD: .20 };
const usdAt = d => { const u = S.bench && S.bench.usd; if (!u || !u.length) return null; let v = null; for (const r of u) { if (r[0] > d) break; v = r[1]; } return v; };
function divOf(sym) { return Object.values(S.divs || {}).filter(x => !sym || x.sym === sym); }
function divSuggest() {
  const out = [], tx = TX(), pend = new Set(pendingSplits().map(x => x.a.sym)), since = new Date(Date.now() - 550 * 864e5).toISOString().slice(0, 10);
  for (const a of Object.values(S.assets)) {
    if (a.type !== 'hisse' || !a.dvs || !a.dvs.length || pend.has(a.sym)) continue;
    const my = tx.filter(t => t.sym === a.sym && t.d); if (!my.length) continue;
    for (const [d, amt] of a.dvs) {
      if (d < since || d > today()) continue; const id = `${a.sym}-${d}`; if ((S.divs || {})[id] || (a.divNo || {})[d]) continue;
      const q = my.filter(t => t.d < d).reduce((s, t) => s + (t.side === 'AL' ? +t.qty : -t.qty), 0); if (q <= 1e-9) continue;
      const cur = (a.dvCur || (a.mkt === 'US' ? 'USD' : 'TRY')).toUpperCase(), fx = cur === 'TRY' ? 1 : cur === 'USD' ? (usdAt(d) || a.fx) : a.fx;
      if (!fx) continue; const gross = q * amt * fx, rate = DIV_TAX[cur] ?? .2;
      out.push({ a, d, id, q, amt, cur, gross, net: gross * (1 - rate), rate });
    }
  }
  return out.sort((x, y) => y.d.localeCompare(x.d));
}
function divCard() {
  const L = divSuggest(), all = divOf(), yr = today().slice(0, 4), ytd = all.filter(x => x.d.startsWith(yr)).reduce((s, x) => s + x.net, 0), tot = all.reduce((s, x) => s + x.net, 0);
  if (!L.length && !all.length) return `<div class="card" style="margin-top:24px"><h3>Temettüler</h3><p class="sm mut" style="margin:0 0 10px">Hisselerinden aldığın temettüler burada toplanır ve getirine eklenir. Önceki ödemeler bulununca otomatik öneri çıkar; istersen elle de ekleyebilirsin.</p>${divForm()}</div>`;
  return `<div class="card" style="margin-top:24px"><h3>Temettüler</h3>
    <p class="sm" style="margin-top:0">Kayıtlı net temettü: bu yıl <b>${fm(ytd)}</b> · toplam <b>${fm(tot)}</b>. Getiri ve yıllık getiri hesabına dahil.</p>
    ${L.length ? `<h3 style="font-size:15px">Kaydedilmemiş ödemeler (öneri)</h3><table><thead><tr><th>Hisse</th><th>Hak kullanım</th><th class="n">Adet</th><th class="n">Hisse başı</th><th class="n">Brüt (TL)</th><th class="n">Net (TL)</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td>${ico('hisse', x.a.sym)}<b>${esc(x.a.sym)}</b></td><td>${dtr(x.d)}</td><td class="n">${fmt(x.q, 2)}</td><td class="n">${fmt(x.amt, 4)} ${x.cur === 'TRY' ? 'TL' : esc(x.cur)}</td><td class="n">${fm(x.gross)}</td><td class="n"><input data-dvnet="${esc(x.id)}" inputmode="decimal" style="width:110px;text-align:right" value="${esc(fmt(x.net, 2))}" aria-label="Net tutar"></td>
      <td class="n" style="white-space:nowrap"><button class="sm" data-dvok="${esc(x.id)}" data-g="${x.gross}" data-c="${esc(x.cur)}">Kaydet</button> <button class="ghost sm" data-dvno="${esc(x.id)}">Almadım</button></td></tr>`).join('')}</tbody></table>
      <p class="xs mut" style="margin:6px 0 0">Net tutar tahmini: BIST %15, ABD %20 kaynakta kesinti. Hesabına geçen tutar farklıysa kutuya onu yaz. Hisse başı tutar sonraki bölünmelere göre düzeltilmiş olabilir; toplam tutar değişmez.</p>` : ''}
    ${all.length ? `<details style="margin-top:12px"><summary class="sm">Kayıtlı temettüler (${all.length})</summary><table><tbody>${all.sort((x, y) => y.d.localeCompare(x.d)).map(x => `<tr><td><b>${esc(x.sym)}</b></td><td>${dtr(x.d)}</td><td class="n">${fm(x.net)}</td><td class="xs mut">${x.src === 'elle' ? 'elle' : 'öneriden'}</td><td class="n"><button class="ghost sm" data-dvdel="${esc(x.id)}">Sil</button></td></tr>`).join('')}</tbody></table></details>` : ''}
    <div style="margin-top:12px">${divForm()}</div></div>`;
}
function divForm() {
  const held = [...new Set(TX().filter(t => S.assets[t.sym]?.type === 'hisse').map(t => t.sym))].sort();
  return `<details><summary class="sm">Elle temettü ekle</summary><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:8px">
    <div><label for="dvSym">Hisse</label><select id="dvSym">${held.map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
    <div><label for="dvDate">Ödeme tarihi</label><input id="dvDate" type="date" value="${today()}"></div>
    <div><label for="dvNet">Hesaba geçen net tutar (TL)</label><input id="dvNet" inputmode="decimal" style="width:150px"></div>
    <button class="sm" data-dvadd>Ekle</button></div></details>`;
}
const putDiv = x => { S.divs = { ...(S.divs || {}), [x.id]: x }; return w('divs/' + sid(x.id), x); };
document.addEventListener('click', async e => {
  const ok = e.target.closest('[data-dvok]'), no = e.target.closest('[data-dvno]'), del = e.target.closest('[data-dvdel]'), add = e.target.closest('[data-dvadd]');
  if (ok) { const id = ok.dataset.dvok, [sym, ...dd] = id.split('-'), d = dd.join('-'), inp = document.querySelector(`[data-dvnet="${CSS.escape(id)}"]`), net = C.num(inp && inp.value); if (!(net > 0)) { toast('Net tutarı yaz.'); return; } await putDiv({ id, sym, d, net, gross: +ok.dataset.g, cur: ok.dataset.c, src: 'oneri' }); toast(`${sym} temettüsü kaydedildi: ${fm(net)}`); renderNow(); }
  else if (no) { const id = no.dataset.dvno, [sym, ...dd] = id.split('-'), a = S.assets[sym]; if (!a) return; a.divNo = { ...(a.divNo || {}), [dd.join('-')]: 1 }; await putAsset(a); renderNow(); }
  else if (del) { const id = del.dataset.dvdel; const o = { ...(S.divs || {}) }; delete o[id]; S.divs = o; await w('divs/' + sid(id), null); toast('Temettü kaydı silindi.'); renderNow(); }
  else if (add) { const sym = $('#dvSym').value, d = $('#dvDate').value, net = C.num($('#dvNet').value); if (!sym || !d || !(net > 0)) { toast('Hisse, tarih ve tutarı gir.'); return; } await putDiv({ id: `${sym}-${d}`, sym, d, net, src: 'elle' }); toast(`${sym} temettüsü eklendi.`); renderNow(); }
});

// Nakit ve mevduat (Ayarlar'da saklanır; dağılım ve hedeflere katılır)
const fxNow = c => c === 'TRY' ? 1 : c === 'USD' ? ((S.bench && S.bench.usd && S.bench.usd.length && S.bench.usd[S.bench.usd.length - 1][1]) || null) : c === 'EUR' ? ((S.bench && S.bench.eur && S.bench.eur.length && S.bench.eur[S.bench.eur.length - 1][1]) || null) : null;
function cashItems() { return (S.settings.cash || []).map(x => ({ ...x, tl: (+x.amt || 0) * (fxNow(x.cur || 'TRY') || 0), nofx: !fxNow(x.cur || 'TRY') })); }
const cashTL = () => cashItems().reduce((s, x) => s + x.tl, 0);
function rCash() {
  const box = $('#cashBox'); if (!box) return; const L = cashItems(), tot = L.reduce((s, x) => s + x.tl, 0), P = portfolio(), all = P.value + tot;
  box.innerHTML = `${L.length ? `<table><thead><tr><th>Hesap</th><th class="n">Tutar</th><th class="n">TL karşılığı</th><th class="n">Yıllık faiz</th><th></th></tr></thead><tbody>${L.map((x, i) => `<tr><td>${esc(x.name || 'Nakit')}</td><td class="n">${fmt(+x.amt || 0, 2)} ${esc(x.cur || 'TRY')}</td><td class="n">${x.nofx ? '<span class="mut">kur yok</span>' : fm(x.tl)}</td><td class="n">${x.rate ? '%' + fmt(+x.rate, 1) : '—'}</td><td class="n"><button class="ghost sm" data-cashdel="${i}">Sil</button></td></tr>`).join('')}</tbody></table>
    <p class="sm" style="margin:10px 0 0">Nakit toplamı <b>${fm(tot)}</b> · nakit dahil toplam varlık <b>${fm(all)}</b> · nakit payı <b>%${fmt(all ? tot / all * 100 : 0, 1)}</b></p>` : '<p class="sm mut" style="margin:0">Kenarda bekleyen para (vadesiz, vadeli mevduat, döviz hesabı) dağılıma ve hedeflere katılsın diye buraya ekle.</p>'}
    <div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">
      <div><label for="cashName">Hesap adı</label><input id="cashName" placeholder="ör. Vadeli mevduat" style="width:170px"></div>
      <div><label for="cashAmt">Tutar</label><input id="cashAmt" inputmode="decimal" style="width:130px"></div>
      <div><label for="cashCur">Para birimi</label><select id="cashCur"><option>TRY</option><option>USD</option><option>EUR</option></select></div>
      <div><label for="cashRate">Yıllık faiz % (isteğe bağlı)</label><input id="cashRate" inputmode="decimal" style="width:110px"></div>
      <button class="sm" data-cashadd>Ekle</button></div>`;
}
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-cashadd]'), d = e.target.closest('[data-cashdel]');
  if (a) { const amt = C.num($('#cashAmt').value); if (!(amt > 0)) { toast('Tutarı yaz.'); return; } S.settings.cash = [...(S.settings.cash || []), { name: $('#cashName').value.trim() || 'Nakit', amt, cur: $('#cashCur').value, rate: C.num($('#cashRate').value) || null }]; await putSettings(); toast('Nakit eklendi.'); renderNow(); }
  else if (d) { const L = (S.settings.cash || []).slice(); L.splice(+d.dataset.cashdel, 1); S.settings.cash = L; await putSettings(); renderNow(); }
});

/* ================= Emtia ve kripto: etkenler, konumlanma, kurum beklentileri ================= */
const MK_AD = { gold: 'Altın', silver: 'Gümüş', oil: 'Petrol (Brent)', copper: 'Bakır', platinum: 'Platin' };
const MK_USD = { gold: 'GC=F', silver: 'SI=F', oil: 'BZ=F', copper: 'HG=F', platinum: 'PL=F' };
const MK_KEY = { gold: /gold|altın|ons\b/i, silver: /silver|gümüş/i, oil: /oil|brent|crude|petrol/i, copper: /copper|bakır/i, platinum: /platinum|platin/i };
const DRV_AD = { 'GC=F': 'Ons altın', 'SI=F': 'Ons gümüş', 'DX-Y.NYB': 'Dolar endeksi (DXY)', '^TNX': 'ABD 10 yıllık faiz', '^IRX': 'ABD 3 aylık faiz (Fed beklentisi)', 'BZ=F': 'Brent petrol', 'CL=F': 'WTI petrol', '^VIX': 'VIX korku endeksi', '^GSPC': 'S&P 500', 'HG=F': 'Bakır', 'PL=F': 'Platin', 'USDTRY=X': 'Dolar/TL', '^NDX': 'Nasdaq 100', 'BTC-USD': 'Bitcoin' };
const YLD = new Set(['^TNX', '^IRX']);
const MK_TXT = {
  gold: ['<b>Reel faiz:</b> ABD faizleri enflasyonun üzerine çıktıkça faiz getirmeyen altını tutmanın maliyeti artar; genelde altını baskılar.', '<b>Dolar:</b> altın dolarla fiyatlanır; dolar endeksi güçlenince ons altın çoğu zaman geriler.', '<b>Fed beklentisi:</b> faiz indirimi beklentisi artarsa altın destek bulur; sıkı (şahin) mesajlar baskılar.', '<b>Merkez bankaları ve ETF\'ler:</b> son yıllarda merkez bankaları en güçlü alıcılardan; ETF giriş-çıkışları kısa vadeli yönü belirler.', '<b>Korku ve jeopolitik risk:</b> savaş, kriz ve piyasa çalkantısı güvenli liman talebini artırır.', '<b>Petrol ve enflasyon beklentisi:</b> petrol yükselişi enflasyon beklentisini, o da altın talebini artırabilir.', '<b>Gram altın (TL):</b> ons × dolar/TL ÷ 31,10. Ons yatay kalsa bile TL\'nin değer kaybı gram altını yükseltir.'],
  silver: ['<b>Değerli metal yönü:</b> faiz, dolar ve Fed beklentisi altında olduğu gibi gümüşü de etkiler; ama hareketleri genelde daha serttir.', '<b>Sanayi talebi:</b> talebin yarıdan fazlası sanayiden (güneş paneli, elektronik, elektrikli araç); küresel büyüme ve bakır fiyatı ipucu verir.', '<b>Altın/gümüş oranı:</b> tarihsel ortalamanın çok üstündeyse gümüş altına göre ucuz sayılır.', '<b>Gram gümüş (TL):</b> ons × dolar/TL ÷ 31,10.'],
  oil: ['<b>OPEC+ kararları:</b> üretim kotaları arzı doğrudan belirler.', '<b>Stoklar:</b> ABD Enerji Bakanlığı\'nın (EIA) haftalık stok verisi beklentiden düşükse fiyatı destekler.', '<b>Küresel büyüme ve Çin talebi.</b>', '<b>Jeopolitik arz riskleri:</b> Orta Doğu, Hürmüz Boğazı, yaptırımlar.', '<b>Dolar ve ABD kaya petrolü üretimi.</b>'],
  copper: ['<b>Çin talebi:</b> dünya tüketiminin yaklaşık yarısı; inşaat ve sanayi verileri.', '<b>Enerji dönüşümü:</b> elektrik şebekeleri, elektrikli araçlar ve veri merkezleri bakır yoğun.', '<b>Arz kesintileri:</b> Şili, Peru, Kongo madenlerindeki aksaklıklar.', '<b>Dolar ve küresel büyüme beklentisi.</b>'],
  platinum: ['<b>Otomotiv:</b> katalitik konvertör talebi (özellikle dizel).', '<b>Arz:</b> üretimin büyük kısmı Güney Afrika\'da; elektrik ve madencilik sorunları arzı kısar.', '<b>Değerli metal yönü:</b> altınla birlikte hareket etme eğilimi.'],
  coin: ['<b>Küresel likidite ve faiz:</b> faiz indirimi beklentisi ve zayıf dolar kriptoyu destekler.', '<b>Risk iştahı:</b> son yıllarda Nasdaq gibi teknoloji hisseleriyle birlikte hareket etme eğiliminde.', '<b>ETF ve kurumsal akımlar:</b> spot ETF giriş-çıkışları ve şirket hazinelerinin alımları.', '<b>Kaldıraç:</b> fonlama oranı yüksek pozitifse uzun pozisyonlar kalabalıktır; zorunlu kapanışlar sert düşüş yaratabilir.', '<b>Düzenleme ve borsa güvenliği:</b> yasal kararlar ve borsa saldırıları ani fiyat hareketlerine yol açar.', '<b>Bitcoin dominansı:</b> yükselirse altcoinler genelde Bitcoin\'in gerisinde kalır.']
};
function mkKind(a) {
  if (a.type === 'coin') return null;
  if (a.src && ({ 'GC=F': 'gold', 'SI=F': 'silver', 'BZ=F': 'oil', 'CL=F': 'oil', 'HG=F': 'copper', 'PL=F': 'platinum' })[a.src]) return ({ 'GC=F': 'gold', 'SI=F': 'silver', 'BZ=F': 'oil', 'CL=F': 'oil', 'HG=F': 'copper', 'PL=F': 'platinum' })[a.src];
  if (GOLD_SET.has(trKey(a.sym))) return 'gold';
  const s = (a.sym + ' ' + (a.name || '')).toLocaleUpperCase('tr-TR');
  return /ALTIN|XAU|GOLD/.test(s) ? 'gold' : /GÜMÜŞ|GUMUS|XAG|SILVER/.test(s) ? 'silver' : /BRENT|PETROL/.test(s) ? 'oil' : /BAKIR|COPPER/.test(s) ? 'copper' : /PLATİN|PLATIN/.test(s) ? 'platinum' : null;
}
const coinB = s => String(s).toUpperCase().replace(/(TRY|USDT|USD)$/, '').replace(/[^A-Z0-9]/g, '');
let mkTmp = {};
const MKD = () => { const m = S.mk || {}, t = mkTmp; return { px: { ...(m.px || {}), ...(t.px || {}) }, kinds: { ...(m.kinds || {}), ...(t.kinds || {}) }, coins: { ...(m.coins || {}), ...(t.coins || {}) }, fng: t.fng || m.fng, cg: t.cg || m.cg, at: m.at }; };
function dmap(ser, diff) { const m = new Map(); for (let i = 1; i < (ser || []).length; i++) m.set(ser[i][0], diff ? ser[i][1] - ser[i - 1][1] : ser[i][1] / ser[i - 1][1] - 1); return m; }
function corrOf(a, b, days, bd) {
  const A = dmap(a), B = dmap(b, bd), ks = [...A.keys()].filter(k => B.has(k)).slice(-days); if (ks.length < 30) return null;
  const x = ks.map(k => A.get(k)), y = ks.map(k => B.get(k)), mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx && syy ? { r: sxy / Math.sqrt(sxx * syy), beta: sxy / syy } : null;
}
const chgN = (ser, n, diff) => { if (!ser || ser.length <= n) return null; const a = ser[ser.length - 1][1], b = ser[ser.length - 1 - n][1]; return diff ? a - b : a / b - 1; };
const fchg = (v, y) => v == null ? '—' : y ? `<span class="${cls(v)}">${v > 0 ? '+' : '−'}${fmt(Math.abs(v * 100), 0)} bp</span>` : `<span class="${cls(v)}">${fpct(v)}</span>`;
const PEER = { 'GC=F': ['SI=F', 'PL=F'], 'SI=F': ['GC=F', 'PL=F'], 'PL=F': ['GC=F', 'SI=F'], 'BZ=F': ['CL=F'], 'HG=F': [] };
function driverTable(target, drvs, P) {
  const T = P[target]; if (!T) return '';
  const rows = drvs.filter(s => s !== target && P[s] && s !== 'USDTRY=X').map(s => {
    const y = YLD.has(s), c90 = corrOf(T, P[s], 90, y), c1y = corrOf(T, P[s], 250, y), m1 = chgN(P[s], 21, y), m3 = chgN(P[s], 63, y), last = P[s][P[s].length - 1][1];
    const peer = (PEER[target] || []).includes(s), eff = c90 && m1 != null && !peer ? c90.beta * m1 : null, strong = c90 && Math.abs(c90.r) >= .25;
    const yor = !c90 ? '—' : peer ? '<span class="mut">birlikte hareket eden metal</span>' : !strong ? '<span class="mut">zayıf ilişki</span>' : eff > .002 ? '<span class="up">destekledi</span>' : eff < -.002 ? '<span class="dn">baskıladı</span>' : '<span class="mut">etkisiz</span>';
    return { s, h: `<tr><td>${esc(DRV_AD[s] || s)}</td><td class="n">${esc(fmt(last, y || last >= 10 ? 2 : 3))}${y ? '%' : ''}</td><td class="n">${fchg(m1, y)}</td><td class="n">${fchg(m3, y)}</td><td class="n">${c90 ? `<b class="${Math.abs(c90.r) >= .25 ? cls(c90.r) : 'mut'}">${fmt(c90.r, 2)}</b>` : '—'}${c1y ? ` <span class="xs mut">/ ${fmt(c1y.r, 2)}</span>` : ''}</td><td class="n">${eff != null && strong ? fchg(eff) : '—'}</td><td>${yor}</td></tr>`, eff: strong ? eff : null };
  });
  const top = rows.filter(r => r.eff != null).sort((p, q) => Math.abs(q.eff) - Math.abs(p.eff))[0];
  return `<div class="scroll"><table><thead><tr><th>Etken</th><th class="n">Son</th><th class="n">1 ay</th><th class="n">3 ay</th><th class="n">Korelasyon <span class="hap" tabindex="0" title="Günlük hareketlerin birlikte olma derecesi: +1 hep aynı yönde, −1 hep ters yönde, 0 ilişkisiz. İlki son 90 gün, ikincisi son 1 yıl.">?</span></th><th class="n">Son 1 aydaki etkisi <span class="hap" tabindex="0" title="Bu etkenin son 1 aydaki hareketinin, 90 günlük duyarlılığa göre fiyata tahmini yansıması. Kaba bir ölçü; etkenler birbirini de etkiler.">?</span></th><th>Yorum</th></tr></thead><tbody>${rows.map(r => r.h).join('')}</tbody></table></div>
  ${top ? `<p class="sm" style="margin:10px 0 0">Son 1 ayda fiyatı en çok etkileyen: <b>${esc(DRV_AD[top.s] || top.s)}</b> (tahmini ${fpct(top.eff)}). Fiyatın kendi 1 aylık değişimi ${fpct(chgN(T, 21))}.</p>` : ''}`;
}
function gramSplit(a, P, k) {
  const O = P[MK_USD[k]], F = P['USDTRY=X']; if (!O || !F || !['gold', 'silver', 'platinum'].includes(k)) return '';
  const r = n => { const o = chgN(O, n), f = chgN(F, n); return o == null || f == null ? null : { o, f, t: (1 + o) * (1 + f) - 1 }; };
  const L = [['1 ay', 21], ['3 ay', 63], ['1 yıl', 250]].map(([l, n]) => [l, r(n)]).filter(x => x[1]);
  return L.length ? `<h3 style="margin-top:18px">Gram ${k === 'gold' ? 'altın' : MK_AD[k].toLocaleLowerCase('tr')} getirisi nereden geldi?</h3><table><thead><tr><th>Dönem</th><th class="n">Ons ($)</th><th class="n">Dolar/TL</th><th class="n">Gram (TL)</th></tr></thead><tbody>${L.map(([l, x]) => `<tr><td>${l}</td><td class="n">${fchg(x.o)}</td><td class="n">${fchg(x.f)}</td><td class="n"><b>${fchg(x.t)}</b></td></tr>`).join('')}</tbody></table>` : '';
}
function cotHtml(c) {
  if (!c || c.length < 10) return '';
  const net = c.map(x => x[1] - x[2]), n = net.length, last = net[n - 1], ch4 = n > 4 ? last - net[n - 5] : null, mn = Math.min(...net), mx = Math.max(...net), pos = mx > mn ? (last - mn) / (mx - mn) : .5;
  const W = 300, H = 48, pts = net.map((v, i) => `${(i / (n - 1) * W).toFixed(1)},${(H - 2 - (v - mn) / (mx - mn || 1) * (H - 4)).toFixed(1)}`).join(' ');
  return `<h3 style="margin-top:18px">Büyük fonların konumu (CFTC) <span class="hap" tabindex="0" title="ABD vadeli piyasasında hedge fon gibi profesyonel yöneticilerin net alım (uzun eksi kısa) pozisyonu. Çok yüksekse yükselişe oynayan kalabalıklaşmış, düzeltme riski artar; çok düşükse alım için alan var.">?</span></h3>
    <div class="row" style="gap:16px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Net pozisyon geçmişi"><polyline points="${pts}" fill="none" stroke="var(--blue)" stroke-width="1.6"/></svg>
    <div class="sm">Net uzun <b>${fmt(last, 0)}</b> sözleşme ${ch4 != null ? `(<span class="${cls(ch4)}">4 haftada ${ch4 > 0 ? '+' : ''}${fmt(ch4, 0)}</span>)` : ''}<br>Son 3 yıllık aralıktaki yeri <b>%${fmt(pos * 100, 0)}</b>: ${pos > .8 ? '<span class="dn">kalabalık alım, düzeltme riski</span>' : pos < .2 ? '<span class="up">pozisyonlar hafif, alım için alan var</span>' : 'orta seviyede'}<br><span class="xs mut">${dtr(c[n - 1][0])} raporu</span></div></div>`;
}
function targetsHtml(views, key, cur, curName, coin) {
  if (!views || !views.length) return '<p class="sm mut">Son 60 günde kurum yorumu bulunamadı.</p>';
  const rel = views.filter(v => key.test(v.t)), lo = coin ? .2 : .5, hi = coin ? 30 : 2.5, best = new Map(), low = [];
  for (const v of rel) for (const t of v.tg || []) {
    if (!cur || t.v / cur < lo || t.v / cur > hi) continue; const inst = t.inst || v.inst; if (!inst) continue;
    if (t.lo) { if (low.length < 6) low.push({ ...t, inst, v0: v }); continue; }
    const dup = [...best.entries()].find(([, x]) => x.inst === inst && Math.abs(x.v / t.v - 1) < .01); if (dup) { if (!dup[1].y && t.y) best.set(dup[0], { ...dup[1], y: t.y }); continue; }
    const k = inst + '|' + (t.y || ''); if (!best.has(k) || best.get(k).v0.d < v.d) best.set(k, { ...t, inst, v0: v });
  }
  const L = [...best.values()].sort((p, q) => (q.v0.d.localeCompare(p.v0.d)) || ((p.y || 9999) - (q.y || 9999)));
  const near = L.filter(x => !x.y || x.y <= new Date().getFullYear() + 1).map(x => x.v).sort((p, q) => p - q);
  const md = near.length ? near[Math.floor(near.length / 2)] : null;
  const lnk = v => `<a href="${esc(v.u)}" target="_blank" rel="noopener">${esc(v.src || 'kaynak')}</a>`;
  return `${md && near.length >= 3 ? `<p class="sm" style="margin:0 0 10px">Önümüzdeki ~1 yıl için ${near.length} hedefin ortası <b>${fmt(md, md >= 100 ? 0 : 2)} $</b>: bugünkü ${esc(curName)} fiyatına (${fmt(cur, cur >= 100 ? 0 : 2)} $) göre <b class="${cls(md / cur - 1)}">${fpct(md / cur - 1)}</b>. Aralık ${fmt(near[0], 0)} – ${fmt(near[near.length - 1], 0)} $.</p>` : ''}
    ${L.length ? `<div class="scroll"><table><thead><tr><th>Kurum ve haber</th><th class="n">Hedef ($)</th><th>Vade</th><th class="n">Bugüne göre</th></tr></thead><tbody>${L.slice(0, 14).map(x => `<tr><td><b>${esc(x.inst)}</b><br><span class="xs">${esc(x.v0.t)}</span> <span class="xs mut">· ${dtr(x.v0.d)} · ${lnk(x.v0)}</span></td><td class="n"><b>${fmt(x.v, x.v >= 100 ? 0 : 2)}</b></td><td>${x.y || '<span class="mut">—</span>'}</td><td class="n ${cls(x.v / cur - 1)}">${fpct(x.v / cur - 1)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="sm mut">Başlıklarda sayısal hedef bulunamadı; aşağıdaki yorumlara bak.</p>'}
    ${low.length ? `<p class="sm" style="margin:10px 0 0"><b>Aşağı senaryo / destek seviyeleri:</b> ${low.map(x => `${esc(x.inst)} ${fmt(x.v, 0)} $${x.y ? ' (' + x.y + ')' : ''}`).join(' · ')}</p>` : ''}
    <p class="xs mut" style="margin:8px 0 0">Hedefler son 60 günün haber başlıklarından otomatik çıkarılır (her kurumun en son açıkladığı). Yanlış eşleşme olabilir; başlığa tıklayıp doğrula.</p>`;
}
function viewsList(views, key) {
  const L = (views || []).filter(v => key.test(v.t) || /kripto|crypto|emtia|commodit|metal/i.test(v.t)).slice(0, 30); if (!L.length) return '';
  const row = v => `<li><span class="xs mut">${dtr(v.d)} · ${esc(v.src || '')}${v.l === 'tr' ? '' : ' · EN'}</span><br>${v.inst ? `<b>${esc(v.inst)}:</b> ` : ''}<a href="${esc(v.u)}" target="_blank" rel="noopener">${esc(v.t)}</a></li>`;
  return `<ul class="li2" style="margin:0">${L.slice(0, 10).map(row).join('')}</ul>${L.length > 10 ? `<details style="margin-top:8px"><summary class="sm">Daha fazla (${L.length - 10})</summary><ul class="li2">${L.slice(10).map(row).join('')}</ul></details>` : ''}`;
}
function coinMarket(b, M) {
  const v = M.coins[b] || {}, F = M.fng, cg = M.cg; let h = '';
  if (F && F.length) {
    const l = F[F.length - 1], w = F[F.length - 8], m = F[F.length - 31], W = 300, H = 48, n = F.length;
    const pts = F.map((x, i) => `${(i / (n - 1) * W).toFixed(1)},${(H - 2 - x[1] / 100 * (H - 4)).toFixed(1)}`).join(' ');
    const tr = s => ({ 'Extreme Fear': 'aşırı korku', Fear: 'korku', Neutral: 'nötr', Greed: 'açgözlülük', 'Extreme Greed': 'aşırı açgözlülük' })[s] || s;
    h += `<h3>Korku ve açgözlülük endeksi <span class="hap" tabindex="0" title="0 aşırı korku, 100 aşırı açgözlülük. Aşırı korku dönemleri tarihsel olarak çoğu zaman uzun vadeli alım fırsatı olmuş, aşırı açgözlülük ise düzeltme öncesi görülmüştür; tek başına sinyal değildir.">?</span></h3>
      <div class="row" style="gap:16px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Korku endeksi geçmişi"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="var(--line)"/><polyline points="${pts}" fill="none" stroke="var(--blue)" stroke-width="1.6"/></svg>
      <div class="sm"><b class="${l[1] < 30 ? 'dn' : l[1] > 70 ? 'up' : ''}" style="font-size:20px">${l[1]}</b> ${tr(l[2])}<br><span class="mut">1 hafta önce ${w ? w[1] : '—'} · 1 ay önce ${m ? m[1] : '—'}</span></div></div>`;
  }
  if (cg) h += `<div class="lv" style="margin-top:14px"><span>Toplam kripto piyasa değeri</span><span>${fmt(cg.mc / 1e12, 2)} trilyon $ <span class="xs ${cls(cg.ch)}">24 saatte ${fpct(cg.ch / 100)}</span></span><span>Bitcoin dominansı <span class="hap" tabindex="0" title="Bitcoin'in tüm kripto piyasa değeri içindeki payı. Yükselirse para altcoinlerden Bitcoin'e kaçıyor demektir.">?</span></span><span>%${fmt(cg.btc, 1)} <span class="xs mut">· Ethereum %${fmt(cg.eth, 1)}</span></span></div>`;
  if (v.fund != null || (v.fundH || []).length) {
    const fa = (v.fundH || []).slice(-90), avg = fa.length ? fa.reduce((s, x) => s + x[1], 0) / fa.length : null, ls = (v.ls || []).slice(-1)[0];
    h += `<h3 style="margin-top:18px">Türev piyasası (OKX ${esc(b)}-USDT sürekli vadeli)</h3><div class="lv">
      ${v.fund != null ? `<span>Fonlama oranı <span class="hap" tabindex="0" title="Sürekli vadelide 8 saatte bir uzun ve kısa pozisyonlar arasında ödenen oran. Pozitif ve yüksekse kaldıraçlı alıcılar kalabalık; negatifse açığa satış ağırlıkta.">?</span></span><span class="${cls(v.fund)}">%${fmt(v.fund * 100, 4)} / 8 saat <span class="xs mut">(yıllık ~%${fmt(v.fund * 3 * 365 * 100, 1)})</span></span>` : ''}
      ${avg != null ? `<span>Son ${fa.length} ödemenin ortalaması</span><span class="${cls(avg)}">%${fmt(avg * 100, 4)}</span>` : ''}
      ${ls ? `<span>Uzun/kısa hesap oranı</span><span>${fmt(ls[1], 2)} <span class="xs mut">${ls[1] > 1.5 ? 'hesapların çoğu yükselişe oynuyor' : ls[1] < .8 ? 'düşüşe oynayan hesaplar ağırlıkta' : 'dengeli'}</span></span>` : ''}
    </div><p class="xs mut" style="margin:6px 0 0">${v.fund != null ? (v.fund > .0003 ? 'Fonlama oranı yüksek: kaldıraçlı alım kalabalık, ani düşüşte zincirleme kapanış riski.' : v.fund < 0 ? 'Fonlama negatif: piyasa düşüş bekliyor; kısa pozisyonların kapanmasıyla sert yükselişler görülebilir.' : 'Fonlama olağan seviyede.') : ''}</p>`;
  }
  return h;
}
function macroCardHtml(a) {
  if (a.type !== 'emtia' && a.type !== 'coin') return '';
  return `<div id="mkBox" style="margin-top:24px">${macroInner(a)}</div>`;
}
function macroInner(a) {
  const M = MKD(), coin = a.type === 'coin', k = coin ? null : mkKind(a), b = coin ? coinB(a.sym) : null;
  if (!coin && !k) return '';
  const tgt = coin ? `${b}-USD` : MK_USD[k], P = M.px, ser = P[tgt], cur = ser ? ser[ser.length - 1][1] : null;
  const view = coin ? M.coins[b] : M.kinds[k];
  if (!ser && !view) return `<div class="note">${coin ? 'Kripto piyasa göstergeleri ve analist yorumları' : 'Etkenler ve kurum beklentileri'} alınıyor…</div>`;
  const drv = coin ? [tgt, ...(b === 'BTC' ? [] : ['BTC-USD']), '^NDX', 'DX-Y.NYB', 'GC=F', '^VIX'] : ({ gold: ['GC=F', 'DX-Y.NYB', '^TNX', '^IRX', 'BZ=F', '^VIX', '^GSPC', 'SI=F'], silver: ['SI=F', 'GC=F', 'HG=F', 'DX-Y.NYB', '^TNX', '^VIX', '^GSPC'], oil: ['BZ=F', 'DX-Y.NYB', '^GSPC', 'HG=F', '^VIX', '^TNX'], copper: ['HG=F', 'DX-Y.NYB', '^GSPC', 'BZ=F', '^VIX', 'GC=F'], platinum: ['PL=F', 'GC=F', 'HG=F', 'DX-Y.NYB', '^TNX', '^GSPC'] })[k];
  const name = coin ? (b === 'BTC' ? 'Bitcoin' : b) : MK_AD[k], key = coin ? new RegExp(`\\b(${b}|${({ BTC: 'bitcoin', ETH: 'ethereum|ether', SOL: 'solana', XRP: 'ripple', AVAX: 'avalanche', DOGE: 'dogecoin', ADA: 'cardano', BNB: 'binance coin' })[b] || b})\\b`, 'i') : MK_KEY[k];
  const ratio = k === 'silver' && P['GC=F'] && ser ? P['GC=F'][P['GC=F'].length - 1][1] / cur : null;
  const side = coin ? coinMarket(b, M) : (gramSplit(a, P, k) + cotHtml(view && view.cot)).replace(/^<h3 style="margin-top:18px">/, '<h3>');
  return `<div class="grid g2">
    <div class="card"><h3>${esc(name)}: fiyatı ne etkiliyor?</h3>
      <ul class="why" style="margin-top:0">${(coin ? MK_TXT.coin : MK_TXT[k]).map(x => `<li>${x}</li>`).join('')}</ul>
      ${ratio ? `<p class="sm">Altın/gümüş oranı <b>${fmt(ratio, 1)}</b> <span class="mut">(uzun dönem ortalaması 60–70 civarı; yüksekse gümüş altına göre ucuz)</span></p>` : ''}
    </div>
    <div class="card">${side || '<p class="sm mut">Gösterge verisi yok.</p>'}</div>
  </div>
  <div class="card" style="margin-top:24px"><h3>${coin ? 'Analist ve kurum hedefleri' : 'Uluslararası kurumların beklentileri'}</h3>${targetsHtml(view && view.views, key, cur, name, coin)}</div>
  ${ser ? `<div class="card" style="margin-top:24px"><h3>Etkenlerin son durumu ve ${esc(name)} ile ilişkisi <span class="xs mut">(dolar bazında)</span></h3>${driverTable(tgt, drv, P)}</div>` : ''}
  ${view && view.views && view.views.length ? `<div class="card" style="margin-top:24px"><h3>Son yorum ve analizler</h3>${viewsList(view.views, key)}</div>` : ''}
  <p class="xs mut" style="margin:8px 0 0">Kaynaklar: Yahoo Finance (fiyatlar), ${coin ? 'alternative.me, CoinGecko, OKX' : 'CFTC'}, Google Haberler. ${M.at ? 'Güncelleme ' + dtr(M.at.slice(0, 10)) + '.' : ''}</p>`;
}
const mkBusy = new Set();
async function macroFill(a) {
  if (!DESK) return; const coin = a.type === 'coin', k = coin ? coinB(a.sym) : mkKind(a); if (!k) return;
  const M = MKD(), have = coin ? M.coins[k] : M.kinds[k], fresh = M.at && Date.now() - Date.parse(M.at) < 12 * 3600e3;
  if ((have && fresh) || mkBusy.has(k)) return; mkBusy.add(k);
  try { const r = await window.pusula.marketView(coin ? [] : [k], coin ? [k] : []); if (r) { mkTmp = { px: { ...(mkTmp.px || {}), ...r.px }, kinds: { ...(mkTmp.kinds || {}), ...r.kinds }, coins: { ...(mkTmp.coins || {}), ...r.coins }, fng: r.fng || mkTmp.fng, cg: r.cg || mkTmp.cg }; const box = $('#mkBox'); if (box && selA === a.sym) box.innerHTML = macroInner(a); } } catch (e) { } finally { mkBusy.delete(k); }
}

/* ---------------- Analist beklentileri, karne ve takvim ---------------- */
// Rasyoların kısa açıklamaları (hap bilgi): kartın üzerine gelince ve "?" işaretinde görünür
const HAP = {
  pe: 'Şirketin bugünkü değeri kaç yıllık kârına eşit. Düşükse ucuz olabilir; ama kâr düşecekse düşük F/K yanıltır. Aynı sektördeki şirketlerle karşılaştır.',
  pb: 'Piyasa değeri / özkaynak. 1\'in altı, şirketin defterdeki değerinden ucuza satıldığını gösterir. Bankalar ve holdinglerde en çok bakılan çarpan.',
  evEbitda: 'Borç dahil şirket değeri / faaliyet nakit kârı. Borçlu ve borçsuz şirketleri karşılaştırmak için F/K\'dan daha adil.',
  evSales: 'Şirket değeri / satışlar. Henüz kâr etmeyen veya marjı dalgalı şirketlerde işe yarar.',
  roe: 'Ortakların koyduğu her 100 TL\'ye yılda ne kadar kâr ettiği. Enflasyonun üstünde olması gerekir; yoksa şirket reelde değer kaybettiriyor.',
  roa: 'Tüm varlıklar üzerinden kârlılık. Bankalarda %2 iyi sayılır; sanayide %8+ güçlüdür.',
  gm: 'Satıştan, malın maliyeti düşüldükten sonra kalan pay. Yüksek ve istikrarlıysa fiyatlama gücü var demektir.',
  em: 'FAVÖK / satış: faaliyetin nakit yaratma gücü. Sektör içinde karşılaştır.',
  om: 'Esas faaliyetlerden (finansman ve tek seferlikler hariç) kalan kâr payı.',
  nm: 'Satışların ne kadarı net kâra dönüşüyor. Kur farkı, faiz ve vergi dahil son satır.',
  cr: 'Bir yıl içinde nakde dönecek varlıkların, bir yıl içinde ödenecek borçlara oranı. 1\'in altı kısa vadede sıkışma riski demek.',
  qr: 'Stoklar hariç cari oran: stok satılamazsa borçlar ödenebilir mi?',
  de: 'Toplam yükümlülük / özkaynak. Yüksekse şirket borçla büyüyor; faiz arttığında kârı daha çok etkilenir.',
  ndEbitda: 'Net borcu kaç yıllık FAVÖK ile kapatabilir. 3\'ün üstü yüksek borç; eksi değer net nakit demek.',
  revG: 'Satışların geçen yılın aynı dönemine göre değişimi. Türkiye\'de enflasyonun altında kalan büyüme reel küçülmedir.',
  niG: 'Net kârın yıllık değişimi. Tek seferlik gelirler (arsa satışı, kur farkı) bunu şişirebilir.',
  ebG: 'FAVÖK\'ün yıllık değişimi: faaliyet kârındaki gerçek eğilim.',
  fcfY: 'Serbest nakit akışı / piyasa değeri. Şirket bugünkü fiyatla her yıl ne kadar "cebe giren nakit" üretiyor. %8+ güçlü.',
  cfoNi: 'İşletme nakit akışı / net kâr. 1\'in üstüyse kâr nakde dönüyor (kaliteli kâr); çok altındaysa kâr kâğıt üstünde kalıyor olabilir.',
  capexRev: 'Satışların ne kadarı yeni yatırıma (makine, tesis) gidiyor. Yüksek oran büyüme isteğini ama nakit tüketimini de gösterir.',
  fxpEq: 'Net döviz pozisyonu / özkaynak. Eksi ve büyükse TL değer kaybettiğinde şirket zarar yazar; artı ise kurdan kazanır.',
  pio: 'Piotroski F-skoru (0–9): kârlılık, borçluluk ve verimlilikte geçen yıla göre iyileşme. 7+ güçlü, 3 ve altı zayıf.'
};
const hapI = k => HAP[k] ? ` <span class="hap" tabindex="0" title="${esc(HAP[k])}" aria-label="${esc(HAP[k])}">?</span>` : '';
const REC_TR = { strong_buy: 'GÜÇLÜ AL', buy: 'AL', hold: 'TUT', underperform: 'SAT', sell: 'SAT', strong_sell: 'GÜÇLÜ SAT' };
const isBist = a => a.type === 'hisse' && a.mkt !== 'US';
// Sektör medyanları (İş Yatırım radar verisi, kâr eden BIST şirketleri)
function sektorOf(a) {
  const R = S.radar; if (!R || !R.rows || !isBist(a)) return null;
  const me = R.rows[a.sym]; if (!me) return null;
  const L = Object.values(R.rows).filter(r => r.sek === me.sek && r.px);
  const m = k => med(L.filter(r => r[k] > 0).map(r => r[k]));
  return { ad: me.sek, n: L.length, fk: m('fk'), pddd: m('pddd'), fdf: m('fdf'), roe: med(L.filter(r => r.fk > 0 && r.pddd > 0).map(r => r.pddd / r.fk)), me };
}
// KAP takvim adı eşleştirme: "Oyak Çimento" ↔ "OYAK ÇİMENTO FABRİKALARI A.Ş."
const normAd = s => String(s || '').toLocaleUpperCase('tr-TR').replace(/\bGYO\b/g, 'GAYRİMENKUL YATIRIM ORTAKLIĞI').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/I/g, 'I').replace(/[^A-Z0-9 ]+/g, ' ').replace(/\b(VE|A S|T A S|A O|AS|TAS)\b/g, ' ').replace(/\s+/g, ' ').trim();
function calFor(a) {
  const out = [], td = today();
  const names = [S.radar?.rows?.[a.sym]?.ad, a.name].map(normAd).filter(n => n.length >= 4);
  if (names.length) for (const x of (S.cal?.items || [])) { if (x.d < td) continue; const k = normAd(x.firma); if (names.some(n => k === n || k.startsWith(n + ' '))) out.push({ d: x.d, t: x.tip, idx: x.idx }); }
  const e = a.ins?.y?.earn; if (e && e.d >= td) out.push({ d: e.d, t: (a.mkt === 'US' ? 'Bilanço/kâr açıklaması' : 'Finansal sonuç açıklaması') + (e.est ? ' (tahmini tarih)' : '') });
  const seen = new Set(); return out.filter(x => { const k = x.d + x.t; if (seen.has(k)) return false; seen.add(k); return true; }).sort((p, q) => p.d.localeCompare(q.d));
}
function calHtml(a) {
  const L = calFor(a); if (!L.length) return '';
  return `<div class="lv">${L.slice(0, 6).map(x => `<span>${x.idx && DESK ? `<a href="#" data-det="${esc(x.idx)}">${esc(x.t)}</a>` : x.idx ? `<a href="https://www.kap.org.tr/tr/Bildirim/${esc(x.idx)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : esc(x.t)}</span><span>${dtr(x.d)} <span class="xs mut">${dayDiff(today(), x.d) === 0 ? 'bugün' : dayDiff(today(), x.d) + ' gün'}</span></span>`).join('')}</div>`;
}
// Aracı kurum hedefleri: her kurumun son görüşü, değişim yönü, dağılım
function brokerAgg(a) {
  const K = a.ins?.k; if (!K || !(K.list || []).length) return null;
  const td = today(), lim = a.mkt === 'US' ? 200 : 270, by = new Map();
  for (const x of K.list) { if (!x.d || !(x.h > 0) && x.rn == null) continue; const o = by.get(x.k); if (!o) by.set(x.k, { ...x, prev: [] }); else o.prev.push(x); }
  const L = [...by.values()].sort((p, q) => q.d.localeCompare(p.d)), fresh = L.filter(x => dayDiff(x.d, td) <= lim), H = fresh.filter(x => x.h > 0).map(x => x.h);
  for (const x of L) { const p = x.ph || (x.prev.find(y => y.h > 0) || {}).h; x.chg = p && x.h ? x.h / p - 1 : null; }
  const px = lastOf(a).v, m = H.length ? med(H) : null, cnt = r => fresh.filter(x => x.rn != null && (r > 0 ? x.rn > 0 : r < 0 ? x.rn < 0 : x.rn === 0)).length;
  const r30 = fresh.filter(x => dayDiff(x.d, td) <= 30), up30 = r30.filter(x => x.chg > .005).length, dn30 = r30.filter(x => x.chg < -.005).length;
  return { L, fresh, n: fresh.length, med: m, lo: H.length ? Math.min(...H) : null, hi: H.length ? Math.max(...H) : null, up: m && px ? m / px - 1 : null, al: cnt(1), tut: cnt(0), sat: cnt(-1), up30, dn30, n30: r30.length, px, src: K.src, url: K.url, lim };
}
function brokerHtml(a) {
  const B = brokerAgg(a); if (!B) return '';
  const cur = a.mkt === 'US' ? ' ' + esc(a.cur || 'USD') : ' TL', n2 = v => v == null ? '—' : fmt(v, v >= 100 ? 0 : 2) + cur, td = today();
  const recT = x => x.rn == null ? esc(x.r || '—') : `<span class="${x.rn > 0 ? 'up' : x.rn < 0 ? 'dn' : 'mut'}">${esc(x.r || (x.rn > 0 ? 'Al' : x.rn < 0 ? 'Sat' : 'Tut'))}</span>`;
  const tot = B.al + B.tut + B.sat, pos = B.lo != null && B.hi > B.lo && B.px ? Math.max(0, Math.min(100, (B.px - B.lo) / (B.hi - B.lo) * 100)) : null, mp = B.lo != null && B.hi > B.lo && B.med ? (B.med - B.lo) / (B.hi - B.lo) * 100 : null;
  const rows = B.L.slice(0, 14).map(x => { const old = dayDiff(x.d, td) > B.lim, up = x.h && B.px ? x.h / B.px - 1 : null; return `<tr${old ? ' class="mut" title="Eski görüş: özet hesaba katılmadı"' : ''}><td>${esc(x.k)}</td><td>${recT(x)}</td><td class="r">${x.h ? n2(x.h) : '—'}${x.chg != null && Math.abs(x.chg) > .005 ? ` <span class="xs ${x.chg > 0 ? 'up' : 'dn'}" title="önceki hedefe göre">${x.chg > 0 ? '▲' : '▼'}${fmt(Math.abs(x.chg) * 100, 0)}%</span>` : ''}</td><td class="r ${cls(up)}">${up != null ? fpct(up) : ''}</td><td class="r xs">${x.d.slice(8, 10)}.${x.d.slice(5, 7)}.${x.d.slice(2, 4)}</td></tr>`; }).join('');
  return `<div class="brk" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">
    <div class="row" style="gap:10px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><b>Aracı kurumlar</b><span class="sm mut">son ${B.lim} günde görüş bildiren <b>${B.n}</b> kurum</span></div>
    ${B.n ? `<div class="lv"><span>Medyan hedef</span><span>${n2(B.med)} <span class="xs ${cls(B.up)}">${B.up != null ? fpct(B.up) : ''}</span></span><span>En düşük – en yüksek</span><span>${n2(B.lo)} – ${n2(B.hi)}</span>${tot ? `<span>Tavsiyeler</span><span><span class="up">${B.al} al</span> · <span class="mut">${B.tut} tut</span> · <span class="dn">${B.sat} sat</span></span>` : ''}${B.n30 ? `<span>Son 30 gün</span><span>${B.n30} güncelleme${B.up30 ? ` · <span class="up">${B.up30} yükseltme</span>` : ''}${B.dn30 ? ` · <span class="dn">${B.dn30} düşürme</span>` : ''}</span>` : ''}</div>
    ${pos != null ? `<div class="trng" role="img" aria-label="Fiyatın kurum hedefleri aralığındaki yeri"><b style="left:${mp}%" title="medyan hedef"></b><i style="left:${pos}%" title="bugünkü fiyat"></i></div>` : ''}` : '<p class="sm mut">Son aylarda yeni görüş yok; aşağıdakiler eski.</p>'}
    <div class="tw" style="margin-top:10px"><table class="t sm"><thead><tr><th>Kurum</th><th>Tavsiye</th><th class="r">Hedef</th><th class="r">Pot.</th><th class="r">Tarih</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="xs mut" style="margin:6px 0 0">Kaynak: ${B.url ? `<a href="${esc(B.url)}" target="_blank" rel="noopener">${esc(B.src)}</a>` : esc(B.src)}. Her kurumun en son görüşü gösterilir; ▲▼ aynı kurumun önceki hedefine göre değişim.</p></div>`;
}
function analystHtml(a) {
  const y = a.ins?.y, i = a.ins?.i; if (!y && !i && !a.ins?.k) return '';
  let h = '';
  if (y && y.n) {
    const tr0 = (y.trend || [])[0] || {}, tot = ['sb', 'b', 'h', 's', 'ss'].reduce((s, k) => s + (tr0[k] || 0), 0);
    const tr3 = (y.trend || []).find(t => t.p === '-3m');
    const bull = t => t ? ((t.sb || 0) + (t.b || 0)) / Math.max(1, (t.sb || 0) + (t.b || 0) + (t.h || 0) + (t.s || 0) + (t.ss || 0)) : null;
    const up = y.mean && y.px ? y.mean / y.px - 1 : null;
    const rm = y.recMean || (tot ? ((tr0.sb || 0) + (tr0.b || 0) * 2 + (tr0.h || 0) * 3 + (tr0.s || 0) * 4 + (tr0.ss || 0) * 5) / tot : null);
    const rl = REC_TR[y.rec] || (rm == null ? null : rm < 1.5 ? 'GÜÇLÜ AL' : rm < 2.5 ? 'AL' : rm < 3.5 ? 'TUT' : rm < 4.5 ? 'SAT' : 'GÜÇLÜ SAT');
    const pos = y.lo != null && y.hi > y.lo && y.px ? Math.max(0, Math.min(100, (y.px - y.lo) / (y.hi - y.lo) * 100)) : null;
    const mp = y.lo != null && y.hi > y.lo && y.mean ? (y.mean - y.lo) / (y.hi - y.lo) * 100 : null;
    const cur = y.cur && y.cur !== 'TRY' ? ' ' + esc(y.cur) : ' TL', n2 = v => v == null ? '—' : fmt(v, v >= 100 ? 0 : 2) + cur;
    const dB = bull(tr0) != null && bull(tr3) != null ? bull(tr0) - bull(tr3) : null;
    h += `<div class="row" style="gap:12px;align-items:center;margin-bottom:10px">${rl ? tagH(rl) : ''}<span class="sm"><b>${y.n}</b> analistin ortalaması${rm ? ` <span class="mut">(1 = güçlü al … 5 = güçlü sat: ${fmt(rm, 1)})</span>` : ''}</span></div>
    ${tot ? `<div class="cbar" role="img" aria-label="Öneri dağılımı">${[['sb', 'Güçlü al', 'up'], ['b', 'Al', 'up2'], ['h', 'Tut', 'mid'], ['s', 'Sat', 'dn2'], ['ss', 'Güçlü sat', 'dn']].filter(([k]) => tr0[k]).map(([k, l, c]) => `<i class="${c}" style="flex:${tr0[k]}" title="${l}: ${tr0[k]}">${tr0[k]}</i>`).join('')}</div>
    <div class="row xs mut" style="gap:12px;margin:5px 0 12px;flex-wrap:wrap"><span><i class="lg" style="background:var(--up)"></i>güçlü al</span><span><i class="lg" style="background:color-mix(in srgb,var(--up) 60%,var(--card))"></i>al</span><span><i class="lg" style="background:var(--mut)"></i>tut</span><span><i class="lg" style="background:var(--dn)"></i>sat</span></div>` : ''}
    <div class="lv"><span>Ortalama hedef fiyat</span><span>${n2(y.mean)} <span class="xs ${cls(up)}">${fpct(up)}</span></span>
      ${y.med ? `<span>Medyan hedef</span><span>${n2(y.med)}</span>` : ''}<span>En düşük – en yüksek</span><span>${n2(y.lo)} – ${n2(y.hi)}</span></div>
    ${pos != null ? `<div class="trng" role="img" aria-label="Fiyatın hedef aralığındaki yeri"><b style="left:${mp}%" title="ortalama hedef"></b><i style="left:${pos}%" title="bugünkü fiyat"></i></div><div class="row xs mut" style="justify-content:space-between"><span>en düşük hedef</span><span>▲ bugünkü fiyat · ┃ ortalama</span><span>en yüksek</span></div>` : ''}
    ${dB != null && Math.abs(dB) >= .08 ? `<p class="xs" style="margin:8px 0 0">Son 3 ayda "al" diyenlerin payı ${dB > 0 ? '<span class="up">arttı</span>' : '<span class="dn">azaldı</span>'} (${fpc(bull(tr3), 0)} → ${fpc(bull(tr0), 0)}).</p>` : ''}`;
  }
  if (i && i.oneri) {
    const ch = i.oHedef && i.hedef ? i.hedef / i.oHedef - 1 : null;
    h += `<div style="${h ? 'margin-top:16px;padding-top:14px;border-top:1px solid var(--line)' : ''}"><div class="row" style="gap:10px;align-items:center;margin-bottom:8px"><b>İş Yatırım</b>${tagH(/^(AL|TUT|SAT)$/.test(i.oneri) ? i.oneri : 'TUT').replace(/>[^<]*</, '>' + esc(i.oneri) + '<')}<span class="xs mut">${esc(i.tarih || '')}${i.analist ? ' · ' + esc(i.analist) : ''}</span></div>
    <div class="lv">${i.hedef ? `<span>Hedef fiyat</span><span>${fmt(i.hedef, 2)} TL <span class="xs ${cls(lastOf(a).v ? i.hedef / lastOf(a).v - 1 : null)}">${lastOf(a).v ? fpct(i.hedef / lastOf(a).v - 1) : ''}</span></span>` : ''}
      ${i.oHedef ? `<span>Önceki hedef</span><span>${fmt(i.oHedef, 2)} TL <span class="xs mut">${esc(i.oTarih || '')}${ch != null ? ' · ' + fpct(ch) : ''}</span></span>` : ''}
      ${i.carpan?.fk ? `<span>Tahmini F/K · FD/FAVÖK</span><span>${fx(i.carpan.fk, 1)} · ${fx(i.carpan.fdfavok, 1)}</span>` : ''}
      ${i.tahmin?.netkar ? `<span>Yıl sonu net kâr tahmini</span><span>${fbig(i.tahmin.netkar * 1e6)}</span>` : ''}</div>
    ${i.tema ? `<p class="sm" style="margin:10px 0 0"><span class="mut">Yatırım teması:</span> ${esc(i.tema)}</p>` : ''}
    <p class="xs mut" style="margin:6px 0 0">Kaynak: <a href="https://www.isyatirim.com.tr/tr-tr/analiz/hisse/Sayfalar/sirket-karti.aspx?hisse=${encodeURIComponent(a.sym)}" target="_blank" rel="noopener">İş Yatırım şirket kartı</a></p></div>`;
  }
  { const bh = brokerHtml(a); if (bh) h += h ? bh : bh.replace('margin-top:16px;padding-top:14px;border-top:1px solid var(--line)', ''); }
  return h + `<p class="xs mut" style="margin:12px 0 0">${y && y.n ? 'Konsensüs: Yahoo Finance (aracı kurum tahminlerinin derlemesi). ' : ''}Hedefler genelde 12 aylıktır ve sık güncellenir; tek başına alım-satım sebebi değildir.${a.insAt ? ' Güncelleme ' + new Date(a.insAt).toLocaleDateString('tr-TR') + '.' : ''}</p>`;
}
// Kural tabanlı karne: güçlü yanlar ve dikkat edilecekler, sade dille
function karne(a) {
  const r = C.ratios(a), good = [], bad = [], info = [];
  const y = a.ins?.y, i = a.ins?.i, sk = sektorOf(a), inf = infl(), pio = isBist(a) ? C.piotroski(a) : null;
  if (r) {
    if (r.negNI) bad.push('Son 12 ayda <b>zarar</b> etmiş; F/K hesaplanamıyor, değerleme varlıklara (PD/DD) dayanır.');
    if (sk && r.pe && sk.fk) { const d = r.pe / sk.fk - 1; if (d < -.3) good.push(`F/K (${fx(r.pe, 1)}) ${esc(sk.ad)} sektörü medyanının (${fx(sk.fk, 1)}) <b>%${fmt(-d * 100, 0)} altında</b>.`); else if (d > .4) bad.push(`F/K (${fx(r.pe, 1)}) sektör medyanının (${fx(sk.fk, 1)}) %${fmt(d * 100, 0)} üstünde: piyasa yüksek büyüme fiyatlıyor.`); }
    if (sk && r.pb && sk.pddd) { const d = r.pb / sk.pddd - 1; if (d < -.3) good.push(`PD/DD (${fx(r.pb)}) sektör medyanının (${fx(sk.pddd)}) %${fmt(-d * 100, 0)} altında.`); }
    if (!sk && r.pe && r.pe < 8) good.push(`F/K ${fx(r.pe, 1)}: kârına göre düşük fiyatlı.`);
    if (r.roe != null && inf) { const real = (1 + r.roe) / (1 + inf) - 1; if (real > .05) good.push(`Özkaynak kârlılığı ${fpc(r.roe)}, enflasyon beklentisinin (${esc(inflSrc())}) üstünde: <b>reel kâr</b> üretiyor.`); else if (real < -.05) bad.push(`Özkaynak kârlılığı ${fpc(r.roe)}, enflasyon beklentisinin (${esc(inflSrc())}) altında: ortakların parası reelde eriyor.`); }
    else if (r.roe != null && r.roe > .25) good.push(`Özkaynak kârlılığı yüksek (${fpc(r.roe)}).`);
    if (r.revG != null && inf) { if (r.revG < inf - .05) bad.push(`Satışlar yıllık ${fpct(r.revG)} büyümüş; enflasyonun altında, yani <b>reel küçülme</b> var.`); else if (r.revG > inf + .1) good.push(`Satışlar enflasyonun üstünde büyüyor (${fpct(r.revG)}).`); }
    if (r.nd != null && r.nd < 0) good.push('<b>Net nakit</b> pozisyonunda: nakdi finansal borcundan fazla.');
    else if (r.ndEbitda != null && r.ndEbitda > 3) bad.push(`Net borç ${fx(r.ndEbitda, 1)} yıllık FAVÖK'e eşit: borç yükü yüksek, faiz artışlarına duyarlı.`);
    if (r.cr != null && r.cr < 1) bad.push(`Cari oran ${fx(r.cr)}: kısa vadeli borçlar dönen varlıklardan fazla.`);
    if (r.cfoNi != null) { if (r.cfoNi >= 1) good.push(`Kâr nakde dönüyor (işletme nakit akışı net kârın ${fmt(r.cfoNi, 1)} katı).`); else if (r.cfoNi < .5) bad.push(`İşletme nakit akışı net kârın yalnız ${fpc(r.cfoNi, 0)}'i: kârın bir kısmı kâğıt üstünde (tek seferlik gelir, kur farkı ya da tahsil edilmemiş alacak) olabilir.`); }
    if (r.fcfY != null) { if (r.fcfY > .08) good.push(`Serbest nakit akışı verimi ${fpc(r.fcfY)}: fiyatına göre güçlü nakit üretiyor.`); else if (r.fcf < 0) info.push('Serbest nakit akışı eksi: yatırım harcamaları nakit üretimini aşıyor (büyüme dönemi ya da sıkışma).'); }
    if (r.fxpEq != null && r.fxpEq < -.3) bad.push(`Net döviz açığı özkaynağın ${fpc(-r.fxpEq, 0)}'i: TL'deki ani değer kaybı kârı vurabilir.`);
    else if (r.fxpEq != null && r.fxpEq > .3) info.push('Net döviz fazlası var: kur artışından olumlu etkilenir.');
  }
  { const R = riskOf(a.sym, a); if (R.n) bad.unshift(`<b>Risk haberi:</b> son aylarda ${R.n} KAP bildirimi/haber ${riskTags(R).slice(0, 4).map(esc).join(', ') || 'ciddi risk'} içeriyor; çarpanlara göre ucuzluk yanıltıcı olabilir.`); }
  if (pio) (pio.score >= 7 ? good : pio.score <= 3 ? bad : info).push(`Piotroski skoru <b>${pio.score}/${pio.n}</b>: ${pio.score >= 7 ? 'finansallar geçen yıla göre belirgin iyileşmiş' : pio.score <= 3 ? 'finansallar geçen yıla göre zayıflamış' : 'karışık tablo'}.`);
  if (i?.tahmin?.netkar && r) { const cur = C.finSorted(a.fin).slice(-1)[0]; const ttmNi = (() => { const s = C.finSorted(a.fin); const c = s[s.length - 1]; if (!c || c.ni == null) return null; if (c.m === 12) return c.ni; const fy = s.find(f => f.y === c.y - 1 && f.m === 12), py = s.find(f => f.y === c.y - 1 && f.m === c.m); return fy && py ? c.ni + fy.ni - py.ni : null; })(); if (ttmNi > 0 && cur) { const g = i.tahmin.netkar * 1e6 / ttmNi - 1; info.push(`İş Yatırım yıl sonu net kâr tahmini son 12 aya göre ${fpc(Math.abs(g))} ${g >= 0 ? 'artış' : 'düşüş'} öngörüyor.`); } }
  if (y && y.mean && y.px && y.n >= 3) { const up = y.mean / y.px - 1; (up > .25 ? good : up < -.05 ? bad : info).push(`${y.n} analistin ortalama hedefi bugünkü fiyatın ${fpct(up)} ${up >= 0 ? 'üstünde' : 'altında'}.`); }
  { const B = brokerAgg(a); if (B && B.n >= 3 && B.up != null) { (B.up > .25 ? good : B.up < -.05 ? bad : info).push(`${B.n} aracı kurumun medyan hedefi bugünkü fiyatın ${fpct(B.up)} ${B.up >= 0 ? 'üstünde' : 'altında'}${B.al + B.tut + B.sat ? ` (${B.al} al, ${B.tut} tut, ${B.sat} sat)` : ''}.`); if (B.n30 >= 2 && B.up30 + B.dn30 >= 2) (B.up30 > B.dn30 ? good : B.dn30 > B.up30 ? bad : info).push(`Son 30 günde ${B.up30} kurum hedefini yükseltti, ${B.dn30} kurum düşürdü.`); } }
  if (y?.beta != null && a.mkt === 'US') info.push(`Beta ${fmt(y.beta, 2)}: endeks %10 hareket ettiğinde bu hisse geçmişte ortalama %${fmt(y.beta * 10, 0)} oynamış${y.beta > 1.3 ? ' (oynak)' : y.beta < .7 ? ' (sakin)' : ''}.`);
  const dvv = i?.temettu?.filter(d => /\d{4}$/.test(d.d)); if (dvv && dvv.length) { const yrs = new Set(dvv.map(d => d.d.slice(-4))); const last = dvv[0]; info.push(`Son temettü ${esc(last.d)} (verim %${fmt(last.verim, 2)}); listede son ${yrs.size} dağıtım yılı var.`); }
  else if (y?.divY) info.push(`Temettü verimi %${fmt(y.divY * 100, 2)}.`);
  if (y?.ins != null && y.ins > .5) info.push(`Payların ${fpc(y.ins, 0)}'i içeridekilerde (ana ortak): halka açık kısım dar, fiyat sert oynayabilir.`);
  return { good, bad, info, pio };
}
function karneHtml(a) {
  const k = karne(a); if (!k.good.length && !k.bad.length && !k.info.length) return '';
  const ul = (L, c) => L.length ? `<ul class="why ${c}">${L.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  return `${k.good.length ? '<h4 class="up" style="margin:0 0 4px">Güçlü yanlar</h4>' + ul(k.good, 'g') : ''}${k.bad.length ? '<h4 class="dn" style="margin:12px 0 4px">Dikkat edilecekler</h4>' + ul(k.bad, 'b') : ''}${k.info.length ? '<h4 class="mut" style="margin:12px 0 4px">Bilgi notları</h4>' + ul(k.info, '') : ''}
  <p class="xs mut" style="margin:10px 0 0">Kurallara dayalı otomatik yorum; yatırım tavsiyesi değildir. Sektör medyanları İş Yatırım verisinden, enflasyon beklentisi Ayarlar'dan ya da TCMB piyasa katılımcıları anketinden.</p>`;
}
function insightGrid(a) {
  if (a.type !== 'hisse') return '';
  const an = analystHtml(a), kn = karneHtml(a), cl = calHtml(a);
  if (!an && !kn && !cl) return `<div class="note" style="margin-top:24px">Analist beklentileri ve otomatik yorumlar günlük güncellemeyle gelir${DESK ? ' (sağ üstten "Verileri güncelle")' : ''}.</div>`;
  return `<div class="grid g2" style="margin-top:24px">
    <div class="card"><h3>Analist beklentileri</h3>${an || '<p class="sm mut">Bu hisseyi izleyen analist verisi bulunamadı.</p>'}</div>
    <div class="card"><h3>Karne · otomatik yorum</h3>${kn || '<p class="sm mut">Yorum için mali tablo gerekli.</p>'}${cl ? `<h3 style="margin-top:18px">Yaklaşan olaylar</h3>${cl}` : ''}</div>
  </div>`;
}
// Ana sayfa için: portföy ve takip listesindeki hisselerin 14 gün içindeki olayları
function upcomingAll() {
  const out = []; for (const a of Object.values(S.assets)) { if (a.type !== 'hisse') continue; for (const x of calFor(a)) if (dayDiff(today(), x.d) <= 14) out.push({ ...x, sym: a.sym }); }
  return out.sort((p, q) => p.d.localeCompare(q.d));
}

/* ================= Aylık alım asistanı, simülatör, temettü, fon seçici, vergi, rapor ================= */
const MAC = () => S.macro || {};
const cpiN = n => { const ms = C.cpiMonths(S.cpi); if (ms.length < n) return null; return ms.slice(-n).reduce((f, m) => f * (1 + (+S.cpi[m] || 0) / 100), 1) - 1; };
const depNet = () => (C.num(S.settings.depRate) || 36) / 100;
const ymNow = () => today().slice(0, 7);
const monthBuys = ym => TX().filter(t => t.side === 'AL' && t.d && t.d.slice(0, 7) === ym).reduce((s, t) => s + +t.qty * +t.price + (+t.fee || 0), 0);
function dcaStatus() {
  const mon = C.num(S.settings.monthly); if (!(mon > 0)) return null;
  const ym = ymNow(), done = monthBuys(ym); let streak = 0, y = ym;
  const months = []; for (let i = 0; i < 12; i++) { months.push(y); y = prevYm(y); }
  const hit = months.slice(1).filter(m => monthBuys(m) >= mon * .5).length;
  for (const m of months.slice(1)) { if (monthBuys(m) >= mon * .5) streak++; else break; }
  const day = +S.settings.dcaDay || null, td = +today().slice(8, 10);
  return { mon, done, left: Math.max(0, mon - done), hit, streak, day, due: day && td >= day && done < mon * .5 };
}
function assetHint(sym) {
  const a = S.assets[sym]; if (!a) return '';
  const s = sig(a), l = s?.comb?.label, out = [];
  if (l === 'SAT' || l === 'GÜÇLÜ SAT') out.push(`<span class="dn" title="Teknik ve temel sinyal">sinyal ${l}</span>`);
  const t = s?.comb?.t; if (t && t.rsi != null && t.rsi > 75) out.push('<span class="dn" title="RSI 75 üstü: kısa vadede sert yükselmiş">ısınmış</span>');
  if (staleDays(a)) out.push('<span class="mut">fiyat eski</span>');
  return out.length ? ' <span class="xs">(' + out.join(', ') + ')</span>' : '';
}

/* ---- Düzenli alım simülatörü ---- */
function simSeries(key) {
  const B = S.bench || {};
  if (key === '@usd') return { ad: 'Dolar (USD/TL)', s: B.usd }; if (key === '@gold') return { ad: 'Gram altın', s: B.gold }; if (key === '@xu') return { ad: 'BIST 100', s: B.xu100 };
  const a = S.assets[key]; return a && a.px && a.px.length > 60 ? { ad: key, s: a.px.map(r => [r[0], r[4]]) } : null;
}
function dcaSim(ser, amt, yrs) {
  if (!ser || ser.length < 30) return null;
  const end = ser[ser.length - 1][0], startD = new Date(Date.parse(end) - yrs * 365.25 * 864e5).toISOString().slice(0, 10);
  const first = ser.find(r => r[0] >= startD); if (!first) return null;
  const buys = []; let ym = null;
  for (const r of ser) { if (r[0] < first[0]) continue; const m = r[0].slice(0, 7); if (m !== ym) { ym = m; if (r[0].slice(0, 7) !== end.slice(0, 7) || buys.length === 0) buys.push({ d: r[0], p: r[1] }); } }
  if (buys.length < 2) return null;
  const last = ser[ser.length - 1][1]; let units = 0; buys.forEach(b => units += amt / b.p);
  const inv = amt * buys.length, val = units * last;
  const x = xirr([...buys.map(b => ({ d: b.d, a: -amt })), { d: end, a: val }]);
  const lump = inv / buys[0].p * last;   // aynı toplamı ilk ay tek seferde
  let need = null; if (C.cpiMonths(S.cpi).length) { const upTo = C.cpiMonths(S.cpi).slice(-1)[0]; need = buys.reduce((s, b) => s + amt * (C.cpiFactor(S.cpi, b.d, upTo) ?? 1), 0); }
  const best = buys.reduce((m, b) => b.p < m.p ? b : m), worst = buys.reduce((m, b) => b.p > m.p ? b : m);
  const avgCost = inv / units;
  return { n: buys.length, from: buys[0].d, end, inv, val, x, lump, need, best, worst, avgCost, avgPx: buys.reduce((s, b) => s + b.p, 0) / buys.length, last };
}
function rSim() {
  const sel = $('#simSym'); if (!sel) return;
  const opts = [['@xu', 'BIST 100'], ['@gold', 'Gram altın'], ['@usd', 'Dolar (USD/TL)'], ...Object.values(S.assets).filter(a => a.px && a.px.length > 60).sort((a, b) => a.sym.localeCompare(b.sym)).map(a => [a.sym, `${a.sym}${a.name ? ' · ' + a.name.slice(0, 28) : ''}`])];
  const cur = sel.value || S.settings.simSym || '@xu';
  sel.innerHTML = opts.map(([k, l]) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const ss = simSeries(sel.value), amt = C.num($('#simAmt').value) || 0, yrs = +$('#simYrs').value;
  const r = ss && amt > 0 ? dcaSim(ss.s, amt, yrs) : null;
  if (!r) { $('#simBox').innerHTML = '<p class="sm mut">Bu varlık için yeterli fiyat geçmişi yok (karşılaştırma serileri tam güncellemede gelir).</p>'; return; }
  const short = dayDiff(r.from, r.end) < yrs * 365 - 45;
  $('#simBox').innerHTML = `<div class="rpk">
    <div><span class="xs mut">${r.n} ay × ${fm(amt)}</span><b>${fm(r.inv)}</b><span class="xs mut">toplam yatırılan</span></div>
    <div><span class="xs mut">Bugünkü değer</span><b class="${cls(r.val - r.inv)}">${fm(r.val)}</b><span class="xs ${cls(r.val - r.inv)}">${fpct(r.val / r.inv - 1)} · yıllık ${fpct(r.x)}</span></div>
    ${r.need ? `<div><span class="xs mut">Enflasyonu yakalamak için</span><b>${fm(r.need)}</b><span class="xs ${cls(r.val - r.need)}">${r.val >= r.need ? 'enflasyonu yendi' : 'enflasyonun gerisinde'} (${fm(r.val - r.need)})</span></div>` : ''}
    <div><span class="xs mut">Tek seferde ilk ay yatırsaydın</span><b>${fm(r.lump)}</b><span class="xs mut">${r.lump > r.val ? 'tek seferlik daha iyi olurdu' : 'düzenli alım daha iyi oldu'}</span></div>
  </div>
  <p class="sm" style="margin:12px 0 0">Ortalama maliyetin <b>${fmt(r.avgCost, 2)}</b>, aynı ayların ortalama fiyatı ${fmt(r.avgPx, 2)}: düzenli alım, ucuz aylarda daha çok adet aldırdığı için ortalama maliyeti fiyat ortalamasının ${r.avgCost <= r.avgPx ? 'altına' : 'üstüne'} çeker. En ucuz alım ${dtr(r.best.d)} (${fmt(r.best.p, 2)}), en pahalı ${dtr(r.worst.d)} (${fmt(r.worst.p, 2)}).${short ? ` <span class="mut">Fiyat geçmişi ${dtr(r.from)} tarihinden başlıyor.</span>` : ''}</p>`;
}
document.addEventListener('change', e => { if (['simSym', 'simYrs'].includes(e.target.id)) { if (e.target.id === 'simSym') { S.settings.simSym = e.target.value; } rSim(); } });
document.addEventListener('input', e => { if (e.target.id === 'simAmt') rSim(); });

/* ---- Temettü ---- */
const trD = s => { const m = String(s || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
function divRows() {
  const P = portfolio(), out = [];
  for (const p of P.pos.filter(p => p.qty > 0)) {
    const a = S.assets[p.sym]; if (!a || a.type !== 'hisse') continue;
    const px = lastOf(a).v; let hb = null, src = '';
    const L = (a.ins?.i?.temettu || []).map(d => ({ d: trD(d.d), hb: d.hb })).filter(d => d.d && d.hb > 0 && dayDiff(d.d, today()) <= 380);
    if (L.length) { hb = L.reduce((s, d) => s + d.hb, 0); src = 'İş Yatırım'; }
    else if (a.ins?.y?.divY > 0 && px) { hb = a.ins.y.divY * px; src = 'Yahoo verim'; }
    const up = calFor(a).filter(x => /Temettü/.test(x.t));
    out.push({ sym: p.sym, qty: p.qty, px, hb, src, gross: hb != null ? hb * p.qty : null, net: hb != null ? hb * p.qty * (a.mkt === 'US' ? 1 : .85) : null, y: hb && px ? hb / px : null, us: a.mkt === 'US', up, last: L[0]?.d });
  }
  return out;
}
function rDiv() {
  const R = divRows(); if (!$('#divTable')) return;
  if (!R.length) { $('#divTable').innerHTML = '<tbody><tr><td class="mut">Portföyünde hisse yok.</td></tr></tbody>'; $('#divNote').textContent = ''; return; }
  const tot = R.reduce((s, r) => s + (r.net || 0), 0);
  $('#divTable').innerHTML = `<thead><tr><th>Hisse</th><th class="n">Adet</th><th class="n">Son 12 ay hisse başı</th><th class="n">Verim</th><th class="n">Yıllık tahmini (net)</th><th>Yaklaşan</th></tr></thead><tbody>${R.map(r => `<tr><td><b>${esc(r.sym)}</b>${r.src ? `<br><span class="xs mut">${r.src}${r.last ? ' · son ' + dtr(r.last) : ''}</span>` : ''}</td><td class="n">${fmt(r.qty, r.qty % 1 ? 4 : 0)}</td><td class="n">${r.hb != null ? fmt(r.hb, r.hb < 10 ? 3 : 2) + (r.us ? ' TL*' : ' TL') : '<span class="mut">dağıtmamış</span>'}</td><td class="n">${r.y != null ? '%' + fmt(r.y * 100, 2) : '—'}</td><td class="n">${r.net != null ? fm(r.net) : '—'}</td><td class="sm">${r.up.length ? r.up.map(x => `${dtr(x.d)} ${x.idx && DESK ? `<a href="#" data-det="${esc(x.idx)}">KAP</a>` : ''}`).join('<br>') : '<span class="mut">—</span>'}</td></tr>`).join('')}<tr><td colspan="4"><b>Toplam</b></td><td class="n"><b>${fm(tot)}</b></td><td></td></tr></tbody>`;
  $('#divNote').innerHTML = `Tahmin geçen yılın temettüsüne dayanır; şirket bu yıl daha az ya da hiç dağıtmayabilir. ${R.some(r => r.us) ? '* Yabancı hisselerde Yahoo temettü verimi bugünkü fiyata uygulanır; ABD %15–30 kaynak vergisi keser ve Türkiye\'de beyan gerekebilir (Vergi sekmesi). ' : ''}Ayda ortalama ${fm(tot / 12)}.`;
}

/* ---- Fon seçici ---- */
let fsSort = 'g1y', fsDir = -1;
function fonRows() { const F = S.fonlar; if (!F || !F.rows) return []; const c = F.cols; return F.rows.map(r => Object.fromEntries(c.map((k, i) => [k, r[i]]))); }
// Fon maliyetleri: elindeki fonların yıllık ücreti, TL karşılığı, uzun vadeli etkisi; istenirse aynı türdeki fonlarla karşılaştırma
let FEEC = {}; try { FEEC = JSON.parse(localStorage.getItem('fonUcret') || '{}'); } catch (e) { FEEC = {}; }
const feeOf = k => { const a = S.assets[k]; if (a && a.fee && a.fee.y != null) return a.fee; const c = FEEC[k]; return c && c.y != null && Date.now() - Date.parse(c.at || 0) < 45 * 864e5 ? c : null; };
let FCMP = null, fcBusy = false;
function rFonUcret() {
  const box = $('#fsUcret'); if (!box) return; const P = portfolio(), all = fonRows(), byK = Object.fromEntries(all.map(r => [r.kod, r]));
  const H = P.pos.filter(p => p.qty > 0 && S.assets[p.sym]?.type === 'fon').map(p => ({ p, f: feeOf(p.sym), r: byK[p.sym] })).sort((a, b) => b.p.value - a.p.value);
  if (!H.length) { box.innerHTML = '<h3>Fon maliyetlerin</h3><p class="sm mut" style="margin:0">Elinde fon yok.</p>'; return; }
  const K = H.filter(x => x.f), tv = K.reduce((s, x) => s + x.p.value, 0), wf = tv ? K.reduce((s, x) => s + x.p.value * x.f.y, 0) / tv : null, ytl = K.reduce((s, x) => s + x.p.value * x.f.y / 100, 0);
  const row = x => `<tr><td>${ico('fon', x.p.sym)}<b>${esc(x.p.sym)}</b><div class="xs mut">${esc(String(x.r?.tur || '').slice(0, 40))}</div></td><td class="n">${fm(x.p.value)}</td><td class="n">${x.f ? '<b>%' + fmt(x.f.y, 2) + '</b>' : '<span class="mut">—</span>'}</td><td class="n">${x.f ? fm(x.p.value * x.f.y / 100) : '—'}</td><td class="n">${x.f ? '%' + fmt(C.feeDrag(x.f.y, 10) * 100, 0) : '—'}</td><td class="n"><button type="button" class="ghost sm" data-fccmp="${esc(x.p.sym)}" ${fcBusy ? 'disabled' : ''}>Benzerleriyle karşılaştır</button></td></tr>`;
  let cmp = '';
  if (FCMP) { const L = FCMP.list.map(k => ({ k, r: byK[k], f: feeOf(k) })).filter(x => x.r);
    const med = (() => { const v = L.map(x => x.f && x.f.y).filter(v => v != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; })();
    cmp = `<h4 style="margin:18px 0 6px">${esc(FCMP.sym)} ile aynı türdeki fonlar <span class="xs mut">(${esc(FCMP.tur)}; son 3 yılda en çok getirenler)</span></h4>${fcBusy ? '<p class="sm mut">Ücretler KAP\'tan alınıyor…</p>' : ''}
      <div class="scroll"><table><thead><tr><th>Fon</th><th class="n">Yıllık ücret</th><th class="n">1 yıl</th><th class="n">3 yıl</th><th class="n">5 yıl</th></tr></thead><tbody>${L.sort((a, b) => (a.f?.y ?? 99) - (b.f?.y ?? 99)).map(x => `<tr${x.k === FCMP.sym ? ' style="background:var(--soft)"' : ''}><td><b>${esc(x.k)}</b> <span class="xs mut">${esc(String(x.r.ad || '').slice(0, 46))}</span></td><td class="n">${x.f ? '%' + fmt(x.f.y, 2) : '<span class="mut">—</span>'}</td><td class="n">${x.r.g1y != null ? fpct(x.r.g1y / 100) : '—'}</td><td class="n">${x.r.g3y != null ? fpct(x.r.g3y / 100) : '—'}</td><td class="n">${x.r.g5y != null ? fpct(x.r.g5y / 100) : '—'}</td></tr>`).join('')}</tbody></table></div>
      ${med != null ? `<p class="sm" style="margin:6px 0 0">Bu grubun ortanca ücreti %${fmt(med, 2)}${feeOf(FCMP.sym) ? `; ${esc(FCMP.sym)} %${fmt(feeOf(FCMP.sym).y, 2)} ile ${feeOf(FCMP.sym).y > med + .1 ? '<b>ortancanın üstünde</b>' : feeOf(FCMP.sym).y < med - .1 ? 'ortancanın altında' : 'ortanca civarında'}` : ''}.</p>` : ''}
      <p class="xs mut" style="margin:4px 0 0">Getiriler TEFAS'ın açıkladığı, ücret düşüldükten sonraki getirilerdir. Düşük ücret tek başına iyi fon demek değildir; ama aynı stratejide uzun vadede farkı büyür.</p>`; }
  box.innerHTML = `<h3>Fon maliyetlerin</h3>
    <p class="sm" style="margin:0 0 8px">${K.length ? `Ücreti bilinen fonlarının ağırlıklı yıllık yönetim ücreti <b>%${fmt(wf, 2)}</b>: bugünkü tutarla yılda yaklaşık <b>${fm(ytl)}</b>. Bu ücret 10 yılda birikimin yaklaşık <b>%${fmt(C.feeDrag(wf, 10) * 100, 0)}</b>'ini götürür.` : 'Ücretler bir sonraki tam güncellemede KAP\'tan alınır.'}</p>
    <div class="scroll"><table><thead><tr><th>Fon</th><th class="n">Değer</th><th class="n">Yıllık ücret</th><th class="n">Yılda ≈</th><th class="n">10 yılda</th><th></th></tr></thead><tbody>${H.map(row).join('')}</tbody></table></div>${cmp}
    <p class="xs mut" style="margin:8px 0 0">Kaynak: KAP fon sayfası, "Komisyon ve gider bilgileri" (uygulanan yıllık yönetim ücreti). Fonun diğer giderleri (aracılık, saklama vb.) ayrıca vardır; toplamı SPK'nın "toplam gider" sınırıyla kısıtlıdır. "10 yılda" sütunu, getiriden bağımsız olarak ücretin birikimden götürdüğü payı gösterir.</p>`;
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-fccmp]'); if (!b || fcBusy || !window.pusula.fundFees) return;
  const sym = b.dataset.fccmp, all = fonRows(), me = all.find(r => r.kod === sym); if (!me) { toast('Fon kataloğu henüz yok; önce tam güncelleme yap.'); return; }
  const list = [sym, ...all.filter(r => r.tur === me.tur && r.kod !== sym && r.g3y != null).sort((a, b) => b.g3y - a.g3y).slice(0, 11).map(r => r.kod)];
  FCMP = { sym, tur: me.tur, list }; fcBusy = true; rFonUcret();
  const need = list.filter(k => !feeOf(k)); let R = {}; try { R = need.length ? await window.pusula.fundFees(need) : {}; } catch (x) { R = {}; }
  for (const [k, v] of Object.entries(R || {})) if (v && v.y != null) FEEC[k] = v; try { localStorage.setItem('fonUcret', JSON.stringify(FEEC)); } catch (x) { }
  fcBusy = false; rFonUcret(); });
function rFonsec() {
  try { rFonUcret(); } catch (e) { console.error(e); }
  const F = S.fonlar, all = fonRows(), c12 = cpiN(12), c36 = cpiN(36), dep = depNet();
  $('#fsInfo').innerHTML = F ? `Kaynak: TEFAS · ${all.length} fon · güncelleme ${esc(new Date(F.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }))}${c12 != null ? ` · son 12 ay TÜFE %${fmt(c12 * 100, 1)}` : ''}` : 'Fon kataloğu ilk tam güncellemede gelir (sağ üstten "Verileri güncelle").';
  // senin fonların
  const P = portfolio(), held = P.pos.filter(p => p.qty > 0 && S.assets[p.sym]?.type === 'fon').map(p => p.sym), byK = Object.fromEntries(all.map(r => [r.kod, r]));
  const turMed = {}; for (const r of all) (turMed[r.tip + r.tur] = turMed[r.tip + r.tur] || []).push(r.g1y);
  const mm = k => { const v = (turMed[k] || []).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
  const rankIn = r => { const L = all.filter(x => x.tip === r.tip && x.tur === r.tur && x.g1y != null).sort((a, b) => b.g1y - a.g1y); const i = L.findIndex(x => x.kod === r.kod); return i >= 0 ? [i + 1, L.length] : null; };
  const mine = held.map(k => byK[k]).filter(Boolean);
  $('#fsMine').innerHTML = !F ? '<p class="sm mut">Katalog bekleniyor.</p>' : !held.length ? '<p class="sm mut">Portföyünde fon yok.</p>' : `<div class="scroll"><table><thead><tr><th>Fon</th><th class="n">1 yıl</th><th class="n">Türünün medyanı</th><th class="n">Türünde sıra</th><th class="n">Reel (TÜFE sonrası)</th><th class="n">Mevduata göre</th><th class="n">3 yıl (yıllık)</th><th>Değerlendirme</th></tr></thead><tbody>${mine.map(r => {
      const g = r.g1y != null ? r.g1y / 100 : null, real = g != null && c12 != null ? (1 + g) / (1 + c12) - 1 : null, vsDep = g != null ? g - dep : null, rk = rankIn(r), md = mm(r.tip + r.tur);
      const g3 = r.g3y != null ? Math.pow(1 + r.g3y / 100, 1 / 3) - 1 : null, c3 = c36 != null ? Math.pow(1 + c36, 1 / 3) - 1 : null;
      const v = g == null ? '<span class="mut">1 yıllık geçmiş yok</span>' : real > 0 && vsDep > 0 ? '<span class="up">Enflasyonu ve mevduatı yendi</span>' : real > 0 ? '<span>Enflasyonu yendi, mevduatın gerisinde</span>' : '<span class="dn">Enflasyonun gerisinde</span>';
      return `<tr><td><b>${esc(r.kod)}</b><br><span class="xs mut">${esc(r.tur)} · risk ${r.risk ?? '—'}</span></td><td class="n ${cls(g)}">${fpct(g)}</td><td class="n">${md != null ? fpct(md / 100) : '—'}</td><td class="n">${rk ? `${rk[0]} / ${rk[1]}` : '—'}</td><td class="n ${cls(real)}">${fpct(real)}</td><td class="n ${cls(vsDep)}">${vsDep != null ? (vsDep >= 0 ? '+' : '−') + fmt(Math.abs(vsDep) * 100, 1) + ' puan' : '—'}</td><td class="n">${g3 != null ? fpct(g3) + (c3 != null ? `<br><span class="xs ${cls(g3 - c3)}">TÜFE ${fpct(c3)}</span>` : '') : '—'}</td><td class="sm">${v}</td></tr>`;
    }).join('')}</tbody></table></div><p class="xs mut" style="margin:8px 0 0">Mevduat karşılaştırması net yıllık %${fmt(dep * 100, 1)} ile (Plan sekmesinden değiştirilebilir). ${MAC().pka?.tufe12 ? `Piyasa katılımcıları önümüzdeki 12 ay için %${fmt(MAC().pka.tufe12, 1)} enflasyon bekliyor; bundan sonra reel kazanç için fonun bunun üstünde getirmesi gerekir.` : ''}</p>`;
  // filtreler
  const tip = $('#fsTip').value || 'YAT', turs = [...new Set(all.filter(r => r.tip === tip).map(r => r.tur))].sort();
  const tsel = $('#fsTur'), tv = tsel.value; tsel.innerHTML = '<option value="">Tümü</option>' + turs.map(t => `<option${t === tv ? ' selected' : ''}>${esc(t)}</option>`).join('');
  const q = C.norm($('#fsQ').value), maxR = +$('#fsRisk').value || 7;
  let L = all.filter(r => r.tip === tip && (!tsel.value || r.tur === tsel.value) && ($('#fsSerbest').checked || tsel.value === 'Serbest' || r.tur !== 'Serbest') && (r.risk == null || r.risk <= maxR) && (!q || C.norm(r.kod + ' ' + r.ad).includes(q)));
  L.forEach(r => r.real = r.g1y != null && c12 != null ? (1 + r.g1y / 100) / (1 + c12) - 1 : null);
  L.sort((a, b) => { const x = a[fsSort], y = b[fsSort]; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * fsDir; });
  const th = (k, l) => `<th class="n" data-fss="${k}" style="cursor:pointer">${l}${fsSort === k ? (fsDir < 0 ? ' ↓' : ' ↑') : ''}</th>`;
  const pc = v => v == null ? '—' : `<span class="${cls(v)}">${fpct(v / 100)}</span>`;
  $('#fsTable').innerHTML = !F ? '' : `<thead><tr><th>Fon</th>${th('risk', 'Risk')}${th('g1a', '1 ay')}${th('g3a', '3 ay')}${th('g6a', '6 ay')}${th('gyb', 'Yıl başı')}${th('g1y', '1 yıl')}${th('real', 'Reel 1 yıl')}${th('g3y', '3 yıl')}${th('g5y', '5 yıl')}<th></th></tr></thead><tbody>${L.slice(0, 150).map(r => `<tr${held.includes(r.kod) ? ' style="background:var(--soft)"' : ''}><td style="min-width:300px"><b>${esc(r.kod)}</b> <span class="xs mut">${esc(r.tur)}</span><br><span class="xs">${esc(r.ad)}</span></td><td class="n">${r.risk ?? '—'}</td><td class="n">${pc(r.g1a)}</td><td class="n">${pc(r.g3a)}</td><td class="n">${pc(r.g6a)}</td><td class="n">${pc(r.gyb)}</td><td class="n"><b>${pc(r.g1y)}</b></td><td class="n">${r.real != null ? `<span class="${cls(r.real)}">${fpct(r.real)}</span>` : '—'}</td><td class="n">${pc(r.g3y)}</td><td class="n">${pc(r.g5y)}</td><td>${S.assets[r.kod] ? '<span class="xs mut">listede</span>' : `<button class="ghost sm" style="white-space:nowrap" data-fwatch="${esc(r.kod)}" data-ad="${esc(r.ad)}">Takibe al</button>`}</td></tr>`).join('')}</tbody>${L.length > 150 ? `<tfoot><tr><td colspan="11" class="xs mut">${L.length} fondan ilk 150'si gösteriliyor; aramayı daralt.</td></tr></tfoot>` : ''}`;
}
document.addEventListener('click', async e => {
  const h = e.target.closest('[data-fss]'); if (h) { const k = h.dataset.fss; if (fsSort === k) fsDir *= -1; else { fsSort = k; fsDir = k === 'risk' ? 1 : -1; } rFonsec(); return; }
  const w = e.target.closest('[data-fwatch]'); if (w) { const k = w.dataset.fwatch; const a = ensureAsset(k, 'fon'); if (!a.name) a.name = w.dataset.ad; await putAsset(a); toast(`${k} İncele sekmesine eklendi; fiyat geçmişi ve içeriği çekiliyor.`); if (DESK) pRefresh([k]).catch(() => { }); rFonsec(); }
});
document.addEventListener('change', e => { if (['fsTip', 'fsTur', 'fsRisk', 'fsSerbest'].includes(e.target.id)) rFonsec(); if (e.target.id === 'rdRisk') { S.settings.rdRiskShow = !e.target.checked; putSettings(); rRadar(); } });
document.addEventListener('input', e => { if (e.target.id === 'fsQ') rFonsec(); });

/* ---- Vergi ---- */
const isForeign = sym => S.assets[sym]?.type === 'hisse' && S.assets[sym]?.mkt === 'US';
function rVergi() {
  const yNow = +today().slice(0, 4), ysel = $('#vgYil');
  const years = [...new Set([yNow, yNow - 1, ...TX().map(t => +String(t.d).slice(0, 4))])].filter(y => y >= 2020 && y <= yNow).sort((a, b) => b - a);
  const def = +today().slice(5, 7) <= 3 ? yNow - 1 : yNow, cur = +ysel.value || def;
  ysel.innerHTML = years.map(y => `<option${y === cur ? ' selected' : ''}>${y}</option>`).join('');
  const Y = +ysel.value || cur;
  $('#vgDue').innerHTML = `${Y} gelirleri için beyanname <b>1–31 Mart ${Y + 1}</b> arasında verilir; vergi Mart ve Temmuz'da iki taksitte ödenir.`;
  const ufe = MAC().ufe || null;
  const tx = TX().filter(t => isForeign(t.sym));
  const L = C.taxFifo(tx, Y, ufe);
  const tg = L.reduce((s, r) => s + r.gain, 0), miss = L.some(r => r.miss);
  $('#vgFor').innerHTML = !L.length ? `<tbody><tr><td class="mut">${Y} yılında yurt dışı hisse satışın yok.${tx.length ? '' : ' (Yabancı hisse işlemi girilmemiş.)'}</td></tr></tbody>` : `<thead><tr><th>Hisse</th><th>Alış → satış</th><th class="n">Adet</th><th class="n">Alış bedeli</th><th class="n">Yİ-ÜFE artışı</th><th class="n">Endeksli maliyet</th><th class="n">Satış bedeli</th><th class="n">Kazanç</th></tr></thead><tbody>${L.map(r => `<tr><td><b>${esc(r.sym)}</b></td><td class="sm">${dtr(r.buy)} → ${dtr(r.sell)}</td><td class="n">${fmt(r.q, r.q % 1 ? 4 : 0)}</td><td class="n">${fm(r.cost)}</td><td class="n">${r.f != null ? `${fpc(r.f - 1)}${r.idx ? '' : ' <span class="xs mut">(%10 altı)</span>'}` : '<span class="dn xs">endeks eksik</span>'}</td><td class="n">${fm(r.icost)}</td><td class="n">${fm(r.proc)}</td><td class="n ${cls(r.gain)}">${fm(r.gain)}</td></tr>`).join('')}<tr><td colspan="7"><b>Toplam (zararlar kârdan düşülür)</b></td><td class="n ${cls(tg)}"><b>${fm(tg)}</b></td></tr></tbody>`;
  $('#vgForNote').innerHTML = `Tutarlar işlemi girdiğin TL fiyatlarıyla hesaplandı. Beyanda alış ve satış bedeli, işlem günündeki <b>TCMB döviz alış kuruyla</b> TL'ye çevrilir; aracı kurumunun dökümündeki dolar tutarlarla karşılaştır. Komisyonlar maliyete eklendi, satış tutarından düşüldü.${miss ? ' <span class="dn">Bazı aylar için Yİ-ÜFE verisi yok (tam güncellemede TCMB\'den gelir).</span>' : ''}${ufe ? '' : ' <span class="dn">Yİ-ÜFE verisi henüz çekilmedi.</span>'}`;
  // temettü
  const rec = Object.values(S.divs || {}).filter(x => x.d && x.d.startsWith(String(Y)) && S.assets[x.sym]?.mkt === 'US').reduce((a, x) => a + (+x.gross || +x.net / .8 || 0), 0);
  const fd0 = (S.settings.fdiv || {})[Y], fd = fd0 != null ? fd0 : (rec ? Math.round(rec) : null); const est = rec || divRows().filter(r => r.us).reduce((s, r) => s + (r.gross || 0), 0);
  const lim = Y >= 2026 ? 22000 : 18000;
  $('#vgDiv').innerHTML = `<p class="sm" style="margin-top:0">Yurt dışı hisselerden aldığın temettüler (vergi kesintisi Türkiye'de yapılmadığı için) toplamı <b>${fm(lim)}</b>'yi aşarsa tamamı beyan edilir; yurt dışında ödenen vergi, Türkiye'de hesaplanan vergiden belirli sınırlarla mahsup edilebilir.</p>
    <div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap"><div><label for="vgFdiv">${Y} yılında aldığın yurt dışı temettü (brüt, TL)</label><input id="vgFdiv" inputmode="decimal" style="width:170px" value="${fd0 != null ? esc(String(fd0)) : ''}" placeholder="${est ? fmt(est, 0) : '0'}"></div>${rec && fd0 == null ? `<span class="xs up">Kayıtlı temettülerinden ${fm(rec)} brüt otomatik kullanıldı.</span>` : ''}${est ? `<span class="xs mut">Yahoo verimine göre tahmini yıllık ${fm(est)}; gerçek tutarı aracı kurum dökümünden yaz.</span>` : ''}</div>`;
  // özet
  const div = fd != null ? +fd : 0, divIn = div > lim ? div : 0, other = C.num(S.settings.vgOther) || 0;
  const matrah = Math.max(0, tg) + divIn, base = C.incomeTax(other, Y), tax = C.incomeTax(matrah + other, Y) - base;
  $('#vgSum').innerHTML = `<div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px"><div><label for="vgOther">Beyana girecek diğer gelirin (kira vb., TL)</label><input id="vgOther" inputmode="decimal" style="width:170px" value="${other ? esc(String(other)) : ''}" placeholder="0"></div><span class="xs mut">Tek işverenden alınan ve sınırı aşmayan maaş genelde beyana girmez.</span></div>
    <div class="lv"><span>Yurt dışı hisse kazancı</span><span>${fm(Math.max(0, tg))}</span><span>Yurt dışı temettü ${div && !divIn ? '<span class="xs mut">(sınırın altında, beyan yok)</span>' : ''}</span><span>${fm(divIn)}</span><span><b>Bu gelirlerden doğan tahmini vergi</b></span><span><b>${fm(tax)}</b></span>${matrah + other > 0 ? `<span>Ortalama oran</span><span>${fpc(matrah ? tax / matrah : 0)}</span>` : ''}</div>
    <p class="xs mut" style="margin:10px 0 0">${Y} ücret dışı gelir tarifesiyle (${C.TARIFE[Y] ? '' : 'tarife bilinmediği için 2026 tarifesi, '}%15–%40) hesaplandı. ${matrah === 0 ? 'Beyan gerektiren kazanç görünmüyor.' : 'Beyan zorunlu görünüyor.'} Yurt dışında kesilen vergiler ve yıl içinde ödenen geçici vergiler hesaba katılmadı.</p>`;
  rTax();
}
document.addEventListener('change', async e => {
  if (e.target.id === 'vgYil') { rVergi(); return; }
  if (e.target.id === 'vgFdiv') { const Y = +$('#vgYil').value; const v = C.num(e.target.value); S.settings.fdiv = { ...(S.settings.fdiv || {}), [Y]: isFinite(v) ? v : null }; await putSettings(); rVergi(); return; }
  if (e.target.id === 'vgOther') { S.settings.vgOther = C.num(e.target.value) || null; await putSettings(); rVergi(); return; }
});

/* ---- Alım öncesi kontrol listesi ---- */
function txInfo() {
  const box = $('#txInfo'); if (!box) return;
  const side = $('#txSide').value, v = $('#txSym').value.trim(), sym = S.assets[v.toUpperCase()] ? v.toUpperCase() : S.assets[trKey(v)] ? trKey(v) : v.toUpperCase();
  $('#txChk').hidden = side !== 'AL';
  const n = [...document.querySelectorAll('[data-chk]')].filter(x => x.checked).length; $('#txChkN').textContent = n ? `${n}/5` : '';
  const a = S.assets[sym], qty = C.num($('#txQty').value), pr = C.num($('#txPrice').value), out = [];
  if (a) {
    const s = sig(a); if (s?.comb) out.push(`Sinyal: ${tagH(s.comb.label)}`);
    const y = a.ins?.y; if (y?.mean && y?.px && y.n >= 3) out.push(`${y.n} analistin ortalama hedefi ${fpct(y.mean / y.px - 1)}`);
    if (a.ins?.i?.oneri) out.push(`İş Yatırım: ${esc(a.ins.i.oneri)}`);
    const k = karne(a); if (k.bad.length) out.push(`<span class="dn">${k.bad.length} dikkat notu</span> (<a href="#analiz" data-goa="${esc(sym)}">karneye bak</a>)`);
  }
  if (qty > 0 && pr > 0) {
    const P = portfolio(), amt = qty * pr, tot = P.value + amt, cur = (P.pos.find(p => p.sym === sym)?.value) || 0, w = (cur + amt) / tot;
    out.push(`Alımdan sonra ${esc(sym)} portföyün <b class="${w > .1 ? 'dn' : ''}">%${fmt(w * 100, 1)}</b>'i olur`);
  }
  box.hidden = !out.length; box.innerHTML = out.join(' · ');
}
['txSym', 'txQty', 'txPrice', 'txSide'].forEach(id => { $('#' + id)?.addEventListener('input', txInfo); $('#' + id)?.addEventListener('change', txInfo); });
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.chk != null) txInfo(); });
document.addEventListener('click', e => { const g = e.target.closest('[data-goa]'); if (g) { e.preventDefault(); goAnaliz(g.dataset.goa); } });

/* ---- Aylık rapor ---- */
function qtyAt(sym, d) { let q = 0; for (const t of TX()) if (t.sym === sym && t.d && t.d <= d) q += t.side === 'AL' ? +t.qty : -t.qty; return Math.max(0, q); }
function valuesAt(d) {
  const out = { tot: 0, cls: {}, sym: {} }; const syms = [...new Set(TX().map(t => t.sym))];
  for (const s of syms) { const q = qtyAt(s, d); if (q <= 0) continue; const p = priceFn(s).f(d); if (p == null) continue; const v = q * p, ty = S.assets[s]?.type || 'fon'; out.tot += v; out.cls[ty] = (out.cls[ty] || 0) + v; out.sym[s] = { v, p, q }; }
  return out;
}
function rRapor() {
  const sel = $('#rpAy'); const first = TX().map(t => t.d).filter(Boolean).sort()[0];
  if (!first) { $('#rpBody').innerHTML = '<div class="empty">Rapor için önce işlem gir.</div>'; sel.innerHTML = ''; return; }
  const months = []; let y = ymNow(); while (y >= first.slice(0, 7) && months.length < 24) { months.push(y); y = prevYm(y); }
  const cur = sel.value && months.includes(sel.value) ? sel.value : (+today().slice(8, 10) <= 7 && months[1] ? months[1] : months[0]);
  sel.innerHTML = months.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${AYADI[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join('');
  const M = sel.value || cur, ad = `${AYADI[+M.slice(5) - 1]} ${M.slice(0, 4)}`;
  const d0 = (() => { const p = prevYm(M); const [yy, mm] = p.split('-').map(Number); return `${p}-${pad(new Date(yy, mm, 0).getDate())}`; })();
  const isCur = M === ymNow(), d1 = isCur ? today() : (() => { const [yy, mm] = M.split('-').map(Number); return `${M}-${pad(new Date(yy, mm, 0).getDate())}`; })();
  const V0 = valuesAt(d0), V1 = valuesAt(d1);
  const txm = TX().filter(t => t.d && t.d.slice(0, 7) === M).sort((a, b) => a.d.localeCompare(b.d));
  const flow = txm.reduce((s, t) => s + (t.side === 'AL' ? 1 : -1) * (+t.qty * +t.price) + (t.side === 'AL' ? (+t.fee || 0) : 0), 0);
  const divM = Object.values(S.divs || {}).filter(x => x.d && x.d.slice(0, 7) === M).reduce((a, x) => a + (+x.net || 0), 0);
  const gain = V1.tot - V0.tot - flow + divM, ret = V0.tot + flow / 2 > 0 ? gain / (V0.tot + flow / 2) : null;
  const cm = S.cpi[M] != null ? +S.cpi[M] / 100 : null, real = ret != null && cm != null ? (1 + ret) / (1 + cm) - 1 : null;
  const ch = Object.keys(V1.sym).filter(s => V0.sym[s] && V0.sym[s].p).map(s => ({ s, r: V1.sym[s].p / V0.sym[s].p - 1, v: V1.sym[s].v })).sort((a, b) => b.r - a.r);
  const ds = dcaStatus(), buys = monthBuys(M);
  const nws = (S.news || []).filter(n => n.d && String(n.d).slice(0, 7) === M).length;
  const upNext = upcomingAll ? Object.values(S.assets).filter(a => a.type === 'hisse').flatMap(a => calFor(a).map(x => ({ ...x, sym: a.sym }))).filter(x => x.d.slice(0, 7) > M).slice(0, 6) : [];
  $('#rpBody').innerHTML = `<div class="card"><h2 style="margin-top:0">${ad} raporu ${isCur ? '<span class="sm mut">(ay devam ediyor, bugüne kadar)</span>' : ''}</h2>
    <div class="rpk">
      <div><span class="xs mut">Ay başı değer</span><b>${fm(V0.tot)}</b><span class="xs mut">${dtr(d0)}</span></div>
      <div><span class="xs mut">${isCur ? 'Bugünkü' : 'Ay sonu'} değer</span><b>${fm(V1.tot)}</b><span class="xs mut">${dtr(d1)}</span></div>
      <div><span class="xs mut">Net para girişi</span><b>${fm(flow)}</b><span class="xs mut">${txm.length} işlem</span></div>
      <div><span class="xs mut">Piyasa kaynaklı değişim</span><b class="${cls(gain)}">${fm(gain)}</b><span class="xs ${cls(ret)}">${ret != null ? 'aylık ' + fpct(ret) : ''}${divM ? ` · ${fm(divM)} temettü dahil` : ''}</span></div>
      <div><span class="xs mut">${ad} TÜFE</span><b>${cm != null ? '%' + fmt(cm * 100, 2) : '—'}</b><span class="xs ${cls(real)}">${real != null ? 'reel ' + fpct(real) : cm == null ? 'henüz açıklanmadı' : ''}</span></div>
    </div>
    <div class="grid g2" style="margin-top:18px">
      <div><h3>Varlık sınıfları</h3><table><thead><tr><th>Sınıf</th><th class="n">Ay başı</th><th class="n">${isCur ? 'Bugün' : 'Ay sonu'}</th><th class="n">Pay</th></tr></thead><tbody>${CLASSES.filter(k => V0.cls[k] || V1.cls[k]).map(k => `<tr><td>${CLS_AD[k]}</td><td class="n">${fm(V0.cls[k] || 0)}</td><td class="n">${fm(V1.cls[k] || 0)}</td><td class="n">%${fmt((V1.cls[k] || 0) / (V1.tot || 1) * 100, 1)}</td></tr>`).join('')}</tbody></table></div>
      <div><h3>Ayın en iyileri ve en kötüleri</h3>${ch.length ? `<div class="lv">${[...ch.slice(0, 3), ...ch.slice(-3).filter(x => !ch.slice(0, 3).includes(x))].map(x => `<span>${esc(x.s)}</span><span class="${cls(x.r)}">${fpct(x.r)}</span>`).join('')}</div>` : '<p class="sm mut">Karşılaştırılacak fiyat yok.</p>'}</div>
    </div>
    <div class="grid g2" style="margin-top:18px">
      <div><h3>Bu ayki işlemler</h3>${txm.length ? `<table><tbody>${txm.map(t => `<tr><td class="sm">${dtr(t.d)}</td><td><b>${esc(t.sym)}</b> <span class="xs ${t.side === 'AL' ? 'up' : 'dn'}">${t.side}</span></td><td class="n">${fm(+t.qty * +t.price)}</td></tr>`).join('')}</tbody></table>` : '<p class="sm mut">İşlem yok.</p>'}
        ${ds ? `<p class="sm" style="margin:10px 0 0">Aylık alım hedefi ${fm(ds.mon)} · bu ay ${fm(buys)} ${buys >= ds.mon * .95 ? '<span class="up">✓ tamam</span>' : buys > 0 ? '<span class="mut">(kısmen)</span>' : '<span class="dn">(alım yok)</span>'}</p>` : ''}</div>
      <div><h3>Notlar</h3><ul class="why">${[nws ? `${nws} yeni KAP bildirimi/haber geldi.` : '', upNext.length ? 'Gelecek ay: ' + upNext.map(x => `${esc(x.sym)} ${esc(x.t.toLocaleLowerCase('tr-TR'))} ${dtr(x.d)}`).join(', ') + '.' : '', MAC().pka?.tufe12 ? `Piyasanın 12 ay sonrası enflasyon beklentisi %${fmt(MAC().pka.tufe12, 1)} (${esc(MAC().pka.ay || '')} anketi).` : '', cm == null ? `${ad} enflasyonu ayın 3'ünde açıklanır; o zaman reel getiri hesaplanır.` : ''].filter(Boolean).map(x => `<li>${x}</li>`).join('') || '<li class="mut">Not yok.</li>'}</ul></div>
    </div>
    <p class="xs mut" style="margin:14px 0 0">Aylık getiri yaklaşık hesaptır (ay içindeki para girişlerinin yarısı ay başında sayılır). Fiyatı olmayan günlerde en yakın bilinen fiyat kullanılır.</p></div>`;
}
document.addEventListener('change', e => { if (e.target.id === 'rpAy') rRapor(); });
document.addEventListener('click', e => { if (e.target.id === 'rpPrint') window.print(); });

/* ================= Sektör/tema, fon içeriği, senaryo kurucu, karar karnesi ================= */
// Bir gerçek-maruziyet satırının sektörü ve teması
function secOf(r) {
  const k = String(r.key || ''), cat = r.cat || '';
  if (r.sec) return { sec: r.sec, ind: r.ind || '', th: /semiconductor/i.test(r.ind || '') ? 'Yarı iletken' : null, eq: true };
  if (!/^Hisse/.test(cat)) return { sec: cat === 'Fon / BYF' ? 'Fon / ETF' : cat.replace(/^Hisse.*/, 'Hisse') || 'Diğer', th: null, eq: false };
  let t = null;
  if (/^TRA[A-Z0-9]{9}$/.test(k)) t = S.radar?.rows?.[k.slice(3, 8)] ? k.slice(3, 8) : k.slice(3, 7);
  else if (S.radar?.rows?.[k]) t = k;
  if (t && S.radar?.rows?.[t]) return { sec: S.radar.rows[t].sek || 'Türkiye · diğer', th: /Banka/i.test(S.radar.rows[t].sek || '') ? 'Banka' : null, eq: true, tr: true };
  const a = S.assets[k], m = S.secmap?.map?.[k] || (a && a.mkt === 'US' ? Object.values(S.secmap?.map || {}).find(x => x.s === (a.src || a.sym)) : null);
  if (m && m.sec) { const ind = m.ind || ''; return { sec: m.sec, ind, th: /semiconductor/i.test(ind) ? 'Yarı iletken' : /software/i.test(ind) ? 'Yazılım' : /internet/i.test(ind) ? 'İnternet' : /bank/i.test(ind) ? 'Banka' : null, eq: true }; }
  if (a && a.type === 'hisse' && a.ins?.y) return { sec: 'Hisse · yurt dışı', th: null, eq: true };
  return { sec: /Türkiye/.test(cat) ? 'Türkiye · sektör bilinmiyor' : 'Yurt dışı · sektör bilinmiyor', th: null, eq: true };
}
function sectorAgg(rows) {
  const sec = {}, th = {}; let eq = 0, tot = 0;
  for (const r of rows) { const v = r.total; tot += v; const s = secOf(r); if (!s.eq) continue; eq += v; sec[s.sec] = (sec[s.sec] || 0) + v; if (s.th) th[s.th] = (th[s.th] || 0) + v; }
  const so = Object.entries(sec).sort((a, b) => b[1] - a[1]), to = Object.entries(th).sort((a, b) => b[1] - a[1]);
  const tech = (sec['Teknoloji'] || 0) + (sec['İletişim'] || 0);
  return { sec: so, th: to, eq, tot, tech };
}
function sectorCard(rows, title, scope) {
  const g = sectorAgg(rows); if (!g.eq) return '';
  return `<div class="card"><h3>${title}</h3>
    <p class="sm" style="margin-top:0">${scope} içinde teknoloji ve iletişim şirketlerinin payı <b>%${fmt(g.tech / g.tot * 100, 1)}</b>${g.th.length ? '. Temalar: ' + g.th.slice(0, 3).map(([k, v]) => `${esc(k.toLocaleLowerCase('tr-TR'))} <b>%${fmt(v / g.tot * 100, 1)}</b>`).join(', ') : ''}.</p>
    ${bars(g.sec.slice(0, 12), g.tot)}
    <p class="xs mut" style="margin:10px 0 0">Oranlar toplam ${scope === 'Fon' ? 'fon' : 'portföy'} değerine göre; yalnız hisseler sınıflandırıldı. Yabancı şirketlerin sektörü Yahoo'dan, BIST şirketlerininki İş Yatırım'dan.${g.sec.some(([k]) => /bilinmiyor/.test(k)) ? ' "Bilinmiyor" olanlar sonraki güncellemelerde etiketlenir.' : ''}</p></div>`;
}
// Fon detayı: içindeki hisseler ve varlıklar
function fundHoldCard(a) {
  const h = C.latestHold(a);
  if (!h) return `<div class="card" style="margin-bottom:22px"><h3>Fonun içinde ne var?</h3><p class="sm mut" style="margin:0">Bu fonun KAP portföy dağılım raporu henüz çekilmedi.${DESK ? ` <button type="button" class="ghost sm" data-hfetch="${esc(a.sym)}">KAP'tan şimdi getir</button>` : ''}</p></div>`;
  const lt1 = C.lookThrough([{ sym: a.sym, value: 1 }], S.assets), rows = lt1.rows.filter(r => r.key !== 'DIGER');
  const P = portfolio(), my = P.pos.find(p => p.sym === a.sym && p.qty > 0)?.value || 0;
  const ch = C.holdChange(a), chM = new Map(), added = new Set((ch?.added || []).map(i => C.holdKey(i)));
  (ch?.moved || []).forEach(i => chM.set(C.holdKey(i), i.d));
  const top10 = rows.slice(0, 10).reduce((s, r) => s + r.total, 0), eqW = rows.filter(r => /^Hisse/.test(r.cat)).reduce((s, r) => s + r.total, 0);
  const others = P.pos.filter(p => p.qty > 0 && p.sym !== a.sym && C.latestHold(S.assets[p.sym])).map(p => [p.sym, C.overlap(h, C.latestHold(S.assets[p.sym]))]).filter(x => x[1] > .05).sort((x, y) => y[1] - x[1]);
  const keyOf = r => r.key;
  return `<div class="card" style="margin-bottom:22px" id="fonIcerik"><div class="row" style="justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Fonun içinde ne var?</h3><span class="xs mut">KAP portföy dağılım raporu · ${dtr(h.date)}${h.idx ? (DESK ? ` · <a href="#" data-det="${esc(h.idx)}">raporu aç</a>` : ` · <a href="https://www.kap.org.tr/tr/Bildirim/${esc(h.idx)}" target="_blank" rel="noopener">raporu aç</a>`) : ''}</span></div>
    <p class="sm" style="margin:10px 0 14px">Hisse senedi payı <b>%${fmt(eqW * 100, 1)}</b>; en büyük 10 kalemin toplam payı <b>%${fmt(top10 * 100, 1)}</b>${top10 > .6 ? ' (yoğun bir fon)' : ''}.${my ? ` Senin bu fondaki ${fm(my)}'lik payın aşağıdaki oranlarla dağılıyor.` : ''}${(() => { const o = portOverlap(a); return o != null && o > .02 ? ` Emtia hariç portföyünle örtüşmesi <b>%${fmt(o * 100, 0)}</b>${o > .5 ? ' (portföyüne çok benziyor)' : ''}.` : ''; })()}${others.length ? ` Diğer fonlarınla örtüşme: ${others.map(([k, o]) => `<b>${esc(k)}</b> %${fmt(o * 100, 0)}`).join(', ')}.` : ''}</p>
    <div class="scroll"><table><thead><tr><th>#</th><th>Varlık</th><th>Sektör</th><th class="n">Fondaki ağırlık</th>${my ? '<th class="n">Senin payına düşen</th>' : ''}${ch ? `<th class="n">${dtr(ch.from)} raporuna göre</th>` : ''}</tr></thead><tbody>${rows.slice(0, 30).map((r, i) => { const s = secOf(r), d = chM.get(keyOf(r)); return `<tr${(() => { if (S.assets[r.key] && S.assets[r.key].type === 'hisse') return ` class="click" data-go="${esc(r.key)}"`; const y = ySymOf(r); return y ? ` class="click" data-qc="${esc(y)}" data-qn="${esc(r.name)}" data-qs="${esc(s.sec || '')}" data-qi="${esc(s.ind || '')}" data-qw="${r.total}"${my ? ` data-qm="${my * r.total}"` : ''} title="Grafik ve veriler için tıkla"` : ''; })()}><td class="xs mut">${i + 1}</td><td><b>${esc(r.name)}</b>${r.key && !r.key.startsWith('N:') && r.key !== r.name ? ` <span class="xs mut">${esc(r.key)}</span>` : ''}</td><td class="sm">${esc(s.eq ? s.sec : r.cat)}${s.th ? ` <span class="xs mut">· ${esc(s.th)}</span>` : ''}</td><td class="n"><b>%${fmt(r.total * 100, 2)}</b></td>${my ? `<td class="n">${fm(my * r.total)}</td>` : ''}${ch ? `<td class="n xs">${added.has(keyOf(r)) ? '<span class="up">yeni girdi</span>' : d != null ? `<span class="${cls(d)}">${d > 0 ? '+' : '−'}${fmt(Math.abs(d) * 100, 1)} puan</span>` : '<span class="mut">—</span>'}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>
    <p class="xs mut" style="margin:6px 0 0">Bir hisseye tıklayınca 1 yıllık grafiği ve verileri açılır.</p>
    ${rows.length > 30 ? `<p class="xs mut">İlk 30 kalem; toplam ${rows.length} kalem.</p>` : ''}
    ${ch && ch.removed.length ? `<p class="sm" style="margin:10px 0 0"><span class="dn">Çıkanlar:</span> ${ch.removed.slice(0, 8).map(i => esc(i.name || i.code)).join(', ')}</p>` : ''}
    <div class="grid g2" style="margin-top:16px">${sectorCard(lt1.rows, 'Sektör dağılımı', 'Fon')}<div class="card"><h3>Ülke ve varlık sınıfı</h3>${bars(lt1.byCc.slice(0, 8), lt1.total)}<div style="margin-top:12px">${bars(lt1.byCat.slice(0, 6), lt1.total)}</div></div></div></div>`;
}
document.addEventListener('click', e => { const a = e.target.closest('#subnav a[data-at]'); if (a) { aType = a.dataset.at; if (selA && S.assets[selA]?.type !== aType) selA = null; if (/^#analiz(\/|$)/.test(location.hash)) { e.preventDefault(); history.replaceState(null, '', '#analiz'); route(); } } });
document.addEventListener('click', async e => { const b = e.target.closest('[data-hfetch]'); if (!b) return; b.disabled = true; b.textContent = 'Getiriliyor…'; try { await pRefresh([b.dataset.hfetch]); } catch (err) { toast('Getirilemedi: ' + (err.message || err)); } });

/* ---- Kendi senaryonu kur (stres testi) ---- */
const SC_DEF = { rate: -100, dxy: -5, gold: 15, semi: -20, ndx: 0, spx: 0, bist: 0, crypto: 0, usdtry: 0 };
const SC_F = [['rate', 'ABD faizi (baz puan)', 'bp'], ['dxy', 'Dolar endeksi (DXY) %', ''], ['gold', 'Altın (ons, dolar) %', ''], ['semi', 'Yarı iletken hisseleri %', ''], ['ndx', 'Nasdaq / teknoloji %', ''], ['spx', 'Diğer yabancı hisseler %', ''], ['bist', 'BIST hisseleri %', ''], ['crypto', 'Kripto %', ''], ['usdtry', 'Dolar/TL %', '']];
// Varsayımlar (açıkça yazılı): 100 baz puan faiz düşüşü ve %1 DXY düşüşünün etkisi
const SC_SENS = { semi: { rate: 6, dxy: .3 }, tech: { rate: 6, dxy: .3 }, useq: { rate: 4, dxy: .3 }, gold: { rate: 3, dxy: .8 }, crypto: { rate: 5, dxy: 1 }, treq: { rate: 1, dxy: .5 }, fxbond: { rate: 5, dxy: 0 }, trfi: { rate: 0, dxy: 0 } };
const SC_AD = { semi: 'Yarı iletken (yurt dışı)', tech: 'Teknoloji / iletişim (yurt dışı)', useq: 'Diğer yabancı hisseler', gold: 'Altın ve kıymetli maden', crypto: 'Kripto', treq: 'BIST hisseleri', fxbond: 'Döviz cinsi tahvil / eurobond', trfi: 'TL tahvil, repo, nakit, mevduat', other: 'Diğer / sınıflanmamış' };
function scBucket(r) {
  const c = r.cat || '', s = secOf(r);
  if (/Kripto/.test(c)) return 'crypto'; if (/Altın|maden/i.test(c)) return 'gold';
  if (/^Hisse/.test(c)) { if (s.tr || /Türkiye/.test(c)) return 'treq'; if (s.th === 'Yarı iletken') return 'semi'; if (/Teknoloji|İletişim/.test(s.sec)) return 'tech'; return 'useq'; }
  if (/Borçlanma|Tahvil|Bono|Eurobond|Kira sertifika/i.test(c)) return r.cc && r.cc !== 'TR' || /Eurobond|döviz/i.test(r.name || '') ? 'fxbond' : 'trfi';
  if (/Nakit|Repo|Mevduat|Para piyasası|Ters repo|Takasbank/i.test(c)) return 'trfi';
  if (/Fon|BYF|ETF/.test(c)) return r.cc && r.cc !== 'TR' ? 'useq' : 'treq';
  return 'other';
}
function scRun(f) {
  const { lt } = lookThroughNow(); if (!lt.total) return null;
  const B = {}; for (const r of lt.rows) { const k = scBucket(r); B[k] = (B[k] || 0) + r.total; }
  const loc = { semi: f.semi || f.ndx * 1.4, tech: f.ndx, useq: f.spx, gold: f.gold, crypto: f.crypto, treq: f.bist, fxbond: 0, trfi: 0, other: 0 };
  const usd = new Set(['semi', 'tech', 'useq', 'gold', 'crypto', 'fxbond']);
  const out = Object.entries(B).map(([k, v]) => {
    const sn = SC_SENS[k] || { rate: 0, dxy: 0 }; const r = (loc[k] + sn.rate * (-f.rate / 100) + sn.dxy * (-f.dxy)) / 100;
    const tl = usd.has(k) ? (1 + r) * (1 + f.usdtry / 100) - 1 : r; return { k, v, r, tl, imp: v * tl };
  }).sort((a, b) => Math.abs(b.imp) - Math.abs(a.imp));
  return { out, tot: lt.total, imp: out.reduce((s, x) => s + x.imp, 0) };
}
function rScen() {
  const box = $('#scnBox'); if (!box) return;
  const f = { ...SC_DEF, ...(S.settings.scn || {}) };
  if (!$('#scnForm').dataset.ok) {
    $('#scnForm').innerHTML = SC_F.map(([k, l]) => `<div><label for="scn_${k}">${l}</label><input id="scn_${k}" data-scn="${k}" inputmode="decimal" style="width:110px" value="${f[k]}"></div>`).join('') + `<div style="align-self:flex-end"><button type="button" class="ghost sm" id="scnReset">Örnek senaryo</button> <button type="button" class="ghost sm" id="scnZero">Sıfırla</button></div>`;
    $('#scnForm').dataset.ok = 1;
  }
  const R = scRun(f); if (!R) { box.innerHTML = '<p class="sm mut">Pozisyon girildiğinde hesaplanır.</p>'; return; }
  box.innerHTML = `<p style="margin:0 0 12px;font-size:18px">Bu varsayımlarla portföyün tahminen <b class="${cls(R.imp)}">${fm(R.imp)} (${fpct(R.imp / R.tot)})</b> ${R.imp >= 0 ? 'kazanır' : 'kaybeder'}.</p>
    <div class="scroll"><table><thead><tr><th>Grup (fon içleri dahil)</th><th class="n">Tutar</th><th class="n">Pay</th><th class="n">Varsayılan değişim (TL)</th><th class="n">Etki</th></tr></thead><tbody>${R.out.filter(x => x.v > 1).map(x => `<tr><td>${SC_AD[x.k]}</td><td class="n">${fm(x.v)}</td><td class="n">%${fmt(x.v / R.tot * 100, 1)}</td><td class="n ${cls(x.tl)}">${fpct(x.tl)}</td><td class="n ${cls(x.imp)}">${fm(x.imp)}</td></tr>`).join('')}</tbody></table></div>
    <details style="margin-top:10px"><summary class="xs mut">Varsayımlar</summary><p class="xs mut" style="margin:6px 0 0">100 baz puanlık ABD faiz düşüşü: teknoloji ve yarı iletken +%6, diğer yabancı hisse +%4, altın +%3, kripto +%5, döviz tahvili +%5, BIST +%1. Dolar endeksindeki %1'lik düşüş: altın +%0,8, kripto +%1, BIST +%0,5, yabancı hisse +%0,3. Yarı iletken şoku boş bırakılırsa Nasdaq şokunun 1,4 katı alınır. Dolar bazlı varlıklar ayrıca Dolar/TL değişimiyle TL'ye çevrilir. TL faizlerinin tahvil fiyatlarına etkisi hesaba katılmadı. Bu bir tahmin değil, varsayımlara dayalı kaba bir stres testidir; gerçekte varlıklar birbirini farklı etkiler.</p></details>`;
}
document.addEventListener('input', e => { const k = e.target.dataset?.scn; if (!k) return; const v = C.num(e.target.value); S.settings.scn = { ...SC_DEF, ...(S.settings.scn || {}), [k]: isFinite(v) ? v : 0 }; clearTimeout(rScen.t); rScen.t = setTimeout(() => { putSettings(); }, 600); rScen(); });
document.addEventListener('click', e => { if (e.target.id === 'scnReset' || e.target.id === 'scnZero') { S.settings.scn = e.target.id === 'scnZero' ? Object.fromEntries(Object.keys(SC_DEF).map(k => [k, 0])) : { ...SC_DEF }; $('#scnForm').dataset.ok = ''; putSettings(); rScen(); } });

/* ---- Karar karnesi: geçmiş alımların denetimi ---- */
function decisionAudit() {
  const td = today(), B = S.bench || {}, dep = depNet();
  const alts = [['Dolar', B.usd], ['Gram altın', B.gold], ['BIST 100', B.xu100], ['Nasdaq 100', B.ndx]].filter(x => x[1] && x[1].length);
  const cpiUp = C.cpiMonths(S.cpi).slice(-1)[0];
  const buys = TX().filter(t => t.side === 'AL' && t.d && S.assets[t.sym]).map(t => {
    const a = S.assets[t.sym], px = lastOf(a).v; if (!px) return null;
    const amt = +t.qty * +t.price + (+t.fee || 0), val = +t.qty * px, ret = val / amt - 1, days = dayDiff(t.d, td);
    const A = alts.map(([k, s]) => { const p0 = at(s, t.d), p1 = at(s, td); return p0 && p1 ? { k, r: p1 / p0 - 1 } : null; }).filter(Boolean);
    A.push({ k: 'Mevduat', r: Math.pow(1 + dep, days / 365) - 1 });
    const cpi = cpiUp ? (C.cpiFactor(S.cpi, t.d, cpiUp) ?? null) : null;
    const best = A.slice().sort((x, y) => y.r - x.r)[0];
    const p30 = priceFn(t.sym).f(new Date(Date.parse(t.d) - 30 * 864e5).toISOString().slice(0, 10)), run = p30 ? +t.price / p30 - 1 : null;
    return { t, a, amt, val, ret, days, A, best, cpi: cpi != null ? cpi - 1 : null, run, chase: run != null && run > .15, rev: t.rev && t.rev <= td };
  }).filter(Boolean).sort((x, y) => y.t.d.localeCompare(x.t.d));
  const old = buys.filter(b => b.days >= 30), avg = L => L.length ? L.reduce((s, b) => s + b.ret, 0) / L.length : null, pat = [];
  if (old.length >= 4) {
    const ch = old.filter(b => b.chase), nc = old.filter(b => !b.chase && b.run != null);
    if (ch.length >= 2) pat.push(`Fiyat son 30 günde %15'ten fazla yükseldikten sonra yapılan alım: <b>${ch.length} / ${old.length}</b>${nc.length ? `; bu alımların ortalama getirisi ${fpct(avg(ch))}, diğerlerinin ${fpct(avg(nc))}` : ''}.${avg(ch) < avg(nc) ? ' <b>Yükselişi kovalamak sana pahalıya mal olmuş.</b>' : ''}`);
    const nn = old.filter(b => !(b.t.note || '').trim()); if (nn.length / old.length >= .5) pat.push(`"Neden" yazılmamış alım: <b>${nn.length} / ${old.length}</b>; gerekçesiz alımları sonradan değerlendirmek zor.`);
    const ck = old.filter(b => b.t.chk && b.t.chk.length >= 4), cl = old.filter(b => b.t.chk && b.t.chk.length < 4); if (ck.length >= 2 && cl.length >= 2) pat.push(`Kontrol listesini 4–5 maddeyle geçtiğin alımların ortalama getirisi ${fpct(avg(ck))}, geçemediklerinin ${fpct(avg(cl))}.`);
    const bm = old.filter(b => b.cpi != null), beat = bm.filter(b => b.ret > b.cpi); if (bm.length >= 4) pat.push(`Enflasyonu geçen alım: <b>${beat.length} / ${bm.length}</b>. Karşılaştırılan en iyi alternatifi (dolar, altın, BIST 100, Nasdaq, mevduat) geçen alım: <b>${old.filter(b => b.best && b.ret >= b.best.r).length} / ${old.length}</b>.`);
  }
  // Kârdakini erken satıp zarardakini tutma eğilimi
  const sells = TX().filter(t => t.side === 'SAT' && t.d);
  if (sells.length >= 3) {
    let win = 0; for (const s of sells) { const prev = TX().filter(t => t.sym === s.sym && t.side === 'AL' && t.d <= s.d); const q = prev.reduce((a, t) => a + +t.qty, 0), c = prev.reduce((a, t) => a + +t.qty * +t.price, 0); if (q && +s.price > c / q) win++; }
    const P = portfolio(), losers = P.pos.filter(p => p.qty > 0 && p.cost > 0 && p.value < p.cost * .9);
    if (win / sells.length >= .7 && losers.length) pat.push(`Kârdayken yapılan satış: <b>${win} / ${sells.length}</b>; buna karşılık ${losers.length} pozisyon %10'dan fazla zararda tutuluyor (${losers.slice(0, 4).map(p => esc(p.sym)).join(', ')}). Kazananı erken satıp kaybedeni bekletmek yaygın bir hatadır; zarardakileri ilk aldığın gerekçeyle yeniden değerlendir.`);
  }
  return { buys, pat };
}
function rAudit() {
  const box = $('#auBox'); if (!box) return;
  const { buys, pat } = decisionAudit();
  if (!buys.length) { box.innerHTML = '<p class="sm mut">Alım işlemi girildiğinde hesaplanır.</p>'; return; }
  box.innerHTML = `${pat.length ? `<h4 style="margin:0 0 6px">Öne çıkan kalıplar</h4><ul class="why">${pat.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="sm mut" style="margin-top:0">Kalıp aramak için en az 30 günlük 4 alım gerekiyor.</p>`}
    <div class="scroll" style="margin-top:12px"><table><thead><tr><th>Alım</th><th class="n">Tutar → bugün</th><th class="n">Getiri</th><th class="n">TÜFE</th><th>En iyi alternatif</th><th>Gerekçe ve beklenti</th></tr></thead><tbody>${buys.slice(0, 20).map(b => `<tr><td><b>${esc(b.t.sym)}</b><br><span class="xs mut">${dtr(b.t.d)}${b.chase ? ' · <span class="dn">yükselişten sonra</span>' : ''}</span></td><td class="n">${fm(b.amt)}<br><span class="xs">${fm(b.val)}</span></td><td class="n ${cls(b.ret)}"><b>${fpct(b.ret)}</b></td><td class="n">${b.cpi != null ? `<span class="${b.ret >= b.cpi ? 'up' : 'dn'}">${fpct(b.cpi)}</span>` : '—'}</td><td class="sm">${b.best ? `${esc(b.best.k)} ${fpct(b.best.r)}<br><span class="xs ${cls(b.ret - b.best.r)}">${b.ret >= b.best.r ? 'önündesin' : fmt(Math.abs(b.ret - b.best.r) * 100, 1) + ' puan geride'}</span>` : '—'}</td><td class="sm" style="min-width:220px">${b.t.note ? `<span class="mut">Neden:</span> ${esc(b.t.note)}` : '<span class="mut">gerekçe yazılmamış</span>'}${b.t.exit ? `<br><span class="mut">Çıkış:</span> ${esc(b.t.exit)}` : ''}${b.rev ? '<br><span class="dn xs">gözden geçirme tarihi geldi</span>' : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="xs mut" style="margin:8px 0 0">Getiri, o alımda aldığın adetlerin bugünkü değeriyle hesaplanır (sonradan satsan bile). Alternatifler aynı tutarın aynı gün o varlığa yatırılmasıdır. "Beklentin neden gerçekleşmedi" sorusunu gerekçeni okuyarak yorumlayan yapay zekâ değerlendirmesi ileride eklenecek.</p>`;
}

/* ---- Fon detayı: günlük hareketler, künye, içerikten tahmini günlük hareket ---- */
const fbn = v => v == null ? '—' : v >= 1e9 ? fmt(v / 1e9, 2) + ' mlr TL' : v >= 1e6 ? fmt(v / 1e6, 1) + ' mn TL' : fm(v);
function fundDailyCard(a) {
  const px = (a.px || []).map(r => [r[0], r[4]]).filter(r => r[1] > 0); if (px.length < 2 && !a.tf) return '';
  const tf = a.tf || {}, H = a.tfh || [], fr = fonRows().find(r => r.kod === a.sym);
  const L = px.slice(-16), rows = []; for (let i = L.length - 1; i > 0; i--) rows.push({ d: L[i][0], p: L[i][1], r: L[i][1] / L[i - 1][1] - 1 });
  const last = rows[0], ago = n => { const t = px[px.length - 1 - n]; return t ? px[px.length - 1][1] / t[1] - 1 : null; };
  const hBy = Object.fromEntries(H.map(x => [x.d, x]));
  const old30 = H.find(x => dayDiff(x.d, H[H.length - 1]?.d || today()) <= 31) || null, cur = H[H.length - 1];
  const invCh = old30 && cur && old30 !== cur && old30.inv ? cur.inv - old30.inv : null;
  const flow = old30 && cur && old30 !== cur && old30.pay && cur.pay && cur.px ? (cur.pay - old30.pay) * cur.px : null;
  const up = rows.filter(r => r.r > 0).length, mx = Math.max(...rows.map(r => Math.abs(r.r)), .001);
  const k = (l, v, sub) => `<div><span class="xs mut">${l}</span><b>${v}</b>${sub ? `<span class="xs mut">${sub}</span>` : ''}</div>`;
  return `<div class="card" style="margin-bottom:22px" id="fonGunluk"><div class="row" style="justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px"><h3 style="margin:0">Günlük hareketler ve fon künyesi</h3><span class="xs mut">TEFAS${tf.at ? ' · ' + new Date(tf.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) : ''}</span></div>
    <div class="rpk" style="margin-top:12px">
      ${k('Son fiyat', last ? fmt(last.p, 6) : (tf.px ? fmt(tf.px, 6) : '—'), last ? `${dtr(last.d)} · <span class="${cls(last.r)}">${fpct(last.r)}</span>` : '')}
      ${k('1 hafta · 1 ay', `<span class="${cls(ago(5))}">${fpct(ago(5))}</span> · <span class="${cls(ago(21))}">${fpct(ago(21))}</span>`, fr ? `yıl başı ${fpct(fr.gyb != null ? fr.gyb / 100 : null)} · 1 yıl ${fpct(fr.g1y != null ? fr.g1y / 100 : null)}` : '')}
      ${k('Fon büyüklüğü', fbn(tf.size), tf.share != null ? `pazar payı %${fmt(tf.share, 2)}` : '')}
      ${k('Yatırımcı sayısı', tf.inv ? fmt(tf.inv, 0) : '—', invCh != null ? `<span class="${cls(invCh)}">${invCh >= 0 ? '+' : '−'}${fmt(Math.abs(invCh), 0)}</span> (${dtr(old30.d)}'den beri)` : 'değişim birkaç gün sonra görünür')}
      ${flow != null ? k('Net para girişi', `<span class="${cls(flow)}">${fbn(flow)}</span>`, `${dtr(old30.d)}'den beri, pay adedi değişimine göre`) : ''}
      ${k('Kategori sırası', tf.rk ? `${tf.rk} / ${tf.rn}` : (a.rank ? `${a.rank.k} / ${a.rank.n}` : '—'), esc(tf.cat || ''))}
    </div>
    <div class="grid g2" style="margin-top:16px">
      <div><h4 style="margin:0 0 6px">Son ${rows.length} işlem günü <span class="xs mut">(${up} gün artı)</span></h4><table class="sm"><tbody>${rows.map(r => `<tr><td>${dtr(r.d)}</td><td class="n">${fmt(r.p, 6)}</td><td style="width:40%"><div style="display:flex;${r.r < 0 ? 'justify-content:flex-end;' : ''}width:50%;${r.r >= 0 ? 'margin-left:50%' : ''}"><i style="display:block;height:8px;border-radius:3px;width:${Math.abs(r.r) / mx * 100}%;background:var(${r.r >= 0 ? '--up' : '--dn'})"></i></div></td><td class="n ${cls(r.r)}">${fpct(r.r)}</td>${hBy[r.d]?.inv ? `<td class="n xs mut">${fmt(hBy[r.d].inv, 0)} kişi</td>` : '<td></td>'}</tr>`).join('')}</tbody></table></div>
      <div><h4 style="margin:0 0 6px">İçindeki hisselere göre tahmini hareket</h4><div id="fLive" class="sm mut">${C.latestHold(a) ? (DESK ? 'Hesaplanıyor…' : 'Masaüstü uygulamasında hesaplanır.') : 'Fon içeriği gelince hesaplanır.'}</div>
        <h4 style="margin:18px 0 6px">Alım-satım bilgileri</h4><div class="lv">${tf.vAl != null ? `<span>Alımda fiyat / valör</span><span>T+${tf.vAl} <span class="xs mut">(talimattan ${tf.vAl} iş günü sonra pay hesabında)</span></span>` : ''}${tf.vSat != null ? `<span>Satışta para hesapta</span><span>T+${tf.vSat}</span>` : ''}${tf.saat ? `<span>TEFAS işlem saatleri</span><span>${esc(tf.saat)}</span>` : ''}${tf.risk ? `<span>Risk değeri</span><span>${tf.risk} / 7</span>` : ''}${a.fee && a.fee.y != null ? `<span>Yıllık yönetim ücreti</span><span><b>%${fmt(a.fee.y, 2)}</b>${a.fee.iy != null && Math.abs(a.fee.iy - a.fee.y) > .005 ? ` <span class="xs mut">(içtüzükte %${fmt(a.fee.iy, 2)})</span>` : ''} <span class="xs mut">· 10 yılda birikimin ≈ %${fmt(C.feeDrag(a.fee.y, 10) * 100, 0)}'i</span></span>` : ''}${a.fee && a.fee.max != null ? `<span>Toplam gider üst sınırı</span><span>%${fmt(a.fee.max, 2)} <span class="xs mut">(yıllık, SPK sınırı)</span></span>` : ''}${a.fee && a.fee.perf ? `<span>Performans ücreti</span><span>%${fmt(a.fee.perf, 2)}</span>` : ''}${tf.gK || tf.cK ? `<span>Giriş / çıkış komisyonu</span><span>${esc(String(tf.gK ?? '—'))} / ${esc(String(tf.cK ?? '—'))}</span>` : ''}${tf.kap ? `<span>Fon belgeleri</span><span><a href="${esc(tf.kap)}" target="_blank" rel="noopener">KAP fon sayfası</a></span>` : ''}</div></div>
    </div>
    <p class="xs mut" style="margin:10px 0 0">Yatırımcı sayısı ve büyüklük TEFAS'tan günde bir kaydedilir; geçmişleri uygulama kullandıkça birikir.</p></div>`;
}
/* ---- Fon fiyat tahmini (v2): tüm varlık türleri + son 60 günle kalibrasyon ----
   Hisse ve yabancı BYF: Yahoo günlük kapanışlar (bugünün çubuğu canlı fiyat). Altın/gümüş: vadeli × dolar/TL.
   Tahvil, mevduat, repo ve kalan kısım: politika faizine göre günlük getiri. Zamanlama (fon fiyatı aynı gün mü,
   bir iş günü sonra mı; yabancı hisselerde bir gün gecikme var mı) ve ölçek (beta) geçmiş gerçekleşmelerden seçilir. */
function fundItems(a) {
  const h = C.latestHold(a); if (!h) return { items: [], cov: 0, carry: 1, noHold: true };
  const lt1 = C.lookThrough([{ sym: a.sym, value: 1 }], S.assets), out = [];
  const rawBy = new Map(h.items.map(it => [C.holdKey(it), it])), known = new Set(fonRows().map(r => r.kod));
  for (const r of lt1.rows) {
    const w = r.total; if (!(w > 0) || r.key === 'DIGER') continue; let y = null, fx = false;
    if (/^Hisse/.test(r.cat) || r.cat === 'Fon / BYF') { y = ySymOf(r); if (!y && r.cat === 'Fon / BYF') y = S.secmap?.map?.[r.key]?.s || null; fx = !!y && !/\.IS$/.test(y); }
    // fon sepeti: alt fonun kendi TEFAS fiyatı ya da türüne göre vekil (hisse fonu → BIST 100, yabancı → QQQ, altın → ons)
    const rw = rawBy.get(r.key);
    if (!y && (r.cat === 'Fon / BYF' || (rw && /fon|fund|byf/i.test(`${rw.t || ''} ${rw.name || ''}`)) || (rw && !rw.code && /^Hisse( · Türkiye)?$/.test(r.cat)))) { const it = rawBy.get(r.key), q = it ? C.fofProxy(it, known.size ? known : null) : null; if (q && q.code && q.code !== a.sym) { y = 'TEFAS:' + q.code; fx = false; } else if (q && q.proxy) { y = q.proxy; fx = q.proxy !== 'XU100.IS'; } }
    else if (r.cat === 'Altın / kıymetli maden') { y = /gumus|gümüş|silver|xag/i.test((r.name || '') + ' ' + r.key) ? 'SI=F' : 'GC=F'; fx = true; }
    if (y) out.push({ y, fx, w, n: r.name || r.key });
  }
  const cov = out.reduce((s, x) => s + x.w, 0); return { items: out, cov: Math.min(1, cov), carry: Math.max(0, 1 - cov), date: h.date };
}
// Fon sepetindeki alt fonların TEFAS fiyat serileri (H['TEFAS:KOD'])
async function fofSeries(F, H) {
  const codes = [...new Set(F.items.filter(x => /^TEFAS:/.test(x.y)).map(x => x.y.slice(6)))].slice(0, 20); if (!codes.length || !window.pusula.fundPrices) return;
  try { const r = await window.pusula.fundPrices(codes); for (const [k, v] of Object.entries(r || {})) if (v && v.px && v.px.length) H['TEFAS:' + k] = v.px.slice(-260); } catch (e) { }
}
function fundFit(a, H, F, T) {
  T = T || {};
  const px = (a.px || []).map(r => [r[0], r[4]]).filter(r => r[1] > 0); if (px.length < 25) return null;
  const fxS = H['USDTRY=X'] || [], days = fxS.map(r => r[0]);
  const at = (ser, d, strict) => { let v = null; for (const r of ser || []) { if (strict ? r[0] >= d : r[0] > d) break; v = r[1]; } return v; };
  const shift = (d, L) => { if (!L) return d; let i = days.findIndex(x => x >= d); if (i < 0) i = days.length; return days[Math.max(0, i - L)] || d; };
  const rate = ((S.macro?.ppk || []).slice(-1)[0]?.[1] || 40) / 100, carryD = n => (1 + rate) ** (n / 365) - 1;
  // Fl: 0 = aynı gün kapanışı, 1 = yabancı hisseler bir önceki kapanış, 2 = yabancı hisseler TSİ 18:00 fiyatı (KAP değerleme esasları)
  const est = (v0, v1, Fl) => { if (!(v1 > v0)) return null; let e = 0, cw = 0; const con = [];
    for (const x of F.items) { const eqF = x.fx && x.y !== 'GC=F' && x.y !== 'SI=F', Ts = Fl === 2 && eqF ? T[x.y] : null, t18 = !!(Ts && Ts.some(r => r[0] === v0) && Ts.some(r => r[0] === v1)); const s = t18 ? Ts : H[x.y]; if (!s) continue; const st = (Fl === 1 || Fl === 2) && eqF && !t18, p0 = at(s, v0, st), p1 = at(s, v1, st); if (!p0 || !p1) continue; let r = p1 / p0 - 1; if (x.fx) { const f0 = at(fxS, v0), f1 = at(fxS, v1); if (f0 && f1) r = (1 + r) * (f1 / f0) - 1; } e += x.w * r; cw += x.w; con.push({ n: x.n, w: x.w, r, c: x.w * r }); }
    const cd = Math.round((Date.parse(v1) - Date.parse(v0)) / 864e5); e += (1 - cw) * carryD(cd); return { e, cw, con }; };
  const V = [[1, 0], [0, 0], [1, 1], [0, 1], [2, 0], [2, 1], [1, 2], [0, 2], [2, 2]], recent = px.slice(-61), res = [];
  for (const [L, Fl] of V) {
    const pts = []; for (let j = 1; j < recent.length; j++) { const v0 = shift(recent[j - 1][0], L), v1 = shift(recent[j][0], L), E = est(v0, v1, Fl); if (E) pts.push([E.e, recent[j][1] / recent[j - 1][1] - 1, recent[j][0]]); }
    if (pts.length < 15) continue;
    const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
    let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    let b = sxx > 1e-12 ? sxy / sxx : 0; b = Math.max(0, Math.min(1.5, b)); const a0 = my - b * mx, r2 = sxx > 1e-12 && syy > 0 ? (sxy * sxy) / (sxx * syy) : 0;
    const fit = pts.map(([x, y, d]) => ({ d, f: a0 + b * x, g: y, raw: x }));
    res.push({ L, Fl, a: a0, b, r2, n, mae: fit.reduce((s, p) => s + Math.abs(p.g - p.f), 0) / n, maeRaw: fit.reduce((s, p) => s + Math.abs(p.g - p.raw), 0) / n, hit: fit.filter(p => Math.abs(p.g) > 1e-5 && Math.sign(p.g) === Math.sign(p.f)).length / Math.max(1, fit.filter(p => Math.abs(p.g) > 1e-5).length), fit });
  }
  if (!res.length) return null;
  res.sort((p, q) => q.r2 - p.r2 || p.mae - q.mae); const m = res[0];
  // bugünün tahmini: son fon fiyatının değerleme gününden bugüne
  const tLast = px[px.length - 1][0], vLast = shift(tLast, m.L), vNow = days[days.length - 1];
  const nextBiz = d => { const t = new Date(d + 'T12:00:00Z'); do { t.setUTCDate(t.getUTCDate() + 1); } while ([0, 6].includes(t.getUTCDay())); return t.toISOString().slice(0, 10); };
  let now = null; if (vNow > vLast) { const E = est(vLast, vNow, m.Fl); if (E) now = { raw: E.e, e: m.a + m.b * E.e, cw: E.cw, con: E.con.sort((p, q) => Math.abs(q.c) - Math.abs(p.c)), v0: vLast, v1: vNow, target: m.L === 2 ? nextBiz(nextBiz(vNow)) : m.L ? nextBiz(vNow) : vNow }; }
  return { m, all: res, now, tLast };
}
/* ---- Fon tahmini geriye dönük test: her gün yalnız o güne kadar bilinenle tahmin, gerçek TEFAS getirisiyle karşılaştırma ---- */
function fundFeat(a, H, F, T, L, Fl, fx18) {
  const px = (a.px || []).map(r => [r[0], r[4]]).filter(r => r[1] > 0), fxS = H['USDTRY=X'] || [], days = fxS.map(r => r[0]);
  const fxT = fx18 && T['USDTRY=X'] ? T['USDTRY=X'] : null;
  const at = (ser, d, strict) => { let v = null; for (const r of ser || []) { if (strict ? r[0] >= d : r[0] > d) break; v = r[1]; } return v; };
  const shift = (d, k) => { if (!k) return d; let i = days.findIndex(x => x >= d); if (i < 0) i = days.length; return days[Math.max(0, i - k)] || d; };
  const rate = ((S.macro?.ppk || []).slice(-1)[0]?.[1] || 40) / 100, carryD = n => (1 + rate) ** (n / 365) - 1;
  const rr = (s, v0, v1) => { const p0 = at(s, v0), p1 = at(s, v1); return p0 && p1 ? p1 / p0 - 1 : 0; };
  const out = [];
  for (let j = 1; j < px.length; j++) {
    const v0 = shift(px[j - 1][0], L), v1 = shift(px[j][0], L); if (!(v1 > v0)) continue;
    const X = { dom: 0, for: 0, gold: 0 }; let cw = 0, n = 0;
    for (const x of F.items) {
      const gold = x.y === 'GC=F' || x.y === 'SI=F', eqF = x.fx && !gold, Ts = Fl === 2 && eqF ? T[x.y] : null, t18 = !!(Ts && Ts.some(r => r[0] === v0) && Ts.some(r => r[0] === v1));
      const s = t18 ? Ts : H[x.y]; if (!s) continue; const st = (Fl === 1 || Fl === 2) && eqF && !t18, p0 = at(s, v0, st), p1 = at(s, v1, st); if (!p0 || !p1) continue;
      let r = p1 / p0 - 1; if (x.fx) { const fs = fxT && fxT.some(q => q[0] === v0) && fxT.some(q => q[0] === v1) ? fxT : fxS, f0 = at(fs, v0), f1 = at(fs, v1); if (f0 && f1) r = (1 + r) * (f1 / f0) - 1; }
      X[gold ? 'gold' : eqF ? 'for' : 'dom'] += x.w * r; cw += x.w; n++;
    }
    if (!n && F.items.length) continue;
    const cd = Math.round((Date.parse(v1) - Date.parse(v0)) / 864e5);
    out.push({ d: px[j][0], y: px[j][1] / px[j - 1][1] - 1, X, c: (1 - cw) * carryD(cd), xu: rr(H['XU100.IS'], v0, v1), usd: rr(fxS, v0, v1) });
  }
  return out;
}
// Ağırlıklı ridge: y ≈ a + Σ β_k x_k, β önsel değere (b0) doğru çekilir; sabit terim cezasız
function ridgeFit(rows, keys, b0, kap, hl) {
  const k = keys.length + 1, A = Array.from({ length: k }, () => new Array(k).fill(0)), B = new Array(k).fill(0), n = rows.length;
  rows.forEach((r, i) => { const w = hl ? Math.pow(.5, (n - 1 - i) / hl) : 1, v = [1, ...keys.map(q => r.x[q])]; for (let p = 0; p < k; p++) { B[p] += w * v[p] * r.y; for (let q = 0; q < k; q++) A[p][q] += w * v[p] * v[q]; } });
  const sc = keys.reduce((s, _, i) => s + A[i + 1][i + 1], 0) / Math.max(1, keys.length) || 1e-8;
  keys.forEach((q, i) => { A[i + 1][i + 1] += kap * sc; B[i + 1] += kap * sc * (b0[q] ?? 0); });
  // Gauss
  for (let c = 0; c < k; c++) { let p = c; for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]]; if (Math.abs(A[c][c]) < 1e-14) return null;
    for (let r = 0; r < k; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let q = c; q < k; q++) A[r][q] -= f * A[c][q]; B[r] -= f * B[c]; } }
  const s = B.map((v, i) => v / A[i][i]); return { a: s[0], b: Object.fromEntries(keys.map((q, i) => [q, s[i + 1]])) };
}
const FM = {   // yöntemler: satır → özellikler, önsel, ceza, yarı ömür
  m0: { k: ['tot'], f: r => ({ tot: r.X.dom + r.X.for + r.X.gold + r.c }), b0: { tot: 1 }, kap: 0, clip: [0, 1.5] },                         // bugünkü: tek ölçek
  m1: { k: ['dom', 'for', 'gold', 'c'], f: r => ({ dom: r.X.dom, for: r.X.for, gold: r.X.gold, c: r.c }), b0: { dom: 1, for: 1, gold: 1, c: 1 }, kap: .5 },   // varlık grubu başına ölçek
  m2: { k: ['dom', 'for', 'gold', 'c', 'xu', 'usd'], f: r => ({ dom: r.X.dom, for: r.X.for, gold: r.X.gold, c: r.c, xu: r.xu, usd: r.usd }), b0: { dom: 1, for: 1, gold: 1, c: 1, xu: 0, usd: 0 }, kap: .5 },   // + bilinmeyen kısım için BIST 100 ve dolar
  m3: { k: ['dom', 'for', 'gold', 'c', 'xu', 'usd'], f: r => ({ dom: r.X.dom, for: r.X.for, gold: r.X.gold, c: r.c, xu: r.xu, usd: r.usd }), b0: { dom: 1, for: 1, gold: 1, c: 1, xu: 0, usd: 0 }, kap: .5, hl: 20 },   // m2, yakın günler ağır
  m4: { k: ['dom', 'for', 'gold', 'c', 'xu', 'usd'], f: r => ({ dom: r.X.dom, for: r.X.for, gold: r.X.gold, c: r.c, xu: r.xu, usd: r.usd }), b0: { dom: 1, for: 1, gold: 1, c: 1, xu: 0, usd: 0 }, kap: 2 },   // m2, önsele daha sıkı
};
function fmFit(M, tr) { const rows = tr.map(q => ({ x: M.f(q), y: q.y })); let fit = M.kap === 0 ? null : ridgeFit(rows, M.k, M.b0, M.kap, M.hl);
  if (M.kap === 0) { const n = rows.length, xs = rows.map(q => q.x.tot), mx = xs.reduce((s, v) => s + v, 0) / n, my = rows.reduce((s, q) => s + q.y, 0) / n; let sxy = 0, sxx = 0; rows.forEach((q, i) => { sxy += (xs[i] - mx) * (q.y - my); sxx += (xs[i] - mx) ** 2; }); let b = sxx > 1e-12 ? sxy / sxx : 0; b = Math.max(M.clip[0], Math.min(M.clip[1], b)); fit = { a: my - b * mx, b: { tot: b } }; }
  if (!fit) return null; return r => { const x = M.f(r); return fit.a + M.k.reduce((s, q) => s + fit.b[q] * x[q], 0); }; }
async function fundBT(a, opts) {
  opts = opts || {}; const F = fundItems(a); if (!F.items.length && !opts.noHoldOk) return { err: 'içerik yok' };
  const syms = [...new Set([...F.items.map(x => x.y), 'USDTRY=X', 'XU100.IS'])].slice(0, 60); const H = await window.pusula.histCloses(syms.filter(x => !/^TEFAS:/.test(x))); await fofSeries(F, H);
  const T = {}, eqS = [...new Set(F.items.filter(x => x.fx && x.y !== 'GC=F' && x.y !== 'SI=F').map(x => x.y)), 'USDTRY=X'].slice(0, 50);
  try { const I = await window.pusula.intraday(eqS); for (const sy of eqS) { const v = I[sy]; if (v && (v.t18 || []).length) T[sy] = v.t18; } } catch (e) { }
  const V = [[1, 0], [0, 0], [1, 1], [0, 1], [2, 0], [2, 1], [1, 2], [0, 2], [2, 2]], W = opts.win || 60, NT = opts.test || 20, out = { cov: +F.cov.toFixed(2), n: F.items.length, hold: F.date };
  const feats = {}; for (const [L, Fl] of V) for (const fx18 of [0, 1]) feats[L + '' + Fl + fx18] = fundFeat(a, H, F, T, L, Fl, fx18);
  const base = feats['000']; const testDays = base.slice(-NT).map(r => r.d);
  for (const [mk, M] of Object.entries(FM)) for (const fx18 of (mk === 'm0' ? [0, 1] : [0, 1])) {
    const err = []; let pick = {};
    for (const d of testDays) {
      // zamanlama seçimi: test gününden önceki W gün içinde örneklem içi en iyi (bugünkü uygulama gibi)
      let best = null;
      for (const [L, Fl] of V) { const R = feats[L + '' + Fl + fx18], i = R.findIndex(r => r.d === d); if (i < 25) continue; const tr = R.slice(Math.max(0, i - W), i), r = R[i];
        // örneklem içi R²: son W günde tek adımlı uyum
        const P = fmFit(M, tr); if (!P) continue; const ys = tr.map(q => q.y), fs = tr.map(P); const my = ys.reduce((s, v) => s + v, 0) / ys.length, sse = ys.reduce((s, v, k) => s + (v - fs[k]) ** 2, 0), sst = ys.reduce((s, v) => s + (v - my) ** 2, 0), r2 = sst ? 1 - sse / sst : 0;
        if (!best || r2 > best.r2) best = { r2, p: P(r), g: r.y, L, Fl }; }
      if (best && best.p != null) { err.push([best.p, best.g]); pick[best.L + '' + best.Fl] = (pick[best.L + '' + best.Fl] || 0) + 1; }
    }
    if (!err.length) continue; const n = err.length, mae = err.reduce((s, [p, g]) => s + Math.abs(p - g), 0) / n, rm = Math.sqrt(err.reduce((s, [p, g]) => s + (p - g) ** 2, 0) / n), nz = err.filter(([, g]) => Math.abs(g) > 1e-5);
    const my = err.reduce((s, [, g]) => s + g, 0) / n, sst = err.reduce((s, [, g]) => s + (g - my) ** 2, 0), sse = err.reduce((s, [p, g]) => s + (p - g) ** 2, 0);
    out[mk + (fx18 ? 'f' : '')] = { n, maeBp: +(mae * 1e4).toFixed(1), rmseBp: +(rm * 1e4).toFixed(1), yon: +(nz.filter(([p, g]) => Math.sign(p) === Math.sign(g)).length / Math.max(1, nz.length)).toFixed(2), r2: +(1 - sse / sst).toFixed(2), sec: pick };
  }
  // v3: değerleme saati ölçülür (her test günü yalnız o güne kadarki veriyle)
  try {
    const G = await window.pusula.intradayGrid([...new Set([...F.items.filter(x => x.fx).map(x => x.y), 'USDTRY=X', ...(F.items.some(x => x.y === 'GC=F') ? ['GLDTR.IS'] : [])])].slice(0, 60)), I = v3Grp(F), errs = [], cals = {}, alt = {};
    for (const d of testDays) { const cal = v3Cal(a, H, G, I, d); if (!cal) continue; const R = v3Rows(a, H, G, I, cal), i = R.findIndex(r => r.d === d); if (i < 0) continue;
      const tr = R.slice(0, i).filter(r => r.ok).slice(-60); if (tr.length < 15) continue; const f = v3Fit(tr); if (!f) continue; errs.push([f.p(R[i]), R[i].y]); (out.v3gun = out.v3gun || []).push([d, +(f.p(R[i]) * 100).toFixed(2), +(R[i].y * 100).toFixed(2), +(v3Tot(R[i]) * 100).toFixed(2), R[i].ok ? 1 : 0, R[i].v0, R[i].v1]); for (const md of ['raw', 'k5']) { const g = v3FitM(tr, md); if (g) (alt[md] = alt[md] || []).push([g.p(R[i]), R[i].y]); } { const oos = mm => { let e = 0, k = 0; for (let j = Math.max(15, tr.length - 15); j < tr.length; j++) { const g = v3FitM(tr.slice(0, j), mm); if (g) { e += Math.abs(g.p(tr[j]) - tr[j].y); k++; } } return k ? e / k : Infinity; }; const mm = oos('ridge') <= oos('raw') ? 'ridge' : 'raw', g = v3FitM(tr, mm); if (g) (alt.secimli = alt.secimli || []).push([g.p(R[i]), R[i].y]); } const k = `L${cal.L} hisse ${hhmm(cal.te)} maden ${hhmm(cal.tm)}${cal.ms ? ' GLDTR' : ''}`; cals[k] = (cals[k] || 0) + 1; }
    if (errs.length) { const n = errs.length, my = errs.reduce((s, [, g]) => s + g, 0) / n, sst = errs.reduce((s, [, g]) => s + (g - my) ** 2, 0), sse = errs.reduce((s, [p, g]) => s + (p - g) ** 2, 0), nz = errs.filter(([, g]) => Math.abs(g) > 1e-5);
      out.v3 = { n, maeBp: +(errs.reduce((s, [p, g]) => s + Math.abs(p - g), 0) / n * 1e4).toFixed(1), rmseBp: +(Math.sqrt(sse / n) * 1e4).toFixed(1), yon: +(nz.filter(([p, g]) => Math.sign(p) === Math.sign(g)).length / Math.max(1, nz.length)).toFixed(2), r2: +(1 - sse / sst).toFixed(2), sec: cals }; }
    for (const [md, E] of Object.entries(alt)) { const n = E.length, my = E.reduce((t, [, g]) => t + g, 0) / n, sst = E.reduce((t, [, g]) => t + (g - my) ** 2, 0), sse = E.reduce((t, [p, g]) => t + (p - g) ** 2, 0), nz = E.filter(([, g]) => Math.abs(g) > 1e-5);
      out['v3' + md] = { n, maeBp: +(E.reduce((t, [p, g]) => t + Math.abs(p - g), 0) / n * 1e4).toFixed(1), rmseBp: +(Math.sqrt(sse / n) * 1e4).toFixed(1), yon: +(nz.filter(([p, g]) => Math.sign(p) === Math.sign(g)).length / Math.max(1, nz.length)).toFixed(2), r2: +(1 - sse / sst).toFixed(2) }; }
    if (!errs.length) out.v3 = 'tahmin yok (ızgara ' + Object.keys(G).length + ')';
    const full = fundFit3(a, H, G, F); out.v3simdi = full ? { L: full.cal.L, hisse: hhmm(full.cal.te), maden: hhmm(full.cal.tm) + (full.cal.ms ? ' GLDTR' : ''), r2: +full.cal.r2.toFixed(3), tahmin: full.now ? +(full.now.e * 100).toFixed(2) : null, hedef: full.now?.target, canli: full.now?.live } : null;
  } catch (e) { out.v3 = 'HATA ' + e.message; }
  out.uygulama = F.items.filter(x => x.fx).reduce((t, x) => t + x.w, 0) >= .15 ? 'v3' : 'm0';
  const gm = base.slice(-NT).map(r => Math.abs(r.y)); out.ortHareketBp = +(gm.reduce((s, v) => s + v, 0) / gm.length * 1e4).toFixed(1);
  return out;
}
/* ---- Fon fiyat tahmini v3: değerleme saati her fon için ölçülür ----
   Ölçüm (Aralık 2026): yabancı hisse fonları önceki iş günü TSİ 17:30 (ABD açılışı) fiyatıyla, kıymetli maden fonları fona göre 15:25–18:00 arası,
   yurt içi hisse fonları önceki günün BIST kapanışıyla değerleniyor. Bu yüzden her gün zamanlama tahmin etmek yerine saat 5 dk ızgaradan bir kez ölçülür. */
const bizBack = (d, k) => { const t = new Date(d + 'T12:00:00Z'); while (k > 0) { t.setUTCDate(t.getUTCDate() - 1); if (![0, 6].includes(t.getUTCDay())) k--; } return t.toISOString().slice(0, 10); };
const bizNext = d => { const t = new Date(d + 'T12:00:00Z'); do { t.setUTCDate(t.getUTCDate() + 1); } while ([0, 6].includes(t.getUTCDay())); return t.toISOString().slice(0, 10); };
const hhmm = m => `${String(Math.floor((m + 180) / 60) % 24).padStart(2, '0')}:${String((m + 180) % 60).padStart(2, '0')}`;   // UTC dakika → TSİ
// Altın için iki kaynak: ons × dolar/TL ya da BIST altın BYF'si (GLDTR, TL; yurt içi gram altını izler). Hangisi fona uyuyorsa ölçümle seçilir.
const v3Sym = (x, c) => x.g === 'mt' && x.y === 'GC=F' && c && c.ms === 'GLDTR.IS' ? 'GLDTR.IS' : x.y;
function v3Grp(F) { return F.items.map(x => ({ ...x, g: x.y === 'GC=F' || x.y === 'SI=F' ? 'mt' : x.fx ? 'eq' : 'dom' })); }
function v3Px(H, G) {
  const closeAt = (ser, d, strict) => { let v = null; for (const r of ser || []) { if (strict ? r[0] >= d : r[0] > d) break; v = r[1]; } return v; };
  const gridAt = (sym, d, ti) => { const R = G[sym] && G[sym].g; if (!R || ti < 0) return null; let lo = 0, hi = R.length - 1, k = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (R[m][0] <= d) { k = m; lo = m + 1; } else hi = m - 1; } for (let i = k; i >= 0 && i > k - 6; i--) { const v = R[i][1][ti]; if (v != null) return v; } return null; };
  return { closeAt, gridAt, has: (sym, d) => !!(G[sym] && G[sym].g.length && G[sym].g[0][0] <= d) };
}
// Fon tarihi D'nin değerleme günü v = D'den L iş günü önce. Satır: grup katkıları (ağırlık × TL getiri) ve faiz kısmı
function v3Rows(a, H, G, I, c) {
  const px = (a.px || []).map(r => [r[0], r[4]]).filter(r => r[1] > 0), P = v3Px(H, G), fxS = H['USDTRY=X'] || [], ts = (Object.values(G)[0] || {}).ts || [];
  const rate = ((S.macro?.ppk || []).slice(-1)[0]?.[1] || 40) / 100, carryD = n => (1 + rate) ** (n / 365) - 1, tiOf = m => ts.indexOf(m), out = [];
  const pAt = (x, v) => { if (x.g === 'dom') return P.closeAt(H[x.y], v); const ti = tiOf(x.g === 'eq' ? c.te : c.tm), sy = v3Sym(x, c); if (P.has(sy, v)) { const p = P.gridAt(sy, v, ti); if (p) return { p, fx: sy === 'GLDTR.IS' ? 1 : P.gridAt('USDTRY=X', v, ti) || P.closeAt(fxS, v), ok: true }; } const p = P.closeAt(H[x.y], v, x.g === 'eq'); return p ? { p, fx: P.closeAt(fxS, v), ok: false } : null; };
  for (let j = 1; j < px.length; j++) {
    const v0 = bizBack(px[j - 1][0], c.L), v1 = bizBack(px[j][0], c.L); if (!(v1 > v0)) continue;
    const X = { dom: 0, eq: 0, mt: 0 }; let cw = 0, ok = true, n = 0;
    for (const x of I) { const q0 = pAt(x, v0), q1 = pAt(x, v1); if (!q0 || !q1) continue; let r;
      if (x.g === 'dom') r = q1 / q0 - 1; else { r = (q1.p / q0.p) * (q1.fx && q0.fx ? q1.fx / q0.fx : 1) - 1; if (!q0.ok || !q1.ok) ok = false; }
      X[x.g] += x.w * r; cw += x.w; n++; }
    if (I.length && !n) continue;
    out.push({ d: px[j][0], v0, v1, y: px[j][1] / px[j - 1][1] - 1, X, c: (1 - cw) * carryD(Math.round((Date.parse(v1) - Date.parse(v0)) / 864e5)), cw, ok });
  }
  return out;
}
const v3Tot = r => r.X.dom + r.X.eq + r.X.mt + r.c;
function v3R2(rows) { const n = rows.length; if (n < 12) return -1; const xs = rows.map(v3Tot), ys = rows.map(r => r.y), mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; } return sxx > 0 && syy > 0 && sxy > 0 ? sxy * sxy / (sxx * syy) : 0; }
// Saat ve gecikme ölçümü: önce gecikme (L), sonra yabancı hisse saati, sonra maden saati (koordinat arama). before: bu tarihten önceki satırlar (geriye dönük test için)
function v3Cal(a, H, G, I, before) {
  const ts = (Object.values(G)[0] || {}).ts || []; if (!ts.length) return null;
  const wEq = I.filter(x => x.g === 'eq').reduce((s, x) => s + x.w, 0), wMt = I.filter(x => x.g === 'mt').reduce((s, x) => s + x.w, 0);
  const sc = c => { const R = v3Rows(a, H, G, I, c).filter(r => (!before || r.d < before) && r.ok).slice(-60); return v3R2(R); };
  let c = { L: 1, te: 14 * 60 + 30, tm: 15 * 60, ms: null }, best = sc(c);
  const tryK = (k, vals) => { for (const v of vals) { const c2 = { ...c, [k]: v }, s = sc(c2); if (s > best + 1e-4) { best = s; c = c2; } } };
  tryK('L', [0, 1, 2]); if (wEq > .15) tryK('te', ts); if (wMt > .15) { tryK('tm', ts); if (G['GLDTR.IS'] && I.some(x => x.y === 'GC=F')) { tryK('ms', ['GLDTR.IS']); if (c.ms) tryK('tm', ts); } } tryK('L', [0, 1, 2]);
  return { ...c, r2: best, wEq, wMt };
}
// mode: 'ridge' (grup ölçekleri, önsele .5), 'k5' (önsele 5 kat sıkı), 'raw' (ölçek 1; yalnız sabit terim = son günlerin ortanca farkı, fon gideri ve küçük kaymalar)
function v3FitM(rows, mode) {
  if (mode === 'raw') { const d = rows.slice(-40).map(r => r.y - v3Tot(r)).sort((x, y) => x - y), a = d.length ? d[Math.floor(d.length / 2)] : 0; return { a, b: { dom: 1, eq: 1, mt: 1, c: 1 }, used: ['dom', 'eq', 'mt', 'c'], p: r => a + v3Tot(r) }; }
  if (mode === 'k5') { const keys = ['dom', 'eq', 'mt', 'c'], R = rows.map(r => ({ x: { dom: r.X.dom, eq: r.X.eq, mt: r.X.mt, c: r.c }, y: r.y })), used = keys.filter(k => R.some(r => Math.abs(r.x[k]) > 1e-9)); const f = ridgeFit(R, used, { dom: 1, eq: 1, mt: 1, c: 1 }, 5); if (!f) return null; for (const k of used) f.b[k] = Math.max(0, Math.min(2, f.b[k])); return { ...f, used, p: r => f.a + used.reduce((t, k) => t + f.b[k] * (k === 'c' ? r.c : r.X[k]), 0) }; }
  return v3Fit(rows);
}
function v3Fit(rows) {   // grup başına ölçek, önsel 1'e doğru (ridge), sabit terim fon giderini yakalar
  const keys = ['dom', 'eq', 'mt', 'c'], R = rows.map(r => ({ x: { dom: r.X.dom, eq: r.X.eq, mt: r.X.mt, c: r.c }, y: r.y })), used = keys.filter(k => R.some(r => Math.abs(r.x[k]) > 1e-9));
  const f = ridgeFit(R, used, { dom: 1, eq: 1, mt: 1, c: 1 }, .5); if (!f) return null; for (const k of used) f.b[k] = Math.max(0, Math.min(2, f.b[k]));   /* aşırı ölçeklere karşı (az sinyalli fonlar) */ return { ...f, used, p: r => f.a + used.reduce((s, k) => s + f.b[k] * (k === 'c' ? r.c : r.X[k]), 0) };
}
function fundFit3(a, H, G, F) {
  const I = v3Grp(F), cal = v3Cal(a, H, G, I); if (!cal || cal.r2 < 0) return null;
  const all = v3Rows(a, H, G, I, cal), tr = all.filter(r => r.ok).slice(-60); if (tr.length < 15) return null;
  // Ölçek yöntemi fon başına seçilir: son 15 günün her biri, yalnız o güne kadarki veriyle tahmin edilir; daha az yanılan yöntem kullanılır
  const oos = md => { let e = 0, k = 0; for (let i = Math.max(15, tr.length - 15); i < tr.length; i++) { const g = v3FitM(tr.slice(0, i), md); if (g) { e += Math.abs(g.p(tr[i]) - tr[i].y); k++; } } return k ? e / k : Infinity; };
  const mds = ['ridge', 'raw'].map(md => [md, oos(md)]).sort((x, y) => x[1] - y[1]), md = mds[0][0];
  const f = v3FitM(tr, md); if (!f) return null; f.mode = md;
  const fit = tr.map(r => ({ d: r.d, f: f.p(r), g: r.y, raw: v3Tot(r) })), n = fit.length;
  const m = { L: cal.L, Fl: 3, mode: f.mode, te: cal.te, tm: cal.tm, ms: cal.ms, wEq: cal.wEq, wMt: cal.wMt, a: f.a, b: f.b.eq ?? f.b.mt ?? f.b.dom ?? 1, bb: f.b, r2: (() => { const my = fit.reduce((s, p) => s + p.g, 0) / n, sst = fit.reduce((s, p) => s + (p.g - my) ** 2, 0); return sst ? 1 - fit.reduce((s, p) => s + (p.g - p.f) ** 2, 0) / sst : 0; })(), n,
    mae: fit.reduce((s, p) => s + Math.abs(p.g - p.f), 0) / n, maeRaw: fit.reduce((s, p) => s + Math.abs(p.g - p.raw), 0) / n, hit: fit.filter(p => Math.abs(p.g) > 1e-5 && Math.sign(p.g) === Math.sign(p.f)).length / Math.max(1, fit.filter(p => Math.abs(p.g) > 1e-5).length), fit };
  // Bugün: son TEFAS fiyatının değerleme anından şu ana (ya da bugünün değerleme saatine) kadar
  const px = (a.px || []).map(r => [r[0], r[4]]).filter(r => r[1] > 0), tLast = px[px.length - 1][0], v0 = bizBack(tLast, cal.L);
  const nowUTC = new Date(), td = nowUTC.toISOString().slice(0, 10), wk = ![0, 6].includes(nowUTC.getUTCDay()), vNow = wk ? td : bizBack(td, 1), mins = nowUTC.getUTCHours() * 60 + nowUTC.getUTCMinutes();
  let now = null;
  if (vNow > v0) {
    const P = v3Px(H, G), ts = (Object.values(G)[0] || {}).ts || [], fxS = H['USDTRY=X'] || [], con = []; let X = { dom: 0, eq: 0, mt: 0 }, cw = 0, live = false;
    const fxNow = (fxS[fxS.length - 1] || [])[1];
    for (const x of I) { let r = null;
      if (x.g === 'dom') { const p0 = P.closeAt(H[x.y], v0), s = H[x.y] || [], p1 = s.length ? s[s.length - 1][1] : null; if (p0 && p1) r = p1 / p0 - 1; }
      else { const tm = x.g === 'eq' ? cal.te : cal.tm, ti = ts.indexOf(tm), sy = v3Sym(x, cal), tl = sy === 'GLDTR.IS', p0 = P.gridAt(sy, v0, ti), f0 = tl ? 1 : P.gridAt('USDTRY=X', v0, ti) || P.closeAt(fxS, v0);
        let p1 = null, f1 = null; if (vNow < td || mins >= tm) { const R = G[sy] && G[sy].g, row = R && R.find(r => r[0] === vNow); if (row && row[1][ti] != null) { p1 = row[1][ti]; f1 = tl ? 1 : P.gridAt('USDTRY=X', vNow, ti); } }   // değerleme anı geçtiyse (hafta sonu ve gece yarısından sonra da) o anın fiyatı; geçmediyse anlık fiyat
        if (p1 == null) { p1 = G[sy] && G[sy].now ? G[sy].now[1] : tl ? null : ((H[x.y] || []).slice(-1)[0] || [])[1]; f1 = tl ? 1 : fxNow; live = true; }
        if (p0 && p1) r = (p1 / p0) * (f0 && f1 ? f1 / f0 : 1) - 1; }
      if (r == null) continue; X[x.g] += x.w * r; cw += x.w; con.push({ n: x.n, w: x.w, r, c: x.w * r }); }
    const row = { X, c: (1 - cw) * (((1 + (((S.macro?.ppk || []).slice(-1)[0]?.[1] || 40) / 100)) ** (Math.round((Date.parse(vNow) - Date.parse(v0)) / 864e5) / 365)) - 1) };
    const target = cal.L === 2 ? bizNext(bizNext(vNow)) : cal.L ? bizNext(vNow) : vNow;
    now = { raw: v3Tot(row), e: f.p(row), cw, con: con.sort((p, q) => Math.abs(q.c) - Math.abs(p.c)), v0, v1: vNow, target, live };
  }
  return { m, all: [], now, tLast, cal };
}
window.__fundBT = code => S.assets[code] ? fundBT(S.assets[code]) : Promise.resolve("yok");
var fmCache = new Map();
async function fundEst(a) {
  if (!DESK) return { err: 'Masaüstü uygulamasında hesaplanır.' };
  const F = fundItems(a), syms = [...new Set([...F.items.map(x => x.y), 'USDTRY=X'])].slice(0, 60);
  const ck = a.sym + '|' + (F.date || '') + '|' + (a.px || []).length, c = fmCache.get(ck); if (c && Date.now() - c.t < 10 * 60e3) return c.v;
  let H; try { H = await window.pusula.histCloses(syms.filter(x => !/^TEFAS:/.test(x))); await fofSeries(F, H); } catch (e) { return { err: 'Piyasa verisi alınamadı.' }; }
  // Yabancı hisse ve ETF'ler için her günün TSİ 18:00 fiyatı; bugün henüz 18:00 olmadıysa son fiyat
  const T = {}, eqS = [...new Set(F.items.filter(x => x.fx && x.y !== 'GC=F' && x.y !== 'SI=F').map(x => x.y))].slice(0, 50);
  if (eqS.length && window.pusula.intraday) { try { const I = await window.pusula.intraday(eqS), td = today(); for (const sy of eqS) { const v = I[sy]; if (!v || !(v.t18 || []).length) continue; const ser = v.t18.slice(); if (v.now && !ser.some(r => r[0] === td)) ser.push([td, v.now[1]]); T[sy] = ser; } } catch (e) { } }
  let R = null, G = {};
  // v3 (değerleme saati ölçümü) yabancı hisse ya da madenin en az %15 olduğu fonlarda; yurt içi fonlarda eski yöntem daha iyi ölçüldü (Aralık 2026 geriye dönük test)
  const wFx = F.items.filter(x => x.fx).reduce((t, x) => t + x.w, 0);
  if (window.pusula.intradayGrid && wFx >= .15) { try { G = await window.pusula.intradayGrid([...new Set([...F.items.filter(x => x.fx).map(x => x.y), 'USDTRY=X', ...(F.items.some(x => x.y === 'GC=F') ? ['GLDTR.IS'] : [])])].slice(0, 60)); if (Object.keys(G).length) R = fundFit3(a, H, G, F); } catch (e) { } }
  if (!R) R = fundFit(a, H, F, T); if (!R) return { err: 'Tahmin için yeterli fiyat geçmişi yok (en az 25 gün).' };
  const { m, now } = R, px = (a.px || []).map(r => [r[0], r[4]]), gOf = t => { const i = px.findIndex(r => r[0] === t); return i > 0 ? px[i][1] / px[i - 1][1] - 1 : null; };
  if (now) { const rec = { t: now.target, e: +now.e.toFixed(5) }, prev = (a.lest || []).find(x => x.t === rec.t); if (!prev || Math.abs((prev.e ?? 0) - rec.e) > 1e-4) { a.lest = [...(a.lest || []).filter(x => x.t !== rec.t), rec].sort((p, q) => p.t.localeCompare(q.t)).slice(-40); putAsset(a).catch(() => { }); } }
  const done = (a.lest || []).map(x => ({ ...x, g: gOf(x.t) })).filter(x => x.g != null).slice(-10);
  const aE = done.length >= 3 ? { mae: done.reduce((s, x) => s + Math.abs(x.g - x.e), 0) / done.length, dir: done.filter(x => Math.sign(x.g) === Math.sign(x.e)).length, n: done.length } : null;
  const M = now ? { e: now.e, raw: now.raw, cov: F.cov, cw: now.cw, con: now.con, d: now.v1, live: now.live } : null;
  const v = { t18n: Object.keys(T).length, eqN: eqS.length, F, m, M, A: M, target: now?.target, actual: now ? gOf(now.target) : null, done, aE, tLast: R.tLast, noHold: F.noHold };
  fmCache.set(ck, { t: Date.now(), v }); return v;
}
async function fundLiveFill(a) {
  if (!$('#fLive')) return;
  const R = await fundEst(a);
  if (selA !== a.sym || !$('#fLive')) return;
  if (R.err) { $('#fLive').textContent = R.err; return; }
  const { F, m, M, target, actual, done, aE, t18n, eqN } = R, varAd = m.Fl === 3 ? `${m.L === 2 ? 'fon fiyatı iki iş günü önceki' : m.L ? 'fon fiyatı bir önceki iş günündeki' : 'fon fiyatı aynı günkü'} değerlemeyi yansıtıyor; yurt içi hisseler kapanış fiyatıyla${m.wEq > .15 ? `, yabancı hisseler Türkiye saatiyle ${hhmm(m.te)} fiyatıyla` : ''}${m.wMt > .15 ? `, altın/gümüş ${hhmm(m.tm)} fiyatıyla${m.ms ? ' (altın için Borsa İstanbul\'daki altın fonu GLDTR, yurt içi gram altını izliyor)' : ''}` : ''} (saatler fonun son iki ayındaki fiyatlarından ölçüldü)` : `${m.L === 2 ? 'piyasadaki hareket fon fiyatına iki iş günü sonra yansıyor' : m.L ? 'piyasadaki hareket fon fiyatına ertesi iş günü yansıyor' : 'fon fiyatı aynı günün piyasa kapanışıyla hesaplanıyor'}${m.Fl === 2 ? '; yabancı hisseler değerleme günü Türkiye saatiyle 18:00 fiyatıyla (ABD açılışından yarım saat sonra) hesaplanıyor' : m.Fl ? '; yabancı hisseler bir gün gecikmeli' : ''}`;
  $('#fLive').classList.remove('mut');
  $('#fLive').innerHTML = `${M ? `<p style="margin:0 0 4px;font-size:17px">${actual == null ? `<b>${dtr(target)}</b> fiyatına beklenen değişim` : `${dtr(target)} fiyatı için tahmin`}: <b class="${cls(M.e)}">${fpct(M.e)}</b>${actual != null ? ` · gerçekleşen <b class="${cls(actual)}">${fpct(actual)}</b>` : ''}</p>
    <p class="xs mut" style="margin:0 0 8px">${dtr(M.d)} itibarıyla piyasa fiyatlarıyla; fonun %${fmt(M.cw * 100, 0)}'i piyasa fiyatından, kalanı (tahvil, mevduat, repo, raporda olmayan) faiz getirisiyle hesaplandı.${m.Fl === 3 && (m.wEq > .03 || m.wMt > .03) ? (M.live ? ` Yabancı varlıklar için şu anki fiyat kullanıldı; değerleme saatinde (${[m.wEq > .03 ? 'hisse ' + hhmm(m.te) : '', m.wMt > .03 ? 'maden ' + hhmm(m.tm) : ''].filter(Boolean).join(', ')}) kesinleşir.` : ' Bugünün değerleme saati fiyatları kesinleşti; bundan sonraki hareket bir sonraki fiyata yansır.') : ''}${m.Fl === 2 ? (new Date().getUTCHours() >= 15 && ![0, 6].includes(new Date().getDay()) ? ' Yabancı hisselerin bugünkü 18:00 fiyatları kesinleşti; bundan sonraki ABD hareketi bir sonraki fiyata yansır.' : ' Yabancı hisseler için şu anki fiyat kullanıldı; Türkiye saatiyle 18:00\'de kesinleşir.') : ''}${F.noHold ? ' Fonun KAP portföy raporu yok; tahmin fonun kendi geçmiş davranışına dayanıyor.' : ''}</p>` : `<p class="sm" style="margin:0 0 8px">TEFAS fiyatı (${dtr(R.tLast)}) piyasadaki son günü zaten yansıtıyor; yeni tahmin bir sonraki işlem gününde.</p>`}
    <div class="lv" style="margin-bottom:8px"><span>Model doğruluğu (son ${m.n} gün) <span class="hap" tabindex="0" title="Aynı model son günlerde her gün uygulandı ve TEFAS'ta gerçekleşen değişimle karşılaştırıldı. Ayarlı model: fonun içeriğe göre beklenen hareketinin ne kadarını gerçekte yansıttığı (ölçek) ve fon giderleri geçmişten öğrenildi.">?</span></span><span>ortalama sapma <b>${fmt(m.mae * 100, 2)} puan</b> · yön isabeti <b>%${fmt(m.hit * 100, 0)}</b> · açıklama gücü %${fmt(m.r2 * 100, 0)}</span>
      ${eqN && m.Fl !== 3 ? `<span>Yabancı varlıklar</span><span class="sm">${t18n}/${eqN} için Türkiye saatiyle 18:00 fiyatı alındı</span>` : ''}<span>Ayarsız hesaba göre</span><span>ortalama sapma ${fmt(m.maeRaw * 100, 2)} puandı; ölçek ${fmt(m.b, 2)}</span><span>Zamanlama</span><span class="sm">${esc(varAd)}</span></div>
    ${M && M.con.length ? `<div class="lv">${M.con.slice(0, 8).map(c => `<span>${esc(c.n)} <span class="xs mut">%${fmt(c.w * 100, 1)}</span></span><span><span class="${cls(c.r)}">${fpct(c.r)}</span> <span class="xs mut">→ ${c.c >= 0 ? '+' : '−'}${fmt(Math.abs(c.c) * 100, 2)} puan</span></span>`).join('')}</div>` : ''}
    ${done.length ? `<h4 style="margin:14px 0 4px">Önceki tahminler ve gerçekleşen</h4><div class="lv">${done.slice().reverse().map(x => `<span>${dtr(x.t)}</span><span>tahmin <span class="${cls(x.e)}">${fpct(x.e)}</span> · gerçekleşen <b class="${cls(x.g)}">${fpct(x.g)}</b></span>`).join('')}</div>${aE ? `<p class="xs" style="margin:6px 0 0">Kayıtlı tahminlerde ortalama sapma ${fmt(aE.mae * 100, 2)} puan, yön ${aE.dir}/${aE.n}.</p>` : ''}` : ''}
    <p class="xs mut" style="margin:8px 0 0">Fikir vermesi için tahmin. Rapor tarihinden bu yana fonun içeriği değişmiş olabilir; model her açılışta son 60 günle yeniden ayarlanır; değerleme saati 5 dakikalık fiyatlardan ölçülür.</p>`;
}

/* ================= Telefon için özet dosyası (pusula-mobil.json) ================= */
var lastDikkat = [];
const txt = h => { const d = document.createElement('div'); d.innerHTML = String(h || ''); return d.textContent.replace(/\s+/g, ' ').trim(); };
var mobErr = null;
function safe(f, d) { try { return f(); } catch (e) { mobErr = (mobErr ? mobErr + '; ' : '') + (e && e.message || e); return d; } }
function buildMobile() {
  mobErr = null;
  const P = portfolio(), open = P.pos.filter(p => p.qty > 0), td = today();
  const dayCh = a => { const px = a?.px; if (!px || px.length < 2) return null; return px[px.length - 1][4] / px[px.length - 2][4] - 1; };
  const pos = open.map(p => { const a = S.assets[p.sym] || {}; const s = a.px ? safe(() => sig(a), null) : null; return { s: p.sym, n: a.name || '', t: p.type, q: +p.qty.toFixed(6), v: Math.round(p.value), c: Math.round(p.cost), u: p.unreal != null ? Math.round(p.unreal) : null, d: dayCh(a), ld: a.lastDate || null, sg: s?.comb?.label || null, w: +p.w.toFixed(4) }; }).sort((x, y) => y.v - x.v);
  const cls = CLASSES.map(k => { const L = pos.filter(p => p.t === k); return { k, ad: CLS_AD[k], v: L.reduce((s, p) => s + p.v, 0), c: L.reduce((s, p) => s + p.c, 0) }; }).filter(x => x.v > 0);
  let dayV = 0; for (const p of pos) if (p.d != null) dayV += p.v - p.v / (1 + p.d);
  const funds = {};
  // Hisse, emtia ve kripto ayrıntısı: son günler, sinyal, analist, temel oranlar, karne, takvim
  const items = {};
  for (const p of pos.filter(p => p.t !== 'fon')) safe(() => {
    const a = S.assets[p.s]; if (!a) return;
    const px = (a.px || []).slice(-16).map(r => [r[0], r[4]]), rows = []; for (let i = px.length - 1; i > 0; i--) rows.push([px[i][0], +px[i][1].toFixed(4), px[i][1] / px[i - 1][1] - 1]);
    const o = { n: a.name || '', rows };
    const sg = a.px ? safe(() => sig(a), null) : null; if (sg?.comb) o.sg = { l: sg.comb.label, s: sg.comb.score, t: sg.comb.t ? { rsi: sg.comb.t.rsi != null ? +sg.comb.t.rsi.toFixed(0) : null } : null };
    if (a.type === 'hisse') {
      const y = a.ins?.y, iy = a.ins?.i;
      if (y || iy) o.an = { n: y?.n || null, mean: y?.mean || null, lo: y?.lo || null, hi: y?.hi || null, px: y?.px || null, cur: y?.cur || null, io: iy?.oneri || null, ih: iy?.hedef || null, it: iy?.tarih || null };
      const r = safe(() => C.ratios(a), null);
      if (r) o.r = { pe: r.pe, pb: r.pb, roe: r.roe, nm: r.nm, de: r.de, revG: r.revG, niG: r.niG, per: r.period };
      const k = safe(() => karne(a), null); if (k) o.k = { g: k.good.map(txt).slice(0, 6), b: k.bad.map(txt).slice(0, 6), i: k.info.map(txt).slice(0, 4) };
      o.cal = safe(() => calFor(a).slice(0, 5).map(x => [x.d, x.t]), []);
      o.news = safe(() => { const R = riskOf(a.sym, a); return [...R.kap.slice(0, 3).map(x => [x.d, x.t, 'KAP', 1]), ...(a.gn || []).slice(0, 8).map(x => [x.d, x.t, x.src, x.r])]; }, []);
    }
    items[p.s] = o;
  });
  for (const p of pos.filter(p => p.t === 'fon')) safe(() => {
    const a = S.assets[p.s]; if (!a) return; const h = C.latestHold(a), tf = a.tf || {};
    const px = (a.px || []).slice(-16).map(r => [r[0], r[4]]), rows = []; for (let i = px.length - 1; i > 0; i--) rows.push([px[i][0], px[i][1], px[i][1] / px[i - 1][1] - 1]);
    const f = { n: a.name || '', rows, tf: { size: tf.size, inv: tf.inv, share: tf.share, rk: tf.rk, rn: tf.rn, cat: tf.cat, risk: tf.risk }, est: (a.lest || []).slice(-1)[0] || null };
    const fr = fonRows().find(r => r.kod === p.s); if (fr) f.g = { g1a: fr.g1a, g3a: fr.g3a, gyb: fr.gyb, g1y: fr.g1y, g3y: fr.g3y };
    if (h) {
      const lt1 = C.lookThrough([{ sym: a.sym, value: 1 }], S.assets), ch = C.holdChange(a), mv = new Map((ch?.moved || []).map(i => [C.holdKey(i), i.d])), add = new Set((ch?.added || []).map(i => C.holdKey(i)));
      f.hd = h.date; f.h = lt1.rows.filter(r => r.key !== 'DIGER').slice(0, 30).map(r => { const s = secOf(r); return [r.name, +(r.total).toFixed(5), s.eq ? s.sec + (s.th ? ' · ' + s.th : '') : r.cat, add.has(r.key) ? 'yeni' : mv.has(r.key) ? +mv.get(r.key).toFixed(4) : null]; });
      const g = sectorAgg(lt1.rows); f.sec = g.sec.slice(0, 8).map(([k, v]) => [k, +(v / g.tot).toFixed(4)]); f.cc = lt1.byCc.slice(0, 6).map(([k, v]) => [k, +(v / lt1.total).toFixed(4)]);
    }
    funds[p.s] = f;
  });
  const { lt } = safe(() => lookThroughNow(), { lt: { rows: [], byCc: [], total: 0 } }), g = safe(() => sectorAgg(lt.rows), { sec: [], th: [], tot: 0 });
  const b = safe(() => benchmarks(), null);
  return {
    v: 1, at: new Date().toISOString(), app: S.version || null,
    sum: { v: Math.round(P.value), c: Math.round(P.cost), u: Math.round(P.unreal), r: Math.round(P.realized), day: Math.round(dayV), n: pos.length },
    cls, pos, funds, items,
    lt: { top: lt.rows.filter(r => r.key !== 'DIGER').slice(0, 20).map(r => [r.name, Math.round(r.total), +r.w.toFixed(4)]), sec: g.sec.slice(0, 10).map(([k, v]) => [k, +(v / (g.tot || 1)).toFixed(4)]), th: g.th.slice(0, 4).map(([k, v]) => [k, +(v / (g.tot || 1)).toFixed(4)]), cc: lt.byCc.slice(0, 8).map(([k, v]) => [k, +(v / (lt.total || 1)).toFixed(4)]) },
    bench: b ? b.rows.filter(r => !r.na).map(r => [r.k, Math.round(r.v), r.tr != null ? +r.tr.toFixed(4) : null, r.x != null ? +r.x.toFixed(4) : null, r.me ? 1 : 0]) : [],
    dikkat: lastDikkat.map(txt).slice(0, 10),
    up: safe(() => upcomingAll().slice(0, 10).map(x => [x.d, x.sym, x.t]), []),
    news: safe(() => (S.news || []).filter(n => n && n.t && n.d && n.kat === 'kap').sort((x, y) => y.d.localeCompare(x.d)).slice(0, 25).map(n => [n.d, (n.ilgili || []).join(', '), txt(n.t), n.u || null]), []),
    pka: S.macro?.pka ? { ay: S.macro.pka.ay, tufe12: S.macro.pka.tufe12, usd12: S.macro.pka.usd12, faiz: S.macro.pka.faiz } : null,
    cpi12: safe(() => cpiN(12), null), err: mobErr
  };
}
var mobT = null, estT = null;
// Elde tutulan fonların tahminini arka planda güncelle (telefon özeti de görsün); en çok 30 dakikada bir
async function fundEstAll() {
  if (!DESK || fundEstAll.busy) return;
  const L = portfolio('fon').pos.filter(p => p.qty > 0).map(p => S.assets[p.sym]).filter(a => a && (a.px || []).length > 25), key = L.map(a => a.sym + (C.latestHold(a)?.date || '') + (a.px || []).length).join(',');
  if (!L.length || (fundEstAll.key === key && Date.now() - fundEstAll.at < 30 * 60e3)) return;
  fundEstAll.busy = true;
  try { for (const a of L) { try { await fundEst(a); } catch (e) { } } fundEstAll.key = key; fundEstAll.at = Date.now(); } finally { fundEstAll.busy = false; }
  queueMobile();
}
async function mobileNow(now) {
  let st;
  try { st = await window.pusula.writeMobile(JSON.stringify(buildMobile()), now); } catch (e) { st = { err: 'Özet hazırlanamadı: ' + (e && e.message || e) }; }
  mobLast = st; rMob(); return st;
}
var mobLast = null;
function rMob() {
  const el = $('#mobInfo'); if (!el) return; const st = mobLast || {};
  el.innerHTML = st.err ? `<span class="dn">Telefon dosyası yazılamadı: ${esc(st.err)}</span>` : st.at ? `Telefon dosyası yazıldı: ${new Date(st.at).toLocaleString('tr-TR')} · <span class="mut">${esc(st.path || '')}</span>${mobErr ? ` <span class="xs mut">(bazı bölümler atlandı: ${esc(mobErr)})</span>` : ''}` : 'Telefon dosyası henüz yazılmadı.';
}
document.addEventListener('click', async e => { if (e.target.id === 'mobNow') { e.target.disabled = true; const st = await mobileNow(true); e.target.disabled = false; toast(st && st.at ? 'Telefon dosyası yazıldı.' : 'Yazılamadı; aşağıdaki nota bak.'); } });
function queueMobile() {
  if (!DESK || !window.pusula.writeMobile) return;
  clearTimeout(mobT); mobT = setTimeout(() => mobileNow(false), 4000);
}

/* ================= Haberler ve risk uyarıları ================= */
// KAP'taki risk bildirimleri (konkordato, tedbir, soruşturma …) ve basın haberlerindeki risk başlıkları
function riskOf(sym, a) {
  const td = today(), kap = ((S.risk?.items || {})[sym] || []).filter(x => dayDiff(x.d, td) <= 120);
  const gn = ((a || S.assets[sym])?.gn || []).filter(x => x.r && dayDiff(x.d, td) <= 60);
  return { kap, gn, n: kap.length + gn.length };
}
const RISK_WORDS = [['konkordato', 'konkordato'], ['iflas', 'iflas'], ['yakın izleme', 'Yakın İzleme Pazarı'], ['tedbir', 'işlem tedbiri'], ['brüt takas', 'brüt takas'], ['tek fiyat', 'tek fiyat'], ['soruşturma', 'soruşturma'], ['gözaltı', 'gözaltı'], ['tutukla', 'tutuklama'], ['suç duyurusu', 'suç duyurusu'], ['kayyum', 'kayyum'], ['haciz', 'haciz'], ['temerrüt', 'temerrüt'], ['manipülasyon', 'manipülasyon'], ['kredi not', 'kredi notu'], ['tasfiye', 'tasfiye']];
function riskTags(R) { const t = [...R.kap.map(x => x.t), ...R.gn.map(x => x.t)].join(' ').toLocaleLowerCase('tr-TR'); return RISK_WORDS.filter(([k]) => t.includes(k)).map(([, l]) => l); }
function riskBanner(a) {
  if (a.type !== 'hisse' || a.mkt === 'US') return '';
  const R = riskOf(a.sym, a); if (!R.n) return '';
  const tags = riskTags(R);
  return `<div class="card" style="margin-bottom:22px;border-color:var(--dn)"><h3 class="dn" style="margin:0 0 6px">⚠ Risk uyarısı</h3>
    <p class="sm" style="margin:0">Son aylarda ${R.kap.length ? `<b>${R.kap.length}</b> KAP bildirimi` : ''}${R.kap.length && R.gn.length ? ' ve ' : ''}${R.gn.length ? `<b>${R.gn.length}</b> haber` : ''} ciddi risk içeriyor${tags.length ? ': ' + tags.slice(0, 6).map(esc).join(', ') : ''}. Böyle durumlarda F/K ve PD/DD gibi çarpanlar şirketi ucuz gösterse de bu ucuzluk yanıltıcı olabilir; önce aşağıdaki haberleri oku.</p></div>`;
}
function newsCardHtml(a) {
  if (a.type !== 'hisse') return '';
  const R = riskOf(a.sym, a), gn = a.gn;
  const kapL = R.kap.slice(0, 6).map(x => `<div class="li2"><span class="xs mut">${dtr(x.d)}</span> <span class="dn">⚠</span> ${DESK ? `<a href="#" data-det="${esc(x.i)}">${esc(x.t)}</a>` : `<a href="https://www.kap.org.tr/tr/Bildirim/${esc(x.i)}" target="_blank" rel="noopener">${esc(x.t)}</a>`} <span class="xs mut">· KAP</span></div>`).join('');
  const body = gn ? newsListHtml(gn) : `<div id="pNews" class="sm mut">${DESK ? 'Haberler getiriliyor…' : 'Haberler masaüstünde güncellenir.'}</div>`;
  return `<div class="card" style="margin-top:24px"><h3>Haberler${a.mkt === 'US' ? '' : ' ve KAP risk bildirimleri'}</h3>${kapL ? `<div style="margin-bottom:12px">${kapL}</div>` : ''}${body}
    <p class="xs mut" style="margin:10px 0 0">Basın haberleri Google Haberler'den (son 45 gün); ⚠ işareti başlıkta konkordato, soruşturma, tedbir gibi risk sözcükleri geçtiğini gösterir. Haberler doğrulanmamış olabilir; resmi bilgi için KAP'a bak.</p></div>`;
}
function newsListHtml(L) {
  if (!L || !L.length) return '<p class="sm mut" style="margin:0">Son 45 günde haber bulunamadı.</p>';
  return L.slice(0, 12).map(x => `<div class="li2"><span class="xs mut">${dtr(x.d)}</span> ${x.r ? '<span class="dn">⚠</span> ' : ''}${/^https:\/\//.test(x.u || '') ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.t)}</a>` : esc(x.t)} <span class="xs mut">· ${esc(x.src || '')}</span></div>`).join('');
}
async function pressFill(a) {
  if (!DESK || a.gn || a.type !== 'hisse' || !$('#pNews')) return;
  let L; try { L = await window.pusula.pressNews(a.mkt === 'US' ? (a.src || a.sym) : a.sym, a.name || S.radar?.rows?.[a.sym]?.ad || ''); } catch (e) { L = []; }
  if (selA !== a.sym || !$('#pNews')) return;
  a._gn = L; $('#pNews').outerHTML = `<div>${newsListHtml(L)}</div>`;
  if (L.some(x => x.r) && !$('#riskTop')) { const R = { kap: riskOf(a.sym, a).kap, gn: L.filter(x => x.r), n: 0 }; R.n = R.kap.length + R.gn.length; const b = $('#aBody'); if (b && R.n) b.insertAdjacentHTML('afterbegin', `<div id="riskTop">${riskBanner({ ...a, gn: L })}</div>`); }
}

/* ---- Fon içindeki bir hisseye hızlı bakış (grafik ve veriler) ---- */
function ySymOf(r) {
  const s = secOf(r); if (!s.eq) return null;
  if (s.tr) { const k = r.key; return (/^TRA/.test(k) ? (S.radar?.rows?.[k.slice(3, 8)] ? k.slice(3, 8) : k.slice(3, 7)) : k) + '.IS'; }
  const m = S.secmap?.map?.[r.key]; return m?.s || (S.assets[r.key]?.mkt === 'US' ? (S.assets[r.key].src || r.key) : null);
}
function lineSvg(px, cur) {
  const W = 640, H = 200, P = 6, v = px.map(p => p[1]), mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
  const pts = px.map((p, i) => `${(P + i / (px.length - 1) * (W - 2 * P)).toFixed(1)},${(P + (1 - (p[1] - mn) / rg) * (H - 2 * P)).toFixed(1)}`).join(' ');
  const up = v[v.length - 1] >= v[0];
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="1 yıllık fiyat grafiği" style="display:block"><polyline points="${pts}" fill="none" stroke="var(${up ? '--up' : '--dn'})" stroke-width="2" stroke-linejoin="round"/></svg>
    <div class="row xs mut" style="justify-content:space-between;margin-top:2px"><span>${dtr(px[0][0])}</span><span>en düşük ${fmt(mn, 2)} · en yüksek ${fmt(mx, 2)}${cur ? ' ' + esc(cur) : ''}</span><span>${dtr(px[px.length - 1][0])}</span></div>`;
}
async function openQuick(y, name, extra) {
  const box = $('#det'); if (!box) return;
  $('#detT').textContent = name || y; $('#detM').textContent = [y, extra.sec].filter(Boolean).join(' · ');
  $('#detB').innerHTML = '<p class="mut">Fiyat verisi alınıyor…</p>';
  box.classList.add('on'); box.setAttribute('aria-hidden', 'false');
  const d = DESK ? await window.pusula.quickChart(y).catch(() => null) : null;
  if (!d || !d.px || d.px.length < 5) { $('#detB').innerHTML = '<p class="mut">Bu hisse için fiyat verisi bulunamadı.</p>'; return; }
  const px = d.px, last = px[px.length - 1][1], ago = n => { const t = px[px.length - 1 - n]; return t ? last / t[1] - 1 : null; };
  const yb = (() => { const y0 = px.find(p => p[0] >= today().slice(0, 4) + '-01-01'); const i = px.indexOf(y0); return i > 0 ? last / px[i - 1][1] - 1 : null; })();
  const k = (l, v) => `<div><span class="xs mut">${l}</span><b>${v}</b></div>`;
  const tr = /\.IS$/.test(y), code = tr ? y.replace(/\.IS$/, '') : y, have = S.assets[code];
  $('#detB').innerHTML = `${lineSvg(px, d.cur)}
    <div class="rpk" style="margin-top:14px">${k('Son fiyat', fmt(last, 2) + (d.cur ? ' ' + esc(d.cur) : ''))}${k('Son gün', `<span class="${cls(ago(1))}">${fpct(ago(1))}</span>`)}${k('1 ay', `<span class="${cls(ago(21))}">${fpct(ago(21))}</span>`)}${k('3 ay', `<span class="${cls(ago(63))}">${fpct(ago(63))}</span>`)}${k('Yıl başından', `<span class="${cls(yb)}">${fpct(yb)}</span>`)}${k('1 yıl', `<span class="${cls(px.length > 240 ? last / px[0][1] - 1 : null)}">${px.length > 240 ? fpct(last / px[0][1] - 1) : '—'}</span>`)}${k('Zirveden uzaklık', `<span class="${cls(last / d.hi - 1)}">${fpct(last / d.hi - 1)}</span>`)}${extra.w != null ? k('Fondaki ağırlığı', '%' + fmt(extra.w * 100, 2)) : ''}${extra.my ? k('Senin payına düşen', fm(extra.my)) : ''}</div>
    <p class="xs mut" style="margin:12px 0 0">Fiyatlar ${tr ? 'TL' : esc(d.cur || 'yerel para birimi')} cinsinden, Yahoo Finance günlük kapanışları.${extra.ind ? ' Endüstri: ' + esc(extra.ind) + '.' : ''}</p>
    <div class="row" style="margin-top:16px;gap:10px">${have ? `<button class="ghost sm" type="button" data-close data-go="${esc(code)}">Tam analizi aç</button>` : `<button class="ghost sm" type="button" data-qadd="${esc(y)}" data-qn="${esc(name || '')}">Takibe al ve tam analizi aç</button>`}</div>`;
}
document.addEventListener('click', async e => {
  const q = e.target.closest('[data-qc]'); if (q) { e.preventDefault(); openQuick(q.dataset.qc, q.dataset.qn, { sec: q.dataset.qs, ind: q.dataset.qi, w: q.dataset.qw ? +q.dataset.qw : null, my: q.dataset.qm ? +q.dataset.qm : null }); return; }
  const ad = e.target.closest('[data-qadd]'); if (ad) {
    const y = ad.dataset.qadd, tr = /\.IS$/.test(y), code = tr ? y.replace(/\.IS$/, '') : y.toUpperCase();
    const a = ensureAsset(code, 'hisse'); if (!tr) { a.mkt = 'US'; a.src = y; } if (!a.name) a.name = ad.dataset.qn || '';
    await putAsset(a); $('#det').classList.remove('on'); toast(`${code} İncele listesine eklendi; veriler çekiliyor.`); if (DESK) pRefresh([code]).catch(() => { }); goAnaliz(code);
  }
});
// Fonun, emtia ve kripto hariç portföyünle örtüşmesi (gerçek maruziyet üzerinden)
function portOverlap(a) {
  const { lt } = lookThroughNow(); if (!lt.total) return null;
  const P = lt.rows.filter(r => r.key !== 'DIGER' && !/Altın|maden|Kripto/i.test(r.cat || '')), tp = P.reduce((s, r) => s + r.total, 0); if (!tp) return null;
  const F = C.lookThrough([{ sym: a.sym, value: 1 }], S.assets).rows.filter(r => r.key !== 'DIGER'), tf = F.reduce((s, r) => s + r.total, 0); if (!tf) return null;
  const fm2 = new Map(F.map(r => [r.key, r.total / tf])); let o = 0; for (const r of P) { const w = fm2.get(r.key); if (w) o += Math.min(w, r.total / tp); }
  return o;
}

/* ---------------- Mali tablolar ---------------- */
let editP = null;
function rMali() {
  const list = Object.values(S.assets).filter(a => a.type === 'hisse').sort((a, b) => a.sym.localeCompare(b.sym));
  if (!selM || !S.assets[selM] || S.assets[selM].type !== 'hisse') selM = (list.find(a => a.fin && a.fin.length) || list[0] || {}).sym || null;
  fillSel($('#mSel'), list, selM);
  const a = S.assets[selM], body = $('#mBody');
  if (!a) { body.innerHTML = `<div class="empty">Hisse türünde varlık yok. Portföye bir hisse ekle ya da Excel'in <b>Mali</b> sayfasını yükle.</div>`; return; }
  const s = sig(a), r = s.rat, f = r ? C.fundScore(r) : null, fin = C.finSorted(a.fin), pts = {};
  if (f) f.items.forEach(x => pts[x.k] = x.p);
  const LK = { 'FD/Satışlar': 'evSales', 'Aktif kârlılığı': 'roa', 'Brüt marj': 'gm', 'FAVÖK marjı': 'em', 'Esas faaliyet marjı': 'om', 'Asit-test oranı': 'qr', 'Borç / özkaynak': 'de', 'FAVÖK': 'ebG', 'Net kâr': 'niG' };
  const sk = sektorOf(a), pio = isBist(a) ? C.piotroski(a) : null;
  const SKN = { pe: sk?.fk && `sektör medyanı ${fx(sk.fk, 1)}`, pb: sk?.pddd && `sektör medyanı ${fx(sk.pddd)}`, evEbitda: sk?.fdf && `sektör medyanı ${fx(sk.fdf, 1)}`, roe: sk?.roe && `sektör medyanı ${fpc(sk.roe)}` };
  const card = (k, l, v, note, cl) => `<div class="rat ${cl != null ? cl : pts[k] > 0 ? 'g' : pts[k] < 0 ? 'b' : ''}" title="${esc(HAP[k || LK[l]] || '')}"><span class="xs mut">${l}${hapI(k || LK[l])}</span><b>${v}</b><span class="xs mut">${note}${SKN[k] ? ' · ' + SKN[k] : ''}</span></div>`;
  const ep = editP ? fin.find(x => C.pkey(x) === editP) : null;
  body.innerHTML = `
  <div class="card"><div class="form">
    <div><label for="mName">Şirket adı</label><input id="mName" value="${esc(a.name || '')}" placeholder="Türk Hava Yolları"></div>
    <div><label for="mSh">Pay sayısı (adet)</label><input id="mSh" inputmode="decimal" value="${a.shares ? esc(fmt(a.shares, 0)) : ''}" placeholder="1.380.000.000"></div>
    <div><label>Son fiyat</label><input disabled value="${esc(fp(lastOf(a).v))}"></div>
    <div><label>Piyasa değeri</label><input disabled value="${r && r.mcap ? esc(fbig(r.mcap)) : 'pay sayısı gerekli'}"></div>
  </div>${DESK ? `<div class="row" style="gap:10px;margin-top:12px;align-items:center"><button type="button" class="ghost sm" id="mFetch">Mali tabloları KAP raporlarından çek</button><span class="xs mut">${a.finAt ? 'Son kontrol ' + esc(dtr(a.finAt.slice(0, 10))) + ' · ' : ''}Kaynak: KAP'a bildirilen finansal raporlar (İş Yatırım mali tablo servisi). Elle düzelttiğin dönemlerin üzerine yazılmaz.</span></div>` : ''}</div>
  ${r ? `<div class="row" style="justify-content:space-between;margin:24px 0 12px"><h2 style="margin:0">Rasyolar · ${esc(r.period)}</h2><span class="sm mut">Gelir tablosu kalemleri ${r.ttmHow === 'son 12 ay' ? 'son 12 aya çevrildi' : r.ttmHow === 'yıllık' ? 'yıllık' : 'yıllıklandırıldı (geçen yılın aynı dönemi yok)'}</span></div>
  ${f ? `<div class="note" style="margin-bottom:16px">Temel skor <b>${f.score > 0 ? '+' : ''}${f.score}</b> / 100 → ${tagH(C.label(f.score))}. Yeşil çerçeve olumlu, kırmızı olumsuz puanlanan rasyo.</div>` : ''}
  <h3>Değerleme</h3><div class="rgrid">${card('pe', 'F/K', r.negNI ? 'zarar' : fx(r.pe, 1), 'piyasa değeri / net kâr')}${card('pb', 'PD/DD', fx(r.pb), 'piyasa / defter değeri')}${card('evEbitda', 'FD/FAVÖK', fx(r.evEbitda, 1), 'firma değeri / FAVÖK')}${card('', 'FD/Satışlar', fx(r.evSales), 'firma değeri / hasılat')}${card('', 'Hisse başı kâr', fp(r.eps), 'TL')}${card('', 'Hisse başı defter değeri', fp(r.bvps), 'TL')}</div>
  <h3 style="margin-top:18px">Kârlılık</h3><div class="rgrid">${card('roe', 'Özkaynak kârlılığı', fpc(r.roe), 'ROE')}${card('', 'Aktif kârlılığı', fpc(r.roa), 'ROA')}${card('', 'Brüt marj', fpc(r.gm), 'brüt kâr / hasılat')}${card('', 'FAVÖK marjı', fpc(r.em), 'FAVÖK / hasılat')}${card('', 'Esas faaliyet marjı', fpc(r.om), 'faaliyet kârı / hasılat')}${card('nm', 'Net kâr marjı', fpc(r.nm), 'net kâr / hasılat')}</div>
  <h3 style="margin-top:18px">Bilanço sağlığı</h3><div class="rgrid">${card('cr', 'Cari oran', fx(r.cr), 'dönen varlık / KV borç')}${card('', 'Asit-test oranı', fx(r.qr), 'stoksuz cari oran')}${card('', 'Borç / özkaynak', fx(r.de), 'toplam yükümlülük / özkaynak')}${card('', 'Net borç', r.nd != null ? fbig(r.nd) : '—', r.nd < 0 ? 'net nakit pozisyonu' : 'finansal borç − nakit')}${card('ndEbitda', 'Net borç / FAVÖK', r.nd != null && r.nd < 0 ? 'net nakit' : fx(r.ndEbitda, 1), 'borç ödeme gücü')}</div>
  <h3 style="margin-top:18px">Büyüme (geçen yılın aynı dönemine göre)</h3><div class="rgrid">${card('revG', 'Hasılat', fpct(r.revG), infl() ? `enflasyon %${esc(S.settings.infl)}` : 'nominal')}${card('', 'FAVÖK', fpct(r.ebG), 'nominal')}${card('', 'Net kâr', fpct(r.niG), 'nominal')}</div>` : `<div class="empty" style="margin-top:24px">${esc(a.sym)} için mali tablo dönemi yok. Aşağıdan ilk dönemi gir ya da Excel'in <b>Mali</b> sayfasını yükle.</div>`}
  ${r && (r.cfo != null || r.fxp != null) ? `<h3 style="margin-top:18px">Nakit akışı ve kur riski</h3><div class="rgrid">${card('', 'İşletme nakit akışı', fbig(r.cfo), 'son 12 ay', r.cfo > 0 ? '' : 'b')}${card('', 'Serbest nakit akışı', fbig(r.fcf), 'nakit akışı − yatırım', r.fcf > 0 ? 'g' : r.fcf < 0 ? 'b' : '')}${card('fcfY', 'Serbest nakit verimi', fpc(r.fcfY), 'SNA / piyasa değeri', r.fcfY > .08 ? 'g' : '')}${card('cfoNi', 'Nakit / net kâr', fx(r.cfoNi, 2), 'kâr kalitesi', r.cfoNi >= 1 ? 'g' : r.cfoNi != null && r.cfoNi < .5 ? 'b' : '')}${card('capexRev', 'Yatırım / satış', fpc(r.capexRev), 'capex yoğunluğu', '')}${card('fxpEq', 'Net döviz poz. / özkaynak', fpc(r.fxpEq), r.fxp != null ? 'net ' + fbig(r.fxp) : '', r.fxpEq < -.3 ? 'b' : '')}</div>` : ''}
  ${pio ? `<h3 style="margin-top:18px">Piotroski F-skoru${hapI('pio')} <span class="tag ${pio.score >= 7 ? 't-AL' : pio.score <= 3 ? 't-SAT' : 't-TUT'}">${pio.score} / ${pio.n}</span></h3><div class="pio">${pio.items.map(x => `<span class="${x.ok == null ? 'mut' : x.ok ? 'up' : 'dn'}">${x.ok == null ? '–' : x.ok ? '✓' : '✗'} ${esc(x.l)}</span>`).join('')}</div><p class="xs mut" style="margin:6px 0 0">${esc(r.period)} ile ${esc(pio.vs)} karşılaştırması. Bankalarda bazı kalemler anlamsız olabilir.</p>` : ''}
  ${(() => { const k = karneHtml(a); return k ? `<div class="card" style="margin-top:22px"><h3>Karne · otomatik yorum</h3>${k}</div>` : ''; })()}
  ${fin.length ? `<h2 style="margin-top:28px">Dönemler <span class="sm mut">(milyon TL, kümülatif)</span></h2><div class="scroll"><table><thead><tr><th>Kalem</th>${fin.map(p => `<th class="n">${esc(C.pkey(p))} <button class="x" data-ep="${esc(C.pkey(p))}" aria-label="Düzenle">✎</button></th>`).join('')}</tr></thead><tbody>${C.FIN.map(([k, l]) => `<tr><td>${l}</td>${fin.map(p => `<td class="n">${p[k] != null ? fmt(p[k] / 1e6, 0) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
  <div class="card" style="margin-top:24px"><h3>${ep ? esc(editP) + ' dönemini düzenle' : 'Dönem ekle'}</h3>
    <p class="xs mut" style="margin-top:0">KAP'taki tutarları TL olarak gir (ör. 12.450.000.000 ya da 12450 mn için 12450M). Gelir tablosu yıl başından itibaren kümülatif girilir.</p>
    <form id="finForm" class="form"><div><label for="fPer">Dönem</label><input id="fPer" required placeholder="2026/09" value="${ep ? esc(editP) : ''}"></div>
    ${C.FIN.map(([k, l]) => `<div><label for="f_${k}">${l}</label><input id="f_${k}" inputmode="decimal" value="${ep && ep[k] != null ? esc(fmt(ep[k], 0)) : ''}"></div>`).join('')}
    <div class="row"><button type="submit">Kaydet</button>${ep ? '<button type="button" class="ghost" id="finDel">Dönemi sil</button><button type="button" class="ghost" id="finCancel">Vazgeç</button>' : ''}</div></form></div>`;
  $('#finForm').addEventListener('submit', e => {
    e.preventDefault(); const p = C.parsePeriod($('#fPer').value); if (!p) { toast('Dönem biçimi: 2026/09 ya da 2026Q3'); return; }
    const row = { y: p.y, m: p.m, man: 1 }; for (const [k] of C.FIN) { const v = C.num($('#f_' + k).value); if (isFinite(v)) row[k] = v; }
    const x = ensureAsset(a.sym); x.fin = (x.fin || []).filter(q => !(q.y === p.y && q.m === p.m)).concat([row]); editP = null; putAsset(x); toast(C.pkey(p) + ' kaydedildi.'); render();
  });
  $('#finDel')?.addEventListener('click', e => { if (!e.target.dataset.arm) { e.target.dataset.arm = 1; e.target.textContent = 'Emin misin?'; return; } const x = ensureAsset(a.sym); x.fin = x.fin.filter(q => C.pkey(q) !== editP); editP = null; putAsset(x); render(); });
  $('#finCancel')?.addEventListener('click', () => { editP = null; render(); });
  $('#mName').addEventListener('change', e => { const x = ensureAsset(a.sym); x.name = e.target.value.trim(); putAsset(x); render(); });
  $('#mFetch')?.addEventListener('click', async e => { e.target.disabled = true; e.target.textContent = 'Çekiliyor…'; try { const r = await pRefresh([a.sym]); if (r && r.busy) toast('Güncelleme sürüyor; bittiğinde ' + a.sym + ' de çekilecek.'); else if (r && r.errors && r.errors.length) toast(r.errors.join(' · ')); else toast(a.sym + ' mali tabloları güncellendi.'); } catch (er) { toast('Çekilemedi: ' + (er.message || er)); } });
  $('#mSh').addEventListener('change', e => { const v = C.num(e.target.value); const x = ensureAsset(a.sym); x.shares = v > 0 ? v : null; x.sharesMan = v > 0 ? 1 : 0; putAsset(x); render(); });
}
$('#mSel').addEventListener('change', e => { selM = e.target.value; editP = null; render(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-ep]'); if (b) { editP = b.dataset.ep; render(); setTimeout(() => $('#finForm')?.scrollIntoView({ behavior: 'smooth' }), 60); } });

/* ---------------- Dolaylı portföy (fon içeriği) ---------------- */
// Fon sepeti açılımı için ek içerikler: fon içindeki Türk fonlarının raporları, yabancı ETF içerikleri, TEFAS kataloğu
function LTX() { const cat = {}; try { for (const r of fonRows()) cat[r.kod] = { ad: r.ad, tur: r.tur }; } catch (e) { } return { sub: S.subHold || {}, etf: S.etfHold || {}, cat }; }
function lookThroughNow() {
  const P = portfolio(), open = P.pos.filter(p => p.qty > 0);
  return { P, open, lt: C.lookThrough(open.map(p => ({ sym: p.sym, value: p.value, type: p.type })), S.assets, LTX()) };
}
const viaTxt = r => Object.entries(r.via).sort((a, b) => b[1] - a[1]).map(([f, v]) => `${esc(f)} ${fm(v)}`).join(' · ');
function bars(list, total, fmtL = k => esc(k)) {
  return list.map(([k, v]) => `<div class="brow"><span>${fmtL(k)}</span><div class="bar"><i style="width:${Math.max(.5, v / total * 100).toFixed(1)}%"></i></div><span class="n" style="text-align:right">%${fmt(v / total * 100, 1)}</span></div>`).join('');
}
function rDolayli() {
  if (!$('#hDate').value) $('#hDate').value = today();
  const { open, lt } = lookThroughNow(), body = $('#dBody');
  const funds = Object.values(S.assets).filter(a => a.type === 'fon').sort((a, b) => a.sym.localeCompare(b.sym));
  const heldFunds = open.filter(p => S.assets[p.sym]?.type === 'fon').map(p => p.sym);
  const missing = heldFunds.filter(f => !C.latestHold(S.assets[f]));
  const detail = funds.filter(a => C.latestHold(a)).map(a => {
    const h = C.latestHold(a), ch = C.holdChange(a), top = h.items.slice().sort((x, y) => y.w - x.w);
    const sw = h.items.reduce((s, i) => s + i.w, 0);
    return `<details class="card" style="margin-top:12px"${heldFunds.includes(a.sym) ? ' open' : ''}><summary>${esc(a.sym)}${a.name ? ' · ' + esc(a.name) : ''} <span class="sm mut">· rapor ${dtr(h.date)} · ${h.items.length} kalem${h.src === 'kap' ? ' · KAP' : ''}${heldFunds.includes(a.sym) ? ' · portföyde' : ''}</span></summary>
      ${h.src === 'kap' && h.idx ? `<p class="xs mut" style="margin:10px 0 0">Kaynak: KAP portföy dağılım raporu${DESK ? ` · <a href="#" data-det="${esc(h.idx)}">raporu aç</a>` : ` · <a href="https://www.kap.org.tr/tr/Bildirim/${esc(h.idx)}" target="_blank" rel="noopener">KAP'ta aç</a>`}</p>` : ''}
      <div style="margin-top:12px">${bars(top.slice(0, 15).map(i => [i.name || i.code, i.w]), 1)}
      ${top.length > 15 ? `<p class="xs mut">+${top.length - 15} kalem daha, toplam %${fmt(top.slice(15).reduce((s, i) => s + i.w, 0) * 100, 1)}</p>` : ''}
      ${sw < .97 ? `<p class="xs mut">Ağırlıkların toplamı %${fmt(sw * 100, 1)}; kalan %${fmt((1 - sw) * 100, 1)} "açıklanmayan / diğer" sayıldı.</p>` : ''}
      <div class="grid g3" style="margin-top:14px">${[['Sınıflar', C.lookThrough([{ sym: a.sym, value: 1 }], S.assets).byCat], ['Ülke', C.lookThrough([{ sym: a.sym, value: 1 }], S.assets).byCc]].map(([t, l]) => `<div><h3>${t}</h3>${bars(l, 1)}</div>`).join('')}
      ${ch ? `<div><h3>${dtr(ch.from)} raporuna göre</h3><ul class="why sm">${ch.added.slice(0, 6).map(i => `<li class="up">Girdi: ${esc(i.name || i.code)} %${fmt(i.w * 100, 1)}</li>`).join('')}${ch.removed.slice(0, 6).map(i => `<li class="dn">Çıktı: ${esc(i.name || i.code)} (%${fmt(i.w * 100, 1)} idi)</li>`).join('')}${ch.moved.slice(0, 6).map(i => `<li>${esc(i.name || i.code)} ${i.d > 0 ? '<span class="up">artırıldı</span>' : '<span class="dn">azaltıldı</span>'} ${fpct(i.d, 1).replace('%', '')} puan → %${fmt(i.w * 100, 1)}</li>`).join('')}${!ch.added.length && !ch.removed.length && !ch.moved.length ? '<li>Kayda değer değişiklik yok</li>' : ''}</ul></div>` : '<div><h3>Değişim</h3><p class="sm mut">Önceki ayın raporunu da girersen fon yöneticisinin ne alıp sattığını burada görürsün.</p></div>'}</div></div></details>`;
  }).join('');
  if (!open.length) { body.innerHTML = `<div class="empty">Açık pozisyon yok. Fon alımlarını <a href="#fonlar">Fonlar</a> sekmesinden ya da Excel'den gir, sonra fonların içeriğini aşağıdan ekle.</div>${detail ? '<h2 style="margin-top:28px">Fon içerikleri</h2>' + detail : ''}`; return; }
  const real = lt.rows.filter(r => r.key !== 'DIGER'), top = real[0], conc = real.filter(r => r.w > .10);
  const fx = lt.byCc.filter(([k]) => k !== 'Türkiye' && k !== 'Bilinmiyor').reduce((s, [, v]) => s + v, 0);
  const held = heldFunds.filter(f => C.latestHold(S.assets[f]));
  const ov = held.length > 1 ? `<h2 style="margin-top:28px">Fonlar arası örtüşme</h2><p class="sm mut" style="margin-top:-6px">İki fonun ortak varlıklarındaki küçük ağırlıkların toplamı. %30'un üzeri, iki fonun büyük ölçüde aynı şeyi aldığı anlamına gelir.</p>
    <div class="scroll"><table><thead><tr><th></th>${held.map(f => `<th class="n">${esc(f)}</th>`).join('')}</tr></thead><tbody>${held.map(a => `<tr><td><b>${esc(a)}</b></td>${held.map(b => { if (a === b) return '<td class="n mut">—</td>'; const o = C.overlap(C.latestHold(S.assets[a]), C.latestHold(S.assets[b])); return `<td class="n${o > .3 ? ' dn' : ''}"><b>%${fmt(o * 100, 0)}</b></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  body.innerHTML = `
  <h2 style="font-size:clamp(22px,3vw,30px)">${top ? `En büyük gerçek maruziyetin <span style="background:var(--y);color:var(--yi);padding:0 6px;border-radius:4px">${esc(top.name)}</span>: portföyün %${fmt(top.w * 100, 1)}'i` : 'Gerçek maruziyet'}</h2>
  <p class="sm mut" style="margin-top:-6px">Fon pozisyonlarının içeriği son portföy dağılım raporuna göre senin payın oranında dağıtıldı. İçeriği girilen fonlar portföyün %${fmt(lt.total ? lt.covered / lt.total * 100 : 0, 0)}'i.${(() => { const X = LTX(), ns = Object.values(X.sub).filter(v => v && v.items && v.items.length).length, ne = Object.values(X.etf).filter(v => v && !v.miss && (v.top || []).length).length; return ns + ne ? ` Fon sepeti açılımı: fonların içindeki ${ns ? ns + ' fon kendi raporuna' : ''}${ns && ne ? ', ' : ''}${ne ? ne + ' yabancı ETF en büyük pozisyonlarına ve sektör ağırlıklarına' : ''} göre dağıtıldı.` : ''; })()}${missing.length ? ` İçeriği eksik fonlar: <b>${missing.map(esc).join(', ')}</b>.` : ''}</p>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>Varlık sınıfı (fon içleri dahil)</h3>${bars(lt.byCat, lt.total)}</div>
    <div class="card"><h3>Ülke</h3>${bars(lt.byCc, lt.total)}<p class="note" style="margin:12px 0 0">Portföyün yaklaşık <b>%${fmt(fx / lt.total * 100, 0)}</b>'i yurt dışı ya da dolar bazlı varlıklarda: TL değer kaybettiğinde bu kısım TL karşılığında kazandırır, TL güçlendiğinde kaybettirir.</p></div>
  </div>
  <div style="margin-top:22px">${sectorCard(lt.rows, 'Sektör ve tema (fon içleri dahil)', 'Portföy')}</div>
  ${conc.length ? `<p class="note" style="margin-top:16px">Tek bir varlığa %10'dan fazla maruz kalıyorsun: ${conc.map(r => `<b>${esc(r.name)}</b> %${fmt(r.w * 100, 1)}${Object.keys(r.via).length > 1 ? ` (${Object.keys(r.via).length} fon üzerinden)` : ''}`).join(', ')}. Fon üzerinden gelen kısım da dahil; farklı fonlar alsan da aynı hisseye yoğunlaşmış olabilirsin.</p>` : ''}
  <h2 style="margin-top:28px">Varlık bazında gerçek dağılım</h2>
  <div class="scroll"><table class="stack"><thead><tr><th>Varlık</th><th>Sınıf</th><th class="n">Doğrudan</th><th>Fonlar üzerinden</th><th class="n">Toplam</th><th class="n">Portföy payı</th></tr></thead><tbody>
  ${lt.rows.slice(0, 30).map(r => `<tr${S.assets[r.key] ? ` class="click" data-go="${esc(r.key)}"` : ''}><td><b>${esc(r.name)}</b>${r.key !== 'DIGER' && !r.key.startsWith('N:') && r.key !== String(r.name).toUpperCase() ? ` <span class="xs mut">${esc(r.key)}</span>` : ''}</td><td class="sm">${esc(r.cat)}${r.cc && r.cc !== 'TR' ? ' · ' + esc(C.ULKE[r.cc] || r.cc) : ''}</td>
    <td class="n">${r.direct ? fm(r.direct) : '—'}</td><td class="sm">${r.indirect ? viaTxt(r) : '—'}</td><td class="n"><b>${fm(r.total)}</b></td><td class="n">%${fmt(r.w * 100, 1)}</td></tr>`).join('')}
  </tbody></table></div>${lt.rows.length > 30 ? `<p class="xs mut">İlk 30 kalem gösteriliyor; toplam ${lt.rows.length}.</p>` : ''}
  ${ov}
  ${detail ? '<h2 style="margin-top:28px">Fon içerikleri</h2>' + detail : ''}`;
}
$('#hBtn').addEventListener('click', async () => {
  const fund = $('#hFund').value.trim().toUpperCase(), txt = $('#hTxt').value.trim(), d = $('#hDate').value || today();
  if (!fund || !txt) { $('#hMsg').textContent = 'Fon kodu ve varlık listesi gerekli.'; return; }
  const R = parseBook({ ['Icerik_' + fund]: csvToAoa(txt) }, fund, d), snaps = R.hold[fund];
  if (!snaps || !snaps.length) { $('#hMsg').textContent = 'Liste okunamadı. İlk satır başlık olmalı ve Ad (ya da Kod) ile Ağırlık sütunları bulunmalı.'; return; }
  const x = ensureAsset(fund, 'fon'); x.type = 'fon'; mergeHold(x, snaps); await putAsset(x);
  const n = snaps.reduce((s, h) => s + h.items.length, 0), sw = snaps[snaps.length - 1].items.reduce((s, i) => s + i.w, 0);
  $('#hMsg').textContent = `${fund}: ${n} kalem kaydedildi, ağırlık toplamı %${fmt(sw * 100, 1)}.`; $('#hTxt').value = ''; render();
});

/* ---------------- Veri içe aktarma ---------------- */
const H = {
  fund: ['fon', 'fonkod'], w: ['agirlik', 'agirlikyuzde', 'oran', 'yuzde', 'portfoyorani', 'fondegerineorani', 'fonportfoydegerineorani', 'toplamdegereorani', 'fptdorani', 'weight', 'pay'],
  cc: ['ulke', 'ulkekodu', 'country'], sec: ['sektor', 'sector'],
  date: ['tarih', 'date', 'islemtarihi', 'alistarihi', 'gun'], sym: ['sembol', 'symbol', 'kod', 'hisse', 'varlik', 'fonkodu', 'ticker', 'hissekodu', 'isin', 'isinkodu', 'varlikkodu', 'menkulkiymetkodu'],
  name: ['ad', 'isim', 'name', 'unvan', 'fonadi', 'sirket', 'sirketadi', 'varlikadi', 'menkulkiymet', 'menkulkiymetadi', 'ihracci', 'aciklama'], type: ['tur', 'tip', 'type', 'varlikturu', 'sinif'],
  side: ['islem', 'yon', 'side', 'alsat', 'islemturu', 'islemtipi'], qty: ['adet', 'miktar', 'lot', 'qty', 'quantity', 'nominal'],
  price: ['fiyat', 'price', 'birimfiyat', 'islemfiyati', 'alisfiyati', 'maliyet', 'ortmaliyet', 'ortalamamaliyet', 'birimmaliyet'], fee: ['komisyon', 'fee', 'masraf', 'ucret', 'komisyontutari'],
  open: ['acilis', 'open', 'ac', 'acilisfiyati'], high: ['yuksek', 'high', 'enyuksek'], low: ['dusuk', 'low', 'endusuk'],
  close: ['kapanis', 'close', 'son', 'simdi', 'kapanisfiyati', 'sonfiyat', 'fiyat', 'price', 'adjclose', 'fonfiyati'],
  vol: ['hacim', 'vol', 'volume', 'hacimtl', 'islemhacmi'], last: ['sonfiyat', 'guncelfiyat', 'fiyat', 'last', 'kapanis'],
  shares: ['paysayisi', 'hissesayisi', 'toplampaysayisi', 'sermaye', 'shares', 'odenmissermaye'], period: ['donem', 'period', 'ceyrek', 'bilancodonemi']
};
function headerMap(row) {
  const m = {}, n = row.map(C.norm);
  for (const [k, al] of Object.entries(H)) { for (const a of al) { const i = n.indexOf(a); if (i > -1 && !Object.values(m).includes(i)) { m[k] = i; break; } } }
  for (const [k, al] of Object.entries(C.FIN_ALIAS)) { for (const a of al) { const i = n.indexOf(a); if (i > -1) { m['f_' + k] = i; break; } } }
  // Esnek eşleşme: "Fon Toplam Değerine Oranı (%)" → oran, "Türü" → tur
  const used = new Set(Object.values(m));
  for (const [k, al] of Object.entries(H)) {
    if (m[k] != null) continue;
    for (const a of al) {
      const i = n.findIndex((h, j) => h && !used.has(j) && (a.length >= 4 ? h.includes(a) : h.startsWith(a) && h.length <= a.length + 2));
      if (i > -1) { m[k] = i; used.add(i); break; }
    }
  }
  return m;
}
function findHeader(aoa) {
  let best = { i: -1, m: {}, c: 0 };
  for (let i = 0; i < Math.min(12, aoa.length); i++) { const m = headerMap(aoa[i] || []), c = Object.keys(m).length; if (c > best.c) best = { i, m, c }; }
  return best.c >= 2 ? best : null;
}
const NOTFIN = /^(mali|malitablolar|bilanco|financials|fin)/;
function parseBook(sheets, fallbackSym, fallbackDate) {
  const R = { txns: [], assets: {}, prices: {}, fin: {}, hold: {}, warn: [] }, HG = {};
  const A = sym => R.assets[sym] || (R.assets[sym] = {});
  for (const [name, aoa] of Object.entries(sheets)) {
    const nn = C.norm(name), rows = aoa.filter(r => r && r.some(v => v !== '' && v != null));
    if (!rows.length) continue;
    // Geniş mali tablo: satırlar kalem, sütunlar dönem
    const wideRow = rows.slice(0, 12).findIndex(r => r.slice(1).filter(v => v !== '' && C.parsePeriod(v)).length >= 2);
    if (wideRow > -1 && rows.some(r => Object.values(C.FIN_ALIAS).some(al => al.includes(C.norm(r[0]))))) {
      const sym = (String(name).replace(/mali|bilan[cç]o|tablo(lar)?|financials|[_\-\s]/gi, '').toUpperCase()) || fallbackSym;
      if (!sym) { R.warn.push(`"${name}" sayfası geniş formatta mali tablo; sembol bulunamadı (sayfa adını Mali_THYAO yap).`); continue; }
      const hdr = rows[wideRow], cols = hdr.map((v, i) => ({ i, p: C.parsePeriod(v) })).filter(x => x.p && x.i > 0);
      const per = cols.map(c => ({ y: c.p.y, m: c.p.m }));
      for (const r of rows.slice(wideRow + 1)) {
        const nk = C.norm(r[0]); const key = Object.entries(C.FIN_ALIAS).find(([, al]) => al.includes(nk))?.[0]; if (!key) continue;
        cols.forEach((c, j) => { const v = C.num(r[c.i]); if (isFinite(v) && per[j][key] == null) per[j][key] = v; });
      }
      (R.fin[sym] = R.fin[sym] || []).push(...per.filter(p => Object.keys(p).length > 2)); A(sym); continue;
    }
    const h = findHeader(rows); if (!h) { if (!/^(okubeni|readme|aciklama)/.test(nn)) R.warn.push(`"${name}" sayfasında tanınan başlık yok, atlandı.`); continue; }
    const m = h.m, body = rows.slice(h.i + 1), g = (r, k) => m[k] != null ? r[m[k]] : undefined;
    const isHold = /^(fonicerik|icerik|portfoydagilim|dagilim|holdings)/.test(nn) || (m.w != null && (m.name != null || m.sym != null) && m.qty == null && m.side == null && m.close == null && m.period == null);
    if (isHold) {
      const fromName = String(name).replace(/fon[_\-\s]*i[cç]eri[gğ]i?|i[cç]erik|portf[oö]y[_\-\s]*da[gğ][iı]l[iı]m[iı]?|da[gğ][iı]l[iı]m|holdings|[_\-\s]/gi, '').toUpperCase();
      const ds = C.parseDates(body.map(r => g(r, 'date'))); let n0 = Object.keys(HG).length;
      body.forEach((r, i) => {
        const fund = String(g(r, 'fund') || fromName || fallbackSym || '').trim().toUpperCase();
        const code = String(g(r, 'sym') ?? '').trim(), nm = String(g(r, 'name') ?? '').trim(), w = C.num(g(r, 'w'));
        if (!fund || (!code && !nm) || !isFinite(w) || /^(toplam|total|genel toplam)/i.test(nm || code)) return;
        const d = ds[i] || fallbackDate || today(), k = fund + '|' + d;
        const it = { w }; if (code) it.code = code; if (nm) it.name = nm;
        if (g(r, 'type')) it.t = String(g(r, 'type')).trim(); if (g(r, 'cc')) it.cc = String(g(r, 'cc')).trim(); if (g(r, 'sec')) it.sec = String(g(r, 'sec')).trim();
        (HG[k] = HG[k] || { fund, date: d, items: [] }).items.push(it);
      });
      if (Object.keys(HG).length === n0) R.warn.push(`"${name}" fon içeriği gibi görünüyor ama satır okunamadı (Fon sütunu ekle ya da sayfa adını Icerik_AFT yap; Ağırlık sütunu gerekli).`);
      continue;
    }
    const kind = /^(islem|transactions|trades|alimsatim)/.test(nn) ? 'tx' : /^(varlik|assets|semboller)/.test(nn) ? 'as' : /^(fiyat|prices|kapanis)/.test(nn) ? 'px' : NOTFIN.test(nn) ? 'fin'
      : (m.side != null && m.qty != null) ? 'tx' : (m.period != null && Object.keys(m).some(k => k.startsWith('f_'))) ? 'fin' : (m.date != null && (m.close != null || (m.price != null && m.qty == null))) ? 'px1' : 'as';
    if (kind === 'tx') {
      const ds = C.parseDates(body.map(r => g(r, 'date')));
      body.forEach((r, i) => {
        const sym = String(g(r, 'sym') || '').trim().toUpperCase(), sd = C.norm(g(r, 'side')), qty = Math.abs(C.num(g(r, 'qty'))), price = C.num(g(r, 'price'));
        const side = /^(al|alis|buy|b|a|alim)$/.test(sd) ? 'AL' : /^(sat|satis|sell|s)$/.test(sd) ? 'SAT' : (C.num(g(r, 'qty')) < 0 ? 'SAT' : m.side == null ? 'AL' : null);
        if (!sym || !side || !(qty > 0) || !(price > 0) || !ds[i]) { R.warn.push(`${name} satır ${h.i + i + 2}: eksik veya hatalı alan, atlandı.`); return; }
        R.txns.push({ sym, side, d: ds[i], qty, price, fee: C.num(g(r, 'fee')) || 0 });
        const as = A(sym); if (g(r, 'type') && !as.type) as.type = normType(g(r, 'type'), sym);
      });
    } else if (kind === 'as') {
      body.forEach(r => {
        const sym = String(g(r, 'sym') || '').trim().toUpperCase(); if (!sym) return; const as = A(sym);
        if (g(r, 'name')) as.name = String(g(r, 'name')).trim(); if (g(r, 'type')) as.type = normType(g(r, 'type'), sym);
        const l = C.num(m.last != null ? g(r, 'last') : g(r, 'close')); if (l > 0) as.last = l; const s = C.num(g(r, 'shares')); if (s > 0) as.shares = s;
        const q = Math.abs(C.num(g(r, 'qty'))), pr = C.num(g(r, 'price'));
        if (q > 0 && pr > 0) R.txns.push({ sym, side: 'AL', d: C.toISO(g(r, 'date')) || today(), qty: q, price: pr, fee: C.num(g(r, 'fee')) || 0 });
      });
    } else if (kind === 'px' || kind === 'px1') {
      const ds = C.parseDates(body.map(r => g(r, 'date')));
      body.forEach((r, i) => {
        const sym = kind === 'px' ? String(g(r, 'sym') || fallbackSym || '').trim().toUpperCase() : (m.sym != null && g(r, 'sym') ? String(g(r, 'sym')).trim().toUpperCase() : (fallbackSym || String(name).trim().toUpperCase()));
        const c = C.num(m.close != null ? g(r, 'close') : g(r, 'price')); if (!sym || !ds[i] || !(c > 0)) return;
        const o = C.num(g(r, 'open')), hi = C.num(g(r, 'high')), lo = C.num(g(r, 'low')), v = C.num(g(r, 'vol'));
        (R.prices[sym] = R.prices[sym] || []).push([ds[i], o > 0 ? o : c, hi > 0 ? Math.max(hi, c) : c, lo > 0 ? Math.min(lo, c) : c, c, isFinite(v) ? v : 0]); A(sym);
      });
    } else if (kind === 'fin') {
      body.forEach(r => {
        const p = C.parsePeriod(g(r, 'period')); const sym = String(g(r, 'sym') || fallbackSym || '').trim().toUpperCase(); if (!p || !sym) return;
        const row = { y: p.y, m: p.m }; for (const [k] of C.FIN) { const v = C.num(m['f_' + k] != null ? r[m['f_' + k]] : undefined); if (isFinite(v)) row[k] = v; }
        (R.fin[sym] = R.fin[sym] || []).push(row); A(sym);
      });
    }
  }
  for (const g of Object.values(HG)) { (R.hold[g.fund] = R.hold[g.fund] || []).push({ date: g.date, items: C.normWeights(g.items) }); const as = A(g.fund); as.type = 'fon'; }
  return R;
}
function mergeHold(a, snaps) {
  const m = new Map((a.hold || []).map(h => [h.date, h]));
  for (const h of snaps) m.set(h.date, h);
  a.hold = [...m.values()].sort((x, y) => x.date.localeCompare(y.date)).slice(-12);
}
function csvToAoa(text) {
  const first = text.split(/\r?\n/)[0] || ''; const cnt = ch => first.split(ch).length - 1;
  const sep = cnt('\t') >= Math.max(cnt(';'), cnt(',')) && cnt('\t') > 0 ? '\t' : cnt(';') > cnt(',') ? ';' : ',';
  const out = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out.map(r => r.map(v => v.trim()));
}
let pending = null;
async function readFile(file) {
  const base = file.name.replace(/\.[^.]+$/, ''), isCsv = /\.(csv|txt)$/i.test(file.name);
  let sheets = {};
  if (isCsv) sheets[base] = csvToAoa(await file.text());
  else {
    if (typeof XLSX === 'undefined') { $('#impPrev').innerHTML = '<p class="note">Excel okuyucu yüklenemedi. Dosyayı CSV olarak kaydedip tekrar dene.</p>'; return; }
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    for (const n of wb.SheetNames) sheets[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' });
  }
  const single = Object.keys(sheets).length === 1 ? base.split(/[\s_(-]/)[0].toUpperCase() : null;
  pending = parseBook(sheets, single);
  const P = pending, pxN = Object.values(P.prices).reduce((s, a) => s + a.length, 0), finN = Object.values(P.fin).reduce((s, a) => s + a.length, 0);
  const newSyms = Object.keys(P.assets).filter(s => !S.assets[s]);
  $('#impPrev').innerHTML = `<div class="note"><b>${esc(file.name)}</b> okundu:<br>${P.txns.length} işlem · ${Object.keys(P.assets).length} varlık (${newSyms.length} yeni) · ${Object.keys(P.prices).length} varlık için ${pxN} günlük fiyat · ${finN} mali dönem · ${Object.keys(P.hold).length} fon için içerik raporu
    ${newSyms.length ? `<br><span class="xs">Yeni: ${newSyms.slice(0, 20).map(s => `${esc(s)} (${TYPES[P.assets[s].type || guessType(s)]})`).join(', ')}${newSyms.length > 20 ? '…' : ''}</span>` : ''}
    ${P.warn.length ? `<details style="margin-top:6px"><summary class="xs">${P.warn.length} uyarı</summary><ul class="xs">${P.warn.slice(0, 40).map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}</div>
    <div class="row" style="margin-top:10px"><button id="impGo"${P.txns.length + Object.keys(P.assets).length + Object.keys(P.hold).length ? '' : ' disabled'}>İçe aktar</button><span class="xs mut">Aynı tarih, sembol, adet ve fiyattaki işlemler tekrar eklenmez.</span></div>`;
  $('#impGo')?.addEventListener('click', applyImport);
}
async function applyImport() {
  const P = pending; if (!P) return; pending = null; $('#impPrev').innerHTML = '<p class="sm mut">Kaydediliyor…</p>';
  const syms = new Set([...Object.keys(P.assets), ...Object.keys(P.prices), ...Object.keys(P.fin), ...Object.keys(P.hold), ...P.txns.map(t => t.sym)]);
  for (const sym of syms) {
    const x = ensureAsset(sym), info = P.assets[sym] || {};
    if (info.type) x.type = info.type; if (info.name) x.name = info.name; if (info.shares) x.shares = info.shares;
    if (info.last) { x.last = info.last; x.lastDate = today(); }
    if (P.prices[sym]) mergePx(x, P.prices[sym]);
    if (P.hold[sym]) mergeHold(x, P.hold[sym]);
    if (P.fin[sym]) { const m = new Map((x.fin || []).map(f => [C.pkey(f), f])); for (const f of P.fin[sym]) m.set(C.pkey(f), { ...(m.get(C.pkey(f)) || {}), ...f }); x.fin = [...m.values()]; }
    if (x.last == null) { const t = P.txns.filter(t => t.sym === sym).sort((a, b) => b.d.localeCompare(a.d))[0]; if (t) { x.last = t.price; x.lastDate = t.d; } }
    await putAsset(x);
  }
  const key = t => [t.d, t.sym, t.side, +t.qty, +t.price].join('|'), have = new Set(Object.values(S.txns).map(key)); let added = 0;
  for (const t of P.txns) { if (have.has(key(t))) continue; have.add(key(t)); await putTx({ id: newId(), ...t }); added++; }
  $('#impPrev').innerHTML = `<p class="note">${syms.size} varlık güncellendi, ${added} yeni işlem eklendi. <a href="#ana">Ana sayfaya git</a></p>`; render();
}
async function quickImport(file) {
  const msg = $('#tefasMsg'); msg.className = 'sm'; msg.textContent = 'Okunuyor…';
  try {
    await readFile(file); const P = pending;
    if (!P) { msg.textContent = 'Dosya okunamadı.'; return; }
    const n = Object.values(P.prices).reduce((s, a) => s + a.length, 0);
    if (!n) { pending = null; msg.className = 'sm dn'; msg.textContent = "Dosyada fiyat bulunamadı. TEFAS Tarihsel Veriler sayfasındaki \"Excel'e Aktar\" çıktısını kullan."; return; }
    const funds = Object.keys(P.prices); await applyImport();
    msg.className = 'sm up'; msg.textContent = `${funds.length} fon için ${n} günlük fiyat eklendi: ${funds.slice(0, 12).join(', ')}${funds.length > 12 ? '…' : ''}`;
  } catch (e) { msg.className = 'sm dn'; msg.textContent = 'Dosya okunamadı: ' + (e.message || e); }
}
$('#tefasFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) quickImport(f); e.target.value = ''; });
{ const td = $('#tefasDrop');
  ['dragover', 'dragenter'].forEach(ev => td.addEventListener(ev, e => { e.preventDefault(); td.classList.add('on'); }));
  ['dragleave', 'drop'].forEach(ev => td.addEventListener(ev, e => { e.preventDefault(); td.classList.remove('on'); }));
  td.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) quickImport(f); }); }
$('#file').addEventListener('change', e => { const f = e.target.files[0]; if (f) readFile(f).catch(err => { $('#impPrev').innerHTML = `<p class="note">Dosya okunamadı: ${esc(err.message || err)}</p>`; }); });
const drop = $('#drop');
['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('on'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('on'); }));
drop.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) readFile(f).catch(err => { $('#impPrev').innerHTML = `<p class="note">Dosya okunamadı: ${esc(err.message || err)}</p>`; }); });

$('#pBtn').addEventListener('click', async () => {
  const sym = $('#pSym').value.trim().toUpperCase(), txt = $('#pTxt').value.trim();
  if (!sym || !txt) { $('#pMsg').textContent = 'Sembol ve veri gerekli.'; return; }
  const R = parseBook({ [sym]: csvToAoa(txt) }, sym), rows = R.prices[sym] || [];
  if (!rows.length) { $('#pMsg').textContent = 'Tarih ve kapanış sütunu bulunamadı. İlk satır başlık olmalı.'; return; }
  const x = ensureAsset(sym, $('#pType').value); mergePx(x, rows); await putAsset(x);
  $('#pMsg').textContent = `${rows.length} gün eklendi; toplam ${x.px.length} gün.`; $('#pTxt').value = ''; render();
});
$('#qBtn').addEventListener('click', async () => {
  let n = 0, bad = [];
  for (const line of $('#qTxt').value.split(/\n/)) {
    const m = line.trim().match(/^(\S+)[\s;:=\t]+(.+)$/); if (!m) { if (line.trim()) bad.push(line.trim()); continue; }
    const sym = m[1].toUpperCase(), v = C.num(m[2]); if (!(v > 0)) { bad.push(line.trim()); continue; }
    const x = ensureAsset(sym), d = today(); x.last = v; x.lastDate = d;
    if (x.px.length && x.px[x.px.length - 1][0] <= d) mergePx(x, [[d, v, v, v, v, 0]]);
    await putAsset(x); n++;
  }
  $('#qMsg').textContent = `${n} fiyat güncellendi.` + (bad.length ? ` Okunamayan: ${bad.slice(0, 3).join(', ')}` : ''); if (n) $('#qTxt').value = ''; render();
});
// PC ↔ telefon eşitlemesi (Dropbox) kartı
var syMsg = '', syBusy = false;
async function rSync(force) {
  if (!DESK || !window.pusula.syncStatus) return; let box = $('#syncBox');
  // Kod girilirken (kutuda yazı varsa ya da odaktaysa) kartı yeniden çizme: yapıştırılan kod silinmesin
  const ci = $('#syCode'); if (!force && ci && (ci.value || document.activeElement === ci || syBusy)) return;
  if (!box) { const dc = $('#deskCard'); if (!dc) return; box = document.createElement('div'); box.className = 'card'; box.id = 'syncBox'; box.style.marginBottom = '18px'; dc.before(box); }
  const st = await window.pusula.syncStatus(), other = ANDROID ? 'bilgisayardaki' : 'telefondaki';
  box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h3 style="margin:0">PC ↔ telefon eşitlemesi</h3>${st.connected ? '<span class="sm up"><b>Bağlı · Dropbox</b></span>' : '<span class="sm mut">Bağlı değil</span>'}</div>
    <p class="sm mut" style="margin:6px 0 10px">İşlemlerin, takip listen, temettüler, alarmlar, notların ve ayarların Dropbox'taki uygulama klasörün (Uygulamalar › YatirimPusulasi-ME) üzerinden ${other} uygulamayla eşitlenir. Fiyat ve mali tablo gibi piyasa verilerini her cihaz kendisi çeker. Aynı kaydı iki cihazda değiştirirsen en son değiştirilen geçerli olur.</p>
    ${st.connected ? `<div class="lv" style="margin-bottom:10px"><span>Son eşitleme</span><span>${st.last ? new Date(st.last).toLocaleString('tr-TR') : 'henüz yok'}</span>${st.err ? `<span>Son hata</span><span class="dn sm">${esc(st.err)}</span>` : ''}</div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="sm" id="syNow">Şimdi eşitle</button><button type="button" class="ghost sm" id="syOff">Bağlantıyı kes</button></div>`
    : `<ol class="sm" style="margin:0 0 10px;padding-left:20px"><li><b>Dropbox ile bağlan</b>a dokun; açılan sayfada Gmail hesabınla gir ve <b>İzin ver</b> de.</li><li>Dropbox'un gösterdiği kodu kopyala, aşağıya yapıştırıp <b>Bağla</b> de.</li></ol>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><button type="button" class="sm" id="syAuth">Dropbox ile bağlan</button><input id="syCode" placeholder="Dropbox kodunu buraya yapıştır" style="max-width:280px" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="ghost sm" id="syGo">Bağla</button></div>`}<p class="sm" id="syMsg" style="margin:8px 0 0">${syMsg}</p>`;
}
document.addEventListener('click', async e => {
  if (!DESK || !window.pusula.syncStatus) return; const t = e.target;
  const setM = (h) => { syMsg = h; const m = $('#syMsg'); if (m) m.innerHTML = h; };
  if (t.closest('#syAuth')) { await window.pusula.syncAuth(); setM('<span class="mut">Dropbox sayfası açıldı. <b>İzin ver</b> dedikten sonra çıkan kodu kopyala, yukarıdaki kutuya yapıştır ve <b>Bağla</b>\'ya bas. Bu düğmeye yeniden basarsan önceki kod geçersiz olur.</span>'); return; }
  if (t.closest('#syGo')) {
    const c = ($('#syCode').value || '').replace(/\s+/g, ''); if (c.length < 10) { setM('<span class="dn">Önce Dropbox\'un verdiği kodu kutuya yapıştır.</span>'); return; }
    const b = t.closest('#syGo'); b.disabled = true; b.textContent = 'Bağlanıyor…'; syBusy = true; setM('<span class="mut">Dropbox\'a bağlanılıyor ve ilk eşitleme yapılıyor…</span>');
    let r; try { r = await window.pusula.syncConnect(c); } catch (err) { r = { err: String(err.message || err) }; } syBusy = false;
    if (r && r.err) { const m = /invalid_grant|code.*(expired|doesn't exist|invalid)|verifier/i.test(r.err) ? 'Kod geçersiz ya da süresi dolmuş. <b>Dropbox ile bağlan</b>\'a bir kez daha bas, yeni kodu yapıştır.' : esc(r.err); setM(`<span class="dn">Bağlanamadı: ${m}</span>`); b.disabled = false; b.textContent = 'Bağla'; return; }
    setM(`<span class="up">Bağlandı${r && (r.down || r.up) ? ` ve eşitlendi${r.added ? ` · ${r.added} yeni varlık` : ''}` : ''}.</span>`); const ci = $('#syCode'); if (ci) ci.value = ''; rSync(true); return;
  }
  if (t.closest('#syNow')) { const b = t.closest('#syNow'); b.disabled = true; b.textContent = 'Eşitleniyor…'; const r = await window.pusula.syncNow(); syMsg = r && r.err ? `<span class="dn">Eşitlenemedi: ${esc(r.err)}</span>` : `<span class="up">Eşitlendi · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</span>`; toast(r && r.err ? 'Eşitlenemedi: ' + r.err : r && (r.down || r.up) ? `Eşitlendi: ${r.down ? 'bu cihaz güncellendi' : ''}${r.down && r.up ? ', ' : ''}${r.up ? 'değişiklikler gönderildi' : ''}${r.conflicts ? ` · ${r.conflicts} kayıtta son değişiklik seçildi` : ''}.` : 'Her şey güncel.'); rSync(); return; }
  if (t.closest('#syOff')) { if (!confirm('Dropbox bağlantısı kesilsin mi? Verilerin bu cihazda kalır; Dropbox\'taki eşitleme dosyası silinmez.')) return; await window.pusula.syncDisconnect(); toast('Bağlantı kesildi.'); rSync(); }
});
if (window.pusula && window.pusula.onSync) window.pusula.onSync(r => { if (r && (r.down || r.added)) nbAdd({ title: 'Eşitleme', body: `${ANDROID ? 'Bilgisayardan' : 'Telefondan'} gelen değişiklikler alındı${r.added ? ` · ${r.added} yeni varlık` : ''}.` }); if (r && (r.down || r.added)) toast(`${ANDROID ? 'Bilgisayardan' : 'Telefondan'} gelen değişiklikler eşitlendi${r.added ? ` · ${r.added} yeni varlık` : ''}.`); if (view === 'veri') rSync(); });
function rVeri() {
  rSync();
  try { rHealth(); } catch (e) { console.error(e); } rEvds();
  if (DESK && window.pusula.mobileStatus) window.pusula.mobileStatus().then(st => { if (st && (st.at || st.err)) mobLast = st; rMob(); }).catch(() => { });
  if (DESK) try { rBk(); } catch (e) { }
  if (DESK) { const lr = S.settings.lastRefresh; $('#deskErr').innerHTML = lr ? `<b>Son güncelleme:</b> ${esc(new Date(lr.at).toLocaleString('tr-TR'))}${(lr.updated || []).length ? ` · güncellenen: ${lr.updated.map(esc).join(', ')}` : ''}${(lr.errors || []).length ? `<ul class="dn" style="margin:6px 0 0;padding-left:18px">${lr.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}` : 'Henüz güncelleme yapılmadı.'; }
  $('#rf').value = S.settings.rf || ''; $('#infl').value = S.settings.infl || ''; if ($('#wSet')) { $('#wSet').hidden = !ANDROID; $('#wTutar').checked = S.settings.wTutar !== false; }
  if (document.activeElement !== $('#cpiTxt')) $('#cpiTxt').value = C.cpiMonths(S.cpi).map(m => `${m} ${fmt(S.cpi[m], 2)}`).join('\n');
}
$('#cpiBtn').addEventListener('click', async () => {
  const o = {}, bad = [];
  for (const line of $('#cpiTxt').value.split(/\n/)) {
    const t = line.trim(); if (!t) continue;
    const m = t.match(/^(\d{4})[-./](\d{1,2})[\s;:=\t]+(-?[\d.,]+)/) || t.match(/^(\d{1,2})[-./](\d{4})[\s;:=\t]+(-?[\d.,]+)/);
    if (!m) { bad.push(t); continue; }
    const [y, mo] = m[1].length === 4 ? [m[1], m[2]] : [m[2], m[1]], v = C.num(m[3]);
    if (+mo < 1 || +mo > 12 || !isFinite(v)) { bad.push(t); continue; }
    o[`${y}-${String(mo).padStart(2, '0')}`] = v;
  }
  if (!Object.keys(o).length) { $('#cpiMsg').textContent = 'Okunabilir satır yok. Biçim: 2026-10 2,58'; return; }
  S.cpi = o; cache = new WeakMap(); await putCpi(); $('#cpiMsg').textContent = `${Object.keys(o).length} ay kaydedildi.` + (bad.length ? ` Okunamayan: ${bad.slice(0, 3).join(', ')}` : ''); render();
});
['rf', 'infl'].forEach(k => $('#' + k).addEventListener('change', e => { S.settings[k] = e.target.value.trim(); cache = new WeakMap(); putSettings(); toast('Ayar kaydedildi.'); }));
$('#bkCopy').addEventListener('click', async () => {
  const j = JSON.stringify({ v: 1, assets: S.assets, txns: S.txns, settings: S.settings, cpi: S.cpi });
  try { await navigator.clipboard.writeText(j); toast('Yedek panoya kopyalandı.'); } catch (e) { $('#bkTxt').value = j; $('#bkTxt').select(); toast('Kutudaki metni kopyalayıp sakla.'); }
});
$('#bkLoad').addEventListener('click', async () => {
  let j; try { j = JSON.parse($('#bkTxt').value); } catch (e) { toast('Geçerli bir yedek değil.'); return; }
  for (const a of Object.values(j.assets || {})) if (a && a.sym) await putAsset(a);
  for (const t of Object.values(j.txns || {})) if (t && t.id) await putTx(t);
  if (j.settings) { S.settings = { ...S.settings, ...j.settings }; await putSettings(); }
  if (j.cpi) { S.cpi = j.cpi; await putCpi(); }
  $('#bkTxt').value = ''; toast('Yedek yüklendi.'); render();
});
$('#wipe').addEventListener('click', async e => {
  const b = e.target; if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Eminim, hepsini sil'; b.classList.add('dn'); $('#wipeMsg').textContent = 'Geri alınamaz. Önce yedek kopyalaman önerilir.'; return; }
  for (const s of Object.keys(S.assets)) await delAsset(s); for (const id of Object.keys(S.txns)) await delTx(id);
  delete b.dataset.arm; b.textContent = 'Tüm veriyi sil'; $('#wipeMsg').textContent = 'Silindi.'; render();
});


/* ---------------- Masaüstü ---------------- */
if (DESK) {
  const btn = $('#refBtn'), msg = $('#refMsg'); btn.hidden = false; $('#deskCard').hidden = false;
  if (ANDROID && !$('#liteMob')) { const l = document.createElement('label'); l.className = 'row'; l.style.cssText = 'font-weight:600;gap:10px;margin-top:10px'; l.innerHTML = '<input type="checkbox" id="liteMob" style="width:20px;min-height:20px"> Mobil veride ağır verileri (mali tablolar, fon raporları, fırsat radarı) Wi-Fi\'a ertele'; $('#deskCard h3').after(l); const l2 = document.createElement('div'); l2.innerHTML = '<label class="row" style="font-weight:600;gap:10px;margin-top:8px"><input type="checkbox" id="dailyOn" style="width:20px;min-height:20px"> Akşam 19:30 günlük özet bildirimi</label><label class="row" style="font-weight:600;gap:10px;margin-top:8px"><input type="checkbox" id="kapOn" style="width:20px;min-height:20px"> Portföy ve takip listemdeki hisselerin önemli KAP bildirimleri</label><div class="row" style="gap:8px;margin-top:8px"><button type="button" class="ghost sm" id="bgTry">Bildirimleri dene</button><span class="xs mut">Bildirimler uygulama kapalıyken de yaklaşık 15 dakikada bir kontrol edilir. Fiyat alarmlarını varlıkların analiz sayfasından kurarsın.</span></div>'; l.after(l2);
    const d1 = $('#dailyOn'), k1 = $('#kapOn'); d1.checked = S.settings.dailySum !== false; k1.checked = S.settings.newsNotif !== 0;
    d1.addEventListener('change', async () => { S.settings.dailySum = d1.checked; await putSettings(); if (d1.checked) window.pusula.bgPerm(); bgSync(true); });
    k1.addEventListener('change', async () => { S.settings.newsNotif = k1.checked ? 1 : 0; await putSettings(); if (k1.checked) window.pusula.bgPerm(); bgSync(true); });
    $('#bgTry').addEventListener('click', async () => { await window.pusula.bgPerm(); await bgSync(true); const r = await window.pusula.bgTest(); toast(r === true ? 'Deneme gönderildi: birkaç saniye içinde bildirim gelmeli.' : 'Arka plan görevi çalışmadı: ' + r); });
    const cb = $('#liteMob'); cb.checked = S.settings.liteMobile !== false; cb.addEventListener('change', () => { S.settings.liteMobile = cb.checked; putSettings(); toast(cb.checked ? 'Mobil veride yalnız fiyat, haber ve makro güncellenecek.' : 'Mobil veride de tam güncelleme yapılacak.'); }); }
  if (ANDROID) { const c = $('#deskCard'); c.querySelector('h3').textContent = 'Telefon uygulaması'; const p = c.querySelector('h3 + p'); if (p) p.textContent = 'Portföy verilerin yalnızca bu telefonda saklanır ve her gün telefonda yedeklenir. Fiyatlar, fon içerikleri, haberler ve mali tablolar doğrudan kaynaklardan çekilir. Bilgisayardaki yedeğini aşağıdan içe aktarabilirsin.'; }
  const fmtT = iso => { const d = new Date(iso); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  window.deskStatus = () => { const lr = S.settings.lastRefresh; if (!lr) return [`${HERE} · henüz güncellenmedi`, 'warn']; const n = (lr.errors || []).length; return [`${HERE} · güncelleme ${fmtT(lr.at)}${lr.lite ? ' · mobil veri: ağır veriler Wi-Fi\'da' : ''}${n ? ` · ${n} uyarı` : ''}`, n ? 'warn' : 'ok']; };
  const busy = on => { btn.disabled = on; const tx = btn.querySelector('.rft'); if (tx) tx.textContent = on ? 'Güncelleniyor…' : 'Verileri güncelle'; else btn.textContent = on ? 'Güncelleniyor…' : 'Verileri güncelle'; btn.classList.toggle('spin', on); if (!on) msg.textContent = ''; };
  btn.addEventListener('click', async () => { busy(true); try { await pRefresh(); } catch (e) { toast('Güncelleme başarısız: ' + (e.message || e)); } busy(false); });
  window.pusula.onRefresh(s => { busy(!!s.running); if (s.running && s.msg) msg.textContent = s.msg; });
  window.pusula.loginItem(null).then(v => { $('#deskLogin').checked = !!v; }).catch(() => { });
  $('#deskLogin').addEventListener('change', e => window.pusula.loginItem(e.target.checked).then(v => toast(v ? 'Program Windows açılışında arka planda başlayacak.' : 'Otomatik başlatma kapatıldı.')));
  $('#deskFolder').addEventListener('click', () => window.pusula.openFolder());
  window.pusula.version().then(v => { $('#deskVer').textContent = 'Sürüm ' + v; }).catch(() => { });
  let prev = null;
  window.checkSignals = () => {
    try {
      const held = C.positions(TX()).filter(p => p.qty > 0).map(p => p.sym), cur = {};
      for (const s of held) { const a = S.assets[s], c = a && sig(a).comb; if (c) cur[s] = c.label; }
      if (prev) for (const [s, l] of Object.entries(cur)) if (prev[s] && prev[s] !== l) pushNotif(`${s}: ${l}`, `Sinyal ${prev[s]} → ${l} olarak değişti.`);
      prev = cur;
      checkAlarms(); checkNews(); queueMobile(); clearTimeout(estT); estT = setTimeout(() => fundEstAll(), 15000);
    } catch (e) { console.error(e); }
  };
}
/* ---------------- Başlangıç ---------------- */
const hadLocal = DESK ? false : loadLocal();
setSt(DESK ? 'Yükleniyor…' : 'Bu tarayıcıda saklanıyor', DESK ? '' : 'warn');
/* ================= BES (bireysel emeklilik): portföyden ayrı; arada bir girilen dökümler + TEFAS fiyatlarıyla tahmini bugünkü değer ================= */
// Saklama: S.settings.bes = { hes: { id: { ad, basla, dogum, aylik, kayit: { id: { d, kp, bv, dkv, dag: {KOD: %}, dkFon } } } } } (eşitlenir; yedeğe girer)
let BPX = (() => { try { return JSON.parse(localStorage.getItem('besFiyat') || 'null') || { at: 0, data: {} }; } catch (e) { return { at: 0, data: {} }; } })(), besBusy = false, besEdit = null, besFormK = null;
const besHes = () => (S.settings.bes && S.settings.bes.hes) || {};
const besList = () => Object.entries(besHes()).map(([id, h]) => ({ id, ...h })).sort((a, b) => (a.basla || '').localeCompare(b.basla || ''));
const besKayit = h => Object.entries(h.kayit || {}).map(([id, k]) => ({ id, ...k })).sort((a, b) => a.d.localeCompare(b.d));
const besCodes = () => [...new Set(besList().flatMap(h => { const K = besKayit(h), l = K[K.length - 1]; return l ? [...Object.keys(l.hold || l.dag || {}), l.dkFon].filter(Boolean) : []; }))];
const besCat = k => { const r = fonRows().find(x => x.kod === k); return r ? { ad: r.ad, emk: r.tip === 'EMK' } : null; };
const besName = k => (besCat(k) || {}).ad || (BPX.data[k] && BPX.data[k].name) || '';
async function besPrices(force) {
  const codes = besCodes(); if (!codes.length || besBusy || !DESK || !window.pusula.fundPrices) return;
  const miss = codes.filter(k => !BPX.data[k] || !BPX.data[k].px); if (!force && Date.now() - BPX.at < (miss.length ? 15 * 60e3 : 12 * 3600e3)) return;
  besBusy = true; try { const r = await window.pusula.fundPrices(codes); for (const [k, v] of Object.entries(r || {})) if (v && v.px && v.px.length) BPX.data[k] = { px: v.px, name: v.name }; else if (v && v.err) BPX.data[k] = { ...(BPX.data[k] || {}), err: v.err };
    BPX.at = Date.now(); try { localStorage.setItem('besFiyat', JSON.stringify(BPX)); } catch (e) { } } catch (e) { } besBusy = false; if (view === 'bes') rBes(); else if (view === 'varliklar') rAnaBes(); else if (view === 'ana') { try { widgetKey = ''; widgetPush(portfolio()); } catch (e) { } }
}
const BES_COL = ['#c99a1e', '#2f6bd8', '#1f8a87', '#e8862a', '#8a5cc2', '#c2410c', '#0f766e', '#be185d'], BES_DKCOL = '#64748b';
const besShort = k => { const n = besName(k); if (!n) return ''; const t = n.replace(/^.*?(EMEKLİLİK|HAYAT)[^A-ZÇĞİÖŞÜ]*A\.Ş\.\s*/i, '').replace(/\s*(EMEKLİLİK\s+)?YATIRIM\s+FONU\s*$/i, '').replace(/\s+FON\s+SEPETİ/i, ' fon sepeti').trim(); return t.toLocaleLowerCase('tr-TR').replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toLocaleUpperCase('tr-TR')); };
const besPx = () => { const o = {}; for (const [k, v] of Object.entries(BPX.data)) if (v && v.px && v.px.length) o[k] = v.px; return o; };
const besMonth = () => today().slice(0, 7);
// Bir sözleşmenin güncel durumu: fon dökümü (pay adetleri) varsa besState, yoksa eski yüzde/tutar dökümünden besEstimate
function besCalc(h) {
  const K = besKayit(h), last = K[K.length - 1], v = C.besVesting(h.basla, +h.dogum || null, today()), px = besPx();
  if (!last) return { K, last: null, v, px };
  const age = Math.round((Date.parse(today()) - Date.parse(last.d)) / 864e5);
  const st = last.hold ? C.besState(h, px, today()) : null;
  if (st) return { K, last, v, px, st, e: st, age };
  const e = C.besEstimate(last, px, today(), 0); return { K, last, e, v, px, age };
}
function besDue(h, c) {   // bu ayın katkısı girildi mi?
  if (!(+h.aylik > 0) || !c.last || !c.last.hold) return false; const m = besMonth();
  if (c.last.d.slice(0, 7) === m) return false; return !Object.values(h.katki || {}).some(k => k.d.slice(0, 7) === m);
}
const besDkDef = t => Math.round((+t || 0) * C.besDkRate(today()) * 100) / 100;
function besTotals() { let t = 0, b = 0, d = 0, hak = 0, n = 0, old = null; for (const h of besList()) { const c = besCalc(h); if (!c.e) continue; t += c.e.total; b += c.e.bv; d += c.e.dkv; hak += c.e.dkv * (c.v ? c.v.rate : 0); n++; if (old == null || c.last.d < old) old = c.last.d; } return n ? { t, b, d, hak, n, old } : null; }
// Değer grafiği: toplam değer (dolu) ve ödenen katkı (kesikli)
function besValChart(S, h0) {
  const W = 640, H = h0 || 200, P = 8, v = S.map(x => x[1]), pd = S.map(x => x[2]).filter(x => x != null), all = v.concat(pd), mn = Math.min(...all) * .98, mx = Math.max(...all) * 1.01, rg = mx - mn || 1;
  const X = i => (P + i / Math.max(1, S.length - 1) * (W - 2 * P)).toFixed(1), Y = y => (P + (1 - (y - mn) / rg) * (H - 2 * P)).toFixed(1);
  const pts = S.map((x, i) => `${X(i)},${Y(x[1])}`).join(' '), area = `${X(0)},${H - P} ${pts} ${X(S.length - 1)},${H - P}`;
  const paid = S.some(x => x[2] != null) ? S.map((x, i) => x[2] != null ? `${X(i)},${Y(x[2])}` : '').filter(Boolean).join(' ') : '';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="BES toplam değer grafiği" style="display:block"><defs><linearGradient id="besG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".35"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs><polygon points="${area}" fill="url(#besG)"/>${paid ? `<polyline points="${paid}" fill="none" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ''}<polyline points="${pts}" fill="none" stroke="var(--gold)" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
}
// Fonların seyri: her fon 100'den başlar
function besMixChart(codes, days, dk) {
  const px = besPx(), from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10), L = [];
  codes.forEach((k, i) => { const s = (px[k] || []).filter(x => x[0] >= from); if (s.length > 5) L.push({ k, s: s.map(x => [x[0], x[1] / s[0][1] * 100]), c: dk.includes(k) ? BES_DKCOL : BES_COL[i % BES_COL.length] }); });
  if (!L.length) return '<p class="sm mut">Fiyat geçmişi alınıyor…</p>';
  const W = 640, H = 200, P = 8, all = L.flatMap(l => l.s.map(x => x[1])), mn = Math.min(...all), mx = Math.max(...all), rg = mx - mn || 1, d0 = Date.parse(from), d1 = Date.now();
  const X = d => (P + (Date.parse(d) - d0) / (d1 - d0) * (W - 2 * P)).toFixed(1), Y = y => (P + (1 - (y - mn) / rg) * (H - 2 * P)).toFixed(1);
  const y100 = Y(100);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Fonların seyri" style="display:block"><line x1="${P}" x2="${W - P}" y1="${y100}" y2="${y100}" stroke="var(--line)" stroke-dasharray="3 4"/>${L.map(l => `<polyline points="${l.s.map(x => X(x[0]) + ',' + Y(x[1])).join(' ')}" fill="none" stroke="${l.c}" stroke-width="2" stroke-linejoin="round"/>`).join('')}</svg>
    <div class="row sm" style="gap:14px;flex-wrap:wrap;margin-top:6px">${L.map(l => { const r = l.s[l.s.length - 1][1] / 100 - 1; return `<span><b style="color:${l.c}">━</b> ${esc(l.k)} <span class="${cls(r)}">${fpct(r)}</span></span>`; }).join('')}</div>`;
}
const besRet = (k, n) => { const s = besPx()[k]; if (!s || s.length < 2) return null; const from = new Date(Date.parse(today()) - n * 864e5).toISOString().slice(0, 10); if (s[0][0] > from) return null; const p0 = C.atOrBefore(s, from); return p0 ? s[s.length - 1][1] / p0 - 1 : null; };
let besRng = {};   // sözleşme başına grafik görünümü
function rAnaBes() {
  const b = $('#anaBes'); if (!b) return; if (!rAnaBes.r) { rAnaBes.r = 1; try { besRemind(); } catch (e) { } } besPrices();
  const L = besList(), T = besTotals(), qv = ($('#vlQ')?.value || '').trim(); b.hidden = !L.length || !(vlF === 'all' || vlF === 'bes') || (!!qv && vlF !== 'bes'); if (b.hidden) return;
  if (!T) { b.innerHTML = `<div class="row" style="justify-content:space-between;align-items:baseline"><h3 style="margin:0">Bireysel emeklilik</h3><a class="xs" href="#bes">BES →</a></div><p class="sm mut" style="margin:6px 0 0">Fon dökümünü girince burada görünür.</p>`; return; }
  const H = L.map(h => ({ h, c: besCalc(h) })), due = H.filter(x => besDue(x.h, x.c)), S = H.length === 1 && H[0].c.st ? H[0].c.st.series : null;
  const d1 = S && S.length > 1 && S[S.length - 2][0] >= H[0].c.last.d ? (S[S.length - 1][1] - S[S.length - 2][1]) - ((S[S.length - 1][4] || 0) - (S[S.length - 2][4] || 0)) : null;   // katkılar hariç fiyat değişimi
  b.innerHTML = `<div class="row" style="justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Bireysel emeklilik <span class="xs mut" style="font-weight:400">portföy yekününe dahil değil</span></h3><a class="xs" href="#bes">Ayrıntı, katkı ve döküm →</a></div>
    <div class="besAna"><div><b class="besBig">${fm(T.t)}</b>${d1 != null && Math.abs(d1) >= 1 ? ` <span class="sm ${cls(d1)}">${d1 >= 0 ? '+' : '−'}${fm(Math.abs(d1))} son gün, katkılar hariç</span>` : ''}
      <div class="row sm" style="gap:16px;flex-wrap:wrap;margin-top:6px"><span><span class="mut">Birikim</span> <b>${fm(T.b)}</b></span><span><span class="mut">Devlet katkısı</span> <b>${fm(T.d)}</b></span><span><span class="mut">Hak edilen</span> <b>${fm(T.hak)}</b></span></div>
      ${due.length ? due.map(x => `<div class="besDue"><span>${esc(trMonth())} katkısı girilmedi${H.length > 1 ? ` (${esc(x.h.ad)})` : ''}</span><button type="button" class="sm" data-bes="katki-hizli" data-h="${esc(x.h.id)}">${fm(+x.h.aylik)} + ${fm(besDkDef(x.h.aylik))} devlet katkısı ekle</button></div>`).join('') : ''}</div>
      ${S && S.length > 3 ? `<div class="besSpark">${besValChart(S, 110)}</div>` : ''}</div>${besFundRows(H)}`;
}
// Varlıklar'daki BES kartında fon satırları: pay adedi × güncel fiyat, son gün değişimi
function besFundRows(H) {
  const U = {}; for (const { c } of H) if (c.st) for (const [k, x] of Object.entries(c.st.units)) { U[k] = U[k] || { u: 0, v: 0, dk: x.dk }; U[k].u += x.u; U[k].v += x.v || 0; }
  const tot = Object.values(U).reduce((t, x) => t + x.v, 0), K = Object.entries(U).sort((a, b) => a[1].dk - b[1].dk || b[1].v - a[1].v); if (!K.length) return '';
  const d1 = k => { const s = besPx()[k]; return s && s.length > 1 ? s[s.length - 1][1] / s[s.length - 2][1] - 1 : null; };
  return `<div class="besF"><span class="xs mut">Fon</span><span class="xs mut n">Pay</span><span class="xs mut n">Değer</span><span class="xs mut n">Son gün</span>${K.map(([k, x]) => { const r = d1(k); return `<span><b>${esc(k)}</b> <span class="xs mut">${x.dk ? 'devlet katkısı' : esc(besShort(k))}</span></span><span class="n sm">%${fmt(tot ? x.v / tot * 100 : 0, 1)}</span><span class="n"><b>${fm(x.v)}</b></span><span class="n sm ${cls(r)}">${fpct(r)}</span>`; }).join('')}</div>`;
}
const trMonth = () => new Date().toLocaleDateString('tr-TR', { month: 'long' }).replace(/^./, c => c.toLocaleUpperCase('tr-TR'));
function besRemind() {
  for (const h of besList()) { const c = besCalc(h); if (!c.last) continue;
    if (c.age > 365) nbAdd({ id: 'bes-' + h.id + '-' + besMonth(), title: `BES: ${h.ad || 'sözleşme'}`, body: `Son fon dökümü ${dtr(c.last.d)} tarihli. Arada şirketinin uygulamasından güncel tutarları girersen tahmin düzelir.` });
    if (besDue(h, c) && +today().slice(8) >= 15) nbAdd({ id: 'besk-' + h.id + '-' + besMonth(), title: `BES: ${trMonth()} katkısı`, body: `Bu ayın katkısı (${fm(+h.aylik)}) henüz girilmedi. BES sayfasından tek dokunuşla ekleyebilirsin.` }); }
}
function besHesForm(h) {
  const c = h ? besCalc(h) : null, defO = h && !h.oran && c && c.last && c.last.hold ? Object.fromEntries(Object.entries(c.last.hold).filter(([k]) => !(c.last.dk || []).includes(k)).map(([k, v], i, A) => [k, Math.round(v / A.reduce((s, x) => s + x[1], 0) * 1000) / 10])) : null;
  return `<div class="card" style="margin-top:16px;border-color:var(--gold)"><h3>${h ? 'Sözleşmeyi düzenle' : 'BES sözleşmesi ekle'}</h3>
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end">
      <div><label for="bsAd">Ad (ör. şirket ve plan)</label><input id="bsAd" maxlength="60" style="width:220px" value="${esc(h?.ad || '')}" placeholder="ör. Allianz BES"></div>
      <div><label for="bsBas">Sisteme giriş tarihi (hak ediş için)</label><input id="bsBas" type="date" value="${esc(h?.basla || '')}"></div>
      <div><label for="bsDog">Doğum yılın (isteğe bağlı)</label><input id="bsDog" inputmode="numeric" maxlength="4" style="width:110px" value="${esc(h?.dogum || '')}" placeholder="ör. 1980"></div>
      <div><label for="bsAyl">Aylık katkın (TL)</label><input id="bsAyl" inputmode="decimal" style="width:130px" value="${h?.aylik ? esc(String(h.aylik)) : ''}" placeholder="ör. 6500"></div></div>
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">
      <div style="flex:1;min-width:260px"><label for="bsOran">Katkı dağılımın (yatırım oranı)</label><input id="bsOran" style="width:100%" value="${esc(besDagTxt(h?.oran || defO))}" placeholder="ör. YZD %35, AMZ %32,5, ALR %32,5"></div>
      <div><label for="bsDkF">Devlet katkısı fonu</label><input id="bsDkF" maxlength="3" style="width:100px;text-transform:uppercase" value="${esc(h?.dkFon || (c && c.last && (c.last.dk || [])[0]) || '')}" placeholder="ör. AMF"></div>
      <button type="button" data-bes="hes-kaydet"${h ? ` data-id="${esc(h.id)}"` : ''}>Kaydet</button><button type="button" class="ghost" data-bes="vazgec">Vazgeç</button></div>
    <p class="xs mut" style="margin:10px 0 0">Katkı dağılımı, her ay yatırdığın paranın fonlara hangi oranla gittiğidir (şirket uygulamasında "fon dağılımı" ya da "yatırım oranı"). Boş bırakırsan son dökümdeki birikim payları kullanılır. Devlet katkısı, ödediğin katkının %${fmt(C.besDkRate(today()) * 100, 0)}'si kadar devlet katkısı fonuna gider. Giriş tarihi hak edişi belirler (3 yıl %15, 6 yıl %35, 10 yıl %60; 10 yıl + 56 yaş %100). Bu bilgiler yalnız bu cihazda ve kendi Dropbox klasöründe tutulur.</p></div>`;
}
function besKatkiForm(h, c) {
  const t = +h.aylik || '';
  return `<div class="bsf" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line)"><h3 style="margin-top:0">Katkı ekle</h3>
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-end">
      <div><label for="bcD">Tarih</label><input id="bcD" type="date" value="${today()}"></div>
      <div><label for="bcT">Ödediğin katkı (TL)</label><input id="bcT" inputmode="decimal" style="width:140px" value="${t}"></div>
      <div><label for="bcDk">Devlet katkısı (TL)</label><input id="bcDk" inputmode="decimal" style="width:140px" value="${t ? besDkDef(t) : ''}"></div>
      <button type="button" data-bes="katki-kaydet" data-h="${esc(h.id)}">Ekle</button><button type="button" class="ghost" data-bes="vazgec">Vazgeç</button></div>
    <div id="bcPrev" style="margin-top:10px"></div></div>`;
}
function besKatkiPrev() {
  const box = $('#bcPrev'); if (!box) return; const h = besHes()[box.closest('[data-hid]')?.dataset.hid]; if (!h) return; const c = besCalc(h); if (!c.last || !c.last.hold) return;
  const t = C.num($('#bcT').value) || 0, dk = C.num($('#bcDk').value) || 0, w = h.oran || Object.fromEntries(Object.entries(c.last.hold).filter(([k]) => !(c.last.dk || []).includes(k))), sw = Object.values(w).reduce((s, x) => s + +x, 0), px = besPx();
  const lp = k => { const s = px[k]; return s && s.length ? s[s.length - 1][1] : null; }, dkf = h.dkFon || (c.last.dk || [])[0];
  const R = Object.entries(w).map(([k, x]) => [k, t * x / sw, false]).concat(dk > 0 && dkf ? [[dkf, dk, true]] : []);
  box.innerHTML = `<div class="scroll"><table><thead><tr><th>Fon</th><th class="n">Oran</th><th class="n">Tutar</th><th class="n">Yaklaşık pay adedi</th></tr></thead><tbody>${R.map(([k, a, isDk]) => `<tr><td><b>${esc(k)}</b> <span class="xs mut">${isDk ? 'devlet katkısı' : esc(besShort(k))}</span></td><td class="n">${isDk ? '—' : '%' + fmt(w[k] / sw * 100, 1)}</td><td class="n">${fm(a, 2)}</td><td class="n">${lp(k) ? fmt(a / lp(k), 0) : '—'}</td></tr>`).join('')}</tbody></table></div>
    <p class="xs mut" style="margin:6px 0 0">Pay adedi, katkı tarihindeki (o gün fiyat yoksa ilk sonraki) TEFAS fiyatıyla hesaplanır. Şirketinin gerçek alım günü bir iki gün farklı olabilir; sonraki fon dökümünde düzelir.${h.oran ? '' : ' Katkı dağılımı girilmediği için dökümdeki birikim payları kullanıldı (Düzenle\'den değiştirebilirsin).'}</p>`;
}
document.addEventListener('change', async e => { if (e.target && e.target.id === 'wTutar') { S.settings.wTutar = e.target.checked; await putSettings(); widgetKey = ''; try { widgetPush(portfolio()); } catch (x) { } toast(e.target.checked ? 'Widget tutarları gösterecek' : 'Widget tutarları gizleyecek'); } });
document.addEventListener('input', e => { if (e.target && e.target.id === 'bcT') { const d = $('#bcDk'); if (d && !d.dataset.el) d.value = besDkDef(C.num(e.target.value)) || ''; } if (e.target && e.target.id === 'bcDk') e.target.dataset.el = 1; if (e.target && /^bc/.test(e.target.id)) besKatkiPrev(); });
function besKayitForm(h, k) {
  const tab = k && k.hold ? Object.entries(k.hold).map(([c, v]) => `${c}\t${k.unit && k.unit[c] ? String(k.unit[c]).replace('.', ',') + '\t' : ''}${String(Math.round(v * 100) / 100).replace('.', ',')}${(k.dk || []).includes(c) ? '\t(devlet katkısı)' : ''}`).join('\n') : '';
  return `<div class="bsf" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--line)"><h3 style="margin-top:0">${k ? 'Dökümü düzenle' : 'Yeni döküm gir'}</h3>
    <p class="sm mut" style="margin-top:0">Şirketinin uygulamasında <b>Fonlarım</b> ekranındaki fonları yapıştır ya da yaz: her satıra <b>fon kodu</b>, istersen <b>birim fiyat</b>, sonra <b>tutar (TL)</b>. Birim fiyatı yazmazsan TEFAS'tan alınır. Pay adedi = tutar ÷ birim fiyat olarak saklanır; sonra değer her gün pay adedi × güncel fiyatla hesaplanır.</p>
    <div class="row" style="gap:12px;flex-wrap:wrap;align-items:flex-start">
      <div style="flex:1;min-width:260px"><label for="bkTab">Fonların</label><textarea id="bkTab" rows="6" style="width:100%;font-family:inherit" placeholder="YZD  0,054903  49443\nAMZ  0,630693  45018\nALR  2,095093  44084\nDevlet katkısı\nAMF  0,099173  36014">${esc(tab)}</textarea></div>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div><label for="bkD">Döküm tarihi</label><input id="bkD" type="date" value="${esc(k?.d || today())}"></div>
        <div><label for="bkMode">Son sütun</label><select id="bkMode"><option value="tutar"${k?.mode !== 'adet' ? ' selected' : ''}>Tutar (TL)</option><option value="adet"${k?.mode === 'adet' ? ' selected' : ''}>Pay adedi</option></select></div>
        <div><label for="bkKp">Ödediğin toplam katkı (TL, isteğe bağlı)</label><input id="bkKp" inputmode="decimal" style="width:170px" value="${k?.kp ? esc(String(k.kp)) : ''}" placeholder="Birikimlerim ekranında"></div></div></div>
    <div id="bkPrev" style="margin-top:10px"></div>
    <div class="row" style="gap:8px;margin-top:10px"><button type="button" data-bes="kayit-kaydet" data-h="${esc(h.id)}"${k ? ` data-k="${esc(k.id)}"` : ''}>Kaydet</button><button type="button" class="ghost" data-bes="vazgec">Vazgeç</button></div>
    <p class="xs mut" id="bkMsg" style="margin:8px 0 0">Devlet katkısı fonu adında "Katkı" geçen fondur (Allianz'da AMF). "Devlet katkısı" başlığının altındaki satırlar ya da adında "Katkı" geçen fonlar ayrı sayılır.</p></div>`;
}
// Formdaki tabloyu oku: TEFAS fiyatı ve adıyla eşleştir
function besRead() {
  const rows = C.besParse($('#bkTab')?.value || ''), d = $('#bkD')?.value || today(), mode = $('#bkMode')?.value || 'tutar';
  const pAt = kk => { const c = BPX.data[kk]; return c && c.px && c.px.length && c.px[0][0] <= d ? C.atOrBefore(c.px, d) : null; };
  const r = C.besHold(rows, mode, pAt); const dk = new Set(r.dk);
  for (const kk of Object.keys(r.hold)) if (/KATKI/i.test(besName(kk).toLocaleUpperCase('tr-TR'))) dk.add(kk);
  return { ...r, dk: [...dk], d, mode, codes: rows.map(x => x.kod) };
}
let besPrevT = null;
function besPreview() {
  const box = $('#bkPrev'); if (!box) return; const R = besRead(), K = Object.keys(R.hold);
  const need = R.codes.filter(kk => !BPX.data[kk] || (!BPX.data[kk].px && !BPX.data[kk].err));
  if (need.length && window.pusula.fundPrices) { clearTimeout(besPrevT); besPrevT = setTimeout(async () => { try { const r = await window.pusula.fundPrices(need); for (const [kk, v] of Object.entries(r || {})) BPX.data[kk] = v && v.px && v.px.length ? { px: v.px, name: v.name } : { err: (v && v.err) || 'yok' }; try { localStorage.setItem('besFiyat', JSON.stringify(BPX)); } catch (e) { } } catch (e) { } besPreview(); }, 500); }
  if (!K.length) { box.innerHTML = Object.keys(R.pct).length ? '<p class="xs mut">Yalnız yüzde girilmiş; tutar da yazarsan pay adedi hesaplanır.</p>' : ''; return; }
  let tb = 0, td = 0; for (const kk of K) (R.dk.includes(kk) ? (td += R.hold[kk]) : (tb += R.hold[kk]));
  box.innerHTML = `<div class="scroll"><table><thead><tr><th>Fon</th><th>Tür</th><th class="n">Birim fiyat</th><th class="n">Pay adedi</th><th class="n">Tutar</th></tr></thead><tbody>${K.map(kk => `<tr><td><b>${esc(kk)}</b><div class="xs mut">${esc(besName(kk) || (BPX.data[kk] && BPX.data[kk].err ? 'TEFAS\'ta bulunamadı' : need.includes(kk) ? 'aranıyor…' : ''))}</div></td><td class="sm">${R.dk.includes(kk) ? 'Devlet katkısı' : 'Birikim'}</td><td class="n">${R.unit[kk] ? fmt(R.unit[kk], 6) : '—'}</td><td class="n">${R.adet[kk] ? fmt(R.adet[kk], 0) : '—'}</td><td class="n">${fm(R.hold[kk])}</td></tr>`).join('')}</tbody></table></div>
    <p class="sm" style="margin:6px 0 0">Birikim <b>${fm(tb)}</b> · Devlet katkısı <b>${fm(td)}</b> · Toplam <b>${fm(tb + td)}</b></p>${R.warn.length ? `<p class="xs dn" style="margin:4px 0 0">${R.warn.map(esc).join('<br>')}</p>` : ''}`;
}
document.addEventListener('input', e => { if (e.target && (e.target.id === 'bkTab' || e.target.id === 'bkD' || e.target.id === 'bkMode')) { clearTimeout(besPrevT); besPrevT = setTimeout(besPreview, 250); } });
document.addEventListener('change', e => { if (e.target && (e.target.id === 'bkMode' || e.target.id === 'bkD')) besPreview(); });
function rBes() {
  const box = $('#besBody'); if (!box) return; const L = besList();
  if (besEdit === 'yeni' || !L.length && besEdit !== 'kapat') { box.innerHTML = (L.length ? '' : `<div class="card" style="margin-top:16px"><h3>Nasıl çalışır?</h3><p class="sm" style="margin:0">Bir kez şirketinin uygulamasındaki <b>fon dökümünü</b> (fon kodu ve tutar) girersin; uygulama pay adetlerini çıkarır. Sonra her ay katkını girersin; katkı, yatırım oranına göre fonlara, devlet katkısı da kendi fonuna pay adedi olarak eklenir. Değer her gün pay adedi × TEFAS fiyatıyla güncellenir. BES portföy yekününe, risk ve dengeleme hesaplarına katılmaz; ana sayfada ayrı kartta görünür.</p></div>`) + besHesForm(null); return; }
  if (!DESK) { box.innerHTML = '<p class="sm mut">BES masaüstü ve Android uygulamasında çalışır.</p>'; return; }
  besPrices();
  const T = besTotals();
  box.innerHTML = (T && L.length > 1 ? `<div class="kpis" style="margin-top:16px;grid-template-columns:repeat(2,minmax(0,1fr))"><div class="kpi"><span class="sm mut">Tüm BES (tahmini)</span><b>${fm(T.t)}</b><span class="sm mut">${T.n} sözleşme</span></div><div class="kpi"><span class="sm mut">Hak edilen devlet katkısı</span><b>${fm(T.hak)}</b></div></div>` : '') + L.map(h => {
    if (besEdit === 'h:' + h.id) return besHesForm(h);
    const c = besCalc(h), e = c.e, v = c.v, fk = besFormK && besFormK.h === h.id ? besFormK : null;
    const hakTxt = v ? `%${fmt(v.rate * 100, 0)}` : '—', hakSub = v ? (v.full ? '10 yıl + 56 yaş tamam' : `sistemde ${v.yrs} yıl`) : '';
    const nextTxt = !v ? 'Giriş tarihini girersen hak ediş oranını gösteririm (Düzenle).' : !v.next ? '' : v.next.needAge ? 'Doğum yılını girersen %100 hak ediş tarihini gösteririm.' : v.next.age ? `56 yaşına girdiğin yıl (${v.next.date.slice(0, 4)}) %100 olur.` : `${dtr(v.next.date)} tarihinde %${fmt(v.next.rate * 100, 0)} olur.`;
    const btn = (a, t, ghost = true) => `<button type="button" class="${ghost ? 'ghost ' : ''}sm" data-bes="${a}" data-h="${esc(h.id)}">${t}</button>`;
    const head = `<div class="row" style="justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap"><h3 style="margin:0">${esc(h.ad || 'BES sözleşmesi')}</h3><span class="row" style="gap:6px;flex-wrap:wrap">${c.st ? btn('katki-yeni', '+ Katkı ekle', false) : ''}${btn('kayit-yeni', 'Fon dökümü gir')}${btn('hes-duzenle', 'Düzenle')}${btn('hes-sil', 'Sil')}</span></div>`;
    if (!c.last) return `<div class="card" style="margin-top:16px" data-hid="${esc(h.id)}">${head}<p class="sm mut">Henüz fon dökümü yok. Hak ediş: ${hakTxt}. ${nextTxt}</p>${fk && !fk.katki ? besKayitForm(h, null) : `<button type="button" data-bes="kayit-yeni" data-h="${esc(h.id)}">Fon dökümünü gir</button>`}</div>`;
    const hak = e.dkv * (v ? v.rate : 0), gainP = e.kp && e.gain != null ? e.gain / e.kp : null, due = besDue(h, c);
    // Fonlar: güncel pay adetleri ve değer
    const U = c.st ? Object.entries(c.st.units).filter(([, x]) => x.v != null || x.u).sort((a, b) => (b[1].dk - a[1].dk) * -1 || (b[1].v || 0) - (a[1].v || 0)) : [];
    const own = U.filter(([, x]) => !x.dk), dkU = U.filter(([, x]) => x.dk), col = {}; own.forEach(([k], i) => col[k] = BES_COL[i % BES_COL.length]); dkU.forEach(([k]) => col[k] = BES_DKCOL);
    const tot = U.reduce((s, [, x]) => s + (x.v || 0), 0);
    const parts = U.filter(([, x]) => x.v > 0).map(([k, x]) => [k, x.v, col[k]]);
    const legend = U.map(([k, x]) => `<div class="besLg"><i style="background:${col[k]}"></i><span><b>${esc(k)}</b> <span class="xs mut">${x.dk ? 'devlet katkısı' : esc(besShort(k))}</span></span><span class="n">${fm(x.v)}<span class="xs mut"> · %${fmt(tot ? (x.v || 0) / tot * 100 : 0, 1)}</span></span></div>`).join('');
    const rows = U.map(([k, x]) => { const r1 = besRet(k, 30), r3 = besRet(k, 91), r12 = besRet(k, 365); return `<tr><td><b style="border-left:3px solid ${col[k]};padding-left:6px">${esc(k)}</b> <span class="xs mut">${x.dk ? 'devlet katkısı' : esc(besShort(k))}</span></td><td class="n">${fmt(x.u, 0)}</td><td class="n">${x.p ? fmt(x.p, 6) : '—'}</td><td class="n"><b>${fm(x.v)}</b></td><td class="n ${cls(r1)}">${fpct(r1)}</td><td class="n ${cls(r3)}">${fpct(r3)}</td><td class="n ${cls(r12)}">${fpct(r12)}</td></tr>`; }).join('');
    const S = c.st ? c.st.series : null, rng = besRng[h.id] || (S && S.length > 20 ? 'deger' : '365');
    const chart = rng === 'deger' && S && S.length > 1 ? besValChart(S) + `<div class="row sm" style="gap:16px;margin-top:6px"><span><b style="color:var(--gold)">━</b> Toplam değer</span>${S.some(x => x[2] != null) ? '<span class="mut">┅ Ödediğin katkı</span>' : ''}<span class="xs mut">${dtr(S[0][0])} – ${dtr(S[S.length - 1][0])}</span></div>` : besMixChart(U.map(([k]) => k), +rng || 365, dkU.map(([k]) => k));
    const seg = `<div class="seg" role="group" aria-label="Grafik">${S && S.length > 1 ? `<button type="button" data-bes="rng" data-h="${esc(h.id)}" data-r="deger" class="${rng === 'deger' ? 'on' : ''}">Değerin</button>` : ''}${[['91', '3A'], ['365', '1Y'], ['1095', '3Y']].map(([r, t]) => `<button type="button" data-bes="rng" data-h="${esc(h.id)}" data-r="${r}" class="${rng === r ? 'on' : ''}">Fonlar ${t}</button>`).join('')}</div>`;
    const kat = c.st && c.st.katki.length ? `<h3>Son dökümden sonraki katkılar</h3><div class="scroll"><table><thead><tr><th>Tarih</th><th class="n">Katkın</th><th class="n">Devlet katkısı</th><th></th></tr></thead><tbody>${c.st.katki.slice().reverse().map(k => `<tr><td>${dtr(k.d)}</td><td class="n">${fm(+k.tutar, 2)}</td><td class="n">${fm(+k.dk, 2)}</td><td class="n"><button type="button" class="ghost xs" data-bes="katki-sil" data-h="${esc(h.id)}" data-k="${esc(k.id)}">Sil</button></td></tr>`).join('')}</tbody><tfoot><tr><td class="mut">Toplam</td><td class="n"><b>${fm(c.st.paidSince, 2)}</b></td><td class="n"><b>${fm(c.st.dkSince, 2)}</b></td><td></td></tr></tfoot></table></div>` : '';
    const hist = c.K.slice().reverse().map((k, i, A) => { const t = (+k.bv || 0) + (+k.dkv || 0), p = A[i + 1], pt = p ? (+p.bv || 0) + (+p.dkv || 0) : null;
      return `<tr><td>${dtr(k.d)}</td><td class="n">${k.kp ? fm(k.kp) : '—'}</td><td class="n">${fm(k.bv)}</td><td class="n">${fm(k.dkv)}</td><td class="n"><b>${fm(t)}</b>${pt ? `<div class="xs ${cls(t - pt)}">${t - pt >= 0 ? '+' : '−'}${fm(Math.abs(t - pt))}</div>` : ''}</td><td class="n"><button type="button" class="ghost xs" data-bes="kayit-duzenle" data-h="${esc(h.id)}" data-k="${esc(k.id)}">Düzenle</button> <button type="button" class="ghost xs" data-bes="kayit-sil" data-h="${esc(h.id)}" data-k="${esc(k.id)}" aria-label="Dökümü sil">Sil</button></td></tr>`; }).join('');
    return `<div class="card" style="margin-top:16px" data-hid="${esc(h.id)}">${head}
      ${due ? `<div class="besDue" style="margin-top:12px"><span><b>${esc(trMonth())} katkısı girilmedi.</b> Ödediğinde tek dokunuşla ekle; tutar farklıysa "+ Katkı ekle".</span><button type="button" class="sm" data-bes="katki-hizli" data-h="${esc(h.id)}">${fm(+h.aylik)} + ${fm(besDkDef(h.aylik))} ekle</button></div>` : ''}
      ${fk && fk.katki ? besKatkiForm(h, c) : ''}${fk && !fk.katki ? besKayitForm(h, fk.k ? c.K.find(x => x.id === fk.k) : null) : ''}
      <div class="kpis" style="margin-top:12px"><div class="kpi"><span class="sm mut">Tahmini toplam${e.est ? ' (bugün)' : ''}</span><b>${fm(e.total)}</b><span class="sm mut">kendi birikimin + devlet katkısı</span></div>
        <div class="kpi"><span class="sm mut">Kendi birikimin</span><b>${fm(e.bv)}</b>${e.gain == null || !e.kp ? '<span class="sm mut">ödediğin toplam katkıyı dökümde girersen kazancı gösteririm</span>' : `<span class="sm ${cls(e.gain)}">ödediğin ${fm(e.kp)} · ${e.gain >= 0 ? '+' : '−'}${fm(Math.abs(e.gain))} (${fpct(gainP)})</span>`}</div>
        <div class="kpi"><span class="sm mut">Devlet katkısı</span><b>${fm(e.dkv)}</b><span class="sm mut">şu an hak ettiğin: ${fm(hak)}</span></div>
        <div class="kpi"><span class="sm mut">Hak ediş</span><b class="${v && v.full ? 'up' : ''}">${hakTxt}</b><span class="sm mut">${hakSub}${nextTxt ? '<br>' + nextTxt : ''}</span></div></div>
      <div class="meter" style="margin-top:14px" role="img" aria-label="Hak ediş yüzde ${v ? v.rate * 100 : 0}"><i style="left:${v ? v.rate * 100 : 0}%"></i></div>
      <div class="xs mut" style="position:relative;height:16px;margin-top:4px">${[[0, '0'], [15, '3 yıl %15'], [35, '6 yıl %35'], [60, '10 yıl %60'], [100, '+56 yaş %100']].map(([p, t]) => `<span style="position:absolute;left:${p}%;transform:translateX(${p === 0 ? 0 : p === 100 ? -100 : -50}%);white-space:nowrap">${t}</span>`).join('')}</div>
      ${U.length ? `<div class="besGrid"><div><h3 style="margin-top:0">Dağılım</h3><div class="row" style="gap:16px;align-items:center;flex-wrap:wrap">${parts.length ? donut(parts, tot, 'BES fon dağılımı') : ''}<div style="flex:1;min-width:220px">${legend}</div></div></div>
        <div><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><h3 style="margin:0">${rng === 'deger' ? 'Değerin' : 'Fonların seyri'}</h3>${seg}</div>${chart}</div></div>
      <h3>Fonların</h3><div class="scroll"><table><thead><tr><th>Fon</th><th class="n">Pay adedi</th><th class="n">Fiyat</th><th class="n">Değer</th><th class="n">1 ay</th><th class="n">3 ay</th><th class="n">1 yıl</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="xs mut" style="margin:6px 0 0">${e.est ? `${dtr(c.last.d)} fon dökümündeki pay adetleri${c.st.katki.length ? ` ve sonraki ${c.st.katki.length} katkı` : ''} × güncel TEFAS fiyatı.` : 'Bugün girilen döküm.'} Fon kesintileri fiyata yansır; şirketin yönetim gider kesintisi ve vergi dahil değildir.</p>` : `<p class="xs mut">${esc(c.last.d)} dökümü eski biçimde (yüzde); fon tutarlarıyla yeni döküm girersen pay adetleri ve grafikler açılır.</p>`}
      <div class="besGrid">${kat ? `<div>${kat}</div>` : ''}<div><h3>Fon dökümleri</h3><div class="scroll"><table><thead><tr><th>Tarih</th><th class="n">Ödenen</th><th class="n">Birikim</th><th class="n">Devlet k.</th><th class="n">Toplam</th><th></th></tr></thead><tbody>${hist}</tbody></table></div></div></div></div>`;
  }).join('') + (besEdit === 'yeni' ? '' : `<p style="margin-top:16px"><button type="button" class="ghost sm" data-bes="hes-yeni">+ ${L.length ? 'Başka ' : ''}BES sözleşmesi ekle</button>${BPX.at ? ` <span class="xs mut">Fon fiyatları: ${new Date(BPX.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} · <a href="#bes" data-bes="fiyat">yenile</a></span>` : ''}</p>`);
  if (besFormK && besFormK.katki) besKatkiPrev();
}
function besParseDag(t) { const o = {}; for (const m of String(t || '').toUpperCase().matchAll(/([A-Z0-9]{3})\s*[:=]?\s*%?\s*(\d+(?:[.,]\d+)?)/g)) o[m[1]] = (o[m[1]] || 0) + +m[2].replace(',', '.'); return o; }
const besDagTxt = d => Object.entries(d || {}).map(([k, w]) => `${k} %${String(w).replace('.', ',')}`).join(', ');
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-bes]'); if (!b) return; e.preventDefault(); const a = b.dataset.bes, hid = b.dataset.h, kid = b.dataset.k;
  const bes = () => { if (!S.settings.bes || !S.settings.bes.hes) S.settings.bes = { hes: {} }; return S.settings.bes.hes; };
  if (a === 'vazgec') { besEdit = besList().length ? null : 'kapat'; besFormK = null; return rBes(); }
  if (a === 'hes-yeni') { besEdit = 'yeni'; besFormK = null; return rBes(); }
  if (a === 'hes-duzenle') { besEdit = 'h:' + hid; return rBes(); }
  if (a === 'rng') { besRng[hid] = b.dataset.r; return rBes(); }
  if (a === 'katki-yeni') { besFormK = { h: hid, katki: true }; besEdit = null; rBes(); $('#bcT')?.focus(); return; }
  if (a === 'katki-hizli' || a === 'katki-kaydet') {
    const h = besHes()[hid]; if (!h) return; const quick = a === 'katki-hizli';
    const d = quick ? today() : $('#bcD').value, t = quick ? +h.aylik : C.num($('#bcT').value), dk = quick ? besDkDef(h.aylik) : C.num($('#bcDk').value);
    if (!d || d > today()) { toast('Tarih geçersiz.'); return; } if (!(t > 0)) { toast('Katkı tutarını gir.'); return; }
    const id = newId(); bes()[hid] = { ...h, katki: { ...(h.katki || {}), [id]: { d, tutar: t, dk: dk > 0 ? dk : 0, ...(h.oran ? { oran: { ...h.oran } } : {}), ...(h.dkFon ? { dkFon: h.dkFon } : {}) } } };   // o günkü oran katkıyla saklanır; oran sonra değişirse eski katkılar etkilenmez
    await putSettings(); besFormK = null; rBes(); rAnaBes(); toast(`Katkı eklendi: ${fm(t, 2)} + ${fm(dk > 0 ? dk : 0, 2)} devlet katkısı`); return;
  }
  if (a === 'katki-sil') { const h = besHes()[hid]; if (!h || !h.katki || !h.katki[kid] || !confirm(`${dtr(h.katki[kid].d)} tarihli katkı silinsin mi?`)) return; const kk = { ...h.katki }; delete kk[kid]; bes()[hid] = { ...h, katki: kk }; await putSettings(); rBes(); rAnaBes(); return; }
  if (a === 'fiyat') { BPX.at = 0; besPrices(true); toast('Fon fiyatları alınıyor…'); return; }
  if (a === 'kayit-yeni') { besFormK = { h: hid, katki: false }; besEdit = null; rBes(); besPreview(); $('#bkTab')?.focus(); return; }
  if (a === 'kayit-duzenle') { besFormK = { h: hid, k: kid }; besEdit = null; rBes(); besPreview(); $('#bkTab')?.focus(); return; }
  if (a === 'hes-sil') { const h = besHes()[hid]; if (!h || !confirm(`"${h.ad || 'BES sözleşmesi'}" ve tüm dökümleri silinsin mi?`)) return; delete bes()[hid]; S.settings.bes = { hes: { ...bes() } }; await putSettings(); besEdit = null; rBes(); rAnaBes(); return; }
  if (a === 'kayit-sil') { const h = besHes()[hid]; if (!h || !h.kayit || !h.kayit[kid] || !confirm(`${dtr(h.kayit[kid].d)} tarihli döküm silinsin mi?`)) return; const kk = { ...h.kayit }; delete kk[kid]; bes()[hid] = { ...h, kayit: kk }; await putSettings(); rBes(); rAnaBes(); return; }
  if (a === 'hes-kaydet') {
    const ad = $('#bsAd').value.trim().slice(0, 60), basla = $('#bsBas').value, dg = parseInt($('#bsDog').value, 10), ay = C.num($('#bsAyl').value);
    if (basla && basla > today()) { toast('Giriş tarihi gelecekte olamaz.'); return; }
    if ($('#bsDog').value.trim() && !(dg > 1920 && dg < +today().slice(0, 4) - 10)) { toast('Doğum yılı geçersiz.'); return; }
    const oran = besParseDag($('#bsOran').value), dkF = $('#bsDkF').value.trim().toUpperCase();
    if (dkF && !/^[A-Z0-9]{3}$/.test(dkF)) { toast('Devlet katkısı fonu kodu 3 harf/rakam olmalı.'); return; }
    const id = b.dataset.id || newId(), old = besHes()[id] || {};
    bes()[id] = { ...old, ad: ad || 'BES', basla: basla || null, dogum: dg > 0 ? dg : null, aylik: ay > 0 ? ay : null, kayit: old.kayit || {}, katki: old.katki || {}, oran: Object.keys(oran).length ? oran : null, dkFon: dkF || old.dkFon || null };
    await putSettings(); besEdit = null; if (!b.dataset.id) besFormK = { h: id }; rBes(); besPreview(); rAnaBes(); toast('Kaydedildi'); return;
  }
  if (a === 'kayit-kaydet') {
    const h = besHes()[hid]; if (!h) return; const msg = $('#bkMsg'), R = besRead(), kp = C.num($('#bkKp').value), K = Object.keys(R.hold);
    const err = !R.d || R.d > today() ? 'Tarih geçersiz.' : !K.length ? 'Fon tablosu okunamadı. Her satıra fon kodu ve tutarı yaz, ör. ALR 44084' : kp < 0 ? 'Ödenen katkı geçersiz.' : null;
    if (err) { msg.textContent = err; msg.className = 'xs dn'; return; }
    let bv = 0, dkv = 0; for (const kk of K) R.dk.includes(kk) ? (dkv += R.hold[kk]) : (bv += R.hold[kk]);
    const dag = {}; for (const kk of K) if (!R.dk.includes(kk) && bv) dag[kk] = Math.round(R.hold[kk] / bv * 1000) / 10;
    const kid2 = kid || newId(); bes()[hid] = { ...h, kayit: { ...(h.kayit || {}), [kid2]: { d: R.d, kp: kp > 0 ? kp : 0, bv, dkv, hold: R.hold, unit: R.unit, adet: R.adet, dk: R.dk, mode: R.mode, dag, dkFon: R.dk[0] || null } } };
    await putSettings(); besFormK = null; BPX.at = 0; rBes(); rAnaBes(); besPrices(true);
    toast(R.warn.length ? `Kaydedildi. ${R.warn[0]}` : `Döküm kaydedildi: ${fm(bv + dkv)}`); return;
  }
});

window.addEventListener('hashchange', () => { const d = $('#dahaSheet'); if (d) d.hidden = true; const bp = $('#bellPanel'); if (bp) bp.hidden = true; }); window.addEventListener('hashchange', route); route();
(async () => {
  let api = null; try { api = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch (e) { }
  if (!api) { setSt(hadLocal ? 'Bu tarayıcıda saklanıyor' : 'Hesap kaydı yok; bu tarayıcıda saklanıyor', 'warn'); return; }
  db = api; setSt('Bağlanıyor…');
  const local = hadLocal ? JSON.parse(JSON.stringify(S)) : null;
  const got = { a: false, t: false }; let migrated = false;
  const timer = setTimeout(() => setSt('Kayda ulaşılamıyor; veriler güncel olmayabilir', 'warn'), 10000);
  let seedT = null;
  // Demirbaş coinler: bir kez takip listesine eklenir (sonra istenirse çıkarılabilir)
  const seedCoins = async () => {
    if (S.settings.coinSeed) return;
    const have = new Set(Object.values(S.assets).filter(a => a.type === 'coin').map(a => coinB(a.sym))), add = [];
    for (const [b, n] of [['BTC', 'Bitcoin'], ['ETH', 'Ethereum'], ['SOL', 'Solana'], ['BNB', 'BNB'], ['LINK', 'Chainlink'], ['UNI', 'Uniswap']]) { if (have.has(b)) continue; const a = ensureAsset(b, 'coin'); a.type = 'coin'; a.name = a.name || n; await putAsset(a); add.push(b); }
    S.settings.coinSeed = today(); await putSettings();
    if (add.length) { toast(`${add.join(', ')} kripto takip listesine eklendi.`); pRefresh(add).catch(() => { }); }
  };
  const done = (k, snap) => {
    if (!snap.metadata.fromCache) got[k] = true;
    if (got.a && got.t) {
      clearTimeout(timer); if (DESK && window.deskStatus) setSt(...window.deskStatus()); else setSt('Hesabında saklanıyor', 'ok');
      if (!migrated && local && !Object.keys(S.assets).length && !Object.keys(S.txns).length && (Object.keys(local.assets).length || Object.keys(local.txns).length)) {
        migrated = true; (async () => { for (const a of Object.values(local.assets)) await putAsset(a); for (const t of Object.values(local.txns)) await putTx(t); toast('Tarayıcıdaki veriler hesabına taşındı.'); render(); })();
      }
      migrated = true;
      if (DESK && !seedT) seedT = setTimeout(seedCoins, 4000);
    }
  };
  const fail = e => { clearTimeout(timer); setSt('Kayıt hatası: ' + (e && e.code || 'bilinmiyor'), 'warn'); };
  S.assets = {}; S.txns = {};
  db.collection('assets').onSnapshot(s => { const o = {}, ids = {}; s.docs.forEach(d => { const v = d.data(); if (!v || !v.sym) return; (ids[v.sym] = ids[v.sym] || []).push(d.id); if (o[v.sym] && d.id !== sid(v.sym)) return; o[v.sym] = JSON.parse(JSON.stringify(v)); }); S.assets = o; AIDS = ids; done('a', s); render(); if (window.checkSignals) setTimeout(window.checkSignals, 60); }, fail);
  db.collection('txns').onSnapshot(s => { const o = {}; s.docs.forEach(d => { const v = d.data(); if (v && v.id) o[v.id] = { ...v }; }); S.txns = o; done('t', s); render(); }, fail);
  db.collection('bench').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.bench = d ? d.data() : null; if (view === 'plan') render(); }, () => { });
  db.collection('karne').onSnapshot(s => { S.karne = {}; s.docs.forEach(d => S.karne[d.id] = d.data()); if (view === 'karne') rKarne(); }, () => { });
  db.collection('health').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.health = d ? d.data() : null; if (view === 'veri') rHealth(); try { rHlChip(); } catch (x) { } }, () => { });
  db.collection('divs').onSnapshot(s => { const o = {}; s.docs.forEach(d => { const v = d.data(); if (v && v.id) o[v.id] = { ...v }; }); S.divs = o; render(); }, () => { });
  db.collection('logos').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.logos = d ? d.data() : {}; render(); }, () => { });
  db.collection('mk').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.mk = d ? d.data() : null; mkTmp = {}; if (view === 'analiz') render(); }, () => { });
  db.collection('risk').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.risk = d ? d.data() : null; if (['radar', 'analiz', 'ana'].includes(view)) render(); }, () => { });
  db.collection('subHold').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.subHold = d ? d.data() : null; }, () => { });
  db.collection('etfHold').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.etfHold = d ? d.data() : null; }, () => { });
  db.collection('secmap').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.secmap = d ? d.data() : null; if (['analiz', 'dolayli', 'plan'].includes(view)) render(); }, () => { });
  db.collection('fonlar').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.fonlar = d ? d.data() : null; if (view === 'fonsec') render(); }, () => { });
  db.collection('macro').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.macro = d ? d.data() : null; if (['vergi', 'fonsec', 'rapor', 'analiz', 'mali', 'makro'].includes(view)) render(); }, () => { });
  db.collection('cal').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.cal = d ? d.data() : null; if (view === 'ana' || view === 'analiz') render(); }, () => { });
  db.collection('radar').onSnapshot(s => { const d = s.docs.find(x => x.id === 'main'); S.radar = d ? d.data() : null; if (view === 'radar') render(); }, () => { });
  db.collection('news').orderBy('d', 'desc').limit(60).onSnapshot(s => { S.news = s.docs.map(d => ({ ...d.data() })); render(); }, () => { });
  db.doc('settings/cpi').onSnapshot(s => { const d = s.exists ? s.data() : null; S.cpi = d && d.m ? { ...d.m } : {}; render(); }, () => { });
  db.doc('settings/main').onSnapshot(s => { if (s.exists) { S.settings = { ...S.settings, ...s.data() }; if (view === 'veri') rVeri(); render(); } }, () => { });
})();

/* ================= Yapay zekâ (Claude, kullanıcının kendi API anahtarıyla) =================
   Model seçimi S.settings.ai.cm (opus | sonnet | haiku; eşitlenir), grafik resmi gönderimi S.settings.ai.img. Anahtar yalnız cihazda. */
const AIM = { opus: ['Opus 5.6', 'en güçlü; grafik yorumu ~5 sent'], sonnet: ['Sonnet 5.6', 'dengeli; ~2,5 sent'], haiku: ['Haiku 5.5', 'en ucuz; ~0,1 sent'] };
const aiM = () => (S.settings.ai && AIM[S.settings.ai.cm] ? S.settings.ai.cm : 'opus');
const aiImg = () => !(S.settings.ai && S.settings.ai.img === 0);
const aiCost = c => c == null ? '' : ` · ≈ ${c < 0.01 ? (c * 100).toFixed(2).replace('.', ',') + ' sent' : '$' + c.toFixed(3).replace('.', ',')}`;
/* Gönderilen yalnızca herkese açık piyasa verisidir: fiyat ve göstergeler, mali tablo oranları, değerleme, analist hedefleri, KAP başlıkları,
   ve uygulamanın kendi yöntemlerinin karnedeki isabeti. Adet, tutar, maliyet, portföy payı ve kişisel notlar asla gönderilmez. */
const AI_SYS = `Sen Türkçe yazan, dikkatli ve dürüst bir finansal analiz yardımcısısın. Kullanıcı bireysel yatırımcı.
Yalnızca verilen verilere dayan; veride olmayan bir bilgiyi (haber, rakam, tarih) uydurma. Emin olmadığın yerde "veri yetersiz" de.
Uygulamanın kendi sinyal ve değerleme yöntemlerinin geçmiş isabeti verilir; isabeti "belirsiz" ya da "ters" olan yöntemlere fazla ağırlık verme ve bunu belirt.
Kesin al/sat talimatı verme; görüşünü olasılık diliyle yaz. Bu bir yatırım tavsiyesi değildir.
Yanıtı yalnızca şu JSON biçiminde ver:
{"ozet":"2-4 cümle","olumlu":["..."],"olumsuz":["..."],"riskler":["..."],"izlenecek":["önümüzdeki dönemde bakılacak 1-3 şey"],"gorus":"olumlu|notr|olumsuz","vade":"1-3 ay","guven":0.0-1.0,"gerekce":"görüşün tek cümlelik gerekçesi"}`;
const r2 = v => v == null || !isFinite(v) ? null : Math.round(v * 1e4) / 1e4;
const pctS = v => v == null || !isFinite(v) ? null : (v * 100).toFixed(1) + '%';
function aiContext(a) {
  const s = sig(a), c = s.comb || {}, t = c.t || {}, st = s.st || {}, o = { sembol: a.sym, ad: a.name || null, tur: CLS_AD[a.type] || a.type, piyasa: a.type === 'hisse' ? (isBist(a) ? 'Borsa İstanbul' : 'ABD') : null, para: 'TL (fiyatlar TL)', sektor: (() => { try { return sektorOf(a)?.ad || sektorOf(a)?.k || null; } catch (e) { return null; } })() };
  const lo = lastOf(a); o.son_fiyat = lo.v ? +lo.v.toPrecision(6) : null; o.fiyat_tarihi = t.date || lo.d || null;
  o.getiriler = { hafta: pctS(st.r1w), ay: pctS(st.r1m), ay3: pctS(st.r3m), ay6: pctS(st.r6m), yil: pctS(st.r1y), yil_basi: pctS(st.ytd), yillik_bilesik: pctS(st.cagr), oynaklik: pctS(st.vol), en_buyuk_dusus: pctS(st.mdd) };
  o.teknik = t.score != null ? { puan_100: t.score, rsi: r2(t.rsi), macd_hist: r2(t.macdH), ort20: r2(t.s20), ort50: r2(t.s50), ort200: r2(t.s200), destek: (t.sup || []).map(x => r2(x && x.v)), direnc: (t.res || []).map(x => r2(x && x.v)), gerekce: (t.why || []).slice(0, 6) } : null;
  o.uygulama_sinyali = c.label ? { etiket: c.label, puan_100: c.score } : null;
  if (a.type === 'hisse') {
    try { const r = C.ratios({ ...a, last: lo.v }); if (r) o.oranlar = { donem: r.period, FK: r2(r.pe), PDDD: r2(r.pb), FD_FAVOK: r2(r.evEbitda), ozkaynak_karliligi: pctS(r.roe), net_marj: pctS(r.nm), favok_marji: pctS(r.em), cari_oran: r2(r.cr), borc_ozkaynak: r2(r.de), net_borc_favok: r2(r.ndEbitda), satis_buyumesi: pctS(r.revG), kar_buyumesi: pctS(r.niG), serbest_nakit_getirisi: pctS(r.fcfY), doviz_pozisyonu_ozkaynak: pctS(r.fxpEq) }; } catch (e) { }
    if (c.f) o.temel_puan = { puan_100: c.f.score, kalemler: (c.f.items || []).map(i => `${i.label}: ${i.p > 0 ? '+' : ''}${i.p}`) };
    try { const p = C.piotroski({ ...a }); if (p) o.piotroski = p.score; } catch (e) { }
    try { const V = valOf(a); if (V && !V.few) o.adil_deger = { tahmin: r2(V.fv), aralik: [r2(V.lo), r2(V.hi)], iskonto: pctS(V.mos), yontemler: (V.M || []).map(m => `${m.k}: ${r2(m.v)}`) }; } catch (e) { }
    try { const B = brokerAgg(a); if (B && B.n) o.analist_hedefleri = { sayi: B.n, medyan_hedef: r2(B.med), potansiyel: pctS(B.up), al: B.al, tut: B.tut, sat: B.sat }; } catch (e) { }
  }
  if (a.type === 'fon') { const fh = (a.hold || a.fh || []).slice ? (a.hold || []).slice(0, 10) : []; if (fh.length) o.fon_icerigi_ilk10 = fh.map(h => `${h.ad || h.sym || h.k || ''} ${h.w != null ? pctS(h.w) : ''}`.trim()); }
  const N = (S.news || []).filter(n => n && n.t && n.d && (n.ilgili || []).includes(a.sym)).sort((x, y) => String(y.d).localeCompare(String(x.d))).slice(0, 12);
  if (N.length) o.son_haberler = N.map(n => `${String(n.d).slice(0, 10)} · ${n.kat === 'kap' ? 'KAP' : (n.kaynak || 'haber')}: ${String(n.t).slice(0, 180)}`);
  if (KG) { try { o.yontem_karnesi_6ay = FACT.filter(F => !F.only || F.only === a.type).map(F => { const R = factorTable(KG.obs, F, 126, 5); return `${F.ad}: ${KV[R.verdict][1]}${R.spread != null ? ` (en iyi−en kötü grup farkı ${pctS(R.spread)})` : ''}`; }); } catch (e) { } }
  else o.yontem_karnesi_6ay = 'henüz hesaplanmadı';
  return o;
}
const AI_TR = { olumlu: ['up', 'Olumlu'], notr: ['mut', 'Nötr'], olumsuz: ['dn', 'Olumsuz'] };
const aiBusy = new Set();
function aiParse(text) { let j = null; try { j = JSON.parse(text); } catch (e) { const m = String(text).match(/\{[\s\S]*\}/); if (m) try { j = JSON.parse(m[0]); } catch (e2) { } } return j; }
function aiCardHtml(a) {
  const L = a.aiLog || [], x = L[L.length - 1], tdy = x && x.d === today();
  const li = arr => (arr || []).filter(Boolean).slice(0, 5).map(v => `<li>${esc(v)}</li>`).join('');
  const g = x && AI_TR[x.gorus];
  return `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Yapay zekâ yorumu <span class="xs mut" style="font-weight:600">Claude</span></h3>
    <span class="row" style="gap:8px">${x ? `<span class="xs mut">${esc(dtr(x.d))}${x.model ? ' · ' + esc(x.model) : ''}</span>` : ''}<button type="button" class="${x ? 'ghost ' : ''}sm" data-aiask="${esc(a.sym)}" ${aiBusy.has(a.sym) ? 'disabled' : ''}>${aiBusy.has(a.sym) ? 'Düşünüyor…' : tdy ? 'Yeniden sor' : x ? 'Güncel yorum al' : 'Yorum al'}</button></span></div>
    <div id="aiOut">${x ? `<div class="row" style="gap:10px;margin:10px 0 6px;flex-wrap:wrap">${g ? `<span class="tag" style="color:var(--${g[0] === 'mut' ? 'mut' : g[0]});box-shadow:inset 0 0 0 1.5px var(--${g[0] === 'mut' ? 'line' : g[0]})">${g[1]}</span>` : ''}<span class="sm mut">${esc(x.vade || '')}${x.guven != null ? ` · güven %${Math.round(x.guven * 100)}` : ''}</span></div>
      <p style="margin:6px 0 10px">${esc(x.ozet || '')}</p>${x.gerekce ? `<p class="sm" style="margin:0 0 10px"><b>Gerekçe:</b> ${esc(x.gerekce)}</p>` : ''}
      <div class="grid g2" style="gap:14px">${x.olumlu?.length ? `<div><b class="sm up">Olumlu</b><ul class="sm" style="margin:4px 0 0;padding-left:18px">${li(x.olumlu)}</ul></div>` : ''}${x.olumsuz?.length ? `<div><b class="sm dn">Olumsuz</b><ul class="sm" style="margin:4px 0 0;padding-left:18px">${li(x.olumsuz)}</ul></div>` : ''}${x.riskler?.length ? `<div><b class="sm">Riskler</b><ul class="sm" style="margin:4px 0 0;padding-left:18px">${li(x.riskler)}</ul></div>` : ''}${x.izlenecek?.length ? `<div><b class="sm">İzlenecekler</b><ul class="sm" style="margin:4px 0 0;padding-left:18px">${li(x.izlenecek)}</ul></div>` : ''}</div>` : `<p class="sm mut" style="margin:10px 0 0">Bu varlığın göstergelerini, oranlarını, değerlemesini ve son KAP başlıklarını Claude'a gönderip yorum ister. Görüşü karneye kaydedilir; ileride ne kadar isabetli olduğu ölçülür.</p>`}</div>
    <details style="margin-top:10px"><summary class="xs mut">Claude'a ne gönderiliyor?</summary><pre class="xs" style="white-space:pre-wrap;max-height:260px;overflow:auto;background:var(--soft);padding:10px;border-radius:10px;margin:8px 0 0">${esc(JSON.stringify(aiContext(a), null, 1))}</pre><p class="xs mut" style="margin:6px 0 0">Adet, tutar, maliyet, portföy payı ve notların gönderilmez. Ücretsiz katmanda Google gönderilen içeriği ürünlerini geliştirmek için kullanabilir; bu yüzden yalnızca herkese açık piyasa verisi gider.</p></details>
    <p class="xs mut" style="margin:8px 0 0">Yapay zekâ yanılabilir ve yatırım tavsiyesi vermez; uygulamanın verisine dayanır, internette ayrıca arama yapmaz.</p>`;
}
function aiMount(a) {
  const body = $('#aBody'); if (!body || !a || $('#aiCard')) return;
  const ref = body.querySelector('.grid.g3'); const c = document.createElement('div'); c.className = 'card'; c.id = 'aiCard'; c.style.marginTop = '20px';
  if (ref) ref.after(c); else body.prepend(c);
  window.pusula.aiKeyStatus ? window.pusula.aiKeyStatus().then(st => { c.innerHTML = st && st.set ? aiCardHtml(a) : `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Yapay zekâ yorumu</h3><a class="sm" href="#veri" data-aigo>Claude anahtarını ekle</a></div><p class="sm mut" style="margin:8px 0 0">Claude API anahtarıyla bu varlık için yorum alabilirsin. Kurulum Ayarlar'da, bir kez.</p>`; }).catch(() => c.remove()) : c.remove();
}
async function aiAsk(sym) {
  const a = S.assets[sym]; if (!a || aiBusy.has(sym)) return; aiBusy.add(sym); const c = $('#aiCard'); if (c) c.innerHTML = aiCardHtml(a);
  try {
    if (!KG) { try { await karneGecmisHesapla(); } catch (e) { } }
    const ctx = aiContext(a), prompt = `Aşağıdaki veriye göre ${a.sym} için kısa bir değerlendirme yap. Veri:\n${JSON.stringify(ctx)}`;
    const r = await window.pusula.aiAsk({ system: AI_SYS, prompt, model: aiM() });
    if (!r || r.err) throw new Error(r && r.err || 'yanıt yok');
    const j = aiParse(r.text); if (!j || !j.ozet) throw new Error('Yanıt anlaşılamadı');
    const gor = /olumlu/i.test(j.gorus) ? 'olumlu' : /olumsuz/i.test(j.gorus) ? 'olumsuz' : 'notr';
    const rec = { d: today(), at: new Date().toISOString(), px: lastOf(a).v || null, model: r.model, gorus: gor, guven: isFinite(+j.guven) ? Math.max(0, Math.min(1, +j.guven)) : null, vade: String(j.vade || '').slice(0, 30), ozet: String(j.ozet).slice(0, 900), gerekce: String(j.gerekce || '').slice(0, 300), olumlu: (j.olumlu || []).slice(0, 5).map(v => String(v).slice(0, 240)), olumsuz: (j.olumsuz || []).slice(0, 5).map(v => String(v).slice(0, 240)), riskler: (j.riskler || []).slice(0, 5).map(v => String(v).slice(0, 240)), izlenecek: (j.izlenecek || []).slice(0, 3).map(v => String(v).slice(0, 200)) };
    const L = (a.aiLog || []).filter(x => x.d !== rec.d); L.push(rec);
    await putAsset({ ...S.assets[sym], aiLog: L.slice(-60) });
  } catch (e) { toast('Yapay zekâ: ' + (e.message || e)); }
  aiBusy.delete(sym); const c2 = $('#aiCard'); if (c2 && selA === sym) c2.innerHTML = aiCardHtml(S.assets[sym]);
}
async function rAiSet() {
  const b = $('#aiBox'); if (!b) return; if (!window.pusula.aiKeyStatus) { b.innerHTML = '<p class="sm mut" style="margin:0">Bu sürümde kullanılamıyor.</p>'; return; }
  const st = await window.pusula.aiKeyStatus().catch(() => ({ set: false })), cm = aiM();
  const sel = `<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0 0"><label for="aiModel" class="sm">Model</label><select id="aiModel">${Object.entries(AIM).map(([k, [n, d]]) => `<option value="${k}"${k === cm ? ' selected' : ''}>${n} — ${d}</option>`).join('')}</select>
    <label class="chk-l sm"><input type="checkbox" id="aiImgDef"${aiImg() ? ' checked' : ''}> Grafik yorumunda resim gönder</label></div>`;
  const priv = `<p class="xs mut" style="margin:10px 0 0">Claude'a yalnızca herkese açık piyasa verisi gider (fiyat ve göstergeler, grafik resmi, mali tablo oranları, değerleme, analist hedefleri, KAP başlıkları). Adet, tutar, maliyet, portföy payı ve notların gönderilmez. Kullanım, Claude Console'a yüklediğin krediden düşer; Claude Pro aboneliğinin kullanım sınırını etkilemez. Anahtar ${ANDROID ? 'yalnızca bu telefonda' : 'yalnızca bu bilgisayarda, şifreli'} saklanır; yedeğe ve eşitlemeye girmez.</p>`;
  b.innerHTML = st.set ? `<p class="sm" style="margin:0 0 10px">Anahtar kayıtlı: <b>${esc(st.masked)}</b>. Grafik yorumu, varlık yorumu ve Asistan bu anahtarla çalışır.</p><div class="row" style="gap:10px;flex-wrap:wrap"><button type="button" class="ghost sm" data-aitest>Bağlantıyı test et</button><button type="button" class="ghost sm" data-aidel>Anahtarı sil</button></div>${sel}<p class="sm" id="aiMsg" style="margin:8px 0 0"></p>${priv}`
    : `<p class="sm" style="margin:0 0 8px">Claude ile grafik yorumu, varlık yorumu ve Asistan. Kullandıkça ödenir (ör. Opus ile bir grafik yorumu ~5 sent). Anahtar almak için:</p>
      <ol class="sm" style="margin:0 0 10px;padding-left:20px"><li><a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a> adresinde hesap aç (Claude hesabından ayrıdır).</li><li>Billing (Faturalama) sayfasından kredi yükle; en az 5 $.</li><li>API Keys → Create Key ile anahtar oluştur, kopyalayıp aşağıya yapıştır ve Kaydet'e bas. Anahtarı kimseyle paylaşma.</li></ol>
      <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><input id="aiKey" type="password" autocomplete="off" spellcheck="false" placeholder="Claude API anahtarı (sk-ant-…)" style="max-width:340px"><button type="button" class="sm" data-aisave>Kaydet ve test et</button></div>${sel}<p class="sm" id="aiMsg" style="margin:8px 0 0"></p>${priv}`;
}
document.addEventListener('change', async e => {
  if (e.target && e.target.id === 'aiModel') { S.settings.ai = { ...(S.settings.ai || {}), cm: e.target.value }; await putSettings(); toast('Model: ' + AIM[aiM()][0]); }
  if (e.target && e.target.id === 'aiImgDef') { S.settings.ai = { ...(S.settings.ai || {}), img: e.target.checked ? 1 : 0 }; await putSettings(); }
});
document.addEventListener('click', async e => {
  const t = e.target; const m = () => $('#aiMsg');
  const q = t.closest('[data-aiask]'); if (q) { aiAsk(q.dataset.aiask); return; }
  if (t.closest('[data-aigo]')) { setTimeout(() => $('#aiSet')?.scrollIntoView({ behavior: 'smooth' }), 400); return; }
  if (t.closest('[data-aisave]')) { const k = ($('#aiKey')?.value || '').trim(); if (!k) return; m().textContent = 'Anahtar deneniyor…'; const r = await window.pusula.aiKeySet(k, aiM()); if (!r.ok) { m().innerHTML = `<span class="dn">${esc(r.err || 'Kaydedilemedi')}</span>`; return; } await rAiSet(); m().innerHTML = `<span class="up">Bağlandı.</span> Kullanılacak model: <b>${esc(r.model)}</b>.`; return; }
  if (t.closest('[data-aitest]')) { m().textContent = 'Deneniyor…'; const r = await window.pusula.aiTest(aiM()); m().innerHTML = r.ok ? `<span class="up">Çalışıyor.</span> Model: <b>${esc(r.model)}</b>.` : `<span class="dn">Çalışmıyor:</span> ${esc(r.err || '')}`; return; }
  if (t.closest('[data-aidel]')) { await window.pusula.aiKeyDel(); toast('Claude anahtarı silindi.'); rAiSet(); }
});

/* ================= Asistan: Claude ile serbest sohbet ================= */
const CH_SYS = `Sen Yatırım Pusulası uygulamasının içindeki Türkçe finans asistanısın. Kullanıcı Türkiye'de yaşayan, orta ve uzun vadeli düşünen bireysel bir yatırımcı.
Kısa, net ve dürüst yaz; gerektiğinde madde işareti kullan. Bilmediğin ya da emin olmadığın şeyi uydurma; "emin değilim" de.
Bilgilerin belli bir tarihe kadardır; güncel fiyat, haber ya da karar soruluyorsa ve internet araması yoksa bunu belirt.
Kullanıcı bir varlığın verisini eklediyse önce ona dayan. Kesin al/sat talimatı verme; artıları, eksileri ve riskleri göster. Yatırım tavsiyesi değildir.`;
let CH = { msgs: [] }, chBusy = false;
try { CH = JSON.parse(localStorage.getItem('asistan') || '{"msgs":[]}'); if (!Array.isArray(CH.msgs)) CH = { msgs: [] }; } catch (e) { CH = { msgs: [] }; }
const chSave = () => { try { CH.msgs = CH.msgs.slice(-80); localStorage.setItem('asistan', JSON.stringify(CH)); } catch (e) { } };
// Güvenli, sade markdown: önce her şey kaçırılır, sonra yalnızca birkaç biçim geri açılır
function md(t) {
  const lines = esc(String(t || '')).replace(/\r/g, '').split('\n'); let out = '', list = null, code = false, buf = [];
  const inl = x => x.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const flushP = () => { if (buf.length) { out += `<p>${inl(buf.join('<br>'))}</p>`; buf = []; } }, flushL = () => { if (list) { out += `<${list.t}>${list.i.map(x => `<li>${inl(x)}</li>`).join('')}</${list.t}>`; list = null; } };
  for (const l of lines) {
    if (/^```/.test(l)) { flushP(); flushL(); out += code ? '</pre>' : '<pre>'; code = !code; continue; }
    if (code) { out += l + '\n'; continue; }
    const h = l.match(/^#{1,4}\s+(.*)$/), ul = l.match(/^\s*[-*•]\s+(.*)$/), ol = l.match(/^\s*\d+[.)]\s+(.*)$/);
    if (h) { flushP(); flushL(); out += `<p><b>${inl(h[1])}</b></p>`; }
    else if (ul || ol) { flushP(); const t = ul ? 'ul' : 'ol'; if (!list || list.t !== t) { flushL(); list = { t, i: [] }; } list.i.push((ul || ol)[1]); }
    else if (!l.trim()) { flushP(); flushL(); }
    else { flushL(); buf.push(l); }
  }
  if (code) out += '</pre>'; flushP(); flushL(); return out;
}
function chMsgHtml(m) {
  if (m.role === 'user') return `<div class="chm u">${esc(m.text).replace(/\n/g, '<br>')}${m.ctxSym ? `<span class="meta">+ ${esc(m.ctxSym)} verisi eklendi</span>` : ''}${m.search ? `<span class="meta">internette arama istendi</span>` : ''}</div>`;
  if (m.role === 'err') return `<div class="chm m err">${esc(m.text)}</div>`;
  return `<div class="chm m">${md(m.text)}${(m.sources || []).length ? `<div class="src"><b>Kaynaklar</b>${m.sources.map(s => `<a href="${esc(s.uri)}" target="_blank" rel="noopener">${esc(s.title)}</a>`).join('')}</div>` : ''}<span class="meta">${esc(m.model || '')}${m.searched ? ' · internette arandı' : ''}${m.note ? ' · ' + esc(m.note) : ''}</span></div>`;
}
const CH_SUG = [['Bu hafta Borsa İstanbul\'da öne çıkan gelişmeler neler?', 1], ['F/K ile PD/DD arasındaki fark ne, hangisine ne zaman bakılır?', 0], ['Altın uzun vadede neden portföyde tutulur, riskleri neler?', 0], ['Para piyasası fonu ile mevduatı vergi açısından karşılaştır.', 0]];
async function rAsistan() {
  const log = $('#chLog'); if (!log) return; const st = window.pusula.aiKeyStatus ? await window.pusula.aiKeyStatus().catch(() => ({ set: false })) : { set: false };
  const sel = $('#chSym'); if (sel && !sel.dataset.ok) { const L = Object.values(S.assets).filter(a => !a.risky && a.type !== 'nakit').sort((a, b) => a.sym.localeCompare(b.sym)); sel.innerHTML = '<option value="">—</option>' + L.map(a => `<option value="${esc(a.sym)}">${esc(a.sym)}${a.name ? ' · ' + esc(String(a.name).slice(0, 28)) : ''}</option>`).join(''); sel.dataset.ok = 1; if (selA && S.assets[selA]) sel.value = selA; }
  if (!st.set) { log.innerHTML = `<div class="chm m">Asistanı kullanmak için önce Claude API anahtarını ekle: <a href="#veri" data-aigo>Ayarlar → Yapay zekâ</a>.</div>`; $('#chComp').hidden = true; return; }
  $('#chComp').hidden = false;
  log.innerHTML = CH.msgs.length ? CH.msgs.map(chMsgHtml).join('') + (chBusy ? '<div class="chm m"><span class="mut">Düşünüyor…</span></div>' : '')
    : `<div class="chm m">Merhaba. Piyasa, bir varlık, bir kavram ya da stratejin hakkında ne istersen sorabilirsin. Bir varlığın uygulamadaki verisini eklemek için aşağıdaki listeden seç; güncel bir konu için "İnternette ara"yı işaretle.</div><div class="chsug">${CH_SUG.map(([q, s]) => `<button type="button" class="ghost" data-chsug="${esc(q)}" data-chs="${s}">${esc(q)}</button>`).join('')}</div>`;
  log.scrollTop = log.scrollHeight;
}
async function chSend() {
  const inp = $('#chIn'), q = (inp.value || '').trim(); if (!q || chBusy) return;
  const sym = $('#chSym').value, search = $('#chSearch').checked; let ctx = null;
  if (sym && S.assets[sym]) { try { if (!KG) await karneGecmisHesapla().catch(() => { }); ctx = aiContext(S.assets[sym]); } catch (e) { } }
  CH.msgs.push({ role: 'user', text: q, at: new Date().toISOString(), ctxSym: ctx ? sym : null, ctx: ctx ? JSON.stringify(ctx) : null, search }); inp.value = ''; chBusy = true; chSave(); rAsistan();
  const msgs = CH.msgs.filter(m => m.role === 'user' || m.role === 'model').map(m => ({ role: m.role, text: m.role === 'user' && m.ctx ? `${m.text}\n\n[Uygulamadaki ${m.ctxSym} verisi]\n${m.ctx}` : m.text }));
  let r; try { r = await window.pusula.aiChat({ system: CH_SYS + `\nBugünün tarihi: ${today()}.`, messages: msgs, search, model: aiM() }); } catch (e) { r = { err: String(e.message || e) }; }
  chBusy = false;
  if (!r || r.err) CH.msgs.push({ role: 'err', text: 'Yanıt alınamadı: ' + ((r && r.err) || 'bilinmeyen hata') });
  else CH.msgs.push({ role: 'model', text: String(r.text).slice(0, 30000), model: r.model, searched: r.searched, sources: r.sources || [], note: r.noSearch || null, at: new Date().toISOString() });
  chSave(); if (view === 'asistan') rAsistan();
}
document.addEventListener('click', e => {
  if (e.target.closest('#chSend')) { chSend(); return; }
  if (e.target.closest('#chNew')) { CH = { msgs: [] }; chSave(); rAsistan(); return; }
  const sg = e.target.closest('[data-chsug]'); if (sg) { $('#chIn').value = sg.dataset.chsug; $('#chSearch').checked = sg.dataset.chs === '1'; $('#chIn').focus(); }
});
document.addEventListener('keydown', e => { if (e.target && e.target.id === 'chIn' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); chSend(); } });

/* ================= Yöntem karnesi ================= */
// 1) İleriye dönük kayıt: her gün (o günün güncellemesinden sonra) her varlığın fiyatı ve puanları saklanır; sonradan gerçekleşen getiriyle karşılaştırılır.
//    Kayıt yalnızca bu cihazda tutulur (eşitlemeye girmez), ayda bir belge: karne/YYYY-MM → { g: { 'YYYY-MM-DD': { SYM: [fiyat, birleşik, teknik, temel, iskonto, piotroski] } } }
async function karneKaydet() {
  if (!db || !DESK || ANDROID) return; const lr = S.settings.lastRefresh, td = today();
  if (!lr || !lr.at) return; { const x = new Date(lr.at); if (`${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` !== td) return; }   // bugün güncelleme yapılmadıysa kaydetme
  const ym = td.slice(0, 7), doc = (S.karne && S.karne[ym]) || { g: {} }, prev = doc.g && doc.g[td];
  if (prev && prev.__at === lr.at) return;
  const snap = { __at: lr.at };
  for (const a of Object.values(S.assets)) {
    if (a.risky) continue; const L = lastOf(a).v; if (!(L > 0)) continue;
    let x = null; try { x = sig(a); } catch (e) { }
    let mos = null; if (a.type === 'hisse') { try { const V = valOf(a); mos = V && !V.few ? +V.mos.toFixed(4) : null; } catch (e) { } }
    let pio = null; if (a.type === 'hisse') { try { const p = C.piotroski({ ...a }); pio = p ? p.score : null; } catch (e) { } }
    snap[a.sym] = [+L.toPrecision(8), x?.comb?.score ?? null, x?.comb?.t?.score ?? null, x?.comb?.f?.score ?? null, mos, pio, a.type[0]];
  }
  if (Object.keys(snap).length < 2) return;
  const g = { ...(doc.g || {}), [td]: snap }; await db.doc('karne/' + ym).set({ g });
  // 3 yıldan eski ayları sil
  const cut = new Date(Date.now() - 3 * 365 * 864e5).toISOString().slice(0, 7); for (const k of Object.keys(S.karne || {})) if (k < cut) db.doc('karne/' + k).delete().catch(() => { });
}
setInterval(() => { karneKaydet().catch(e => console.error('karne', e)); }, 15 * 60e3); setTimeout(() => { karneKaydet().catch(() => { }); }, 20e3);
const KT = { f: 'fon', h: 'hisse', e: 'emtia', c: 'coin', n: 'nakit' };
function karneIleri() {
  const rows = []; const pxAt = (a, d) => { const px = a.px || []; let lo = 0, hi = px.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (px[m][0] >= d) { r = px[m]; hi = m - 1; } else lo = m + 1; } return r; };
  const HZ = [[7, '1 hafta'], [30, '1 ay'], [90, '3 ay']];
  for (const [, doc] of Object.entries(S.karne || {})) for (const [d, snap] of Object.entries(doc.g || {})) for (const [sym, v] of Object.entries(snap)) {
    if (sym === '__at') continue; const a = S.assets[sym]; if (!a || !Array.isArray(v)) continue;
    const o = { sym, d, type: KT[v[6]] || a.type, p0: v[0], comb: v[1], tech: v[2], fs: v[3], mos: v[4], pio: v[5], fw: {} };
    for (const [h] of HZ) { const t = new Date(Date.parse(d) + h * 864e5).toISOString().slice(0, 10); if (t > today()) continue; const r = pxAt(a, t); if (r && r[4] > 0 && o.p0 > 0) o.fw[h] = r[4] / o.p0 - 1; }
    rows.push(o);
  }
  return { rows, HZ, days: new Set(rows.map(r => r.d)).size, from: rows.length ? rows.map(r => r.d).sort()[0] : null };
}
// 2) Geçmiş test: ağır hesap, parça parça; sonuç önbellekte
let KG = null, KGbusy = false, KGh = 126;   // varsayılan vade 6 ay: kullanıcı orta ve uzun vadeli düşünüyor
async function karneGecmisHesapla() {
  if (KGbusy) return; KGbusy = true; const key = JSON.stringify(S.settings.sigW || null) + Object.values(S.assets).map(a => a.sym + ':' + (a.px || []).length + ':' + (a.fin || []).length).join(',');
  if (KG && KG.key === key) { KGbusy = false; return; }
  const obs = [], L = Object.values(S.assets).filter(a => !a.risky && (a.px || []).length >= 260 && a.type !== 'nakit'); let k = 0;
  for (const a of L) { try { obs.push(...C.factorObs(a, { W: S.settings.sigW, inf: isBist(a) ? 0 : .03, rReal: (S.settings.val || {}).r ?? 12, gReal: (S.settings.val || {}).g ?? 2 })); } catch (e) { console.error('karne', a.sym, e); } k++; const box = $('#krGecmis'); if (box && view === 'karne') { const pr = box.querySelector('[data-krp]'); if (pr) pr.textContent = `${k}/${L.length} varlık hesaplandı…`; } await new Promise(r => setTimeout(r, 0)); }
  KG = { key, obs, n: L.length, at: Date.now() }; KGbusy = false; if (view === 'karne') rKarne();
}
const KV = { iyi: ['up', 'İşe yarıyor gibi'], ters: ['dn', 'Ters çalışıyor'], belirsiz: ['mut', 'Belirsiz'], az: ['mut', 'Örnek az'] };
const kvTag = v => `<span class="tag" style="color:var(--${KV[v][0] === 'mut' ? 'mut' : KV[v][0]});box-shadow:inset 0 0 0 1.5px var(--${KV[v][0] === 'mut' ? 'line' : KV[v][0]})">${KV[v][1]}</span>`;
const FACT = [
  { k: 'comb', ad: 'Birleşik sinyal (AL / TUT / SAT)', ex: 'xt', only: null, B: [['AL ve GÜÇLÜ AL', v => v >= 20], ['TUT', v => v > -20 && v < 20], ['SAT ve GÜÇLÜ SAT', v => v <= -20]], ne: 'Sinyal AL iken sonraki getiri, aynı varlığın ortalama getirisinden yüksek mi?' },
  { k: 'tech', ad: 'Teknik puan', ex: 'xt', only: null, B: [['Olumlu (≥ 20)', v => v >= 20], ['Nötr', v => v > -20 && v < 20], ['Olumsuz (≤ −20)', v => v <= -20]], ne: 'Trend, MACD, RSI ve Bollinger birleşimi; zamanlamayı ölçer.' },
  { k: 'mos', ad: 'Adil değer iskontosu', ex: 'x', only: 'hisse', B: [['Ucuz (> %20)', v => v > .2], ['Makul', v => v >= -.15 && v <= .2], ['Pahalı (< −%15)', v => v < -.15]], ne: 'O gün ucuz görünen hisse, aynı ay diğer hisselerden iyi gitti mi? (Sektör ve analist hedefi geçmişte bilinmediği için dışarıda.)' },
  { k: 'fs', ad: 'Temel puan (F/K, PD/DD, kârlılık, borç…)', ex: 'x', only: 'hisse', B: [['Güçlü (≥ 30)', v => v >= 30], ['Orta', v => v > -10 && v < 30], ['Zayıf (≤ −10)', v => v <= -10]], ne: 'Rasyolardan çıkan puan yüksek olan hisseler diğerlerinden iyi gitti mi?' },
  { k: 'pio', ad: 'Piotroski F-skoru', ex: 'x', only: 'hisse', B: [['Yüksek (7–9)', v => v >= 7], ['Orta (4–6)', v => v >= 4 && v <= 6], ['Düşük (0–3)', v => v <= 3]], ne: 'Kârlılık, borç ve verimlilikte iyileşen şirketler diğerlerinden iyi gitti mi?' }
];
const HZAD = { 7: '1 hafta', 21: '1 ay', 30: '1 ay', 63: '3 ay', 90: '3 ay', 126: '6 ay', 252: '12 ay' };
function factorTable(obs, F, h, step) {
  const sub = obs.filter(o => !F.only || o.type === F.only);
  C.factorExcess(sub, h, o => (o.type === 'hisse' ? (S.assets[o.sym] && isBist(S.assets[o.sym]) ? 'bist' : 'yurtdisi') : o.type));
  const R = C.bucketStats(sub, o => o[F.k], F.B, F.ex, h, F.ex === 'x' ? 21 : step);
  return R;
}
function factorHtml(R, F, h) {
  const pc = v => v == null ? '—' : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${fpct(v)}</span>`;
  return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(F.ad)}</b>${kvTag(R.verdict)}</div><p class="xs mut" style="margin:2px 0 8px">${esc(F.ne)} ${F.exText != null ? F.exText : F.ex === 'x' ? 'Getiri, aynı ay aynı piyasadaki diğer hisselerin ortalamasına göre.' : 'Getiri, aynı varlığın bütün dönem ortalamasına göre.'}</p>
  <div class="scroll"><table><thead><tr><th>Grup</th><th class="n">Gözlem</th><th class="n">Varlık</th><th class="n">${HZAD[h]} sonra fark (ort.)</th><th class="n">Pozitif oranı</th></tr></thead><tbody>${R.B.map(b => `<tr><td>${esc(b.lab)}</td><td class="n">${b.n}</td><td class="n">${b.syms || 0}</td><td class="n">${b.n ? pc(b.m) + ` <span class="xs mut">± ${fmt(1.96 * b.se * 100, 1)}</span>` : '—'}</td><td class="n">${b.n ? '%' + fmt(b.hit * 100, 0) : '—'}</td></tr>`).join('')}</tbody></table></div>
  <p class="xs mut" style="margin:6px 0 0">En iyi grup − en kötü grup: <b>${R.spread == null ? '—' : fpct(R.spread)}</b>${R.se ? ` (± ${fmt(1.96 * R.se * 100, 1)} puan, %95 güven)` : ''} · sıralama uyumu (bilgi katsayısı): <b>${R.ic == null ? '—' : fmt(R.ic, 2)}</b> · ${R.syms} varlık, ${R.n} gözlem</p></div>`;
}
function rKarne() {
  const oz = $('#krOzet'), ge = $('#krGecmis'), il = $('#krIleri'), fo = $('#krFon'); if (!oz) return;
  try { rSecim(); } catch (e) { console.error(e); }
  if (!DESK) { oz.innerHTML = '<p class="sm mut" style="margin:0">Karne masaüstü uygulamasında hesaplanır.</p>'; return; }
  // Geçmiş test
  if (!KG) { ge.innerHTML = `<h3>Geçmiş test</h3><p class="sm mut" data-krp>Hesaplanıyor…</p>`; oz.innerHTML = '<h3>Özet</h3><p class="sm mut" style="margin:0">Geçmiş test hesaplanıyor…</p>'; setTimeout(() => karneGecmisHesapla(), 50); }
  else {
    const H = KGh, res = FACT.map(F => ({ F, R: factorTable(KG.obs, F, H, 5) }));
    const span = KG.obs.length ? [KG.obs.map(o => o.d).sort()[0], KG.obs.map(o => o.d).sort().slice(-1)[0]] : null;
    ge.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Geçmiş test</h3><div class="seg" id="krH">${[21, 63, 126, 252].map(h => `<button type="button" data-krh="${h}" class="${h === H ? 'on' : ''}">${HZAD[h]}</button>`).join('')}</div></div>
      <p class="sm mut" style="margin:6px 0 0">${KG.n} varlığın fiyat geçmişinde${span ? ` (${dtr(span[0])} – ${dtr(span[1])})` : ''} her hafta teknik, her ay temel puanlar <b>yalnızca o gün bilinen</b> mali tablolarla yeniden hesaplandı (tablolar dönem sonundan ~2,5 ay sonra açıklanmış sayıldı). Ardından ${HZAD[H]} sonraki getiriye bakıldı.</p>
      ${res.map(x => factorHtml(x.R, x.F, H)).join('')}
      <p class="xs mut" style="margin:12px 0 0">Nasıl okunur: "İşe yarıyor gibi" = en iyi ve en kötü grup arasındaki fark, rastlantıyla açıklanamayacak kadar büyük (yaklaşık %95 güven). "Belirsiz" = fark var ya da yok, ama örnek bunu ayırt etmeye yetmiyor. Kısıtlar: takip listendeki az sayıda hisseyle test edildi; bugün listede olmayan (batmış ya da çıkarılmış) şirketler yok; 2023 öncesi BIST tabloları enflasyon düzeltmesiz.</p>`;
    // Özet
    oz.innerHTML = `<h3>Özet · ${HZAD[H]} vadede</h3><div class="pio" style="gap:8px 20px">${res.map(({ F, R }) => `<div class="row" style="gap:10px;justify-content:space-between;flex-wrap:nowrap"><span class="sm">${esc(F.ad)}</span>${kvTag(R.verdict)}</div>`).join('')}${(() => { const I = karneIleri(); return `<div class="row" style="gap:10px;justify-content:space-between"><span class="sm">İleriye dönük kayıt</span><span class="sm mut">${I.days ? I.days + ' gün kayıt' : 'yeni başladı'}</span></div>`; })()}</div>`;
  }
  try { if (KG) rKarneAyar(); else { const bx = $('#krAyar'); if (bx) bx.innerHTML = '<h3>Sinyal formülü</h3><p class="sm mut" style="margin:0">Geçmiş test bitince öneri çıkar.</p>'; } } catch (e) { console.error(e); }
  // İleriye dönük
  const I = karneIleri(), m30 = I.rows.filter(r => r.fw[30] != null);
  if (!I.days) il.innerHTML = `<h3>İleriye dönük kayıt</h3><p class="sm" style="margin:0">Bugünden itibaren her gün, güncellemeden sonra her varlığın fiyatı, sinyali, adil değer iskontosu ve puanları kaydedilecek. 1 hafta, 1 ay ve 3 ay sonra gerçekleşen getiriyle karşılaştırılacak. Bu, geçmiş testten daha dürüst bir ölçüdür: hiçbir bilgi sonradan eklenemez.</p><p class="xs mut" style="margin:8px 0 0">Kayıt yalnızca bu bilgisayarda tutulur; günlük yedeğe girer, telefona eşitlenmez. İlk kayıt bugünkü veri güncellemesinden sonra oluşur.</p>`;
  else {
    const grp = () => 'tum'; let html = `<h3>İleriye dönük kayıt</h3><p class="sm mut" style="margin:0 0 6px">${dtr(I.from)} tarihinden beri ${I.days} gün, ${new Set(I.rows.map(r => r.sym)).size} varlık kaydedildi.</p>`;
    for (const [h, ad] of I.HZ) {
      const R = I.rows.filter(r => r.fw[h] != null); if (!R.length) { html += `<p class="sm mut" style="margin:6px 0 0">${ad} sonrası: henüz ${ad} dolmadı.</p>`; continue; }
      for (const o of R) o.fw2 = { [h]: o.fw[h] }; const obs = R.map(o => ({ ...o, fw: { [h]: o.fw[h] } }));
      C.factorExcess(obs, h, grp); const F = FACT[0], st = C.bucketStats(obs, o => o.comb, F.B, 'x', h, 1);
      html += factorHtml(st, { ...F, ad: `Birleşik sinyal · ${ad} sonra`, ne: 'Kayıt günündeki sinyale göre.', exText: 'Getiri, aynı ay kaydedilen bütün varlıkların ortalamasına göre.', ex: 'x' }, h).replace(HZAD[h] + ' sonra fark', ad + ' sonra fark');
    }
    il.innerHTML = html;
  }
  try { rKarneAi(); } catch (e) { console.error(e); }
  // Fon tahmini
  const FL = Object.values(S.assets).filter(a => a.type === 'fon' && (a.lest || []).length), px1 = (a, t) => { const p = a.px || [], i = p.findIndex(r => r[0] === t); return i > 0 ? p[i][4] / p[i - 1][4] - 1 : null; };
  const fr = []; for (const a of FL) for (const x of a.lest) { const g = px1(a, x.t); if (g != null) fr.push({ sym: a.sym, e: x.e, g }); }
  const byF = {}; fr.forEach(r => (byF[r.sym] = byF[r.sym] || []).push(r));
  fo.innerHTML = `<h3>Yabancı fon fiyat tahmini</h3>${fr.length ? `<p class="sm mut" style="margin:0 0 8px">Uygulamanın TEFAS açıklamadan önce tahmin ettiği günlük değişim ile gerçekleşen değişim.</p><div class="scroll"><table><thead><tr><th>Fon</th><th class="n">Gün</th><th class="n">Ortalama sapma</th><th class="n">Yön isabeti</th></tr></thead><tbody>${Object.entries(byF).map(([s, L]) => `<tr><td><b>${esc(s)}</b></td><td class="n">${L.length}</td><td class="n">${fmt(L.reduce((t, r) => t + Math.abs(r.g - r.e), 0) / L.length * 100, 2)} puan</td><td class="n">%${fmt(L.filter(r => Math.sign(r.g) === Math.sign(r.e)).length / L.length * 100, 0)}</td></tr>`).join('')}<tr><td><b>Toplam</b></td><td class="n">${fr.length}</td><td class="n"><b>${fmt(fr.reduce((t, r) => t + Math.abs(r.g - r.e), 0) / fr.length * 100, 2)} puan</b></td><td class="n"><b>%${fmt(fr.filter(r => Math.sign(r.g) === Math.sign(r.e)).length / fr.length * 100, 0)}</b></td></tr></tbody></table></div>` : '<p class="sm mut" style="margin:0">Henüz değerlendirilecek fon tahmini yok. Yabancı hisse içeren bir fon takip edildiğinde her gün tahmin kaydedilir.</p>'}`;
}
// Yapay zekâ görüşlerinin isabeti: görüş günündeki fiyattan 1 ay ve 3 ay sonraki getiri, aynı ay verilen bütün görüşlerin ortalamasına göre
function rKarneAi() {
  const box = $('#krAi'); if (!box) return; const R = [];
  const pxAt = (a, d) => { const px = a.px || []; for (const r of px) if (r[0] >= d) return r; return null; };
  for (const a of Object.values(S.assets)) for (const x of a.aiLog || []) { if (!(x.px > 0)) continue; const o = { sym: a.sym, d: x.d, v: x.gorus === 'olumlu' ? 1 : x.gorus === 'olumsuz' ? -1 : 0, fw: {} }; for (const h of [30, 90]) { const t = new Date(Date.parse(x.d) + h * 864e5).toISOString().slice(0, 10); if (t > today()) continue; const r = pxAt(a, t); if (r && r[4] > 0) o.fw[h] = r[4] / x.px - 1; } R.push(o); }
  if (!R.length) { box.innerHTML = '<h3>Yapay zekâ görüşleri</h3><p class="sm mut" style="margin:0">Henüz yapay zekâ yorumu alınmadı. Analiz sayfasında "Yorum al" dediğin her görüş burada izlenecek.</p>'; return; }
  const B = [['Olumlu', v => v > 0], ['Nötr', v => v === 0], ['Olumsuz', v => v < 0]];
  let html = `<h3>Yapay zekâ görüşleri</h3><p class="sm mut" style="margin:0 0 6px">${R.length} görüş, ${new Set(R.map(r => r.sym)).size} varlık. Bir ay dolmadan sonuç çıkmaz.</p>`;
  for (const [h, ad] of [[30, '1 ay'], [90, '3 ay']]) {
    const obs = R.filter(o => o.fw[h] != null).map(o => ({ ...o, fw: { [h]: o.fw[h] } })); if (!obs.length) { html += `<p class="sm mut" style="margin:6px 0 0">${ad} sonrası: henüz dolmadı.</p>`; continue; }
    C.factorExcess(obs, h, () => 'tum'); obs.forEach(o => o.xr = o.x != null ? o.x : o.fw[h]); const st = C.bucketStats(obs, o => o.v, B, 'xr', h, 30);
    html += factorHtml(st, { ad: `Yapay zekâ görüşü · ${ad} sonra`, ne: 'Görüş günündeki fiyattan itibaren getiri.', exText: 'Aynı ay en az 3 görüş varsa onların ortalamasına göre fark, yoksa ham getiri.', ex: 'xr' }, h).replace((HZAD[h] || '') + ' sonra fark', ad + ' sonra fark');
  }
  box.innerHTML = html;
}
/* ---------- Senin seçimlerin: her varlık, aynı para aynı günlerde ölçüte yatırılsaydı? ---------- */
let SCp = 'all';
function benchSeries() {
  const B = S.bench || {}, M = S.macro || {}, o = { xu100: B.xu100 || (M.px && M.px['XU100.IS']), spx: B.spx, gold: B.gold, usd: B.usd };
  const btc = Object.values(S.assets).find(a => a.type === 'coin' && coinB(a.sym) === 'BTC'); if (btc && (btc.px || []).length) o.btc = btc.px.map(x => [x[0], x[4]]);
  else if (M.stress && M.stress['BTC-USD'] && B.usd) o.btc = tlSeries(M.stress['BTC-USD'], B.usd);
  const ppk = (M.ppk || []).slice().sort((a, b) => a[0].localeCompare(b[0])); if (ppk.length) { const out = []; let v = 100, k = 0, r = ppk[0][1]; const d0 = Date.parse(ppk[0][0]), dE = Date.now(); for (let t = d0; t <= dE; t += 864e5) { const d = new Date(t).toISOString().slice(0, 10); while (k < ppk.length && ppk[k][0] <= d) r = ppk[k++][1]; v *= Math.pow(1 + r / 100, 1 / 365); out.push([d, v]); } o.faiz = out; }
  return o;
}
const BNAD = { xu100: 'BIST 100', spx: 'S&P 500 (TL)', gold: 'Gram altın', usd: 'Dolar', btc: 'Bitcoin (TL)', faiz: 'Politika faizi' };
const bnAd = k => Array.isArray(k) ? k.map(([kk, w]) => `%${Math.round(w * 100)} ${BNAD[kk]}`).join(' + ') : BNAD[k] || k;
function benchOfAsset(a) {
  if (a.type === 'hisse') return isBist(a) ? 'xu100' : 'spx';
  if (a.type === 'emtia') return 'gold'; if (a.type === 'coin') return 'btc';
  if (a.type === 'fon') { let r = null; try { r = fonRows().find(x => x.kod === a.sym); } catch (e) { } const t = ((r ? r.tur + ' ' + r.ad : '') + ' ' + (a.name || '')).toLocaleLowerCase('tr-TR');
    if (/para piyasas|kısa vadeli|likit/.test(t)) return 'faiz';
    if (/eurobond|döviz|dolar/.test(t)) return 'usd';
    if (/altın|kıymetli|gümüş/.test(t)) return 'gold';
    if (/yabancı|global|abd|amerika|nasdaq|s&p|yurt ?dışı/.test(t)) return 'spx';
    if (/borçlanma|tahvil|bono|kira sertifika|sukuk/.test(t)) return 'faiz';
    if (/hisse/.test(t)) return 'xu100';
    return [['xu100', .5], ['faiz', .5]]; }
  return null;
}
function rSecim() {
  const box = $('#krSecim'); if (!box) return; const tx = TX(); if (!tx.length) { box.innerHTML = '<h3>Senin seçimlerin</h3><p class="sm mut" style="margin:0">İşlem girildikçe burada, aldığın her varlığın aynı parayla basit bir alternatife (BIST 100, altın, faiz…) göre ne kadar kazandırdığı görünecek.</p>'; return; }
  const bench = benchSeries(), px = {}, benchOf = {}, has = k => Array.isArray(k) ? k.every(([kk]) => (bench[kk] || []).length) : (bench[k] || []).length;
  for (const a of Object.values(S.assets)) { px[a.sym] = (a.px || []).map(x => [x[0], x[4]]); let k = benchOfAsset(a); if (k && !has(k)) k = Array.isArray(k) ? (has('xu100') ? 'xu100' : null) : k === 'faiz' && has('usd') ? null : null; benchOf[a.sym] = k; }
  const td = today(), from = SCp === 'all' ? null : new Date(Date.now() - (SCp === '3y' ? 3 * 365 : 365) * 864e5).toISOString().slice(0, 10);
  let R = null; try { R = C.selectionAttr({ tx, divs: Object.values(S.divs || {}), px, bench, benchOf, to: td, from }); } catch (e) { console.error(e); }
  const seg = `<div class="seg">${[['all', 'Tümü'], ['3y', 'Son 3 yıl'], ['1y', 'Son 12 ay']].map(([k, l]) => `<button type="button" data-scp="${k}" class="${SCp === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (!R || !R.rows.length) { box.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Senin seçimlerin</h3>${seg}</div><p class="sm mut" style="margin:8px 0 0">Bu dönem için hesaplanacak işlem ya da ölçüt verisi yok (ölçüt serileri ilk tam güncellemeden sonra gelir).</p>`; return; }
  const by = {}; for (const r of R.rows) { const t = S.assets[r.sym]?.type || 'diger'; by[t] = (by[t] || 0) + r.ex; }
  const pc = v => v == null ? '—' : `<span class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${fpct(v)}</span>`, tl = v => `<b class="${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${v >= 0 ? '+' : '−'}${fm(Math.abs(v))}</b>`;
  const win = R.rows.filter(r => r.ex > 0).length;
  box.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Senin seçimlerin · aynı para ölçüte yatırılsaydı</h3>${seg}</div>
    <p style="margin:10px 0 4px;font-size:16px">Seçimlerin, aynı günlerde aynı tutarı ölçütlere yatırmaya göre toplam ${tl(R.ex)} ${R.ex >= 0 ? 'fazla kazandırdı' : 'daha az kazandırdı'}.</p>
    <p class="sm mut" style="margin:0 0 6px">${R.rows.length} varlığın ${win}'i ölçütünü geçti · sınıflara göre: ${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${CLS_AD[k] || k} ${tl(v)}`).join(' · ')}</p>
    <div class="scroll"><table><thead><tr><th>Varlık</th><th>Ölçüt</th><th class="n">Başlangıç</th><th class="n">Yatırılan</th><th class="n">Getirin</th><th class="n">Ölçüt</th><th class="n">Fark (TL)</th></tr></thead><tbody>
    ${R.rows.map(r => `<tr><td>${ico(S.assets[r.sym]?.type, r.sym)}<b>${esc(r.sym)}</b>${r.open ? '' : ' <span class="xs mut">kapandı</span>'}</td><td class="sm">${esc(bnAd(r.bench))}</td><td class="n">${esc(dtr(r.from))}</td><td class="n">${fm(r.inv)}</td><td class="n">${pc(r.r)}</td><td class="n">${pc(r.rb)}</td><td class="n">${tl(r.ex)}</td></tr>`).join('')}</tbody></table></div>
    <p class="xs mut" style="margin:8px 0 0">Nasıl hesaplanır: her alımda aynı TL o varlığın ölçütüne, her satış ve temettüde aynı TL ölçütten çekilmiş sayılır ("gölge portföy"). Fark = bugünkü gerçek değer − gölge portföyün bugünkü değeri (satılan pozisyonda gerçek değer 0, satıştan gelen para iki tarafta da aynı). Getiri, toplam yatırılana göre basit getiridir (yıllıklandırılmamış). Ölçüt türe göre otomatik: BIST hissesi → BIST 100, yurt dışı → S&P 500 (TL), emtia → gram altın, kripto → Bitcoin, para piyasası ve borçlanma fonu → politika faizi (brüt), karma ve değişken fon → yarı BIST 100 yarı faiz. Vergi ve stopaj dahil değil.</p>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-scp]'); if (b) { SCp = b.dataset.scp; rSecim(); } });
// Sinyal formülünü karneye göre ayarla: öneri, görmediği dönemde deneme sonucu, uygula / varsayılana dön
const grpH = o => (o.type === 'hisse' ? (S.assets[o.sym] && isBist(S.assets[o.sym]) ? 'bist' : 'yurtdisi') : o.type);
function rKarneAyar() {
  const box = $('#krAyar'); if (!box) return; if (!KG) { box.innerHTML = '<h3>Sinyal formülü</h3><p class="sm mut" style="margin:0">Geçmiş test bitince öneri çıkar.</p>'; return; }
  const cal = C.calibrate(KG.obs, KGh, grpH), cur = C.weightsOf(S.settings.sigW), W = cal.W, on = !!S.settings.sigW;
  const pc = v => Math.round(v * 100), icS = r => r && r.ic != null ? `${r.ic > 0 ? '+' : ''}${fmt(r.ic, 2)}${Math.abs(r.t) >= 2 ? '' : ' <span class="xs mut">(anlamsız)</span>'}` : '—';
  const fdesc = w => `Hisse: <b>%${pc(w.t)} teknik + %${pc(w.f)} temel</b>${w.dc < 1 ? `, puan ×${fmt(w.dc, 2)} (güven düşük)` : ''} · Fon, emtia, kripto: <b>teknik${w.dt < 1 ? ` ×${fmt(w.dt, 2)}` : ''}</b>`;
  const V = { iyi: ['up', 'Önerilen ağırlıklar, görmediği dönemde varsayılandan anlamlı biçimde daha iyi sıraladı.'], ayni: ['mut', 'Görmediği dönemde varsayılanla aynı başarıda; değiştirmenin faydası belirsiz.'], zayif: ['mut', 'Görmediği dönemde biraz daha iyi göründü, ama fark anlamlı değil (rastlantı olabilir). Uygulamak isteğe bağlı; bekleyip ileriye dönük kayıtla doğrulamak daha sağlam.'], kotu: ['dn', 'Görmediği dönemde varsayılandan kötü; önerilmez (geçmişe fazla uyum riski).'], az: ['mut', 'Deneme dönemi için veri az; karar vermek erken.'] }[cal.verdict];
  const CI = C.componentIC(KG.obs, KGh, grpH), row = r => `<tr><td>${esc(r.k)}</td><td class="n">${r.n}</td><td class="n">${icS(r)}</td></tr>`;
  box.innerHTML = `<h3>Sinyal formülü · karneye göre ayar</h3>
    <p class="sm" style="margin:0 0 4px">Şu an: ${fdesc(cur)}${on ? ` <span class="tag" style="margin-left:6px">ayarlı · ${esc(dtr(S.settings.sigW.at || today()))}</span>` : ' <span class="xs mut">(varsayılan)</span>'}</p>
    <p class="sm" style="margin:0 0 10px">Karnenin önerisi (${HZAD[KGh]} vade): ${fdesc(W)}</p>
    <div class="scroll"><table><thead><tr><th>Bileşen</th><th class="n">Gözlem</th><th class="n">Bilgi katsayısı (tüm dönem)</th></tr></thead><tbody>
      <tr><td>Teknik puan · hisse seçimi</td><td class="n">${cal.all.t.n}</td><td class="n">${icS(cal.all.t)}</td></tr>
      <tr><td>Temel puan · hisse seçimi</td><td class="n">${cal.all.f.n}</td><td class="n">${icS(cal.all.f)}</td></tr>
      <tr><td>Teknik puan · fon, emtia, kripto zamanlaması</td><td class="n">${cal.all.tt.n}</td><td class="n">${icS(cal.all.tt)}</td></tr></tbody></table></div>
    <p class="sm" style="margin:10px 0 4px"><b>Görmediği dönemde deneme</b> (${esc(dtr(cal.cut))} sonrası; ağırlıklar yalnızca öncesiyle bulundu): varsayılan formül ${icS(cal.test.def)}, önerilen ${icS(cal.test.yeni)}.</p>
    <p class="sm ${V[0]}" style="margin:0 0 10px">${V[1]}</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><button type="button" class="${cal.verdict === 'kotu' ? 'ghost ' : ''}sm" data-sigw="uygula">Önerilen formülü uygula</button>${on ? '<button type="button" class="ghost sm" data-sigw="sifirla">Varsayılana dön (%60 / %40)</button>' : ''}</div>
    <details style="margin-top:12px"><summary class="sm">Hangi gösterge işe yaradı? (bileşen bazında)</summary>
      <div class="grid g2" style="gap:16px;margin-top:8px"><div><b class="sm">Teknik parçalar (zamanlama)</b><div class="scroll"><table><thead><tr><th>Parça</th><th class="n">Gözlem</th><th class="n">Bilgi kats.</th></tr></thead><tbody>${CI.tek.map(row).join('')}</tbody></table></div></div>
      <div><b class="sm">Temel puan kalemleri (hisse seçimi)</b><div class="scroll"><table><thead><tr><th>Kalem</th><th class="n">Gözlem</th><th class="n">Bilgi kats.</th></tr></thead><tbody>${CI.tem.map(row).join('') || '<tr><td colspan="3" class="mut">Veri yok</td></tr>'}</tbody></table></div></div></div>
      <p class="xs mut" style="margin:6px 0 0">Bilgi katsayısı: puan ile sonraki 3 ay getirisi arasındaki sıra uyumu (−1…+1). +0,05 bile piyasada anlamlı sayılır; "anlamsız" = rastlantıdan ayırt edilemiyor. Bu tablo bilgi içindir; kalemler tek tek ağırlıklandırılmaz (az veriyle geçmişe fazla uyum riski).</p></details>
    <p class="xs mut" style="margin:10px 0 0">Nasıl çalışır: her bileşenin bilgi katsayısı ölçülür ve anlamlılığıyla tartılır. Varsayılan %60/%40 bir başlangıç kanıtı sayılır; yalnızca anlamlı ve güçlü kanıt ağırlığı kaydırır, ters çalışan bileşen sıfıra iner (tersine çevrilmez). Değer kanıtı olmayan puan en fazla yarıya sönümlenir, sinyaller TUT'a yaklaşır. Uygulanan formül ana sayfa, Varlıklar, Analiz, bildirimler ve ileriye dönük kayıtta kullanılır.</p>`;
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-sigw]'); if (!b) return;
  if (b.dataset.sigw === 'uygula') { const cal = C.calibrate(KG.obs, KGh, grpH); S.settings.sigW = { ...cal.W, at: today(), h: KGh, verdict: cal.verdict }; }
  else delete S.settings.sigW;
  await putSettings(); cache = new WeakMap(); KG = null; toast(S.settings.sigW ? 'Sinyal formülü karneye göre ayarlandı.' : 'Varsayılan formüle dönüldü.'); render(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-krh]'); if (b) { KGh = +b.dataset.krh; rKarne(); } });

/* ---------- Tema (Açık / Gri / Koyu; seçim yoksa sistem) ---------- */
(function tema() {
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const set = (t, save) => {
    const ok = t === 'light' || t === 'dark' || t === 'gray';
    if (ok) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    if (save) try { localStorage.setItem('tema', t); } catch (e) { }
    const eff = ok ? t : (mq.matches ? 'dark' : 'light');
    document.querySelectorAll('#thm button').forEach(b => b.classList.toggle('on', b.dataset.t === eff));
  };
  let cur = 'auto'; try { cur = localStorage.getItem('tema') || 'auto'; } catch (e) { }
  set(cur); mq.addEventListener && mq.addEventListener('change', () => { let c = 'auto'; try { c = localStorage.getItem('tema') || 'auto'; } catch (e) { } set(c); });
  document.querySelectorAll('#thm button').forEach(b => b.addEventListener('click', () => { set(b.dataset.t, true); render(); }));
})();


/* ---------- Bildirim detayı: sağdan açılan panel ---------- */
// Dışarıdan gelen HTML'i (KAP metni) güvenli hale getir: yalnızca metin biçimi etiketleri, hiçbir öznitelik yok
const SAFE_TAGS = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'DIV', 'SPAN']);
function safeHtml(h) {
  const doc = new DOMParser().parseFromString('<body>' + String(h || '') + '</body>', 'text/html'), out = document.createElement('div');
  const walk = (src, dst) => { for (const n of src.childNodes) {
    if (n.nodeType === 3) dst.appendChild(document.createTextNode(n.nodeValue));
    else if (n.nodeType === 1) { if (SAFE_TAGS.has(n.tagName)) { const e = document.createElement(n.tagName); const cs = n.getAttribute('colspan'), rs = n.getAttribute('rowspan'); if (cs && /^\d{1,2}$/.test(cs)) e.setAttribute('colspan', cs); if (rs && /^\d{1,2}$/.test(rs)) e.setAttribute('rowspan', rs); walk(n, e); dst.appendChild(e); } else if (!/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|SVG|MATH|NOSCRIPT)$/.test(n.tagName)) walk(n, dst); }
  } };
  walk(doc.body, out); return out.innerHTML;
}
(function detay() {
  const box = $('#det'); if (!box) return;
  const close = () => { box.classList.remove('on'); box.setAttribute('aria-hidden', 'true'); };
  box.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('on')) close(); });
  async function open(idx, title, u) {
    const n = (S.news || []).find(x => String(kapIdx(x)) === String(idx)) || {};
    $('#detT').textContent = n.t || (title && title.length > 14 ? title : '') || 'KAP bildirimi';
    $('#detM').textContent = [n.d ? dtr(n.d) : '', (n.ilgili || []).join(', '), KAP_TIP[n.tip] || 'KAP'].filter(Boolean).join(' · ');
    $('#detB').innerHTML = '<p class="mut">Bildirim KAP\'tan alınıyor…</p>';
    box.classList.add('on'); box.setAttribute('aria-hidden', 'false');
    const actions = `<div class="row" style="margin-top:18px"><button class="ghost sm" data-pdf="${esc(idx)}">Bildirimin tamamını PDF olarak aç</button><a class="btn ghost" style="min-height:36px;font-size:14px" href="${esc(u || ('https://www.kap.org.tr/tr/Bildirim/' + idx))}" target="_blank" rel="noopener">KAP'ta aç</a></div>`;
    try {
      const d = await window.pusula.detail(idx);
      if (!n.t && d.summary) $('#detT').textContent = d.summary;
      const parts = [];
      if (d.summary) parts.push(`<p><b>${esc(d.summary)}</b></p>`);
      for (const b of d.blocks || []) parts.push(`<div>${safeHtml(b)}</div>`);
      if (d.html) parts.push(`<div class="kapx">${safeHtml(d.html)}</div>`);
      if (d.fields && d.fields.length) parts.push(`<table><tbody>${d.fields.map(([k, v]) => `<tr><th style="white-space:normal;width:45%">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`);
      if (d.files && d.files.length) parts.push(`<h3 style="margin-top:18px">Ekler</h3><div class="att">${d.files.map(f => `<button class="ghost sm" data-att="${esc(f.id)}" data-name="${esc(f.name)}">${esc(f.name)}</button>`).join(' ')}</div>`);
      if (!d.blocks?.length && !d.fields?.length && !d.html) parts.push(`<p class="mut">${d.files && d.files.length ? 'Bu bildirimin içeriği ek dosyada; yukarıdaki eke tıklayınca program içinde açılır.' : 'Bu bildirimin metni yok; tamamını aşağıdan PDF olarak açabilirsin.'}</p>`);
      $('#detB').innerHTML = parts.join('') + actions;
    } catch (e) {
      $('#detB').innerHTML = `<p>İçerik alınamadı: ${esc(e.message || String(e))}</p>` + actions;
    }
  }
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-det]'); if (a) { e.preventDefault(); open(a.dataset.det, a.textContent, a.dataset.u); return; }
    const f = e.target.closest('[data-att],[data-pdf]'); if (!f || !box.contains(f)) return;
    f.disabled = true; const t0 = f.textContent; f.textContent = 'Açılıyor…';
    try { await window.pusula.attachment(f.dataset.pdf ? { index: f.dataset.pdf } : { id: f.dataset.att, name: f.dataset.name }); }
    catch (er) { toast('Açılamadı: ' + (er.message || er)); }
    f.disabled = false; f.textContent = t0;
  });
})();

/* ---------- Otomatik güncelleme bildirimi ---------- */
if (DESK && window.pusula.onUpdate) {
  const show = d => {
    if (!d) return;
    if (ANDROID) {
      const go = $('#updGo'); go.disabled = false;
      if (d.state === 'ready') { $('#updMsg').innerHTML = `<b>Yeni sürüm hazır: ${esc(d.version)}</b><br><span class="xs mut">İndirildi. "Kur"a dokun; Android kurulumu onaylamanı isteyecek. Verilerin korunur.</span>`; go.textContent = 'Kur'; }
      else if (d.state === 'ask') { $('#updMsg').innerHTML = `<b>Yeni sürüm var: ${esc(d.version)}</b><br><span class="xs mut">Mobil veridesin. İndirme yaklaşık ${fmt(d.mb || 4.5, 1)} MB. Şimdi indirilsin mi? Wi-Fi'a bağlanınca kendiliğinden de iner.</span>`; go.textContent = 'Mobil veriyle indir'; }
      else if (d.state === 'downloading') { $('#updMsg').innerHTML = `<b>Yeni sürüm indiriliyor: ${esc(d.version)}</b><br><span class="xs mut">%${d.percent || 0}</span>`; go.disabled = true; go.textContent = 'İndiriliyor…'; }
      else if (d.state === 'error') { $('#updMsg').innerHTML = `<b>Güncelleme indirilemedi</b><br><span class="xs mut">${esc(d.message || '')}</span>`; go.textContent = 'Tekrar dene'; }
      else return;
      $('#upd').hidden = false;
      // Ayarlar'daki sürüm satırında da kalıcı düğme
      const dv = $('#deskVer'); if (dv && !$('#updInl')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'updInl'; b.className = 'sm'; b.style.marginLeft = '8px'; b.addEventListener('click', () => { b.disabled = true; window.pusula.updateInstall(); }); dv.after(b); }
      const bi = $('#updInl'); if (bi) { bi.disabled = d.state === 'downloading'; bi.textContent = d.state === 'ready' ? `${d.version} sürümünü kur` : d.state === 'downloading' ? `İndiriliyor %${d.percent || 0}` : d.state === 'ask' ? `${d.version} sürümünü indir ve kur` : 'Güncellemeyi tekrar dene'; }
      return;
    }
    if (d.state !== 'ready') return; $('#updMsg').innerHTML = `<b>Yeni sürüm hazır: ${esc(d.version)}</b><br><span class="xs mut">İndirildi. Şimdi kurabilir ya da programı kapattığında otomatik kurulmasını bekleyebilirsin.</span>`; $('#upd').hidden = false;
  };
  window.pusula.onUpdate(show); window.pusula.updateStatus().then(v => v && show(ANDROID ? v : { state: 'ready', version: v.version })).catch(() => { });
  $('#updGo').addEventListener('click', () => { $('#updGo').disabled = true; if (!ANDROID) $('#updGo').textContent = 'Kuruluyor…'; window.pusula.updateInstall(); });
  $('#updLater').addEventListener('click', () => { $('#upd').hidden = true; });
}

}
