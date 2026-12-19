import type { CarId } from '../../shared/protocol.ts';
import type { CreateCar } from '../contracts.ts';
import { bauAuto } from './modell.ts';

/** Welche Datei zu welchem Auto gehört (public/models/cars/<name>_<stufe>.glb). Fehlt ein Eintrag, fährt der Sportwagen. */
const DATEI: Partial<Record<CarId, string>> = { sport: 'sport', muscle: 'muscle', rallye: 'rallye', formel: 'formel' };
export const createCar: CreateCar = (id, color, quality) => bauAuto(DATEI[id] ?? 'sport', color, quality);
