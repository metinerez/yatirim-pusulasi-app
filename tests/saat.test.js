// Değerleme anı ızgarası: tam saatte başlayan çubuk → açılış fiyatı; arada → son kapanış; açılış öncesi → önceki günün kapanışı
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sources.js');
test('ızgara: ABD açılışı (14:30 UTC) açılış fiyatıyla, öncesi önceki kapanışla', () => {
  const t = (d, hm) => Date.parse(`${d}T${hm}:00Z`) / 1000;
  const x = { timestamp: [t('2026-12-15', '20:55'), t('2026-12-16', '14:30'), t('2026-12-16', '14:35'), t('2026-12-16', '15:00')], indicators: { quote: [{ open: [99, 101, 102.5, 103.5], close: [100, 102, 103, 104] }] }, meta: {} };
  const G = S.gridFromChart(x), i = m => S.IG_T.indexOf(m), row = d => G.g.find(r => r[0] === d)[1];
  assert.equal(row('2026-12-16')[i(14 * 60 + 30)], 101, '14:30 = açılış');
  assert.equal(row('2026-12-16')[i(14 * 60 + 25)], 100, 'açılıştan önce dünkü kapanış');
  assert.equal(row('2026-12-16')[i(14 * 60 + 40)], 103, '14:40 = 14:35 çubuğunun kapanışı');
  assert.equal(row('2026-12-16')[i(15 * 60)], 103.5, '15:00 tam başlayan çubuk → açılışı');
  assert.equal(row('2026-12-15')[i(14 * 60 + 30)], null, 'hiç veri yoksa boş');
});
