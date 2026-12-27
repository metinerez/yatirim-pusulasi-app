// Anthropic Claude bağlantısı (masaüstü ve telefon ortak). Kullanıcının kendi API anahtarıyla, kullandıkça ödenir (Claude Pro aboneliğinden ayrıdır).
// Anahtar yalnızca çağıran tarafta tutulur; bu modül saklamaz. Gönderilen içerik Gemini ile aynı kurala uyar: adet, tutar, maliyet, portföy payı gönderilmez.
const API = 'https://api.anthropic.com/v1/messages', VER = '2023-06-01';
const MODELS = { opus: 'claude-opus-5-6', sonnet: 'claude-sonnet-5-6', haiku: 'claude-haiku-5-5' };
const NAMES = { opus: 'Claude Opus 5.6', sonnet: 'Claude Sonnet 5.6', haiku: 'Claude Haiku 5.5' };
// Milyon token başına dolar (Aralık 2026 fiyat listesi; yalnız yaklaşık maliyet göstermek için)
const PRICE = { opus: [4, 20], sonnet: [2, 10], haiku: [0.10, 0.50] };
const clean = k => String(k == null ? '' : k).replace(/[\s"'`\u200B-\u200D\uFEFF\u00A0]/g, '');
const keyOk = k => /^sk-ant-[A-Za-z0-9_\-]{20,300}$/.test(clean(k));
const pick = m => (MODELS[m] ? m : 'opus');

function errText(status, j) {
  const m = (j && j.error && j.error.message) || '';
  if (status === 401) return 'Anahtar geçersiz. Claude Console\'daki API anahtarını (sk-ant- ile başlar) tam olarak yapıştır.';
  if (status === 403) return 'Bu anahtarın Claude API izni yok (' + m.slice(0, 100) + ').';
  if (/credit balance|billing/i.test(m)) return 'Kredi yetersiz. Claude Console → Billing sayfasından kredi yüklemen gerekiyor (en az 5 $).';
  if (status === 429) return 'Kullanım sınırına ulaşıldı; bir dakika sonra yeniden dene.';
  if (status === 529 || status >= 500) return 'Claude şu an yoğun; biraz sonra yeniden dene.';
  return m ? m.slice(0, 200) : 'HTTP ' + status;
}
async function call(key, body) {
  const r = await fetch(API, { method: 'POST', headers: { 'x-api-key': clean(key), 'anthropic-version': VER, 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const e = new Error(errText(r.status, j)); e.status = r.status; throw e; }
  return j;
}
const textOf = j => (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
const cost = (m, u) => u ? +(((u.input_tokens || 0) * PRICE[m][0] + (u.output_tokens || 0) * PRICE[m][1]) / 1e6).toFixed(4) : null;

async function test(key, model) {
  if (!keyOk(key)) return { ok: false, err: 'Anahtar biçimi tanınmadı (sk-ant- ile başlamalı).' };
  const m = pick(model);
  try { await call(key, { model: MODELS[m], max_tokens: 8, messages: [{ role: 'user', content: 'Yalnız "tamam" yaz.' }] }); return { ok: true, model: NAMES[m] }; }
  catch (e) { return { ok: false, err: String(e.message || e) }; }
}
// JSON yanıt beklenen soru (yapay zekâ yorumu, grafik yorumu). image: PNG base64 (isteğe bağlı)
async function ask(key, { system, prompt, maxTokens = 4096, image, model }) {
  if (!keyOk(key)) throw new Error('Claude anahtarı kayıtlı değil.');
  const m = pick(model);
  const content = [...(image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: image } }] : []), { type: 'text', text: prompt + '\n\nYanıtı yalnız geçerli JSON olarak ver; JSON dışında metin yazma.' }];
  const j = await call(key, { model: MODELS[m], max_tokens: Math.min(maxTokens, 16000), system, messages: [{ role: 'user', content }] });
  let text = textOf(j); const i0 = text.indexOf('{'), i1 = text.lastIndexOf('}'); if (i0 >= 0 && i1 > i0) text = text.slice(i0, i1 + 1);
  if (!text) throw new Error('Yanıt boş (' + (j.stop_reason || '') + ')');
  return { text, model: NAMES[m], usage: j.usage || null, finish: j.stop_reason === 'max_tokens' ? 'MAX_TOKENS' : j.stop_reason, cost: cost(m, j.usage) };
}
// Serbest sohbet (Asistan). İnternet araması Claude'da kapalı (ek ücretli); istenirse bildirilir.
async function chat(key, { system, messages, search = false, maxTokens = 4096, model }) {
  if (!keyOk(key)) throw new Error('Claude anahtarı kayıtlı değil.');
  const m = pick(model), msgs = [];
  for (const x of (messages || []).filter(x => x && x.text).slice(-24)) { const role = x.role === 'model' ? 'assistant' : 'user', t = String(x.text).slice(0, 20000); if (msgs.length && msgs[msgs.length - 1].role === role) msgs[msgs.length - 1].content += '\n\n' + t; else msgs.push({ role, content: t }); }
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new Error('Soru boş.');
  const j = await call(key, { model: MODELS[m], max_tokens: maxTokens, system, messages: msgs });
  return { text: textOf(j), model: NAMES[m], searched: false, queries: [], sources: [], noSearch: search ? 'Claude ile internet araması kapalı; yanıt yalnız verilen bilgilere ve modelin bilgisine dayanıyor.' : null, cost: cost(m, j.usage) };
}
module.exports = { test, ask, chat, keyOk, clean, MODELS, NAMES, PRICE };
