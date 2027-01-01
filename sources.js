// Veri kaynakları: herkese açık servislere düz istekler.
// Hisse (BIST), altın, gümüş, kur: Yahoo Finance grafik servisi
// Coin: Yahoo Finance (USD fiyatı × USD/TRY)
// Bildirimler: KAP'ın herkese açık bildirim listesi
// Fon fiyatları: TEFAS'ın herkese açık fon fiyat servisi (fonFiyatBilgiGetir); TEFAS Excel içe aktarma yedek olarak kalır.
// Fon içerikleri: KAP fon bildirimleri (funds/byCriteria) → aylık Portföy Dağılım Raporu PDF eki → pdr.js
// Bildirim detayı: KAP bildirim sayfasındaki açıklama metni ve ekleri
// Mali tablolar: KAP'a gönderilen finansal raporların İş Yatırım'daki herkese açık mali tablo servisi (MaliTablo).

const UA = 'YatirimPusulasi/1.0 (masaustu)';
const pdr = require('./pdr');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const isoUTC = d => d.toISOString().slice(0, 10);
const trDate = d => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
const sid = s => String(s).toUpperCase().replace(/[^A-Z0-9_~:@+-]/g, '-').slice(0, 120) || 'X';

/* ---------- Veri sağlığı: her isteği kaynağa göre say (başarılı/başarısız, son hata) ---------- */
const SRC_AD = [[/(^|\.)borsaistanbul\.com$/, 'Borsa İstanbul (gün sonu bülteni)'], [/^api\.nasdaq\.com$/, 'Nasdaq (yedek fiyat)'], [/btcturk\.com$/, 'BtcTurk (yedek fiyat)'], [/coinbase\.com$/, 'Coinbase (yedek fiyat)'], [/frankfurter\.app$/, 'Frankfurter / ECB kurları (yedek)'], [/(^|\.)hedeffiyat\.com\.tr$/, 'Hedef Fiyat (aracı kurum hedefleri)'], [/^news\.google\.com$/, 'Google Haberler'], [/^www\.google\.com$/, 'Logo (site simgeleri)'], [/(^|\.)yahoo\.com$/, 'Yahoo Finance'], [/tefas\.gov\.tr$/, 'TEFAS'], [/isyatirim\.com\.tr$/, 'İş Yatırım'], [/kap\.org\.tr$/, 'KAP'], [/^evds\d\.tcmb\.gov\.tr$/, 'TCMB EVDS'], [/tcmb\.gov\.tr$/, 'TCMB'], [/cftc\.gov$/, 'CFTC'], [/coingecko\.com$/, 'CoinGecko'], [/okx\.com$/, 'OKX'], [/alternative\.me$/, 'Korku-açgözlülük endeksi'], [/sec\.gov$/, 'SEC'], [/github\.com$/, 'GitHub (güncelleme)']];
let HEALTH = {};
const srcOf = u => { try { const h = new URL(u).hostname; const m = SRC_AD.find(([re]) => re.test(h)); return m ? m[1] : h; } catch (e) { return 'diğer'; } };
// nf: "bulunamadı" (404/410) — kaynak çalışıyor, ama o sembol/veri onda yok; kaynak hatası sayılmaz
function hMark(u, ok, err, nf) {
  const k = srcOf(u), h = HEALTH[k] = HEALTH[k] || { ok: 0, fail: 0, nf: 0 };
  if (nf) { h.nf = (h.nf || 0) + 1; let p = ''; try { const x = new URL(u); p = decodeURIComponent(x.pathname).split('/').filter(Boolean).slice(-2).join('/'); } catch (e) { } h.lastNf = (p + ' ' + (err || '')).trim().slice(0, 120); h.lastNfAt = new Date().toISOString(); }
  else if (ok) { h.ok++; h.lastOk = new Date().toISOString(); } else { h.fail++; h.lastErr = String(err || '').slice(0, 160); h.lastErrAt = new Date().toISOString(); try { const x = new URL(u); h.lastErrPath = decodeURIComponent(x.pathname).split('/').filter(Boolean).slice(-3).join('/').slice(0, 100); } catch (e) { } }
}
const fetch0 = globalThis.fetch;
const fetch = async (u, o) => {
  try { const r = await fetch0(u, o); hMark(String(u), r.ok || (r.status >= 300 && r.status < 400), r.ok ? null : `HTTP ${r.status}`, r.status === 404 || r.status === 410); return r; }
  catch (e) { hMark(String(u), false, e && (e.cause && e.cause.code || e.name === 'TimeoutError' && 'zaman aşımı' || e.message)); throw e; }
};
const healthReset = () => { HEALTH = {}; };
const healthSnap = () => JSON.parse(JSON.stringify(HEALTH));

/* ---------- TCMB EVDS (anahtar istek başlığında; önce EVDS 3, olmazsa EVDS 2) ---------- */
const EVDS_BASES = ['https://evds3.tcmb.gov.tr/igmevdsms-dis/', 'https://evds2.tcmb.gov.tr/service/evds/'];
const dmy = d => { const x = typeof d === 'string' ? new Date(d) : d; return `${String(x.getDate()).padStart(2, '0')}-${String(x.getMonth() + 1).padStart(2, '0')}-${x.getFullYear()}`; };
async function evds(codes, start, end, key, extra = '') {
  if (!key) throw new Error('EVDS anahtarı yok');
  const q = `series=${codes.join('-')}&startDate=${dmy(start)}&endDate=${dmy(end)}&type=json${extra}`;
  let lastErr = null;
  for (const base of EVDS_BASES) {
    try {
      const r = await fetch(base + q, { headers: { key, 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) { lastErr = lastErr || new Error(`${new URL(base).hostname} ${r.status}${r.status === 403 ? ' (anahtar geçersiz ya da yetkisiz)' : ''}`); continue; }
      if (!/json/.test(r.headers.get('content-type') || '')) { lastErr = lastErr || new Error(`${new URL(base).hostname} JSON dönmedi`); continue; }
      const j = await r.json(), items = j.items || [];
      const iso = t => { let m = String(t).match(/^(\d{2})-(\d{2})-(\d{4})$/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; m = String(t).match(/^(\d{4})-(\d{1,2})$/); return m ? `${m[1]}-${m[2].padStart(2, '0')}` : String(t); };
      const out = {}; for (const c of codes) { const f = c.replace(/\./g, '_'); out[c] = items.map(it => [iso(it.Tarih), it[f] == null || it[f] === '' ? null : +String(it[f]).replace(',', '.')]).filter(x => x[1] != null && !isNaN(x[1])); }
      return { base, series: out };
    } catch (e) { lastErr = lastErr || e; }
  }
  throw lastErr || new Error('EVDS erişilemedi');
}
// Makro panel için EVDS serileri (seri kodları EVDS 3 meta verisinden doğrulandı, 12.2026)
const EVDS_MACRO = { res: 'TP.AB.TOPLAM', fStk: 'TP.MKNETHAR.M7', fBond: 'TP.MKNETHAR.M8', dep3: 'TP.TRY.MT02', depAll: 'TP.TRY.MT06', lCons: 'TP.KTFTUK', lCom: 'TP.KTF17', reer: 'TP.RK.T1.Y', ca: 'TP.ODANA6.Q01', kko: 'TP.KKO2.IS.TOP', conf: 'TP.TG2.Y01', ip: 'TP.TSANAYMT2021.BCD', unemp: 'TP.MEA.TOPLAM.TIG08', card: 'TP.KKHARTUT.KT1' };
async function evdsMacro(key) {
  const end = new Date(), start = new Date(Date.UTC(end.getFullYear() - 4, 0, 1)), out = {}, errs = [];
  for (const [k, c] of Object.entries(EVDS_MACRO)) { try { const r = await evds([c], start, end, key); out[k] = r.series[c] || []; } catch (e) { errs.push(`${c}: ${e.message || e}`); } }
  return { at: new Date().toISOString(), s: out, errs };
}
async function evdsTest(key) {
  const end = new Date(), start = new Date(Date.now() - 20 * 864e5);
  const r = await evds(['TP.DK.USD.S.YTL'], start, end, key); const s = r.series['TP.DK.USD.S.YTL'] || [];
  return { ok: s.length > 0, base: new URL(r.base).hostname, n: s.length, last: s[s.length - 1] || null };
}

async function getJSON(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return r.json();
}

async function getBuf(url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { 'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9', ...(opts.headers || {}) }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/* ---------- Borsa İstanbul gün sonu bülteni (resmi, açık): Yahoo'da olmayan BIST araçları için ----------
   thbYYYYMMDD1.zip → ';' ayrılmış CSV. Gayrimenkul sertifikaları ".G" (DMLKT.G), BYF'ler ".F" (GMSTR.F), paylar ".E". Bülten işlem günü akşamı yayımlanır. */
async function unzipFirst(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength); let e = buf.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip okunamadı');
  const cd = dv.getUint32(e + 16, true), method = dv.getUint16(cd + 10, true), comp = dv.getUint32(cd + 20, true), lo = dv.getUint32(cd + 42, true);
  const st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = buf.subarray(st, st + comp);
  if (method === 0) return data; if (method !== 8) throw new Error('zip yöntemi desteklenmiyor');
  const out = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return new Uint8Array(out);
}
const BUL = new Map(), BIST_WANT = new Set();   // tarih → { t, rows: Map(kod → [a, y, d, k, adet]) } ; yalnız istenen kodlar ve keşif önekleri saklanır
const bulNum = x => { const v = +x; return isFinite(v) ? v : 0; };
async function bistBulletin(d) {
  const c0 = BUL.get(d); if (c0 && [...BIST_WANT].every(k => c0.w.has(k)) && (c0.rows || Date.now() - c0.t < 3600e3)) return c0.rows;   // yok (tatil/henüz yayımlanmadı) bilgisi 1 saat saklanır
  const [y, m, dd] = d.split('-'); let rows = null;
  try {
    const b = await getBuf(`https://www.borsaistanbul.com/data/thb/${y}/${m}/thb${y}${m}${dd}1.zip`);
    if (b[0] === 0x50 && b[1] === 0x4b) { const txt = new TextDecoder('latin1').decode(await unzipFirst(b)); rows = new Map();
      for (const line of txt.split(/\r?\n/)) { const c = line.split(';'); if (c.length < 29 || c[0] !== d) continue; const k = c[1], base = k.split('.')[0];
        if (BIST_WANT.has(k) || BIST_WANT.has(base)) rows.set(k, [bulNum(c[17]), bulNum(c[20]), bulNum(c[19]), bulNum(c[21]), bulNum(c[28]), c[2]]); } }
  } catch (e) { if (!/ 404$/.test(String(e.message))) throw e; }
  BUL.set(d, { t: Date.now(), rows, w: new Set(BIST_WANT) }); return rows;
}
const ymdUTC = t => new Date(t).toISOString().slice(0, 10);
function bizDaysBack(n) { const out = []; let t = Date.now() + 3 * 3600e3; while (out.length < n) { const d = new Date(t); if (![0, 6].includes(d.getUTCDay())) out.push(ymdUTC(t)); t -= 864e5; } return out; }
// Kod bul: kullanıcının yazdığı (DMLKT, DMLKTG, DMLKT.G) için son bültende ".E/.F/.G" sırasıyla ara
async function bistFind(sym) {
  const base = String(sym).toUpperCase().replace(/\.(E|F|G|IS)$/, ''), bases = [...new Set([base, /^[A-Z]{4,5}[EFG]$/.test(base) ? base.slice(0, -1) : null].filter(Boolean))];
  bases.forEach(b => BIST_WANT.add(b));
  for (const d of bizDaysBack(6)) { const r = await bistBulletin(d); if (!r) continue; for (const b of bases) for (const sfx of ['E', 'F', 'G']) if (r.has(`${b}.${sfx}`)) return { code: `${b}.${sfx}`, name: r.get(`${b}.${sfx}`)[5] }; if (r.size) return null; }
  return null;
}
// Günlük satırlar [tarih, açılış, yüksek, düşük, kapanış, adet]; ilk eklemede ~6 hafta, sonra yalnız eksik günler
async function bistHist(code, have) {
  BIST_WANT.add(code); const last = have && have.length ? have[have.length - 1][0] : null, n = last ? Math.min(30, Math.ceil((Date.now() - Date.parse(last)) / 864e5) + 1) : 30, out = [];
  const days = bizDaysBack(n).filter(d => !last || d > last); let k = 0;   // 4 bülten aynı anda indirilir (ilk eklemede 30 gün)
  const worker = async () => { while (k < days.length) { const d = days[k++]; const r = await bistBulletin(d); const x = r && r.get(code); if (x && x[3] > 0) out.push([d, x[0] || x[3], x[1] || x[3], x[2] || x[3], x[3], x[4]]); } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return out.sort((a, b) => a[0].localeCompare(b[0]));
}

/* ---------- Yahoo Finance ---------- */
async function yahoo(symbol, range) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d&includePrePost=false`);
  const res = j && j.chart && j.chart.result && j.chart.result[0];
  if (!res || !res.timestamp) throw new Error(`${symbol}: veri yok`);
  const off = (res.meta && res.meta.gmtoffset || 0) * 1000, q = res.indicators.quote[0];
  const rows = [];
  res.timestamp.forEach((t, i) => {
    const c = q.close[i]; if (c == null) return;
    rows.push([isoUTC(new Date(t * 1000 + off)), q.open[i] ?? c, q.high[i] ?? c, q.low[i] ?? c, c, q.volume[i] || 0]);
  });
  const out = dedupe(rows); out.currency = res.meta && res.meta.currency; out.name = res.meta && (res.meta.longName || res.meta.shortName); out.rmp = res.meta && res.meta.regularMarketPrice; return out;
}
// Yahoo bazı BIST araçlarında (ör. GMSTR.IS) günlük geçmişi donmuş veriyor: son günler aynı kapanış, sıfır hacim, anlık fiyattan çok farklı
function yahooStale(rows) {
  if (!rows || rows.length < 3 || !(rows.rmp > 0)) return false;
  const t = rows.slice(-3), c = t[t.length - 1][4], flat = t.every(r => Math.abs(r[4] / c - 1) < 1e-6) || t.every(r => !(r[5] > 0));
  return flat && Math.abs(c / rows.rmp - 1) > 0.15;
}
// Bedelsiz/bölünme ve temettü olayları (Yahoo; temettü tutarları sonraki bölünmelere göre düzeltilmiş gelir)
async function corpEvents(symbol) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=10y&interval=1mo&events=div,splits`);
  const res = j && j.chart && j.chart.result && j.chart.result[0]; if (!res) return null;
  const ev = res.events || {}, iso = t => new Date(t * 1000).toISOString().slice(0, 10);
  return { spl: Object.values(ev.splits || {}).map(x => [iso(x.date), +(x.numerator / x.denominator).toFixed(6)]).filter(x => x[1] > 0 && x[1] !== 1).sort((a, b) => a[0].localeCompare(b[0])),
    dvs: Object.values(ev.dividends || {}).map(x => [iso(x.date), +x.amount]).filter(x => x[1] > 0).sort((a, b) => a[0].localeCompare(b[0])), cur: res.meta && res.meta.currency };
}
function dedupe(rows) { const m = new Map(); for (const r of rows) m.set(r[0], r); return [...m.values()].sort((a, b) => a[0].localeCompare(b[0])); }
const r6 = v => Math.round(v * 1e6) / 1e6;
async function gramMetal(futures, range) {      // ons (USD) × USD/TRY ÷ 31,1035 = gram TL
  const [m, fx] = await Promise.all([yahoo(futures, range), yahoo('USDTRY=X', range)]);
  const usd = new Map(fx.map(r => [r[0], r[4]]));
  let lastFx = null; const out = [];
  for (const r of m) {
    const k = usd.get(r[0]) ?? lastFx; if (usd.has(r[0])) lastFx = usd.get(r[0]);
    if (!k) continue; const f = k / 31.1035;
    out.push([r[0], r6(r[1] * f), r6(r[2] * f), r6(r[3] * f), r6(r[4] * f), 0]);
  }
  return out;
}
// Fiziki altın birimleri: içerdiği saf (24 ayar) altın gramı. 22 ayar = 0,916 milyem.
// Fiyat = gram has altın × saf gram; kuyumcu makası/işçilik dahil değil (varlıkta 'prem' % ile eklenebilir).
const GOLD_UNITS = {
  ALTIN: [1, 'Gram altın (24 ayar)'], GRAM: [1, 'Gram altın (24 ayar)'], HAS: [1, 'Gram altın (24 ayar)'],
  CEYREK: [1.75 * 0.916, 'Çeyrek altın'], YARIM: [3.5 * 0.916, 'Yarım altın'], TAM: [7.016 * 0.916, 'Tam altın'],
  CUMHURIYET: [7.216 * 0.916, 'Cumhuriyet altını'], ATA: [7.216 * 0.916, 'Ata altın'], RESAT: [7.216 * 0.916, 'Reşat altın'],
  GREMSE: [17.54 * 0.916, 'Gremse (iki buçukluk)'], ATA5: [36.08 * 0.916, 'Beşli ata'], BESLI: [36.08 * 0.916, 'Beşli ata'],
  AYAR22: [0.916, '22 ayar gram / bilezik'], BILEZIK: [0.916, '22 ayar bilezik (gram)'], AYAR18: [0.75, '18 ayar gram'], AYAR14: [0.585, '14 ayar gram']
};
const trUp = x => String(x || '').toLocaleUpperCase('tr-TR').replace(/Ç/g, 'C').replace(/Ğ/g, 'G').replace(/İ/g, 'I').replace(/Ö/g, 'O').replace(/Ş/g, 'S').replace(/Ü/g, 'U').replace(/[^A-Z0-9]/g, '');
function goldUnit(a) { const k = trUp(a.sym); return GOLD_UNITS[k] ? { key: k, f: GOLD_UNITS[k][0], label: GOLD_UNITS[k][1] } : null; }
function emtiaSource(a) {
  if (a.src) return { kind: 'yahoo', symbol: a.src };
  const u = goldUnit(a); if (u) return { kind: 'gram', futures: 'GC=F', f: u.f, label: u.label };
  const s = (String(a.sym) + ' ' + String(a.name || '')).toUpperCase();
  if (/ALTIN|XAU|GOLD/.test(s)) return { kind: 'gram', futures: 'GC=F', label: 'gram altın' };
  if (/GÜMÜŞ|GUMUS|XAG|SILVER/.test(s)) return { kind: 'gram', futures: 'SI=F', label: 'gram gümüş' };
  if (/BRENT|PETROL/.test(s)) return { kind: 'yahoo', symbol: 'BZ=F' };
  return { kind: 'yahoo', symbol: a.sym };
}

/* ---------- Coin ---------- */
// Yahoo'da başka bir varlıkla çakışan kripto sembolleri
const YCOIN = { 'UNI-USD': 'UNI7083-USD' };
const coinBase = sym => String(sym).toUpperCase().replace(/(TRY|USDT|USD)$/, '').replace(/[^A-Z0-9]/g, '');
async function coin(sym, range) {            // Yahoo: COIN-USD × USD/TRY
  const base = coinBase(sym);
  const [c, fx] = await Promise.all([yahoo(YCOIN[`${base}-USD`] || `${base}-USD`, range), yahoo('USDTRY=X', range)]);
  const usd = new Map(fx.map(r => [r[0], r[4]])); let lastFx = null; const out = [];
  for (const r of c) { const k = usd.get(r[0]) ?? lastFx; if (usd.has(r[0])) lastFx = usd.get(r[0]); if (!k) continue; out.push([r[0], r6(r[1] * k), r6(r[2] * k), r6(r[3] * k), r6(r[4] * k), 0]); }
  return out;
}

/* ---------- KAP bildirimleri ---------- */
function kapTip(title) {
  const t = String(title || '').toLocaleLowerCase('tr');
  if (/finansal rapor|faaliyet raporu/.test(t)) return 'bilanco';
  if (/kar payı|kâr payı|temettü/.test(t)) return 'temettu';
  if (/yeni iş ilişkisi|sözleşme|ihale|anlaşma|iş birliği|işbirliği/.test(t)) return 'anlasma';
  if (/portföy dağılım/.test(t)) return 'pdr';
  return null;
}
function kapDate(s) {            // "24.11.2026 20:00:08" → "2026-11-24"
  const m = String(s || '').match(/^(\d{2})\.(\d{2})\.(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
async function kapList(from, to, memberTypes) {
  return getJSON('https://www.kap.org.tr/tr/api/disclosure/list/main', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fromDate: trDate(from), toDate: trDate(to), memberTypes })
  });
}
// Risk sözcükleri: konkordato, iflas, tedbir, soruşturma … (KAP başlıkları ve haber başlıkları için)
const RISK_RE = /konkordato|iflas|yakın izleme|tedbir|brüt takas|tek fiyat|işlem yasağı|işlem sırası[^.]{0,40}kapat|işlemlerin durdur|soruşturma|gözaltı|tutukla|suç duyurusu|kayyum|kayyım|haciz|temerrüt|borca batık|karşılıksız kal|ttk 376|376\. madde|kredi not[^.]{0,30}(düş|askı|izlemeye|negatif)|manipülasyon|aklama|masak|el konul|dolandırıcılık|vurgun|sermaye piyasası kurulu[^.]{0,60}(idari para|yaptırım)/;
const isRisk = t => RISK_RE.test(String(t || '').toLocaleLowerCase('tr'));
async function kapNews(syms, sinceISO, progress, rk) {
  const want = new Set(syms.map(s => s.toUpperCase())), out = {};
  const start = sinceISO ? new Date(sinceISO + 'T00:00:00') : new Date(Date.now() - 30 * 864e5);
  const rStart = rk ? new Date(rk.since + 'T00:00:00') : null;
  if (!want.size && !rk) return out;
  const from = rStart && rStart < start ? rStart : start;
  for (let a = new Date(from); a <= new Date(); a = new Date(a.getTime() + 3 * 864e5)) {
    const b = new Date(Math.min(a.getTime() + 2 * 864e5, Date.now()));
    progress && progress(`KAP bildirimleri: ${trDate(a)} – ${trDate(b)}`);
    const list = await kapList(a, b, ['IGS', 'DDK']);
    for (const it of list || []) {
      const d = it.disclosureBasic || it; const codes = String(d.stockCode || '').split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean);
      const day = kapDate(d.publishDate); if (!day) continue;
      const text = d.summary ? `${d.title}: ${String(d.summary).slice(0, 160)}` : d.title;
      // Tüm BIST şirketleri için risk kayıtları (radar ve analiz uyarıları)
      if (rk && isRisk(text)) for (const c of codes) { const L = rk.items[c] || (rk.items[c] = []); if (!L.some(x => x.i === d.disclosureIndex)) L.push({ d: day, t: text.slice(0, 200), i: d.disclosureIndex }); }
      if (a < start) continue;
      const hit = codes.filter(c => want.has(c)); if (!hit.length) continue;
      const tip = kapTip(d.title) || (isRisk(text) ? 'risk' : null); if (!tip) continue;
      out['k' + d.disclosureIndex] = { d: day, t: text, s: 'KAP', u: `https://www.kap.org.tr/tr/Bildirim/${d.disclosureIndex}`, kat: 'kap', tip, ilgili: hit, idx: d.disclosureIndex };
    }
    await sleep(400);
  }
  return out;
}
/* ---------- Basın haberleri (Google Haberler RSS; kişisel haber okuyucu kullanımı) ---------- */
async function pressNews(sym, name, days = 45) {
  const nm = String(name || '').replace(/\b(A\.?Ş\.?|T\.?A\.?Ş\.?|SANAYİ|SANAYI|VE|TİCARET|TICARET|HOLDİNG|HOLDING)\b/gi, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
  const q = nm && nm.length >= 3 ? `"${sym}" OR "${nm}"` : `"${sym}"`;
  const xml = (await getBuf(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}+when:${days}d&hl=tr&gl=TR&ceid=TR:tr`, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'tr-TR,tr;q=0.9' } })).toString('utf8');
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = k => { const x = m[1].match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)); return x ? ent(x[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim() : ''; };
    const src = g('source'); let t = g('title'); if (src && t.endsWith(' - ' + src)) t = t.slice(0, -(src.length + 3));
    const d = new Date(g('pubDate')); if (isNaN(d)) continue;
    out.push({ d: d.toISOString().slice(0, 10), t: t.slice(0, 220), src, u: g('link'), r: isRisk(t) ? 1 : 0 });
  }
  out.sort((a, b) => b.d.localeCompare(a.d));
  const seen = new Set(); return out.filter(x => { const k = x.t.toLocaleLowerCase('tr').slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 25);
}



/* ---------- Logolar: coinlerde CoinGecko, hisselerde şirketin web sitesi simgesi ----------
   Görseller indirilip veri adresi (data:) olarak saklanır; uygulama dışarıdan resim yüklemez. */
async function imgData(u, minBytes = 200) {
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return null; const ct = (r.headers.get('content-type') || '').split(';')[0]; if (!/^image\//.test(ct)) return null;
  const b = Buffer.from(await r.arrayBuffer()); if (b.length < minBytes || b.length > 60000) return null;
  return `data:${ct};base64,${b.toString('base64')}`;
}
async function assetLogos(assets, old, progress) {
  const now = Date.now(), out = {}; let n = 0;
  for (const a of Object.values(assets)) {
    if (!a || !a.sym || (a.type !== 'hisse' && a.type !== 'coin') || a.noAuto) continue;
    const o = old && old[a.sym]; if (o && (o.u || now - Date.parse(o.at) < 30 * 864e5)) continue;
    if (++n > 40) break;
    let u = null;
    try {
      progress && progress(`${a.sym} logosu`);
      if (a.type === 'coin') {
        const b = coinBase(a.sym), j = await getJSON(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(b)}`);
        const c = ((j && j.coins) || []).find(x => String(x.symbol).toUpperCase() === b);
        if (c && c.large) u = await imgData(c.large.replace('/large/', '/small/'));
        await new Promise(r => setTimeout(r, 1500));
      } else {
        await yahooSession();
        const ys = a.mkt === 'US' ? (a.src || a.sym) : `${a.sym}.IS`;
        const j = await getJSON(`https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ys)}?modules=assetProfile&crumb=${encodeURIComponent(yCrumb)}`, { headers: { 'User-Agent': 'Mozilla/5.0', Cookie: yCk } });
        const w = j && j.quoteSummary && j.quoteSummary.result && j.quoteSummary.result[0] && j.quoteSummary.result[0].assetProfile && j.quoteSummary.result[0].assetProfile.website;
        if (w) { const host = new URL(/^https?:/.test(w) ? w : 'https://' + w).hostname.replace(/^www\./, ''); u = await imgData(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`, 250); }
      }
    } catch (e) { }
    out[a.sym] = { u: u || '', at: new Date().toISOString() };
  }
  return out;
}

/* ---------- Emtia ve kripto: etkenler, konumlanma, kurum beklentileri ----------
   Yahoo günlük seriler, CFTC (fon yöneticilerinin vadeli pozisyonları), alternative.me korku-açgözlülük,
   CoinGecko piyasa geneli, OKX fonlama oranı ve Google Haberler başlıklarından kurum hedefleri. */
const MK_KIND = { 'GC=F': 'gold', 'SI=F': 'silver', 'BZ=F': 'oil', 'CL=F': 'oil', 'HG=F': 'copper', 'PL=F': 'platinum' };
const MK_DRV = {
  gold: ['GC=F', 'DX-Y.NYB', '^TNX', '^IRX', 'BZ=F', '^VIX', '^GSPC', 'SI=F', 'USDTRY=X'],
  silver: ['SI=F', 'GC=F', 'HG=F', 'DX-Y.NYB', '^TNX', '^VIX', '^GSPC', 'USDTRY=X'],
  oil: ['BZ=F', 'DX-Y.NYB', '^GSPC', 'HG=F', '^VIX', '^TNX', 'USDTRY=X'],
  copper: ['HG=F', 'DX-Y.NYB', '^GSPC', 'BZ=F', '^VIX', 'GC=F', 'USDTRY=X'],
  platinum: ['PL=F', 'GC=F', 'HG=F', 'DX-Y.NYB', '^TNX', '^GSPC', 'USDTRY=X']
};
const MK_COT = { gold: '088691', silver: '084691', copper: '085692', oil: '067651', platinum: '076651' };
const COIN_AD = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', XRP: 'XRP', AVAX: 'avalanche', DOGE: 'dogecoin', BNB: 'BNB', ADA: 'cardano', DOT: 'polkadot', LINK: 'chainlink', TRX: 'tron', LTC: 'litecoin' };
const MK_Q = {
  gold: { en: 'gold price forecast', tr: 'altın (tahmin OR beklenti OR hedef)', ex: '"World Gold Council" central bank gold' },
  silver: { en: 'silver price forecast', tr: 'gümüş (tahmin OR beklenti OR hedef)' },
  oil: { en: 'Brent oil price forecast', tr: 'petrol Brent (tahmin OR beklenti)', inst: '(Goldman OR JPMorgan OR "Morgan Stanley" OR Citi OR EIA OR OPEC OR IEA OR "Bank of America" OR Barclays OR UBS)' },
  copper: { en: 'copper price forecast', tr: 'bakır fiyat (tahmin OR beklenti)' },
  platinum: { en: 'platinum price forecast', tr: 'platin (tahmin OR beklenti)' }
};
const INST_BANK = '(Goldman OR JPMorgan OR "Morgan Stanley" OR UBS OR Citi OR HSBC OR "Bank of America" OR "Standard Chartered" OR Macquarie OR "Deutsche Bank" OR BNP OR Commerzbank)';
const INST_COIN = '("Standard Chartered" OR Bernstein OR JPMorgan OR Citi OR Bitwise OR VanEck OR "ARK Invest" OR Galaxy OR Fundstrat OR "Bank of America" OR "Arthur Hayes" OR "Tom Lee")';
const INST = [['Goldman Sachs', /goldman/i], ['JPMorgan', /jp ?morgan/i], ['Morgan Stanley', /morgan stanley/i], ['UBS', /\bUBS\b/], ['Citi', /\bciti(group|bank)?\b/i], ['HSBC', /\bHSBC\b/], ['Bank of America', /bank of america|\bBofA\b/i], ['Standard Chartered', /standard chartered/i], ['Macquarie', /macquarie/i], ['Deutsche Bank', /deutsche bank/i], ['BNP Paribas', /\bBNP\b/], ['Commerzbank', /commerzbank/i], ['Société Générale', /soci[ée]t[ée] g[ée]n[ée]rale|socgen/i], ['Barclays', /barclays/i], ['Wells Fargo', /wells fargo/i], ['ING', /\bING\b/], ['Saxo', /\bsaxo/i], ['Julius Baer', /julius b[äa]er/i], ['ANZ', /\bANZ\b/], ['Dünya Altın Konseyi', /world gold council|\bWGC\b|dünya altın konseyi/i], ['Dünya Bankası', /world bank|dünya bankası/i], ['IMF', /\bIMF\b/], ['EIA', /\bEIA\b/], ['OPEC', /\bOPEC\b/], ['IEA', /\bIEA\b/], ['Morningstar', /morningstar/i], ['Bernstein', /bernstein/i], ['Bitwise', /bitwise/i], ['VanEck', /vaneck/i], ['ARK Invest', /\bARK\b|cathie wood/i], ['Galaxy', /galaxy digital|\bgalaxy\b/i], ['Fundstrat / Tom Lee', /fundstrat|tom lee/i], ['Arthur Hayes', /arthur hayes/i], ['Fitch', /\bfitch\b/i], ['Ali Martinez', /ali martinez/i], ['Peter Brandt', /peter brandt/i], ['Michael Saylor', /saylor/i]];
function headlineTargets(t) {
  const out = [], cy = new Date().getFullYear();
  const im = []; for (const [n, re] of INST) { const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'); for (const m of t.matchAll(g)) im.push({ i: m.index, n }); }
  im.sort((p, q) => p.i - q.i);
  const instAt = i => { let r = null; for (const x of im) if (x.i <= i) r = x.n; return r || (im[0] && im[0].n) || null; };
  const yearAt = (i, len) => {
    const pre = t.slice(Math.max(0, i - 40), i), post = t.slice(i + len, i + len + 28);
    const py = [...pre.matchAll(/\b(20[2-4]\d)\b/g)].pop(), ye = /year[- ]end|yıl ?sonu|end[- ]of[- ](the[- ])?year|by december|this year|bu yıl/i;
    const pyi = py ? py.index : -1, yei = pre.search(ye);
    if (yei > pyi && yei >= 0) return cy;
    if (py) return +py[1];
    const fy = post.match(/\b(20[2-4]\d)\b/); if (fy) return +fy[1];
    if (ye.test(post)) return cy;
    const all = [...new Set([...t.matchAll(/\b(20[2-4]\d)\b/g)].map(m => +m[1]))]; return all.length === 1 ? all[0] : null;
  };
  const low = (i, len) => /support|floor|drop|fall|plunge|slump|bottom|worst|düş|geril|dip\b|destek|taban|kötü senaryo/i.test(t.slice(Math.max(0, i - 14), i) + " " + t.slice(i + len, i + len + 15));
  for (const m of t.matchAll(/\$\s?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(k\b|million\b|mn\b|m\b|bin\b)?/gi)) { let v = +m[1].replace(/,/g, ''); const u = (m[2] || '').toLowerCase(); if (u === 'k' || u === 'bin') v *= 1e3; else if (u) v *= 1e6; if (v > 0) out.push({ v, y: yearAt(m.index, m[0].length), inst: instAt(m.index), lo: low(m.index, m[0].length) ? 1 : 0 }); }
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)\s*(bin\s*)?(?:dolar|USD)/gi)) { let v = +m[1].replace(/\./g, '').replace(',', '.'); if (m[2]) v *= 1e3; if (v > 0 && !out.some(o => o.v === v)) out.push({ v, y: yearAt(m.index, m[0].length), inst: instAt(m.index), lo: low(m.index, m[0].length) ? 1 : 0 }); }
  return out;
}
async function rssItems(q, lang) {
  const loc = lang === 'tr' ? 'hl=tr&gl=TR&ceid=TR:tr' : 'hl=en-US&gl=US&ceid=US:en';
  const xml = (await getBuf(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&${loc}`, { headers: { 'User-Agent': 'Mozilla/5.0' } })).toString('utf8');
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = k => { const x = m[1].match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`)); return x ? ent(x[1].replace(/<!\[CDATA\[|\]\]>/g, '')).trim() : ''; };
    const src = g('source'); let t = g('title'); if (src && t.endsWith(' - ' + src)) t = t.slice(0, -(src.length + 3));
    const d = new Date(g('pubDate')); if (isNaN(d)) continue;
    const inst = (INST.find(([, re]) => re.test(t)) || [])[0] || null;
    out.push({ d: d.toISOString().slice(0, 10), t: t.slice(0, 220), src, u: g('link'), l: lang, inst, tg: headlineTargets(t) });
  }
  return out;
}
async function mkViews(qs) {
  const all = [];
  for (const [q, l] of qs) { try { all.push(...await rssItems(q, l)); } catch (e) { } }
  all.sort((a, b) => b.d.localeCompare(a.d));
  const seen = new Set(); return all.filter(x => { const k = x.t.toLowerCase().replace(/[^a-z0-9ğüşıöç]/g, '').slice(0, 50); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60);
}
async function cotSeries(code) {
  const j = await getJSON(`https://publicreporting.cftc.gov/resource/72hh-3qpy.json?$select=report_date_as_yyyy_mm_dd,m_money_positions_long_all,m_money_positions_short_all,open_interest_all&$where=cftc_contract_market_code='${code}'&$order=report_date_as_yyyy_mm_dd%20DESC&$limit=160`);
  return (j || []).map(x => [String(x.report_date_as_yyyy_mm_dd).slice(0, 10), +x.m_money_positions_long_all || 0, +x.m_money_positions_short_all || 0, +x.open_interest_all || 0]).reverse();
}
async function marketView(kinds, coins, progress) {
  const out = { at: new Date().toISOString(), px: {}, kinds: {}, coins: {}, errors: [] };
  const syms = new Set();
  for (const k of kinds) (MK_DRV[k] || []).forEach(s => syms.add(s));
  for (const c of coins) [`${c}-USD`, 'BTC-USD', '^NDX', 'DX-Y.NYB', 'GC=F', '^VIX', 'USDTRY=X'].forEach(s => syms.add(s));
  for (const s of syms) { try { progress && progress('Piyasa etkenleri: ' + s); const r = await yahoo(YCOIN[s] || s, '2y'); out.px[s] = r.map(x => [x[0], x[4]]); } catch (e) { out.errors.push(`${s}: ${e.message || e}`); } }
  for (const k of kinds) {
    const v = {}; progress && progress('Kurum beklentileri: ' + k);
    if (MK_COT[k]) { try { v.cot = await cotSeries(MK_COT[k]); } catch (e) { out.errors.push(`CFTC ${k}: ${e.message || e}`); } }
    const q = MK_Q[k]; if (q) v.views = await mkViews([[`${q.en} ${q.inst || INST_BANK} when:60d`, 'en'], [`${q.tr} ${q.inst || INST_BANK} when:60d`, 'tr'], ...(q.ex ? [[`${q.ex} when:60d`, 'en']] : []), [`${q.tr.split(' ')[0]} fiyatları analist yorum when:14d`, 'tr']]);
    out.kinds[k] = v;
  }
  if (coins.length) {
    try { const j = await getJSON('https://api.alternative.me/fng/?limit=90'); out.fng = (j.data || []).map(x => [new Date(+x.timestamp * 1000).toISOString().slice(0, 10), +x.value, x.value_classification]).reverse(); } catch (e) { out.errors.push(`Korku endeksi: ${e.message || e}`); }
    try { const j = (await getJSON('https://api.coingecko.com/api/v3/global')).data; out.cg = { btc: j.market_cap_percentage.btc, eth: j.market_cap_percentage.eth, mc: j.total_market_cap.usd, ch: j.market_cap_change_percentage_24h_usd, vol: j.total_volume && j.total_volume.usd }; } catch (e) { out.errors.push(`CoinGecko: ${e.message || e}`); }
  }
  for (const c of coins) {
    const v = {}; progress && progress('Kripto görüşleri: ' + c);
    try { const j = await getJSON(`https://www.okx.com/api/v5/public/funding-rate?instId=${c}-USDT-SWAP`); const d = j.data && j.data[0]; if (d) v.fund = +d.fundingRate; } catch (e) { }
    try { const j = await getJSON(`https://www.okx.com/api/v5/public/funding-rate-history?instId=${c}-USDT-SWAP&limit=90`); v.fundH = (j.data || []).map(x => [+x.fundingTime, +x.realizedRate || +x.fundingRate]).reverse(); } catch (e) { }
    try { const j = await getJSON(`https://www.okx.com/api/v5/rubik/stat/contracts/long-short-account-ratio?ccy=${c}&period=1D`); v.ls = (j.data || []).slice(0, 30).map(x => [+x[0], +x[1]]).reverse(); } catch (e) { }
    const ad = COIN_AD[c] || c;
    v.views = await mkViews([[`${ad} price target ${INST_COIN} when:60d`, 'en'], [`${ad} price (forecast OR prediction) ${INST_COIN} when:60d`, 'en'], [`${ad} (analist OR hedef OR tahmin) when:30d`, 'tr']]);
    out.coins[c] = v;
  }
  return out;
}

/* ---------- KAP fon bildirimleri ve portföy dağılım raporları ---------- */
const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
async function kapFunds(from, to) {         // tüm fonların bildirimleri; tek yanıt ~2000 kayıtla sınırlı → kısa pencereler
  return getJSON('https://www.kap.org.tr/tr/api/disclosure/funds/byCriteria', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromDate: isoD(from), toDate: isoD(to) })
  });
}
const FUND_TIP = [[/portföy dağılım/i, 'pdr'], [/izahname|iç tüzük|ihraç belgesi/i, 'izahname'], [/tasfiye|birleşme|devir|unvan/i, 'onemli'], [/genel açıklama|özel durum/i, 'aciklama'], [/yatırımcı bilgi formu/i, 'ybf']];
function fundTip(subject) { for (const [re, t] of FUND_TIP) if (re.test(subject || '')) return t; return null; }
// Belirtilen fonların bildirimleri (haber) ve en son PDR kayıtları
async function kapFundScan(codes, sinceISO, progress) {
  const want = new Set(codes.map(c => c.toUpperCase())), news = {}, pdrs = {};
  if (!want.size) return { news, pdrs };
  const now = new Date();
  // PDR'ler ayın ilk ~12 gününde yayımlanır: bu ayın ve geçen ayın ilk 16 günü + haber için son günler
  const wins = [];
  const addWin = (a, b) => { if (a > now) return; wins.push([a, b > now ? now : b]); };
  for (const k of [1, 0]) { const m0 = new Date(now.getFullYear(), now.getMonth() - k, 1); for (let d = 1; d <= 13; d += 4) addWin(new Date(m0.getFullYear(), m0.getMonth(), d), new Date(m0.getFullYear(), m0.getMonth(), d + 3)); }
  const since = sinceISO ? new Date(sinceISO + 'T00:00:00') : new Date(now.getTime() - 30 * 864e5);
  for (let a = new Date(since); a <= now; a = new Date(a.getTime() + 4 * 864e5)) if (a.getDate() > 16 || a.getMonth() !== now.getMonth()) addWin(new Date(a), new Date(a.getTime() + 3 * 864e5));
  const seen = new Set();
  for (const [a, b] of wins) {
    const key = isoD(a) + isoD(b); if (seen.has(key)) continue; seen.add(key);
    progress && progress(`KAP fon bildirimleri: ${trDate(a)} – ${trDate(b)}`);
    let L; try { L = await kapFunds(a, b); } catch (e) { await sleep(1500); L = await kapFunds(a, b); }
    for (const x of L || []) {
      const c = String(x.fundCode || '').toUpperCase(); if (!want.has(c)) continue;
      const tip = fundTip(x.subject || x.summary), day = kapDate(x.publishDate); if (!tip || !day) continue;
      if (tip === 'pdr') { const cur = pdrs[c]; const k = (x.year || 0) * 100 + (+x.period || 0); if (!cur || k > cur.k || (k === cur.k && x.disclosureIndex > cur.i)) pdrs[c] = { k, i: x.disclosureIndex, y: x.year, p: +x.period, rt: x.ruleType, d: day }; }
      if (tip !== 'ybf' && (!sinceISO || day >= sinceISO)) news['k' + x.disclosureIndex] = { d: day, t: `${x.subject}${x.summary && x.summary !== x.subject ? ': ' + String(x.summary).slice(0, 140) : ''}`, s: 'KAP', u: `https://www.kap.org.tr/tr/Bildirim/${x.disclosureIndex}`, kat: 'kap', tip: tip === 'pdr' ? 'pdr' : 'fon', ilgili: [c], idx: x.disclosureIndex };
    }
    await sleep(400);
  }
  return { news, pdrs };
}
const lastDay = (y, m) => `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`;
async function kapFiles(index) {
  const html = (await getBuf(`https://www.kap.org.tr/tr/Bildirim/${index}`)).toString('utf8');
  const ids = [...new Set([...html.matchAll(/api\/file\/download\/([0-9a-fA-F]{20,})/g)].map(m => m[1]))];
  return { html, ids };
}
async function fundHolding(code, rec) {      // rec: {i, y, p, rt}
  const { ids } = await kapFiles(rec.i);
  let lastErr = null;
  for (const id of ids.slice(0, 3)) {
    try {
      const buf = await getBuf('https://www.kap.org.tr/tr/api/file/download/' + id);
      if (!pdr.unwrap(buf)) continue;
      const r = await pdr.parsePdr(buf);
      if (r.items.length && r.sum > 40) {
        const monthly = /ay/i.test(rec.rt || '') || (rec.p >= 1 && rec.p <= 12 && !/hafta/i.test(rec.rt || ''));
        const date = monthly && rec.y ? lastDay(rec.y, rec.p) : kapDate(rec.d) || rec.d;
        return { date, items: r.items.map(i => ({ ...i, w: i.w / 100 })), src: 'kap', idx: rec.i, sum: Math.round(r.sum * 100) / 100 };   // ağırlık: oran (0,12 = %12)
      }
      lastErr = new Error(`tablo okunamadı (toplam %${r.sum.toFixed(0)})`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('PDR eki bulunamadı');
}

/* ---------- Bildirim detayı (uygulama içinde göstermek için) ---------- */
const ent = s => s.replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
function cleanHtml(h) {      // yalnız metin biçimi kalsın: p, br, b, i, ul/ol/li, table
  return h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(\/?)(p|br|b|strong|i|em|u|ul|ol|li|table|thead|tbody|tr|td|th)\b[^>]*>/gi, (m, sl, t) => `\u0001${sl}${t.toLowerCase()}\u0002`)
    .replace(/<[^>]+>/g, '').replace(/\u0001/g, '<').replace(/\u0002/g, '>')
    .replace(/(<p>\s*<\/p>)+/g, '').replace(/\s{3,}/g, ' ').trim();
}
async function kapDetail(index) {
  const { html, ids } = await kapFiles(index);
  // sunucu tarafında çizilen kısım (gizli div S:x) gerçek HTML'i içerir
  const out = { index, blocks: [], fields: [], files: [] };
  const sm = html.match(/class="disclosureSummary[^"]*">([\s\S]*?)<\/div>/); if (sm) out.summary = ent(sm[1].replace(/<[^>]+>/g, '')).trim();
  // Türkçe açıklama metin blokları
  for (const m of html.matchAll(/class="taxonomy-context-value-summernote multi-language-content content-tr"[^>]*>([\s\S]*?)<\/td>/g)) {
    // boş alanlarda KAP'ın metin düzenleyici araç çubuğu metni gelir: ayıkla
    let t = cleanHtml(ent(m[1])).replace(/×Resim ekle[\s\S]*?Summernote[^<]*?Issues/g, '').replace(/1 x 1\s*/g, '').replace(/www\.google\.com\s*100%50%25%/g, '');
    const plain = t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (plain.length > 2 && !/^(.{3,80}?)( \1)*$/.test(plain) && plain !== out.summary) out.blocks.push(t);
  }
  // Alan / değer satırları (örn. kâr payı tablosu): Türkçe başlık + değer hücreleri
  for (const m of html.matchAll(/<tr class="[^"]*data-input-row[^"]*">([\s\S]*?)<\/tr>/g)) {
    const row = m[1]; if (/summernote/.test(row)) continue;
    const lab = row.match(/multi-language-content content-tr"[^>]*>([^<]{2,200})</); if (!lab) continue;
    const vals = [...row.matchAll(/class="[^"]*taxonomy-context-value[^"]*"[^>]*>([\s\S]*?)<\/td>/g)].map(v => ent(v[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()).filter(v => v && v !== '-');
    if (vals.length) out.fields.push([ent(lab[1]).trim(), [...new Set(vals)].slice(0, 4).join(' · ')]);
  }
  out.fields = out.fields.slice(0, 80);
  // Şablon dışı bildirimler (kâr payı tablosu gibi): içerik alanını tablolarıyla al
  if (!out.blocks.length && !out.fields.length && !/taxonomy-field-name/.test(html)) {
    const i = html.indexOf('class="disclosureScrollableArea"');
    if (i > 0) {
      const j = html.indexOf('>', i) + 1; let seg = html.slice(j, html.indexOf('<script', j) > 0 ? html.indexOf('<script', j) : j + 200000);
      seg = cleanHtml(ent(seg)).replace(/<tr>\s*(<td>\s*<\/td>\s*)*<\/tr>/g, '').replace(/<td>\s*<\/td>/g, '<td></td>');
      if (seg.replace(/<[^>]+>/g, '').trim().length > 20) out.html = seg.slice(0, 80000);
    }
  }
  // Ek adları
  const names = [...new Set([...html.matchAll(/>([^<>]{2,140}\.(?:pdf|xlsx?|docx?|zip|PDF|XLSX?|DOCX?))</g)].map(m => ent(m[1]).trim()))];
  out.files = ids.map((id, i) => ({ id, name: names[i] || `Ek ${i + 1}` }));
  return out;
}
async function kapAttachment(id) {
  const buf = await getBuf('https://www.kap.org.tr/tr/api/file/download/' + id);
  const p = pdr.unwrap(buf); if (p) return { kind: 'pdf', buf: p };
  // Java paketinden çıkar: AC ED 00 05 ... 'xp' + 4 bayt uzunluk
  if (buf[0] === 0xac && buf[1] === 0xed) { const i = buf.indexOf(Buffer.from([0x78, 0x70])); if (i > 0) { const n = buf.readUInt32BE(i + 2); return { kind: 'bin', buf: buf.subarray(i + 6, i + 6 + n) }; } }
  return { kind: 'bin', buf };
}



/* ---------- Yabancı (ABD) hisseler: fiyat Yahoo (USD × USD/TRY), mali tablolar SEC EDGAR XBRL ---------- */
async function usStock(sym, range) {
  const c = await yahoo(sym, range), cur = (c.currency || 'USD').toUpperCase();
  if (cur === 'TRY') return { rows: c, fx: 1, cur, name: c.name };
  const fx = await yahoo(`${cur}TRY=X`, range);
  if (c.currency === 'GBp') fx.forEach(r => { r[4] = r[4] / 100; });
  const usd = new Map(fx.map(r => [r[0], r[4]])); let lastFx = null; const out = [];
  for (const r of c) { const k = usd.get(r[0]) ?? lastFx; if (usd.has(r[0])) lastFx = usd.get(r[0]); if (!k) continue; out.push([r[0], r6(r[1] * k), r6(r[2] * k), r6(r[3] * k), r6(r[4] * k), r[5]]); }
  return { rows: out, fx: lastFx, cur, name: c.name };
}
// Yahoo temel veri zaman serisi: son ~5 çeyrek + 4 yıl (ABD dahil tüm yabancı hisseler)
const YF_Q = { rev: 'TotalRevenue', gp: 'GrossProfit', op: 'OperatingIncome', ni: 'NetIncome', ebitda: 'EBITDA', ca: 'CurrentAssets', inv: 'Inventory', cash: 'CashAndCashEquivalents', ta: 'TotalAssets', cl: 'CurrentLiabilities', tl: 'TotalLiabilitiesNetMinorityInterest', eq: 'StockholdersEquity', debt: 'TotalDebt', _sh: 'OrdinarySharesNumber' };
const YF_FLOW = new Set(['rev', 'gp', 'op', 'ni', 'ebitda']);
async function yfFinancials(sym, fx) {
  const types = Object.values(YF_Q).flatMap(t => ['quarterly' + t, 'annual' + t]).join(',');
  const j = await getJSON(`https://query2.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(sym)}?symbol=${encodeURIComponent(sym)}&type=${types}&period1=1400000000&period2=${Math.floor(Date.now() / 1000)}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const Q = {}, A = {}; let cur = null;
  for (const r of (j.timeseries && j.timeseries.result) || []) {
    const t = r.meta && r.meta.type && r.meta.type[0]; if (!t || !r[t]) continue;
    const ann = t.startsWith('annual'), base = t.replace(/^(quarterly|annual)/, ''), key = Object.keys(YF_Q).find(k => YF_Q[k] === base); if (!key) continue;
    for (const v of r[t]) { if (!v || !v.asOfDate || !v.reportedValue) continue; cur = cur || v.currencyCode; ((ann ? A : Q)[v.asOfDate] = (ann ? A : Q)[v.asOfDate] || {})[key] = v.reportedValue.raw; }
  }
  const aDates = Object.keys(A).sort(); if (!aDates.length && !Object.keys(Q).length) throw new Error('mali tablo bulunamadı');
  const fyM = aDates.length ? +aDates[aDates.length - 1].slice(5, 7) : 12;
  const fyOf = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7); return m > fyM ? y + 1 : y; };
  const qOf = d => { const m = +d.slice(5, 7); let k = (m - fyM + 12) % 12; if (k === 0) k = 12; return Math.min(4, Math.max(1, Math.round(k / 3))); };
  const disc = {}, bal = {}, ann = {};
  for (const [d, o] of Object.entries(Q)) { const y = fyOf(d), q = qOf(d); disc[`${y}-${q}`] = o; bal[`${y}-${q}`] = o; }
  for (const [d, o] of Object.entries(A)) { const y = fyOf(d); ann[y] = o; if (!bal[`${y}-4`]) bal[`${y}-4`] = o; }
  const ys = [...new Set([...Object.keys(disc).map(k => +k.split('-')[0]), ...Object.keys(ann).map(Number)])].sort();
  const k = fx || 1, rows = [];
  for (const y of ys) for (let q = 1; q <= 4; q++) {
    const row = { y, m: q * 3, src: 'yahoo', fyM }; let any = false;
    for (const key of YF_FLOW) {    // mali yıl başından birikimli: çeyrekler toplamı, ya da yıllık − sonraki çeyrekler
      let v = null; const qs = [1, 2, 3, 4].slice(0, q).map(i => disc[`${y}-${i}`] && disc[`${y}-${i}`][key]);
      if (q === 4 && ann[y] && ann[y][key] != null) v = ann[y][key];
      else if (qs.every(x => x != null)) v = qs.reduce((a, b) => a + b, 0);
      else if (ann[y] && ann[y][key] != null) { const rest = [1, 2, 3, 4].slice(q).map(i => disc[`${y}-${i}`] && disc[`${y}-${i}`][key]); if (rest.every(x => x != null)) v = ann[y][key] - rest.reduce((a, b) => a + b, 0); }
      if (v != null) { row[key] = v * k; any = true; }
    }
    const b = bal[`${y}-${q}`];
    if (b) for (const key of ['ca', 'inv', 'cash', 'ta', 'cl', 'tl', 'eq', 'debt']) if (b[key] != null) { row[key] = b[key] * k; any = true; }
    if (any && (row.ta != null || row.ni != null)) rows.push(row);
  }
  const shQ = Object.keys(Q).sort().reverse().find(d => Q[d]._sh), shA = aDates.slice().reverse().find(d => A[d]._sh);
  return { fin: rows.slice(-12), shares: shQ ? Q[shQ]._sh : shA ? A[shA]._sh : null, fyM, cur };
}
const SEC_UA = 'YatirimPusulasi/1.2 masaustu (yatirimpusulasi-app@users.noreply.github.com)';
let secTickers = null;
async function secCik(sym) {
  if (!secTickers) { const j = await getJSON('https://www.sec.gov/files/company_tickers.json', { headers: { 'User-Agent': SEC_UA } }); secTickers = new Map(Object.values(j).map(x => [String(x.ticker).toUpperCase(), String(x.cik_str).padStart(10, '0')])); }
  return secTickers.get(String(sym).toUpperCase().replace('.', '-')) || secTickers.get(String(sym).toUpperCase()) || null;
}
const SEC_MAP = {
  rev: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax'],
  gp: ['GrossProfit'], op: ['OperatingIncomeLoss'], ni: ['NetIncomeLoss', 'ProfitLoss'], _dep: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization', 'DepreciationAmortizationAndAccretionNet'],
  ca: ['AssetsCurrent'], inv: ['InventoryNet'], cash: ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents'], ta: ['Assets'],
  cl: ['LiabilitiesCurrent'], tl: ['Liabilities'], eq: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  _ltd: ['LongTermDebtNoncurrent', 'LongTermDebt'], _std: ['LongTermDebtCurrent', 'DebtCurrent', 'ShortTermBorrowings']
};
const FLOW = new Set(['rev', 'gp', 'op', 'ni', '_dep']);
async function secFinancials(sym, fx) {
  const cik = await secCik(sym); if (!cik) throw new Error('SEC kaydı yok (ABD dışı şirketlerde mali tablo çekilemiyor)');
  const j = await getJSON(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, { headers: { 'User-Agent': SEC_UA } });
  const g = (j.facts && j.facts['us-gaap']) || {};
  const pick = names => { for (const n of names) { const u = g[n] && g[n].units && (g[n].units.USD); if (u && u.length) return u; } return null; };
  // mali yıl sonu ayı: 10-K yıllık (≈365 gün) akış kalemlerinden
  const D = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
  const revU = pick(SEC_MAP.rev) || pick(SEC_MAP.ni) || [];
  const fyEnds = revU.filter(x => x.start && x.form && /^10-K/.test(x.form) && D(x.start, x.end) > 340 && D(x.start, x.end) < 380).map(x => x.end);
  if (!fyEnds.length) throw new Error('SEC verisinde yıllık rapor bulunamadı');
  const fyM = +fyEnds[fyEnds.length - 1].slice(5, 7);
  const fyOf = end => { const y = +end.slice(0, 4), m = +end.slice(5, 7); return m > fyM ? y + 1 : y; };   // mali yıl = bittiği takvim yılı
  const qOf = end => { const m = +end.slice(5, 7); let k = (m - fyM + 12) % 12; if (k === 0) k = 12; return Math.min(4, Math.max(1, Math.round(k / 3))); };
  const rows = new Map(), filed = new Map();
  const put = (y, q, key, val, f) => { const id = `${y}-${q}`; const r = rows.get(id) || { y, m: q * 3, src: 'sec', fy: 1 }; const fk = id + key; if (!filed.has(fk) || f > filed.get(fk)) { r[key] = val; filed.set(fk, f); } rows.set(id, r); };
  for (const [key, names] of Object.entries(SEC_MAP)) {
    const u = pick(names); if (!u) continue;
    for (const x of u) {
      if (!x.end || x.val == null || !/^10-[KQ]/.test(x.form || '')) continue;
      const y = fyOf(x.end), q = qOf(x.end);
      if (FLOW.has(key)) { if (!x.start) continue; const d = D(x.start, x.end); if (Math.abs(d - q * 91.3) > 25) continue; }   // mali yıl başından birikimli
      else if (x.start) continue;
      put(y, q, key, x.val, x.filed || '');
    }
  }
  const k = fx || 1;   // güncel kurla TL'ye çevir: oranlar kurdan bağımsız kalır
  const out = [...rows.values()].filter(r => r.ta || r.rev).sort((a, b) => a.y - b.y || a.m - b.m).slice(-12).map(r => {
    const o = { y: r.y, m: r.m, src: 'sec', fyM };
    for (const key of ['rev', 'gp', 'op', 'ni', 'ca', 'inv', 'cash', 'ta', 'cl', 'tl', 'eq']) if (r[key] != null) o[key] = r[key] * k;
    if (r.op != null && r._dep != null) o.ebitda = (r.op + Math.abs(r._dep)) * k;
    if (r._ltd != null || r._std != null) o.debt = ((r._ltd || 0) + (r._std || 0)) * k;
    if (o.tl == null && o.ta != null && o.eq != null) o.tl = o.ta - o.eq;
    return o;
  });
  const sh = j.facts && j.facts.dei && j.facts.dei.EntityCommonStockSharesOutstanding && j.facts.dei.EntityCommonStockSharesOutstanding.units.shares;
  const shares = sh && sh.length ? sh[sh.length - 1].val : null;
  return { fin: out, shares, fyM };
}

async function foreignFin(sym, fx, cur) {
  try {
    const f = await yfFinancials(sym, 1);
    // tablo para birimi fiyatınkinden farklıysa (ör. ADR) o kurla çevir
    let k = fx || 1; if (f.cur && cur && f.cur !== cur) { const r = await yahoo(`${f.cur}TRY=X`, '5d'); k = r[r.length - 1][4]; }
    f.fin = f.fin.map(o => { const x = { ...o }; for (const key of ['rev', 'gp', 'op', 'ni', 'ebitda', 'ca', 'inv', 'cash', 'ta', 'cl', 'tl', 'eq', 'debt']) if (x[key] != null) x[key] *= k; return x; });
    return f;
  } catch (e) {
    try { return await secFinancials(sym, fx); } catch (e2) { throw new Error(`${e.message || e}; SEC: ${e2.message || e2}`); }
  }
}


/* ---------- Analist beklentileri ---------- */
// Yahoo konsensüsü (çok sayıda aracı kurumun ortalaması): oturum çerezi + crumb ile
let yCk = null, yCrumb = null, yAt = 0;
async function yahooSession() {
  if (yCrumb && Date.now() - yAt < 6 * 3600e3) return;
  const a = await fetch('https://fc.yahoo.com', { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'manual', signal: AbortSignal.timeout(20000) }).catch(() => null);
  yCk = a ? (a.headers.get('set-cookie') || '').split(';')[0] : '';
  const c = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', { headers: { 'User-Agent': 'Mozilla/5.0', Cookie: yCk }, signal: AbortSignal.timeout(20000) });
  yCrumb = (await c.text()).trim(); yAt = Date.now(); if (!c.ok || !yCrumb || yCrumb.length > 40) { yCrumb = null; throw new Error('Yahoo oturumu açılamadı'); }
}
async function yahooInsights(sym) {
  await yahooSession();
  const j = await getJSON(`https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(sym)}?modules=financialData,recommendationTrend,calendarEvents,defaultKeyStatistics,summaryDetail&crumb=${encodeURIComponent(yCrumb)}`, { headers: { 'User-Agent': 'Mozilla/5.0', Cookie: yCk } });
  const d = j && j.quoteSummary && j.quoteSummary.result && j.quoteSummary.result[0]; if (!d) return null;
  const v = x => x && typeof x === 'object' ? (x.raw ?? null) : (x ?? null);
  const fd = d.financialData || {}, ks = d.defaultKeyStatistics || {}, sd = d.summaryDetail || {}, ce = (d.calendarEvents || {}).earnings || {};
  const tr = ((d.recommendationTrend || {}).trend || []).map(t => ({ p: t.period, sb: t.strongBuy, b: t.buy, h: t.hold, s: t.sell, ss: t.strongSell }));
  const ed = (ce.earningsDate || [])[0];
  return {
    n: v(fd.numberOfAnalystOpinions), mean: v(fd.targetMeanPrice), med: v(fd.targetMedianPrice), hi: v(fd.targetHighPrice), lo: v(fd.targetLowPrice), px: v(fd.currentPrice),
    rec: fd.recommendationKey && fd.recommendationKey !== 'none' ? fd.recommendationKey : null, recMean: v(fd.recommendationMean), trend: tr,
    fpe: v(ks.forwardPE) ?? v(sd.forwardPE), feps: v(ks.forwardEps), beta: v(ks.beta) ?? v(sd.beta), ins: v(ks.heldPercentInsiders), inst: v(ks.heldPercentInstitutions),
    divY: v(sd.dividendYield), payout: v(sd.payoutRatio),
    earn: ed ? { d: new Date(v(ed) * 1000).toISOString().slice(0, 10), est: !!ce.isEarningsDateEstimate, eps: v(ce.earningsAverage) } : null,
    cur: (d.summaryDetail && d.summaryDetail.currency) || null
  };
}
// Gün içi 30 dakikalık çubuklardan her gün 15:00 UTC (TSİ 18:00) itibarıyla fiyat ve son fiyat (son 60 gün)
async function intraday18(sym) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=30m&range=60d`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const x = j && j.chart && j.chart.result && j.chart.result[0]; if (!x) throw new Error('gün içi veri yok');
  const T = x.timestamp || [], C = (x.indicators && x.indicators.quote && x.indicators.quote[0] && x.indicators.quote[0].close) || [], d18 = {};
  T.forEach((t, i) => { const c = C[i]; if (c == null) return; const dt = new Date(t * 1000), mins = dt.getUTCHours() * 60 + dt.getUTCMinutes(); if (mins + 30 <= 15 * 60) d18[dt.toISOString().slice(0, 10)] = c; });
  const m = x.meta || {}, now = m.regularMarketPrice > 0 ? [new Date((m.regularMarketTime || Date.now() / 1000) * 1000).toISOString(), m.regularMarketPrice] : null;
  return { t18: Object.entries(d18).sort((a, b) => a[0].localeCompare(b[0])), now };
}
// Değerleme anı ızgarası: 5 dk çubuklardan her günün belirli saatlerindeki fiyatı (UTC dakika). Tam o anda başlayan çubuk varsa açılış fiyatı (ör. ABD açılışı), yoksa o ana kadarki son kapanış.
const IG_T = (() => { const t = []; for (let m = 5 * 60; m < 11 * 60; m += 30) t.push(m); for (let m = 11 * 60; m <= 16 * 60 + 30; m += 5) t.push(m); for (let m = 17 * 60; m <= 21 * 60; m += 30) t.push(m); return t; })();
async function intradayGrid(sym) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=5m&range=60d`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const x = j && j.chart && j.chart.result && j.chart.result[0]; if (!x) throw new Error('gün içi veri yok'); return gridFromChart(x);
}
function gridFromChart(x) {
  const T = x.timestamp || [], q = (x.indicators && x.indicators.quote && x.indicators.quote[0]) || {}, O = q.open || [], C = q.close || [];
  const B = []; T.forEach((t, i) => { if (C[i] != null) B.push([t * 1000, O[i] != null ? O[i] : C[i], C[i]]); }); if (!B.length) throw new Error('gün içi veri yok');
  const starts = new Map(B.map(b => [b[0], b[1]])), days = [...new Set(B.map(b => new Date(b[0]).toISOString().slice(0, 10)))].sort();
  const r6 = v => v == null ? null : +v.toPrecision(7); let k = 0; const g = [];
  for (const d of days) { const base = Date.parse(d + 'T00:00:00Z'), row = [];
    for (const m of IG_T) { const t = base + m * 60e3; if (starts.has(t)) { row.push(r6(starts.get(t))); continue; } while (k + 1 < B.length && B[k + 1][0] + 300e3 <= t) k++; row.push(B[k][0] + 300e3 <= t ? r6(B[k][2]) : null); }
    g.push([d, row]); }
  const m = x.meta || {}, now = m.regularMarketPrice > 0 ? [new Date((m.regularMarketTime || Date.now() / 1000) * 1000).toISOString(), m.regularMarketPrice] : null;
  return { ts: IG_T, g, now };
}
// Aracı kurum hedefleri — BIST: hedeffiyat.com.tr (robots.txt erişime açık; kurum, hedef, tavsiye, tarih), ABD: Yahoo not/hedef değişiklik geçmişi
const HF_UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' };
let hfMap = null, hfAt = 0;
const TR_AY = { ocak: 1, şubat: 2, mart: 3, nisan: 4, mayıs: 5, haziran: 6, temmuz: 7, ağustos: 8, eylül: 9, ekim: 10, kasım: 11, aralık: 12 };
async function hfSlug(sym) {
  if (!hfMap || Date.now() - hfAt > 7 * 864e5) {
    const h = (await getBuf('https://www.hedeffiyat.com.tr/', { headers: HF_UA })).toString('utf8'), m = {};
    for (const x of h.matchAll(/(\/senet\/([a-z0-9]+)-[^"'\s]*?-\d+)["']/g)) m[x[2].toUpperCase()] = x[1];
    if (Object.keys(m).length > 50) { hfMap = m; hfAt = Date.now(); } else if (!hfMap) throw new Error('hedeffiyat listesi okunamadı');
  }
  return hfMap[String(sym).toUpperCase()] || null;
}
const recNorm = t => { const x = String(t || '').toLocaleLowerCase('tr-TR'); if (/güçlü al|strong buy/.test(x)) return 2; if (/endeks üstü|outperform|overweight|\bal\b|^al|buy|accumulate|biriktir|add/.test(x)) return 1; if (/endeks altı|underperform|underweight|\bsat\b|^sat|sell|reduce|azalt/.test(x)) return -1; if (/nötr|tut|hold|neutral|market perform|equal|endekse paralel|sector perform|in-line|peer perform/.test(x)) return 0; return null; };
async function brokerTargets(a) {
  if (a.mkt === 'US') {
    await yahooSession();
    const j = await getJSON(`https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(a.src || a.sym)}?modules=upgradeDowngradeHistory&crumb=${encodeURIComponent(yCrumb)}`, { headers: { 'User-Agent': 'Mozilla/5.0', Cookie: yCk } });
    const H = (((j && j.quoteSummary && j.quoteSummary.result && j.quoteSummary.result[0]) || {}).upgradeDowngradeHistory || {}).history || [];
    const lim = Date.now() / 1000 - 200 * 86400;
    const list = H.filter(h => h.epochGradeDate > lim).slice(0, 80).map(h => ({ k: h.firm, h: h.currentPriceTarget || null, ph: h.priorPriceTarget || null, r: h.toGrade || '', pr: h.fromGrade || '', act: h.action, d: new Date(h.epochGradeDate * 1000).toISOString().slice(0, 10), rn: recNorm(h.toGrade) }));
    return list.length ? { src: 'Yahoo Finance', cur: null, list } : null;
  }
  const slug = await hfSlug(a.src ? a.src.replace(/\.IS$/, '') : a.sym); if (!slug) return null;
  const html = (await getBuf('https://www.hedeffiyat.com.tr' + slug, { headers: HF_UA })).toString('utf8');
  const i0 = html.indexOf('id="pills-tahminler"'); if (i0 < 0) return null;
  const i1 = html.indexOf('id="pills-raporlar"', i0), seg = html.slice(i0, i1 > 0 ? i1 : i0 + 600000), list = [];
  for (const c of seg.split(/<div id="Tahmin\d+"/).slice(1)) {
    const k = (c.match(/class="kurumLogo"[^>]*>|title="([^"]+)" class="kurumLogo"/) || [])[1] || (c.match(/<a href="\/kurum\/[^"]*" title="([^"]+)"/) || [])[1];
    const hv = (c.match(/class="hedeffiyat badge[^"]*"[^>]*>\s*<span>([\d.,]+)/) || [])[1];
    const am = c.match(/<a\s+href="\/hedef-fiyat\/[^"]*"\s+title="([^"]*)"[^>]*>\s*([^<]*?)\s*<\/a>/) || [], tt = ent(am[1] || ''), rr = ent(am[2] || '').trim();
    const dm = (c.match(/senettarih[^>]*>\s*[^,<]*,\s*(\d{1,2})\s+([^\s<]+)\s+(\d{4})/) || []);
    if (!k || !hv) continue;
    const mo = TR_AY[String(dm[2] || '').toLocaleLowerCase('tr-TR')], d = mo ? `${dm[3]}-${String(mo).padStart(2, '0')}-${String(dm[1]).padStart(2, '0')}` : null;
    const pm = tt.match(/hedef fiyat[ıi]n[ıi]\s+([\d.,]+)\s*TL'?(?:den|dan|ten|tan)\s+([\d.,]+)/i);
    list.push({ k: ent(k), h: parseFloat(hv.replace(/,/g, '')), ph: pm ? trNum(pm[1]) : null, r: rr.replace(/Get\.$/, 'Getiri'), txt: tt, d, rn: recNorm(rr) });
    if (list.length >= 60) break;
  }
  return list.length ? { src: 'hedeffiyat.com.tr', url: 'https://www.hedeffiyat.com.tr' + slug, cur: 'TRY', list } : null;
}
// Yabancı borsa yatırım fonu (ETF) içeriği: en büyük pozisyonlar + sektör ağırlıkları (Yahoo topHoldings)
async function etfHoldings(tk) {
  await yahooSession();
  const j = await getJSON(`https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(tk)}?modules=topHoldings&crumb=${encodeURIComponent(yCrumb)}`, { headers: { 'User-Agent': 'Mozilla/5.0', Cookie: yCk } });
  const t = ((j && j.quoteSummary && j.quoteSummary.result && j.quoteSummary.result[0]) || {}).topHoldings; if (!t) return null;
  const v = x => x && typeof x === 'object' ? (x.raw ?? null) : (x ?? null);
  const top = (t.holdings || []).map(h => ({ s: h.symbol, n: h.holdingName, w: v(h.holdingPercent) })).filter(h => h.s && h.w > 0);
  const sec = (t.sectorWeightings || []).map(o => { const [k, x] = Object.entries(o)[0] || []; return [k, v(x)]; }).filter(x => x[0] && x[1] > 0);
  if (!top.length && !sec.length) return null;
  return { top, sec, st: v(t.stockPosition), bd: v(t.bondPosition), cash: v(t.cashPosition), at: new Date().toISOString() };
}
// İş Yatırım şirket kartı: kurumun kendi önerisi, hedef fiyatı, yatırım teması, gelecek yıl tahminleri ve temettü geçmişi
async function isyCard(sym) {
  const html = (await getBuf(`https://www.isyatirim.com.tr/tr-tr/analiz/hisse/Sayfalar/sirket-karti.aspx?hisse=${encodeURIComponent(sym)}`, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' } })).toString('utf8');
  const out = {};
  const i = html.indexOf('id="Oneri_Aciklama"');
  if (i > 0) {
    const seg = html.slice(i, i + 9000), txt = x => ent(String(x || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    out.oneri = txt((seg.match(/^[^>]*>([^<]*)</) || [])[1]);
    const li = k => { const m = seg.match(new RegExp(k + '\\s*<span>([^<]*)</span>')); return m ? txt(m[1]) : null; };
    out.tarih = li('Son Öneri Tarihi'); out.hedef = trNum(li('Hedef Fiyat')); out.pot = li('Getiri Pot');
    out.analist = txt((seg.match(/<h4>([\s\S]*?)<\/h4>/) || [])[1]) || null;
    const tm = seg.match(/Yatırım Teması<\/b><\/p>([\s\S]*?)<\/div>/); if (tm) { const t = txt(tm[1]); out.tema = t.length > 420 ? t.slice(0, 420).replace(/\s\S*$/, '') + '…' : t; }
    out.oTarih = li('Önceki Öneri Tarihi'); out.oHedef = trNum(li('Önceki Hedef Fiyat'));
    const om = seg.match(/Önceki Hedef Fiyat[\s\S]{0,200}?<\/li>[\s\S]{0,400}?>(AL|TUT|SAT|ENDEKSE PARALEL|ENDEKSİN ÜZERİNDE GETİRİ|ENDEKSİN ALTINDA GETİRİ|GÖZDEN GEÇİRİLİYOR)</i); if (om) out.oOneri = om[1];
  }
  const T = htmlTables(html), find = re => T.find(t => t[0] && re.test(t[0].join(' ')));
  const est = find(/^Kod Satışlar \(mn TL\) Net Kar \(mn TL\) FAVÖK/); if (est && est[1]) out.tahmin = { satis: trNum(est[1][1]), netkar: trNum(est[1][2]), favok: trNum(est[1][3]), tur: est[1][4] };
  const mul = T.find(t => t[0] && /^Kod F\/K FD\/FAVÖK FD\/Satışlar PD\/DD Tahmin/.test(t[0].join(' '))); if (mul && mul[1]) out.carpan = { fk: trNum(mul[1][1]), fdfavok: trNum(mul[1][2]), pddd: trNum(mul[1][4]), tur: mul[1][5] };
  const dv = find(/^Kod Dağ\. Tarihi Temettü Verim/); if (dv) { const seen = new Set(); out.temettu = dv.slice(1).filter(r => r[1] && !seen.has(r[1]) && seen.add(r[1])).slice(0, 8).map(r => ({ d: r[1], verim: trNum(r[2]), hb: trNum(r[3]) })); }
  if (!out.oneri && !out.tahmin) return null;
  return out;
}
// KAP şirket işlemleri takvimi (genel kurul, temettü ödemesi, sermaye artırımı …): bu ay ve gelecek ay
const CA_TIP = { generalMeeting: 'Genel kurul', dividendPayment: 'Temettü ödemesi', capitalIncreaseDecrease: 'Sermaye artırımı/azaltımı', mergerDemergerAssignSubject: 'Birleşme/bölünme', retirementRight: 'Ayrılma hakkı', saleOutRight: 'Satma hakkı', tenderOffer: 'Pay alım teklifi' };
async function kapCalendar() {
  const now = new Date(), items = [];
  for (const k of [0, 1]) {
    const d = new Date(now.getFullYear(), now.getMonth() + k, 1);
    const L = await getJSON(`https://www.kap.org.tr/tr/api/ca/allCa/${d.getFullYear()}/${pad(d.getMonth() + 1)}`);
    for (const day of L || []) for (const [key, tip] of Object.entries(CA_TIP)) { const x = day[key]; if (!x || !x.companies) continue; x.companies.forEach((c, i) => items.push({ d: String(day.date).replace(/\//g, '-'), tip, firma: c, idx: (x.disclosureIndex || [])[i] || null })); }
    await sleep(300);
  }
  return { at: new Date().toISOString(), items };
}


/* ---------- TCMB fiyat endeksleri (TÜFE ve Yİ-ÜFE aylık % değişim; kaynak TÜİK) ---------- */
async function tcmbPrices() {
  const B = 'https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Enflasyon+Verileri';
  const rows = html => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => ent(c[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, '').trim()));
  const ym = s => { const m = String(s).match(/^(\d{2})-(\d{4})$/); return m ? `${m[2]}-${m[1]}` : null; };
  const num = s => { const v = parseFloat(String(s).replace(',', '.')); return isFinite(v) ? v : null; };
  const tufe = {}, ufe = {};
  const t = (await getBuf(B)).toString('utf8');
  const tufeY = {};
  for (const r of rows(t)) { const k = ym(r[0]); if (k && r.length >= 3 && num(r[2]) != null) { tufe[k] = num(r[2]); if (num(r[1]) != null) tufeY[k] = num(r[1]); } }
  await sleep(300);
  const u = (await getBuf(B + '/Uretici+Fiyatlari')).toString('utf8');
  for (const r of rows(u)) { const k = ym(r[0]); if (!k || r.length < 5) continue; const v = num(r[4]) ?? num(r[3]); if (v != null) ufe[k] = v; }
  if (Object.keys(tufe).length < 24 || Object.keys(ufe).length < 24) throw new Error('TCMB tablo yapısı değişmiş');
  return { tufe, tufeY, ufe, at: new Date().toISOString() };
}

/* ---------- TCMB Piyasa Katılımcıları Anketi (aylık): enflasyon, kur, faiz, büyüme beklentileri ---------- */
// TCMB politika faizi kararları (1 hafta repo, açık sayfa) ve Türkiye piyasa göstergeleri (Yahoo)
async function trMacro() {
  const out = {};
  const h = (await getBuf('https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Temel+Faaliyetler/Para+Politikasi/Merkez+Bankasi+Faiz+Oranlari/1+Hafta+Repo')).toString('utf8');
  const L = [...h.matchAll(/<tr[\s\S]*?<\/tr>/g)].map(m => [...m[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()))
    .map(r => { const m = r[0] && r[0].match(/^(\d{2})\.(\d{2})\.(\d{4})$/); const v = r[2] && +r[2].replace(',', '.'); return m && v ? [`${m[3]}-${m[2]}-${m[1]}`, v] : null; }).filter(Boolean);
  if (L.length < 5) throw new Error('TCMB faiz tablosu okunamadı'); out.ppk = L;
  out.px = {};
  for (const s of ['XU100.IS', 'XBANK.IS', 'XUSIN.IS', 'TUR']) { try { out.px[s] = (await yahoo(s, '5y')).map(x => [x[0], x[4]]); } catch (e) { } }
  // stres senaryoları için 10 yıllık etken serileri
  out.stress = {};
  for (const s of ['XU100.IS', 'USDTRY=X', 'GC=F', '^GSPC', 'BTC-USD']) { try { out.stress[s] = (await yahoo(s, '10y')).map(x => [x[0], x[4]]); } catch (e) { } }
  return out;
}
async function tcmbSurvey() {
  const base = 'https://www.tcmb.gov.tr';
  const h = (await getBuf(base + '/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Egilim+Anketleri/Piyasa+Katilimcilari+Anketi/')).toString('utf8');
  const m = h.match(/href="([^"]*PKA_Rapor\.pdf[^"]*)"/); if (!m) throw new Error('anket raporu bağlantısı yok');
  const url = base + m[1].replace(/&amp;/g, '&');
  const t = await require('./pdr').pdfText(await getBuf(url), 8);
  const n = re => { const x = t.match(re); return x ? parseFloat(x[1].replace(/\./g, '').replace(',', '.')) : null; };
  const ay = (t.match(/Anketi\s*\|\s*([^\s|]+\s+20\d\d)/) || t.match(/((?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|OCAK|ŞUBAT|MART|NİSAN|MAYIS|HAZİRAN|TEMMUZ|AĞUSTOS|EYLÜL|EKİM|KASIM|ARALIK)\s+20\d\d)/) || [])[1] || '';
  const out = {
    ay, url,
    tufeYS: n(/cari yıl sonu tüketici enflasyonu \(TÜFE\) beklentisi.*?bu anket döneminde yüzde ([\d,]+)/i),
    tufe12: n(/12 ay sonrası TÜFE beklentisi.*?bu anket döneminde yüzde ([\d,]+)/i),
    tufe24: n(/24 ay sonrası TÜFE beklentisi.*?bu anket döneminde yüzde ([\d,]+)/i),
    usdYS: n(/cari yıl sonu döviz kuru \(ABD Doları\/TL\) beklentisi.*?bu anket döneminde ([\d,]+) TL/i),
    usd12: n(/12 ay sonrası döviz kuru beklentisi.*?bu anket döneminde ([\d,]+) TL/i),
    faiz: n(/politika faiz oranı beklentisi bu anket döneminde yüzde ([\d,]+)/i),
    gsyh: n(/büyüme beklentileri.*?sırasıyla yüzde ([\d,]+)/i)
  };
  if (out.tufe12 == null && out.tufeYS == null) throw new Error('anket metni okunamadı');
  return out;
}


/* ---------- Fon içindeki şirketlere sektör etiketi (Yahoo arama; ISIN ya da adla) ---------- */
const SEC_TR = { Technology: 'Teknoloji', 'Communication Services': 'İletişim', 'Consumer Cyclical': 'Tüketim (döngüsel)', 'Consumer Defensive': 'Tüketim (temel)', Healthcare: 'Sağlık', 'Financial Services': 'Finans', Industrials: 'Sanayi', Energy: 'Enerji', 'Basic Materials': 'Temel malzeme', 'Real Estate': 'Gayrimenkul', Utilities: 'Kamu hizmetleri' };
async function sectorLookup(items, known, progress, max = 120) {
  const out = {}; let n = 0;
  const nk = s => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const clean = s => String(s || '').replace(/\b(INC|CORP|CORPORATION|LTD|PLC|N\.?V\.?|S\.?A\.?|AG|CO|HOLDINGS?|CLASS [A-C]|COMMON STOCK|ORD|SHS|ADR)\b\.?/gi, ' ').replace(/[^\p{L}\p{N}&. -]/gu, ' ').replace(/\s+/g, ' ').trim();
  const search = async q => { const j = await getJSON(`https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=4&newsCount=0&listsCount=0`); const L = (j && j.quotes) || []; return L.find(r => r.quoteType === 'EQUITY' && (r.sector || r.sectorDisp)) || L.find(r => r.quoteType === 'ETF') || null; };
  for (const it of items) {
    if (n >= max) break;
    const code = String(it.code || '').toUpperCase().trim(), key = it.key || code || 'N:' + nk(it.name);
    const k0 = known[key]; if (out[key] || (k0 && (!k0.miss || Date.now() - Date.parse(k0.at || 0) < 30 * 864e5))) continue;
    if (/^TR/.test(code) && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code)) continue;     // Türk payları radar sektöründen
    const qs = [];
    if (it.tk) qs.push(it.tk);
    if (/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(code)) qs.push(code);
    const nm = clean(it.name); if (nm.length >= 3 && !qs.includes(nm)) qs.push(nm);
    if (!qs.length) continue;
    n++;
    try {
      progress && n % 10 === 1 && progress(`Sektör etiketleri (${n})`);
      let x = null; for (const q of qs) { x = await search(q); if (x) break; await sleep(120); }
      if (x) out[key] = x.quoteType === 'ETF' ? { s: x.symbol, sec: 'Fon / ETF', ind: x.longname || x.shortname || '' } : { s: x.symbol, sec: SEC_TR[x.sectorDisp || x.sector] || x.sectorDisp || x.sector, ind: x.industryDisp || x.industry || '' };
      else out[key] = { sec: null, miss: 1, at: new Date().toISOString() };
    } catch (e) { out[key] = { sec: null, miss: 1, at: new Date().toISOString() }; }
    await sleep(150);
  }
  return out;
}

/* ---------- TEFAS fon kataloğu: tüm yatırım fonlarının dönem getirileri ve risk değeri ---------- */
async function tefasCatalog() {
  const per = { donemGetiri1a: '1', donemGetiri3a: '1', donemGetiri6a: '1', donemGetiri1y: '1', donemGetiriyb: '1', donemGetiri3y: '1', donemGetiri5y: '1' };
  const out = [];
  for (const tip of ['YAT', 'EMK']) {
    const j = await getJSON('https://www.tefas.gov.tr/api/funds/fonGetiriBazliBilgiGetir', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: '*/*', Origin: 'https://www.tefas.gov.tr' }, body: JSON.stringify({ dil: 'TR', fonTipi: tip, islem: 1, ...per, calismaTipi: 2, getiriOrani: '1' }) });
    if (j && j.errorMessage) throw new Error('TEFAS: ' + j.errorMessage);
    for (const x of (j && j.resultList) || []) if (x.fonKodu) out.push([x.fonKodu, x.fonUnvan, (x.fonTurAciklama || '').replace(/ Şemsiye Fonu$/, ''), x.getiri1a, x.getiri3a, x.getiri6a, x.getiriyb, x.getiri1y, x.getiri3y, x.getiri5y, +x.riskDegeri || null, tip]);
    await sleep(400);
  }
  if (out.length < 300) throw new Error('TEFAS katalog eksik');
  return { at: new Date().toISOString(), cols: ['kod', 'ad', 'tur', 'g1a', 'g3a', 'g6a', 'gyb', 'g1y', 'g3y', 'g5y', 'risk', 'tip'], rows: out };
}

/* ---------- Fırsat radarı: İş Yatırım "Temel Değerler ve Oranlar" sayfası (tüm BIST, tek istek) ---------- */
function trNum(x) { const t = String(x || '').replace(/&nbsp;/g, '').trim(); if (!t || /^A\/D$|^-$/.test(t)) return null; const v = parseFloat(t.replace(/\./g, '').replace(',', '.')); return isFinite(v) ? v : null; }
function htmlTables(html) {
  const out = [];
  for (const m of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
    const rows = [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map(r => [...r[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(c => ent(c[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()));
    out.push(rows);
  }
  return out;
}
async function radarFetch(progress) {
  progress && progress('Fırsat radarı: BIST temel oranları');
  const html = (await getBuf('https://www.isyatirim.com.tr/tr-tr/analiz/hisse/Sayfalar/Temel-Degerler-Ve-Oranlar.aspx', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' } })).toString('utf8');
  const T = htmlTables(html), find = re => T.find(t => t[0] && re.test(t[0].join(' ')) && t.length > 100);
  const basic = find(/Hisse Adı.*Sektör.*Piyasa Değeri/), val = find(/F\/K.*FD\/FAVÖK.*PD\/DD.*Son Dönem/), ret = find(/Günlük Getiri.*Yıl İçi Getiri/);
  if (!basic || !val) throw new Error('İş Yatırım tablo yapısı değişmiş');
  const rows = {};
  for (const r of basic.slice(1)) { if (!/^[A-Z0-9]{3,6}$/.test(r[0])) continue; rows[r[0]] = { k: r[0], ad: r[1], sek: r[2], px: trNum(r[3]), mc: trNum(r[4]), mcUsd: trNum(r[5]), ha: trNum(r[6]), ser: trNum(r[7]) }; }
  for (const r of val.slice(1)) { const o = rows[r[0]]; if (!o) continue; Object.assign(o, { fk: trNum(r[2]), fdf: trNum(r[3]), fds: trNum(r[4]), pddd: trNum(r[5]), donem: r[6] }); }
  if (ret) for (const r of ret.slice(1)) { const o = rows[r[0]]; if (!o) continue; Object.assign(o, { g1: trNum(r[2]), g5: trNum(r[3]), g21: trNum(r[4]), gy: trNum(r[5]) }); }
  const fc = T.find(t => t[1] && /F\/K Tahmin/.test(t[1].join(' ')) && t.length > 20);   // İş Yatırım analist tahminleri (kapsadığı ~75 hisse)
  if (fc) for (const r of fc.slice(2)) { const o = rows[r[0]]; if (!o) continue; Object.assign(o, { fkT: trNum(r[2]), fdfT: trNum(r[4]), pdT: trNum(r[6]) }); }
  return { at: new Date().toISOString(), rows };
}
// Büyük şirketler için teknik göstergeler (Yahoo, 1 yıl): RSI, 52 hafta zirvesinden uzaklık, 200 günlük ortalamaya göre konum
async function radarTech(codes, progress) {
  const out = {};
  for (const [i, k] of codes.entries()) {
    if (i % 10 === 0) progress && progress(`Fırsat radarı teknik: ${i}/${codes.length}`);
    try {
      const px = await yahoo(`${k}.IS`, '1y'); const c = px.map(r => r[4]); if (c.length < 60) continue;
      const n = c.length, last = c[n - 1];
      let g = 0, l = 0; for (let j = n - 14; j < n; j++) { const d = c[j] - c[j - 1]; if (d > 0) g += d; else l -= d; }
      // Wilder RSI (tam seri)
      let ag = 0, al = 0; for (let j = 1; j <= 14; j++) { const d = c[j] - c[j - 1]; if (d > 0) ag += d; else al -= d; } ag /= 14; al /= 14;
      for (let j = 15; j < n; j++) { const d = c[j] - c[j - 1]; ag = (ag * 13 + Math.max(d, 0)) / 14; al = (al * 13 + Math.max(-d, 0)) / 14; }
      const rsi = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
      const hi = Math.max(...px.map(r => r[2] ?? r[4])), lo = Math.min(...px.map(r => r[3] ?? r[4]));
      const s200 = n >= 200 ? c.slice(n - 200).reduce((a, b) => a + b, 0) / 200 : null;
      out[k] = { rsi: Math.round(rsi * 10) / 10, dHi: last / hi - 1, dLo: last / lo - 1, s200: s200 ? last / s200 - 1 : null, d: px[n - 1][0] };
    } catch (e) { }
    await sleep(150);
  }
  return out;
}

/* ---------- TEFAS fon fiyatları ---------- */
async function tefas(code, months) {
  const per = [1, 3, 6, 12, 36, 60].find(p => p >= months) || 60;
  const opt = { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/plain, */*' }, body: JSON.stringify({ fonKodu: String(code).toUpperCase(), dil: 'TR', periyod: per }) };
  let j; for (let k = 0; k < 3; k++) { try { j = await getJSON('https://www.tefas.gov.tr/api/funds/fonFiyatBilgiGetir', opt); break; } catch (e) { if (k === 2) throw e; await sleep(2500 * (k + 1)); } }   // TEFAS bağlantısı ara sıra kopuyor
  const L = (j && j.resultList) || [];
  const rows = L.filter(x => x && x.tarih && x.fiyat > 0).map(x => { const f = +x.fiyat; return [String(x.tarih).slice(0, 10), f, f, f, f, 0]; });
  const lastR = L[L.length - 1] || {};
  return { rows: dedupe(rows), name: lastR.fonUnvan || '', rank: lastR.kategoriDerece ? { k: +lastR.kategoriDerece, n: +lastR.kategoriFonSay || null, d: String(lastR.tarih || '').slice(0, 10) } : null };
}

// TEFAS fon künyesi: büyüklük, yatırımcı sayısı, pay adedi, pazar payı, valör, işlem saatleri, risk
async function tefasInfo(code) {
  const H = { 'Content-Type': 'application/json', Accept: '*/*', Origin: 'https://www.tefas.gov.tr' }, b = JSON.stringify({ fonKodu: String(code).toUpperCase(), dil: 'TR' });
  const [i, p] = await Promise.all([getJSON('https://www.tefas.gov.tr/api/funds/fonBilgiGetir', { method: 'POST', headers: H, body: b }), getJSON('https://www.tefas.gov.tr/api/funds/fonProfilBilgiGetir', { method: 'POST', headers: H, body: b }).catch(() => null)]);
  const x = (i && i.resultList && i.resultList[0]) || {}, y = (p && p.resultList && p.resultList[0]) || {};
  if (!x.fonKodu) return null;
  return { at: new Date().toISOString(), px: +x.sonFiyat || null, g1: x.gunlukGetiri != null ? +x.gunlukGetiri / 100 : null, pay: +x.payAdet || null, size: +x.portBuyukluk || null, inv: +x.yatirimciSayi || null, share: x.pazarPayi != null ? +x.pazarPayi : null, cat: x.fonKategori || null, rk: +x.kategoriDerece || null, rn: +x.kategoriFonSay || null,
    risk: +y.riskDegeri || null, vAl: y.fonSatisValor ?? null, vSat: y.fonGeriAlisValor ?? null, saat: y.basIsSaat && y.sonIsSaat ? `${y.basIsSaat}–${y.sonIsSaat}` : null, kap: y.kapLink || null, isin: y.isinKodu || null, durum: y.tefasDurum || null, gK: y.girisKomisyonu ?? null, cK: y.cikisKomisyonu ?? null };
}
// Fon ücretleri: KAP fon sayfasındaki "Komisyon ve gider bilgileri" (sayfanın içindeki veriden okunur)
// y: uygulanan yıllık yönetim ücreti (%), iy: içtüzükteki yıllık yönetim ücreti (%), max: fon toplam gider kesintisi üst sınırı (%), perf: performans ücreti (%)
function parseFundFees(html) {
  const t = String(html || '').replace(/\\"/g, '"');
  const num = k => { const m = t.match(new RegExp('"' + k + '":"([0-9]+(?:[.,][0-9]+)?)"')); return m ? +m[1].replace(',', '.') : null; };
  const txt = k => { const m = t.match(new RegExp('"' + k + '":"([^"]{1,200})"')); return m ? m[1] : null; };
  const y = num('uygulananYonetimUcretiOranYillikYuzde') ?? num('yonetimUcretiOraniYillikYuzde') ?? num('yonetimUcretiOranYillikYuzde');
  const o = { y, iy: num('ictuzukteYerAlanYonetimUcretiOraniYillikYuzde'), max: num('fonToplamGiderKesintisiOrani'), perf: num('performansUcretiOrani'), gK: txt('girisKomisyonu'), cK: txt('cikisKomisyonu') };
  if (o.y == null && o.iy == null) return null;
  for (const k of ['y', 'iy', 'max', 'perf']) if (o[k] != null && !(o[k] >= 0 && o[k] < 30)) o[k] = null;   // aklı başında aralık
  return o;
}
async function kapFundFees(url) {
  if (!/^https:\/\/www\.kap\.org\.tr\/tr\/fon-bilgileri\//.test(String(url || ''))) return null;
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9' }, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('www.kap.org.tr ' + r.status);
  const f = parseFundFees(await r.text()); return f ? { ...f, at: new Date().toISOString() } : null;
}
// Birden çok fonun ücreti (karşılaştırma için, istek üzerine): TEFAS künyesinden KAP sayfası, oradan ücret
async function fundFeesMany(codes) {
  const out = {}; for (const c of [...new Set((codes || []).map(x => String(x).toUpperCase()).filter(x => /^[A-Z0-9]{3}$/.test(x)))].slice(0, 15)) {
    try { const inf = await tefasInfo(c); out[c] = inf && inf.kap ? await kapFundFees(inf.kap) : null; } catch (e) { out[c] = null; } await sleep(300);
  } return out;
}
// Fon içindeki hisselerin günlük hareketi (Yahoo spark, 15 dk'lık veri; toplu)
// r18: iki işlem gününün 18:00 (BIST kapanışı, 15:00 UTC) fiyatları arası değişim; r: son iki kapanış arası değişim
async function liveMoves(syms) {
  const out = {}, L = [...new Set(syms.filter(Boolean))];
  for (let i = 0; i < L.length; i += 20) {
    const part = L.slice(i, i + 20);
    const j = await getJSON(`https://query2.finance.yahoo.com/v8/finance/spark?symbols=${part.map(encodeURIComponent).join(',')}&range=5d&interval=15m`);
    for (const [k, v] of Object.entries(j || {})) {
      const t = (v && v.timestamp) || [], c = (v && v.close) || [], at18 = {}, cls = {};
      t.forEach((ts, n) => { const x = c[n]; if (x == null) return; const d = new Date(ts * 1000), day = d.toISOString().slice(0, 10); cls[day] = x; if (d.getUTCHours() < 15 || (d.getUTCHours() === 15 && d.getUTCMinutes() === 0)) at18[day] = x; });
      const D = Object.keys(cls).sort(), E = Object.keys(at18).sort(), o = {};
      if (D.length >= 2) Object.assign(o, { r: cls[D[D.length - 1]] / cls[D[D.length - 2]] - 1, d: D[D.length - 1] });
      if (E.length >= 2) Object.assign(o, { r18: at18[E[E.length - 1]] / at18[E[E.length - 2]] - 1, d18: E[E.length - 1], d18p: E[E.length - 2] });
      if (o.r != null || o.r18 != null) out[k] = o;
    }
    await sleep(200);
  }
  return out;
}

/* ---------- Mali tablolar (İş Yatırım MaliTablo, kaynak: KAP finansal raporları) ---------- */
const FINMAP = {
  rev: ['3C'], gp: ['3D'], op: ['3DF'], ni: ['3Z'], ca: ['1A'], inv: ['1AF'], cash: ['1AA'], ta: ['1BL'],
  cl: ['2A'], tl: ['2A', '2B'], debt: ['2AA', '2BA'], eq: ['2O'], _dep: ['4B'], _cap: ['2OA'],
  cfo: ['4C'], capex: ['4CAI'], fcf: ['4CB'], fxp: ['4BE'], divp: ['4CBB'],
  // çekirdek kâr ayrıştırması: diğer faaliyet, yatırım faaliyeti, finansman, vergi öncesi diğer, ertelenmiş vergi
  oth: ['3DD', '3DE'], invA: ['3HA', '3HAA'], finn: ['3HB', '3HC'], oth2: ['3HCA'], dtax: ['3IC'], tax: ['3IA'], opex: ['3DA', '3DB', '3DC'], pbt: ['3I'], nl: ['3L']
};
const FIN_VER = 3;   // 3: çekirdek kâr ve banka kalemleri, 5 yıllık geçmiş → eski kayıtlar bir kez yeniden çekilir
// Bankalar UFRS şablonuyla raporlar
const FINMAP_BANK = {
  rev: ['3A'], ni: ['3Z'], cash: ['1A'], ta: [['1Z', '1BL', '1L']], eq: ['2O'], _cap: ['2OA'],   // iç içe dizi: ilk bulunan kod
  nii: ['3C'], fee: ['3CA'], opInc: ['3CE'], prov: ['3CF'], opex: ['3CG'], mon: ['3CK'], pbt: ['3CL'], dep: ['2A']
};
function lastQuarters(n, now = new Date()) {
  // KAP takvimi: çeyrek bitiminden ~45-70 gün sonra açıklanır; en yeni olası dönemden geriye
  let y = now.getFullYear(), m = Math.floor(now.getMonth() / 3) * 3; if (m === 0) { y--; m = 12; }
  const out = [];
  for (let i = 0; i < n; i++) { out.push({ y, m }); m -= 3; if (m <= 0) { m += 12; y--; } }
  return out;
}
async function malitablo(sym, group, per) {
  const q = per.map((p, i) => `&year${i + 1}=${p.y}&period${i + 1}=${p.m}`).join('');
  const url = `https://www.isyatirim.com.tr/_layouts/15/IsYatirim.Website/Common/Data.aspx/MaliTablo?companyCode=${encodeURIComponent(sym)}&exchange=TRY&financialGroup=${group}${q}`;
  for (let i = 0; ; i++) {   // ağ hatasında 3 deneme
    try { const j = await getJSON(url); return (j && j.value) || []; }
    catch (e) { if (i >= 2) throw e; await sleep(2500 * (i + 1)); }
  }
}
async function financials(sym, quarters = 12) {
  const all = lastQuarters(quarters);
  let group = 'XI_29', out = [], shares = null;
  for (let k = 0; k < all.length; k += 4) {
    const per = all.slice(k, k + 4);
    let items = await malitablo(sym, group, per);
    if (k === 0 && !items.some(it => it.itemCode === '1BL' && +it.value1)) {
      const b = await malitablo(sym, 'UFRS', per);
      if (b.length) { group = 'UFRS'; items = b; }
    }
    const byCode = new Map(items.map(it => [it.itemCode, it]));
    const map = group === 'UFRS' ? FINMAP_BANK : FINMAP;
    per.forEach((p, i) => {
      const val = code => { const it = byCode.get(code); const v = it ? it['value' + (i + 1)] : null; return v == null || v === '' ? null : +v; };
      const row = { y: p.y, m: p.m, src: 'isy' }; let any = false;
      for (const [key, codes] of Object.entries(map)) {
        const vs = codes.map(c => Array.isArray(c) ? c.map(val).find(v => v != null && isFinite(v) && v !== 0) : val(c)).filter(v => v != null && isFinite(v));
        if (!vs.length) continue; row[key] = vs.reduce((a, b) => a + b, 0); if (row[key] !== 0) any = true;
      }
      if (!any || !row.ta) return;
      if (group === 'UFRS' && row.tl == null && row.eq != null) row.tl = row.ta - row.eq;   // banka: toplam yükümlülük ≈ aktif − özkaynak
      if (row.op != null && row._dep != null) row.ebitda = row.op + Math.abs(row._dep);
      if (row._cap > 0 && shares == null) shares = row._cap;   // ödenmiş sermaye ≈ pay adedi (1 TL nominal)
      if (row._cap > 0) row.cap = row._cap; delete row._dep; delete row._cap; out.push(row);
    });
    await sleep(300);
  }
  return { fin: out, shares, group };
}
function mergeFin(old, rows) {
  const key = p => `${p.y}-${p.m}`, m = new Map((old || []).map(p => [key(p), p]));
  for (const r of rows) { const o = m.get(key(r)); if (o && o.man) continue; m.set(key(r), { ...(o || {}), ...r }); }  // elle düzeltilen dönem korunur
  return [...m.values()].sort((a, b) => a.y - b.y || a.m - b.m);
}

/* ---------- Toplu güncelleme ---------- */
/* ---------- Yedek fiyat kaynakları: Yahoo çalışmazsa son birkaç ayı başka açık kaynaktan al ---------- */
const ymdN = d => new Date(Date.now() - d * 864e5);
const dmyS = x => `${pad(x.getDate())}-${pad(x.getMonth() + 1)}-${x.getFullYear()}`;
async function fxBackup(cur, days) {      // ECB kurları (Frankfurter): CUR→TRY, iş günleri
  const j = await getJSON(`https://api.frankfurter.app/${isoUTC(ymdN(days))}..?from=${encodeURIComponent(cur)}&to=TRY`);
  return new Map(Object.entries(j.rates || {}).map(([d, v]) => [d, v.TRY]).filter(([, v]) => v > 0));
}
const toTRY = (rows, fx) => { const ks = [...fx.keys()].sort(); let i = 0, last = null; const out = []; for (const r of rows) { while (i < ks.length && ks[i] <= r[0]) last = fx.get(ks[i++]); if (!last) continue; out.push([r[0], r6(r[1] * last), r6(r[2] * last), r6(r[3] * last), r6(r[4] * last), r[5] || 0]); } return out; };
async function bistBackup(sym, days) {    // İş Yatırım günlük kapanış
  const j = await getJSON(`https://www.isyatirim.com.tr/_layouts/15/Isyatirim.Website/Common/Data.aspx/HisseTekil?hisse=${encodeURIComponent(sym)}&startdate=${dmyS(ymdN(days))}&enddate=${dmyS(new Date())}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  return (j.value || []).map(v => { const [d, m, y] = String(v.HGDG_TARIH).split('-'); const c = +v.HGDG_KAPANIS; return [`${y}-${m}-${d}`, c, +v.HGDG_MAX || c, +v.HGDG_MIN || c, c, +v.HGDG_HACIM || 0]; }).filter(r => r[4] > 0 && /^\d{4}-\d\d-\d\d$/.test(r[0]));
}
async function usBackup(sym, days) {      // Nasdaq günlük (USD) × ECB USD/TRY
  const num = x => +String(x || '').replace(/[$,]/g, '');
  let rows = null;
  for (const ac of ['stocks', 'etf']) { try { const j = await getJSON(`https://api.nasdaq.com/api/quote/${encodeURIComponent(sym)}/historical?assetclass=${ac}&fromdate=${isoUTC(ymdN(days))}&todate=${isoUTC(new Date())}&limit=400`, { headers: { 'User-Agent': 'Mozilla/5.0' } }); const R = j && j.data && j.data.tradesTable && j.data.tradesTable.rows; if (R && R.length) { rows = R.map(r => { const [m, d, y] = r.date.split('/'); const c = num(r.close); return [`${y}-${m}-${d}`, num(r.open) || c, num(r.high) || c, num(r.low) || c, c, num(r.volume)]; }).filter(r => r[4] > 0).sort((a, b) => a[0].localeCompare(b[0])); break; } } catch (e) { } }
  if (!rows) throw new Error('Nasdaq: veri yok');
  return toTRY(rows, await fxBackup('USD', days + 7));
}
async function coinBackup(sym, days) {    // BtcTurk (doğrudan TL); olmazsa Coinbase (USD) × ECB
  const base = coinBase(sym);
  try { const j = await getJSON(`https://graph-api.btcturk.com/v1/klines/history?symbol=${encodeURIComponent(base)}TRY&resolution=1D&from=${Math.floor(ymdN(days) / 1000)}&to=${Math.floor(Date.now() / 1000)}`); if (j && j.s === 'ok' && (j.t || []).length) return j.t.map((t, i) => [isoUTC(new Date(t * 1000)), +j.o[i], +j.h[i], +j.l[i], +j.c[i], 0]).filter(r => r[4] > 0); } catch (e) { }
  const c = await getJSON(`https://api.exchange.coinbase.com/products/${encodeURIComponent(base)}-USD/candles?granularity=86400`);
  const rows = (c || []).map(k => [isoUTC(new Date(k[0] * 1000)), k[3], k[2], k[1], k[4], 0]).filter(r => r[0] >= isoUTC(ymdN(days))).sort((a, b) => a[0].localeCompare(b[0]));
  if (!rows.length) throw new Error('Coinbase: veri yok');
  return toTRY(rows, await fxBackup('USD', days + 7));
}
// Yedek veriyi yalnızca eldeki seriyle uyumluysa kullan (bedelsiz/bölünme düzeltmesi farkı varsa karıştırma)
function backupOk(old, rows) {
  if (!rows || !rows.length) return null; if (!old || old.length < 5) return rows;
  const m = new Map(old.map(r => [r[0], r[4]])), ov = rows.filter(r => m.has(r[0])).slice(-5);
  if (!ov.length) return null;
  const dev = Math.max(...ov.map(r => Math.abs(r[4] / m.get(r[0]) - 1)));
  if (dev > .03) return null;
  const lastOld = old[old.length - 1][0]; return rows.filter(r => r[0] > lastOld);
}
async function priceBackup(a) {
  const days = 100;
  if (a.type === 'hisse') return a.mkt === 'US' ? { rows: await usBackup(a.src || a.sym, days), src: 'Nasdaq + ECB kuru' } : { rows: await bistBackup(String(a.src || a.sym).replace(/\.IS$/, ''), days), src: 'İş Yatırım' };
  if (a.type === 'coin') return { rows: await coinBackup(a.sym, days), src: 'BtcTurk / Coinbase' };
  return null;
}
function mergePx(old, rows) {
  const m = new Map((old || []).map(r => [r[0], r]));
  for (const r of rows) m.set(r[0], r);
  return [...m.values()].sort((a, b) => a[0].localeCompare(b[0])).slice(-2500);
}
async function refreshAll(data, progress, only) {
  healthReset();
  const assets = data.assets || {}, patches = {}, errors = [], updated = [];
  for (const a of Object.values(assets)) if (a && a.bist) BIST_WANT.add(a.bist);   // bir bülten indirmesi tüm BIST-bülten varlıklarına yetsin
  const want = only && only.length ? new Set(only.map(x => String(x).toUpperCase())) : null;
  // Hafif güncelleme (telefonda mobil veri): fiyat, haber ve makro her zaman; zaten elde olan ağır veriler (mali tablolar, fon raporları, radar, logolar) Wi-Fi'a ertelenir
  const lite = !!data.__lite && !want;
  // Hızlı tur (telefonda uygulama açılınca): yalnız eldeki varlıkların fiyatı; mali tablo, analist, künye, haber ve KAP sonraki tam turda
  const fast = !!data.__fast;
  const rangeFor = a => (a.px && a.px.length > 30 ? '3mo' : '5y');
  const now = Date.now();
  for (const [id, a] of Object.entries(assets)) {
    if (!a || !a.sym || (want && !want.has(a.sym))) continue;
    const patch = {};
    try {
      let rows = null;
      if (a.type === 'hisse') {
        const retry = !a.noAuto || want || !a.noAutoAt || now - Date.parse(a.noAutoAt) > 7 * 864e5 || a.noAutoAt < '2026-12-29T12:00';   // 1.41.1–1.41.2: BYF (.F), sertifika (.E/.G) ve BIST bülteni eşlemesi için bir kez yeniden dene
        if (retry) {
          progress && progress(`${a.sym} (BIST)`);
          try {
            if (a.mkt === 'US') { const r = await usStock(a.src || a.sym, rangeFor(a)); rows = r.rows; if (r.fx) patch.fx = r.fx; patch.cur = r.cur; if (!a.name && r.name) patch.name = r.name; }
            else if (a.bist) { rows = await bistHist(a.bist, a.px); if (!rows.length && !(a.px && a.px.length)) throw new Error('veri yok'); }   // Yahoo'da olmayan araç: Borsa İstanbul gün sonu bülteni
            else if (a.isy) { rows = await bistBackup(a.isy, a.px && a.px.length > 30 ? 100 : 1825); if (!rows.length) throw new Error('veri yok'); }   // Yahoo'da olmayan araç: İş Yatırım
            else {
              rows = await yahoo(a.src || `${a.sym}.IS`, rangeFor(a));
              if (yahooStale(rows)) {   // donmuş Yahoo verisi: Borsa İstanbul gün sonu bültenine geç, eski (yanlış) geçmişi at
                const f = await bistFind(a.src ? a.src.replace(/\.IS$/, '') : a.sym).catch(() => null), r = f ? await bistHist(f.code, null) : [];
                if (!r.length) throw new Error('Yahoo verisi donmuş (son kapanış ' + rows[rows.length - 1][4] + ', anlık ' + rows.rmp + '), bültende de bulunamadı');
                rows = r; patch.bist = f.code; patch.src = null; patch.__replace = true; errors.push(`${a.sym}: Yahoo'nun günlük verisi donmuştu; fiyat artık Borsa İstanbul bülteninden`);
              }
            }
            if (a.noAuto) { patch.noAuto = false; }
          }
          catch (e) {
            const nf = /404|veri yok|not found/i.test(String(e.message || e));
            // Borsa İstanbul eki: BYF'ler ".F" (GMSTR.F → Yahoo GMSTR.IS), gayrimenkul sertifikaları ".E" (DMLKT.E). Kullanıcı "GMSTRF" ya da "GMSTR.F" yazmış olabilir.
            const base = String(a.sym).toUpperCase().replace(/\.(F|E|IS)$/, ''), alts = [...new Set([base, /^[A-Z]{4,5}[FE]$/.test(base) ? base.slice(0, -1) : null].filter(Boolean))];
            if (nf && a.mkt !== 'US' && !a.src && !a.isy && !a.bist) {
              for (const c of alts) { if (rows) break; try { const r = await yahoo(c + '.IS', '5y'); if (r && r.length && !yahooStale(r)) { rows = r; patch.src = c + '.IS'; patch.noAuto = false; } } catch (x) { } }
              if (!rows) { try { const f = await bistFind(a.sym); if (f) { const r = await bistHist(f.code, null); if (r.length) { rows = r; patch.bist = f.code; patch.noAuto = false; if (!a.name && f.name) patch.name = f.name; } } } catch (x) { } }
              for (const c of [...alts, ...alts.map(x => x + '.E'), ...alts.map(x => x + '.F')]) { if (rows) break; try { const r = await bistBackup(c, 1825); if (r && r.length) { rows = r; patch.isy = c; patch.noAuto = false; patch.pxYedek = { src: 'İş Yatırım', at: new Date().toISOString() }; } } catch (x) { } }
            }
            if (rows) { /* eşleme bulundu */ }
            else if (nf) { patch.noAuto = true; patch.noAutoAt = new Date().toISOString(); if (!a.noAuto) errors.push(`${a.sym}: otomatik fiyat kaynağı yok (gayrimenkul sertifikası, varant gibi araçlar Yahoo'da bulunmuyor) — fiyatı Veri ve ayarlar → Son fiyatları hızlı güncelle ile girebilirsin`); }
            else {
              let b = null; try { b = await priceBackup(a); } catch (e2) { }
              const ok = b && backupOk(a.px, b.rows);
              if (ok && ok.length) { rows = ok; patch.pxYedek = { src: b.src, at: new Date().toISOString() }; errors.push(`${a.sym}: Yahoo çalışmadı (${String(e.message || e).slice(0, 60)}); son fiyat yedek kaynaktan (${b.src}) alındı`); }
              else if (ok) { /* yedek kaynakta yeni gün yok */ }
              else throw e;
            }
          }
        }
      }
      else if (a.type === 'emtia') { progress && progress(`${a.sym}`); const s = emtiaSource(a); rows = s.kind === 'gram' ? await gramMetal(s.futures, rangeFor(a)) : await yahoo(s.symbol, rangeFor(a));
        const k = (s.f || 1) * (1 + (+a.prem || 0) / 100);
        if (k !== 1) rows = rows.map(r => [r[0], r6(r[1] * k), r6(r[2] * k), r6(r[3] * k), r6(r[4] * k), r[5]]);
        if (!a.name && s.label) patch.name = s.label; }
      else if (a.type === 'coin') { progress && progress(`${a.sym} (coin)`);
        try { rows = await coin(a.sym, rangeFor(a)); }
        catch (e) { let b = null; try { b = await priceBackup(a); } catch (e2) { } const ok = b && backupOk(a.px, b.rows); if (ok) { rows = ok; patch.pxYedek = { src: b.src, at: new Date().toISOString() }; errors.push(`${a.sym}: Yahoo çalışmadı; fiyat yedek kaynaktan (${b.src}) alındı`); } else throw e; } }
      else if (a.type === 'fon') {
        progress && progress(`${a.sym} (TEFAS)`);
        const have = a.px && a.px.length > 30 ? a.px[a.px.length - 1][0] : null;
        const months = have ? Math.ceil((now - Date.parse(have)) / (30 * 864e5)) + 1 : 60;
        const r = await tefas(a.src || a.sym, months); rows = r.rows; if (!a.name && r.name) patch.name = r.name; if (r.rank) patch.rank = r.rank;
        // Fon künyesi ve günlük anlık görüntü (yatırımcı sayısı, büyüklük, pay adedi): günde bir
        if (!fast && /^[A-Z0-9]{3}$/.test(a.src || a.sym) && (want || !a.tf || now - Date.parse(a.tf.at) > 18 * 3600e3)) {
          try { const inf = await tefasInfo(a.src || a.sym); if (inf) { patch.tf = inf; const d = rows.length ? rows[rows.length - 1][0] : new Date().toISOString().slice(0, 10); const H = (a.tfh || []).filter(x => x.d !== d); H.push({ d, inv: inf.inv, size: inf.size, pay: inf.pay, px: inf.px }); patch.tfh = H.sort((p, q) => p.d.localeCompare(q.d)).slice(-180);
            // ücretler nadiren değişir: ayda bir ve hafif güncellemede değil
            if (inf.kap && !lite && (!a.fee || Date.now() - Date.parse(a.fee.at || 0) > 30 * 864e5)) { try { const f = await kapFundFees(inf.kap); if (f) patch.fee = f; } catch (e) { } } } } catch (e) { }
        }
      }
      if (rows && rows.length && !patch.pxYedek && a.pxYedek) patch.pxYedek = null;
      if (rows && rows.length) {
        const px = patch.__replace ? mergePx([], rows) : mergePx(a.px, rows), l = px[px.length - 1]; delete patch.__replace;
        Object.assign(patch, { px, last: l[4], lastDate: l[0] }); updated.push(a.sym);
      } else if (rows && !(a.bist && a.px && a.px.length)) errors.push(`${a.sym}: fiyat bulunamadı`);   // bültende yeni gün yoksa (tatil, akşam yayımlanmadı) hata değil
    } catch (e) { errors.push(`${a.sym}: ${e.message || e}`); }
    // Hisse: mali tablolar — ilk eklemede geçmiş 12 çeyrek, sonra haftada bir yeni dönem kontrolü
    if (!fast && a.type === 'hisse' && (!a.noFin || want) && !(patch.noAuto || (a.noAuto && !want))) {
      const age = a.finAt ? now - Date.parse(a.finAt) : Infinity;
      if ((want || !(a.fin && a.fin.length) || age > 7 * 864e5 || (a.mkt !== 'US' && a.finVer !== FIN_VER)) && !(lite && a.fin && a.fin.length)) {
        try {
          progress && progress(`${a.sym} mali tablolar`);
          const f = a.mkt === 'US' ? await foreignFin(a.src || a.sym, patch.fx || a.fx, patch.cur || a.cur) : await financials(a.src ? a.src.replace(/\.IS$/, '') : a.sym, a.fin && a.fin.length >= 16 && a.finVer === FIN_VER ? 4 : 20);
          patch.finAt = new Date().toISOString();
          if (f.fin.length) { patch.noFin = false; patch.finVer = FIN_VER; patch.fin = mergeFin(a.fin, f.fin); if (f.shares && !a.sharesMan) patch.shares = f.shares; updated.push(`${a.sym} mali`); }
          else { patch.noFin = true; if (!a.noFin) errors.push(`${a.sym}: mali tablo bulunamadı (şirket değilse ya da yeni listelendiyse normal)`); }
        } catch (e) { errors.push(`${a.sym} mali tablo: ${e.message || e}`); }
      }
    }
    // Analist beklentileri: günde bir (hisse; BIST'te İş Yatırım + Yahoo, yabancıda Yahoo)
    if (!fast && a.type === 'hisse' && !a.noAuto && !patch.noAuto && (want || !a.insAt || now - Date.parse(a.insAt) > 20 * 3600e3) && !(lite && a.insAt)) {
      const ins = { ...(a.ins || {}) }; let ok = false;
      try { progress && progress(`${a.sym} analist beklentileri`); const y = await yahooInsights(a.mkt === 'US' ? (a.src || a.sym) : `${a.sym}.IS`); if (y) { ins.y = y; ok = true; } } catch (e) { }
      if (a.mkt !== 'US') { try { const c = await isyCard(a.sym); if (c) { ins.i = c; ok = true; } } catch (e) { } }
      try { const k = await brokerTargets(a); if (k) { ins.k = { ...k, at: new Date().toISOString() }; ok = true; } } catch (e) { }
      if (ok) { patch.ins = ins; patch.insAt = new Date().toISOString(); }
    }
    if (!fast && a.type === 'hisse' && !a.noAuto && (!a.evAt || now - Date.parse(a.evAt) > 6 * 864e5 || (want && want.has(String(a.sym).toUpperCase()) && !a.spl))) {
      try { const ev = await corpEvents(a.mkt === 'US' ? (a.src || a.sym) : (a.src || `${a.sym}.IS`)); if (ev) { patch.spl = ev.spl; patch.dvs = ev.dvs; patch.dvCur = ev.cur; patch.evAt = new Date().toISOString(); } } catch (e) { }
    }
    if (Object.keys(patch).length) patches[id] = patch;
    if (!fast) await sleep(250);
  }
  if (fast) return { patches, errors, updated, health: healthSnap(), full: false, fast: true };
  // KAP: portföydeki ve takip edilen hisseler + tüm şirketler için risk kayıtları (konkordato, tedbir, soruşturma …)
  let news = {}, risk = null;
  const since = data.settings && data.settings.main && data.settings.main.kapSince;
  if (!want) {
    try {
      const syms = Object.values(assets).filter(a => a && a.type === 'hisse' && a.mkt !== 'US').map(a => a.sym);
      const R0 = (data.risk && data.risk.main) || {}, lim = new Date(Date.now() - 180 * 864e5).toISOString().slice(0, 10);
      const rk = { since: R0.until ? new Date(Date.parse(R0.until) - 2 * 864e5).toISOString().slice(0, 10) : new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10), items: JSON.parse(JSON.stringify(R0.items || {})) };
      news = await kapNews(syms, since, progress, rk);
      for (const k of Object.keys(rk.items)) { rk.items[k] = rk.items[k].filter(x => x.d >= lim).sort((p, q) => q.d.localeCompare(p.d)).slice(0, 12); if (!rk.items[k].length) delete rk.items[k]; }
      risk = { at: new Date().toISOString(), until: new Date().toISOString().slice(0, 10), items: rk.items };
    } catch (e) { errors.push(`KAP: ${e.message || e}`); }
  }
  // Basın haberleri: portföydeki ve takip edilen BIST hisseleri, günde bir
  for (const [id, a] of Object.entries(assets)) {
    if (!a || a.type !== 'hisse' || a.mkt === 'US' || a.noAuto) continue;
    if (want && !want.has(a.sym)) continue;
    if (!want && a.gnAt && Date.now() - Date.parse(a.gnAt) < 18 * 3600e3) continue;
    try { progress && progress(`${a.sym} haberleri`); const L = await pressNews(a.sym, a.name); patches[id] = { ...(patches[id] || {}), gn: L, gnAt: new Date().toISOString() }; } catch (e) { }
    await sleep(500);
  }
  // KAP: fon bildirimleri + aylık portföy dağılım raporu (fon içeriği)
  const funds = Object.entries(assets).filter(([id, a]) => a && a.type === 'fon' && a.sym && /^[A-Z0-9]{3}$/.test(a.sym) && (!want || want.has(a.sym)));
  const lastHold = a => (a.hold && a.hold.length ? a.hold[a.hold.length - 1] : null);
  const needPdr = ([id, a]) => { const h = lastHold(a); const age = a.pdrAt ? Date.now() - Date.parse(a.pdrAt) : Infinity; const pm = new Date(new Date().getFullYear(), new Date().getMonth(), 0), stale = !h || h.date < isoD(pm) /* geçen ay sonu */; return want || (stale && age > 20 * 3600e3); };
  if (funds.length && (!want || funds.some(needPdr)) && !(lite && funds.every(([, a]) => (a.hold || []).length))) {
    try {
      const scan = await kapFundScan(funds.map(([, a]) => a.sym), want ? null : since, progress);
      if (!want) Object.assign(news, scan.news);
      for (const [id, a] of funds) {
        if (!needPdr([id, a])) continue;
        const rec = scan.pdrs[a.sym]; const patch = patches[id] = patches[id] || {}; patch.pdrAt = new Date().toISOString();
        if (!rec) continue;
        const h = lastHold(a); if (h && h.idx === rec.i) continue;
        try {
          progress && progress(`${a.sym} portföy dağılım raporu`);
          const snap = await fundHolding(a.sym, rec);
          const m = new Map((a.hold || []).map(x => [x.date, x])); m.set(snap.date, snap);
          patch.hold = [...m.values()].sort((x, y) => x.date.localeCompare(y.date)).slice(-12);
          updated.push(`${a.sym} içerik`);
        } catch (e) { errors.push(`${a.sym} portföy raporu: ${e.message || e}`); }
        await sleep(300);
      }
    } catch (e) { errors.push(`KAP fon: ${e.message || e}`); }
  }
  // Fon sepeti: fonların içindeki fonları aç (Türk fonları → kendi KAP portföy raporu; yabancı ETF → Yahoo içerik ve sektör)
  let subHold = null, etfHold = null; const etfSyms = [];
  if (!lite && (!want || funds.length)) {
    try {
      const catRows = (data.fonlar && data.fonlar.main && data.fonlar.main.rows) || [], inCat = new Set(catRows.map(r => r[0]));
      const SH = (data.subHold && data.subHold.main) || {}, EH = (data.etfHold && data.etfHold.main) || {}, subW = {}, etfW = {};
      for (const [id, a] of funds) {
        const h = (patches[id] && patches[id].hold) ? patches[id].hold[patches[id].hold.length - 1] : lastHold(a); if (!h) continue;
        for (const it of h.items) {
          const c = String(it.code || it.tk || '').toUpperCase(), t = String(it.t || '');
          if (/^[A-Z0-9]{3}$/.test(c) && (inCat.has(c) || (!inCat.size && /katılma|katilma|yatırım fonu|yatirim fonu|y\.fonu/i.test(t))) && !assets[c] && it.w >= .02) subW[c] = Math.max(subW[c] || 0, it.w);
          else if (it.tk && /etf|borsa y|byf/i.test(t + ' ' + (it.name || '')) && !/^TR/.test(String(it.code || '')) && /^[A-Z][A-Z.]{0,5}$/.test(it.tk) && it.w >= .02) etfW[it.tk] = Math.max(etfW[it.tk] || 0, it.w);
        }
      }
      const pm = isoD(new Date(new Date().getFullYear(), new Date().getMonth(), 0));
      const needS = Object.keys(subW).filter(c => !SH[c] || (SH[c].date < pm && Date.now() - Date.parse(SH[c].chk || 0) > 20 * 3600e3)).slice(0, 8);
      if (needS.length) {
        const sc = await kapFundScan(needS, null, progress); subHold = {};
        for (const c of needS) { const rec = sc.pdrs[c]; if (!rec) { subHold[c] = { ...(SH[c] || { items: [] }), chk: new Date().toISOString() }; continue; } try { progress && progress(`${c} (fon içindeki fon) portföy raporu`); const snap = await fundHolding(c, rec); subHold[c] = { date: snap.date, items: snap.items, idx: snap.idx, chk: new Date().toISOString() }; } catch (e) { errors.push(`${c} iç fon raporu: ${e.message || e}`); } await sleep(300); }
      }
      const needE = Object.keys(etfW).filter(tk => !EH[tk] || Date.now() - Date.parse(EH[tk].at || 0) > 7 * 864e5).slice(0, 15);
      for (const tk of needE) { try { progress && progress(`${tk} ETF içeriği`); const e = await etfHoldings(tk); (etfHold = etfHold || {})[tk] = e || { top: [], sec: [], miss: true, at: new Date().toISOString() }; } catch (e) { } await sleep(200); }
      for (const tk of Object.keys(etfW)) { const e = (etfHold && etfHold[tk]) || EH[tk]; if (e && e.top) for (const x of e.top) etfSyms.push({ key: String(x.s).toUpperCase(), tk: x.s, name: x.n || x.s }); }
    } catch (e) { errors.push(`Fon sepeti içerikleri: ${e.message || e}`); }
  }
  // Fon içeriklerindeki yabancı şirketlere sektör etiketi (önbellekli; her güncellemede en fazla 120 yeni)
  let secmap = null;
  if (!lite) try {
    const known = (data.secmap && data.secmap.main && data.secmap.main.map) || {}, items = [];
    for (const a of Object.values(assets)) if (a && a.type === 'hisse' && a.mkt === 'US') items.push({ key: String(a.sym).toUpperCase(), tk: a.src || a.sym, name: a.name || '' });   // doğrudan yabancı hisseler
    for (const [id, a] of funds) { const h = (patches[id] && patches[id].hold) ? patches[id].hold[patches[id].hold.length - 1] : lastHold(a); if (h) items.push(...h.items.slice().sort((x, y) => y.w - x.w)); }
    items.push(...etfSyms); for (const sh of Object.values({ ...((data.subHold && data.subHold.main) || {}), ...(subHold || {}) })) if (sh && sh.items) items.push(...sh.items.filter(i => i.w > .01).sort((x, y) => y.w - x.w));
    const found = items.length ? await sectorLookup(items, known, progress) : {};
    if (Object.keys(found).length) secmap = found;
  } catch (e) { errors.push(`Sektör etiketleri: ${e.message || e}`); }
  // TCMB fiyat endeksleri ve TEFAS fon kataloğu: yalnız tam güncellemede
  let macro = null, fonlar = null;
  if (!want) {
    try { progress && progress('TCMB enflasyon verileri'); macro = await tcmbPrices(); } catch (e) { errors.push(`TCMB enflasyon: ${e.message || e}`); }
    try { progress && progress('TCMB beklenti anketi'); const pka = await tcmbSurvey(); macro = { ...(macro || {}), pka }; } catch (e) { errors.push(`TCMB anket: ${e.message || e}`); }
    try { progress && progress('TCMB politika faizi ve BIST endeksleri'); const tm = await trMacro(); macro = { ...(macro || {}), ...tm }; } catch (e) { errors.push(`Türkiye makro: ${e.message || e}`); }
    try { progress && progress('TEFAS fon kataloğu'); fonlar = await tefasCatalog(); } catch (e) { errors.push(`TEFAS katalog: ${e.message || e}`); }
  }
  // KAP şirket takvimi: yalnız tam güncellemede
  let cal = null;
  if (!want) { try { progress && progress('KAP şirket takvimi'); cal = await kapCalendar(); } catch (e) { errors.push(`KAP takvim: ${e.message || e}`); } }
  // Karşılaştırma serileri (dolar, gram altın, BIST 100): yalnız tam güncellemede
  let bench = null;
  if (!want) {
    try {
      progress && progress('Karşılaştırma serileri');
      const c = r => r.map(x => [x[0], x[4]]);
      const [usd, gold, xu] = await Promise.all([yahoo('USDTRY=X', '5y'), gramMetal('GC=F', '5y'), yahoo('XU100.IS', '5y')]);
      let eur = null; try { eur = await yahoo('EURTRY=X', '1y'); } catch (e) { }
      bench = { at: new Date().toISOString(), usd: c(usd), gold: c(gold), xu100: c(xu), ...(eur ? { eur: c(eur) } : {}) };
      // ABD endeksleri TL'ye çevrilerek (her gün o günün dolar kuruyla)
      const fxm = new Map(bench.usd); let lastFx = null;
      const inTL = r => r.map(x => { const f = fxm.get(x[0]); if (f) lastFx = f; return lastFx ? [x[0], x[4] * lastFx] : null; }).filter(Boolean);
      for (const [k, t] of [['ndx', '^NDX'], ['spx', '^GSPC']]) { try { lastFx = null; bench[k] = inTL(await yahoo(t, '5y')); } catch (e) { errors.push(`${t}: ${e.message || e}`); } }
    } catch (e) { errors.push(`Karşılaştırma serileri: ${e.message || e}`); }
  }
  // Fırsat radarı: günlük tam güncellemede ya da radar düğmesiyle
  let radar = null;
  if ((!want && !lite) || (want && want.has('__RADAR'))) {
    try {
      radar = await radarFetch(progress);
      const top = Object.values(radar.rows).filter(r => r.mc && r.ha).sort((a, b) => b.mc * b.ha - a.mc * a.ha).slice(0, 100).map(r => r.k);
      radar.top100 = top;
      radar.tech = await radarTech(top, progress);
      updated.push('fırsat radarı');
    } catch (e) { errors.push(`Fırsat radarı: ${e.message || e}`); radar = null; }
  }
  // Emtia/kripto etkenleri ve kurum beklentileri: tam güncellemede, en çok 6 saatte bir
  let mk = null;
  if (!want) {
    const kinds = new Set(), coins = new Set();
    for (const a of Object.values(assets)) { if (!a) continue; if (a.type === 'emtia') { const s = emtiaSource(a); const k = MK_KIND[s.futures || s.symbol]; if (k) kinds.add(k); } else if (a.type === 'coin') coins.add(coinBase(a.sym)); }
    const old = data.mk && data.mk.main;
    if ((kinds.size || coins.size) && (!old || now - Date.parse(old.at) > 6 * 3600e3 || [...kinds].some(k => !old.kinds?.[k]) || [...coins].some(c => !old.coins?.[c]))) {
      try { mk = await marketView([...kinds], [...coins], progress); updated.push('emtia/kripto etkenleri'); } catch (e) { errors.push(`Piyasa etkenleri: ${e.message || e}`); }
    }
  }
  let logos = null;
  if (!want && !lite) { try { const L = await assetLogos(assets, data.logos && data.logos.main, progress); if (Object.keys(L).length) logos = L; } catch (e) { } }
  return { lite, patches, errors, updated, news, radar, bench, cal, macro, fonlar, secmap, subHold, etfHold, risk, mk, logos, health: healthSnap(), full: !want };
}

module.exports = { bistBulletin, bistHist, bistFind, unzipFirst, intradayGrid, gridFromChart, IG_T, parseFundFees, kapFundFees, fundFeesMany, priceBackup, backupOk, bistBackup, usBackup, coinBackup, fxBackup, intraday18, brokerTargets, etfHoldings, recNorm, healthReset, healthSnap, evds, evdsTest, evdsMacro, marketView, MK_KIND, coinBase, headlineTargets, refreshAll, pressNews, isRisk, tefasInfo, liveMoves, tcmbPrices, tcmbSurvey, tefasCatalog, yahooInsights, isyCard, kapCalendar, yfFinancials, secFinancials, usStock, radarFetch, radarTech, kapDetail, kapAttachment, kapFundScan, fundHolding, GOLD_UNITS, goldUnit, tefas, financials, mergeFin, lastQuarters, yahoo, gramMetal, coin, kapNews, kapTip, kapDate, emtiaSource, sid };
