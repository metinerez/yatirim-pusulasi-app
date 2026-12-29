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
// Ana ekran widget'ı: yerel sınıflar, görünüm ve kaynaklar (android/native/widget)
{
  const W = R('native/widget'), PK = R('android/app/src/main/java/com/metinerez/yatirimpusulasi'), RES = R('android/app/src/main/res');
  for (const d of ['layout', 'drawable', 'xml', 'values']) fs.mkdirSync(path.join(RES, d), { recursive: true });
  fs.copyFileSync(path.join(W, 'PusulaWidget.java'), path.join(PK, 'PusulaWidget.java'));
  fs.copyFileSync(path.join(W, 'WidgetBridge.java'), path.join(PK, 'WidgetBridge.java'));
  fs.copyFileSync(path.join(W, 'pusula_widget.xml'), path.join(RES, 'layout', 'pusula_widget.xml'));
  fs.copyFileSync(path.join(W, 'pusula_widget_bg.xml'), path.join(RES, 'drawable', 'pusula_widget_bg.xml'));
  fs.copyFileSync(path.join(W, 'pusula_widget_info.xml'), path.join(RES, 'xml', 'pusula_widget_info.xml'));
  fs.copyFileSync(R('../build/icon.png'), path.join(RES, 'drawable', 'pusula_widget_ikon.png'));
  fs.writeFileSync(path.join(RES, 'values', 'pusula_widget.xml'), '<?xml version="1.0" encoding="utf-8"?>\n<resources><string name="pusula_widget_ad">Portföy değeri, bugünkü değişim ve BES</string></resources>\n');
  const MA = path.join(PK, 'MainActivity.java'); let ma = fs.readFileSync(MA, 'utf8');
  if (!ma.includes('WidgetBridge')) ma = ma.replace(/public class MainActivity extends BridgeActivity \{\s*\}/, 'public class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(WidgetBridge.class);\n        super.onCreate(savedInstanceState);\n    }\n}');
  if (!ma.includes('WidgetBridge')) throw new Error('MainActivity uyarlanamadı');
  // Arka plan bildirimine dokunulunca gelen ".NOTIFICATION_CLICKED" isteği, uygulamanın kendi bağlantısına (yatirimpusulasi://bildirim?t=…) çevrilir
  if (!ma.includes('pusulaNotif')) ma = ma.replace('        registerPlugin(WidgetBridge.class);', '        setIntent(pusulaNotif(getIntent()));\n        registerPlugin(WidgetBridge.class);').replace(/\n\}\s*$/, `
    @Override
    public void onNewIntent(android.content.Intent intent) { super.onNewIntent(pusulaNotif(intent)); }
    static android.content.Intent pusulaNotif(android.content.Intent i) {
        if (i == null || !".NOTIFICATION_CLICKED".equals(i.getAction())) return i;
        String t = i.getStringExtra("actionTypeId");
        android.content.Intent v = new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse("yatirimpusulasi://bildirim?t=" + android.net.Uri.encode(t == null ? "" : t)));
        v.setPackage(i.getPackage()); v.setFlags(i.getFlags()); return v;
    }
}
`);
  if (!ma.includes('onNewIntent')) throw new Error('MainActivity bildirim uyarlaması yapılamadı');
  fs.writeFileSync(MA, ma);
  let m2 = fs.readFileSync(M, 'utf8');
  if (!m2.includes('.NOTIFICATION_CLICKED')) m2 = m2.replace(/(<data android:scheme="yatirimpusulasi" \/>\s*<\/intent-filter>)/, `$1\n            <intent-filter>\n                <action android:name=".NOTIFICATION_CLICKED" />\n                <category android:name="android.intent.category.DEFAULT" />\n            </intent-filter>`);
  if (!m2.includes('.NOTIFICATION_CLICKED')) throw new Error('bildirim intent-filter eklenemedi');
  if (!m2.includes('PusulaWidget')) m2 = m2.replace('</application>', `    <receiver android:name=".PusulaWidget" android:exported="false" android:label="Yatırım Pusulası">\n            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>\n            <meta-data android:name="android.appwidget.provider" android:resource="@xml/pusula_widget_info" />\n        </receiver>\n    </application>`);
  fs.writeFileSync(M, m2);
}
console.log('Android projesi uyarlandı:', ver, code, process.env.KS_FILE ? 'imzalı' : 'imzasız');
