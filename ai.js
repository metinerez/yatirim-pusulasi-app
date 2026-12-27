// Google Gemini bağlantısı (masaüstü ve telefon ortak).
// Anahtar yalnızca çağıran tarafta (masaüstünde ana süreç, telefonda uygulama) tutulur; bu modül saklamaz.
// Gönderilen içerik yalnızca herkese açık piyasa verisidir: adet, tutar, maliyet ve portföy dağılımı gönderilmez.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
let MODELS = null, MODELS_KEY = '';

async function call(key, url, body, viaQuery) {
  const u = viaQuery ? url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key) : url;
  const r = await fetch(u, { method: body ? 'POST' : 'GET', headers: viaQuery ? { 'Content-Type': 'application/json' } : { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && !viaQuery) return call(key, url, body, true);   // yeni "AQ." anahtarlarda başlık reddedilirse sorgu parametresiyle dene
  let j = null; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const m = (j && j.error && j.error.message) || ('HTTP ' + r.status); const e = new Error(m); e.status = r.status; throw e; }
  return j;
}
// Google iki biçim veriyor: eski "AIza…" ve yeni "AQ.Ab…" (nokta içerir). Kopyalarken gelen boşluk, tırnak ve görünmez karakterler temizlenir.
const clean = k => String(k == null ? '' : k).replace(/[\s"'`\u200B-\u200D\uFEFF\u00A0]/g, '');
const keyOk = k => typeof k === 'string' && /^[A-Za-z0-9._\-~+/=]{20,400}$/.test(clean(k));

// Kullanılabilir metin modellerini sırala: önce "en son flash" takma adı, sonra en yeni sürüm flash, sonra flash-lite
function rank(names) {
  const ok = names.filter(n => /^gemini-/.test(n) && !/image|tts|audio|live|embed|vision|robotics|computer|native|exp-\d|learnlm/.test(n));
  const ver = n => { const m = n.match(/gemini-(\d+(?:\.\d+)?)/); return m ? +m[1] : 0; };
  const score = n => (n === 'gemini-flash-latest' ? 1000 : 0) + (/-flash(-\d{3})?$/.test(n) || /-flash-latest$/.test(n) ? 300 : /-flash-lite/.test(n) ? 150 : /-flash/.test(n) ? 200 : /-pro/.test(n) ? 50 : 0) - (/preview/.test(n) ? 40 : 0) + ver(n) * 10;
  return ok.sort((a, b) => score(b) - score(a));
}
async function models(key) {
  if (MODELS && MODELS_KEY === key) return MODELS;
  const j = await call(key, `${BASE}/models?pageSize=200`);
  const names = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name).replace(/^models\//, ''));
  MODELS = rank(names); MODELS_KEY = key; return MODELS;
}
async function test(key) {
  key = clean(key); if (!keyOk(key)) return { ok: false, err: 'Anahtar biçimi geçersiz.' };
  try { const L = await models(key); return L.length ? { ok: true, model: L[0], n: L.length } : { ok: false, err: 'Anahtar çalışıyor ama kullanılabilir metin modeli bulunamadı.' }; }
  catch (e) { return { ok: false, err: e.status === 400 || e.status === 401 || e.status === 403 ? 'Anahtar geçersiz ya da bu projede Gemini API kapalı (' + String(e.message || '').slice(0, 120) + ')' : String(e.message || e) }; }
}
// Bir soru sor; JSON yanıt bekle. Model bulunamazsa sıradakini dener; kota dolarsa açık mesaj döner.
async function ask(key, { system, prompt, maxTokens = 2048, image }) {   // image: PNG base64 (isteğe bağlı; grafik yorumu için)
  key = clean(key); if (!keyOk(key)) throw new Error('Gemini anahtarı kayıtlı değil.');
  let L;
  try { L = (await models(key)).slice(0, 4); }
  catch (e) { if (e.status === 429) throw new Error('Ücretsiz Gemini kotası şimdilik doldu. Birkaç dakika (günlük sınırsa yarın) sonra yeniden dene.'); if (e.status === 400 || e.status === 401 || e.status === 403) throw new Error('Anahtar geçersiz ya da bu projede Gemini API kapalı (' + String(e.message || '').slice(0, 120) + ')'); throw e; }
  let last = null;
  for (const m of L) {
    try {
      const j = await call(key, `${BASE}/models/${encodeURIComponent(m)}:generateContent`, {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }, ...(image ? [{ inline_data: { mime_type: 'image/png', data: image } }] : [])] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: maxTokens, responseMimeType: 'application/json' }
      });
      const c = j.candidates && j.candidates[0], text = c && c.content && (c.content.parts || []).map(p => p.text || '').join('');
      if (!text) { last = new Error(c && c.finishReason ? 'Yanıt boş (' + c.finishReason + ')' : 'Yanıt boş'); continue; }
      return { text, model: m, usage: j.usageMetadata || null, finish: c.finishReason || null };
    } catch (e) {
      last = e;
      if (e.status === 429) throw new Error('Ücretsiz Gemini kotası şimdilik doldu. Birkaç dakika (günlük sınırsa yarın) sonra yeniden dene.');
      if (e.status === 400 && /API key/i.test(e.message)) throw new Error('Anahtar geçersiz.');
      if (e.status === 404 || e.status === 400 || e.status === 403 || e.status >= 500) continue;
      throw e;
    }
  }
  throw last || new Error('Gemini yanıt vermedi.');
}
// Serbest sohbet: çok turlu, düz metin (markdown) yanıt. search=true ise Google araması ile desteklenir;
// ücretsiz katman aramaya izin vermezse aramasız yeniden dener ve bunu bildirir.
async function chat(key, { system, messages, search = false, maxTokens = 4096 }) {
  key = clean(key); if (!keyOk(key)) throw new Error('Gemini anahtarı kayıtlı değil.');
  let L; try { L = (await models(key)).slice(0, 4); }
  catch (e) { if (e.status === 429) throw new Error('Ücretsiz Gemini kotası şimdilik doldu. Birkaç dakika (günlük sınırsa yarın) sonra yeniden dene.'); if (e.status === 400 || e.status === 401 || e.status === 403) throw new Error('Anahtar geçersiz ya da bu projede Gemini API kapalı.'); throw e; }
  const contents = (messages || []).filter(m => m && m.text).slice(-24).map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: String(m.text).slice(0, 20000) }] }));
  if (!contents.length || contents[contents.length - 1].role !== 'user') throw new Error('Soru boş.');
  let last = null, noSearch = null;
  for (const withSearch of search ? [true, false] : [false]) {
    for (const m of L) {
      try {
        const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: maxTokens } };
        if (withSearch) body.tools = [{ google_search: {} }];
        const j = await call(key, `${BASE}/models/${encodeURIComponent(m)}:generateContent`, body);
        const c = j.candidates && j.candidates[0], text = c && c.content && (c.content.parts || []).map(p => p.text || '').join('');
        if (!text) { last = new Error(c && c.finishReason ? 'Yanıt boş (' + c.finishReason + ')' : 'Yanıt boş'); continue; }
        const g = c.groundingMetadata || {}, src = (g.groundingChunks || []).map(x => x.web).filter(w => w && w.uri).map(w => ({ title: String(w.title || w.uri).slice(0, 140), uri: w.uri })).filter(w => /^https:\/\//.test(w.uri)).slice(0, 8);
        return { text, model: m, searched: withSearch, queries: (g.webSearchQueries || []).slice(0, 5), sources: src, noSearch };
      } catch (e) {
        last = e;
        if (e.status === 429 && !withSearch) throw new Error('Ücretsiz Gemini kotası şimdilik doldu. Birkaç dakika (günlük sınırsa yarın) sonra yeniden dene.');
        if (withSearch && (e.status === 429 || e.status === 400 || e.status === 403)) { noSearch = 'İnternet araması bu anahtarda şu an kullanılamadı (' + String(e.message || e.status).slice(0, 80) + '); aramasız yanıtlandı.'; break; }
        if (e.status === 404 || e.status === 400 || e.status === 403 || e.status >= 500) continue;
        throw e;
      }
    }
  }
  throw last || new Error('Gemini yanıt vermedi.');
}
module.exports = { test, ask, chat, keyOk, rank, clean };
