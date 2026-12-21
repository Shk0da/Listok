#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
release="Listok-1.0.0"
apk="out/$release.apk"
if [[ ! -s "$apk" ]]; then bash build.sh; fi
mkdir -p out/dist
cp "$apk" INSTALL.txt out/dist/
(
  cd out/dist
  sha256sum "$release.apk" > APK-SHA256.txt
  rm -f "../$release.zip"
  zip -q -X "../$release.zip" "$release.apk" INSTALL.txt APK-SHA256.txt
  cd ..
  sha256sum "$release.apk" "$release.zip" > SHA256SUMS.txt
  sha256sum -c SHA256SUMS.txt
  unzip -tq "$release.zip"
)
