// Eşitleme, yedek fiyat ve Gemini anahtarı birim testleri: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const { merge3 } = require('../sync.js');
const CL = require('../claude.js');
const C = require('../renderer/calc.js');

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

test('Claude anahtarı: sk-ant- biçimi, kopya artıkları temizlenir', () => {
  assert.ok(CL.keyOk('sk-ant-api03-' + 'x'.repeat(40)));
  assert.equal(CL.clean(' "sk-ant-api03-ab​cd" \n'), 'sk-ant-api03-abcd');
  assert.ok(!CL.keyOk('AIzaSyD' + 'x'.repeat(32))); assert.ok(!CL.keyOk('sk-ant-<script>xxxxxxxxxxxxxxxxxxxxxx'));
});
test('Claude sohbeti: roller sırayla birleşir, istek doğru biçimde gider; grafik isteği resmi önce koyar', async () => {
  const sent = []; const of = globalThis.fetch;
  globalThis.fetch = async (u, o) => { sent.push({ u, o: JSON.parse(o.body), h: o.headers }); return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: 'Açıklama {"ozet":"x"} son' }], usage: { input_tokens: 1000, output_tokens: 500 }, stop_reason: 'end_turn' }) }; };
  try {
    const k = 'sk-ant-api03-' + 'x'.repeat(40);
    const c = await CL.chat(k, { system: 's', messages: [{ role: 'model', text: 'merhaba' }, { role: 'user', text: 'a' }, { role: 'user', text: 'b' }], model: 'haiku' });
    assert.deepEqual(sent[0].o.messages, [{ role: 'user', content: 'a\n\nb' }], 'baştaki asistan mesajı atlanır, ardışık kullanıcı mesajları birleşir');
    assert.equal(sent[0].o.model, 'claude-haiku-5-5'); assert.equal(sent[0].h['x-api-key'], k); assert.equal(c.cost, +((1000 * .1 + 500 * .5) / 1e6).toFixed(4));
    const r = await CL.ask(k, { system: 's', prompt: 'p', image: 'QUJD' });
    assert.equal(sent[1].o.model, 'claude-opus-5-6', 'varsayılan Opus'); assert.equal(sent[1].o.messages[0].content[0].type, 'image'); assert.equal(r.text, '{"ozet":"x"}', 'JSON ayıklanır');
  } finally { globalThis.fetch = of; }
});

test('yedek fiyat: eldeki seriyle uyumsuzsa (%3+) kullanılmaz, uyumluysa yalnız yeni günler alınır', () => {
  let S; try { S = require('../sources.js'); } catch (e) { return; }   // kaynak modülü yüklenemiyorsa (bağımlılık yok) atla
  const old = [['2026-01-01', 0, 0, 0, 100], ['2026-01-02', 0, 0, 0, 101], ['2026-01-03', 0, 0, 0, 102], ['2026-01-04', 0, 0, 0, 103], ['2026-01-05', 0, 0, 0, 104]];
  const ok = S.backupOk(old, [['2026-01-04', 0, 0, 0, 103.1], ['2026-01-05', 0, 0, 0, 104.2], ['2026-01-06', 0, 0, 0, 105]]);
  assert.deepEqual(ok.map(r => r[0]), ['2026-01-06']);
  assert.equal(S.backupOk(old, [['2026-01-05', 0, 0, 0, 120], ['2026-01-06', 0, 0, 0, 121]]), null, 'bedelsiz/bölünme farkı');
  assert.equal(S.backupOk(old, [['2027-01-01', 0, 0, 0, 1]]), null, 'ortak gün yoksa');
});

test('fon ücreti: KAP sayfa verisinden yönetim ücreti okunur, sütun tanımları karıştırılmaz', () => {
  let S; try { S = require('../sources.js'); } catch (e) { return; }
  const html = 'x{\\"columnName\\":\\"Yönetim Ücreti Oranı (Yıllık) (%)\\",\\"columnKey\\":\\"uygulananYonetimUcretiOranYillikYuzde\\"} ... {\\"ictuzukteYerAlanYonetimUcretiOraniYillikYuzde\\":\\"3,250000\\",\\"uygulananYonetimUcretiOraniGunlukYuzde\\":\\"0,008900\\",\\"uygulananYonetimUcretiOranYillikYuzde\\":\\"3,248500\\",\\"girisKomisyonu\\":null,\\"performansUcretiOrani\\":null} {\\"fonToplamGiderKesintisiOrani\\":\\"3,65\\"}';
  const f = S.parseFundFees(html);
  assert.equal(f.y, 3.2485); assert.equal(f.iy, 3.25); assert.equal(f.max, 3.65); assert.equal(f.perf, null);
  assert.equal(S.parseFundFees('<html>ücret yok</html>'), null);
});

test('kaynak sağlığı: 404 "bulunamadı" kaynak hatası sayılmaz, 500 sayılır', async () => {
  const path = require.resolve('../sources.js'), real = globalThis.fetch; let status = 404;
  delete require.cache[path]; globalThis.fetch = async () => ({ ok: false, status, headers: new Map(), json: async () => ({}), text: async () => '' });
  let S; try { S = require('../sources.js'); } catch (e) { globalThis.fetch = real; return; }
  try {
    S.healthReset();
    await S.fxBackup('USD', 10).catch(() => { });
    let h = Object.values(S.healthSnap())[0]; assert.equal(h.fail, 0); assert.equal(h.nf, 1);
    status = 500; await S.fxBackup('USD', 10).catch(() => { });
    h = Object.values(S.healthSnap())[0]; assert.equal(h.fail, 1);
  } finally { globalThis.fetch = real; delete require.cache[path]; }
});

test('fon sepeti: alt fon kodu rapor metninden bulunur, yoksa türüne göre vekil', () => {
  const known = new Set(['AK3', 'AFT', 'FYD', 'GL1']);
  assert.deepEqual(C.fofProxy({ name: 'AK3- TRMAK3WWWW', t: 'Y.HISSE FONU' }, known), { code: 'AK3' });
  assert.deepEqual(C.fofProxy({ name: 'AFT-AK', t: 'DİĞER Y.Fonu Türk' }, known), { code: 'AFT' });
  assert.deepEqual(C.fofProxy({ name: 'FYD-QNB', t: 'PARA PİYASASI' }, known), { code: 'FYD' });
  assert.deepEqual(C.fofProxy({ name: 'HSBC', t: '(HİSSE SENEDİ YOĞUN FON)' }, known), { proxy: 'XU100.IS' });
  assert.deepEqual(C.fofProxy({ name: 'A1', t: 'PORTFÖY ALTIN CAPİTAL FONU' }, known), { proxy: 'GC=F' });
  assert.equal(C.fofProxy({ name: 'ZİRAAT', t: 'PARA PİYASASI (TL) YÖNETİMİ FONU' }, known), null, 'para piyasası faiz gibi');
  assert.deepEqual(C.fofProxy({ name: 'XYZ-AK', t: 'HİSSE' }, known), { proxy: 'XU100.IS' }, 'bilinmeyen kod kabul edilmez');
});
