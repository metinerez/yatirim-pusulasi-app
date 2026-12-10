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
await build({ entryPoints: [R('main-android.js')], bundle: true, format: 'iife', platform: 'browser', target: 'chrome100', outfile: W + '/pusula-android.js', define: { __APP_VERSION__: JSON.stringify(ver), global: 'globalThis' }, external: ['./pdfjs/*', 'pdfjs-dist/*'], nodePaths: [R('node_modules')], logLevel: 'info' });
let h = fs.readFileSync(W + '/index.html', 'utf8');
h = h.replace('../node_modules/xlsx/dist/xlsx.full.min.js', 'vendor/xlsx.full.min.js')
  .replace("connect-src 'self'", "connect-src 'self' https: capacitor: http://localhost")
  .replace("img-src 'self' data: blob:", "img-src 'self' data: blob: https:")
  .replace('<script src="shim.js"></script>', '<script src="pusula-android.js"></script>\n<script src="shim.js"></script>')
  .replace('</head>', '<link rel="stylesheet" href="android.css">\n</head>')
  .replace('<html lang="tr">', '<html lang="tr" class="android">')
  .replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">');
if (!h.includes('pusula-android.js')) throw new Error('index.html bağlanamadı');
fs.writeFileSync(W + '/index.html', h);
console.log('www hazır, sürüm', ver);
