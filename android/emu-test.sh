#!/bin/bash
# Emülatör denemesi: kur, örnek veriyle aç, verileri güncelle, ana sayfaları fotoğrafla, konsol hatalarını topla
set -x
P=com.metinerez.yatirimpusulasi; mkdir -p emu
adb install -r YatirimPusulasi.apk || exit 1
adb shell pm grant $P android.permission.POST_NOTIFICATIONS || true
adb logcat -c
adb shell am start -n $P/.MainActivity; sleep 25
adb exec-out screencap -p > emu/01-bos.png
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://ornek" $P; sleep 25
adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://guncelle" $P
for i in $(seq 1 30); do sleep 20; adb exec-out screencap -p > emu/02-guncelleniyor.png; done
adb exec-out screencap -p > emu/03-ana.png
for v in fonlar hisseler emtia kripto plan makro dolayli; do adb shell am start -a android.intent.action.VIEW -d "yatirimpusulasi://git/$v" $P; sleep 8; adb exec-out screencap -p > emu/10-$v.png; done
adb shell input swipe 500 1500 500 400 300; sleep 2; adb exec-out screencap -p > emu/11-dolayli-asagi.png
adb logcat -d -s Capacitor/Console:* Capacitor:* chromium:* AndroidRuntime:E > emu/logcat.txt
adb logcat -d | grep -iE "FATAL|crash|Uncaught|TypeError|ReferenceError" | head -80 > emu/hatalar.txt
adb logcat -d | grep -o 'PUSULA_[A-Z_]* .*' > emu/ozet.txt; adb logcat -d | grep -iE 'Console.*(error|hata|uncaught|exception)' | head -40 > emu/js-hatalar.txt
true
