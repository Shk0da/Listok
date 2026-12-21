#!/usr/bin/env bash
# Create an isolated demo build. Only the demo package is installed on the selected test device.
set -eu
cd "$(dirname "$0")/.."
sdk=${ANDROID_SDK_ROOT:-"$PWD/../toolchain/android-sdk"}
export ANDROID_SDK_ROOT="$sdk"
adb="${ADB:-$sdk/platform-tools/adb}"
if [[ ${1:-} != --build-only ]]; then "$adb" get-state; fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -r AndroidManifest.xml res src scripts assets build.sh "$work"
# Separate ID and separate key. The demo has no Android notification or alarm receiver.
python3 - "$work" <<'PY'
from pathlib import Path
import sys,re
p=Path(sys.argv[1])
old='ru.listok.daily'
for f in (p/'src').rglob('*.java'):
    f.write_text(f.read_text().replace('package '+old+';', 'package '+old+'.demo;'))
m=p/'AndroidManifest.xml'
s=m.read_text().replace('package="'+old+'"','package="'+old+'.demo"')
s=re.sub(r'<receiver.*?</receiver>','',s,flags=re.S)
s=re.sub(r'<uses-permission [^>]+/>','',s)
m.write_text(s.replace('android:label="Листок"', 'android:label="Листок (демо)"'))
a=p/'src/ru/listok/daily/MainActivity.java'
s=a.read_text()
s=s.replace('store = Store.get(this);','''store = Store.get(this);
        String tab = getIntent().getStringExtra("screen");
        String screen = ("settings".equals(tab) || "archive".equals(tab)) ? tab : "today";
        android.database.sqlite.SQLiteDatabase demo = store.getWritableDatabase();
        demo.execSQL("DELETE FROM task");
        String[] sample = {"Купить кофе и молоко", "Забрать заказ", "Позвонить родителям", "Полить цветы", "Прочитать главу книги", "Сходить за продуктами", "Разобрать почту", "Поменять масло", "Купить билеты в театр", "Заказать книги"};
        for(int i=0;i<sample.length;i++) {
            String day=i<5?(i==1||i==3?java.time.LocalDate.now().toString():null):java.time.LocalDate.now().minusDays(i<8?1:2).toString();
            demo.execSQL("INSERT INTO task(title,completed) VALUES (?,?)", new Object[]{sample[i],day});
        }
        store.prefs.edit().putInt("minute",510).putInt("days",31).putBoolean("enabled",false).commit();''')
s=s.replace('if (HOME.equals(url)) refresh();','''if (HOME.equals(url)) js("document.querySelector('[data-tab="+screen+"]').click()");''')
a.write_text(s)
PY
export LISTOK_KEYS="$PWD/out/demo-keys"
bash "$work/build.sh"
if [[ ${1:-} == --build-only ]]; then echo "Demo APK verified"; exit 0; fi
"$adb" install --no-incremental -r "$work/out/Listok-1.0.0.apk"
mkdir -p docs/screens
for view in today archive settings; do
    "$adb" shell am start -W -S -n ru.listok.daily.demo/.MainActivity --es screen "$view"
    sleep 7
  for attempt in 1 2 3 4; do
    focus=$("$adb" shell dumpsys window | grep 'mCurrentFocus=' | head -1)
    echo "$focus"
    if [[ "$focus" == *"ru.listok.daily.demo/"* ]]; then break; fi
    if [[ -n "${GITHUB_ACTIONS:-}" && "$focus" == *"Application Not Responding: com."* ]]; then
      "$adb" shell input keyevent KEYCODE_BACK
    fi
    sleep 3
  done
  [[ "$focus" == *"ru.listok.daily.demo/"* ]] || { echo 'Demo is not in focus'; exit 1; }
  if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
    "$adb" shell uiautomator dump /sdcard/listok.xml >/dev/null || true
    "$adb" exec-out cat /sdcard/listok.xml | grep -oE 'text="[^"]+"' | cut -c1-150 | head -25 || true
  fi
  "$adb" shell dumpsys window | grep 'mCurrentFocus=.*ru.listok.daily.demo/'
    "$adb" exec-out screencap -p > "$work/$view.png"
    test -s "$work/$view.png"
    cp "$work/$view.png" "docs/screens/$view.png"
done
"$adb" shell am force-stop ru.listok.daily.demo
echo "PNG images saved in docs/screens."
