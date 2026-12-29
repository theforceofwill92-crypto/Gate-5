/**
 * Turf & Track Commissioner — Pedigree Aptitude Inheritance Engine
 * Pure TypeScript genetics module blending sire & dam S–G aptitude matrices
 * using deterministic weighted sampling, controlled mutation (-1 / 0 / +1 step),
 * and Golden Nick / Triple Crown pedigree synergy bonuses.
 */

import {
  deriveDeterministicAptitudes,
  type AptitudeDisciplineKey,
  type AptitudeGrade,
  type AptitudeStyleKey,
  type AptitudeSurfaceKey,
  type DistanceBand,
  type HorseAptitudes,
} from '../types/aptitudesAndTracks';
import type { Discipline, Horse, RunningStyle } from '../types/racing';

export type NickRating = 'GOLD_NICK' | 'SOLID_CROSS' | 'OUTCROSS';

export const NICK_RATING_LABELS: Record<NickRating, string> = {
  GOLD_NICK: 'Gold Nick',
  SOLID_CROSS: 'Solid Cross',
  OUTCROSS: 'Outcross',
};

const STEP_TO_GRADE: readonly AptitudeGrade[] = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];

const GRADE_TO_STEP: Record<AptitudeGrade, number> = {
  S: 7,
  A: 6,
  B: 5,
  C: 4,
  D: 3,
  E: 2,
  F: 1,
  G: 0,
};

const SURFACE_KEYS: readonly AptitudeSurfaceKey[] = ['TURF', 'DIRT', 'SYNTHETIC'];
const DISTANCE_KEYS: readonly DistanceBand[] = ['SPRINT', 'MILE', 'INTERMEDIATE', 'LONG'];
const STYLE_KEYS: readonly AptitudeStyleKey[] = [
  'FRONT_RUNNER',
  'STALKER',
  'CLOSER',
  'DEEP_CLOSER',
];
const DISCIPLINE_KEYS: readonly AptitudeDisciplineKey[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];

const SURFACE_LABELS: Record<AptitudeSurfaceKey, string> = {
  TURF: 'Turf',
  DIRT: 'Dirt',
  SYNTHETIC: 'Synthetic',
};

const DISTANCE_LABELS: Record<DistanceBand, string> = {
  SPRINT: 'Sprint',
  MILE: 'Mile',
  INTERMEDIATE: 'Intermediate',
  LONG: 'Long',
};

const STYLE_LABELS: Record<AptitudeStyleKey, string> = {
  FRONT_RUNNER: 'Front',
  STALKER: 'Stalker',
  CLOSER: 'Closer',
  DEEP_CLOSER: 'Deep',
};

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampStep(step: number): number {
  return Math.max(0, Math.min(7, Math.round(step)));
}

/** Converts an S–G aptitude grade onto numeric steps (S = 7 down to G = 0). */
export function gradeToStep(grade: AptitudeGrade): number {
  return GRADE_TO_STEP[grade];
}

/** Converts a numeric step (0–7) onto an S–G aptitude grade (clamped safely). */
export function stepToGrade(step: number): AptitudeGrade {
  return STEP_TO_GRADE[clampStep(step)];
}

function resolveParentAptitudes(parent: Horse): HorseAptitudes {
  if (parent.aptitudes) return parent.aptitudes;
  return deriveDeterministicAptitudes({
    id: parent.id,
    discipline: parent.discipline,
    preferredSurface: parent.preferredSurface,
    optimalDistanceFurlongs: parent.optimalDistanceFurlongs,
    runningStyle: parent.runningStyle,
    stats: parent.stats,
  });
}

function sampleBlendedStep(
  sireGrade: AptitudeGrade,
  damGrade: AptitudeGrade,
  rng: () => number
): number {
  // 50% sire / 50% dam base pick, lightly pulled toward midpoint so elite crosses stay coherent.
  const sireStep = gradeToStep(sireGrade);
  const damStep = gradeToStep(damGrade);
  const picked = rng() < 0.5 ? sireStep : damStep;
  const midpoint = (sireStep + damStep) / 2;
  const blended = Math.round(picked * 0.65 + midpoint * 0.35);

  // Controlled mutation: 20% -1, 56% 0, 24% +1
  const mutRoll = rng();
  const mutation = mutRoll < 0.2 ? -1 : mutRoll > 0.76 ? 1 : 0;
  return clampStep(blended + mutation);
}

function pickBestKey<K extends string>(
  keys: readonly K[],
  record: Record<K, AptitudeGrade>
): K {
  let best = keys[0];
  let bestStep = gradeToStep(record[best]);
  for (let i = 1; i < keys.length; i++) {
    const key = keys[i];
    const step = gradeToStep(record[key]);
    if (step > bestStep) {
      best = key;
      bestStep = step;
    }
  }
  return best;
}

function deriveOptimalDistanceForBand(band: DistanceBand, discipline: Discipline): number {
  if (discipline === 'QUARTER_HORSE') {
    return 1.75;
  }
  if (discipline === 'STEEPLECHASE') {
    return band === 'LONG' ? 24 : 20;
  }
  if (discipline === 'HARNESS') {
    return band === 'LONG' ? 12 : band === 'INTERMEDIATE' ? 10.5 : 8;
  }
  if (band === 'SPRINT') return 6;
  if (band === 'MILE') return 8;
  if (band === 'INTERMEDIATE') return 10;
  return 12;
}

export interface InheritedAptitudeOutcome {
  aptitudes: HorseAptitudes;
  nickRating: NickRating;
  inheritanceSummary: string;
  optimalDistanceFurlongs: number;
  runningStyle: RunningStyle;
  goldenNickBonusApplied: boolean;
  eliteGradeCount: number;
}

/**
 * Blends sire and dam aptitude matrices into a foal/yearling profile.
 * Applies the Golden Nick Bonus (+1 step on shared specialty, capped at S)
 * when both parents hold A/S in the same surface or distance band, or when
 * either parent holds a Triple Crown ledger entry.
 */
export function inheritHorseAptitudes(
  sire: Horse,
  dam: Horse,
  seed: number,
  tripleCrownBonus: boolean = false
): InheritedAptitudeOutcome {
  const rng = createRng(seed);
  const sireApt = resolveParentAptitudes(sire);
  const damApt = resolveParentAptitudes(dam);

  const surfaceSteps: Record<AptitudeSurfaceKey, number> = {
    TURF: sampleBlendedStep(sireApt.surfaceGrades.TURF, damApt.surfaceGrades.TURF, rng),
    DIRT: sampleBlendedStep(sireApt.surfaceGrades.DIRT, damApt.surfaceGrades.DIRT, rng),
    SYNTHETIC: sampleBlendedStep(
      sireApt.surfaceGrades.SYNTHETIC,
      damApt.surfaceGrades.SYNTHETIC,
      rng
    ),
  };

  const distanceSteps: Record<DistanceBand, number> = {
    SPRINT: sampleBlendedStep(sireApt.distanceGrades.SPRINT, damApt.distanceGrades.SPRINT, rng),
    MILE: sampleBlendedStep(sireApt.distanceGrades.MILE, damApt.distanceGrades.MILE, rng),
    INTERMEDIATE: sampleBlendedStep(
      sireApt.distanceGrades.INTERMEDIATE,
      damApt.distanceGrades.INTERMEDIATE,
      rng
    ),
    LONG: sampleBlendedStep(sireApt.distanceGrades.LONG, damApt.distanceGrades.LONG, rng),
  };

  const styleSteps: Record<AptitudeStyleKey, number> = {
    FRONT_RUNNER: sampleBlendedStep(
      sireApt.styleGrades.FRONT_RUNNER,
      damApt.styleGrades.FRONT_RUNNER,
      rng
    ),
    STALKER: sampleBlendedStep(sireApt.styleGrades.STALKER, damApt.styleGrades.STALKER, rng),
    CLOSER: sampleBlendedStep(sireApt.styleGrades.CLOSER, damApt.styleGrades.CLOSER, rng),
    DEEP_CLOSER: sampleBlendedStep(
      sireApt.styleGrades.DEEP_CLOSER,
      damApt.styleGrades.DEEP_CLOSER,
      rng
    ),
  };

  const disciplineSteps: Record<AptitudeDisciplineKey, number> = {
    FLAT_TURF: sampleBlendedStep(
      sireApt.disciplineGrades.FLAT_TURF,
      damApt.disciplineGrades.FLAT_TURF,
      rng
    ),
    FLAT_DIRT: sampleBlendedStep(
      sireApt.disciplineGrades.FLAT_DIRT,
      damApt.disciplineGrades.FLAT_DIRT,
      rng
    ),
    STEEPLECHASE: sampleBlendedStep(
      sireApt.disciplineGrades.STEEPLECHASE,
      damApt.disciplineGrades.STEEPLECHASE,
      rng
    ),
    HARNESS: sampleBlendedStep(
      sireApt.disciplineGrades.HARNESS,
      damApt.disciplineGrades.HARNESS,
      rng
    ),
    QUARTER_HORSE: sampleBlendedStep(
      sireApt.disciplineGrades.QUARTER_HORSE,
      damApt.disciplineGrades.QUARTER_HORSE,
      rng
    ),
  };

  // Detect shared A/S specialties for Golden Nick evaluation.
  const sharedEliteSurfaces = SURFACE_KEYS.filter(
    (k) => gradeToStep(sireApt.surfaceGrades[k]) >= 6 && gradeToStep(damApt.surfaceGrades[k]) >= 6
  );
  const sharedEliteDistances = DISTANCE_KEYS.filter(
    (k) => gradeToStep(sireApt.distanceGrades[k]) >= 6 && gradeToStep(damApt.distanceGrades[k]) >= 6
  );
  const sharedSolidSurfaces = SURFACE_KEYS.filter(
    (k) => gradeToStep(sireApt.surfaceGrades[k]) >= 5 && gradeToStep(damApt.surfaceGrades[k]) >= 5
  );
  const sharedSolidDistances = DISTANCE_KEYS.filter(
    (k) => gradeToStep(sireApt.distanceGrades[k]) >= 5 && gradeToStep(damApt.distanceGrades[k]) >= 5
  );

  let goldenNickBonusApplied = false;

  if (sharedEliteSurfaces.length > 0 || sharedEliteDistances.length > 0 || tripleCrownBonus) {
    goldenNickBonusApplied = true;
    for (const sKey of sharedEliteSurfaces) {
      surfaceSteps[sKey] = clampStep(surfaceSteps[sKey] + 1);
    }
    for (const dKey of sharedEliteDistances) {
      distanceSteps[dKey] = clampStep(distanceSteps[dKey] + 1);
    }
    if (tripleCrownBonus) {
      const targetDisc = sire.discipline;
      disciplineSteps[targetDisc] = clampStep(disciplineSteps[targetDisc] + 1);
      if (sharedEliteSurfaces.length === 0) {
        const bestSurf = SURFACE_KEYS.reduce((acc, k) =>
          surfaceSteps[k] > surfaceSteps[acc] ? k : acc
        );
        surfaceSteps[bestSurf] = clampStep(surfaceSteps[bestSurf] + 1);
      }
      if (sharedEliteDistances.length === 0) {
        const bestDist = DISTANCE_KEYS.reduce((acc, k) =>
          distanceSteps[k] > distanceSteps[acc] ? k : acc
        );
        distanceSteps[bestDist] = clampStep(distanceSteps[bestDist] + 1);
      }
    }
  }

  const aptitudes: HorseAptitudes = {
    surfaceGrades: {
      TURF: stepToGrade(surfaceSteps.TURF),
      DIRT: stepToGrade(surfaceSteps.DIRT),
      SYNTHETIC: stepToGrade(surfaceSteps.SYNTHETIC),
    },
    distanceGrades: {
      SPRINT: stepToGrade(distanceSteps.SPRINT),
      MILE: stepToGrade(distanceSteps.MILE),
      INTERMEDIATE: stepToGrade(distanceSteps.INTERMEDIATE),
      LONG: stepToGrade(distanceSteps.LONG),
    },
    styleGrades: {
      FRONT_RUNNER: stepToGrade(styleSteps.FRONT_RUNNER),
      STALKER: stepToGrade(styleSteps.STALKER),
      CLOSER: stepToGrade(styleSteps.CLOSER),
      DEEP_CLOSER: stepToGrade(styleSteps.DEEP_CLOSER),
    },
    disciplineGrades: {
      FLAT_TURF: stepToGrade(disciplineSteps.FLAT_TURF),
      FLAT_DIRT: stepToGrade(disciplineSteps.FLAT_DIRT),
      STEEPLECHASE: stepToGrade(disciplineSteps.STEEPLECHASE),
      HARNESS: stepToGrade(disciplineSteps.HARNESS),
      QUARTER_HORSE: stepToGrade(disciplineSteps.QUARTER_HORSE),
    },
  };

  const nickRating: NickRating =
    tripleCrownBonus ||
    (sharedEliteSurfaces.length > 0 && sharedEliteDistances.length > 0) ||
    sharedEliteSurfaces.length >= 2 ||
    sharedEliteDistances.length >= 2 ||
    goldenNickBonusApplied
      ? 'GOLD_NICK'
      : sharedSolidSurfaces.length > 0 || sharedSolidDistances.length > 0
        ? 'SOLID_CROSS'
        : 'OUTCROSS';

  const bestSurface = pickBestKey(SURFACE_KEYS, aptitudes.surfaceGrades);
  const bestDistance = pickBestKey(DISTANCE_KEYS, aptitudes.distanceGrades);
  const bestStyle = pickBestKey(STYLE_KEYS, aptitudes.styleGrades);
  const bestDiscipline = pickBestKey(DISCIPLINE_KEYS, aptitudes.disciplineGrades);

  const inheritanceSummary = `${SURFACE_LABELS[bestSurface]} ${aptitudes.surfaceGrades[bestSurface]} · ${DISTANCE_LABELS[bestDistance]} ${aptitudes.distanceGrades[bestDistance]} · ${STYLE_LABELS[bestStyle]} ${aptitudes.styleGrades[bestStyle]}`;

  const allGrades: AptitudeGrade[] = [
    ...SURFACE_KEYS.map((k) => aptitudes.surfaceGrades[k]),
    ...DISTANCE_KEYS.map((k) => aptitudes.distanceGrades[k]),
    ...STYLE_KEYS.map((k) => aptitudes.styleGrades[k]),
    ...DISCIPLINE_KEYS.map((k) => aptitudes.disciplineGrades[k]),
  ];
  const eliteGradeCount = allGrades.filter((g) => g === 'S' || g === 'A').length;

  return {
    aptitudes,
    nickRating,
    inheritanceSummary,
    optimalDistanceFurlongs: deriveOptimalDistanceForBand(bestDistance, bestDiscipline),
    runningStyle: bestStyle,
    goldenNickBonusApplied,
    eliteGradeCount,
  };
}

/** Counts S and A grades inside an aptitude matrix for auction valuation and badges. */
export function countEliteAptitudeGrades(aptitudes?: HorseAptitudes): {
  sCount: number;
  aCount: number;
  totalElite: number;
} {
  if (!aptitudes) return { sCount: 0, aCount: 0, totalElite: 0 };
  const grades: AptitudeGrade[] = [
    ...Object.values(aptitudes.surfaceGrades),
    ...Object.values(aptitudes.distanceGrades),
    ...Object.values(aptitudes.styleGrades),
    ...Object.values(aptitudes.disciplineGrades),
  ];
  const sCount = grades.filter((g) => g === 'S').length;
  const aCount = grades.filter((g) => g === 'A').length;
  return { sCount, aCount, totalElite: sCount + aCount };
}

/** Compact reserve-price multiplier driven by projected S/A aptitudes and nick rating. */
export function computeLotAptitudeReserveMultiplier(
  aptitudes?: HorseAptitudes,
  nickRating?: NickRating
): number {
  const { sCount, aCount } = countEliteAptitudeGrades(aptitudes);
  const nickMult =
    nickRating === 'GOLD_NICK' ? 1.24 : nickRating === 'SOLID_CROSS' ? 1.08 : 0.96;
  const gradeBoost = Math.min(0.32, sCount * 0.06 + aCount * 0.025);
  return Math.round((nickMult + gradeBoost) * 100) / 100;
}

/** Concise one-line badge string for a HorseAptitudes matrix. */
export function buildAptitudeSummaryString(aptitudes: HorseAptitudes): string {
  const bestSurface = pickBestKey(SURFACE_KEYS, aptitudes.surfaceGrades);
  const bestDistance = pickBestKey(DISTANCE_KEYS, aptitudes.distanceGrades);
  const bestStyle = pickBestKey(STYLE_KEYS, aptitudes.styleGrades);
  return `${SURFACE_LABELS[bestSurface]} ${aptitudes.surfaceGrades[bestSurface]} · ${DISTANCE_LABELS[bestDistance]} ${aptitudes.distanceGrades[bestDistance]} · ${STYLE_LABELS[bestStyle]} ${aptitudes.styleGrades[bestStyle]}`;
}

export interface AptitudeRangePreview {
  key: string;
  label: string;
  sireGrade: AptitudeGrade;
  damGrade: AptitudeGrade;
  minGrade: AptitudeGrade;
  maxGrade: AptitudeGrade;
  sharedElite: boolean;
}

export interface MatingPreview {
  nickRating: NickRating;
  tripleCrownBonus: boolean;
  sharedEliteHighlights: string[];
  projectedSummary: string;
  optimalDistanceFurlongs: number;
  projectedStatBand: { minSpeed: number; maxSpeed: number; minStamina: number; maxStamina: number };
  surfaceRows: AptitudeRangePreview[];
  distanceRows: AptitudeRangePreview[];
  styleRows: AptitudeRangePreview[];
  registrationFeeUsd: number;
}

/**
 * Samples deterministic mating outcomes across 9 seeds to preview the expected
 * S–G aptitude ranges, Golden Nick synergies, and stud registration fee before breeding.
 */
export function previewMatingOutcome(
  sire: Horse,
  dam: Horse,
  tripleCrownBonus: boolean = false
): MatingPreview {
  const sireApt = resolveParentAptitudes(sire);
  const damApt = resolveParentAptitudes(dam);
  const samples = Array.from({ length: 9 }, (_, i) =>
    inheritHorseAptitudes(sire, dam, 1009 + i * 257, tripleCrownBonus)
  );

  const buildRows = <K extends string>(
    keys: readonly K[],
    labels: Record<K, string>,
    getter: (apt: HorseAptitudes) => Record<K, AptitudeGrade>
  ): AptitudeRangePreview[] => {
    return keys.map((key) => {
      const steps = samples.map((s) => gradeToStep(getter(s.aptitudes)[key]));
      const minStep = Math.min(...steps);
      const maxStep = Math.max(...steps);
      const sGrade = getter(sireApt)[key];
      const dGrade = getter(damApt)[key];
      return {
        key,
        label: labels[key],
        sireGrade: sGrade,
        damGrade: dGrade,
        minGrade: stepToGrade(minStep),
        maxGrade: stepToGrade(maxStep),
        sharedElite: gradeToStep(sGrade) >= 6 && gradeToStep(dGrade) >= 6,
      };
    });
  };

  const surfaceRows = buildRows(SURFACE_KEYS, SURFACE_LABELS, (a) => a.surfaceGrades);
  const distanceRows = buildRows(DISTANCE_KEYS, DISTANCE_LABELS, (a) => a.distanceGrades);
  const styleRows = buildRows(STYLE_KEYS, STYLE_LABELS, (a) => a.styleGrades);

  const sharedEliteHighlights: string[] = [];
  for (const r of [...surfaceRows, ...distanceRows]) {
    if (r.sharedElite) sharedEliteHighlights.push(`Shared A/S in ${r.label} (+1 bonus)`);
  }
  if (tripleCrownBonus) {
    sharedEliteHighlights.push('Triple Crown bloodline (+1 synergy)');
  }

  const primarySample = samples[4];
  const nickBoost =
    primarySample.nickRating === 'GOLD_NICK'
      ? 3
      : primarySample.nickRating === 'SOLID_CROSS'
        ? 1
        : 0;
  const speedMid = Math.round((sire.stats.speed + dam.stats.speed) / 2 + nickBoost);
  const staminaMid = Math.round((sire.stats.stamina + dam.stats.stamina) / 2 + nickBoost);
  const registrationFeeUsd = Math.max(
    15_000,
    Math.min(125_000, Math.round((sire.studFee || 25_000) * 0.25))
  );

  return {
    nickRating: primarySample.nickRating,
    tripleCrownBonus,
    sharedEliteHighlights,
    projectedSummary: primarySample.inheritanceSummary,
    optimalDistanceFurlongs: primarySample.optimalDistanceFurlongs,
    projectedStatBand: {
      minSpeed: Math.max(48, speedMid - 3),
      maxSpeed: Math.min(96, speedMid + 3),
      minStamina: Math.max(48, staminaMid - 3),
      maxStamina: Math.min(96, staminaMid + 3),
    },
    surfaceRows,
    distanceRows,
    styleRows,
    registrationFeeUsd,
  };
}

