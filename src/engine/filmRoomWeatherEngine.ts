/**
 * Turf & Track Commissioner — Stewards' Film Room & Weather Radar Engine
 * Pure TypeScript logic driving:
 *   1. Precedent-linked 4–6 frame ProtestHearingCase generation for interference
 *      and close photo finishes, plus ruling consistency checks (ALIGNED vs REVERSES_PRECEDENT).
 *   2. Seasonal multi-week RegionalWeatherFront generation across all 5 TravelRegion zones,
 *      rainfall telemetry pushes honoring academyCapitalEngine drainage/synthetic upgrades,
 *      and Off-the-Turf SurfaceSwitchOrder creation.
 */

import { getCourseCapitalModifiers } from './academyCapitalEngine';
import type { TrackCapitalProject } from '../types/academyAndCapital';
import type { TravelRegion } from '../types/expansion';
import type {
  ConsistencyFlag,
  IncidentCategory,
  PrecedentRulingEntry,
  ProtestHearingCase,
  ProtestRuling,
  RegionalWeatherFront,
  ReplayFrame,
  SurfaceSwitchOrder,
  WeatherFrontIntensity,
} from '../types/filmRoomAndWeather';
import type {
  Discipline,
  Horse,
  Racecourse,
  ScheduledRace,
  SurfaceType,
} from '../types/racing';

export const INCIDENT_CATEGORY_LABELS: Record<IncidentCategory, string> = {
  LATE_DRIFT_OUT: 'Late Drift Out',
  RAIL_CROWDING: 'Rail Crowding',
  IMPEDED_MOMENTUM: 'Impeded Momentum',
  WHIP_VIOLATION: 'Whip / Crop Violation',
  HARNESS_PYLON_VIOLATION: 'Harness Pylon Violation',
};

export const PROTEST_RULING_LABELS: Record<ProtestRuling, string> = {
  OPEN: 'Open Hearing',
  STANDS: 'Result Stands',
  DISQUALIFIED_AND_PLACED: 'DQ & Placed Behind',
  FINE_ONLY: 'Fine Only',
};

export const WEATHER_INTENSITY_LABELS: Record<WeatherFrontIntensity, string> = {
  PASSING_SHOWER: 'Passing Shower',
  HEAVY_FRONT: 'Heavy Front',
  CYCLONE_DELUGE: 'Cyclone Deluge',
};

const STORM_NAMES = [
  'North Atlantic Squall',
  'Kentucky Basin Trough',
  'Kanto Typhoon Outer Band',
  'Tasman Low Pressure',
  'Gulf Coastal Convergence',
  'Thames Valley Deluge',
  'Bluegrass Monsoon Front',
  'Osaka Bay Storm System',
];

const ALL_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Seeds historical Stewards' Precedent rulings for consistency comparisons. */
export function createStarterPrecedentLog(seasonYear: number): PrecedentRulingEntry[] {
  return [
    {
      id: 'prec_01',
      seasonYear: seasonYear - 3,
      category: 'LATE_DRIFT_OUT',
      marginThresholdLengths: 0.75,
      ruling: 'DISQUALIFIED_AND_PLACED',
      citationLabel: `Stewards v. Vance (${seasonYear - 3}) — Late drift inside 0.75L margin triggers DQ.`,
    },
    {
      id: 'prec_02',
      seasonYear: seasonYear - 2,
      category: 'RAIL_CROWDING',
      marginThresholdLengths: 0.5,
      ruling: 'DISQUALIFIED_AND_PLACED',
      citationLabel: `Apex Appeal (${seasonYear - 2}) — Rail crowding under 0.5L warrants placement.`,
    },
    {
      id: 'prec_03',
      seasonYear: seasonYear - 2,
      category: 'IMPEDED_MOMENTUM',
      marginThresholdLengths: 2.0,
      ruling: 'STANDS',
      citationLabel: `Harbor Ruling (${seasonYear - 2}) — Clear 2.0L+ win stands absent sustained check.`,
    },
    {
      id: 'prec_04',
      seasonYear: seasonYear - 1,
      category: 'WHIP_VIOLATION',
      marginThresholdLengths: 10.0,
      ruling: 'FINE_ONLY',
      citationLabel: `Crop Guideline (${seasonYear - 1}) — Excess strikes draw rider fine, result stands.`,
    },
    {
      id: 'prec_05',
      seasonYear: seasonYear - 1,
      category: 'HARNESS_PYLON_VIOLATION',
      marginThresholdLengths: 0.4,
      ruling: 'DISQUALIFIED_AND_PLACED',
      citationLabel: `Sulky Rule 14B (${seasonYear - 1}) — Passing inside 2+ pylons in close finish mandates DQ.`,
    },
  ];
}

/** Finds the closest historical precedent matching category and wire margin. */
export function findMatchingPrecedent(
  category: IncidentCategory,
  marginLengths: number,
  precedentLog: PrecedentRulingEntry[]
): PrecedentRulingEntry | null {
  const candidates = precedentLog.filter((p) => p.category === category);
  if (candidates.length === 0) return null;
  const sorted = [...candidates].sort((a, b) => {
    const da = Math.abs(a.marginThresholdLengths - marginLengths);
    const db = Math.abs(b.marginThresholdLengths - marginLengths);
    return da - db;
  });
  return sorted[0] ?? null;
}

/** Builds a 4–6 frame ProtestHearingCase when interference or a tight photo finish occurs. */
export function buildProtestHearingCase(params: {
  race: ScheduledRace;
  discipline: Discipline;
  appellantHorseId: string;
  respondentHorseId: string;
  respondentActorId: string;
  appellantName: string;
  respondentName: string;
  marginAtWireLengths: number;
  incidentFurlong: number;
  isPhotoFinish: boolean;
  precedentLog: PrecedentRulingEntry[];
}): ProtestHearingCase {
  const {
    race,
    discipline,
    appellantHorseId,
    respondentHorseId,
    respondentActorId,
    appellantName,
    respondentName,
    marginAtWireLengths,
    incidentFurlong,
    isPhotoFinish,
    precedentLog,
  } = params;

  const category: IncidentCategory =
    discipline === 'HARNESS'
      ? 'HARNESS_PYLON_VIOLATION'
      : isPhotoFinish && marginAtWireLengths <= 0.35
        ? 'RAIL_CROWDING'
        : marginAtWireLengths <= 1.1
          ? 'LATE_DRIFT_OUT'
          : 'IMPEDED_MOMENTUM';

  const startMark = Math.max(0.5, round1(incidentFurlong - 1.5));
  const frameCount = isPhotoFinish ? 6 : 5;
  const frames: ReplayFrame[] = [];

  for (let i = 0; i < frameCount; i++) {
    const frac = i / Math.max(1, frameCount - 1);
    const furlongMark = round1(
      Math.min(race.distanceFurlongs, startMark + frac * (race.distanceFurlongs - startMark))
    );
    const driftPeak = category === 'RAIL_CROWDING' ? -1.8 : 2.1;
    const lateralLaneOffset = round1(
      Math.sin(frac * Math.PI * 0.9) * driftPeak
    );
    const contactSeverity =
      i === 2 || i === 3
        ? Math.round(clamp(isPhotoFinish ? 68 + (i === 2 ? 12 : 0) : 42 + i * 7, 15, 95))
        : Math.round(clamp(12 + i * 6, 8, 35));

    const note =
      i === 0
        ? `Approach: ${respondentName} tracking cleanly beside ${appellantName}.`
        : i === 1
          ? `Head-on shows initial lateral shift (${lateralLaneOffset >= 0 ? '+' : ''}${lateralLaneOffset.toFixed(1)} path).`
          : i === 2
            ? `Peak proximity — ${respondentName} crowds ${appellantName}; contact severity ${contactSeverity}/100.`
            : i === 3
              ? `Appellant briefly steadies before rebalancing in the final drive.`
              : i === frameCount - 1
                ? `Wire shot: ${respondentName} holds ${marginAtWireLengths.toFixed(2)}L margin at finish.`
                : `Closing stride — both horses accelerating fully toward the wire.`;

    frames.push({
      furlongMark,
      lateralLaneOffset,
      involvedHorseIds: [respondentHorseId, appellantHorseId],
      contactSeverity,
      stewardNote: note,
    });
  }

  const matched = findMatchingPrecedent(category, marginAtWireLengths, precedentLog);
  const testimony =
    category === 'RAIL_CROWDING'
      ? `"My mount drifted inward slightly responding to the roar at the eighth pole, but we never broke ${appellantName}'s stride."`
      : category === 'HARNESS_PYLON_VIOLATION'
        ? `"We dipped inside one pylon only to avoid wheel contact; the winner had plenty of room at the wire."`
        : `"The horse shifted paths under right-handed urging. Contact was fleeting and did not alter the ${marginAtWireLengths.toFixed(2)}L margin."`;

  return {
    id: `prot_${race.id}_${race.week}`,
    raceId: race.id,
    week: race.week,
    category,
    appellantHorseId,
    respondentHorseId,
    respondentActorId,
    marginAtWireLengths: round1(marginAtWireLengths),
    frames,
    jockeyTestimony: testimony,
    priorMatchingPrecedentId: matched?.id ?? null,
    ruling: 'OPEN',
    consistencyFlag: null,
  };
}

/** Applies a Stewards' Film Room ruling and checks consistency against prior precedent. */
export function resolveProtestHearing(params: {
  protestCase: ProtestHearingCase;
  ruling: Exclude<ProtestRuling, 'OPEN'>;
  precedentLog: PrecedentRulingEntry[];
  seasonYear: number;
}): {
  updatedCase: ProtestHearingCase;
  updatedPrecedentLog: PrecedentRulingEntry[];
  consistencyFlag: ConsistencyFlag;
  trustDelta: number;
  fineUsd: number;
  summaryNote: string;
} {
  const { protestCase, ruling, precedentLog, seasonYear } = params;
  const matched = protestCase.priorMatchingPrecedentId
    ? precedentLog.find((p) => p.id === protestCase.priorMatchingPrecedentId) ?? null
    : findMatchingPrecedent(protestCase.category, protestCase.marginAtWireLengths, precedentLog);

  let consistencyFlag: ConsistencyFlag = null;
  let trustDelta = 1;
  let summaryNote = `Ruled ${PROTEST_RULING_LABELS[ruling]} on ${INCIDENT_CATEGORY_LABELS[protestCase.category]}.`;

  if (matched) {
    if (matched.ruling === ruling) {
      consistencyFlag = 'ALIGNED';
      trustDelta = 3;
      summaryNote = `${summaryNote} Aligned with ${matched.citationLabel}`;
    } else {
      consistencyFlag = 'REVERSES_PRECEDENT';
      trustDelta = -4;
      summaryNote = `${summaryNote} Reverses prior precedent (${matched.citationLabel}); horsemen & analysts voiced criticism.`;
    }
  }

  const fineUsd =
    ruling === 'FINE_ONLY'
      ? 12_500
      : ruling === 'DISQUALIFIED_AND_PLACED'
        ? 10_000
        : 0;

  const updatedCase: ProtestHearingCase = {
    ...protestCase,
    ruling,
    consistencyFlag,
    priorMatchingPrecedentId: matched?.id ?? protestCase.priorMatchingPrecedentId,
  };

  const newEntry: PrecedentRulingEntry = {
    id: `prec_${seasonYear}_${protestCase.id}`,
    seasonYear,
    category: protestCase.category,
    marginThresholdLengths: protestCase.marginAtWireLengths,
    ruling,
    citationLabel: `Commission Hearing ${seasonYear} (${protestCase.marginAtWireLengths.toFixed(2)}L ${INCIDENT_CATEGORY_LABELS[protestCase.category]})`,
  };

  const updatedPrecedentLog = [
    newEntry,
    ...precedentLog.filter((p) => p.id !== newEntry.id),
  ].slice(0, 40);

  return {
    updatedCase,
    updatedPrecedentLog,
    consistencyFlag,
    trustDelta,
    fineUsd,
    summaryNote,
  };
}

/** Generates multi-week RegionalWeatherFront systems across all 5 TravelRegion zones. */
export function generateSeasonalWeatherFronts(
  seasonYear: number,
  racecourses: Racecourse[]
): RegionalWeatherFront[] {
  const fronts: RegionalWeatherFront[] = [];
  ALL_REGIONS.forEach((region, idx) => {
    const affected = racecourses
      .filter((c) => c.homeRegion === region)
      .map((c) => c.id);
    const startWeek = ((seasonYear * 3 + idx * 7) % 36) + 2;
    const durationWeeks = 2 + ((seasonYear + idx) % 3);
    const intensityRoll = (seasonYear + idx) % 3;
    const intensity: WeatherFrontIntensity =
      intensityRoll === 0
        ? 'CYCLONE_DELUGE'
        : intensityRoll === 1
          ? 'HEAVY_FRONT'
          : 'PASSING_SHOWER';
    const rainfallInches =
      intensity === 'CYCLONE_DELUGE'
        ? round1(2.8 + (idx % 3) * 0.6)
        : intensity === 'HEAVY_FRONT'
          ? round1(1.5 + (idx % 2) * 0.4)
          : round1(0.6 + (idx % 2) * 0.2);
    const windGustMph =
      intensity === 'CYCLONE_DELUGE'
        ? 44 + idx * 3
        : intensity === 'HEAVY_FRONT'
          ? 28 + idx * 2
          : 16 + idx;

    fronts.push({
      id: `wx_${seasonYear}_${region.toLowerCase()}`,
      name: STORM_NAMES[(seasonYear + idx) % STORM_NAMES.length],
      region,
      startWeek,
      durationWeeks,
      intensity,
      rainfallInches,
      windGustMph,
      affectedRacecourseIds: affected,
    });
  });
  return fronts;
}

/** Computes rainfall moisture & penetrometer push from active weather fronts, honoring capital upgrades. */
export function getWeatherFrontTelemetryDelta(params: {
  course: Racecourse;
  week: number;
  weatherFronts?: RegionalWeatherFront[];
  capitalProjects?: TrackCapitalProject[];
}): {
  activeFront: RegionalWeatherFront | null;
  moistureAdd: number;
  penetrometerAdd: number;
} {
  const { course, week, weatherFronts = [], capitalProjects } = params;
  const activeFront =
    weatherFronts.find(
      (f) =>
        f.affectedRacecourseIds.includes(course.id) &&
        week >= f.startWeek &&
        week < f.startWeek + f.durationWeeks
    ) ?? null;

  if (!activeFront) {
    return { activeFront: null, moistureAdd: 0, penetrometerAdd: 0 };
  }

  const mods = getCourseCapitalModifiers(course.id, capitalProjects);
  let moistureAdd = activeFront.rainfallInches * 3.1;
  let penetrometerAdd = activeFront.rainfallInches * 0.34;

  if (mods.hasSyntheticStrip || course.surface === 'SYNTHETIC') {
    moistureAdd *= 0.25;
    penetrometerAdd *= 0.2;
  } else if (mods.hasSubDrainage) {
    moistureAdd *= 0.55;
    penetrometerAdd *= 0.45;
  }

  return {
    activeFront,
    moistureAdd: round1(moistureAdd),
    penetrometerAdd: round1(penetrometerAdd),
  };
}

/** Checks whether a turf racecourse is unsafe for turf racing under current conditions. */
export function isTurfUnsafeForRacing(course: Racecourse): boolean {
  return (
    course.surface === 'TURF' &&
    (course.currentGoing === 'HEAVY' ||
      course.telemetry.penetrometerReading >= 5.1 ||
      course.telemetry.moisturePercent >= 29)
  );
}

/** Builds an Off-the-Turf SurfaceSwitchOrder scratching turf-only specialists and estimating handle retention. */
export function createSurfaceSwitchOrder(params: {
  race: ScheduledRace;
  course: Racecourse;
  horses: Horse[];
  targetSurface: SurfaceType;
  reason: string;
}): SurfaceSwitchOrder {
  const { race, course, horses, targetSurface, reason } = params;
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const turfSpecialists = race.entries.filter((entry) => {
    const h = horsesById.get(entry.horseId);
    return h && h.preferredSurface === 'TURF' && h.stats.stamina < 80;
  }).length;
  const scratchedCount = Math.min(Math.max(0, race.entries.length - 4), turfSpecialists);
  const handleRetentionPct = Math.round(
    clamp(targetSurface === 'SYNTHETIC' ? 92 - scratchedCount * 3 : 86 - scratchedCount * 4, 62, 96)
  );

  return {
    id: `sw_${race.id}_w${race.week}_${Date.now()}`,
    raceId: race.id,
    week: race.week,
    racecourseId: course.id,
    originalSurface: course.surface,
    switchedSurface: targetSurface,
    reason,
    scratchedTurfSpecialistsCount: scratchedCount,
    handleRetentionPct,
  };
}

/**
 * Computes weather attendance drag for open-air seating vs covered Turf Club / Owners' Suites
 * based on active RegionalWeatherFront rainfall and wind gusts.
 */
export function getRegionalWeatherDrag(params: {
  course: Racecourse;
  week: number;
  weatherFronts?: RegionalWeatherFront[];
}): {
  activeFront: RegionalWeatherFront | null;
  openAirAttendanceMultiplier: number;
  coveredAttendanceMultiplier: number;
} {
  const { course, week, weatherFronts = [] } = params;
  const activeFront =
    weatherFronts.find(
      (f) =>
        f.affectedRacecourseIds.includes(course.id) &&
        week >= f.startWeek &&
        week < f.startWeek + f.durationWeeks
    ) ?? null;

  if (!activeFront) {
    return {
      activeFront: null,
      openAirAttendanceMultiplier: 1.0,
      coveredAttendanceMultiplier: 1.0,
    };
  }

  const rainDrag = activeFront.rainfallInches * 0.085;
  const windDrag = Math.max(0, activeFront.windGustMph - 18) * 0.004;
  return {
    activeFront,
    openAirAttendanceMultiplier: round1(clamp(1 - rainDrag - windDrag, 0.42, 1.0)),
    coveredAttendanceMultiplier: round1(clamp(1 - rainDrag * 0.14, 0.88, 1.0)),
  };
}
