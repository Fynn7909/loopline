# Loopline

Slotcar-Rennen mit Loopings für 2 bis 4 Freunde, direkt im Browser.

**Spielen:** https://fynn7909.github.io/loopline/

Drei Strecken (Kinderzimmer, Wohnzimmer, Küstenring) und vier Autos. Einer erstellt einen Raum, die anderen treten mit dem Code bei. Läuft mit Tastatur, Controller und Touch.

## Online-Spiel

- **GitHub Pages:** Der Browser des Gastgebers rechnet das Rennen, die anderen verbinden sich über WebRTC (PeerJS) direkt mit ihm. Schließt der Gastgeber das Spiel, ist der Raum zu Ende.
- **Eigener Server:** `npm run build` und `npm start`, dann läuft alles auf http://localhost:8791. Hier bleibt der Raum offen, auch wenn der Gastgeber geht.

## Entwickeln

Node 24 oder neuer.

    npm install
    npm run dev     # Spiel und Server auf http://localhost:5190
    npm test

Gebaut mit Three.js, TypeScript und Vite. Herkunft der Klänge: [public/audio/HERKUNFT.md](public/audio/HERKUNFT.md).
