// Şifreli yedek: masaüstünde şifrelenen dosya telefonda açılır mı? Yanlış parola ve bozulmuş dosya reddedilir mi?
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../yedek-node.js'), W = require('../yedek-web.js');
const veri = { assets: { THYAO: { sym: 'THYAO', type: 'hisse', note: 'çğıöşü ÇĞİÖŞÜ ₺' } }, txns: { a: { sym: 'THYAO', side: 'AL', qty: 10, price: 312.5, d: '2026-12-01' } }, settings: { main: { targets: { hisse: 40 } } } };

test('yedek: masaüstünde şifrelenen .pyk telefonda (WebCrypto) birebir açılır', async () => {
  const K = await N.bkDerive('dogru-parola-123', 2000);
  const pyk = JSON.parse(N.bkEncrypt(Buffer.from(JSON.stringify(veri)), K));
  assert.equal(pyk.pusula, 'sifreli-yedek'); assert.ok(!JSON.stringify(pyk).includes('THYAO'), 'dosyada düz metin yok');
  const txt = await W.pyDecrypt(pyk, 'dogru-parola-123');
  assert.deepEqual(W.rsCheck(txt).d, veri);
  assert.deepEqual(JSON.parse(N.bkDecrypt(pyk, 'dogru-parola-123').toString()), veri, 'masaüstü de açar');
});
test('yedek: yanlış parola ve bozulmuş dosya reddedilir', async () => {
  const K = await N.bkDerive('dogru-parola-123', 2000), pyk = JSON.parse(N.bkEncrypt(Buffer.from(JSON.stringify(veri)), K));
  await assert.rejects(W.pyDecrypt(pyk, 'yanlis-parola'));
  assert.throws(() => N.bkDecrypt(pyk, 'yanlis-parola'));
  const bozuk = { ...pyk, ct: Buffer.from(Buffer.from(pyk.ct, 'base64').map((b, i) => i === 3 ? b ^ 1 : b)).toString('base64') };
  await assert.rejects(W.pyDecrypt(bozuk, 'dogru-parola-123')); assert.throws(() => N.bkDecrypt(bozuk, 'dogru-parola-123'));
});
test('yedek: her şifrelemede farklı rastgele başlangıç (aynı veri aynı dosyayı vermez)', async () => {
  const K = await N.bkDerive('p-12345678', 2000), a = JSON.parse(N.bkEncrypt(Buffer.from('x'), K)), b = JSON.parse(N.bkEncrypt(Buffer.from('x'), K));
  assert.notEqual(a.iv, b.iv); assert.notEqual(a.ct + a.tag, b.ct + b.tag);
});
test('yedek: Pusula yedeği olmayan dosya geri yüklenmez', () => {
  assert.throws(() => W.rsCheck('{"baska":1}'), /yedeği değil/); assert.throws(() => W.rsCheck('düz metin'));
});
