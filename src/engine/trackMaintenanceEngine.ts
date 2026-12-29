/**
 * Turf & Track Commissioner — Track Maintenance Schedule & Course Licensing Engine
 * Pure TypeScript domain module with zero React dependencies and zero circular imports:
 *   - Soil Aeration, Rail Adjustment (0/9/18/27/36 ft), and Weather Remediation tasks
 *   - Immediate execution & scheduled weekly auto-processing
 *   - Surface telemetry mutations (cushion, moisture, penetrometer, compaction)
 *   - Full international catalog licensing with default telemetry & hospitality rows
 *   - Turn wide-trip variance modifier derived from active rail offset
 */

import type { SurfaceTelemetry } from '../types/expansion';
import type { VenueHospitalityProfile } from '../types/hospitalityAndAntiDoping';
import type { GoingCondition, Racecourse, SurfaceType } from '../types/racing';
import {
  formatRailSettingLabel,
  MAINTENANCE_TASK_LABELS,
  normalizeRailOffsetFt,
  type MaintenanceTaskType,
  type RailSettingOffsetFt,
  type TrackMaintenanceEntry,
} from '../types/trackMaintenanceAndLicensing';

export interface MaintenanceTaskSpec {
  taskType: MaintenanceTaskType;
  label: string;
  costUsd: number;
  compactionDelta: number;
  moistureDelta: number;
  penetrometerDelta: number;
  welfareSafetyBonus: number;
  railOffsetFt: RailSettingOffsetFt | null;
  summary: string;
}

export interface MaintenanceWeeklyTickResult {
  racecourses: Racecourse[];
  maintenanceLog: TrackMaintenanceEntry[];
  executedEntries: TrackMaintenanceEntry[];
  totalCostUsd: number;
  welfareDelta: number;
  newsEntries: Array<{
    category: 'RACING' | 'ECONOMY' | 'WELFARE' | 'HERITAGE';
    headline: string;
    body: string;
  }>;
}

export interface LicenseRacecourseStateInput {
  racecourses: Racecourse[];
  treasury: number;
  venueHospitality: VenueHospitalityProfile[];
  seasonYear: number;
  currentWeek: number;
}

export interface LicenseRacecourseResult {
  ok: boolean;
  error?: string;
  racecourses: Racecourse[];
  treasury: number;
  venueHospitality: VenueHospitalityProfile[];
  course?: Racecourse;
  licenseFeeUsd: number;
  newsEntry?: {
    category: 'HERITAGE';
    headline: string;
    body: string;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function mapSurfaceTelemetryToGoing(
  surface: SurfaceType,
  telemetry: SurfaceTelemetry
): GoingCondition {
  const { penetrometerReading, moisturePercent, cushionDepthInches } = telemetry;

  if (surface === 'TURF') {
    const score = penetrometerReading * 0.72 + (moisturePercent / 10) * 0.5;
    if (score < 2.85) return 'FIRM';
    if (score < 3.95) return 'GOOD';
    if (score < 5.05) return 'SOFT';
    return 'HEAVY';
  }

  if (moisturePercent >= 27 || penetrometerReading >= 4.9) return 'SLOPPY';
  if (moisturePercent >= 20 || (moisturePercent >= 18 && cushionDepthInches >= 3.8)) return 'MUDDY';
  if (moisturePercent >= 14.5 || cushionDepthInches >= 4.0) return 'GOOD';
  return 'FAST';
}

function buildDefaultTelemetryForCourse(
  course: Racecourse,
  week: number
): SurfaceTelemetry {
  if (course.telemetry) {
    return {
      ...course.telemetry,
      racecourseId: course.id,
      cushionDepthInches: round1(clamp(course.telemetry.cushionDepthInches, 2.0, 5.0)),
      moisturePercent: round1(clamp(course.telemetry.moisturePercent, 5, 35)),
      penetrometerReading: round1(clamp(course.telemetry.penetrometerReading, 2.0, 6.0)),
      compactionIndex: Math.round(clamp(course.telemetry.compactionIndex, 15, 100)),
      lastInspectedWeek: week,
    };
  }
  return {
    racecourseId: course.id,
    cushionDepthInches: course.surface === 'TURF' ? 3.5 : 3.2,
    moisturePercent: course.surface === 'TURF' ? 17 : 12,
    penetrometerReading: course.surface === 'TURF' ? 3.4 : 2.8,
    compactionIndex: course.surface === 'TURF' ? 44 : 50,
    lastInspectedWeek: week,
  };
}

function buildDefaultHospitalityProfile(course: Racecourse): VenueHospitalityProfile {
  const baseTotal = Math.round((24_000 + course.prestige * 11_500) / 500) * 500;
  const general = Math.round(baseTotal * 0.56);
  const grandstand = Math.round(baseTotal * 0.28);
  const turfClub = Math.round(baseTotal * 0.11);
  const suites = Math.max(400, baseTotal - general - grandstand - turfClub);
  const level = Math.max(1, Math.min(5, Math.round(course.prestige / 1.1)));

  return {
    racecourseId: course.id,
    totalCapacity: general + grandstand + turfClub + suites,
    tierCapacities: {
      GENERAL_ADMISSION: general,
      GRANDSTAND_RESERVED: grandstand,
      TURF_CLUB_DINING: turfClub,
      OWNERS_PRIVATE_SUITES: suites,
    },
    avgTicketPriceUsd: {
      GENERAL_ADMISSION: 24 + level * 4,
      GRANDSTAND_RESERVED: 78 + level * 14,
      TURF_CLUB_DINING: 245 + level * 42,
      OWNERS_PRIVATE_SUITES: 780 + level * 150,
    },
    hospitalityUpgradeLevel: level,
    lastAttendance: 0,
    lastGateRevenueUsd: 0,
  };
}

/**
 * Computes ground-loss multiplier for turn racing based on temporary inner rail offset.
 * Moving the rail out protects worn inside footing while gently widening turn trips.
 */
export function computeRailWideTripVariance(railOffsetFt: RailSettingOffsetFt): {
  groundLossMultiplier: number;
  wideVarianceBonus: number;
  label: string;
} {
  const safe = normalizeRailOffsetFt(railOffsetFt);
  const steps = safe / 9; // 0, 1, 2, 3, 4
  return {
    groundLossMultiplier: round1(1 + steps * 0.1),
    wideVarianceBonus: Number((steps * 0.0022).toFixed(4)),
    label: formatRailSettingLabel(safe),
  };
}

/**
 * Calculates standardized cost and physical surface telemetry deltas for a
 * requested track maintenance task on the specified racecourse.
 */
export function getMaintenanceTaskSpec(
  taskType: MaintenanceTaskType,
  course: Pick<Racecourse, 'prestige' | 'surface' | 'currentGoing'>,
  railOffsetFt?: RailSettingOffsetFt | null
): MaintenanceTaskSpec {
  const prestigeScale = 0.85 + Math.max(1, Math.min(5, course.prestige)) * 0.08;
  const isWet =
    course.currentGoing === 'HEAVY' ||
    course.currentGoing === 'SOFT' ||
    course.currentGoing === 'MUDDY' ||
    course.currentGoing === 'SLOPPY';

  if (taskType === 'SOIL_AERATION') {
    const costUsd = Math.round((68_000 * prestigeScale) / 1_000) * 1_000;
    return {
      taskType,
      label: MAINTENANCE_TASK_LABELS[taskType],
      costUsd,
      compactionDelta: course.surface === 'TURF' ? -13 : -10,
      moistureDelta: -3.5,
      penetrometerDelta: -0.4,
      welfareSafetyBonus: 2,
      railOffsetFt: null,
      summary: 'Deep-tine aeration relieves compaction and restores subsurface drainage.',
    };
  }

  if (taskType === 'RAIL_ADJUSTMENT') {
    const targetOffset = normalizeRailOffsetFt(railOffsetFt ?? 18);
    const costUsd = Math.round(((26_000 + (targetOffset / 9) * 3_500) * prestigeScale) / 1_000) * 1_000;
    const welfareBonus = targetOffset >= 27 ? 2 : targetOffset >= 9 ? 1 : 0;
    return {
      taskType,
      label: MAINTENANCE_TASK_LABELS[taskType],
      costUsd,
      compactionDelta: targetOffset >= 18 ? -4 : targetOffset >= 9 ? -2 : 0,
      moistureDelta: 0,
      penetrometerDelta: targetOffset >= 18 ? -0.1 : 0,
      welfareSafetyBonus: welfareBonus,
      railOffsetFt: targetOffset,
      summary: `Positions movable rail at ${formatRailSettingLabel(targetOffset)} to shield worn footing and adjust wide-trip variance.`,
    };
  }

  // WEATHER_REMEDIATION
  const baseRemCost = isWet ? 102_000 : 76_000;
  const costUsd = Math.round((baseRemCost * prestigeScale) / 1_000) * 1_000;
  return {
    taskType,
    label: MAINTENANCE_TASK_LABELS[taskType],
    costUsd,
    compactionDelta: -5,
    moistureDelta: isWet ? -8.5 : -4.5,
    penetrometerDelta: isWet ? -0.8 : -0.4,
    welfareSafetyBonus: isWet ? 3 : 1,
    railOffsetFt: null,
    summary: 'Pumps standing water and harrows sealed lanes following storm fronts.',
  };
}

/** Applies a completed maintenance entry's physical deltas and rail setting to a Racecourse. */
export function applyMaintenanceEntryToCourse(
  course: Racecourse,
  entry: TrackMaintenanceEntry,
  week: number
): Racecourse {
  const baseTelemetry = buildDefaultTelemetryForCourse(course, week);
  const cushionBump =
    entry.taskType === 'SOIL_AERATION'
      ? 0.2
      : entry.taskType === 'WEATHER_REMEDIATION'
        ? 0.25
        : 0;

  const nextTelemetry: SurfaceTelemetry = {
    ...baseTelemetry,
    racecourseId: course.id,
    cushionDepthInches: round1(clamp(baseTelemetry.cushionDepthInches + cushionBump, 2.0, 5.0)),
    moisturePercent: round1(clamp(baseTelemetry.moisturePercent + entry.moistureDelta, 5, 35)),
    penetrometerReading: round1(clamp(baseTelemetry.penetrometerReading + entry.penetrometerDelta, 2.0, 6.0)),
    compactionIndex: Math.round(clamp(baseTelemetry.compactionIndex + entry.compactionDelta, 15, 100)),
    lastInspectedWeek: week,
  };

  const nextRailOffset: RailSettingOffsetFt =
    entry.taskType === 'RAIL_ADJUSTMENT' && entry.railOffsetFt !== null
      ? normalizeRailOffsetFt(entry.railOffsetFt)
      : normalizeRailOffsetFt(course.activeRailOffsetFt);

  return {
    ...course,
    activeRailOffsetFt: nextRailOffset,
    telemetry: nextTelemetry,
    currentGoing: mapSurfaceTelemetryToGoing(course.surface, nextTelemetry),
  };
}

/** Builds a new SCHEDULED or immediately COMPLETED TrackMaintenanceEntry record. */
export function createTrackMaintenanceEntry(params: {
  course: Racecourse;
  seasonYear: number;
  scheduledWeek: number;
  currentWeek: number;
  taskType: MaintenanceTaskType;
  railOffsetFt?: RailSettingOffsetFt | null;
  stewardNotes?: string;
  executeImmediately?: boolean;
}): TrackMaintenanceEntry {
  const {
    course,
    seasonYear,
    currentWeek,
    taskType,
    railOffsetFt = null,
    stewardNotes,
    executeImmediately = false,
  } = params;

  const spec = getMaintenanceTaskSpec(taskType, course, railOffsetFt);
  const safeWeek = Math.max(1, Math.min(48, Math.round(executeImmediately ? currentWeek : params.scheduledWeek)));
  const cleanedNote =
    stewardNotes && stewardNotes.trim().length > 0
      ? stewardNotes.trim().slice(0, 180)
      : spec.summary;

  return {
    id: `mnt_${course.id}_y${seasonYear}_w${safeWeek}_${Date.now().toString(36)}_${Math.floor(Math.random() * 900 + 100)}`,
    racecourseId: course.id,
    seasonYear,
    scheduledWeek: safeWeek,
    completedWeek: executeImmediately ? Math.max(1, Math.min(48, Math.round(currentWeek))) : null,
    taskType,
    railOffsetFt: spec.railOffsetFt,
    costUsd: spec.costUsd,
    compactionDelta: spec.compactionDelta,
    moistureDelta: spec.moistureDelta,
    penetrometerDelta: spec.penetrometerDelta,
    welfareSafetyBonus: spec.welfareSafetyBonus,
    status: executeImmediately ? 'COMPLETED' : 'SCHEDULED',
    stewardNotes: cleanedNote,
  };
}

/** Returns total cost of SCHEDULED maintenance entries due during the given season/week. */
export function getDueMaintenanceCostUsd(
  maintenanceLog: TrackMaintenanceEntry[] | undefined,
  seasonYear: number,
  week: number
): number {
  if (!Array.isArray(maintenanceLog) || maintenanceLog.length === 0) return 0;
  let total = 0;
  for (const entry of maintenanceLog) {
    if (entry.status !== 'SCHEDULED') continue;
    const isDue =
      entry.seasonYear < seasonYear ||
      (entry.seasonYear === seasonYear && entry.scheduledWeek <= week);
    if (isDue && Number.isFinite(entry.costUsd) && entry.costUsd > 0) {
      total += Math.round(entry.costUsd);
    }
  }
  return total;
}

/**
 * Automatically executes all due SCHEDULED maintenance entries for (seasonYear, week),
 * mutating venue telemetry / rail offsets while preserving every completed record in
 * the chronological history log.
 */
export function processScheduledMaintenanceForWeek(params: {
  seasonYear: number;
  week: number;
  racecourses: Racecourse[];
  maintenanceLog: TrackMaintenanceEntry[];
}): MaintenanceWeeklyTickResult {
  const { seasonYear, week, racecourses, maintenanceLog } = params;
  const courseMap = new Map(racecourses.map((c) => [c.id, c]));
  const executedEntries: TrackMaintenanceEntry[] = [];
  const newsEntries: MaintenanceWeeklyTickResult['newsEntries'] = [];
  let totalCostUsd = 0;
  let welfareDelta = 0;

  const updatedLog: TrackMaintenanceEntry[] = maintenanceLog.map((entry) => {
    if (entry.status !== 'SCHEDULED') return entry;
    const isDue =
      entry.seasonYear < seasonYear ||
      (entry.seasonYear === seasonYear && entry.scheduledWeek <= week);
    if (!isDue) return entry;

    const course = courseMap.get(entry.racecourseId);
    if (!course) {
      return {
        ...entry,
        status: 'CANCELLED',
        stewardNotes: `${entry.stewardNotes} [Cancelled: venue unavailable]`.slice(0, 200),
      };
    }

    const updatedCourse = applyMaintenanceEntryToCourse(course, entry, week);
    courseMap.set(course.id, updatedCourse);

    const completed: TrackMaintenanceEntry = {
      ...entry,
      status: 'COMPLETED',
      completedWeek: week,
    };
    executedEntries.push(completed);
    totalCostUsd += Math.max(0, Math.round(entry.costUsd));
    welfareDelta += Math.round(entry.welfareSafetyBonus);

    const detail =
      completed.taskType === 'RAIL_ADJUSTMENT' && completed.railOffsetFt !== null
        ? `Set to ${formatRailSettingLabel(completed.railOffsetFt)}`
        : `Compaction ${updatedCourse.telemetry.compactionIndex}, moisture ${updatedCourse.telemetry.moisturePercent}%`;

    newsEntries.push({
      category: completed.welfareSafetyBonus > 0 ? 'WELFARE' : 'ECONOMY',
      headline: `Track Crew Completed ${MAINTENANCE_TASK_LABELS[completed.taskType]}: ${updatedCourse.name}`,
      body: `${detail} · Going ${updatedCourse.currentGoing} · Cost $${Math.round(completed.costUsd / 1_000)}k.`,
    });

    return completed;
  });

  const nextCourses = racecourses.map((c) => courseMap.get(c.id) ?? c);

  return {
    racecourses: nextCourses,
    maintenanceLog: updatedLog,
    executedEntries,
    totalCostUsd,
    welfareDelta,
    newsEntries,
  };
}

/**
 * Licenses an affiliated international venue from the global track catalog:
 * deducts licenseFeeUsd from treasury, flips isLicensed = true, ensures default
 * SurfaceTelemetry and VenueHospitalityProfile rows exist, and logs a news item.
 */
export function licenseRacecourse(
  state: LicenseRacecourseStateInput,
  racecourseId: string
): LicenseRacecourseResult {
  const target = state.racecourses.find((c) => c.id === racecourseId);
  if (!target) {
    return {
      ok: false,
      error: 'Racecourse not found in the global catalog.',
      racecourses: state.racecourses,
      treasury: state.treasury,
      venueHospitality: state.venueHospitality,
      licenseFeeUsd: 0,
    };
  }
  if (target.isLicensed) {
    return {
      ok: false,
      error: `${target.name} is already licensed under the Commission.`,
      racecourses: state.racecourses,
      treasury: state.treasury,
      venueHospitality: state.venueHospitality,
      course: target,
      licenseFeeUsd: 0,
    };
  }

  const fee = Math.max(0, Math.round(target.licenseFeeUsd || 0));
  if (state.treasury < fee) {
    return {
      ok: false,
      error: `Insufficient treasury to license ${target.name} ($${(fee / 1_000_000).toFixed(2)}M required).`,
      racecourses: state.racecourses,
      treasury: state.treasury,
      venueHospitality: state.venueHospitality,
      course: target,
      licenseFeeUsd: fee,
    };
  }

  const licensedCourse: Racecourse = {
    ...target,
    isLicensed: true,
    activeRailOffsetFt: normalizeRailOffsetFt(target.activeRailOffsetFt),
    telemetry: buildDefaultTelemetryForCourse(target, state.currentWeek),
  };

  const nextCourses = state.racecourses.map((c) =>
    c.id === target.id ? licensedCourse : c
  );

  const hasHospitality = state.venueHospitality.some(
    (h) => h.racecourseId === target.id
  );
  const nextHospitality = hasHospitality
    ? state.venueHospitality
    : [...state.venueHospitality, buildDefaultHospitalityProfile(licensedCourse)];

  return {
    ok: true,
    racecourses: nextCourses,
    treasury: state.treasury - fee,
    venueHospitality: nextHospitality,
    course: licensedCourse,
    licenseFeeUsd: fee,
    newsEntry: {
      category: 'HERITAGE',
      headline: `New Sanctioned Venue Licensed: ${licensedCourse.name}`,
      body: `Granted active league charter (${licensedCourse.country}, ${licensedCourse.homeRegion.replace(/_/g, ' ')}) for $${(fee / 1_000_000).toFixed(2)}M. Now unlocked for Calendar fixtures and match races.`,
    },
  };
}

/** Seeds a concise starter maintenance history log so the drawer opens with realistic records. */
export function createStarterMaintenanceLog(
  racecourses: Racecourse[],
  seasonYear = 2026,
  currentWeek = 1
): TrackMaintenanceEntry[] {
  const byId = new Map(racecourses.map((c) => [c.id, c]));
  const seeded: TrackMaintenanceEntry[] = [];

  const ascot = byId.get('crs_ascot_heath');
  if (ascot) {
    seeded.push({
      id: `mnt_seed_ascot_y${seasonYear}_w1`,
      racecourseId: ascot.id,
      seasonYear,
      scheduledWeek: Math.min(48, currentWeek + 4),
      completedWeek: null,
      taskType: 'RAIL_ADJUSTMENT',
      railOffsetFt: 18,
      costUsd: getMaintenanceTaskSpec('RAIL_ADJUSTMENT', ascot, 18).costUsd,
      compactionDelta: -4,
      moistureDelta: 0,
      penetrometerDelta: -0.1,
      welfareSafetyBonus: 1,
      status: 'SCHEDULED',
      stewardNotes: 'Planned spring turf rail shift to +18 ft to protect the inner stand rail.',
    });
  }

  const churchill = byId.get('crs_churchill_oval');
  if (churchill) {
    seeded.push({
      id: `mnt_seed_churchill_y${seasonYear}_w1`,
      racecourseId: churchill.id,
      seasonYear,
      scheduledWeek: 1,
      completedWeek: 1,
      taskType: 'SOIL_AERATION',
      railOffsetFt: null,
      costUsd: getMaintenanceTaskSpec('SOIL_AERATION', churchill).costUsd,
      compactionDelta: -10,
      moistureDelta: -3.5,
      penetrometerDelta: -0.4,
      welfareSafetyBonus: 2,
      status: 'COMPLETED',
      stewardNotes: 'Pre-season cushion aeration and lime balance inspection completed.',
    });
  }

  const longchamp = byId.get('crs_longchamp_terrace');
  if (longchamp) {
    seeded.push({
      id: `mnt_seed_longchamp_y${seasonYear}_w1`,
      racecourseId: longchamp.id,
      seasonYear,
      scheduledWeek: Math.min(48, currentWeek + 2),
      completedWeek: null,
      taskType: 'WEATHER_REMEDIATION',
      railOffsetFt: null,
      costUsd: getMaintenanceTaskSpec('WEATHER_REMEDIATION', longchamp).costUsd,
      compactionDelta: -5,
      moistureDelta: -8.5,
      penetrometerDelta: -0.8,
      welfareSafetyBonus: 3,
      status: 'SCHEDULED',
      stewardNotes: 'Standby French drain pumping crew booked ahead of early showers.',
    });
  }

  return seeded;
}

export function formatUnlicensedCourseError(course: Pick<Racecourse, 'name' | 'licenseFeeUsd'>): string {
  const feeLabel = `$${(Math.max(0, course.licenseFeeUsd) / 1_000_000).toFixed(2)}M`;
  return `${course.name} is unlicensed. License this venue in Registry → Courses (${feeLabel}) before scheduling fixtures.`;
}
