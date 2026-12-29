// Yatırım Pusulası — arka plan görevi (Android, uygulama kapalıyken de ~15 dakikada bir çalışır)
// Uygulama 'config' olayıyla güncel portföy özetini gönderir; 'check' olayında:
//  1) fiyat alarmları (Yahoo canlı fiyatı ile), 2) portföy ve takip listesindeki BIST hisselerinin önemli KAP bildirimleri,
//  3) akşam günlük özet. Bildirimler cihazda üretilir; hiçbir veri dışarı gönderilmez.
const KV = { get: k => { try { const r = CapacitorKV.get(k); const v = r && (r.value !== undefined ? r.value : r); return v ? JSON.parse(v) : null; } catch (e) { return null; } }, set: (k, v) => { try { CapacitorKV.set(k, JSON.stringify(v)); } catch (e) { } } };
const pad = n => String(n).padStart(2, '0');
function local(cfg) { const d = new Date(Date.now() + ((cfg && cfg.tz) || 180) * 60000); return { day: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`, hm: d.getUTCHours() * 60 + d.getUTCMinutes(), wd: d.getUTCDay(), d }; }
let nid = Math.floor(Date.now() / 1000) % 100000, LOG = [];
function notify(title, body, extra) { LOG.push({ id: Date.now() + '-' + nid, at: Date.now(), title: String(title).slice(0, 80), body: String(body).slice(0, 400), sym: extra && extra.sym || null }); const sym = extra && extra.sym ? String(extra.sym).slice(0, 24) : ''; /* dokununca uygulama açılır, ilgili varlığa gider (actionTypeId ana etkinliğe iletilir) */ try { CapacitorNotifications.schedule([{ id: nid++, title: String(title).slice(0, 80), body: String(body).slice(0, 400), autoCancel: true, actionTypeId: 'pusula:' + sym }]); } catch (e) { console.log('bildirim hatası ' + e); } }
const fmt = (v, d) => { const s = Math.abs(v).toFixed(d == null ? 2 : d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (v < 0 ? '−' : '') + s.join(','); };
const pct = r => (r >= 0 ? '+%' : '−%') + fmt(Math.abs(r) * 100, 1);
async function yq(sym) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=1d`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  const j = await r.json(), m = j && j.chart && j.chart.result && j.chart.result[0] && j.chart.result[0].meta; if (!m || !(m.regularMarketPrice > 0)) return null;
  return { p: m.regularMarketPrice, pc: m.chartPreviousClose || m.previousClose || null, t: m.regularMarketTime };
}
async function quotes(syms) { const out = {}; for (const s of syms) { try { const q = await yq(s); if (q) out[s] = q; } catch (e) { } } return out; }
// Varlığın güncel tahmini fiyatı: uygulamadaki son fiyat × piyasadaki değişim (birimli altın, yabancı hisse vb. için kur dahil)
function est(it, Q) { const q = Q[it.y]; if (!q || !(it.ref > 0) || !(it.last > 0)) return null; let r = q.p / it.ref; if (it.fx) { const f = Q['USDTRY=X']; if (!f || !(it.fxRef > 0)) return null; r *= f.p / it.fxRef; } if (!isFinite(r) || r <= 0 || r > 3 || r < .3) return null; return { v: it.last * r, day: q.pc ? q.p / q.pc - 1 : null }; }

async function alarms(cfg, Q, st) {
  const L = local(cfg); st.fired = st.fired || {};
  for (const it of cfg.items || []) {
    const a = it.alarm; if (!a) continue; const e = est(it, Q); if (!e) continue;
    const hit = [];
    if (a.hi > 0 && e.v >= a.hi) hit.push(['hi', `${fmt(a.hi)} üstüne çıktı`]);
    if (a.lo > 0 && e.v <= a.lo) hit.push(['lo', `${fmt(a.lo)} altına indi`]);
    if (a.pct > 0 && e.day != null && Math.abs(e.day) * 100 >= a.pct) hit.push(['pct' + (e.day > 0 ? '+' : '-'), `bugün ${pct(e.day)} hareket etti`]);
    for (const [k, msg] of hit) { const key = it.sym + ':' + k; if (st.fired[key] === L.day) continue; st.fired[key] = L.day; notify(`Fiyat alarmı: ${it.name || it.sym}`, `${it.sym} ${msg}. Tahmini fiyat ${fmt(e.v)}${it.cur || ' TL'}${e.day != null ? ` (gün ${pct(e.day)})` : ''}.`, { sym: it.sym }); }
  }
}
async function kap(cfg, st) {
  if (!cfg.kapOn || !(cfg.kap || []).length) return 0;
  if (Date.now() - (st.kapAt || 0) < 25 * 60000) return 0; st.kapAt = Date.now();
  const L = local(cfg), d0 = new Date(L.d.getTime() - 864e5), tr = d => `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
  let list = [];
  try { const r = await fetch('https://www.kap.org.tr/tr/api/disclosure/list/main', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify({ fromDate: tr(d0), toDate: tr(L.d), memberTypes: ['IGS', 'DDK'] }) }); list = await r.json(); } catch (e) { console.log('KAP okunamadı ' + e); return 0; }
  const want = new Set(cfg.kap), imp = new RegExp(cfg.imp || '^$', 'i'), risk = new RegExp(cfg.risk || '^$', 'i'), seen = new Set(st.seen || []); let n = 0;
  for (const it of list || []) {
    const d = it.disclosureBasic || it, idx = d.disclosureIndex; if (!idx || seen.has(idx)) continue;
    const codes = String(d.stockCode || '').split(/[,\s]+/).map(x => x.trim().toUpperCase()).filter(c => want.has(c)); if (!codes.length) continue;
    const text = d.summary ? `${d.title}: ${String(d.summary).slice(0, 160)}` : String(d.title || ''); seen.add(idx);
    const isR = risk.test(text), isI = imp.test(text); if (!isR && !isI) continue;
    if (st.kapInit) { notify(`${isR ? '⚠ ' : ''}KAP · ${codes.join(', ')}`, text.slice(0, 300), { sym: codes[0] }); n++; }
  }
  st.seen = [...seen].slice(-400); st.kapInit = true; return n;
}
async function daily(cfg, Q, st, test) {
  if (!cfg.daily) return; const L = local(cfg), [h, m] = String(cfg.dailyAt || '19:30').split(':').map(Number);
  if (!test && (L.hm < h * 60 + m || st.dailyDay === L.day)) return; st.dailyDay = L.day;
  let tot = 0, chg = 0, best = null, worst = null;
  for (const it of cfg.items || []) {
    if (!(it.qty > 0)) continue; const e = est(it, Q);
    if (!e) { tot += it.val || 0; continue; }
    const v = it.qty * e.v * (it.mult || 1); tot += v;
    if (e.day != null) { const dv = v - v / (1 + e.day); chg += dv; if (!best || e.day > best.r) best = { s: it.sym, r: e.day }; if (!worst || e.day < worst.r) worst = { s: it.sym, r: e.day }; }
  }
  if (!tot) return; const r = chg / (tot - chg || 1);
  notify('Günlük özet', `Portföy ≈ ₺${fmt(tot, 0)} · bugün ${chg >= 0 ? '+' : '−'}₺${fmt(Math.abs(chg), 0)} (${pct(r)})${best && best.r > 0 ? ` · en iyi ${best.s} ${pct(best.r)}` : ''}${worst && worst.r < 0 ? ` · en zayıf ${worst.s} ${pct(worst.r)}` : ''}. Fonlar son TEFAS fiyatıyla sayıldı.`);
}

// Uygulama açılınca arka plandaki bildirimleri bildirim merkezine almak için
addEventListener('log', (resolve) => { const st = KV.get('st') || {}; resolve({ log: st.log || [] }); });
addEventListener('config', (resolve, reject, args) => { try { if (args && args.items) KV.set('cfg', args); resolve(); } catch (e) { reject(String(e)); } });
addEventListener('check', async (resolve, reject, args) => {
  try {
    const cfg = KV.get('cfg'); if (!cfg) { resolve(); return; }
    const st = KV.get('st') || {}, test = args && args.test;
    if (test) notify('Yatırım Pusulası', 'Arka plan bildirimleri çalışıyor.');
    const ys = new Set(); for (const it of cfg.items || []) if (it.y && (it.alarm || cfg.daily)) { ys.add(it.y); if (it.fx) ys.add('USDTRY=X'); }
    const Q = ys.size ? await quotes([...ys]) : {};
    await alarms(cfg, Q, st);
    const n = await kap(cfg, st);
    await daily(cfg, Q, st, test);
    st.log = [...LOG, ...(st.log || [])].slice(0, 60); LOG = []; st.lastRun = Date.now(); st.lastQ = Object.keys(Q).length; KV.set('st', st);
    console.log('ARKAPLAN tamam: ' + Object.keys(Q).length + ' fiyat, ' + n + ' KAP bildirimi');
    resolve();
  } catch (e) { console.log('ARKAPLAN hata ' + e); reject(String(e)); }
});
