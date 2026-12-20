# Loopline

Slotcar-Rennen mit Loopings für 2 bis 4 Freunde, direkt im Browser.

**Spielen:** https://fynn7909.github.io/loopline/

Einer erstellt einen Raum, die anderen treten mit dem Code bei. Freie Plätze füllen Bots, man kann also auch allein fahren. Läuft mit Tastatur, Controller und Touch.

- **Rennen:** Kinderzimmer, Wohnzimmer bei Nacht und Küstenring. Ohne Items.
- **Chaos:** Zuckerland, Vulkaninsel und Weltraum. Mit zehn Items (Leertaste oder E, Controller A oder RB) und Fallen auf der Bahn.
- **Grand Prix:** alle Strecken eines Modus nacheinander, mit Punkten und Pokal.
- **Garage:** vier Autos mit eigenen Stärken. Lacke, Felgen und Aufkleber schaltet man im Rennen frei, sie sind reine Optik.

## Online-Spiel

- **GitHub Pages:** Der Browser des Gastgebers rechnet das Rennen, die anderen verbinden sich über WebRTC (PeerJS) direkt mit ihm. Schließt der Gastgeber das Spiel, ist der Raum zu Ende.
- **Eigener Server:** `npm run build` und `npm start`, dann läuft alles auf http://localhost:8791. Hier bleibt der Raum offen, auch wenn der Gastgeber geht.

## Entwickeln

Node 24 oder neuer.

    npm install
    npm run dev     # Spiel und Server auf http://localhost:5190
    npm test

Gebaut mit Three.js, TypeScript und Vite. Herkunft der Klänge: [public/audio/HERKUNFT.md](public/audio/HERKUNFT.md).
