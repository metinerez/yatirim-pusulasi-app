// Şifreli yedek (.pyk) — telefon tarafı (WebCrypto). Masaüstündeki yedek-node.js ile aynı biçim.
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pyDecrypt(j, pass) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pass)), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(j.salt), iterations: j.it || 600000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const ct = b64(j.ct), tag = b64(j.tag), all = new Uint8Array(ct.length + tag.length); all.set(ct); all.set(tag, ct.length);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(j.iv) }, key, all));
}
// Yedek dosyası mı? (en az varlık listesi olmalı)
function rsCheck(txt) { const d = JSON.parse(txt); if (!d || typeof d !== 'object' || !d.assets || typeof d.assets !== 'object') throw new Error('Bu dosya bir Yatırım Pusulası yedeği değil.'); return { d, n: Object.keys(d.assets).length, t: Object.keys(d.txns || {}).length }; }
module.exports = { pyDecrypt, rsCheck };
