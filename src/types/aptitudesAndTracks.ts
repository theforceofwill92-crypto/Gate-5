/**
 * Turf & Track Commissioner — Letter-Grade Aptitude Matrix & Distance Formatting
 * Modeled on classic Japanese racing aptitude charts (S through G).
 * Pure TypeScript definitions and deterministic helpers with zero React dependencies.
 */

import type { TravelRegion } from './expansion';

export type AptitudeGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type AptitudeSurfaceKey = 'TURF' | 'DIRT' | 'SYNTHETIC';

export type DistanceBand = 'SPRINT' | 'MILE' | 'INTERMEDIATE' | 'LONG';

export type AptitudeStyleKey =
  | 'FRONT_RUNNER'
  | 'STALKER'
  | 'CLOSER'
  | 'DEEP_CLOSER';

export type AptitudeDisciplineKey =
  | 'FLAT_TURF'
  | 'FLAT_DIRT'
  | 'STEEPLECHASE'
  | 'HARNESS'
  | 'QUARTER_HORSE';

export interface HorseAptitudes {
  surfaceGrades: Record<AptitudeSurfaceKey, AptitudeGrade>;
  distanceGrades: Record<DistanceBand, AptitudeGrade>;
  styleGrades: Record<AptitudeStyleKey, AptitudeGrade>;
  disciplineGrades: Record<AptitudeDisciplineKey, AptitudeGrade>;
}

export interface GlobalTrackCatalogEntry {
  id: string;
  name: string;
  city: string;
  country: string;
  homeRegion: TravelRegion;
  discipline: AptitudeDisciplineKey;
  surface: AptitudeSurfaceKey | 'LIMESTONE';
  defaultGoing: 'FIRM' | 'GOOD' | 'SOFT' | 'HEAVY' | 'FAST' | 'MUDDY' | 'SLOPPY';
  defaultWeather:
    | 'CLEAR'
    | 'PARTLY_CLOUDY'
    | 'OVERCAST'
    | 'LIGHT_RAIN'
    | 'HEAVY_RAIN'
    | 'MIST';
  prestige: 1 | 2 | 3 | 4 | 5;
  pursePool: number;
  maintenanceBudget: number;
  distancePresetsFurlongs: number[];
  direction: 'LEFT' | 'RIGHT' | 'STRAIGHT';
  geometryNote: string;
}

export const APTITUDE_GRADE_ORDER: readonly AptitudeGrade[] = [
  'S',
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
] as const;

/** Canonical letter-grade scaling curve matching classic aptitude charts. */
export const APTITUDE_GRADE_MULTIPLIER: Record<AptitudeGrade, number> = {
  S: 1.06,
  A: 1.0,
  B: 0.94,
  C: 0.87,
  D: 0.8,
  E: 0.72,
  F: 0.64,
  G: 0.56,
};

export const DISTANCE_BAND_LABELS: Record<DistanceBand, string> = {
  SPRINT: 'Sprint',
  MILE: 'Mile',
  INTERMEDIATE: 'Interm.',
  LONG: 'Long',
};

export const DISTANCE_BAND_RANGES: Record<DistanceBand, string> = {
  SPRINT: '<7f / QH',
  MILE: '7f–9.5f',
  INTERMEDIATE: '10f–11.5f',
  LONG: '12f–34f',
};

export const APTITUDE_SURFACE_LABELS: Record<AptitudeSurfaceKey, string> = {
  TURF: 'Turf',
  DIRT: 'Dirt',
  SYNTHETIC: 'Synth',
};

const VALID_GRADES = new Set<string>(APTITUDE_GRADE_ORDER);

function isAptitudeGrade(value: unknown): value is AptitudeGrade {
  return typeof value === 'string' && VALID_GRADES.has(value);
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shiftGrade(base: AptitudeGrade, delta: number): AptitudeGrade {
  const idx = APTITUDE_GRADE_ORDER.indexOf(base);
  const clamped = Math.max(0, Math.min(APTITUDE_GRADE_ORDER.length - 1, idx + delta));
  return APTITUDE_GRADE_ORDER[clamped];
}

/** Returns the exact scaling multiplier for a letter grade (S: 1.06 .. G: 0.56). */
export function getAptitudeMultiplier(grade: AptitudeGrade): number {
  return APTITUDE_GRADE_MULTIPLIER[grade];
}

/** Classifies a race distance into SPRINT / MILE / INTERMEDIATE / LONG. */
export function getDistanceBand(
  distanceFurlongs: number,
  discipline?: AptitudeDisciplineKey
): DistanceBand {
  if (discipline === 'QUARTER_HORSE' || distanceFurlongs < 7) {
    return 'SPRINT';
  }
  if (distanceFurlongs <= 9.5) {
    return 'MILE';
  }
  if (distanceFurlongs <= 11.5) {
    return 'INTERMEDIATE';
  }
  return 'LONG';
}

/** Maps track SurfaceType to the aptitude matrix surface key (LIMESTONE -> DIRT). */
export function mapSurfaceToAptitudeKey(
  surface: AptitudeSurfaceKey | 'LIMESTONE'
): AptitudeSurfaceKey {
  return surface === 'LIMESTONE' ? 'DIRT' : surface;
}

/**
 * Formats race distances with discipline-authentic units:
 *   - Quarter Horse: furlongs + yards (e.g., `2.0f (440 yd)`, `1.5f (330 yd)`)
 *   - Steeplechase: furlongs + miles/furlongs (e.g., `34f / 4m 2f`)
 *   - Flat & Harness: clean furlongs with optional mile equivalent (e.g., `10f · 1m 2f`)
 */
export function formatRaceDistanceLabel(
  distanceFurlongs: number,
  discipline: AptitudeDisciplineKey
): string {
  const safeF = Number.isFinite(distanceFurlongs) && distanceFurlongs > 0 ? distanceFurlongs : 8;
  const fText = Number.isInteger(safeF) ? `${safeF}` : `${Math.round(safeF * 100) / 100}`;

  if (discipline === 'QUARTER_HORSE') {
    const fixed = Number.isInteger(safeF) ? safeF.toFixed(1) : fText;
    const yards =
      Math.abs(safeF - 1.59) < 0.02
        ? 350
        : Math.abs(safeF - 1.75) < 0.02
          ? 385
          : Math.round(safeF * 220);
    return `${fixed}f (${yards} yd)`;
  }

  if (discipline === 'STEEPLECHASE') {
    const wholeMiles = Math.floor(safeF / 8);
    const remF = Math.round((safeF - wholeMiles * 8) * 10) / 10;
    const remText = remF > 0 ? ` ${remF}f` : '';
    return `${fText}f / ${wholeMiles}m${remText}`;
  }

  if (safeF >= 8) {
    const wholeMiles = Math.floor(safeF / 8);
    const remF = Math.round((safeF - wholeMiles * 8) * 10) / 10;
    const remText = remF > 0 ? ` ${remF}f` : '';
    return `${fText}f (${wholeMiles}m${remText})`;
  }

  return `${fText}f`;
}

/** Compact distance tag for tight preset chips inside venue cards. */
export function formatPresetChipLabel(
  distanceFurlongs: number,
  discipline: AptitudeDisciplineKey
): string {
  const safeF = Number.isFinite(distanceFurlongs) && distanceFurlongs > 0 ? distanceFurlongs : 8;
  const fText = Number.isInteger(safeF) ? `${safeF}` : `${Math.round(safeF * 100) / 100}`;

  if (discipline === 'QUARTER_HORSE') {
    const fixed = Number.isInteger(safeF) ? safeF.toFixed(1) : fText;
    const yards =
      Math.abs(safeF - 1.59) < 0.02
        ? 350
        : Math.abs(safeF - 1.75) < 0.02
          ? 385
          : Math.round(safeF * 220);
    return `${fixed}f (${yards} yd)`;
  }
  if (discipline === 'STEEPLECHASE') {
    const wholeMiles = Math.floor(safeF / 8);
    const remF = Math.round((safeF - wholeMiles * 8) * 10) / 10;
    return `${fText}f/${wholeMiles}m${remF > 0 ? `${remF}f` : ''}`;
  }
  return `${fText}f`;
}

export interface AptitudeDerivationInput {
  id: string;
  discipline: AptitudeDisciplineKey;
  preferredSurface: AptitudeSurfaceKey | 'LIMESTONE';
  optimalDistanceFurlongs: number;
  runningStyle: AptitudeStyleKey;
  stats: {
    speed: number;
    stamina: number;
    acceleration: number;
    jumpingOrGait: number;
    heart: number;
  };
}

/**
 * Generates deterministic, realistic S–G letter grades for any horse based on its
 * primary discipline, preferred surface, optimal distance, running style, and ratings.
 * Guarantees consistent results on new games and older-save migrations alike.
 */
export function deriveDeterministicAptitudes(
  input: AptitudeDerivationInput
): HorseAptitudes {
  const h = hashSeed(`${input.id}_${input.discipline}_${input.runningStyle}`);
  const roll = (offset: number): number => ((h >>> (offset * 3)) & 0x7);

  // 1. Surface grades
  const primarySurf = mapSurfaceToAptitudeKey(input.preferredSurface);
  const eliteSurface = input.stats.speed >= 93 || input.stats.stamina >= 94;
  const surfaceGrades: Record<AptitudeSurfaceKey, AptitudeGrade> = {
    TURF: 'D',
    DIRT: 'D',
    SYNTHETIC: 'C',
  };
  if (primarySurf === 'TURF') {
    surfaceGrades.TURF = eliteSurface && roll(0) >= 3 ? 'S' : 'A';
    surfaceGrades.SYNTHETIC = roll(1) >= 4 ? 'B' : 'C';
    surfaceGrades.DIRT = input.discipline === 'STEEPLECHASE' ? 'F' : roll(2) >= 5 ? 'C' : 'D';
  } else if (primarySurf === 'DIRT') {
    surfaceGrades.DIRT = eliteSurface && roll(0) >= 3 ? 'S' : 'A';
    surfaceGrades.SYNTHETIC = roll(1) >= 3 ? 'B' : 'C';
    surfaceGrades.TURF = input.discipline === 'QUARTER_HORSE' ? 'E' : roll(2) >= 5 ? 'C' : 'D';
  } else {
    surfaceGrades.SYNTHETIC = eliteSurface ? 'S' : 'A';
    surfaceGrades.DIRT = roll(1) >= 3 ? 'A' : 'B';
    surfaceGrades.TURF = roll(2) >= 3 ? 'B' : 'C';
  }

  // 2. Distance band grades anchored on optimalDistanceFurlongs
  const optimalBand = getDistanceBand(input.optimalDistanceFurlongs, input.discipline);
  const bands: DistanceBand[] = ['SPRINT', 'MILE', 'INTERMEDIATE', 'LONG'];
  const optIdx = bands.indexOf(optimalBand);
  const staminaBoost = input.stats.stamina >= 92 ? 1 : 0;
  const distanceGrades: Record<DistanceBand, AptitudeGrade> = {
    SPRINT: 'E',
    MILE: 'D',
    INTERMEDIATE: 'D',
    LONG: 'E',
  };
  bands.forEach((band, idx) => {
    const gap = Math.abs(idx - optIdx);
    if (gap === 0) {
      const hasS =
        (band === 'SPRINT' && input.stats.acceleration >= 93) ||
        (band === 'LONG' && input.stats.stamina >= 94) ||
        (band !== 'SPRINT' && band !== 'LONG' && input.stats.speed >= 92 && roll(3) >= 4);
      distanceGrades[band] = hasS ? 'S' : 'A';
    } else if (gap === 1) {
      const towardLong = idx > optIdx;
      const grade: AptitudeGrade =
        towardLong && staminaBoost > 0
          ? 'A'
          : towardLong && input.stats.stamina < 72
            ? 'E'
            : roll(4 + idx) >= 4
              ? 'B'
              : 'C';
      distanceGrades[band] = grade;
    } else if (gap === 2) {
      distanceGrades[band] = input.discipline === 'QUARTER_HORSE' ? 'F' : roll(5) >= 5 ? 'C' : 'D';
    } else {
      distanceGrades[band] = input.discipline === 'QUARTER_HORSE' ? 'G' : 'E';
    }
  });

  // 3. Running style grades
  const styles: AptitudeStyleKey[] = [
    'FRONT_RUNNER',
    'STALKER',
    'CLOSER',
    'DEEP_CLOSER',
  ];
  const styleIdx = styles.indexOf(input.runningStyle);
  const styleGrades: Record<AptitudeStyleKey, AptitudeGrade> = {
    FRONT_RUNNER: 'D',
    STALKER: 'C',
    CLOSER: 'D',
    DEEP_CLOSER: 'E',
  };
  styles.forEach((style, idx) => {
    const gap = Math.abs(idx - styleIdx);
    if (gap === 0) {
      const eliteKick =
        (style === 'FRONT_RUNNER' && input.stats.acceleration >= 93) ||
        (style !== 'FRONT_RUNNER' && input.stats.heart >= 92 && roll(2) >= 3);
      styleGrades[style] = eliteKick ? 'S' : 'A';
    } else if (gap === 1) {
      styleGrades[style] = roll(6) >= 3 ? 'B' : 'C';
    } else if (gap === 2) {
      styleGrades[style] = roll(7) >= 4 ? 'C' : 'D';
    } else {
      styleGrades[style] = 'E';
    }
  });

  // 4. Discipline grades
  const disciplineGrades: Record<AptitudeDisciplineKey, AptitudeGrade> = {
    FLAT_TURF: 'F',
    FLAT_DIRT: 'F',
    STEEPLECHASE: 'G',
    HARNESS: 'G',
    QUARTER_HORSE: 'F',
  };
  const jumpReady = input.stats.jumpingOrGait >= 88;
  disciplineGrades[input.discipline] =
    (input.stats.speed >= 92 || jumpReady) && roll(0) >= 2 ? 'S' : 'A';

  if (input.discipline === 'FLAT_TURF') {
    disciplineGrades.FLAT_DIRT = surfaceGrades.DIRT === 'B' || surfaceGrades.DIRT === 'C' ? 'C' : 'D';
    disciplineGrades.STEEPLECHASE = input.stats.stamina >= 90 ? 'D' : 'F';
    disciplineGrades.QUARTER_HORSE = input.stats.acceleration >= 92 ? 'D' : 'E';
    disciplineGrades.HARNESS = 'G';
  } else if (input.discipline === 'FLAT_DIRT') {
    disciplineGrades.FLAT_TURF = surfaceGrades.TURF === 'B' || surfaceGrades.TURF === 'C' ? 'C' : 'D';
    disciplineGrades.QUARTER_HORSE = input.optimalDistanceFurlongs <= 8 ? 'C' : 'D';
    disciplineGrades.STEEPLECHASE = 'F';
    disciplineGrades.HARNESS = 'G';
  } else if (input.discipline === 'STEEPLECHASE') {
    disciplineGrades.FLAT_TURF = input.stats.speed >= 82 ? 'B' : 'C';
    disciplineGrades.FLAT_DIRT = 'E';
    disciplineGrades.QUARTER_HORSE = 'G';
    disciplineGrades.HARNESS = 'G';
  } else if (input.discipline === 'HARNESS') {
    disciplineGrades.FLAT_DIRT = 'E';
    disciplineGrades.FLAT_TURF = 'F';
    disciplineGrades.STEEPLECHASE = 'G';
    disciplineGrades.QUARTER_HORSE = 'F';
  } else {
    // QUARTER_HORSE
    disciplineGrades.FLAT_DIRT = input.stats.stamina >= 65 ? 'C' : 'D';
    disciplineGrades.FLAT_TURF = 'E';
    disciplineGrades.STEEPLECHASE = 'G';
    disciplineGrades.HARNESS = 'G';
  }

  // Ensure primary matching keys never fall below A for a horse's specialty.
  if (
    APTITUDE_GRADE_ORDER.indexOf(disciplineGrades[input.discipline]) > 1
  ) {
    disciplineGrades[input.discipline] = shiftGrade(disciplineGrades[input.discipline], -1);
  }

  return {
    surfaceGrades,
    distanceGrades,
    styleGrades,
    disciplineGrades,
  };
}

/** Validates raw aptitudes loaded from persistence, repairing missing or invalid grades cleanly. */
export function sanitizeHorseAptitudes(
  raw: unknown,
  fallbackInput: AptitudeDerivationInput
): { aptitudes: HorseAptitudes; repaired: boolean } {
  const fallback = deriveDeterministicAptitudes(fallbackInput);
  if (!raw || typeof raw !== 'object') {
    return { aptitudes: fallback, repaired: true };
  }
  const obj = raw as Partial<Record<keyof HorseAptitudes, Record<string, unknown>>>;
  let repaired = false;

  const readGrade = (
    bucket: Record<string, unknown> | undefined,
    key: string,
    defaultGrade: AptitudeGrade
  ): AptitudeGrade => {
    const val = bucket?.[key];
    if (isAptitudeGrade(val)) return val;
    repaired = true;
    return defaultGrade;
  };

  const aptitudes: HorseAptitudes = {
    surfaceGrades: {
      TURF: readGrade(obj.surfaceGrades, 'TURF', fallback.surfaceGrades.TURF),
      DIRT: readGrade(obj.surfaceGrades, 'DIRT', fallback.surfaceGrades.DIRT),
      SYNTHETIC: readGrade(obj.surfaceGrades, 'SYNTHETIC', fallback.surfaceGrades.SYNTHETIC),
    },
    distanceGrades: {
      SPRINT: readGrade(obj.distanceGrades, 'SPRINT', fallback.distanceGrades.SPRINT),
      MILE: readGrade(obj.distanceGrades, 'MILE', fallback.distanceGrades.MILE),
      INTERMEDIATE: readGrade(obj.distanceGrades, 'INTERMEDIATE', fallback.distanceGrades.INTERMEDIATE),
      LONG: readGrade(obj.distanceGrades, 'LONG', fallback.distanceGrades.LONG),
    },
    styleGrades: {
      FRONT_RUNNER: readGrade(obj.styleGrades, 'FRONT_RUNNER', fallback.styleGrades.FRONT_RUNNER),
      STALKER: readGrade(obj.styleGrades, 'STALKER', fallback.styleGrades.STALKER),
      CLOSER: readGrade(obj.styleGrades, 'CLOSER', fallback.styleGrades.CLOSER),
      DEEP_CLOSER: readGrade(obj.styleGrades, 'DEEP_CLOSER', fallback.styleGrades.DEEP_CLOSER),
    },
    disciplineGrades: {
      FLAT_TURF: readGrade(obj.disciplineGrades, 'FLAT_TURF', fallback.disciplineGrades.FLAT_TURF),
      FLAT_DIRT: readGrade(obj.disciplineGrades, 'FLAT_DIRT', fallback.disciplineGrades.FLAT_DIRT),
      STEEPLECHASE: readGrade(obj.disciplineGrades, 'STEEPLECHASE', fallback.disciplineGrades.STEEPLECHASE),
      HARNESS: readGrade(obj.disciplineGrades, 'HARNESS', fallback.disciplineGrades.HARNESS),
      QUARTER_HORSE: readGrade(obj.disciplineGrades, 'QUARTER_HORSE', fallback.disciplineGrades.QUARTER_HORSE),
    },
  };

  return { aptitudes, repaired };
}

export interface AptitudeRaceScaling {
  surfaceGrade: AptitudeGrade;
  distanceGrade: AptitudeGrade;
  styleGrade: AptitudeGrade;
  disciplineGrade: AptitudeGrade;
  surfaceMult: number;
  distanceMult: number;
  styleMult: number;
  disciplineMult: number;
  /** Effective speed multiplier derived from surface, discipline, and distance fit. */
  speedMultiplier: number;
  /** Inverse stamina-burn multiplier (>1.0 burns energy faster when poorly suited). */
  staminaBurnMultiplier: number;
  /** Late-kick multiplier scaling closing bursts from style and distance aptitude. */
  lateKickMultiplier: number;
}

/**
 * Computes effective raceSimulator scaling factors from a horse's matched letter grades
 * using the canonical curve (S: 1.06, A: 1.00, B: 0.94, C: 0.87, D: 0.80, E: 0.72, F: 0.64, G: 0.56).
 * Dampens raw ratios gently around 1.00 so elite S/A placement meaningfully rewards smart
 * entry decisions without breaking realistic race clocks.
 */
export function computeAptitudeRaceScaling(
  aptitudes: HorseAptitudes,
  context: {
    surface: AptitudeSurfaceKey | 'LIMESTONE';
    distanceFurlongs: number;
    runningStyle: AptitudeStyleKey;
    discipline: AptitudeDisciplineKey;
  }
): AptitudeRaceScaling {
  const surfaceKey = mapSurfaceToAptitudeKey(context.surface);
  const distBand = getDistanceBand(context.distanceFurlongs, context.discipline);

  const surfaceGrade = aptitudes.surfaceGrades[surfaceKey];
  const distanceGrade = aptitudes.distanceGrades[distBand];
  const styleGrade = aptitudes.styleGrades[context.runningStyle];
  const disciplineGrade = aptitudes.disciplineGrades[context.discipline];

  const surfaceMult = getAptitudeMultiplier(surfaceGrade);
  const distanceMult = getAptitudeMultiplier(distanceGrade);
  const styleMult = getAptitudeMultiplier(styleGrade);
  const disciplineMult = getAptitudeMultiplier(disciplineGrade);

  const rawSpeedBlend =
    surfaceMult * 0.34 + disciplineMult * 0.34 + distanceMult * 0.2 + styleMult * 0.12;
  // Scale delta by 0.42 so S (+6%) gives ~+2.5% cruise velocity and G (-44%) gives ~-18.5%.
  const speedMultiplier = Math.max(0.76, Math.min(1.06, 1 + (rawSpeedBlend - 1) * 0.42));

  const rawStaminaGrade = distanceMult * 0.6 + surfaceMult * 0.4;
  // Below A grade accelerates fatigue burn; S grade saves ~5% energy.
  const staminaBurnMultiplier = Math.max(0.92, Math.min(1.65, 1 / Math.max(0.6, rawStaminaGrade)));

  const rawKickGrade = styleMult * 0.65 + distanceMult * 0.35;
  const lateKickMultiplier = Math.max(0.56, Math.min(1.08, rawKickGrade));

  return {
    surfaceGrade,
    distanceGrade,
    styleGrade,
    disciplineGrade,
    surfaceMult,
    distanceMult,
    styleMult,
    disciplineMult,
    speedMultiplier,
    staminaBurnMultiplier,
    lateKickMultiplier,
  };
}
