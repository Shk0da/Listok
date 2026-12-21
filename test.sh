#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
mkdir -p out/unit
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d out/unit src/ru/listok/daily/Plan.java tests/PlanTest.java
java -cp out/unit ru.listok.daily.PlanTest
python3 tests/sql.py
node --check assets/app.js
node tests/events.cjs
