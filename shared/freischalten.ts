/** Was man in der Garage freischalten kann. Reine Optik, kein Vorteil im Rennen. Nummern stehen im Netzprotokoll: nur hinten anfügen. */
export interface Stand { rennen: number; siege: number; podest: number; chaosSiege: number; treffer: number; cups: number; /** Beste Runde je Strecke in Sekunden. */ beste: Record<string, number> }
export const leererStand = (): Stand => ({ rennen: 0, siege: 0, podest: 0, chaosSiege: 0, treffer: 0, cups: 0, beste: {} });
export type Zaehler = Exclude<keyof Stand, 'beste'> | 'strecken';
export interface Teil { id: string; name: string; /** fehlt = von Anfang an da */ braucht?: { was: Zaehler; n: number } }
export type Art = 'lack' | 'felge' | 'aufkleber';
export const TEILE: Record<Art, Teil[]> = {
  lack: [
    { id: 'glanz', name: 'Glanzlack' },
    { id: 'matt', name: 'Matt', braucht: { was: 'rennen', n: 1 } },
    { id: 'metallic', name: 'Metallic', braucht: { was: 'siege', n: 1 } },
    { id: 'perle', name: 'Perleffekt', braucht: { was: 'siege', n: 5 } },
    { id: 'chrom', name: 'Chrom', braucht: { was: 'cups', n: 1 } },
    { id: 'gold', name: 'Gold', braucht: { was: 'siege', n: 20 } },
  ],
  felge: [
    { id: 'serie', name: 'Serie' },
    { id: 'schwarz', name: 'Schwarz', braucht: { was: 'rennen', n: 3 } },
    { id: 'farbig', name: 'In Wagenfarbe', braucht: { was: 'podest', n: 5 } },
    { id: 'kupfer', name: 'Kupfer', braucht: { was: 'strecken', n: 3 } },
    { id: 'leucht', name: 'Leuchtring', braucht: { was: 'chaosSiege', n: 3 } },
  ],
  aufkleber: [
    { id: 'ohne', name: 'Ohne' },
    { id: 'streifen', name: 'Rennstreifen', braucht: { was: 'rennen', n: 2 } },
    { id: 'karo', name: 'Zielflagge', braucht: { was: 'siege', n: 3 } },
    { id: 'flammen', name: 'Flammen', braucht: { was: 'chaosSiege', n: 1 } },
    { id: 'blitz', name: 'Blitze', braucht: { was: 'treffer', n: 25 } },
    { id: 'sterne', name: 'Sterne', braucht: { was: 'strecken', n: 6 } },
  ],
};
const WORTE: Record<Zaehler, [string, string]> = {
  rennen: ['Fahr 1 Rennen', 'Fahr # Rennen'], siege: ['Gewinne 1 Rennen', 'Gewinne # Rennen'], podest: ['Komm 1-mal unter die ersten drei', 'Komm #-mal unter die ersten drei'],
  chaosSiege: ['Gewinne 1 Chaos-Rennen', 'Gewinne # Chaos-Rennen'], treffer: ['Triff 1 Gegner mit Items', 'Triff # Gegner mit Items'], cups: ['Gewinne 1 Grand Prix', 'Gewinne # Grand Prix'],
  strecken: ['Beende eine Runde auf 1 Strecke', 'Beende eine Runde auf # verschiedenen Strecken'],
};
export const wert = (s: Stand, was: Zaehler): number => (was === 'strecken' ? Object.keys(s.beste).length : s[was]);
export const frei = (s: Stand, t: Teil): boolean => !t.braucht || wert(s, t.braucht.was) >= t.braucht.n;
/** „Gewinne 5 Rennen (2 von 5)“ */
export const bedingung = (s: Stand, t: Teil): string => (t.braucht ? `${WORTE[t.braucht.was][t.braucht.n === 1 ? 0 : 1].replace('#', String(t.braucht.n))} (${Math.min(t.braucht.n, wert(s, t.braucht.was))} von ${t.braucht.n})` : '');
/** Was durch den neuen Stand dazugekommen ist. */
export const neuFrei = (alt: Stand, neu: Stand): { art: Art; nr: number; teil: Teil }[] => (Object.keys(TEILE) as Art[]).flatMap(art => TEILE[art].flatMap((teil, nr) => (!frei(alt, teil) && frei(neu, teil) ? [{ art, nr, teil }] : [])));
