import type { LichtPlan } from '../typen.ts';
import { studio } from './studio.ts';
/**
 * Neue Strecke: hier im Ordner eine Datei `<strecken-id>.ts` anlegen, die ein `LichtPlan`-Objekt exportiert (als `licht` oder unter
 * der Strecken-ID). Sie wird von selbst gefunden, nirgends eintragen. Strecken ohne Datei bekommen das Studiolicht.
 */
const DATEIEN = import.meta.glob<Record<string, LichtPlan>>(['./*.ts', '!./index.ts'], { eager: true });
export const lichtPlan = (id: string): LichtPlan => { const m = DATEIEN[`./${id}.ts`]; return m?.[id] ?? m?.licht ?? studio; };
