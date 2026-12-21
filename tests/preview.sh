#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p out/preview
cp -r assets/* out/preview/
cp tests/{mock.js,preview.html} out/preview/
sed -i '/src="app.js"/i <script src="mock.js"></script>' out/preview/index.html
cd out/preview
python3 -m http.server 8712 --bind 127.0.0.1
