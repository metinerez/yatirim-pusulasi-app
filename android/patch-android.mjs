// "npx cap add android" sonrası yerel projeyi uyarla: sürüm, izinler, derin bağlantı, imzalama
import fs from 'fs'; import path from 'path';
const R = p => path.resolve(import.meta.dirname, p);
const ver = JSON.parse(fs.readFileSync(R('../package.json'), 'utf8')).version, [a, b, c] = ver.split('.').map(Number), code = a * 10000 + b * 100 + c;
const G = R('android/app/build.gradle'); let g = fs.readFileSync(G, 'utf8');
g = g.replace(/versionCode \d+/, 'versionCode ' + code).replace(/versionName "[^"]*"/, `versionName "${ver}"`);
if (process.env.KS_FILE && !g.includes('signingConfigs {')) {
  g = g.replace(/android \{/, `android {\n    signingConfigs { release { storeFile file(System.getenv("KS_FILE")); storePassword System.getenv("KS_STOREPW"); keyAlias "pusula"; keyPassword System.getenv("KS_STOREPW"); storeType "pkcs12" } }`);
  g = g.replace(/buildTypes \{\s*release \{/, 'buildTypes {\n        release {\n            signingConfig signingConfigs.release');
}
// Arka plan görevi eklentisinin JS motoru (yerel .aar) için arama yolu
if (!g.includes('background-runner/android/src/main/libs')) g = g.replace(/repositories \{/, `repositories {\n    flatDir { dirs '../../node_modules/@capacitor/background-runner/android/src/main/libs', 'libs' }`);
if (!g.includes('background-runner/android/src/main/libs')) g += `\nrepositories { flatDir { dirs '../../node_modules/@capacitor/background-runner/android/src/main/libs', 'libs' } }\n`;
fs.writeFileSync(G, g);
const M = R('android/app/src/main/AndroidManifest.xml'); let m = fs.readFileSync(M, 'utf8');
for (const p of ['android.permission.POST_NOTIFICATIONS', 'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.REQUEST_INSTALL_PACKAGES'])
  if (!m.includes(p)) m = m.replace('<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="${p}" />`);
if (!m.includes('yatirimpusulasi')) m = m.replace(/(<intent-filter>\s*<action android:name="android.intent.action.MAIN" \/>[\s\S]*?<\/intent-filter>)/, `$1\n            <intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="yatirimpusulasi" />\n            </intent-filter>`);
// Uygulama verisi (portföy, Dropbox anahtarı) Google yedeğine ya da adb yedeğine gitmesin
m = m.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
if (!m.includes('android:allowBackup')) m = m.replace('<application', '<application android:allowBackup="false"');
if (!m.includes('android:fullBackupContent')) m = m.replace('<application', '<application android:fullBackupContent="false"');
if (!m.includes('usesCleartextTraffic')) m = m.replace('<application', '<application android:usesCleartextTraffic="false"');
fs.writeFileSync(M, m);
console.log('Android projesi uyarlandı:', ver, code, process.env.KS_FILE ? 'imzalı' : 'imzasız');
