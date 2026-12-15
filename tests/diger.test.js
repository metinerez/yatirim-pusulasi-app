// Eşitleme, yedek fiyat ve Gemini anahtarı birim testleri: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const { merge3 } = require('../sync.js');
const ai = require('../ai.js');

test('eşitleme: yalnız bir taraf değiştiyse o değişiklik alınır', () => {
  const B = { a: { q: 1 }, b: { q: 2 } };
  const r = merge3(B, { a: { q: 5 }, b: { q: 2 } }, { a: { q: 1 }, b: { q: 9 } });
  assert.deepEqual(r.out, { a: { q: 5 }, b: { q: 9 } }); assert.equal(r.conflicts, 0);
});
test('eşitleme: iki tarafta eklenen kayıtlar birleşir, bir tarafta silinen silinir', () => {
  const B = { a: 1, b: 2 };
  const r = merge3(B, { a: 1, b: 2, c: 3 }, { a: 1, d: 4 });
  assert.deepEqual(r.out, { a: 1, c: 3, d: 4 });
});
test('eşitleme: çakışmada silme değil düzenleme kazanır (veri kaybolmaz)', () => {
  const r = merge3({ a: 1 }, { a: 2 }, {}); assert.deepEqual(r.out, { a: 2 }); assert.equal(r.conflicts, 1);
});
test('eşitleme: iki taraf farklı düzenlediyse tercih edilen taraf kazanır', () => {
  assert.deepEqual(merge3({ a: 1 }, { a: 2 }, { a: 3 }, true).out, { a: 2 });
  assert.deepEqual(merge3({ a: 1 }, { a: 2 }, { a: 3 }, false).out, { a: 3 });
});

test('Gemini anahtarı: eski ve yeni biçim kabul, kopya artıkları temizlenir', () => {
  assert.ok(ai.keyOk('AIzaSyD' + 'x'.repeat(32)));
  assert.ok(ai.keyOk('AQ.Ab8RN6Lx_ab-cd.EfGhIjKlMnOpQrStUv'));
  assert.equal(ai.clean(' "AQ.Ab8​RN6" \n'), 'AQ.Ab8RN6');
  assert.ok(!ai.keyOk('kısa')); assert.ok(!ai.keyOk('AQ.Ab8RN6 ab<script>xxxxxxxxxxxxxxxx'));
});
test('Gemini modeli: önce en son flash, görüntü/ses modelleri dışarıda', () => {
  const r = ai.rank(['gemini-2.0-flash', 'gemini-3-flash-image', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-embedding-001']);
  assert.equal(r[0], 'gemini-flash-latest'); assert.equal(r[1], 'gemini-3.5-flash');
  assert.ok(!r.some(n => /image|embedding/.test(n)));
});

test('yedek fiyat: eldeki seriyle uyumsuzsa (%3+) kullanılmaz, uyumluysa yalnız yeni günler alınır', () => {
  let S; try { S = require('../sources.js'); } catch (e) { return; }   // kaynak modülü yüklenemiyorsa (bağımlılık yok) atla
  const old = [['2026-01-01', 0, 0, 0, 100], ['2026-01-02', 0, 0, 0, 101], ['2026-01-03', 0, 0, 0, 102], ['2026-01-04', 0, 0, 0, 103], ['2026-01-05', 0, 0, 0, 104]];
  const ok = S.backupOk(old, [['2026-01-04', 0, 0, 0, 103.1], ['2026-01-05', 0, 0, 0, 104.2], ['2026-01-06', 0, 0, 0, 105]]);
  assert.deepEqual(ok.map(r => r[0]), ['2026-01-06']);
  assert.equal(S.backupOk(old, [['2026-01-05', 0, 0, 0, 120], ['2026-01-06', 0, 0, 0, 121]]), null, 'bedelsiz/bölünme farkı');
  assert.equal(S.backupOk(old, [['2027-01-01', 0, 0, 0, 1]]), null, 'ortak gün yoksa');
});
