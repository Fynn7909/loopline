import type { CarId } from '../../shared/protocol.ts';
export const AUTO_NAMEN: Record<CarId, string> = { sport: 'Sportwagen', muscle: 'Muscle-Car', rallye: 'Rallye', formel: 'Formel' };
/** Ein Satz zum Charakter, passend zu AUTOS in shared/config.ts. */
export const AUTO_SATZ: Record<CarId, string> = {
  sport: 'Kann alles gut und hat keine Schwäche.', muscle: 'Geht ab wie nichts. Vor Kurven früh bremsen!',
  rallye: 'Klebt in der Kurve und kommt schnell weg.', formel: 'Bremst am besten, braucht aber Anlauf.',
};
