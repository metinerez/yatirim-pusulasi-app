// Şifreli yedek (.pyk) — masaüstü tarafı (Node crypto). Biçim: AES-256-GCM, anahtar PBKDF2-SHA256 ile paroladan.
// Telefon tarafı aynı biçimi yedek-web.js ile (WebCrypto) açar; ikisinin uyumu tests/yedek.test.js ile denenir.
const crypto = require('crypto');
function bkEncrypt(buf, K) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', K.key, iv), ct = Buffer.concat([c.update(buf), c.final()]);
  return JSON.stringify({ pusula: 'sifreli-yedek', v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', it: K.it, salt: K.salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), at: new Date().toISOString(), ct: ct.toString('base64') });
}
function bkDecrypt(j, pass, defIt = 600000) {
  const key = crypto.pbkdf2Sync(String(pass), Buffer.from(j.salt, 'base64'), j.it || defIt, 32, 'sha256');
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(j.iv, 'base64')); d.setAuthTag(Buffer.from(j.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(j.ct, 'base64')), d.final()]);
}
async function bkDerive(pass, it = 600000) { const salt = crypto.randomBytes(16); const key = await new Promise((res, rej) => crypto.pbkdf2(String(pass), salt, it, 32, 'sha256', (er, k) => er ? rej(er) : res(k))); return { salt, key, it }; }
module.exports = { bkEncrypt, bkDecrypt, bkDerive };
