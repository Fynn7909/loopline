/**
 * Alle Werte fürs Fahrgefühl. Einheit: 1 = 1 Meter im Maßstab des Autos, Zeit in Sekunden.
 * Server und Browser benutzen dieselbe Datei, sonst rechnen sie verschieden.
 */
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const DRIVE = {
  gravity: 24,

  // Antrieb
  topSpeed: 64,
  engineAccel: 25,        // Anzug aus dem Stand
  coastDecel: 5,          // vom Gas gehen
  coastDrag: 0.16,        // zusätzlich, steigt mit dem Tempo
  brakeDecel: 44,

  // Haftung
  grip: 1.0,              // Reibwert auf der Bahn
  magnet: 11,             // Magnet im Boden: Grundhaftung, unabhängig vom Tempo
  throttleLoad: 0.05,     // Gas in der Kurve belastet das Heck zusätzlich
  warnLoad: 0.78,         // ab hier quietscht es
  riskGain: 2.2,          // wie schnell sich der Abflug bei Überlast aufbaut
  riskBase: 0.5,          // Mindestaufbau, sobald die Grenze überschritten ist
  riskRecover: 1.6,       // wie schnell sich das Auto wieder fängt
  slideScrub: 9,          // Tempoverlust durch Rutschen

  // Heck
  maxSlipAngle: 0.5,
  slipResponse: 8,

  // Looping und Kuppen
  loopMinNormal: -5,      // so viel hält der Magnet kopfüber
  loopStallSpeed: 5,
  loopEngine: 0.3,        // Motor schafft es im Looping nicht allein hoch, Schwung muss mitgebracht werden

  // Sprung
  landTolerance: 1.3,     // so tief darf man unter der Kante ankommen
  landSpeedKeep: 0.97,

  // Spurwechsel
  laneChangeTime: 0.36,
  laneChangeMinSpeed: 6,
  laneBuffer: 0.22,       // zu früh gedrückt zählt noch so lange
  laneBlockAhead: 5.4,    // Platz, der neben dem Auto frei sein muss
  laneBlockBehind: 5.0,
  laneMaxCurvature: 1 / 44,

  // Auffahren
  carLength: 4.4,
  bumpRestitution: 0.35,
  bumpMaxPush: 3.2,       // stärker schiebt ein Stoß niemanden an
  bumpGuard: 0.7,         // so lange nach einem Stoß ist man vor Abflug geschützt
  bumpGuardMaxLoad: 1.22, // der Schutz gilt nur, wenn man nicht selbst viel zu schnell war

  // Windschatten
  draftRange: 24,
  draftAccel: 5,
  draftTopSpeed: 3,

  // Abflug
  respawnTime: 2,
  ghostTime: 1.4,         // nach dem Aufstellen kurz ohne Zusammenstöße

  // Frühstart
  falseStartPenalty: 1.2,
} as const;

export const TRACK = {
  lanes: 4,
  laneSpacing: 3,
  halfWidth: 7,
  ds: 0.5,
} as const;

export const laneOffset = (lane: number): number => (lane - (TRACK.lanes - 1) / 2) * TRACK.laneSpacing;

/** Angezeigte km/h pro Einheit/s. */
export const KMH = 3.6;
