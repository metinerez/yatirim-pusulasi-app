// BES: hak ediş basamakları ve son dökümden tahmini değer
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../renderer/calc.js');

test('BES hak ediş: 3/6/10 yıl basamakları, 10 yıl + 56 yaş %100', () => {
  assert.equal(C.besVesting('2024-03-01', 1980, '2026-12-17').rate, 0);
  assert.equal(C.besVesting('2023-12-17', 1980, '2026-12-17').rate, .15, 'tam 3. yıl dönümü');
  assert.equal(C.besVesting('2023-12-18', 1980, '2026-12-17').rate, 0, '3 yıla bir gün var');
  assert.equal(C.besVesting('2020-01-01', 1980, '2026-12-17').rate, .35);
  const v10 = C.besVesting('2015-01-01', 1980, '2026-12-17'); assert.equal(v10.rate, .6); assert.deepEqual(v10.next, { rate: 1, date: '2036-12-31', age: true });
  assert.equal(C.besVesting('2015-01-01', 1968, '2026-12-17').rate, 1, '10 yıl + 58 yaş');
  assert.equal(C.besVesting('2024-03-01', null, '2026-12-17').next.date, '2027-03-01');
  assert.ok(C.besVesting('2010-01-01', null, '2026-12-17').next.needAge, 'yaş bilinmiyorsa %100 için yaş istenir');
});

test('BES tahmini değer: fon fiyatı değişimi ağırlıklı uygulanır, bilinmeyen fon değişmemiş sayılır', () => {
  const px = { AAA: [['2026-06-01', 1], ['2026-12-15', 1.2]], BBB: [['2026-06-01', 2], ['2026-12-15', 2]], DKF: [['2026-06-01', 10], ['2026-12-15', 11]] };
  const snap = { d: '2026-06-01', kp: 80000, bv: 100000, dkv: 15000, dag: { AAA: 50, BBB: 25, YOK: 25 }, dkFon: 'DKF' };
  const e = C.besEstimate(snap, px, '2026-12-17');
  assert.ok(Math.abs(e.bv - 110000) < 1e-6, 'yarısı %20 arttı → %10');
  assert.ok(Math.abs(e.dkv - 16500) < 1e-6); assert.equal(e.cov, .75); assert.equal(e.kp, 80000); assert.ok(e.est);
  const m = C.besEstimate(snap, px, '2026-12-17', 1000);
  assert.equal(m.months, 6); assert.ok(Math.abs(m.bv - 116000) < 1e-6); assert.ok(Math.abs(m.dkv - (16500 + 1200)) < 1e-6, '2026 sonrası katkının %20si'); assert.equal(m.kp, 86000);
  const eski = C.besEstimate({ ...snap, d: '2025-01-01' }, px, '2026-12-17');
  assert.equal(eski.cov, 0, 'döküm tarihinden önce fiyat yoksa fon tahmine katılmaz'); assert.equal(eski.bv, 100000);
});

test('BES tablo yapıştırma: kullanıcının Allianz tablosu (kod, birim fiyat, tutar)', () => {
  const t = 'YZD\t0,054903\t49443\nAMZ\t0,630693\t45018\nALR\t2,095093\t44084\nAMF\t0,099173\t36014';
  const rows = C.besParse(t); assert.deepEqual(rows.map(r => r.kod), ['YZD', 'AMZ', 'ALR', 'AMF']);
  const P = { YZD: .054903, AMZ: .630693, ALR: 2.095093, AMF: .099173 };
  const h = C.besHold(rows, 'tutar', k => P[k]);
  assert.deepEqual(h.hold, { YZD: 49443, AMZ: 45018, ALR: 44084, AMF: 36014 }); assert.equal(h.warn.length, 0);
  const a = C.besHold(rows, 'adet', k => P[k]); assert.ok(Math.abs(a.hold.ALR - 44084 * 2.095093) < 1e-6, 'pay adedi seçilirse fiyatla çarpılır');
  const u = C.besHold(rows, 'tutar', () => null); assert.equal(u.hold.YZD, 49443, 'fiyat bilinmese de küçük sayı birim fiyat sayılır');
});
test('BES tablo yapıştırma: başlık satırı, binlik ayraç, üç sütun (fiyat, adet, tutar), yüzde', () => {
  const rows = C.besParse('Fon Kodu  Birim Fiyat  Pay Adedi  Tutar\nALR  2,095093  21.041,5  44.084,00\nToplam 44.084');
  assert.equal(rows.length, 1); const h = C.besHold(rows, 'tutar', () => 2.095093); assert.ok(Math.abs(h.hold.ALR - 44084) < 1e-6);
  assert.deepEqual(C.besHold(C.besParse('AEA %40, AEH %60'), 'tutar', () => null).pct, { AEA: 40, AEH: 60 });
});
test('BES tahmin: fon bazında tutarlı döküm, devlet katkısı fonu ayrı', () => {
  const px = { ALR: [['2026-12-17', 2], ['2026-12-20', 2.2]], AMF: [['2026-12-17', .1], ['2026-12-20', .1]] };
  const e = C.besEstimate({ d: '2026-12-17', hold: { ALR: 100000, AMF: 30000 }, dk: ['AMF'], kp: 0 }, px, '2026-12-20');
  assert.ok(Math.abs(e.bv - 110000) < 1e-6); assert.equal(e.dkv, 30000); assert.ok(Math.abs(e.total - 140000) < 1e-6); assert.equal(e.gain, null, 'ödenen katkı yoksa kazanç gösterilmez');
});
test('BES: ekrandan kopyalanan çok satırlı döküm (oran + tutar, devlet katkısı başlığı) ve pay adedi', () => {
  const t = `Birikimim\nFon Adı Yatırım Oranı ve Tutarı\nYZD\nAllianz Teknoloji Sektörü Fon S...\n%35,69\n49.443 TL\nAMZ\nAllianz Altın (Yapı Kredi Portföy)\n%32,49\n45.018 TL\nALR Allianz Karma %31,82 44.084 TL\nDevlet Katkısı\nFon Adı Yatırım Oranı ve Tutarı\nAMF\nAllianz Katkı (Devlet Katkısı) (...\n%100,00\n36.014 TL`;
  const rows = C.besParse(t); assert.deepEqual(rows.map(r => r.kod + (r.dk ? '*' : '')), ['YZD', 'AMZ', 'ALR', 'AMF*']);
  const P = { YZD: .054903, AMZ: .630693, ALR: 2.095093, AMF: .099173 }, h = C.besHold(rows, 'tutar', k => P[k]);
  assert.deepEqual(h.hold, { YZD: 49443, AMZ: 45018, ALR: 44084, AMF: 36014 }); assert.deepEqual(h.dk, ['AMF']);
  assert.ok(Math.abs(h.adet.ALR - 44084 / 2.095093) < 1e-6, 'pay adedi = tutar / birim fiyat');
  const px = { YZD: [['2026-12-17', .054903], ['2026-12-18', .06]], AMZ: [['2026-12-17', .630693]], ALR: [['2026-12-17', 2.095093]], AMF: [['2026-12-17', .099173]] };
  const e = C.besEstimate({ d: '2026-12-17', hold: h.hold, adet: h.adet, dk: h.dk }, px, '2026-12-18');
  assert.ok(Math.abs(e.bv - (49443 / .054903 * .06 + 45018 + 44084)) < 1e-3, 'bugünkü değer = pay adedi × güncel fiyat'); assert.ok(Math.abs(e.dkv - 36014) < 1e-6);
});
test('BES aylık katkı: yatırım oranına göre pay adedine dağıtılır, devlet katkısı kendi fonuna', () => {
  const px = { A: [['2026-12-17', 1], ['2027-01-05', 1], ['2027-01-06', 2]], B: [['2026-12-17', 2], ['2027-01-06', 2]], DK: [['2026-12-17', .1], ['2027-01-06', .1]] };
  const h = { oran: { A: 60, B: 40 }, kayit: { k1: { d: '2026-12-17', kp: 100000, hold: { A: 50000, B: 50000, DK: 20000 }, adet: { A: 50000, B: 25000, DK: 200000 }, dk: ['DK'] } },
    katki: { c1: { d: '2027-01-05', tutar: 6500, dk: 1300 } } };
  const s = C.besState(h, px, '2027-01-06');
  assert.ok(Math.abs(s.units.A.u - (50000 + 3900)) < 1e-9, 'A: 6500×%60 / 1 TL'); assert.ok(Math.abs(s.units.B.u - (25000 + 1300)) < 1e-9, 'B: 6500×%40 / 2 TL');
  assert.ok(Math.abs(s.units.DK.u - (200000 + 13000)) < 1e-9, 'devlet katkısı 1300 / 0,1');
  assert.ok(Math.abs(s.bv - (53900 * 2 + 26300 * 2)) < 1e-6); assert.ok(Math.abs(s.dkv - 21300) < 1e-6);
  assert.equal(s.kp, 106500); assert.equal(s.paidSince, 6500); assert.equal(s.dkSince, 1300);
  const at = t => s.series.find(x => x[0] === t);
  assert.ok(Math.abs(at('2027-01-05')[1] - (53900 + 52600 + 21300)) < 1e-6, 'katkı günü serisi'); assert.equal(at('2027-01-05')[2], 106500);
  assert.equal(at('2026-12-17')[2], 100000);
});
test('BES: yatırım oranı girilmemişse dökümdeki birikim payları kullanılır; yeni döküm önceki katkıları sıfırlar', () => {
  const px = { A: [['2026-12-01', 1]], B: [['2026-12-01', 1]] };
  const h = { kayit: { k1: { d: '2026-12-01', hold: { A: 300, B: 100 }, dk: [] } }, katki: { c: { d: '2026-12-10', tutar: 400, dk: 0 } } };
  const s = C.besState(h, px, '2026-12-20'); assert.ok(Math.abs(s.units.A.u - 600) < 1e-9 && Math.abs(s.units.B.u - 200) < 1e-9);
  h.kayit.k2 = { d: '2026-12-15', hold: { A: 1000, B: 1000 }, dk: [] };
  const s2 = C.besState(h, px, '2026-12-20'); assert.equal(s2.total, 2000); assert.equal(s2.katki.length, 0);
  assert.equal(s2.series.find(x => x[0] === '2026-12-10') ? 1 : 0, 0, 'seri yalnız fiyat günlerinde');
});
test('BES serisi: katkı akışı ayrı tutulur (günlük değişimden katkı çıkarılabilsin)', () => {
  const px = { A: [['2026-12-01', 1], ['2026-12-02', 1]] };
  const s = C.besState({ oran: { A: 100 }, kayit: { k: { d: '2026-12-01', hold: { A: 1000 }, dk: [] } }, katki: { c: { d: '2026-12-02', tutar: 500, dk: 100 } } }, px, '2026-12-02');
  const [a, b] = s.series; assert.equal(b[1] - a[1], 600, 'DK fonu yokken devlet katkısı sabit tutar olarak eklenir'); assert.equal(b[4] - a[4], 600);
});
test('BES: katkıyla saklanan oran, sözleşmenin sonraki oranından önce gelir', () => {
  const px = { A: [['2026-12-01', 1]], B: [['2026-12-01', 1]] };
  const s = C.besState({ oran: { A: 0, B: 100 }, kayit: { k: { d: '2026-12-01', hold: { A: 100, B: 100 }, dk: [] } }, katki: { c: { d: '2026-12-02', tutar: 1000, dk: 0, oran: { A: 35, B: 65 } } } }, px, '2026-12-03');
  assert.ok(Math.abs(s.units.A.u - 450) < 1e-9 && Math.abs(s.units.B.u - 750) < 1e-9);
});
