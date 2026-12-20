#!/bin/bash
# Erzeugt alle Klangdateien mit earshot und wandelt sie in kleine mp3 um (public/audio).
# Aufruf: tools/audio/make-assets.sh   (braucht earshot und ffmpeg, rendert ein paar Minuten)
set -e
cd "$(dirname "$0")"
W=${TMPDIR:-/tmp}/loopline-audio-work; mkdir -p "$W"; OUT=../../public/audio; mkdir -p "$OUT"
earshot make --spec fx.json -o "$W/fx" --format wav
earshot make --recipe crash.json -o "$W/fx/crash.wav"
for i in 1 2 3 4; do earshot make --recipe clack.json --seed $i -o "$W/fx/clack_$i.wav"; done
earshot make --set ui --theme felt -o "$W/ui" --format wav
enc() { # in out dauer(s, 0=ganz) fade bitrate
  local t=(); [ "$3" != 0 ] && t=(-t "$3" -af "afade=t=out:st=$(awk "BEGIN{print $3-$4}"):d=$4")
  ffmpeg -v error -y -i "$1" -ac 1 -ar 44100 "${t[@]}" -codec:a libmp3lame -b:a "$5" "$OUT/$2.mp3"
}
for f in bump land respawn squeal lane takeoff crash fanfare crow; do enc "$W/fx/$f.wav" $f 0 0 96k; done
for i in 1 2 3 4; do enc "$W/fx/clack_$i.wav" clack_$i 0 0 96k; done
for i in 1 2 3; do enc "$W/fx/robin_$i.wav" robin_$i 0 0 80k; done
for f in amb_fire amb_clock amb_murmur amb_waves amb_wind; do enc "$W/fx/$f.wav" $f 0 0 64k; done
enc "$W/fx/cheer.wav" cheer 0 0 64k
for n in c2 c3 c4 c5; do enc "$W/fx/note_$n.wav" note_$n 0 0 96k; done
# Menütöne (Filzklavier-Familie), lange Ausklänge gekürzt
enc "$W/ui/tap.wav" ui_tap 0 0 96k
enc "$W/ui/back.wav" ui_back 0 0 96k
enc "$W/ui/toggle_on.wav" ui_ready 0 0 96k
enc "$W/ui/notify.wav" ui_join 1.1 0.5 96k
enc "$W/ui/receive.wav" ui_leave 1.0 0.5 96k
enc "$W/ui/complete.wav" ui_start 1.5 0.7 96k
enc "$W/ui/error.wav" ui_error 0 0 96k
enc "$W/ui/toggle_off.wav" ui_toggle 0 0 96k
# Rennen: Runde
enc "$W/ui/success.wav" lap 1.4 0.6 96k
# Chaos-Modus: Items
for f in kiste schubs rakete bumm oel schild block magnet geist haft; do enc "$W/fx/i_$f.wav" i_$f 0 0 80k; done
enc "$W/fx/i_turbo.wav" i_turbo 1.2 0.6 80k
enc "$W/fx/i_blitz.wav" i_blitz 2.4 1.4 80k
du -sh "$OUT"
