#!/bin/sh
# Alle Streckenkarten nebeneinander als ein Bild. Aufruf: tools/karten.sh <ziel.png> <strecke> …
ziel=$1; shift; t=$(mktemp -d); n=0
for i in "$@"; do n=$((n+1)); node tools/trackmap.ts "$i" "$t/$n.svg" && magick "$t/$n.svg" -resize x800 "$t/$n.png"; done
magick "$t"/*.png +append "$ziel"; rm -r "$t"
