/**
 * Turf & Track Commissioner — Strict No-Repeat 48-Week Rotation Scheduler Engine
 * Pure TypeScript scheduling module (zero React, zero circular imports):
 *   - Assigns 48 distinct host racecourses across weeks 1–48 with zero back-to-back
 *     repeats and zero duplicate venues across the entire season (when pool >= 48).
 *   - Supports automatic rotation across both licensed and guest/unlicensed tracks,
 *     with transparent guestHostFeeSplit calculation for unlicensed venues.
 *   - Provides a one-click Shuffle Non-Repeating 48-Week Rotation helper that
 *     reassigns upcoming unrun weeks while preserving past/completed history.
 */

import {
  getTrackCatalogEntryById,
  getTrackDistancePresets,
} from '../data/globalTrackCatalog';
import { createStarterPostTimeSlots } from './integrityMediaEngine';
import { recomputePrepStandings } from './prepRetainerEngine';
import type { TravelRegion } from '../types/expansion';
import type { BroadcastPartner, PostTimeSlot } from '../types/integrityAndMedia';
import type { PrepStandingRow, PrepTrailSeries } from '../types/prepAndRetainers';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  RaceEntry,
  RaceGrade,
  ScheduledRace,
} from '../types/racing';

/** Standard fraction of track revenue share paid to an unlicensed guest host venue. */
export const GUEST_HOST_FEE_SPLIT_RATE = 0.25;

export interface GuestHostFeeSplitInfo {
  guestHostFeeSplitRate: number;
  unlicensedHostPerks: string;
  licensedHostPerks: string;
}

export const GUEST_HOST_FEE_SPLIT_INFO: GuestHostFeeSplitInfo = {
  guestHostFeeSplitRate: GUEST_HOST_FEE_SPLIT_RATE,
  unlicensedHostPerks:
    'Guest venues can host scheduled weekly cards automatically with a 25% guest-host fee split.',
  licensedHostPerks:
    'Licensing permanently unlocks 100% track-share retention, custom match-race booking, and capital upgrades.',
};

export interface GuestHostFeeSplitResult {
  racecourseId: string;
  isGuestVenue: boolean;
  guestFeeRate: number;
  grossHostShareUsd: number;
  guestOperatorFeeUsd: number;
  commissionerRetainedUsd: number;
}

/** Computes the revenue split when a scheduled card runs at a licensed vs guest venue. */
export function computeGuestHostFeeSplit(
  course: Pick<Racecourse, 'id' | 'isLicensed'>,
  grossHostShareUsd: number
): GuestHostFeeSplitResult {
  const safeGross = Number.isFinite(grossHostShareUsd)
    ? Math.max(0, Math.round(grossHostShareUsd))
    : 0;
  const isGuestVenue = course.isLicensed === false;
  if (!isGuestVenue) {
    return {
      racecourseId: course.id,
      isGuestVenue: false,
      guestFeeRate: 0,
      grossHostShareUsd: safeGross,
      guestOperatorFeeUsd: 0,
      commissionerRetainedUsd: safeGross,
    };
  }
  const guestOperatorFeeUsd = Math.round(safeGross * GUEST_HOST_FEE_SPLIT_RATE);
  return {
    racecourseId: course.id,
    isGuestVenue: true,
    guestFeeRate: GUEST_HOST_FEE_SPLIT_RATE,
    grossHostShareUsd: safeGross,
    guestOperatorFeeUsd,
    commissionerRetainedUsd: Math.max(0, safeGross - guestOperatorFeeUsd),
  };
}

/** Both licensed and guest/unlicensed tracks are eligible for automatic weekly rotation. */
export function isTrackEligibleForAutoRotation(_course: Racecourse): boolean {
  return true;
}

export interface ConsecutiveRepeatIssue {
  week: number;
  previousWeek: number;
  racecourseId: string;
  racecourseName: string;
}

export interface RotationValidationReport {
  isValid: boolean;
  totalWeeksCovered: number;
  uniqueVenueCount: number;
  totalFixtureCount: number;
  consecutiveRepeats: ConsecutiveRepeatIssue[];
  duplicateVenueIds: string[];
  licensedHostCount: number;
  guestHostCount: number;
}

/**
 * Inspects a schedule across weeks 1–48 to detect back-to-back host venue repeats
 * and duplicate venue assignments anywhere within the season.
 */
export function validateNoRepeatRotation(
  schedule: ScheduledRace[],
  racecourses: Racecourse[]
): RotationValidationReport {
  const courseById = new Map(racecourses.map((c) => [c.id, c]));
  const ordered = [...schedule].sort((a, b) => a.week - b.week || b.purse - a.purse);

  // Pick each week's primary (highest-purse) host venue for weekly rotation checks.
  const primaryByWeek = new Map<number, ScheduledRace>();
  for (const race of ordered) {
    const existing = primaryByWeek.get(race.week);
    if (!existing || race.purse > existing.purse) {
      primaryByWeek.set(race.week, race);
    }
  }

  const weeks = [...primaryByWeek.keys()].sort((a, b) => a - b);
  const consecutiveRepeats: ConsecutiveRepeatIssue[] = [];
  const venueUsageCounts = new Map<string, number>();
  let licensedHostCount = 0;
  let guestHostCount = 0;

  let prevWeek: number | null = null;
  let prevCourseId: string | null = null;

  for (const wk of weeks) {
    const race = primaryByWeek.get(wk);
    if (!race) continue;
    const course = courseById.get(race.racecourseId);
    if (course?.isLicensed === false) {
      guestHostCount += 1;
    } else {
      licensedHostCount += 1;
    }
    venueUsageCounts.set(
      race.racecourseId,
      (venueUsageCounts.get(race.racecourseId) ?? 0) + 1
    );
    if (prevWeek !== null && prevCourseId !== null && race.racecourseId === prevCourseId) {
      consecutiveRepeats.push({
        week: wk,
        previousWeek: prevWeek,
        racecourseId: race.racecourseId,
        racecourseName: course?.name ?? race.racecourseId,
      });
    }
    prevWeek = wk;
    prevCourseId = race.racecourseId;
  }

  const duplicateVenueIds: string[] = [];
  for (const [id, count] of venueUsageCounts.entries()) {
    if (count > 1) {
      duplicateVenueIds.push(id);
    }
  }

  return {
    isValid: consecutiveRepeats.length === 0 && duplicateVenueIds.length === 0,
    totalWeeksCovered: weeks.length,
    uniqueVenueCount: venueUsageCounts.size,
    totalFixtureCount: schedule.length,
    consecutiveRepeats,
    duplicateVenueIds,
    licensedHostCount,
    guestHostCount,
  };
}

/** Deterministic PRNG (Mulberry32) for reproducible shuffled rotations. */
function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

/**
 * Orders a candidate pool of racecourses so consecutive weeks vary disciplines and
 * regions naturally while strictly guaranteeing no back-to-back repeats and zero
 * duplicates whenever pool size >= slot count.
 */
function orderCoursesForWeeklyRotation(
  courses: Racecourse[],
  slotCount: number,
  seed: number,
  initialPrevCourseId: string | null = null,
  initialPrevDiscipline: Discipline | null = null,
  initialPrevRegion: TravelRegion | null = null
): Racecourse[] {
  if (courses.length === 0 || slotCount <= 0) return [];
  const rng = createSeededRng(seed);
  const remaining = shuffleWithRng(courses, rng);
  const selected: Racecourse[] = [];

  let prevId: string | null = initialPrevCourseId;
  let prevDisc: Discipline | null = initialPrevDiscipline;
  let prevRegion: TravelRegion | null = initialPrevRegion;

  for (let i = 0; i < slotCount; i += 1) {
    if (remaining.length === 0) {
      // Only reached if fewer than slotCount unique tracks exist in a custom save.
      const refill = shuffleWithRng(courses, rng).filter((c) => c.id !== prevId);
      remaining.push(...(refill.length > 0 ? refill : courses));
    }

    // Score remaining candidates to favor varied discipline & region transitions.
    let bestIdx = 0;
    let bestScore = -1_000;
    for (let j = 0; j < remaining.length; j += 1) {
      const candidate = remaining[j];
      if (candidate.id === prevId && remaining.length > 1) continue;
      let score = rng() * 1.4;
      if (candidate.id !== prevId) score += 100;
      if (prevDisc && candidate.discipline !== prevDisc) score += 6;
      if (prevRegion && candidate.homeRegion !== prevRegion) score += 3;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = j;
      }
    }

    const picked = remaining.splice(bestIdx, 1)[0];
    selected.push(picked);
    prevId = picked.id;
    prevDisc = picked.discipline;
    prevRegion = picked.homeRegion;
  }

  return selected;
}

function pickAuthenticDistanceForCourse(
  course: Racecourse,
  week: number,
  grade: RaceGrade
): number {
  const presets = getTrackDistancePresets(course);
  if (presets.length === 0) {
    return course.discipline === 'QUARTER_HORSE'
      ? 2.0
      : course.discipline === 'STEEPLECHASE'
        ? 24
        : 10;
  }
  // Prefer flagship middle-to-long distances for G1s and balanced variety otherwise.
  if (grade === 'G1') {
    if (course.discipline === 'QUARTER_HORSE') {
      return presets.includes(2.0) ? 2.0 : presets[presets.length - 1];
    }
    if (course.discipline === 'STEEPLECHASE') {
      return presets[Math.min(presets.length - 1, Math.floor(presets.length * 0.65))];
    }
    return presets.includes(10)
      ? 10
      : presets.includes(12)
        ? 12
        : presets[Math.floor(presets.length / 2)];
  }
  return presets[(week + course.prestige) % presets.length];
}

function pickGradeAndPurse(
  course: Racecourse,
  week: number
): { grade: RaceGrade; purse: number; isTripleCrownLeg: boolean } {
  const isMarqueeWeek =
    week === 9 ||
    week === 12 ||
    week === 16 ||
    week === 18 ||
    week === 20 ||
    week === 22 ||
    week === 24 ||
    week === 28 ||
    week === 33 ||
    week === 37 ||
    week === 41 ||
    week === 44 ||
    week === 46;

  const isTripleCrownLeg =
    (week === 16 || week === 18 || week === 20 || week === 22 || week === 24 || week === 33) &&
    (course.discipline === 'FLAT_TURF' || course.discipline === 'FLAT_DIRT');

  if (week === 48) {
    return { grade: 'MAIDEN', purse: 160_000, isTripleCrownLeg: false };
  }
  if (isTripleCrownLeg) {
    return {
      grade: 'G1',
      purse: course.prestige >= 5 ? 3_200_000 : 2_100_000,
      isTripleCrownLeg: true,
    };
  }
  if (isMarqueeWeek || (course.prestige >= 5 && week % 3 === 0)) {
    return {
      grade: 'G1',
      purse:
        course.discipline === 'QUARTER_HORSE'
          ? 1_200_000
          : course.discipline === 'HARNESS'
            ? 1_100_000
            : course.discipline === 'STEEPLECHASE'
              ? 1_450_000
              : 2_600_000,
      isTripleCrownLeg: false,
    };
  }
  if (course.prestige >= 4 && week % 2 === 0) {
    return {
      grade: 'G2',
      purse: course.discipline === 'QUARTER_HORSE' ? 480_000 : 820_000,
      isTripleCrownLeg: false,
    };
  }
  if (week % 5 === 0) {
    return {
      grade: 'LISTED',
      purse: course.discipline === 'QUARTER_HORSE' ? 210_000 : 320_000,
      isTripleCrownLeg: false,
    };
  }
  return {
    grade: 'G3',
    purse: course.discipline === 'QUARTER_HORSE' ? 290_000 : 480_000,
    isTripleCrownLeg: false,
  };
}

function buildRotationFixtureTitle(
  course: Racecourse,
  week: number,
  grade: RaceGrade,
  isTripleCrownLeg: boolean
): string {
  const shortVenue = course.name
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+Racecourse$/i, '')
    .replace(/\s+Race Course$/i, '')
    .replace(/\s+Raceway$/i, '')
    .trim();

  if (isTripleCrownLeg) {
    return `${shortVenue} Crown Stakes (W${week})`;
  }
  if (grade === 'MAIDEN') {
    return `${shortVenue} Winter Juvenile Maiden`;
  }
  switch (course.discipline) {
    case 'STEEPLECHASE':
      return grade === 'G1'
        ? `${shortVenue} Grand Chase`
        : `${shortVenue} Steeplechase Cup`;
    case 'HARNESS':
      return grade === 'G1'
        ? `${shortVenue} Championship Mile`
        : `${shortVenue} Invitational Trot`;
    case 'QUARTER_HORSE':
      return grade === 'G1'
        ? `${shortVenue} All-Star Sprint`
        : `${shortVenue} Straightaway Dash`;
    case 'FLAT_DIRT':
      return grade === 'G1'
        ? `${shortVenue} Dirt Classic`
        : `${shortVenue} Dirt Cup`;
    case 'FLAT_TURF':
    default:
      return grade === 'G1'
        ? `${shortVenue} Turf Championship`
        : `${shortVenue} Turf Stakes`;
  }
}

function buildRotationAutoEntries(params: {
  discipline: Discipline;
  horses: Horse[];
  humans: HumanActor[];
  maxFieldSize: number;
  seed: number;
}): RaceEntry[] {
  const { discipline, horses, humans, maxFieldSize, seed } = params;
  const matchedHorses = horses.filter((h) => !h.isRetired && h.discipline === discipline);
  const pool = matchedHorses.length >= 4 ? matchedHorses : horses.filter((h) => !h.isRetired);
  if (pool.length === 0) return [];

  const requiredRole = discipline === 'HARNESS' ? 'DRIVER' : 'JOCKEY';
  const matchedActors = humans.filter((a) => a.role === requiredRole && a.suspensionWeeks === 0);
  const fallbackActors = humans.filter((a) => a.role === requiredRole);
  const actorPool =
    matchedActors.length > 0
      ? matchedActors
      : fallbackActors.length > 0
        ? fallbackActors
        : humans.filter((a) => a.role !== 'TRAINER');

  const count = Math.min(maxFieldSize, pool.length);
  const offset = Math.abs(seed) % pool.length;
  const entries: RaceEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    const horse = pool[(offset + i) % pool.length];
    const actor = actorPool[(offset + i) % Math.max(1, actorPool.length)];
    entries.push({
      postPosition: i + 1,
      horseId: horse.id,
      jockeyOrDriverId: actor?.id ?? 'jck_01',
      carriedWeightLbs:
        discipline === 'STEEPLECHASE' ? 148 : discipline === 'HARNESS' ? 155 : 122,
      morningLineDecimal: Math.round((2.6 + i * 1.15) * 10) / 10,
      morningLineLabel: i === 0 ? '2-1' : `${Math.round(2 + i * 1.2)}-1`,
    });
  }
  return entries;
}

export interface RotationFixtureBlueprint {
  week: number;
  slug: string;
  name: string;
  grade: RaceGrade;
  discipline: Discipline;
  racecourseId: string;
  distanceFurlongs: number;
  purse: number;
  isTripleCrownLeg: boolean;
}

/**
 * Generates a deterministic 48-week fixture blueprint assigning a unique host
 * racecourse to every week (1–48) with zero back-to-back repeats and zero
 * duplicates across the entire season.
 */
export function buildNonRepeating48WeekBlueprints(
  racecourses: Racecourse[],
  seed = 2026048
): RotationFixtureBlueprint[] {
  const eligible = racecourses.filter(isTrackEligibleForAutoRotation);
  const orderedCourses = orderCoursesForWeeklyRotation(eligible, 48, seed);

  return orderedCourses.map((course, idx) => {
    const week = idx + 1;
    const { grade, purse, isTripleCrownLeg } = pickGradeAndPurse(course, week);
    const distanceFurlongs = pickAuthenticDistanceForCourse(course, week, grade);
    const slug = `rot_${course.id.replace(/^crs_/, '')}_w${week}`;
    const name = buildRotationFixtureTitle(course, week, grade, isTripleCrownLeg);

    return {
      week,
      slug,
      name,
      grade,
      discipline: course.discipline,
      racecourseId: course.id,
      distanceFurlongs,
      purse,
      isTripleCrownLeg,
    };
  });
}

/**
 * Materializes a full 48-week non-repeating ScheduledRace[] array from the
 * supplied racecourse pool (licensed and guest/unlicensed tracks alike).
 */
export function buildNonRepeating48WeekRotation(params: {
  seasonYear: number;
  racecourses: Racecourse[];
  horses: Horse[];
  humans: HumanActor[];
  seed?: number;
}): {
  schedule: ScheduledRace[];
  rotationReport: RotationValidationReport;
  seed: number;
} {
  const { seasonYear, racecourses, horses, humans } = params;
  const seed = params.seed ?? seasonYear * 997 + 48;
  const blueprints = buildNonRepeating48WeekBlueprints(racecourses, seed);

  const schedule: ScheduledRace[] = blueprints.map((bp, idx) => ({
    id: `race_y${seasonYear}_w${bp.week}_${bp.slug}_${idx + 1}`,
    week: bp.week,
    name: bp.name,
    grade: bp.grade,
    discipline: bp.discipline,
    racecourseId: bp.racecourseId,
    distanceFurlongs: bp.distanceFurlongs,
    purse: bp.purse,
    isTripleCrownLeg: bp.isTripleCrownLeg,
    entries: buildRotationAutoEntries({
      discipline: bp.discipline,
      horses,
      humans,
      maxFieldSize: bp.grade === 'G1' ? 10 : 8,
      seed: seed + bp.week * 19 + idx,
    }),
    results: [],
    inquiryTriggered: false,
  }));

  return {
    schedule,
    rotationReport: validateNoRepeatRotation(schedule, racecourses),
    seed,
  };
}

export interface ShuffleRotationResult {
  schedule: ScheduledRace[];
  postTimeSlots: PostTimeSlot[];
  prepSeries: PrepTrailSeries[];
  prepStandings: PrepStandingRow[];
  preservedCount: number;
  reassignedCount: number;
  rotationReport: RotationValidationReport;
  seed: number;
}

function recalculateRotationPostTimeSlots(
  schedule: ScheduledRace[],
  existingSlots: PostTimeSlot[],
  racecourses: Racecourse[],
  broadcastPartners: BroadcastPartner[]
): PostTimeSlot[] {
  const baseline = createStarterPostTimeSlots(schedule, racecourses, broadcastPartners);
  const existingByRace = new Map(existingSlots.map((s) => [s.raceId, s]));
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const racesById = new Map(schedule.map((r) => [r.id, r]));

  const merged: PostTimeSlot[] = baseline.map((fresh) => {
    const prev = existingByRace.get(fresh.raceId);
    if (!prev) return fresh;
    return {
      ...prev,
      week: fresh.week,
    };
  });

  return merged.map((slot) => {
    const race = racesById.get(slot.raceId);
    const isMarquee = Boolean(race && (race.grade === 'G1' || race.isTripleCrownLeg));
    const myRegion = race ? coursesById.get(race.racecourseId)?.homeRegion : undefined;

    let overlapCount = 0;
    let crossRegionBoost = 0;
    for (const other of merged) {
      if (other.raceId === slot.raceId || other.week !== slot.week) continue;
      const otherRace = racesById.get(other.raceId);
      const otherIsMarquee = Boolean(
        otherRace && (otherRace.grade === 'G1' || otherRace.isTripleCrownLeg)
      );
      const diff = Math.abs(other.postTimeMinuteOfDay - slot.postTimeMinuteOfDay);
      if (diff <= 45 && (isMarquee || otherIsMarquee)) {
        overlapCount += 1;
      } else if (
        diff >= 90 &&
        otherRace &&
        coursesById.get(otherRace.racecourseId)?.homeRegion !== myRegion
      ) {
        crossRegionBoost += 0.04;
      }
    }

    const primeWindowBonus =
      slot.postTimeMinuteOfDay >= 780 && slot.postTimeMinuteOfDay <= 1110 ? 0.08 : -0.05;
    const penalty = overlapCount * 0.14;
    const ratingMultiplier = Math.max(
      0.68,
      Math.min(
        1.28,
        Math.round(
          (1.0 + primeWindowBonus + Math.min(0.12, crossRegionBoost) - penalty) * 100
        ) / 100
      )
    );

    return {
      ...slot,
      overlapClashCount: overlapCount,
      ratingMultiplier,
    };
  });
}

/**
 * One-click Shuffle Non-Repeating 48-Week Rotation helper.
 * Preserves completed/past weeks (week < currentWeek or results.length > 0),
 * excludes every venue already hosted this season, and assigns each remaining
 * upcoming week (currentWeek..48) a distinct unused track with zero back-to-back
 * repeats and rebuilt postTimeSlots & prepSeries references.
 */
export function shuffleNonRepeating48WeekRotation(params: {
  seasonYear: number;
  currentWeek: number;
  schedule: ScheduledRace[];
  racecourses: Racecourse[];
  horses: Horse[];
  humans: HumanActor[];
  postTimeSlots: PostTimeSlot[];
  broadcastPartners: BroadcastPartner[];
  prepSeries: PrepTrailSeries[];
  seed?: number;
}): ShuffleRotationResult {
  const {
    seasonYear,
    currentWeek,
    schedule,
    racecourses,
    horses,
    humans,
    postTimeSlots,
    broadcastPartners,
    prepSeries,
  } = params;

  const safeCurrentWeek = Math.max(1, Math.min(48, Math.round(currentWeek)));
  const seed = params.seed ?? (Date.now() ^ (seasonYear * 2654435761)) >>> 0;

  const preservedRaces = schedule
    .filter((r) => r.week < safeCurrentWeek || r.results.length > 0)
    .sort((a, b) => a.week - b.week || b.purse - a.purse);

  const usedVenueIds = new Set<string>(preservedRaces.map((r) => r.racecourseId));
  const preservedWeeks = new Set<number>(preservedRaces.map((r) => r.week));

  const latestPreserved =
    preservedRaces.length > 0 ? preservedRaces[preservedRaces.length - 1] : null;
  const courseById = new Map(racecourses.map((c) => [c.id, c]));
  const lastCourse = latestPreserved ? courseById.get(latestPreserved.racecourseId) : undefined;

  const remainingWeeks: number[] = [];
  for (let w = safeCurrentWeek; w <= 48; w += 1) {
    if (!preservedWeeks.has(w)) {
      remainingWeeks.push(w);
    }
  }

  const unusedEligible = racecourses.filter(
    (c) => isTrackEligibleForAutoRotation(c) && !usedVenueIds.has(c.id)
  );
  const candidatePool =
    unusedEligible.length >= remainingWeeks.length
      ? unusedEligible
      : [
          ...unusedEligible,
          ...racecourses.filter(
            (c) =>
              isTrackEligibleForAutoRotation(c) &&
              usedVenueIds.has(c.id) &&
              c.id !== lastCourse?.id
          ),
        ];

  const orderedUpcomingCourses = orderCoursesForWeeklyRotation(
    candidatePool,
    remainingWeeks.length,
    seed,
    lastCourse?.id ?? null,
    lastCourse?.discipline ?? null,
    lastCourse?.homeRegion ?? null
  );

  const newlyScheduled: ScheduledRace[] = remainingWeeks.map((week, idx) => {
    const course = orderedUpcomingCourses[idx];
    const { grade, purse, isTripleCrownLeg } = pickGradeAndPurse(course, week);
    const catalogMeta = getTrackCatalogEntryById(course.id);
    const distanceFurlongs = pickAuthenticDistanceForCourse(course, week, grade);
    const slug = `shuf_${course.id.replace(/^crs_/, '')}_w${week}`;
    const name = buildRotationFixtureTitle(course, week, grade, isTripleCrownLeg);
    const regionHint = catalogMeta?.homeRegion ?? course.homeRegion;

    return {
      id: `race_y${seasonYear}_w${week}_${slug}_${seed % 10000}_${idx + 1}`,
      week,
      name,
      grade,
      discipline: course.discipline,
      racecourseId: course.id,
      distanceFurlongs,
      purse,
      isTripleCrownLeg,
      entries: buildRotationAutoEntries({
        discipline: course.discipline,
        horses,
        humans,
        maxFieldSize: grade === 'G1' ? 10 : 8,
        seed: seed + week * 31 + regionHint.length * 7 + idx,
      }),
      results: [],
      inquiryTriggered: false,
    };
  });

  const mergedSchedule = [...preservedRaces, ...newlyScheduled].sort(
    (a, b) => a.week - b.week || b.purse - a.purse
  );
  const validRaceIds = new Set(mergedSchedule.map((r) => r.id));

  const updatedPrepSeries: PrepTrailSeries[] = prepSeries.map((series) => {
    const validTarget = validRaceIds.has(series.targetChampionshipRaceId)
      ? series.targetChampionshipRaceId
      : mergedSchedule.find((r) => r.discipline === series.discipline && r.grade === 'G1')?.id ??
        mergedSchedule.find((r) => r.discipline === series.discipline)?.id ??
        mergedSchedule[0]?.id ??
        series.targetChampionshipRaceId;

    const validPreps = series.prepRaceIds.filter((id) => validRaceIds.has(id));
    if (validPreps.length === 0) {
      const targetRace = mergedSchedule.find((r) => r.id === validTarget);
      const fallbackPreps = mergedSchedule
        .filter(
          (r) =>
            r.discipline === series.discipline &&
            r.id !== validTarget &&
            (!targetRace || r.week < targetRace.week)
        )
        .slice(-3)
        .map((r) => r.id);
      return {
        ...series,
        targetChampionshipRaceId: validTarget,
        prepRaceIds: fallbackPreps,
      };
    }

    return {
      ...series,
      targetChampionshipRaceId: validTarget,
      prepRaceIds: validPreps,
    };
  });

  const updatedPostTimeSlots = recalculateRotationPostTimeSlots(
    mergedSchedule,
    postTimeSlots,
    racecourses,
    broadcastPartners
  );

  const updatedPrepStandings = recomputePrepStandings(
    updatedPrepSeries,
    mergedSchedule,
    horses,
    racecourses
  );

  return {
    schedule: mergedSchedule,
    postTimeSlots: updatedPostTimeSlots,
    prepSeries: updatedPrepSeries,
    prepStandings: updatedPrepStandings,
    preservedCount: preservedRaces.length,
    reassignedCount: newlyScheduled.length,
    rotationReport: validateNoRepeatRotation(mergedSchedule, racecourses),
    seed,
  };
}
