#!/bin/bash
# Rennen mit 4 Fenstern gegen eine feste, gebaute Kopie auf Port 8799 (Änderungen am Code stören nicht).
# tools/festtest.sh <bildordner> <strecke> [spieler]
cd "$(dirname "$0")/.." || exit 1
npx vite build --logLevel warn || exit 1
PORT=8799 node server/index.ts & P=$!; trap 'kill $P' EXIT; sleep 1
URL_=http://127.0.0.1:8799 timeout 330 node tools/multi.mjs "$1" "${3:-4}" "$2"
