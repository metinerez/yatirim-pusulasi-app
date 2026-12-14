// Android web paketini hazırla: masaüstü ekranlarını (../renderer) kopyala, Android ana katmanını derle, index.html'e bağla
import fs from 'fs'; import path from 'path'; import { build } from 'esbuild';
const R = p => path.resolve(import.meta.dirname, p), W = R('www');
const ver = JSON.parse(fs.readFileSync(R('../package.json'), 'utf8')).version;
fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W + '/pdfjs', { recursive: true }); fs.mkdirSync(W + '/data'); fs.mkdirSync(W + '/vendor');
for (const f of fs.readdirSync(R('../renderer'))) fs.cpSync(R('../renderer/' + f), W + '/' + f, { recursive: true });
fs.copyFileSync(R('../data/ornek-test.json'), W + '/data/ornek-test.json');
fs.copyFileSync(R('node_modules/xlsx/dist/xlsx.full.min.js'), W + '/vendor/xlsx.full.min.js');
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) fs.copyFileSync(R('node_modules/pdfjs-dist/legacy/build/' + f), W + '/pdfjs/' + f);
fs.copyFileSync(R('android.css'), W + '/android.css');
fs.mkdirSync(W + '/runners'); fs.copyFileSync(R('runners/arkaplan.js'), W + '/runners/arkaplan.js');
await build({ entryPoints: [R('main-android.js')], bundle: true, format: 'iife', platform: 'browser', target: 'chrome100', outfile: W + '/pusula-android.js', define: { __APP_VERSION__: JSON.stringify(ver), __TEST_TOKEN__: JSON.stringify(/^[0-9a-f]{32}$/.test(process.env.TEST_TOKEN || '') ? process.env.TEST_TOKEN : ''), global: 'globalThis' }, external: ['/pdfjs/*', 'pdfjs-dist/*'], nodePaths: [R('node_modules')], logLevel: 'info' });
let h = fs.readFileSync(W + '/index.html', 'utf8');
h = h.replace('../node_modules/xlsx/dist/xlsx.full.min.js', 'vendor/xlsx.full.min.js')
  .replace("script-src 'self';", "script-src 'self' 'unsafe-inline';")
  .replace("connect-src 'self'", "connect-src 'self' https: capacitor: http://localhost")
  .replace("img-src 'self' data: blob:", "img-src 'self' data: blob: https:")
  .replace('<script src="shim.js"></script>', '<script src="pusula-android.js"></script>\n<script src="shim.js"></script>')
  .replace('</head>', '<link rel="stylesheet" href="android.css">\n</head>')
  .replace('<html lang="tr">', '<html lang="tr" class="android">')
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
// Eski Android WebView'ları light-dark() renklerini tanımıyor: :root değişkenleri için açık/koyu yedek tanımlar üret
{
  const pairs = [], re = /(--[a-z0-9-]+):light-dark\(/g; let m;
  while ((m = re.exec(h))) {
    let i = re.lastIndex, d = 1, j = i; for (; j < h.length && d; j++) { if (h[j] === '(') d++; else if (h[j] === ')') d--; }
    const inner = h.slice(i, j - 1); let k = 0, dd = 0; for (; k < inner.length; k++) { const c = inner[k]; if (c === '(') dd++; else if (c === ')') dd--; else if (c === ',' && !dd) break; }
    pairs.push([m[1], inner.slice(0, k).trim(), inner.slice(k + 1).trim()]);
  }
  const lt = pairs.map(p => `${p[0]}:${p[1]}`).join(';'), dk = pairs.map(p => `${p[0]}:${p[2]}`).join(';');
  const css = `@supports not (color: light-dark(#000, #fff)){:root{${lt}}@media (prefers-color-scheme: dark){:root:not([data-theme=light]){${dk}}}:root[data-theme=dark]{${dk}}}`;
  fs.appendFileSync(W + '/android.css', '\n/* light-dark yedekleri (' + pairs.length + ') */\n' + css + '\n');
  console.log('light-dark yedekleri:', pairs.length);
}
if (!h.includes('pusula-android.js')) throw new Error('index.html bağlanamadı');
fs.writeFileSync(W + '/index.html', h);
console.log('www hazır, sürüm', ver);
