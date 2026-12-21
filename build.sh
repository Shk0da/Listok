#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_SDK_ROOT:-"$PWD/../toolchain/android-sdk"}
bt="$sdk/build-tools/35.0.0"
android="$sdk/platforms/android-35/android.jar"
out="$PWD/out"
keys="${LISTOK_KEYS:-$PWD/../.signing}"
mkdir -p "$out"/{gen,classes,dex}
find "$out/classes" -type f -name '*.class' -delete
python3 scripts/assets.py
"$bt/aapt2" compile --dir res -o "$out/res.zip"
"$bt/aapt2" link -I "$android" --manifest AndroidManifest.xml -A "$out/bundle" --java "$out/gen" -o "$out/app-raw.apk" "$out/res.zip"
find src "$out/gen" -name '*.java' > "$out/sources"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -g:none -source 8 -target 8 -Xlint:-options -bootclasspath "$bt/core-lambda-stubs.jar:$android" -d "$out/classes" @"$out/sources"
java -m jdk.jartool/sun.tools.jar.Main cf "$out/classes.jar" -C "$out/classes" .
"$bt/d8" --release --min-api 26 --lib "$android" --output "$out/dex" "$out/classes.jar"
(cd "$out/dex" && zip -q -0 ../app-raw.apk classes.dex)
"$bt/zipalign" -f -p 4 "$out/app-raw.apk" "$out/aligned.apk"
if [[ ! -e "$keys/listok.p12" ]]; then
    umask 077
    mkdir -p "$keys"
    openssl rand -hex 25 > "$keys/password"
    keytool -genkeypair -storetype PKCS12 -keystore "$keys/listok.p12" -storepass:file "$keys/password" -alias listok -keyalg RSA -keysize 3072 -validity 13500 -dname "CN=Listok Android"
fi
"$bt/apksigner" sign --ks "$keys/listok.p12" --ks-key-alias listok --ks-pass "file:$keys/password" --out "$out/Listok-1.0.0.apk" "$out/aligned.apk"
"$bt/apksigner" verify --verbose --print-certs "$out/Listok-1.0.0.apk"
"$bt/zipalign" -c -p 4 "$out/Listok-1.0.0.apk"
"$bt/aapt" dump badging "$out/Listok-1.0.0.apk" | head -25
