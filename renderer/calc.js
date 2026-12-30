/* ---- Hesap çekirdeği: saf fonksiyonlar (Node'da test edilir) ---- */
const C = (() => {
  const norm = s => String(s ?? '').replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase().replace(/ı/g, 'i')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

  function num(v) {
    if (v == null || v === '') return NaN;
    if (typeof v === 'number') return v;
    let s = String(v).trim().replace(/\s|₺|\$|€|TL|TRY|USD|%/gi, '');
    if (!s || s === '-' || s === '—') return NaN;
    const neg = /^\(.*\)$/.test(s); if (neg) s = s.slice(1, -1);
    let mult = 1; const m = s.match(/([KMBkmb])$/);
    if (m) { mult = { k: 1e3, m: 1e6, b: 1e9 }[m[1].toLowerCase()]; s = s.slice(0, -1); }
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (lc > -1) { const p = s.split(','); s = p.length > 2 ? p.join('') : p[0] + '.' + p[1]; }
    else if (ld > -1) { const p = s.split('.'); if (p.length > 2) s = p.join(''); }
    const n = parseFloat(s);
    return isNaN(n) ? NaN : (neg ? -n : n) * mult;
  }

  const pad = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => {
    y = +y; m = +m; d = +d;
    if (!(y > 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  };
  const excelDate = n => new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 10);
  const AY = { oca: 1, sub: 2, sbt: 2, mar: 3, nis: 4, may: 5, haz: 6, tem: 7, agu: 8, eyl: 9, eki: 10, kas: 11, ara: 12,
    jan: 1, feb: 2, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function toISO(v, order = 'dmy') {
    if (v instanceof Date && !isNaN(v)) return iso(v.getFullYear(), v.getMonth() + 1, v.getDate());
    if (typeof v === 'number') return v > 20000 && v < 80000 ? excelDate(v) : null;
    const s = String(v || '').trim();
    let m = s.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
    if (m) return iso(m[1], m[2], m[3]);
    m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return order === 'mdy' ? iso(y, m[1], m[2]) : iso(y, m[2], m[1]); }
    m = norm(s).match(/^([a-z]{3})[a-z]*(\d{1,2})(\d{4})$/);           // "Nov 24, 2026"
    if (m && AY[m[1]]) return iso(m[3], AY[m[1]], m[2]);
    m = norm(s).match(/^(\d{1,2})([a-z]{3})[a-z]*(\d{4})$/);           // "24 Kasım 2026"
    if (m && AY[m[2]]) return iso(m[3], AY[m[2]], m[1]);
    if (/^\d{5}$/.test(s)) return toISO(+s);
    return null;
  }
  function parseDates(vals) {
    let order = 'dmy';
    for (const v of vals) {
      const m = typeof v === 'string' && v.trim().match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
      if (m) { if (+m[1] > 12) { order = 'dmy'; break; } if (+m[2] > 12) { order = 'mdy'; break; } }
    }
    return vals.map(v => toISO(v, order));
  }

  /* ---------- Teknik göstergeler ---------- */
  function sma(a, n) {
    const o = Array(a.length).fill(null); let s = 0;
    for (let i = 0; i < a.length; i++) { s += a[i]; if (i >= n) s -= a[i - n]; if (i >= n - 1) o[i] = s / n; }
    return o;
  }
  function ema(a, n) {
    const o = Array(a.length).fill(null), k = 2 / (n + 1); let cnt = 0, sum = 0, e = null;
    for (let i = 0; i < a.length; i++) {
      const v = a[i]; if (v == null) continue;
      if (e == null) { sum += v; cnt++; if (cnt === n) { e = sum / n; o[i] = e; } }
      else { e = v * k + e * (1 - k); o[i] = e; }
    }
    return o;
  }
  function rsi(c, n = 14) {
    const o = Array(c.length).fill(null); if (c.length <= n) return o;
    let g = 0, l = 0;
    for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= n; l /= n; o[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    for (let i = n + 1; i < c.length; i++) {
      const d = c[i] - c[i - 1];
      g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
      o[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
    }
    return o;
  }
  function macd(c) {
    const a = ema(c, 12), b = ema(c, 26);
    const m = c.map((_, i) => a[i] != null && b[i] != null ? a[i] - b[i] : null);
    const s = ema(m, 9);
    return { m, s, h: m.map((v, i) => v != null && s[i] != null ? v - s[i] : null) };
  }
  function boll(c, n = 20, k = 2) {
    const mid = sma(c, n), up = [], lo = [];
    for (let i = 0; i < c.length; i++) {
      if (mid[i] == null) { up.push(null); lo.push(null); continue; }
      let v = 0; for (let j = i - n + 1; j <= i; j++) v += (c[j] - mid[i]) ** 2;
      const sd = Math.sqrt(v / n); up.push(mid[i] + k * sd); lo.push(mid[i] - k * sd);
    }
    return { mid, up, lo };
  }
  function atr(h, l, c, n = 14) {
    const tr = c.map((_, i) => i === 0 ? h[0] - l[0] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
    const o = Array(c.length).fill(null);
    if (c.length <= n) { if (c.length > 1) { const a = tr.slice(1).reduce((x, y) => x + y, 0) / (c.length - 1); o[c.length - 1] = a; } return o; }
    let a = 0; for (let i = 1; i <= n; i++) a += tr[i]; a /= n; o[n] = a;
    for (let i = n + 1; i < c.length; i++) { a = (a * (n - 1) + tr[i]) / n; o[i] = a; }
    return o;
  }
  function levels(h, l, c, A, k = 5, look = 250) {
    const n = c.length, st = Math.max(0, n - look), pts = [];
    for (let i = st + k; i < n - k; i++) {
      let isH = true, isL = true;
      for (let j = i - k; j <= i + k; j++) { if (h[j] > h[i]) isH = false; if (l[j] < l[i]) isL = false; }
      if (isH) pts.push(h[i]); if (isL) pts.push(l[i]);
    }
    const win = c.slice(st);
    pts.push(Math.min(...l.slice(st)), Math.max(...h.slice(st)));
    pts.sort((a, b) => a - b);
    const out = [], tol = Math.max(A * 0.6, (win[win.length - 1] || 1) * 0.004);
    for (const v of pts) {
      const last = out[out.length - 1];
      if (last && Math.abs(v - last.v) <= tol) { last.sum += v; last.n++; last.v = last.sum / last.n; }
      else out.push({ v, sum: v, n: 1 });
    }
    const cl = c[n - 1];
    return {
      sup: out.filter(x => x.v < cl - tol * 0.25).sort((a, b) => b.v - a.v).map(x => ({ v: x.v, n: x.n })),
      res: out.filter(x => x.v > cl + tol * 0.25).sort((a, b) => a.v - b.v).map(x => ({ v: x.v, n: x.n }))
    };
  }

  /* ---------- Getiri / risk ---------- */
  function closeAt(d, c, iso) { let r = null; for (let i = 0; i < d.length; i++) { if (d[i] <= iso) r = c[i]; else break; } return r; }
  function shift(isoDate, days) { const t = new Date(isoDate + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - days); return t.toISOString().slice(0, 10); }
  function stats(d, c, type, rf = 0) {
    const n = c.length; if (n < 2) return null;
    const per = type === 'coin' ? 365 : 252, r = [];
    for (let i = 1; i < n; i++) r.push(c[i] / c[i - 1] - 1);
    const mean = r.reduce((a, b) => a + b, 0) / r.length;
    const sd = Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, r.length - 1));
    const vol = sd * Math.sqrt(per);
    const days = (Date.parse(d[n - 1]) - Date.parse(d[0])) / 864e5;
    const cagr = days >= 30 ? (c[n - 1] / c[0]) ** (365 / days) - 1 : null;
    let peak = c[0], mdd = 0;
    for (const v of c) { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); }
    const down = r.filter(x => x < 0);
    const dsd = down.length > 1 ? Math.sqrt(down.reduce((a, b) => a + b * b, 0) / down.length) * Math.sqrt(per) : null;
    const last = d[n - 1], lc = c[n - 1];
    const ret = days => { if ((Date.parse(last) - Date.parse(d[0])) / 864e5 < days - 3) return null; const p = closeAt(d, c, shift(last, days)); return p ? lc / p - 1 : null; };
    const ytdBase = closeAt(d, c, (+last.slice(0, 4) - 1) + '-12-31');
    return {
      vol, cagr, mdd, days,
      sharpe: cagr != null && vol > 0 ? (cagr - rf) / vol : null,
      sortino: cagr != null && dsd ? (cagr - rf) / dsd : null,
      r1w: ret(7), r1m: ret(30), r3m: ret(91), r6m: ret(182), r1y: ret(365),
      ytd: ytdBase ? lc / ytdBase - 1 : null
    };
  }

  /* ---------- Teknik sinyal ---------- */
  function technical(px) {
    if (!px || px.length < 30) return null;
    const d = px.map(r => r[0]), c = px.map(r => r[4]);
    const h = px.map(r => (r[2] ?? r[4])), l = px.map(r => (r[3] ?? r[4]));
    const n = c.length, i = n - 1, cl = c[i];
    const s20 = sma(c, 20), s50 = sma(c, 50), s200 = sma(c, 200), R = rsi(c), M = macd(c), B = boll(c), A = atr(h, l, c);
    const a = A[i] || Math.abs(cl * 0.02);
    const lv = levels(h, l, c, a);
    const parts = [], why = [];
    // 1) Trend (30)
    let t = 0;
    if (s200[i] != null) {
      t += cl > s200[i] ? .5 : -.5; t += s50[i] > s200[i] ? .5 : -.5;
      why.push(cl > s200[i] ? 'Fiyat 200 günlük ortalamanın üstünde: uzun vadeli trend yukarı' : 'Fiyat 200 günlük ortalamanın altında: uzun vadeli trend aşağı');
      const cross = (() => { for (let j = i; j > Math.max(200, i - 20); j--) { const a1 = s50[j] - s200[j], a0 = s50[j - 1] - s200[j - 1]; if (a1 > 0 && a0 <= 0) return 'Son 20 günde altın kesişim (50G, 200G\'yi yukarı kesti)'; if (a1 < 0 && a0 >= 0) return 'Son 20 günde ölüm kesişimi (50G, 200G\'yi aşağı kesti)'; } return null; })();
      if (cross) why.push(cross);
    } else if (s50[i] != null) {
      t += cl > s50[i] ? .5 : -.5; t += s20[i] > s50[i] ? .5 : -.5;
      why.push((cl > s50[i] ? 'Fiyat 50 günlük ortalamanın üstünde' : 'Fiyat 50 günlük ortalamanın altında') + ' (200 gün için veri yetersiz)');
    } else {
      t += cl > s20[i] ? .5 : -.5;
      why.push(cl > s20[i] ? 'Fiyat 20 günlük ortalamanın üstünde' : 'Fiyat 20 günlük ortalamanın altında');
    }
    parts.push({ k: 'Trend', w: 30, v: t });
    // 2) MACD (20)
    let mc = 0;
    if (M.h[i] != null) {
      mc += M.h[i] > 0 ? .5 : -.5; mc += M.h[i] > M.h[i - 1] ? .5 : -.5;
      why.push(M.h[i] > 0 ? (M.h[i] > M.h[i - 1] ? 'MACD sinyal çizgisinin üstünde ve güçleniyor' : 'MACD pozitif ama ivme zayıflıyor') : (M.h[i] > M.h[i - 1] ? 'MACD negatif ama toparlanıyor' : 'MACD negatif ve zayıflıyor'));
    }
    parts.push({ k: 'Momentum (MACD)', w: 20, v: mc });
    // 3) RSI (20)
    const r = R[i]; let rv = 0;
    if (r != null) {
      rv = r < 30 ? 1 : r < 40 ? .5 : r > 75 ? -1 : r > 65 ? -.5 : 0;
      why.push(`RSI ${r.toFixed(0)}: ` + (r < 30 ? 'aşırı satım, tepki alımı ihtimali' : r < 40 ? 'zayıf bölge, ucuzlamış' : r > 75 ? 'aşırı alım, düzeltme riski' : r > 65 ? 'yükselişte ısınıyor' : 'nötr bölge'));
    }
    parts.push({ k: 'RSI', w: 20, v: rv });
    // 4) Bollinger %B (15)
    let pb = null, bv = 0;
    if (B.up[i] != null && B.up[i] > B.lo[i]) {
      pb = (cl - B.lo[i]) / (B.up[i] - B.lo[i]);
      bv = pb < 0 ? 1 : pb < .2 ? .5 : pb > 1 ? -1 : pb > .8 ? -.5 : 0;
      if (pb < .2) why.push('Fiyat Bollinger alt bandına yakın'); else if (pb > .8) why.push('Fiyat Bollinger üst bandına yakın');
    }
    parts.push({ k: 'Bollinger', w: 15, v: bv });
    // 5) Destek/direnç yakınlığı (15)
    const S1 = lv.sup[0]?.v, R1 = lv.res[0]?.v; let sv = 0;
    if (S1 != null && cl - S1 < a) { sv += 1; why.push('Fiyat güçlü bir desteğe yakın'); }
    if (R1 != null && R1 - cl < a) { sv -= 1; why.push('Fiyat dirence dayanmış'); }
    parts.push({ k: 'Destek/Direnç', w: 15, v: Math.max(-1, Math.min(1, sv)) });
    const score = Math.round(parts.reduce((s, p) => s + p.w * p.v, 0));
    // Seviyeler
    const S2 = lv.sup[1]?.v, R2 = lv.res[1]?.v;
    const useS = S1 != null && cl - S1 <= 3 * a;
    const zone = useS ? [S1, Math.min(cl, S1 + .5 * a)] : [cl - a, cl];
    const stop = useS ? S1 - .75 * a : cl - 2 * a;
    const t1 = R1 != null ? R1 : cl + 2 * a, t2 = R2 != null ? R2 : t1 + 2 * a;
    const rr = cl > stop ? (t1 - cl) / (cl - stop) : null;
    return {
      score, parts, why, last: cl, date: d[i], atr: a, rsi: r, pb, macdH: M.h[i],
      s20: s20[i], s50: s50[i], s200: s200[i], sup: lv.sup.slice(0, 3), res: lv.res.slice(0, 3),
      zone, stop, t1, t2, rr, series: { s20, s50, s200, R, M, B }
    };
  }

  /* ---------- Sinyal geçmişi ve geriye dönük test ----------
     Her gün için teknik skoru (destek/direnç hariç dört bileşen, 100'e ölçekli) yeniden hesaplar.
     Kural: skor +20'yi geçince AL (ertesi gün kapanışından girer), −20'nin altına inince SAT. */
  function sigHistory(px, ser, inT = 20, outT = -20) {
    if (!px || px.length < 60) return null;
    const c = px.map(r => r[4]), n = c.length, { s20, s50, s200, R, M, B } = ser, sc = new Array(n).fill(null);
    for (let i = 26; i < n; i++) {
      let t = 0;
      if (s200[i] != null) { t += c[i] > s200[i] ? .5 : -.5; t += s50[i] > s200[i] ? .5 : -.5; }
      else if (s50[i] != null) { t += c[i] > s50[i] ? .5 : -.5; t += s20[i] > s50[i] ? .5 : -.5; }
      else if (s20[i] != null) t += c[i] > s20[i] ? .5 : -.5;
      let mc = 0; if (M.h[i] != null && M.h[i - 1] != null) { mc += M.h[i] > 0 ? .5 : -.5; mc += M.h[i] > M.h[i - 1] ? .5 : -.5; }
      const r = R[i]; const rv = r == null ? 0 : r < 30 ? 1 : r < 40 ? .5 : r > 75 ? -1 : r > 65 ? -.5 : 0;
      let bv = 0; if (B.up[i] != null && B.up[i] > B.lo[i]) { const pb = (c[i] - B.lo[i]) / (B.up[i] - B.lo[i]); bv = pb < 0 ? 1 : pb < .2 ? .5 : pb > 1 ? -1 : pb > .8 ? -.5 : 0; }
      sc[i] = Math.round((30 * t + 20 * mc + 20 * rv + 15 * bv) / 85 * 100);
    }
    const ev = []; let hold = false;
    for (let i = 27; i < n; i++) {
      if (sc[i] == null) continue;
      if (!hold && sc[i] >= inT && (sc[i - 1] == null || sc[i - 1] < inT)) { ev.push({ i, k: 'AL', s: sc[i] }); hold = true; }
      else if (hold && sc[i] <= outT) { ev.push({ i, k: 'SAT', s: sc[i] }); hold = false; }
    }
    return { sc, ev };
  }
  function backtest(px, h, from) {
    if (!h) return null;
    const c = px.map(r => r[4]), n = c.length, st = Math.max(27, from || 0);
    const trades = []; let open = null, eq = 1, peak = 1, mdd = 0;
    const evs = h.ev.filter(e => e.i >= st && e.i + 1 < n);
    for (const e of evs) {
      if (e.k === 'AL' && !open) open = { i: e.i + 1, p: c[e.i + 1], d: px[e.i + 1][0] };
      else if (e.k === 'SAT' && open) { const p = c[e.i + 1]; trades.push({ d0: open.d, d1: px[e.i + 1][0], p0: open.p, p1: p, r: p / open.p - 1, days: e.i + 1 - open.i }); open = null; }
    }
    if (open) trades.push({ d0: open.d, d1: null, p0: open.p, p1: c[n - 1], r: c[n - 1] / open.p - 1, days: n - 1 - open.i, open: true });
    // Strateji eğrisi (elde iken fiyatla, nakitte sabit)
    const curve = []; let inPos = false, k = 0; const set = new Map(); for (const t of trades) { set.set(t.d0, 1); if (t.d1) set.set(t.d1, 0); }
    for (let i = st; i < n; i++) {
      if (inPos && i > st) eq *= c[i] / c[i - 1];
      const s = set.get(px[i][0]); if (s === 1) inPos = true; else if (s === 0) inPos = false;
      peak = Math.max(peak, eq); mdd = Math.min(mdd, eq / peak - 1); curve.push([i, eq]);
    }
    const closed = trades.filter(t => !t.open), wins = closed.filter(t => t.r > 0).length;
    const fwd = (k, d) => { const L = h.ev.filter(e => e.k === k && e.i >= st && e.i + d < n).map(e => c[e.i + d] / c[e.i] - 1); return L.length ? { n: L.length, avg: L.reduce((s, x) => s + x, 0) / L.length, hit: L.filter(x => k === 'AL' ? x > 0 : x < 0).length / L.length } : null; };
    let bmdd = 0, bpk = c[st]; for (let i = st; i < n; i++) { bpk = Math.max(bpk, c[i]); bmdd = Math.min(bmdd, c[i] / bpk - 1); }
    return { trades, strat: eq - 1, bh: c[n - 1] / c[st] - 1, mdd, bmdd, win: closed.length ? wins / closed.length : null, nClosed: closed.length, avg: closed.length ? closed.reduce((s, t) => s + t.r, 0) / closed.length : null, inMkt: curve.length ? trades.reduce((s, t) => s + t.days, 0) / curve.length : null, fwdAl: fwd('AL', 20), fwdSat: fwd('SAT', 20), curve, st };
  }

  /* ---------- Mali tablolar ---------- */
  const FIN = [
    ['rev', 'Hasılat', 'flow'], ['gp', 'Brüt kâr', 'flow'], ['ebitda', 'FAVÖK', 'flow'], ['op', 'Esas faaliyet kârı', 'flow'], ['ni', 'Net kâr (ana ortaklık)', 'flow'],
    ['ca', 'Dönen varlıklar', 'stock'], ['inv', 'Stoklar', 'stock'], ['cash', 'Nakit ve benzerleri', 'stock'], ['ta', 'Toplam varlıklar', 'stock'],
    ['cl', 'KV yükümlülükler', 'stock'], ['tl', 'Toplam yükümlülükler', 'stock'], ['debt', 'Finansal borç', 'stock'], ['eq', 'Özkaynak (ana ortaklık)', 'stock'],
    ['cfo', 'İşletme faaliyetlerinden nakit', 'flow'], ['capex', 'Yatırım harcaması (capex)', 'flow'], ['fcf', 'Serbest nakit akışı', 'flow'], ['fxp', 'Net döviz pozisyonu', 'stock']
  ];
  const FIN_ALIAS = {
    rev: ['hasilat', 'satislar', 'satisgelirleri', 'netsatislar', 'revenue', 'sales', 'gelir'],
    gp: ['brutkar', 'brutkarzarar', 'brutesasfaaliyetkari', 'grossprofit'],
    ebitda: ['favok', 'ebitda'],
    op: ['esasfaaliyetkari', 'faaliyetkari', 'esasfaaliyetkarizarari', 'operatingprofit', 'ebit'],
    ni: ['netkar', 'donemkari', 'netdonemkari', 'anaortaklikpaylari', 'netkarzarar', 'netincome', 'anaortakliknetkar'],
    ca: ['donenvarliklar', 'currentassets'], inv: ['stoklar', 'stok', 'inventory'],
    cash: ['nakit', 'nakitvenakitbenzerleri', 'cash'], ta: ['toplamvarliklar', 'aktiftoplami', 'varliklartoplami', 'totalassets'],
    cl: ['kvyukumlulukler', 'kisavadeliyukumlulukler', 'currentliabilities'], tl: ['toplamyukumlulukler', 'yukumluluklertoplami', 'totalliabilities'],
    debt: ['finansalborc', 'finansalborclar', 'toplamfinansalborc', 'borclanmalar', 'debt'],
    eq: ['ozkaynak', 'ozkaynaklar', 'anaortaklikaitozkaynaklar', 'equity'],
    cfo: ['isletmefaaliyetlerindennakit', 'isletmefaaliyetlerindenkaynaklanannetnakit', 'operatingcashflow'], capex: ['sabitsermayeyatirimlari', 'capex', 'yatirimharcamasi'],
    fcf: ['serbestnakitakim', 'serbestnakitakisi', 'freecashflow'], fxp: ['netyabanciparapozisyonu', 'netdovizpozisyonu']
  };
  function parsePeriod(s) {
    if (typeof s === 'number') { if (s > 20000 && s < 80000) s = excelDate(s); else if (!(s >= 1990 && s <= 2100)) return null; }
    const t = String(s || '').trim().toUpperCase().replace(/\s/g, '');
    let m = t.match(/^(\d{4})[/.\-]?(Q|Ç|C)?([1-4])(Q|Ç|C)?$/);
    if (m && (m[2] || m[4])) return { y: +m[1], m: +m[3] * 3 };
    m = t.match(/^(\d{4})[/.\-](\d{1,2})(?:[/.\-]\d{1,2})?$/); if (m && +m[2] >= 1 && +m[2] <= 12) return { y: +m[1], m: +m[2] };
    m = t.match(/^(\d{1,2})[/.\-](\d{4})$/); if (m) return { y: +m[2], m: +m[1] };
    m = t.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/); if (m) return { y: +m[3], m: +m[2] };
    m = t.match(/^(\d{4})$/); if (m) return { y: +m[1], m: 12 };
    return null;
  }
  const pkey = p => `${p.y}/${pad(p.m)}`;
  function finSorted(fin) { return (fin || []).filter(f => f.y && f.m).slice().sort((a, b) => a.y - b.y || a.m - b.m); }
  function ttm(fin, key) {
    const s = finSorted(fin); const cur = s[s.length - 1]; if (!cur || cur[key] == null) return null;
    if (cur.m === 12) return { v: cur[key], how: 'yıllık' };
    const fy = s.find(f => f.y === cur.y - 1 && f.m === 12), py = s.find(f => f.y === cur.y - 1 && f.m === cur.m);
    if (fy && py && fy[key] != null && py[key] != null) return { v: cur[key] + fy[key] - py[key], how: 'son 12 ay' };
    return { v: cur[key] * 12 / cur.m, how: 'yıllıklandırıldı' };
  }
  function yoy(fin, key) {
    const s = finSorted(fin); const cur = s[s.length - 1]; if (!cur) return null;
    const py = s.find(f => f.y === cur.y - 1 && f.m === cur.m);
    return py && py[key] && cur[key] != null ? cur[key] / Math.abs(py[key]) - (py[key] < 0 ? -1 : 1) : null;
  }
  function ratios(asset) {
    const s = finSorted(asset.fin); const cur = s[s.length - 1]; if (!cur) return null;
    const P = asset.last, N = asset.shares, mcap = P && N ? P * N : null;
    const T = k => ttm(s, k)?.v ?? null;
    const ni = T('ni'), rev = T('rev'), eb = T('ebitda'), gp = T('gp'), op = T('op');
    const nd = cur.debt != null ? cur.debt - (cur.cash || 0) : null;
    const ev = mcap != null && nd != null ? mcap + nd : null;
    const dv = (a, b) => a != null && b != null && b !== 0 ? a / b : null;
    const pos = (a, b) => (b != null && b > 0) ? dv(a, b) : null;
    return {
      period: pkey(cur), ttmHow: ttm(s, 'ni')?.how, mcap, ev, nd,
      pe: pos(mcap, ni), pb: pos(mcap, cur.eq), evEbitda: pos(ev, eb), evSales: pos(ev, rev),
      roe: dv(ni, cur.eq), roa: dv(ni, cur.ta),
      gm: dv(gp, rev), em: dv(eb, rev), om: dv(op, rev), nm: dv(ni, rev),
      cr: dv(cur.ca, cur.cl), qr: cur.ca != null && cur.cl ? (cur.ca - (cur.inv || 0)) / cur.cl : null,
      de: dv(cur.tl, cur.eq), ndEbitda: dv(nd, eb), eps: dv(ni, N), bvps: dv(cur.eq, N),
      revG: yoy(s, 'rev'), niG: yoy(s, 'ni'), ebG: yoy(s, 'ebitda'), negNI: ni != null && ni < 0,
      cfo: T('cfo'), fcf: T('fcf'), capex: T('capex'), fcfY: pos(T('fcf'), mcap), cfoNi: ni > 0 && T('cfo') != null ? T('cfo') / ni : null,
      fxp: cur.fxp ?? null, fxpEq: dv(cur.fxp, cur.eq), capexRev: dv(T('capex') != null ? Math.abs(T('capex')) : null, rev)
    };
  }
  /* ---------- Profesyonel sinyal testi: maliyet, risk ölçütleri, haftalık filtre, kayan pencere ---------- */
  // Belirli eşiklerle işlemleri üret (skor serisi hazır): girişte >= inT, çıkışta <= outT; trend filtresi: fiyat 150 gün ortalamasının üstündeyse giriş
  function runRule(px, sc, inT, outT, st, en, flt) {
    const c = px.map(r => r[4]), n = en ?? c.length; let hold = false; const ev = [];
    for (let i = Math.max(st, 1); i < n - 1; i++) {
      const v = sc[i]; if (v == null) continue;
      if (!hold && v >= inT && (!flt || flt[i])) { ev.push([i + 1, 1]); hold = true; }
      else if (hold && v <= outT) { ev.push([i + 1, 0]); hold = false; }
    }
    return ev;
  }
  function perf(px, ev, st, en, cost) {
    const c = px.map(r => r[4]), n = en ?? c.length, rets = [], trades = []; let pos = 0, k = 0, open = null;
    for (let i = st + 1; i < n; i++) {
      let r = pos ? c[i] / c[i - 1] - 1 : 0;
      while (k < ev.length && ev[k][0] === i) { const [, to] = ev[k++]; if (to && !pos) { pos = 1; r -= cost; open = { i, p: c[i] }; } else if (!to && pos) { pos = 0; r -= cost; trades.push(c[i] / open.p - 1 - 2 * cost); open = null; } }
      rets.push(r);
    }
    if (open) trades.push(c[n - 1] / open.p - 1 - cost);
    return { ...riskStats(rets), trades, exp: null };
  }
  function riskStats(rets) {
    const n = rets.length; if (n < 20) return { n };
    let eq = 1, pk = 1, mdd = 0; for (const r of rets) { eq *= 1 + r; pk = Math.max(pk, eq); mdd = Math.min(mdd, eq / pk - 1); }
    const yrs = n / 252, cagr = eq ** (1 / yrs) - 1, mu = rets.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(rets.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1));
    const dn = Math.sqrt(rets.reduce((a, b) => a + Math.min(0, b) ** 2, 0) / n), vol = sd * Math.sqrt(252);
    return { n, tot: eq - 1, cagr, vol, sharpe: sd ? mu / sd * Math.sqrt(252) : null, sortino: dn ? mu / dn * Math.sqrt(252) : null, mdd, calmar: mdd < 0 ? cagr / -mdd : null, exposure: rets.filter(r => r !== 0).length / n };
  }
  function tradeStats(tr) {
    if (!tr.length) return { n: 0 }; const w = tr.filter(x => x > 0), l = tr.filter(x => x <= 0), sw = w.reduce((a, b) => a + b, 0), sl = -l.reduce((a, b) => a + b, 0);
    const hit = w.length / tr.length, se = Math.sqrt(hit * (1 - hit) / tr.length);
    return { n: tr.length, hit, hitLo: Math.max(0, hit - 1.96 * se), hitHi: Math.min(1, hit + 1.96 * se), avgW: w.length ? sw / w.length : null, avgL: l.length ? -sl / l.length : null, pf: sl ? sw / sl : null };
  }
  const BT_GRID = [[10, -10], [20, -20], [30, -20], [20, -30], [30, -30], [40, -20], [10, -30]];
  // Tam değerlendirme: verilen eşiklerle, maliyet ve isteğe bağlı trend filtresiyle; kayan pencereyle eşik seçimi (12 ay eğit, 6 ay sına)
  function proTest(px, ser, o = {}) {
    const h = sigHistory(px, ser); if (!h) return null;
    const c = px.map(r => r[4]), n = c.length, cost = (o.cost ?? .25) / 100, st = Math.max(30, o.from || 0), sma150 = sma(c, 150), flt = o.flt ? c.map((v, i) => sma150[i] != null && v > sma150[i]) : null;
    const inT = o.inT ?? 20, outT = o.outT ?? -20;
    const ev = runRule(px, h.sc, inT, outT, st, n, flt), S1 = perf(px, ev, st, n, cost), bhR = []; for (let i = st + 1; i < n; i++) bhR.push(c[i] / c[i - 1] - 1);
    const B = riskStats(bhR); bhR.length && (B.tot = c[n - 1] / c[st] - 1 - cost);
    // kayan pencere
    let wf = null; const tr = 252, te = 126;
    if (n - st > tr + te + 20) {
      const oos = [], picks = []; let i0 = st;
      while (i0 + tr + 20 < n) {
        const tEnd = i0 + tr, oEnd = Math.min(n, tEnd + te); let best = null;
        for (const [a, b] of BT_GRID) { const p = perf(px, runRule(px, h.sc, a, b, i0, tEnd, flt), i0, tEnd, cost); const sc = p.sharpe ?? -9; if (!best || sc > best.sc) best = { a, b, sc }; }
        const p = perf(px, runRule(px, h.sc, best.a, best.b, tEnd, oEnd, flt), tEnd, oEnd, cost);
        // OOS günlük getirileri yeniden üret
        const evO = runRule(px, h.sc, best.a, best.b, tEnd, oEnd, flt); let pos = 0, k = 0; for (let i = tEnd + 1; i < oEnd; i++) { let r = pos ? c[i] / c[i - 1] - 1 : 0; while (k < evO.length && evO[k][0] === i) { const to = evO[k++][1]; if (to && !pos) { pos = 1; r -= cost; } else if (!to && pos) { pos = 0; r -= cost; } } oos.push(r); }
        picks.push({ d: px[tEnd][0], a: best.a, b: best.b, oos: p.tot }); i0 += te;
      }
      const bh = []; const s0 = st + tr; for (let i = s0 + 1; i < s0 + 1 + oos.length && i < n; i++) bh.push(c[i] / c[i - 1] - 1);
      wf = { S: riskStats(oos), B: riskStats(bh), picks, from: px[st + tr][0] };
    }
    return { S: S1, B, T: tradeStats(S1.trades), wf, inT, outT, cost, flt: !!o.flt, h };
  }

  /* ---------- Değerleme: çekirdek kâr, tarihsel çarpanlar, adil değer, banka oranları ---------- */
  const isBankFin = s => !!(s.length && s[s.length - 1].nii != null);
  // Çekirdek kâr: vergi öncesi kârdan diğer faaliyet, yatırım faaliyeti ve vergi öncesi diğer kalemler çıkarılır, %25 vergiyle normalleştirilir
  function coreProfit(asset) {
    const s = finSorted(asset.fin); if (!s.length || isBankFin(s)) return null;
    const T = k => ttm(s, k)?.v ?? null, ni = T('ni'), nl = T('nl'), pbt = T('pbt');
    if (ni == null || pbt == null) return null;
    const oth = T('oth') || 0, invA = T('invA') || 0, oth2 = T('oth2') || 0, dtax = T('dtax'), tax = T('tax');
    const share = nl && nl > 0 && ni / nl > 0 && ni / nl <= 1.05 ? ni / nl : 1;
    const one = oth + invA + oth2, corePbt = pbt - one, coreNi = corePbt * .75 * share;
    return { ni, coreNi, pbt, corePbt, one, oth, invA, oth2, dtax, tax, share, how: ttm(s, 'ni')?.how, oneShare: pbt ? one / Math.abs(pbt) : null };
  }
  const qtile = (a, q) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (p - i); };
  function histMultiples(asset) {
    const s = finSorted(asset.fin), px = asset.px || [], N = asset.shares; if (s.length < 5 || px.length < 120 || !N) return null;
    const bank = isBankFin(s);
    const per = s.map((f, i) => {
      const sub = s.slice(0, i + 1), tn = ttm(sub, 'ni'), te = ttm(sub, 'ebitda'), end = new Date(Date.UTC(f.y, f.m, 0));
      return { avail: new Date(end.getTime() + (f.m === 12 ? 100 : 72) * 864e5).toISOString().slice(0, 10), ni: tn && tn.how !== 'yıllıklandırıldı' ? tn.v : null, eb: !bank && te && te.how !== 'yıllıklandırıldı' ? te.v : null, eq: f.eq, nd: f.debt != null ? f.debt - (f.cash || 0) : null };
    });
    const pe = [], pb = [], ev = [], from = new Date((asset.asOf ? Date.parse(asset.asOf) : Date.now()) - 5 * 365.25 * 864e5).toISOString().slice(0, 10);
    let j = -1;
    for (let i = 0; i < px.length; i += 3) {
      const [d, , , , c] = px[i]; if (d < from || !(c > 0)) continue;
      while (j + 1 < per.length && per[j + 1].avail <= d) j++; if (j < 0) continue;
      const p = per[j], mc = c * N;
      if (p.ni > 0) pe.push([d, mc / p.ni]); if (p.eq > 0) pb.push([d, mc / p.eq]); if (p.eb > 0 && p.nd != null) ev.push([d, (mc + p.nd) / p.eb]);
    }
    const st = (arr, cur) => { const v = arr.map(x => x[1]).filter(x => isFinite(x) && x > 0 && x < 500); if (v.length < 20) return null; const rank = cur != null ? v.filter(x => x <= cur).length / v.length : null; return { n: v.length, min: Math.min(...v), q1: qtile(v, .25), med: qtile(v, .5), q3: qtile(v, .75), max: Math.max(...v), cur, rank, from: arr[0][0] }; };
    const r = ratios(asset) || {};
    return { pe: st(pe, r.pe), pb: st(pb, r.pb), ev: st(ev, r.evEbitda), ser: { pe, pb, ev }, bank };
  }
  function bankRatios(asset) {
    const s = finSorted(asset.fin); if (!isBankFin(s)) return null; const c = s[s.length - 1], T = k => ttm(s, k)?.v ?? null;
    const py = s.find(f => f.y === c.y - 1 && f.m === c.m), avgTa = py && py.ta ? (c.ta + py.ta) / 2 : c.ta;
    const nii = T('nii'), opInc = T('opInc'), opex = T('opex'), prov = T('prov'), mon = T('mon'), pbt = T('pbt'), ni = T('ni');
    const q = (a, b) => a != null && b ? a / b : null;
    return { nim: q(nii, avgTa), ci: q(opex != null ? Math.abs(opex) : null, opInc), provInc: q(prov != null ? Math.abs(prov) : null, opInc), monShare: q(mon, pbt), roe: q(ni, c.eq), roa: q(ni, avgTa), eqTa: q(c.eq, c.ta), depTa: q(c.dep, c.ta), niiG: yoy(s, 'nii'), feeG: yoy(s, 'fee') };
  }
  // Adil değer: birden çok yöntem, ağırlıklı medyan ve aralık. o: { sk: {fk, pddd}, inf, rReal, gReal, target }
  function fairValue(asset, o = {}) {
    const r = ratios(asset), P = asset.last, N = asset.shares; if (!r || !P || !N) return null;
    const s = finSorted(asset.fin), bank = isBankFin(s), H = histMultiples(asset), cp = coreProfit(asset), T = k => ttm(s, k)?.v ?? null;
    const eps = r.eps, bvps = r.bvps, coreEps = cp && cp.coreNi > 0 ? cp.coreNi / N : null, epsB = coreEps != null && eps > 0 ? Math.min(eps, coreEps) : coreEps ?? eps;
    const rR = (o.rReal ?? 10) / 100, gR = (o.gReal ?? 2) / 100, inf = o.inf ?? null, M = [];
    const add = (k, v, w, a) => { if (v != null && isFinite(v) && v > 0 && v < P * 20) M.push({ k, v, w, a }); };
    if (H && H.pe && epsB > 0) add('pe_hist', H.pe.med * epsB, 1, { m: H.pe.med, e: epsB });
    if (H && H.pb && bvps > 0) add('pb_hist', H.pb.med * bvps, bank ? 1.5 : 1, { m: H.pb.med, b: bvps });
    if (!bank && H && H.ev && T('ebitda') > 0 && r.nd != null) add('ev_hist', (H.ev.med * T('ebitda') - r.nd) / N, 1, { m: H.ev.med });
    if (o.sk && o.sk.fk > 0 && epsB > 0) add('pe_sec', o.sk.fk * epsB, .8, { m: o.sk.fk, e: epsB });
    if (o.sk && o.sk.pddd > 0 && bvps > 0) add('pb_sec', o.sk.pddd * bvps, bank ? 1 : .6, { m: o.sk.pddd });
    if (bvps > 0 && epsB != null && inf != null) { const roe = epsB / bvps, roeR = (1 + roe) / (1 + inf) - 1; if (roeR > gR - .2) { const pbj = Math.max(.2, Math.min(8, (roeR - gR) / (rR - gR))); add('pb_just', pbj * bvps, bank ? 1.5 : 1, { roe, roeR, pbj }); } }
    if (!bank) { const fcf = T('fcf'); if (fcf > 0 && r.nd != null) { const g1 = .04; let pv = 0, f = fcf; for (let t = 1; t <= 5; t++) { f *= 1 + g1; pv += f / (1 + rR) ** t; } const tv = f * (1 + gR) / (rR - gR) / (1 + rR) ** 5; add('dcf', (pv + tv - r.nd) / N, .8, { fcf, g1 }); } }
    if (!bank && eps > 0 && bvps > 0) add('graham', Math.sqrt(22.5 * epsB * bvps), .4, {});
    if (o.target > 0) add('analyst', o.target, 1, {});
    if (M.length < 2) return { M, P, bank, H, cp, few: true };
    const sorted = M.slice().sort((a, b) => a.v - b.v), W = sorted.reduce((t, m) => t + m.w, 0);
    const wq = q => { let c = 0; for (const m of sorted) { c += m.w; if (c >= q * W) return m.v; } return sorted[sorted.length - 1].v; };
    const fv = wq(.5), lo = wq(.25), hi = wq(.75);
    return { M, P, fv, lo, hi, mos: fv / P - 1, bank, H, cp, epsB, eps, coreEps, bvps };
  }

  /* Piotroski F-skoru (0–9): kârlılık, kaldıraç/likidite ve verimlilikte iyileşme. Bir yıl önceki aynı döneme göre. */
  function piotroski(asset) {
    const s = finSorted(asset.fin); const cur = s[s.length - 1]; if (!cur) return null;
    const pyIdx = s.findIndex(f => f.y === cur.y - 1 && f.m === cur.m); if (pyIdx < 0) return null;
    const ps = s.slice(0, pyIdx + 1), py = s[pyIdx];
    const T = (arr, k) => ttm(arr, k)?.v ?? null;
    const ni = T(s, 'ni'), ni0 = T(ps, 'ni'), cfo = T(s, 'cfo'), rev = T(s, 'rev'), rev0 = T(ps, 'rev'), gp = T(s, 'gp'), gp0 = T(ps, 'gp');
    const q = (a, b) => a != null && b ? a / b : null;
    const roa = q(ni, cur.ta), roa0 = q(ni0, py.ta), lev = q(cur.debt, cur.ta), lev0 = q(py.debt, py.ta), crr = q(cur.ca, cur.cl), crr0 = q(py.ca, py.cl);
    const gm = q(gp, rev), gm0 = q(gp0, rev0), at = q(rev, cur.ta), at0 = q(rev0, py.ta);
    const C = [
      ['Net kâr pozitif', roa != null ? roa > 0 : null],
      ['İşletme nakit akışı pozitif', cfo != null ? cfo > 0 : null],
      ['Aktif kârlılığı arttı', roa != null && roa0 != null ? roa > roa0 : null],
      ['Nakit akışı net kârdan büyük (kâr kalitesi)', cfo != null && ni != null ? cfo > ni : null],
      ['Borçluluk azaldı', lev != null && lev0 != null ? lev < lev0 : null],
      ['Cari oran yükseldi', crr != null && crr0 != null ? crr > crr0 : null],
      ['Yeni pay ihracı yok (sermaye artmadı)', cur.cap && py.cap ? cur.cap <= py.cap * 1.001 : null],
      ['Brüt marj arttı', gm != null && gm0 != null ? gm > gm0 : null],
      ['Aktif devir hızı arttı', at != null && at0 != null ? at > at0 : null]];
    const known = C.filter(c => c[1] != null); if (known.length < 6) return null;
    return { score: known.filter(c => c[1]).length, n: known.length, items: C.map(([l, ok]) => ({ l, ok })), vs: pkey(py) };
  }
  /* Eşikler; her biri -2..+2 puan */
  const RULES = [
    ['pe', 'F/K', r => r.negNI ? -2 : r.pe == null ? null : r.pe < 8 ? 2 : r.pe < 15 ? 1 : r.pe > 25 ? -1 : 0],
    ['pb', 'PD/DD', r => r.pb == null ? null : r.pb < 1.5 ? 2 : r.pb < 3 ? 1 : r.pb > 6 ? -1 : 0],
    ['evEbitda', 'FD/FAVÖK', r => r.evEbitda == null ? null : r.evEbitda < 6 ? 2 : r.evEbitda < 10 ? 1 : r.evEbitda > 15 ? -1 : 0],
    ['roe', 'Özkaynak kârlılığı', r => r.roe == null ? null : r.roe > .3 ? 2 : r.roe > .15 ? 1 : r.roe < .05 ? -1 : 0],
    ['nm', 'Net kâr marjı', r => r.nm == null ? null : r.nm > .15 ? 1 : r.nm < 0 ? -2 : 0],
    ['cr', 'Cari oran', r => r.cr == null ? null : r.cr > 1.5 ? 1 : r.cr < 1 ? -1 : 0],
    ['ndEbitda', 'Net borç/FAVÖK', r => r.nd == null ? null : r.nd < 0 ? 2 : r.ndEbitda == null ? null : r.ndEbitda < 1 ? 1 : r.ndEbitda > 3 ? -2 : 0],
    ['revG', 'Satış büyümesi', r => r.revG == null ? null : r.revG > .3 ? 1 : r.revG < 0 ? -1 : 0]
  ];
  function fundScore(r) {
    if (!r) return null;
    let s = 0, mx = 0; const items = [];
    for (const [k, label, f] of RULES) { const p = f(r); if (p == null) continue; s += p; mx += 2; items.push({ k, label, p }); }
    if (mx < 6) return null;
    return { score: Math.round(s / mx * 100), items };
  }
  const label = s => s >= 50 ? 'GÜÇLÜ AL' : s >= 20 ? 'AL' : s > -20 ? 'TUT' : s > -50 ? 'SAT' : 'GÜÇLÜ SAT';
  // Ağırlıklar: varsayılan %60 teknik + %40 temel. W verilirse (karneye göre ayarlanmış) onu kullanır:
  // W.t + W.f = 1; W.dc: hisselerde birleşik puanın güven çarpanı; W.dt: yalnızca teknik puanı olan varlıklarda çarpan (0–1; 1 = değişmez).
  const W0 = { t: .6, f: .4, dc: 1, dt: 1 };
  function weightsOf(W) { if (!W || !(W.t >= 0) || !(W.f >= 0) || W.t + W.f <= 0) return W0; const s = W.t + W.f; const cl = v => Math.max(0, Math.min(1, isFinite(v) ? v : 1)); return { t: W.t / s, f: W.f / s, dc: cl(W.dc), dt: cl(W.dt) }; }
  function combined(asset, W) {
    const t = technical(asset.px);
    const f = asset.type === 'hisse' ? fundScore(ratios(asset)) : null;
    if (!t && !f) return null;
    const w = weightsOf(W);
    const score = t && f ? Math.round(w.dc * (w.t * t.score + w.f * f.score)) : t ? Math.round((asset.type === 'hisse' ? w.dc : w.dt) * t.score) : Math.round(w.dc * f.score);
    return { score, label: label(score), t, f, w: w === W0 ? null : w };
  }

  /* ---------- Yöntem karnesi: geçmişte o gün bilinenle hesaplanan puanlar, sonraki getirilerle ---------- */
  // Mali tablo, dönem sonundan ~72 gün (yıllıkta ~100 gün) sonra açıklanmış sayılır: gelecekten bilgi sızmasın
  const finAvail = f => new Date(Date.UTC(f.y, f.m, 0) + (f.m === 12 ? 100 : 72) * 864e5).toISOString().slice(0, 10);
  const KH = [21, 63, 126, 252];   // ~1, 3, 6, 12 ay (işlem günü)
  function factorObs(a, o = {}) {
    const px = (a.px || []).filter(r => r[4] > 0); if (px.length < 260) return [];
    const c = px.map(r => r[4]), n = c.length, out = [], fin = finSorted(a.fin).map(f => ({ f, av: finAvail(f) }));
    const stepT = o.stepT || 5, stepF = o.stepF || 21, i0 = Math.max(200, o.from || 0);
    for (let i = i0; i < n - KH[0]; i += stepT) {
      const d = px[i][0], sub = px.slice(0, i + 1), t = technical(sub); if (!t) continue;
      const fw = {}; for (const h of KH) if (i + h < n) fw[h] = c[i + h] / c[i] - 1;
      const ob = { sym: a.sym, type: a.type, d, tech: t.score, rsi: t.rsi, fw, tp: Object.fromEntries((t.parts || []).map(p => [p.k, p.v])) };
      if (a.type === 'hisse' && fin.length && ((i - i0) / stepT) % Math.max(1, Math.round(stepF / stepT)) === 0) {
        const F = fin.filter(x => x.av <= d).map(x => x.f);
        if (F.length) {
          const v = { ...a, px: sub, fin: F, last: c[i], asOf: d }, r = ratios(v), fs = fundScore(r), pi = F.length >= 5 ? piotroski(v) : null;
          let fv = null; try { fv = fairValue(v, { inf: o.inf ?? null, rReal: o.rReal ?? 12, gReal: o.gReal ?? 2 }); } catch (e) { }
          ob.fund = true; ob.fs = fs ? fs.score : null; ob.fi = fs ? Object.fromEntries(fs.items.map(i => [i.label || i.k, i.p])) : null; ob.pio = pi ? pi.score : null; ob.mos = fv && !fv.few ? fv.mos : null;
          ob.pe = r && r.pe; ob.pb = r && r.pb;
          { const w = weightsOf(o.W); ob.comb = fs ? Math.round(w.dc * (w.t * t.score + w.f * fs.score)) : Math.round(w.dc * t.score); }
        }
      }
      if (ob.comb == null) ob.comb = a.type === 'hisse' ? null : Math.round(weightsOf(o.W).dt * t.score);
      out.push(ob);
    }
    return out;
  }
  // Gruplara göre sonraki getiri: kesitsel fark (aynı ay, aynı grup ortalamasına göre) ve zamanlama farkı (varlığın kendi ortalamasına göre)
  function factorExcess(obs, h, grp) {
    const byM = new Map(), byS = new Map();
    for (const o of obs) { const r = o.fw[h]; if (r == null) continue; const k = grp(o) + '|' + o.d.slice(0, 7); (byM.get(k) || byM.set(k, []).get(k)).push(r); (byS.get(o.sym) || byS.set(o.sym, []).get(o.sym)).push(r); }
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    for (const o of obs) { const r = o.fw[h]; if (r == null) { o.x = o.xt = null; continue; } const m = byM.get(grp(o) + '|' + o.d.slice(0, 7)); o.x = m.length >= 3 ? r - mean(m) : null; o.xt = r - mean(byS.get(o.sym)); }
    return obs;
  }
  function bucketStats(obs, val, buckets, ex, h, step) {
    const ov = Math.max(1, h / (step || 5));   // örtüşen pencereler: etkin gözlem sayısı daha az
    const st = v => { const n = v.length; if (!n) return { n: 0 }; const m = v.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0, ne = Math.max(1, n / ov); return { n, ne, m, se: sd / Math.sqrt(ne), hit: v.filter(x => x > 0).length / n, syms: 0 }; };
    const B = buckets.map(([lab, f]) => { const L = obs.filter(o => { const v = val(o); return v != null && o[ex] != null && f(v); }); const s0 = st(L.map(o => o[ex])); s0.syms = new Set(L.map(o => o.sym)).size; return { lab, ...s0 }; });
    const P = obs.filter(o => val(o) != null && o[ex] != null), rk = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); s.forEach(([, i], k) => r[i] = k); return r; };
    let ic = null; if (P.length >= 20) { const x = rk(P.map(val)), y = rk(P.map(o => o[ex])), n = P.length, mx = (n - 1) / 2; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - mx); sxx += (x[i] - mx) ** 2; syy += (y[i] - mx) ** 2; } ic = sxy / Math.sqrt(sxx * syy); }
    const top = B[0], bot = B[B.length - 1]; let spread = null, se = null, verdict = 'az';
    if (top.n && bot.n) { spread = top.m - bot.m; se = Math.sqrt(top.se ** 2 + bot.se ** 2); verdict = top.ne < 8 || bot.ne < 8 ? 'az' : spread > 2 * se ? 'iyi' : spread < -2 * se ? 'ters' : 'belirsiz'; }
    return { B, ic, spread, se, verdict, n: P.length, syms: new Set(P.map(o => o.sym)).size };
  }

  // Sıra korelasyonu (Spearman) ve anlamlılığı; örtüşen pencereler için etkin örnek: n / ov
  function rankIC(P, val, ex, ov = 1) {
    P = P.filter(o => val(o) != null && isFinite(val(o)) && o[ex] != null); const n = P.length; if (n < 20) return { ic: null, n, ne: n / ov, t: null };
    const rk = a => { const s = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length); let i = 0; while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1; } return r; };
    const x = rk(P.map(val)), y = rk(P.map(o => o[ex])), mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
    const ic = sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0, ne = Math.max(3, n / ov);
    return { ic, n, ne, t: ic * Math.sqrt((ne - 2) / Math.max(1e-9, 1 - ic * ic)) };
  }
  // Karneye göre ağırlık önerisi. Gözlemler zaman sırasına göre ikiye bölünür: ilk %60'ta ağırlık bulunur, son %40'ta (görmediği dönem) denenir.
  // Ağırlık = pozitif bilgi katsayısıyla orantılı, örnek az olduğu ölçüde varsayılana (%60/%40) çekilir; ters çıkan bileşen eksiye çevrilmez, sıfırlanır.
  function calibrate(obs, h, grp) {
    const ovF = Math.max(1, h / 20), ovT = Math.max(1, h / 5);
    const H = obs.filter(o => o.type === 'hisse' && o.fund && o.fs != null && o.fw[h] != null), T = obs.filter(o => o.type !== 'hisse' && o.fw[h] != null);
    factorExcess(H, h, grp); factorExcess(T, h, grp);
    const dates = [...new Set([...H, ...T].map(o => o.d))].sort(), cut = dates[Math.floor(dates.length * .6)] || '9999';
    const fit = (Hs, Ts) => {
      const it = rankIC(Hs, o => o.tech, 'x', ovF), iff = rankIC(Hs, o => o.fs, 'x', ovF), itt = rankIC(Ts, o => o.tech, 'xt', ovT);
            // Kanıt gücü: t ≥ 2 tam, 0–2 arası kısmi, eksi ya da anlamsız ise yok
      const ev = r => r.t == null ? 0 : Math.max(0, Math.min(1, r.t / 2));
      const pt = Math.max(0, it.ic || 0) * ev(it), pf = Math.max(0, iff.ic || 0) * ev(iff);
      // Varsayılan ağırlık, 0,10 bilgi katsayısı değerinde bir "ön kanıt" sayılır; ölçülen (anlamlılıkla tartılmış) kanıt bunun üstüne eklenir.
      // Böylece küçük ya da anlamsız farklar ağırlığı pek oynatmaz; güçlü ve anlamlı kanıt oynatır.
      const PRIOR = .10, wt = (W0.t * PRIOR + pt) / (PRIOR + pt + pf), wf = 1 - wt;
      // Güven çarpanı: bileşenler birlikte bile bilgi taşımıyorsa (IC ≤ 0 ya da anlamsız) puanı yarıya kadar sönümle
      // Güven çarpanı: değer kanıtı yoksa (t < 2) puan, örnek büyüklüğüyle orantılı olarak en fazla yarıya sönümlenir
      const damp = r => r.ic == null || r.t == null ? 1 : r.t >= 2 ? 1 : Math.max(.5, 1 - .5 * (r.ne / (r.ne + 40)) * (1 - Math.max(0, r.t) / 2));
      const cIC = rankIC(Hs.map(o => ({ ...o, c: wt * o.tech + wf * o.fs })), o => o.c, 'x', ovF);
      return { W: { t: +wt.toFixed(2), f: +wf.toFixed(2), dc: +damp(cIC).toFixed(2), dt: +damp(itt).toFixed(2) }, ic: { t: it, f: iff, tt: itt, c: cIC } };
    };
    const all = fit(H, T), tr = fit(H.filter(o => o.d < cut), T.filter(o => o.d < cut));
    const Ht = H.filter(o => o.d >= cut), Tt = T.filter(o => o.d >= cut);
    const icDef = rankIC(Ht.map(o => ({ ...o, c: W0.t * o.tech + W0.f * o.fs })), o => o.c, 'x', ovF), icNew = rankIC(Ht.map(o => ({ ...o, c: tr.W.t * o.tech + tr.W.f * o.fs })), o => o.c, 'x', ovF);
    const ttest = rankIC(Tt, o => o.tech, 'xt', ovT);
    let verdict = 'az';
    if (icDef.ic != null && icNew.ic != null && Math.min(icDef.ne, icNew.ne) >= 10) verdict = icNew.ic > icDef.ic + .02 ? (icNew.t >= 2 ? 'iyi' : 'zayif') : icNew.ic < icDef.ic - .02 ? 'kotu' : 'ayni';
    return { h, cut, W: all.W, all: all.ic, train: tr, test: { def: icDef, yeni: icNew, tek: ttest }, verdict, nH: H.length, nT: T.length };
  }
  // Bileşen bazında bilgi katsayısı: teknik parçalar (zamanlama) ve temel puan kalemleri (seçim)
  function componentIC(obs, h, grp) {
    const H = obs.filter(o => o.fw[h] != null), A = H.filter(o => o.type === 'hisse' && o.fund && o.fi); factorExcess(H, h, grp);
    const tk = [...new Set(H.flatMap(o => Object.keys(o.tp || {})))], fk = [...new Set(A.flatMap(o => Object.keys(o.fi || {})))];
    return { tek: tk.map(k => ({ k, ...rankIC(H, o => o.tp ? o.tp[k] : null, 'xt', Math.max(1, h / 5)) })), tem: fk.map(k => ({ k, ...rankIC(A, o => o.fi ? o.fi[k] : null, 'x', Math.max(1, h / 20)) })) };
  }

  /* ---------- Seçim performansı: her varlık, aynı dönemde karşılaştırma ölçütüne yatırılsaydı? ----------
     Aylık Değiştirilmiş Dietz getirisi: R = (V1 − V0 − F) / (V0 + F/2); F = ay içi net alım (alış − satış − temettü).
     Ölçüt getirisi aynı ay için hesaplanır; fark × ortalama sermaye = seçimin o ay kazandırdığı/kaybettirdiği TL. */
  function atOrBefore(ser, d) { let lo = 0, hi = (ser || []).length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (ser[m][0] <= d) { r = ser[m][1]; lo = m + 1; } else hi = m - 1; } return r; }
  function monthEnds(from, to) { const out = []; let [y, m] = from.slice(0, 7).split('-').map(Number); for (;;) { const e = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); out.push(e < to ? e : to); if (e >= to) break; m++; if (m > 12) { m = 1; y++; } } return out; }
  // Gölge portföy (PME): her alımda aynı TL ölçüte yatırılır, her satış ve temettüde aynı TL ölçütten çekilir.
  // Seçimin katkısı = bugünkü gerçek değer − gölge portföyün bugünkü değeri (kapanan pozisyonda gerçek değer 0).
  function selectionAttr({ tx, divs = [], px, bench, benchOf, to, from }) {
    const T = (tx || []).filter(t => t.d && t.sym && (t.side === 'AL' || t.side === 'SAT') && t.d <= to).sort((a, b) => a.d.localeCompare(b.d)); if (!T.length) return null;
    const bAt = (k, d) => { if (Array.isArray(k)) { // karma ölçüt: ağırlıklı getiri endeksi
        let v = 0, w = 0; for (const [kk, ww] of k) { const s = bench[kk]; if (!s || !s.length) return null; const x0 = atOrBefore(s, s[0][0]), x = atOrBefore(s, d); if (!(x > 0)) return null; v += ww * x / x0; w += ww; } return w ? v / w : null; }
      const s = bench[k]; return s ? atOrBefore(s, d) : null; };
    const out = {};
    for (const sym of [...new Set(T.map(t => t.sym))]) {
      const P = px[sym] || [], bk = benchOf[sym]; if (!bk) continue;
      const ev = T.filter(t => t.sym === sym).map(t => ({ d: t.d, q: t.side === 'AL' ? +t.qty : -t.qty, cash: t.side === 'AL' ? +t.qty * +t.price + (+t.fee || 0) : -(+t.qty * +t.price - (+t.fee || 0)) }))
        .concat(divs.filter(x => x.sym === sym && x.d && x.d <= to).map(x => ({ d: x.d, q: 0, cash: -(+x.net || 0) }))).sort((a, b) => a.d.localeCompare(b.d));
      let q = 0, u = 0, inv = 0, out$ = 0, ok = true, d0 = null;
      // fiyat ya da ölçüt serisi ilk işlemden sonra başlıyorsa karşılaştırma, ikisinin de bulunduğu ilk günden başlar
      const bFirst = Array.isArray(bk) ? bk.map(([kk]) => (bench[kk] || [])[0]?.[0] || '9999').sort().pop() : (bench[bk] || [])[0]?.[0] || '9999', pFirst = (P[0] || [])[0] || '9999';
      const start = [from || '', bFirst, pFirst].sort().pop(); if (start >= to) continue;
      const fr = start > (ev[0] || {}).d ? start : from;
      // dönem başı: o günkü değer, o gün yapılmış bir alım gibi sayılır
      let k = 0; if (fr) { while (k < ev.length && ev[k].d <= fr) q += ev[k++].q; if (q > 1e-9) { const p = atOrBefore(P, fr), b = bAt(bk, fr); if (!(p > 0) || !(b > 0)) ok = false; else { const v = q * p; u = v / b; inv = v; d0 = fr; } } else q = 0; }
      for (; k < ev.length && ok; k++) { const e = ev[k], b = bAt(bk, e.d); if (!(b > 0)) { ok = false; break; } q += e.q; if (q < 1e-9) q = 0; u += e.cash / b; if (e.cash > 0) inv += e.cash; else out$ += -e.cash; if (!d0) d0 = e.d; }
      if (!ok || !d0) continue;
      const pE = atOrBefore(P, to), bE = bAt(bk, to); if ((q > 0 && !(pE > 0)) || !(bE > 0)) continue;
      const V = q * (pE || 0), Vb = u * bE, ex = V - Vb;
      out[sym] = { sym, bench: bk, from: d0, open: q > 0, inv, out: out$, V, Vb, ex, gain: V + out$ - inv, bgain: Vb + out$ - inv, r: inv ? (V + out$) / inv - 1 : null, rb: inv ? (Vb + out$) / inv - 1 : null };
    }
    const rows = Object.values(out).sort((a, b) => b.ex - a.ex), sum = k => rows.reduce((s, r) => s + r[k], 0);
    return { rows, ex: sum('ex'), gain: sum('gain'), bgain: sum('bgain'), inv: sum('inv'), to, from: from || T[0].d };
  }

  // Ücretin uzun vadede götürdüğü pay: yıllık %f ücret, n yılda birikimin 1 − (1 − f)^n kadarını alır (getiriden bağımsız)
  const feeDrag = (fPct, n) => fPct == null ? null : 1 - Math.pow(1 - fPct / 100, n);

  /* ---------- Portföy ---------- */
  function positions(txns) {
    const P = {};
    for (const x of txns.slice().sort((a, b) => (a.d || '').localeCompare(b.d || '') || (a.side === 'AL' ? -1 : 1))) {
      const p = P[x.sym] || (P[x.sym] = { sym: x.sym, qty: 0, cost: 0, realized: 0, fees: 0, n: 0, first: x.d });
      const q = +x.qty, pr = +x.price, fee = +x.fee || 0; p.n++; p.fees += fee;
      if (x.side === 'AL') { p.qty += q; p.cost += q * pr + fee; }
      else { const avg = p.qty > 0 ? p.cost / p.qty : 0, qq = Math.min(q, p.qty); p.realized += qq * pr - fee - avg * qq; p.cost -= avg * qq; p.qty -= qq; }
      if (Math.abs(p.qty) < 1e-9) { p.qty = 0; p.cost = 0; }
    }
    return Object.values(P).map(p => ({ ...p, avg: p.qty > 0 ? p.cost / p.qty : null }));
  }

  /* ---------- Fon içeriği (look-through) ---------- */
  const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
  function ccOf(it) {
    if (it.cc) return String(it.cc).toUpperCase().slice(0, 2);
    const c = String(it.code || '').toUpperCase();
    return ISIN.test(c) ? c.slice(0, 2) : null;
  }
  function catOf(it) {
    const t = norm(it.t), c = String(it.code || '').toUpperCase(), cc = ccOf(it), nm = norm(it.name);
    if (/katilmapay|katilmabelge|yatirimfon|borsayatirim|byf|etf|yfonu/.test(t)) return 'Fon / BYF';
    if (/maden|altin|gumus|kiymetli/.test(t) || /^(altin|gumus|xau|xag)/.test(nm)) return 'Altın / kıymetli maden';
    if (/hisse|pay|equity|stock|share/.test(t)) return cc && cc !== 'TR' ? 'Hisse · yurt dışı' : cc === 'TR' ? 'Hisse · Türkiye' : 'Hisse';
    if (/tahvil|bono|borclanma|eurobond|ozelsektor|kirasertifika|sukuk|bond|finansmanbonosu|ytb/.test(t)) return 'Borçlanma araçları';
    if (/repo|mevduat|nakit|parapiyasa|vadeli mevduat|katilimhesabi|cash|takasbank/.test(t)) return 'Nakit / para piyasası';
    if (/altin|gumus|kiymetlimaden|gold|silver/.test(t)) return 'Altın / kıymetli maden';
    if (/fon|byf|etf|fund/.test(t)) return 'Fon / BYF';
    if (/vadeli|opsiyon|turev|future|option|varant/.test(t)) return 'Türev';
    if (ISIN.test(c)) {
      if (/^TRA/.test(c)) return 'Hisse · Türkiye';
      if (/^TR[TSFDB]/.test(c)) return 'Borçlanma araçları';
      return 'Hisse · yurt dışı';
    }
    if (/^[A-Z]{4,6}$/.test(c) && !t) return 'Hisse · Türkiye';
    return t ? 'Diğer' : 'Hisse';
  }
  const holdKey = it => it.code ? String(it.code).toUpperCase().trim() : 'N:' + norm(it.name);
  function normWeights(items) {
    const ws = items.map(i => i.w).filter(v => isFinite(v));
    const sum = ws.reduce((a, b) => a + b, 0);
    const k = sum > 1.5 || Math.max(0, ...ws) > 1 ? 100 : 1;
    return items.filter(i => isFinite(i.w) && i.w !== 0).map(i => ({ ...i, w: i.w / k }));
  }
  function latestHold(a) { const h = a && a.hold; return h && h.length ? h[h.length - 1] : null; }
  const DIRECT_CAT = { hisse: 'Hisse · Türkiye', emtia: 'Altın / kıymetli maden', coin: 'Kripto', fon: 'Fon (içerik girilmemiş)' };
  /* pos: [{sym, value}] açık pozisyonlar; assets: {sym: asset} */
  // Fon / ETF kalemini türüne göre sınıflandır (açılamayan iç fonlar için): ad ve TEFAS türünden
  const YSEC = { technology: 'Technology', realestate: 'Real Estate', consumer_cyclical: 'Consumer Cyclical', basic_materials: 'Basic Materials', consumer_defensive: 'Consumer Defensive', financial_services: 'Financial Services', healthcare: 'Healthcare', utilities: 'Utilities', communication_services: 'Communication Services', energy: 'Energy', industrials: 'Industrials' };
  function fundCat(it, cat) {
    const c = String(it.code || it.tk || '').toUpperCase(), info = cat && cat[c], s = norm((it.name || '') + ' ' + (it.tk || '') + ' ' + (info ? info.ad + ' ' + info.tur : '') + ' ' + (it.t || ''));
    if (/gmstr|zsilv|gumus|silver|slv|sivr|pslv/.test(s)) return 'Altın / kıymetli maden';
    if (/gldtr|zgold|qtgld|altin|gold|kiymetlimaden|maden/.test(s)) return 'Altın / kıymetli maden';
    if (/parapiyasa|kisavadeli|likit|moneymarket/.test(s)) return 'Nakit / para piyasası';
    if (/borclanma|kirasertifika|tahvil|bono|eurobond|sukuk|bond|treasury/.test(s)) return 'Borçlanma araçları';
    return null;
  }
  // Fon sepeti kalemi: rapordaki metinden alt fonun TEFAS kodunu bul ("AK3-", "AFT-AK", "FYD-QNB"); bulunamazsa türüne göre vekil
  // known: geçerli TEFAS kodları (Set). Dönüş: {code} | {proxy: 'XU100.IS' | 'QQQ' | 'GC=F'} | null (faiz gibi say)
  function fofProxy(it, known) {
    const raw = `${it.name || ''} ${it.t || ''} ${it.code || ''}`, s = norm(raw);
    for (const m of raw.matchAll(/(?:^|[\s(])([A-Z][A-Z0-9]{2})\s?-/g)) if (!known || known.has(m[1])) return { code: m[1] };
    if (/^[A-Z][A-Z0-9]{2}$/.test(String(it.code || '')) && (!known || known.has(it.code))) return { code: it.code };
    if (/altin|kiymetli|gumus|gold/.test(s)) return { proxy: 'GC=F' };
    if (/hisse|endeks|bist|equity/.test(s)) return { proxy: /yabanci|global|teknoloji|abd|amerika|nasdaq|dunya/.test(s) ? 'QQQ' : 'XU100.IS' };
    return null;
  }
  function lookThrough(pos, assets, ext) {
    const R = new Map(); let total = 0, covered = 0;
    const syms = new Set(Object.keys(assets).map(s => s.toUpperCase()));
    const canon = it => {   // TRATHYAO91M5 → THYAO (doğrudan pozisyonla birleşsin)
      const c = String(it.code || '').toUpperCase();
      if (ISIN.test(c) && c.startsWith('TRA')) { const t5 = c.slice(3, 8), t4 = c.slice(3, 7); return syms.has(t5) ? t5 : syms.has(t4) ? t4 : t5; }
      if (c && syms.has(c)) return c;
      return holdKey(it);
    };
    const add = (key, name, cat, cc, val, via, direct) => {
      const r = R.get(key) || { key, name, cat, cc, direct: 0, indirect: 0, via: {} };
      if ((!r.name || direct) && name) r.name = name; if ((!r.cc) && cc) r.cc = cc;
      if (direct) r.direct += val; else { r.indirect += val; r.via[via] = (r.via[via] || 0) + val; }
      R.set(key, r);
    };
    // Fon sepeti: iç Türk fonunu kendi raporuyla, yabancı ETF'yi en büyük pozisyonları ve sektör ağırlıklarıyla aç
    const setSec = (key, sec, ind) => { const r = R.get(key); if (r && !r.sec) { r.sec = sec; r.ind = ind; } };
    const expand = (it, ct, v, via, depth) => {
      const c = String(it.code || '').toUpperCase(), sub = ext.sub && ext.sub[c];
      if (/^[A-Z0-9]{3}$/.test(c) && sub && sub.items && sub.items.length && depth <= 2) {
        let s2 = 0; for (const j of sub.items) { s2 += j.w; const cj = catOf(j); if (expand(j, cj, v * j.w, via, depth + 1)) continue; add(canon(j), j.name || j.code, (cj === 'Fon / BYF' && fundCat(j, ext.cat)) || cj, ccOf(j), v * j.w, via, false); }
        if (s2 < .995) add('DIGER', 'Açıklanmayan / diğer', 'Diğer', null, v * (1 - s2), via, false); return true;
      }
      const tk = it.tk && String(it.tk).toUpperCase(), e = tk && ext.etf && ext.etf[tk];
      if (e && !e.miss && ((e.top && e.top.length) || (e.sec && e.sec.length))) {
        const nm = norm((it.name || '') + ' ' + tk), semi = /semicond|memory|dram|smh|soxx|chip/.test(nm), bd = e.bd || 0, cs = e.cash || 0, st = e.st != null ? e.st : Math.max(0, 1 - bd - cs);
        let used = 0; for (const x of e.top || []) { const k = String(x.s).toUpperCase(); add(k, x.n || x.s, 'Hisse · yurt dışı', /\.(AS|DE|PA|L|MI|SW|MC|T|HK|KS|TW)$/.test(k) ? null : 'US', v * x.w, via, false); used += x.w; }
        const rest = Math.max(0, st - used), secT = (e.sec || []).reduce((a, b) => a + b[1], 0);
        if (rest > .001) { if (secT > 0) for (const [k, w] of e.sec) { const nm2 = YSEC[k] || k; add('ETFSEC:' + nm2 + (semi && k === 'technology' ? ':semi' : ''), `${nm2} (ETF'lerin diğer şirketleri)`, 'Hisse · yurt dışı', 'US', v * rest * w / secT, via, false); setSec('ETFSEC:' + nm2 + (semi && k === 'technology' ? ':semi' : ''), nm2, semi && k === 'technology' ? 'Semiconductors' : ''); } else add('ETF:' + tk, tk + ' (diğer)', 'Hisse · yurt dışı', 'US', v * rest, via, false); }
        if (bd > .001) add('ETFBOND', 'ETF içindeki tahviller', 'Borçlanma araçları', null, v * bd, via, false);
        if (cs > .001 || st + bd + cs < .999) add('ETFCASH', 'ETF içindeki nakit / diğer', 'Nakit / para piyasası', null, v * Math.max(cs, 1 - st - bd), via, false);
        return true;
      }
      return false;
    };
    for (const p of pos) {
      if (!(p.value > 0)) continue; total += p.value;
      const a0 = assets[p.sym], a = a0 ? (a0.type ? a0 : { ...a0, type: p.type }) : { type: p.type }, h = a.type === 'fon' ? latestHold(a) : null;   // varlık kaydı yoksa işlemdeki türü kullan (yoksa 'Diğer'e düşüyordu)
      if (h && h.items.length) {
        covered += p.value; let sw = 0;
        for (const it of h.items) {
          sw += it.w; const v = p.value * it.w, ct = catOf(it);
          if (ext && expand(it, ct, v, p.sym, 1)) continue;
          const fc = ext && ct === 'Fon / BYF' ? fundCat(it, ext.cat) : null;
          add(canon(it), it.name || it.code, fc || ct, ccOf(it), v, p.sym, false);
        }
        if (sw < .995) add('DIGER', 'Açıklanmayan / diğer', 'Diğer', null, p.value * (1 - sw), p.sym, false);
      } else {
        add(String(p.sym).toUpperCase(), a.name || p.sym, a.type === 'hisse' && a.mkt === 'US' ? 'Hisse · yurt dışı' : (DIRECT_CAT[a.type] || 'Diğer'), a.type === 'hisse' ? (a.mkt === 'US' ? (/\.(AS|DE|PA|L|MI|SW|MC|BR|ST|CO|HE|OL)$/.test(p.sym) ? 'EU' : 'US') : 'TR') : null, p.value, null, true);
      }
    }
    const rows = [...R.values()].map(r => ({ ...r, total: r.direct + r.indirect, w: total ? (r.direct + r.indirect) / total : 0 })).sort((x, y) => y.total - x.total);
    const by = f => { const o = {}; rows.forEach(r => { const k = f(r); o[k] = (o[k] || 0) + r.total; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    return { rows, total, covered, byCat: by(r => r.cat), byCc: by(region) };
  }
  const ULKE = { TR: 'Türkiye', US: 'ABD', DE: 'Almanya', NL: 'Hollanda', IE: 'İrlanda', GB: 'Birleşik Krallık', FR: 'Fransa', CH: 'İsviçre', LU: 'Lüksemburg', CN: 'Çin', HK: 'Hong Kong', TW: 'Tayvan', JP: 'Japonya', KR: 'Güney Kore', CA: 'Kanada', KY: 'Cayman Adaları', DK: 'Danimarka', SE: 'İsveç', IL: 'İsrail', IN: 'Hindistan', AU: 'Avustralya', BM: 'Bermuda', JE: 'Jersey' };
  function region(r) {
    if (r.cat === 'Kripto') return 'Kripto (dolar bazlı)';
    if (r.cat === 'Altın / kıymetli maden') return 'Altın (dolar bazlı)';
    if (r.cc) return ULKE[r.cc] || r.cc;
    if (/Türkiye|Borçlanma|Nakit/.test(r.cat)) return 'Türkiye';
    return 'Bilinmiyor';
  }
  // Para birimi bağlılığı (yapısal): fonların içine bakılarak her kalem hangi paraya bağlı?
  // Altın, gümüş ve kripto dolarla fiyatlanır → dolar. Yabancı hisse ülkesine göre. Türkiye kalemleri → TL.
  // Not: Türkiye'nin dolar cinsi eurobondları "Borçlanma · Türkiye" görünür ve TL sayılır (veri ayrımı yok); bu yüzden dolar payı biraz eksik çıkabilir.
  const EUR_CC = new Set(['DE', 'NL', 'IE', 'FR', 'LU', 'IT', 'ES', 'BE', 'AT', 'FI', 'PT', 'GR', 'EU']);
  function ccyOf(r) {
    if (r.cat === 'Kripto' || r.cat === 'Altın / kıymetli maden') return 'USD';
    const c = String(r.cc || '').toUpperCase();
    if (c === 'TR') return 'TRY'; if (c === 'US') return 'USD'; if (EUR_CC.has(c)) return 'EUR'; if (c) return 'DIGER';
    if (/Türkiye|Borçlanma|Nakit/.test(r.cat || '')) return 'TRY';
    return 'BILINMIYOR';
  }
  function fxExposure(lt, cash) {
    const o = { TRY: 0, USD: 0, EUR: 0, DIGER: 0, BILINMIYOR: 0 };
    for (const r of (lt && lt.rows) || []) o[ccyOf(r)] += r.total || 0;
    for (const c of cash || []) { const k = String(c.cur || 'TRY').toUpperCase(); const kk = k === 'TRY' || k === 'TL' ? 'TRY' : /^(XAU|XAG|GAU|ALTIN|GUMUS)$/.test(k) ? 'USD' : o[k] != null ? k : 'DIGER'; o[kk] += c.tl || 0; }
    const total = Object.values(o).reduce((a, b) => a + b, 0), sh = {}; for (const k in o) sh[k] = total ? o[k] / total : 0;
    return { v: o, sh, total, doviz: total ? (o.USD + o.EUR + o.DIGER) / total : 0 };
  }
  function overlap(ha, hb) {
    if (!ha || !hb) return null;
    const m = new Map(ha.items.map(i => [holdKey(i), i.w])); let s = 0;
    for (const i of hb.items) { const w = m.get(holdKey(i)); if (w != null) s += Math.min(w, i.w); }
    return s;
  }
  function holdChange(a) {
    const h = a && a.hold; if (!h || h.length < 2) return null;
    const cur = h[h.length - 1], prev = h[h.length - 2];
    const P = new Map(prev.items.map(i => [holdKey(i), i])), Cm = new Map(cur.items.map(i => [holdKey(i), i]));
    const added = cur.items.filter(i => !P.has(holdKey(i))), removed = prev.items.filter(i => !Cm.has(holdKey(i)));
    const moved = cur.items.filter(i => P.has(holdKey(i))).map(i => ({ ...i, d: i.w - P.get(holdKey(i)).w })).filter(i => Math.abs(i.d) >= .005).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    return { from: prev.date, to: cur.date, added, removed, moved };
  }

  /* ---------- BES (bireysel emeklilik) ---------- */
  // Devlet katkısı oranı: 2026'dan itibaren %20 (önce %30). Hak ediş: sistemde 3 yıl %15, 6 yıl %35, 10 yıl %60; 10 yıl + 56 yaş %100.
  const BES_STEPS = [[3, .15], [6, .35], [10, .6]];
  const besDkRate = d => (d || '') < '2026-01-01' ? .3 : .2;
  function fullYears(a, b) { if (!a || !b || b < a) return 0; let y = +b.slice(0, 4) - +a.slice(0, 4); if (b.slice(5) < a.slice(5)) y--; return Math.max(0, y); }
  function addYears(d, n) { return String(+d.slice(0, 4) + n) + d.slice(4); }
  function besVesting(start, birthYear, asOf) {
    if (!start) return null; const a = asOf || new Date().toISOString().slice(0, 10), yrs = fullYears(start, a);
    const age = birthYear > 1900 ? +a.slice(0, 4) - birthYear : null;   // doğum yılından; yıl içinde bir yaş sapabilir
    let rate = 0; for (const [y, r] of BES_STEPS) if (yrs >= y) rate = r;
    const full = yrs >= 10 && age != null && age >= 56; if (full) rate = 1;
    const st = BES_STEPS.find(([y]) => yrs < y);
    let next = st ? { rate: st[1], date: addYears(start, st[0]) } : null;
    if (!st && !full) next = age != null ? { rate: 1, date: `${birthYear + 56}-12-31`, age: true } : { rate: 1, needAge: true };
    return { yrs, age, rate, full, next };
  }
  function monthsAfter(a, b) { if (!a || !b || b <= a) return 0; let m = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); if (b.slice(8) < a.slice(8)) m--; return Math.max(0, m); }
  // Son girilen dökümden bugüne tahmini değer: fonların TEFAS fiyat değişimi ile (dağılım ağırlıklı); düzenli katkı girildiyse ödenen aylar eklenir
  // snap: {d, kp: toplam ödenen katkı, bv: birikim (kendi katkın) değeri, dkv: devlet katkısı değeri, dag: {KOD: %}, dkFon: KOD}; px: {KOD: [[tarih, fiyat]]}
  // Şirket uygulamasından yapıştırılan fon tablosu: her satırda fon kodu ve sayılar (birim fiyat, pay adedi, tutar, ya da %)
  function besParse(t) {
    // Her satırda fon kodu (büyük harf) ve sayılar; kodun sayıları alt satırlarda olabilir (ekrandan kopyalama). "Devlet katkısı" başlığından sonraki fonlar devlet katkısı sayılır.
    const out = []; let cur = null, dk = false;
    for (const line of String(t || '').split(/\r?\n|[;,](?=\s*[A-ZÇĞİÖŞÜ]{3}\b)/)) {
      if (/devlet\s*katk/i.test(line) && !/[A-Z][A-Z0-9]{2}\s/.test(line.replace(/\(.*\)/, ''))) dk = true; else if (/^\s*birikim/i.test(line)) dk = false;
      const m = line.match(/(?:^|[^A-Za-z0-9ÇĞİÖŞÜçğıöşü])([A-Z][A-Z0-9]{2})(?![A-Za-z0-9ÇĞİÖŞÜçğıöşü])/);
      const rest = m ? line.slice(m.index + m[0].length) : line, toks = rest.match(/%?\s*-?\d[\d.,]*\s*%?/g) || [];
      const nums = toks.map(x => { const p = x.includes('%'), q = x.replace(/[%\s]/g, ''); return { v: /^\d{1,3}(\.\d{3})+$/.test(q) ? +q.replace(/\./g, '') : num(q), p }; }).filter(x => isFinite(x.v));
      if (m) { cur = { kod: m[1], nums, dk }; out.push(cur); } else if (cur && nums.length && !/toplam/i.test(line)) cur.nums.push(...nums);
    }
    return out.filter(r => r.nums.length);
  }
  // Satırları tutara çevir. mode: 'tutar' (son sayı TL) ya da 'adet' (son sayı pay adedi). price(kod): TEFAS birim fiyatı (bilinmiyorsa null)
  function besHold(rows, mode, price) {
    const hold = {}, pct = {}, unit = {}, warn = [], dkSet = new Set();
    for (const { kod, nums, dk } of rows) {
      if (dk) dkSet.add(kod);
      if (nums.every(n => n.p)) { pct[kod] = (pct[kod] || 0) + nums[0].v; continue; }
      const P = price ? price(kod) : null, vs = nums.filter(n => !n.p).map(n => n.v); let pi = -1;
      if (P > 0) pi = vs.findIndex(v => Math.abs(v / P - 1) < .05); else if (vs.length >= 2 && vs[0] < 50 && vs[vs.length - 1] > vs[0] * 20) pi = 0;
      const pr = pi >= 0 ? vs[pi] : P > 0 ? P : null, other = vs.filter((_, i) => i !== pi);
      if (!other.length) { warn.push(`${kod}: tutar bulunamadı`); continue; }
      let val;
      if (other.length >= 2 && pr) { const [a, b] = other.slice(-2); val = Math.abs(a * pr / b - 1) < .03 ? b : Math.abs(b * pr / a - 1) < .03 ? a : other[other.length - 1]; }
      else { const x = other[other.length - 1]; if (mode === 'adet') { if (!pr) { warn.push(`${kod}: birim fiyat yok, pay adedinden tutar hesaplanamadı`); continue; } val = x * pr; } else val = x; }
      if (P > 0 && pi < 0 && vs.length >= 2) warn.push(`${kod}: tablodaki fiyat TEFAS fiyatından (${P}) farklı, tarih doğru mu?`);
      hold[kod] = (hold[kod] || 0) + val; if (pr) unit[kod] = pr;
    }
    const adet = {}; for (const k in hold) if (unit[k] > 0) adet[k] = hold[k] / unit[k];
    return { hold, pct, unit, adet, dk: [...dkSet], warn };
  }
  // BES durumu: son fon dökümündeki pay adetleri + dökümden sonra girilen katkılar (yatırım oranına göre pay adedine çevrilir) × güncel TEFAS fiyatı.
  // h: { oran: {KOD: %}, dkFon, kayit: {...}, katki: { id: { d, tutar, dk, oran?, dkFon? } } }; px: { KOD: [[tarih, fiyat]] }
  function besState(h, px, asOf) {
    const a = asOf || new Date().toISOString().slice(0, 10); px = px || {};
    const D = Object.values(h.kayit || {}).filter(k => k.hold && Object.keys(k.hold).length && k.d <= a).sort((x, y) => x.d.localeCompare(y.d));
    if (!D.length) return null;
    const pAt = (k, d) => { const s = px[k]; return s && s.length && s[0][0] <= d ? atOrBefore(s, d) : null; };
    const pBuy = (k, d) => { const s = px[k]; if (!s || !s.length) return null; const r = s.find(x => x[0] >= d); return r ? r[1] : s[s.length - 1][1]; };   // katkı, o günün ya da ilk sonraki işlem gününün fiyatıyla paya döner
    const C = Object.entries(h.katki || {}).map(([id, c]) => ({ id, ...c })).filter(c => c.d <= a).sort((x, y) => x.d.localeCompare(y.d));
    const ownW = (L, c) => { const w = (c && c.oran) || h.oran; if (w && Object.keys(w).length) return w; const o = {}; for (const [k, v] of Object.entries(L.hold)) if (!(L.dk || []).includes(k)) o[k] = +v; return o; };
    // Bir dökümden başlayan dilim: pay adetleri ve sabit (fiyatsız) tutarlar
    const seg = (L, cs) => {
      const U = {}, F = { own: 0, dk: 0 }, dk = new Set(L.dk || []), add = (k, u, isDk) => { U[k] = U[k] || { u: 0, dk: isDk }; U[k].u += u; };
      for (const [k, v] of Object.entries(L.hold)) { const u = L.adet && L.adet[k] > 0 ? L.adet[k] : (pAt(k, L.d) ? v / pAt(k, L.d) : null); if (u) add(k, u, dk.has(k)); else F[dk.has(k) ? 'dk' : 'own'] += +v; }
      const steps = [];
      for (const c of cs) {
        const w = ownW(L, c), sw = Object.values(w).reduce((x, y) => x + +y, 0), st = { d: c.d, U: {}, F: { own: 0, dk: 0 } };
        for (const [k, wk] of Object.entries(w)) { if (!sw || !(+wk > 0)) continue; const amt = (+c.tutar || 0) * wk / sw, p = pBuy(k, c.d); if (p) st.U[k] = { u: amt / p, dk: false }; else st.F.own += amt; }
        const dkf = c.dkFon || h.dkFon || (L.dk || [])[0]; if (+c.dk > 0) { const p = dkf ? pBuy(dkf, c.d) : null; if (p) st.U[dkf] = { u: (st.U[dkf] ? st.U[dkf].u : 0) + c.dk / p, dk: true }; else st.F.dk += +c.dk; }
        steps.push(st);
      }
      return { L, U, F, steps };
    };
    const segs = D.map((L, i) => seg(L, C.filter(c => c.d > L.d && (!D[i + 1] || c.d <= D[i + 1].d))));
    const valAt = (S, t) => { let own = S.F.own, dkv = S.F.dk; const one = (U, k) => { const p = pAt(k, t) || pBuy(k, t); return p ? U[k].u * p : 0; };
      for (const k in S.U) S.U[k].dk ? (dkv += one(S.U, k)) : (own += one(S.U, k));
      for (const st of S.steps) if (st.d <= t) { own += st.F.own; dkv += st.F.dk; for (const k in st.U) st.U[k].dk ? (dkv += one(st.U, k)) : (own += one(st.U, k)); }
      return { own, dkv }; };
    const last = segs[segs.length - 1], now = valAt(last, a), cs = C.filter(c => c.d > last.L.d);
    // Güncel pay adetleri (fon bazında)
    const units = {}; for (const k in last.U) units[k] = { u: last.U[k].u, dk: last.U[k].dk }; for (const st of last.steps) for (const k in st.U) { units[k] = units[k] || { u: 0, dk: st.U[k].dk }; units[k].u += st.U[k].u; }
    for (const k in units) { const p = pAt(k, a) || pBuy(k, a); units[k].p = p; units[k].v = p ? units[k].u * p : null; }
    // Değer serisi: ilk dökümden bugüne (fiyat günleri)
    const ks = new Set(); for (const S of segs) { for (const k in S.U) ks.add(k); for (const st of S.steps) for (const k in st.U) ks.add(k); }
    const days = [...new Set([...ks].flatMap(k => (px[k] || []).map(x => x[0])).filter(d => d >= D[0].d && d <= a))].sort(); if (!days.includes(a)) days.push(a);
    const paidBase = D[0].kp > 0 ? +D[0].kp : null;
    const series = days.map(t => { let i = 0; while (i + 1 < segs.length && segs[i + 1].L.d <= t) i++; const S = segs[i], v = valAt(S, t);
      const paid = S.L.kp > 0 ? +S.L.kp + C.filter(c => c.d > S.L.d && c.d <= t).reduce((x, c) => x + (+c.tutar || 0), 0) : null; const flow = C.filter(c => c.d <= t).reduce((x, c) => x + (+c.tutar || 0) + (+c.dk || 0), 0); return [t, v.own + v.dkv, paid, v.dkv, flow]; });
    const paidSince = cs.reduce((x, c) => x + (+c.tutar || 0), 0), dkSince = cs.reduce((x, c) => x + (+c.dk || 0), 0);
    const kp = last.L.kp > 0 ? +last.L.kp + paidSince : null;
    return { d: a, from: last.L.d, L: last.L, bv: now.own, dkv: now.dkv, total: now.own + now.dkv, kp, gain: kp ? now.own - kp : null, units, katki: cs, paidSince, dkSince, series, paidBase, est: a > last.L.d };
  }
  function besEstimate(snap, px, asOf, monthly) {
    if (!snap || !snap.d) return null; const a = asOf || new Date().toISOString().slice(0, 10); px = px || {};
    const ratio = k => { const s = px[k]; if (!s || !s.length || s[0][0] > snap.d) return null; const p0 = atOrBefore(s, snap.d), p1 = atOrBefore(s, a); return p0 > 0 && p1 > 0 ? p1 / p0 : null; };
    if (snap.hold && Object.keys(snap.hold).length) {   // fon bazında tutar girilmiş döküm
      const dk = new Set(snap.dk || []); let b0 = 0, d0 = 0, b1 = 0, d1 = 0, tw = 0, kw = 0;
      const ad = snap.adet || {}, last = k => { const q = px[k]; return q && q.length ? atOrBefore(q, a) : null; };
      for (const [k, v0] of Object.entries(snap.hold)) { const v = +v0 || 0, p1 = ad[k] > 0 ? last(k) : null, r = p1 ? null : ratio(k), x = p1 ? ad[k] * p1 : r != null ? v * r : v; if (p1) { tw += v; kw += v; if (dk.has(k)) { d0 += v; d1 += x; } else { b0 += v; b1 += x; } continue; } tw += v; if (r != null) kw += v; if (dk.has(k)) { d0 += v; d1 += x; } else { b0 += v; b1 += x; } }
      monthly = +monthly > 0 ? +monthly : 0; const n = monthly ? monthsAfter(snap.d, a) : 0, add = n * monthly, kp = (+snap.kp || 0) + add;
      return { d: a, from: snap.d, bv: b1 + add, dkv: d1 + add * besDkRate(a), kp, total: b1 + d1 + add + add * besDkRate(a), growth: b0 ? b1 / b0 - 1 : 0, dkGrowth: d0 ? d1 / d0 - 1 : null, cov: tw ? kw / tw : 0, months: n, added: add, gain: kp ? b1 + add - kp : null, est: a > snap.d && (kw > 0 || n > 0) };
    }
    const W = Object.entries(snap.dag || {}).filter(([, w]) => +w > 0); let sw = 0, kw = 0, g = 0;
    for (const [k, w] of W) { sw += +w; const r = ratio(k); if (r != null) { kw += +w; g += +w * r; } else g += +w; }
    const growth = sw ? g / sw : 1, cov = sw ? kw / sw : 0;
    const dr = snap.dkFon ? ratio(snap.dkFon) : null, dkG = dr != null ? dr : 1;
    monthly = +monthly > 0 ? +monthly : 0; const n = monthly ? monthsAfter(snap.d, a) : 0, add = n * monthly;
    const bv = (+snap.bv || 0) * growth + add, dkv = (+snap.dkv || 0) * dkG + add * besDkRate(a), kp = (+snap.kp || 0) + add;
    return { d: a, from: snap.d, bv, dkv, kp, total: bv + dkv, growth: growth - 1, dkGrowth: dr != null ? dr - 1 : null, cov, months: n, added: add, gain: bv - kp, est: a > snap.d && (cov > 0 || n > 0) };
  }

  /* ---------- Enflasyon (TÜFE) ---------- */
  /* cpi: {'2026-10': 2.58, ...} aylık % değişim. Ayın 1-15'i arası alımda o ayın enflasyonu da sayılır. */
  function cpiMonths(cpi) { return Object.keys(cpi || {}).filter(k => /^\d{4}-\d{2}$/.test(k) && isFinite(cpi[k])).sort(); }
  function cpiFactor(cpi, d, upTo) {
    const ms = cpiMonths(cpi); if (!ms.length || !d) return null;
    const ym = d.slice(0, 7), day = +d.slice(8, 10); let f = 1;
    for (const m of ms) { if (m < ym || (upTo && m > upTo)) continue; if (m === ym && day > 15) continue; f *= 1 + cpi[m] / 100; }
    return f;
  }
  function cpiGap(cpi, d) {   // alış ayından son veriye kadar eksik ay var mı
    const ms = cpiMonths(cpi); if (!ms.length || !d) return true;
    const ym = d.slice(0, 7); if (ym < ms[0]) return true;
    const [y0, m0] = ms[0].split('-').map(Number), [y1, m1] = ms[ms.length - 1].split('-').map(Number);
    return ms.length < (y1 - y0) * 12 + (m1 - m0) + 1;
  }
  function realPositions(txns, cpi) {
    const P = {};
    for (const x of txns.slice().sort((a, b) => (a.d || '').localeCompare(b.d || '') || (a.side === 'AL' ? -1 : 1))) {
      const p = P[x.sym] || (P[x.sym] = { sym: x.sym, qty: 0, cost: 0, rcost: 0, realized: 0, rrealized: 0, gap: false });
      const q = +x.qty, pr = +x.price, fee = +x.fee || 0, f = cpiFactor(cpi, x.d) ?? 1;
      if (cpiGap(cpi, x.d)) p.gap = true;
      if (x.side === 'AL') { p.qty += q; p.cost += q * pr + fee; p.rcost += (q * pr + fee) * f; }
      else {
        const qq = Math.min(q, p.qty), sh = p.qty > 0 ? qq / p.qty : 0, c = p.cost * sh, rc = p.rcost * sh, net = qq * pr - fee;
        p.realized += net - c; p.rrealized += net * f - rc; p.cost -= c; p.rcost -= rc; p.qty -= qq;
      }
      if (Math.abs(p.qty) < 1e-9) { p.qty = 0; p.cost = 0; p.rcost = 0; }
    }
    return Object.values(P).map(p => ({ ...p, be: p.qty > 0 ? p.rcost / p.qty : null }));
  }


  /* ---------- Vergi: FIFO ile satış kazancı ve Yİ-ÜFE endekslemesi ---------- */
  // ufe: { 'YYYY-MM': aylık % değişim }. Endeks oranı = alış ayı dahil, satış ayı hariç aylık değişimlerin çarpımı
  const ymOf = d => String(d).slice(0, 7);
  const ymNext = ym => { let [y, m] = ym.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${String(m).padStart(2, '0')}`; };
  function ufeFactor(ufe, buyD, sellD) {
    let f = 1, ym = ymOf(buyD); const end = ymOf(sellD); let n = 0;
    while (ym < end) { const v = ufe && ufe[ym]; if (v == null) return null; f *= 1 + v / 100; ym = ymNext(ym); if (++n > 600) return null; }
    return f;
  }
  function taxFifo(txns, year, ufe) {
    const out = [], lots = {};
    for (const x of txns.slice().sort((a, b) => (a.d || '').localeCompare(b.d || '') || (a.side === 'AL' ? -1 : 1))) {
      const L = lots[x.sym] || (lots[x.sym] = []), q = +x.qty, pr = +x.price, fee = +x.fee || 0;
      if (x.side === 'AL') { L.push({ d: x.d, q, unit: (q * pr + fee) / q }); continue; }
      let rem = q; const unitS = (q * pr - fee) / q;
      while (rem > 1e-12 && L.length) {
        const l = L[0], take = Math.min(rem, l.q);
        if (String(x.d).slice(0, 4) === String(year)) {
          const cost = take * l.unit, f = ufeFactor(ufe, l.d, x.d), idx = f != null && f - 1 >= 0.10;
          const icost = idx ? cost * f : cost, proc = take * unitS;
          out.push({ sym: x.sym, buy: l.d, sell: x.d, q: take, cost, f, idx, icost, proc, gain: proc - icost, miss: f == null });
        }
        l.q -= take; rem -= take; if (l.q <= 1e-12) L.shift();
      }
    }
    return out;
  }
  // Gelir vergisi (ücret dışı gelirler tarifesi)
  const TARIFE = {
    2025: [[158000, .15], [330000, .20], [800000, .27], [4300000, .35], [Infinity, .40]],
    2026: [[190000, .15], [400000, .20], [1000000, .27], [5300000, .35], [Infinity, .40]]
  };
  function incomeTax(m, year) {
    const T = TARIFE[year] || TARIFE[2026]; let t = 0, lo = 0;
    for (const [hi, r] of T) { if (m <= lo) break; t += (Math.min(m, hi) - lo) * r; lo = hi; }
    return Math.max(0, t);
  }
  return { cpiMonths, cpiFactor, cpiGap, realPositions, ULKE, region, ISIN, ccOf, catOf, holdKey, fofProxy, normWeights, latestHold, lookThrough, overlap, holdChange, norm, num, toISO, parseDates, sma, ema, rsi, macd, boll, atr, levels, stats, technical, sigHistory, backtest, proTest, riskStats, coreProfit, histMultiples, bankRatios, fairValue, FIN, FIN_ALIAS, parsePeriod, pkey, finSorted, ttm, yoy, ratios, piotroski, ufeFactor, taxFifo, incomeTax, TARIFE, fundScore, RULES, label, combined, positions, finAvail, factorObs, factorExcess, bucketStats, KH, W0, weightsOf, rankIC, calibrate, componentIC, ccyOf, fxExposure, selectionAttr, monthEnds, atOrBefore, feeDrag, besVesting, besEstimate, besParse, besHold, besState, besDkRate, monthsAfter };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = C;
