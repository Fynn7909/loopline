/** Licht, Nachbearbeitung und Fahr-Effekte. Neue Strecke: nur eine Datei <strecken-id>.ts in licht/strecken/ anlegen. */
import { filmEinbauen } from './bild/farbe.ts';
import { kernEinbauen } from './licht/kern.ts';

// Muss laufen, bevor three das erste Material übersetzt.
kernEinbauen(); filmEinbauen();

export { createLighting } from './licht/aufbau.ts';
export { createPipeline } from './bild/pipeline.ts';
export { createFx } from './effekte/index.ts';
