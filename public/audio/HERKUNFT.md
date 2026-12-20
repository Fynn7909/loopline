# Herkunft und Lizenz der Klänge

Alle Dateien in diesem Ordner hat `tools/audio/make-assets.sh` mit dem Programm **earshot** erzeugt und mit ffmpeg
(mono, mp3, 64–96 kbit/s) umgewandelt. earshot rechnet jeden Klang beim Anfordern neu; die „gelernten“ Entwürfe
(Aufprall, Würfelrollen, Uhr, Feuer, Brandung, Wind, Rotkehlchen, Krähe, Jubel, Kantinen-Gemurmel, Reifenquietschen,
Klavier-Einzeltöne) sind neue Aufnahmen auf Grundlage von gemeinfreien (Public-Domain-)Aufnahmen, keine Fremddateien.
Laut earshot sind alle Ergebnisse frei nutzbar, auch kommerziell, ohne Namensnennung. Es wurde nichts heruntergeladen
und kein kostenpflichtiger Dienst benutzt.

| Datei | earshot-Entwurf |
|---|---|
| ui_tap, ui_back, ui_ready, ui_join, ui_leave, ui_start, ui_error, ui_toggle, lap | `ui`-Satz mit Thema „felt“ (Filzklavier): tap/tone, back/step, toggle/up, notify/pair, receive/drop, success/triad, error/fall, toggle/down, success/rise (die langen Ausklänge gekürzt) |
| bump, land, respawn, lane, takeoff, squeal | knock/plastic, thump/soft, tick/wood, flick/thin, whoosh/fast, tyres/screech |
| clack_1…4 | eigenes Rezept `tools/audio/clack.json` (knock/plastic gekürzt + thump/soft) |
| crash | eigenes Rezept `tools/audio/crash.json` (knock/plastic, dice/roll, land/heavy) |
| fanfare, cheer | win/fanfare, crowd/cheer |
| amb_fire, amb_clock, amb_murmur, amb_waves, amb_wind | fire/small, clock/ticktock, cafe/busy, waves/sand, wind/open |
| robin_1…3, crow | chirp/robin, crow/caw (die „Möwen“ am Küstenring sind die Krähe, höher abgespielt: earshot hat keine Möwe) |
| i_kiste, i_turbo, i_schubs, i_rakete, i_bumm, i_oel, i_schild, i_block, i_magnet, i_blitz, i_geist, i_haft | gem/sparkle, fire/whoosh, jump/spring, pass/air, explosion/small, splash/small, heal/glow, shield/block, magic/cast, thunder/crack, teleport/out, power_up/rise |
| note_c2…c5 | note/felt_piano in vier Tonhöhen; daraus rechnet der Browser die Menümusik |

Nicht als Datei vorhanden, im Code erzeugt: Motor (Oszillatoren), Rollrauschen, Funken, Ampeltöne, Quietsch-Tonanteil.
Die Menümusik ist eine eigene Komposition (`src/audio/music.ts`), die beim ersten Laden einmal offline gerechnet wird.
