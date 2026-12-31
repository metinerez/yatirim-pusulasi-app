#!/bin/bash
# Emülatör denemesi: kur, örnek veriyle aç, verileri güncelle, ana sayfaları fotoğrafla, konsol hatalarını topla
set -x
P=com.metinerez.yatirimpusulasi; mkdir -p emu
adb install -r YatirimPusulasi.apk || exit 1
adb shell pm grant $P android.permission.POST_NOTIFICATIONS || true
adb logcat -c
adb shell am start -n $P/.MainActivity; sleep 25
adb exec-out screencap -p > emu/01-bos.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://ornek?k=$TEST_TOKEN" $P; sleep 25
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://guncelle" $P
for i in $(seq 1 30); do sleep 20; adb exec-out screencap -p > emu/02-guncelleniyor.png; done
adb exec-out screencap -p > emu/03-ana.png
for v in varliklar fonlar hisseler emtia coin plan makro dolayli; do adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/$v" $P; sleep 8; adb exec-out screencap -p > emu/10-$v.png; done
adb shell input swipe 500 1500 500 400 300; sleep 2; adb exec-out screencap -p > emu/11-dolayli-asagi.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/ana" $P; sleep 6
for k in 1 2 3 4 5; do adb shell input swipe 540 1700 540 500 400; sleep 2; adb exec-out screencap -p > emu/20-ana-$k.png; done
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/varliklar-fon" $P; sleep 6; adb exec-out screencap -p > emu/10b-varliklar-fon.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/fonlar" $P; sleep 5
for k in 1 2 3; do adb shell input swipe 540 1700 540 500 400; sleep 2; adb exec-out screencap -p > emu/21-fonlar-$k.png; done
for s in THYAO KUT BTC; do adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://analiz/$s" $P; sleep 8; adb exec-out screencap -p > emu/30-$s-0.png
  for k in 1 2 3; do adb shell input swipe 540 1700 540 500 400; sleep 2; adb exec-out screencap -p > emu/30-$s-$k.png; done; done
# Ana ekran widget'ı: sağlayıcı kayıtlı mı
adb shell dumpsys appwidget | grep -iE 'PusulaWidget' | head -5 > emu/widget.txt
# Arka plan bildirimleri: özet gönderilsin, görevi elle tetikle, bildirimleri topla
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/ana" $P; sleep 15
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://bgtest?k=$TEST_TOKEN" $P; sleep 45
adb shell dumpsys notification --noredact | grep -E "android.title=|android.text=" | head -40 > emu/bildirimler.txt
adb shell cmd statusbar expand-notifications; sleep 3; adb exec-out screencap -p > emu/40-bildirimler.png; adb shell cmd statusbar collapse
# Bildirime dokunma: arka plan bildiriminin gönderdiği isteğin aynısı (önce varlıklı, sonra varlıksız → bildirim merkezi)
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://analiz/KUT" $P; sleep 6
adb shell am start -a .NOTIFICATION_CLICKED -p $P --es actionTypeId pusula:AFT; sleep 8; adb exec-out screencap -p > emu/42-bildirim-aft.png
adb shell input keyevent 4; sleep 3; adb exec-out screencap -p > emu/42b-geri.png; adb logcat -d | grep -o 'PUSULA_GERI.*' | tail -2 > emu/geri.txt
adb shell am start -a .NOTIFICATION_CLICKED -p $P --es actionTypeId pusula:; sleep 8; adb exec-out screencap -p > emu/43-bildirim-merkez.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/veri" $P; sleep 6; adb exec-out screencap -p > emu/41-ayarlar.png
adb logcat -d | grep -E "ARKAPLAN|BackgroundRunner|bgSync" | head -40 > emu/arkaplan.txt
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://dropboxtest?k=$TEST_TOKEN" $P; sleep 15
adb logcat -d | grep -E "PUSULA_DBX" | head -5 > emu/dropbox.txt
# Uygulama içi güncelleme: indir ve Android kurulum ekranını aç
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://guncellemetest?k=$TEST_TOKEN" $P; sleep 60
adb exec-out screencap -p > emu/50-guncelleme.png
adb shell dumpsys activity activities | grep -E "ResumedActivity|topResumedActivity" | head -3 > emu/guncelleme.txt
adb logcat -d | grep -E "GUNCELLEME_TEST|FileOpener|kurulum ekranı" | head -20 >> emu/guncelleme.txt
# Bildirim merkezi
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/ana" $P; sleep 5
adb shell input tap 1010 200; sleep 3; adb exec-out screencap -p > emu/51-bildirim-merkezi.png
adb shell input keyevent 4; sleep 1; adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/ana" $P; sleep 4; adb shell input tap 972 2290; sleep 3; adb exec-out screencap -p > emu/52-daha.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://analiz/KUT" $P; sleep 8; adb exec-out screencap -p > emu/53-analiz-alt.png
adb logcat -d -s Capacitor/Console:* Capacitor:* chromium:* AndroidRuntime:E > emu/logcat.txt
adb logcat -d | grep -iE "FATAL|crash|Uncaught|TypeError|ReferenceError" | head -80 > emu/hatalar.txt
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://guncellehizli?k=$TEST_TOKEN" $P; sleep 60
adb logcat -d | grep -o 'PUSULA_[A-Z_]* .*' > emu/ozet.txt; adb logcat -d | grep -iE 'Console.*(error|hata|uncaught|exception)' | head -40 > emu/js-hatalar.txt
true
