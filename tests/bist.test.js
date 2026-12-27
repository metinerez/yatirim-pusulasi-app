// Borsa İstanbul gün sonu bülteni: zip açma, kod bulma (DMLKT → DMLKT.G), günlük satırlar
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
test('BIST bülteni: DMLKT gayrimenkul sertifikası bulunur ve fiyat satırları okunur', async () => {
  const of = globalThis.fetch, files = { '20261224': fs.readFileSync(__dirname + '/veri/thb20261224.zip'), '20261225': fs.readFileSync(__dirname + '/veri/thb20261225.zip') };
  globalThis.fetch = async u => { const m = String(u).match(/thb(\d{8})1\.zip/), b = m && files[m[1]]; return b ? { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) } : { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) }; };
  const RD = Date; global.Date = class extends RD { constructor(...a) { super(...(a.length ? a : ['2026-12-27T20:00:00Z'])); } static now() { return RD.parse('2026-12-27T20:00:00Z'); } };
  delete require.cache[require.resolve('../sources.js')]; const S = require('../sources.js');
  try {
    const f = await S.bistFind('DMLKT'); assert.equal(f.code, 'DMLKT.G'); assert.match(f.name, /DAMLA KENT/);
    assert.equal((await S.bistFind('GMSTRF')).code, 'GMSTR.F', 'BYF eki');
    const h = await S.bistHist('DMLKT.G', null);
    assert.deepEqual(h.map(r => [r[0], r[4]]), [['2026-12-24', 7.01], ['2026-12-25', 7.03]]);
    assert.deepEqual(await S.bistHist('DMLKT.G', [['2026-12-24', 0, 0, 0, 7.01]]), [h[1]], 'yalnız eksik günler');
  } finally { globalThis.fetch = of; global.Date = RD; delete require.cache[require.resolve('../sources.js')]; }
});
