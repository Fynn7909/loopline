import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stufeAus, Tempo } from '../src/tempo.ts';
/** Bildzeit hängt an der Auflösung; Monitor mit 60 Hz. */
function lauf(sek: number, ms: (s: number, t: number) => number, t = new Tempo()) { t.start(); let z = 0, w = 0; while (z < sek) { const d = Math.max(1 / 60, ms(t.scale, z) / 1000); z += d; if (t.bild(d)) w++; } return { t, w }; }
test('schnelle Karte: Auflösung bleibt voll', () => { const { t, w } = lauf(120, () => 6); assert.equal(t.scale, 1); assert.equal(w, 0); });
test('etwas zu langsam: Auflösung sinkt und pendelt nicht dauernd', () => { const { t, w } = lauf(180, s => 24 * s * s); assert.ok(t.scale < 1 && 24 * t.scale ** 2 < 19.3); assert.ok(w < 14, `${w} Wechsel`); assert.equal(t.zuSchwer, false); });
test('kurze Last: Auflösung kommt zurück', () => { const { t } = lauf(120, (s, z) => (z < 20 ? 24 * s * s : 8)); assert.equal(t.scale, 1); });
test('Prozessor am Limit: Bild bleibt scharf, nächstes Rennen leichter', () => { const { t } = lauf(60, () => 26); assert.equal(t.scale, 1); assert.equal(t.zuSchwer, true); });
test('Energiesparmodus mit 30 Bildern: nichts ändern', () => { const { t } = lauf(60, () => 1000 / 30); assert.equal(t.scale, 1); assert.equal(t.zuSchwer, false); });
test('viel zu schwer: eine Stufe tiefer', () => { const { t } = lauf(60, s => 80 * s * s); assert.equal(t.scale, 0.6); assert.equal(t.zuSchwer, true); });
test('Stufenwahl', () => { assert.equal(stufeAus(3, false), 'hoch'); assert.equal(stufeAus(3, true), 'mittel'); assert.equal(stufeAus(9, false), 'mittel'); assert.equal(stufeAus(30, false), 'niedrig'); });
