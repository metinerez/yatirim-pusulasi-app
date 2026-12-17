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
