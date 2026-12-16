// Hesap çekirdeği birim testleri: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../renderer/calc.js');

// Yardımcılar: deterministik fiyat serisi
const day = i => new Date(Date.UTC(2020, 0, 1) + i * 864e5).toISOString().slice(0, 10);
const series = (n, f) => Array.from({ length: n }, (_, i) => { const c = f(i); return [day(i), c, c * 1.01, c * .99, c]; });
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);

test('pozisyon: ortalama maliyet, satışta gerçekleşen kâr', () => {
  const [p] = C.positions([
    { sym: 'X', side: 'AL', qty: 10, price: 100, d: '2026-01-01' },
    { sym: 'X', side: 'AL', qty: 10, price: 200, d: '2026-02-01', fee: 10 },
    { sym: 'X', side: 'SAT', qty: 5, price: 300, d: '2026-03-01' }
  ]);
  near(p.qty, 15);
  const avg = (1000 + 2000 + 10) / 20;        // komisyon maliyete eklenir
  near(p.avg, avg);
  near(p.realized, 5 * 300 - 5 * avg);
});
test('pozisyon: elde olandan fazla satış eksiye düşürmez', () => {
  const [p] = C.positions([{ sym: 'Y', side: 'AL', qty: 3, price: 10, d: '2026-01-01' }, { sym: 'Y', side: 'SAT', qty: 5, price: 12, d: '2026-01-02' }]);
  assert.equal(p.qty, 0); assert.equal(p.avg, null);
});

test('etiket eşikleri: +20 üstü AL, −20 altı SAT', () => {
  assert.match(C.label(60), /AL/); assert.match(C.label(25), /AL/);
  assert.match(C.label(0), /TUT/);
  assert.match(C.label(-25), /SAT/); assert.match(C.label(-70), /SAT/);
});

test('teknik: trend yönü, RSI tersine çalışır, düşüşte AL yok; az veride null', () => {
  const up = C.technical(series(260, i => 100 * Math.pow(1.003, i) * (1 + .01 * Math.sin(i / 3))));
  const dn = C.technical(series(260, i => 100 * Math.pow(0.997, i) * (1 + .01 * Math.sin(i / 3))));
  // Not: RSI ve Bollinger tersine (aşırı alım = eksi) çalışır; bu yüzden güçlü yükselişte toplam puan düşük kalabilir. Karnede bileşen bazında ölçülüyor.
  assert.equal(up.parts.find(p => p.k === 'Trend').v, 1); assert.equal(dn.parts.find(p => p.k === 'Trend').v, -1);
  assert.equal(up.parts.find(p => p.k === 'RSI').v, -1, 'RSI 70 üstü: aşırı alım eksi');
  assert.equal(dn.parts.find(p => p.k === 'RSI').v, 1, 'RSI 30 altı: aşırı satım artı');
  assert.ok(dn.score < 20, 'istikrarlı düşüşte AL vermez: ' + dn.score);
  assert.ok(up.rsi >= 0 && up.rsi <= 100);
  assert.equal(C.technical(series(10, i => 100 + i)), null);
});

// Yalnız yıllık tablolar: TTM = yıllık değer, oranlar elle hesaplanabilir
const fin = [2022, 2023, 2024, 2025].map((y, k) => ({ y, m: 12, ni: 100 + 20 * k, rev: 1000 + 100 * k, ebitda: 200, gp: 300, op: 150, eq: 800 + 50 * k, ta: 2000, tl: 1200, ca: 600, cl: 300, debt: 500, cash: 100, cfo: 150, capex: -50 }));
const hisse = { sym: 'TST', type: 'hisse', shares: 100, last: 20, fin, px: series(300, i => 20) };
test('oranlar: F/K, PD/DD, özkaynak kârlılığı, borç/özkaynak', () => {
  const r = C.ratios(hisse), mcap = 20 * 100, cur = fin[3];
  near(r.pe, mcap / cur.ni); near(r.pb, mcap / cur.eq);
  near(r.roe, cur.ni / cur.eq); near(r.de, cur.tl / cur.eq);
  near(r.nm, cur.ni / cur.rev);
});
test('oranlar: zarar eden şirkette F/K anlamsız (null)', () => {
  const f2 = fin.map(f => ({ ...f, ni: -10 })); const r = C.ratios({ ...hisse, fin: f2 });
  assert.equal(r.pe, null); assert.equal(r.negNI, true);
});
test('temel puan −100…+100 aralığında ve kalemleri var', () => {
  const f = C.fundScore(C.ratios(hisse)); assert.ok(f.score >= -100 && f.score <= 100); assert.ok(f.items.length > 0);
});

test('birleşik sinyal: varsayılan %60 teknik + %40 temel', () => {
  const a = { ...hisse, px: series(300, i => 20 * Math.pow(1.002, i)), last: 20 * Math.pow(1.002, 299) };
  const c = C.combined(a); near(c.score, Math.round(.6 * c.t.score + .4 * c.f.score));
  assert.equal(c.w, null);
});
test('birleşik sinyal: ayarlı ağırlık ve güven çarpanı uygulanır, ağırlıklar 1e normalleşir', () => {
  const a = { ...hisse, px: series(300, i => 20 * Math.pow(1.002, i)), last: 20 * Math.pow(1.002, 299) };
  const c = C.combined(a, { t: 2, f: 2, dc: .5, dt: 1 });
  near(c.score, Math.round(.5 * (.5 * c.t.score + .5 * c.f.score)));
  const fon = { sym: 'F', type: 'fon', px: a.px }, cf = C.combined(fon, { t: .6, f: .4, dc: 1, dt: .5 });
  near(cf.score, Math.round(.5 * cf.t.score));
  assert.deepEqual(C.weightsOf({ t: -1, f: 0 }), C.W0, 'geçersiz ağırlıkta varsayılana döner');
});

test('karne: mali tablo açıklanmadan kullanılmaz (gelecek bilgisi sızmaz)', () => {
  // 2025 yıllık tablosu ~10 Nisan 2026'da açıklanmış sayılır; o tarihten önceki gözlemler 2024 tablosunu kullanmalı
  const px = Array.from({ length: 1150 }, (_, i) => { const d = new Date(Date.UTC(2023, 6, 1) + i * 864e5).toISOString().slice(0, 10); return [d, 20, 20.2, 19.8, 20]; });
  const f = [2020, 2021, 2022, 2023, 2024].map(y => ({ y, m: 12, ni: 100, rev: 1000, ebitda: 200, gp: 300, op: 150, eq: 800, ta: 2000, tl: 1200, ca: 600, cl: 300, debt: 500, cash: 100 }));
  f.push({ y: 2025, m: 12, ni: 100000, rev: 1000, ebitda: 200, gp: 300, op: 150, eq: 800, ta: 2000, tl: 1200, ca: 600, cl: 300, debt: 500, cash: 100 });
  const obs = C.factorObs({ sym: 'Z', type: 'hisse', shares: 100, px, fin: f }, { stepT: 5, stepF: 20 });
  const av = C.finAvail(f[5]); assert.equal(av, '2026-04-10');
  const before = obs.filter(o => o.fund && o.d < av), after = obs.filter(o => o.fund && o.d >= av);
  assert.ok(before.length > 3 && after.length > 0);
  for (const o of before) near(o.pe, 2000 / 100);          // eski tablo: F/K 20
  for (const o of after) assert.ok(o.pe < 1, 'yeni tablo yalnızca açıklandıktan sonra');
  for (const o of obs) for (const [h, r] of Object.entries(o.fw)) assert.ok(isFinite(r));
});

test('karne: grup farkı her ay-grup içinde sıfıra toplanır', () => {
  const obs = []; for (let m = 1; m <= 3; m++) for (let k = 0; k < 4; k++) obs.push({ sym: 'S' + k, type: 'hisse', d: `2025-0${m}-15`, fw: { 21: k * .01 + m * .1 } });
  C.factorExcess(obs, 21, () => 'g');
  for (let m = 1; m <= 3; m++) near(obs.filter(o => o.d.startsWith(`2025-0${m}`)).reduce((s, o) => s + o.x, 0), 0, 1e-12);
});
test('karne: güçlü ayrışmada "iyi", ters ayrışmada "ters", gürültüde "iyi" değil', () => {
  const mk = sign => { const o = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2000; i++) { const v = r() * 200 - 100; o.push({ sym: 'S' + (i % 25), d: day(i % 400), v, xt: sign * v / 1000 + (r() - .5) * .05 }); } return o; };
  const B = [['yüksek', v => v >= 20], ['orta', v => v > -20 && v < 20], ['düşük', v => v <= -20]];
  assert.equal(C.bucketStats(mk(1), o => o.v, B, 'xt', 21, 5).verdict, 'iyi');
  assert.equal(C.bucketStats(mk(-1), o => o.v, B, 'xt', 21, 5).verdict, 'ters');
  assert.notEqual(C.bucketStats(mk(0), o => o.v, B, 'xt', 21, 5).verdict, 'iyi');
});
test('bilgi katsayısı: tam uyumda +1, ters uyumda −1', () => {
  const P = Array.from({ length: 50 }, (_, i) => ({ v: i, x: i * 2 })); near(C.rankIC(P, o => o.v, 'x').ic, 1);
  near(C.rankIC(P.map(o => ({ ...o, x: -o.x })), o => o.v, 'x').ic, -1);
  assert.equal(C.rankIC(P.slice(0, 5), o => o.v, 'x').ic, null, 'az veride sonuç yok');
});
test('ayar önerisi: teknik bilgi taşıyorsa ağırlığı artar; hiçbiri taşımıyorsa puan sönümlenir', () => {
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mk = (kt, kf) => { const o = []; for (let m = 0; m < 48; m++) for (let k = 0; k < 12; k++) { const d = new Date(Date.UTC(2021, m, 15)).toISOString().slice(0, 10), tech = r() * 200 - 100, fs = r() * 200 - 100; o.push({ sym: 'H' + k, type: 'hisse', fund: true, d, tech, fs, fw: { 63: kt * tech / 500 + kf * fs / 500 + (r() - .5) * .1 } }); } for (let i = 0; i < 300; i++) { const tech = r() * 200 - 100; o.push({ sym: 'F' + (i % 5), type: 'fon', d: day(i * 5), tech, fw: { 63: kt * tech / 500 + (r() - .5) * .1 } }); } return o; };
  const a = C.calibrate(mk(1, 0), 63, o => o.type);
  assert.ok(a.W.t > .6, 'teknik ağırlığı ' + a.W.t); assert.equal(a.W.dc, 1); assert.equal(a.W.dt, 1);
  const b = C.calibrate(mk(-1, -1), 63, o => o.type);
  assert.ok(b.W.dc < 1 && b.W.dt < 1, 'ters/anlamsızda sönüm ' + JSON.stringify(b.W));
  assert.ok(b.W.t >= 0 && b.W.f >= 0, 'ağırlıklar eksiye dönmez');
  const c = C.calibrate(mk(0, 0), 63, o => o.type);
  assert.ok(Math.abs(c.W.t - .6) <= .1, 'kanıt yoksa ağırlık varsayılandan fazla kaymaz: ' + c.W.t);
});

test('dövize bağlılık: kalemler doğru paraya, nakit kendi parasına yazılır', () => {
  assert.equal(C.ccyOf({ cat: 'Altın / kıymetli maden' }), 'USD');
  assert.equal(C.ccyOf({ cat: 'Kripto' }), 'USD');
  assert.equal(C.ccyOf({ cat: 'Hisse · yurt dışı', cc: 'US' }), 'USD');
  assert.equal(C.ccyOf({ cat: 'Hisse · yurt dışı', cc: 'DE' }), 'EUR');
  assert.equal(C.ccyOf({ cat: 'Hisse · Türkiye', cc: 'TR' }), 'TRY');
  assert.equal(C.ccyOf({ cat: 'Borçlanma araçları' }), 'TRY');
  assert.equal(C.ccyOf({ cat: 'Hisse · yurt dışı', cc: 'JP' }), 'DIGER');
  const X = C.fxExposure({ rows: [{ cat: 'Hisse · Türkiye', cc: 'TR', total: 400 }, { cat: 'Altın / kıymetli maden', total: 200 }, { cat: 'Hisse · yurt dışı', cc: 'US', total: 100 }] }, [{ cur: 'TRY', tl: 200 }, { cur: 'USD', tl: 100 }]);
  near(X.total, 1000); near(X.sh.TRY, .6); near(X.sh.USD, .4); near(X.doviz, .4);
});
test('portföy fonksiyonları: yalnız TL nakitte döviz payı sıfır', () => {
  const X = C.fxExposure({ rows: [] }, [{ cur: 'TRY', tl: 50 }]); near(X.doviz, 0); near(X.sh.TRY, 1);
});

test('seçim performansı: ölçütle aynı giden varlıkta fark sıfır; ölçütü geçen artı', () => {
  const ser = (g) => Array.from({ length: 400 }, (_, i) => [new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10), 100 * Math.pow(1 + g, i)]);
  const B = ser(.001), A = ser(.001), A2 = ser(.002);
  const tx = [{ sym: 'A', side: 'AL', qty: 10, price: A[10][1], d: A[10][0] }, { sym: 'B', side: 'AL', qty: 10, price: A2[10][1], d: A2[10][0] }];
  const r = C.selectionAttr({ tx, px: { A, B: A2 }, bench: { x: B }, benchOf: { A: 'x', B: 'x' }, to: A[399][0] });
  const a = r.rows.find(x => x.sym === 'A'), b = r.rows.find(x => x.sym === 'B');
  assert.ok(Math.abs(a.ex) < 1, 'aynı giden: ' + a.ex);
  assert.ok(b.ex > 0 && b.r > b.rb, 'ölçütü geçen: ' + b.ex);
  near(a.r, A[399][1] / A[10][1] - 1, 1e-6); near(b.r - b.rb, (A2[399][1] / A2[10][1]) - (B[399][1] / B[10][1]), 1e-6);
});
test('seçim performansı: satış ve temettü nakit akışı sayılır, kapanan pozisyon da değerlendirilir', () => {
  const S = Array.from({ length: 200 }, (_, i) => [new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10), 100]);
  const tx = [{ sym: 'D', side: 'AL', qty: 10, price: 100, d: S[5][0] }, { sym: 'D', side: 'SAT', qty: 10, price: 100, d: S[150][0] }];
  const r = C.selectionAttr({ tx, divs: [{ sym: 'D', d: S[60][0], net: 50 }], px: { D: S }, bench: { x: S }, benchOf: { D: 'x' }, to: S[199][0] });
  const d = r.rows[0]; assert.equal(d.open, false);
  near(d.gain, 50, 1e-6);     // fiyat sabit: tek kazanç temettü
  near(d.ex, 50, 1e-6);       // ölçüt de sabit: fark tam temettü kadar
});

test('seçim performansı: dönem başı verilirse önceki değer o gün alınmış sayılır', () => {
  const A = Array.from({ length: 400 }, (_, i) => [new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10), i < 200 ? 100 : 100 + (i - 200)]);
  const B = A.map(([d], i) => [d, 100]);
  const r = C.selectionAttr({ tx: [{ sym: 'A', side: 'AL', qty: 1, price: 50, d: A[0][0] }], px: { A }, bench: { x: B }, benchOf: { A: 'x' }, to: A[399][0], from: A[199][0] });
  near(r.rows[0].inv, 100); near(r.rows[0].ex, A[399][1] - 100, 1e-6);
});

test('fon ücreti: 10 yılda götürdüğü pay', () => {
  near(C.feeDrag(3, 10), 1 - Math.pow(.97, 10)); near(C.feeDrag(0, 10), 0); assert.equal(C.feeDrag(null, 10), null);
});
