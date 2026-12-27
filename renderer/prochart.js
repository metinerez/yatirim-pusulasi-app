// Profesyonel grafik: TradingView Lightweight Charts (Apache-2.0, renderer/vendor/lwc) üzerinde
// mum/çizgi, hacim, hareketli ortalamalar, Bollinger, destek-direnç, stop/hedef, al-sat ve işlem işaretleri; RSI ve MACD ayrı panelde.
// Uygulamadan bağımsızdır: veri ve renkler mount() ile verilir. window.ProChart = { ok, mount }.
(function () {
  const LW = window.LightweightCharts;
  const ok = !!(LW && LW.createChart);

  // CSS değişkenini (light-dark dahil) gerçek renge çevir
  function cssColor(v, fb) {
    try { const e = document.createElement('span'); e.style.color = `var(${v})`; e.style.display = 'none'; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c || fb; } catch (x) { return fb; }
  }
  const alpha = (c, a) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return c; const p = m[1].split(',').map(s => s.trim()); return `rgba(${p[0]}, ${p[1]}, ${p[2]}, ${a})`; };
  function theme() {
    return { ink: cssColor('--ink', '#1f2430'), mut: cssColor('--mut', '#6b7280'), line: cssColor('--line', '#e5e7eb'), up: cssColor('--up', '#16a34a'), dn: cssColor('--dn', '#dc2626'),
      blue: cssColor('--blue', '#2563eb'), cpi: cssColor('--cpi', '#9333ea'), bg: cssColor('--card', '#ffffff'), gold: cssColor('--gold', '#c99a1e') };
  }

  // Zaman dilimi: günlük satırları haftalık / aylık mumlara topla
  function aggregate(rows, tf) {
    if (tf === 'D') return rows.map(r => ({ d: r[0], o: r[1] ?? r[4], h: r[2] ?? r[4], l: r[3] ?? r[4], c: r[4], v: r[5] || 0, i0: r.i, i1: r.i }));
    const key = d => { if (tf === 'M') return d.slice(0, 7) + '-01'; const t = new Date(d + 'T12:00:00Z'), w = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - w); return t.toISOString().slice(0, 10); };
    const out = [];
    for (const r of rows) {
      const k = key(r[0]), o = r[1] ?? r[4], h = r[2] ?? r[4], l = r[3] ?? r[4], last = out[out.length - 1];
      if (last && last.d === k) { last.h = Math.max(last.h, h); last.l = Math.min(last.l, l); last.c = r[4]; last.v += r[5] || 0; last.i1 = r.i; }
      else out.push({ d: k, o, h, l, c: r[4], v: r[5] || 0, i0: r.i, i1: r.i });
    }
    return out;
  }

  function mount(el, o) {
    if (!ok) return null;
    const C = o.calc, T = theme(), tf = o.tf || 'D', Lay = o.layers || {}, rows = (o.rows || []).map((r, i) => Object.assign(r.slice(), { i })).filter(r => r[4] > 0);
    const B = aggregate(rows, tf); if (B.length < 2) return null;
    const closes = B.map(b => b.c), times = B.map(b => b.d), n = B.length;
    // Günlükte uygulamanın kendi serileri (sinyalle tutarlı); haftalık/aylıkta aynı periyotlarla yeniden hesap
    const S = o.series && tf === 'D' ? { s20: B.map(b => o.series.s20[b.i1]), s50: B.map(b => o.series.s50[b.i1]), s200: B.map(b => o.series.s200[b.i1]), up: B.map(b => o.series.B.up[b.i1]), lo: B.map(b => o.series.B.lo[b.i1]) }
      : (() => { const bb = C.boll(closes); return { s20: C.sma(closes, 20), s50: C.sma(closes, 50), s200: C.sma(closes, 200), up: bb.up, lo: bb.lo }; })();
    const rsi = C.rsi(closes), md = C.macd(closes);
    const candle = o.type === 'candle' && rows.slice(-30).some(r => r[2] != null && r[3] != null && r[2] !== r[3]);
    const pf = p => (p >= 100000 ? p.toLocaleString('tr-TR', { maximumFractionDigits: 0 }) : p >= 1000 ? p.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) : p >= 1 ? p.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : p.toLocaleString('tr-TR', { maximumSignificantDigits: 4 }));
    el.innerHTML = ''; el.style.position = 'relative';
    const showRsi = Lay.rsi !== 0, showMacd = Lay.macd !== 0, mainH = o.height || 420, subH = o.subHeight || 110;
    el.style.height = (mainH + (showRsi ? subH : 0) + (showMacd ? subH : 0)) + 'px';
    const chart = LW.createChart(el, {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: T.mut, fontFamily: getComputedStyle(document.body).fontFamily, fontSize: 12, attributionLogo: true, panes: { separatorColor: T.line, enableResize: true } },
      grid: { vertLines: { color: alpha(T.line, .5) }, horzLines: { color: alpha(T.line, .5) } },
      rightPriceScale: { borderColor: T.line, mode: o.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal, scaleMargins: { top: .08, bottom: Lay.vol ? .2 : .06 } },
      timeScale: { borderColor: T.line, rightOffset: 4, minBarSpacing: .5 },
      crosshair: { mode: LW.CrosshairMode.Normal },
      localization: { locale: 'tr-TR', dateFormat: tf === 'M' ? 'MMM yyyy' : 'dd MMM yyyy', priceFormatter: pf },
      handleScroll: { vertTouchDrag: false }, handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true }
    });
    const up = T.up, dn = T.dn;
    // Ana seri
    const main = candle ? chart.addSeries(LW.CandlestickSeries, { upColor: up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn, priceLineColor: T.mut })
      : chart.addSeries(LW.AreaSeries, { lineColor: closes[n - 1] >= closes[0] ? up : dn, topColor: alpha(closes[n - 1] >= closes[0] ? up : dn, .22), bottomColor: alpha(closes[n - 1] >= closes[0] ? up : dn, 0), lineWidth: 2, priceLineColor: T.mut });
    main.setData(candle ? B.map(b => ({ time: b.d, open: b.o, high: b.h, low: b.l, close: b.c })) : B.map(b => ({ time: b.d, value: b.c })));
    // Hacim (ana panelin altı)
    if (Lay.vol && B.some(b => b.v > 0)) {
      const v = chart.addSeries(LW.HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
      v.priceScale().applyOptions({ scaleMargins: { top: .82, bottom: 0 } });
      v.setData(B.map(b => ({ time: b.d, value: b.v, color: alpha(b.c >= b.o ? up : dn, .45) })));
    }
    const line = (arr, color, w, title, style) => { const s = chart.addSeries(LW.LineSeries, { color, lineWidth: w, lineStyle: style || 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title }); s.setData(arr.map((y, i) => y == null ? { time: times[i] } : { time: times[i], value: y })); return s; };
    const per = tf === 'D' ? 'gün' : tf === 'W' ? 'hafta' : 'ay';
    if (Lay.bb) { line(S.up, alpha(T.blue, .55), 1, '', 2); line(S.lo, alpha(T.blue, .55), 1, '', 2); }
    if (Lay.s200) line(S.s200, T.cpi, 2, '200 ' + per);
    if (Lay.s50) line(S.s50, T.blue, 2, '50 ' + per);
    if (Lay.s20) line(S.s20, alpha(up, .85), 1, '20 ' + per);
    // Seviyeler: destek/direnç, stop ve hedef
    const plines = [];
    const pl = (price, color, title, style, lab = true) => { if (!(price > 0)) return; plines.push(main.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: lab, title: lab ? title : '' })); };
    if (Lay.lv) { (o.sup || []).slice(0, 2).forEach((x, k) => pl(x.v, up, 'D' + (k + 1), LW.LineStyle.Dotted, !o.compact)); (o.res || []).slice(0, 2).forEach((x, k) => pl(x.v, dn, 'R' + (k + 1), LW.LineStyle.Dotted, !o.compact)); }
    if (o.stop) pl(o.stop, dn, 'Stop', LW.LineStyle.Dashed);
    if (o.t1) pl(o.t1, up, 'Hedef', LW.LineStyle.Dashed);
    // İşaretler: al/sat sinyalleri ve kendi işlemlerin (kişisel; Gemini'ye gönderilen resimden çıkarılır)
    const toBar = i => { for (let k = 0; k < B.length; k++) if (B[k].i1 >= i) return B[k].d; return null; };
    const sigM = Lay.sg ? (o.ev || []).map(e => ({ time: toBar(e.i), position: e.k === 'AL' ? 'belowBar' : 'aboveBar', color: e.k === 'AL' ? up : dn, shape: e.k === 'AL' ? 'arrowUp' : 'arrowDown', text: e.k })).filter(m => m.time) : [];
    const txM = Lay.tx ? (o.tx || []).map(x => ({ time: (B.find(b => b.d >= (tf === 'D' ? x.d : x.d.slice(0, tf === 'M' ? 7 : 10))) || B.find(b => b.d >= x.d) || {}).d, position: 'inBar', color: T.ink, shape: 'circle', text: x.side === 'AL' ? 'Alış' : 'Satış' })).filter(m => m.time) : [];
    const mk = arr => { const seen = new Map(); for (const m of arr) seen.set(m.time + m.text, m); return [...seen.values()].sort((a, b) => a.time < b.time ? -1 : a.time > b.time ? 1 : 0); };
    const markers = LW.createSeriesMarkers(main, mk([...sigM, ...txM]));
    // RSI paneli
    let pane = 1;
    if (showRsi) {
      const r = chart.addSeries(LW.LineSeries, { color: T.cpi, lineWidth: 2, priceLineVisible: false, title: 'RSI 14', autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) }, pane);
      r.setData(rsi.map((y, i) => y == null ? { time: times[i] } : { time: times[i], value: y }));
      r.createPriceLine({ price: 70, color: alpha(dn, .7), lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: false, title: '70' });
      r.createPriceLine({ price: 30, color: alpha(up, .7), lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: false, title: '30' });
      pane++;
    }
    if (showMacd) {
      const h = chart.addSeries(LW.HistogramSeries, { priceLineVisible: false, lastValueVisible: false, title: 'MACD' }, pane);
      h.setData(md.h.map((y, i) => y == null ? { time: times[i] } : { time: times[i], value: y, color: alpha(y >= 0 ? up : dn, .55) }));
      const m1 = chart.addSeries(LW.LineSeries, { color: T.blue, lineWidth: 2, priceLineVisible: false, lastValueVisible: false }, pane); m1.setData(md.m.map((y, i) => y == null ? { time: times[i] } : { time: times[i], value: y }));
      const m2 = chart.addSeries(LW.LineSeries, { color: T.gold, lineWidth: 1, priceLineVisible: false, lastValueVisible: false }, pane); m2.setData(md.s.map((y, i) => y == null ? { time: times[i] } : { time: times[i], value: y }));
    }
    const heights = () => { try { const P = chart.panes(); P[0].setHeight(mainH); for (let k = 1; k < P.length; k++) P[k].setHeight(subH); } catch (x) { } };
    heights(); requestAnimationFrame(heights); setTimeout(heights, 300);   // ilk yerleşimden sonra yeniden (telefonda paneller ince kalıyordu)
    // Görünen aralık: seçili gün sayısı kadar mum
    const setRange = days => { const k = tf === 'D' ? days : tf === 'W' ? Math.ceil(days / 5) : Math.ceil(days / 21), from = Math.max(0, n - Math.min(n, k)); chart.timeScale().setVisibleLogicalRange({ from: from - .5, to: n - .5 + 4 }); };
    setRange(o.range || 260);
    // Bilgi satırı: imlecin üstündeki mumun değerleri
    const lg = document.createElement('div'); lg.className = 'pcLegend'; el.appendChild(lg);
    const idxOf = new Map(times.map((t, i) => [t, i]));
    const info = i => { const b = B[i], p = i > 0 ? B[i - 1].c : null, ch = p ? b.c / p - 1 : null, f = (l, v) => `<span><i>${l}</i>${pf(v)}</span>`;
      lg.innerHTML = `<b>${o.title || ''}</b><span class="mut">${tf === 'D' ? 'Günlük' : tf === 'W' ? 'Haftalık' : 'Aylık'}</span>${candle ? f('A', b.o) + f('Y', b.h) + f('D', b.l) : ''}${f('K', b.c)}${ch != null ? `<span style="color:${ch >= 0 ? up : dn}">${ch >= 0 ? '+' : ''}${(ch * 100).toFixed(2).replace('.', ',')}%</span>` : ''}${rsi[i] != null && showRsi ? `<span><i>RSI</i>${rsi[i].toFixed(0)}</span>` : ''}`; };
    info(n - 1);
    chart.subscribeCrosshairMove(p => { const i = p && p.time != null ? idxOf.get(typeof p.time === 'string' ? p.time : `${p.time.year}-${String(p.time.month).padStart(2, '0')}-${String(p.time.day).padStart(2, '0')}`) : null; info(i != null ? i : n - 1); });
    // Ek seviyeler (Gemini'nin önerdiği): mor noktalı
    let aiLines = [];
    const setAiLevels = L => { aiLines.forEach(x => { try { main.removePriceLine(x); } catch (e) { } }); aiLines = (L || []).filter(x => x && x.v > 0).slice(0, 8).map(x => main.createPriceLine({ price: x.v, color: T.cpi, lineWidth: 1, lineStyle: LW.LineStyle.SparseDotted, axisLabelVisible: true, title: x.t || 'AI' })); };
    // Gemini için resim: kendi işlemlerin ve yapay zekâ çizgileri çıkarılır
    const shot = () => { markers.setMarkers(mk(sigM)); let url = null; try { let cv = chart.takeScreenshot(); if (cv.width > 1280) { const k = 1280 / cv.width, c2 = document.createElement('canvas'); c2.width = 1280; c2.height = Math.round(cv.height * k); const g = c2.getContext('2d'); g.fillStyle = getComputedStyle(document.body).backgroundColor || '#fff'; g.fillRect(0, 0, c2.width, c2.height); g.drawImage(cv, 0, 0, c2.width, c2.height); cv = c2; } url = cv.toDataURL('image/png'); } catch (e) { } markers.setMarkers(mk([...sigM, ...txM])); return url; };
    // Gemini için sayısal özet (görünen aralığın son kısmı)
    const summary = (k = 80) => { const s = Math.max(0, n - k), r4 = v => v == null ? null : +(+v).toPrecision(6);
      return { zamanDilimi: tf === 'D' ? 'günlük' : tf === 'W' ? 'haftalık' : 'aylık', mumlar: B.slice(s).map(b => [b.d, r4(b.o), r4(b.h), r4(b.l), r4(b.c), Math.round(b.v)]),
        son: { kapanis: r4(closes[n - 1]), sma20: r4(S.s20[n - 1]), sma50: r4(S.s50[n - 1]), sma200: r4(S.s200[n - 1]), bollUst: r4(S.up[n - 1]), bollAlt: r4(S.lo[n - 1]), rsi14: r4(rsi[n - 1]), macd: r4(md.m[n - 1]), macdSinyal: r4(md.s[n - 1]), macdHist: r4(md.h[n - 1]) },
        destekler: (o.sup || []).slice(0, 3).map(x => r4(x.v)), direncler: (o.res || []).slice(0, 3).map(x => r4(x.v)), sonSinyaller: sigM.slice(-5).map(m => [m.time, m.text]) }; };
    return { chart, setRange, setAiLevels, shot, summary, destroy: () => { try { chart.remove(); } catch (e) { } } };
  }
  window.ProChart = { ok, mount };
})();
