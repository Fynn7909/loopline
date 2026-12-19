# Autos bauen

`sh lauf.sh sport.py [hoch mittel niedrig]` baut die Stufen nach `public/models/cars/<name>_<stufe>.glb` (je etwa 15 s, ohne Blender; `uv` holt die Python-Pakete selbst). Am Ende jeder Stufe stehen die Dreiecke.

## Dateien
- `kern.py`: Kurven, Freiform-Feld, Netz, Schnitte, runde Kanten, Vereinfachung, Verdeckung, GLB.
- `bau.py`: Klasse `Auto` mit allen Bauteilen, die jedes Auto braucht (Lackteile mit Fugen, Scheiben, Schächte, Leuchten, Innenraum, Cockpit-Rahmen, Ausgabe).
- `rad.py`: Räder, Bremssattel, Lenkrad, Sitz, Fahrer.
- `<auto>_form.py`: nur die Form. `<auto>.py`: nur Ausschnitte, Bemalung und Anbauteile. Autos: `sport`, `muscle`, `rallye`, `formel`.
- `form_vorschau.py`: schnelle Formprüfung ohne Details (Anleitung im Kopf). `_form.glb` danach löschen.
- `vorschau.mjs` / `vorschau.html`: Studiobilder, z. B. `node vorschau.mjs /pfad/bogen.png "auto=sport&q=hoch" '[{"von":[4,1.2,3]},{"auge":1,"fov":74,"f":{"cockpit":true}}]'` (Dev-Server auf 5190 muss laufen).

## Neues Auto anlegen
Maße in Metern, vorn +X, oben +Y, rechts +Z, Fahrbahn y = 0. Gebaut wird die rechte Hälfte (z >= 0).
1. `sport_form.py` nach `<name>_form.py` kopieren und die Kurven ändern: `mitte`, `kamm`, `breit`, `dachlinie`, `kabine_z`, `vorn`, `hinten`. Wichtig ist `form = Form(F)` mit F < 0 im Auto. Alle Übergänge mit `smax`/`smin`/`stufe` bauen, sonst knicken die Spiegelungen.
   Die Form zuerst mit `form_vorschau.py` von Seite, vorn und oben prüfen, dann Details bauen.
2. `sport.py` nach `<name>.py` kopieren. Ausschnitte sind Funktionen `g(p)` mit g < 0 in der Öffnung, meist aus `vieleck([...])`. Den Namen in `Auto('<name>', ...)`, `AUGE`, `LENK`, `RAEDER` und `RADHAUS` anpassen.
3. Reihenfolge in `bau()`: Öffnungen ausschneiden, `lackteile`, Scheiben, Einlässe, Leuchten, `innenraum`, `rahmen`, `fertig`. Die Felgen wählt `fertig(rad=dict(speichen=10, art='einfach', farbe=0x...), sattel=dict(farbe=0x...))`.
4. In `src/cars/index.ts` in `DATEI` eintragen: `<id>: '<name>'`. Mehr Spielcode ist nicht nötig: Auge, Lenkrad, Räder und Anzeigen stehen als `extras` in der GLB.

## Regeln
- Höchstens 12k / 30k / 70k Dreiecke (niedrig / mittel / hoch, Zahl „von außen“). Stellschrauben: `fehler` in `Auto(...)`, dann `je(hoch, mittel, niedrig)` am Bauteil.
- Diese Netznamen erwartet das Spiel: lack, teile, innen, fahrer (nur von außen), glas, rad, sattel, lenkrad, cockpit und spiegel (beide nur im Cockpit).
- `mat(farbe, rau, metall, art, staerke)`: Die Leuchtarten stehen in `src/cars/material.ts`. Lack bekommt kein `mat`, dort steht stattdessen die Normale der glatten Fläche für auslaufende Fugen.
- `rahmen()` ist von außen unsichtbar, seine Dachkante liegt mit Absicht über dem echten Dach. Zielwerte: Dachkante höchstens oberes Achtel, Armaturenbrett höchstens unteres Drittel (bei 74 bis 80 Grad Blickwinkel).
- Bemalung: `a.dekor(g, farbe, fein)` trennt Streifen und Zahlen scharf aus dem Lack (unter dem Klarlack). Ohne `farbe` gilt die Kontrastfarbe, die das Spiel zum Lack wählt. Für Zahlen `ziffern()` und `fein` um 0,06 bis 0,2 nehmen. `g` bekommt z mit Vorzeichen, damit Zahlen links nicht spiegelverkehrt sind.
- Andere Sitzhöhe oder Lage: `ab=(dx, dy)` in `innenraum()` und `rahmen()`. Eigenes Armaturenbrett: `armatur=` (siehe `armatur_rund`, `armatur_rallye`). Überrollkäfig: `kaefig=` in `rahmen()`.
- `a.huelle` sind Anbauteile der rechten Hälfte, die im Cockpit verschwinden. `a.extras`: `anzeige` ('rund', 'rallye', 'formel'), `schirmAmLenkrad`, `offen`, `kegelBreite`.
- Offene Autos wie der Formel-Rennwagen nutzen `innenraum()` und `rahmen()` nicht, siehe `wanne_innen` und `cockpit_offen` in `formel.py`. Die Netze `cockpit`, `spiegel` und `glas` müssen trotzdem existieren; `spiegel` hat je Spiegel eine einheitliche Normale.
- Die GLB sind mit KHR_meshopt_compression gepackt, der Lader braucht `setMeshoptDecoder`.
