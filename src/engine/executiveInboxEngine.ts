/**
 * Turf & Track Commissioner — Executive Inbox Triage & Trend Aggregation Engine
 * Pure TypeScript logic (type-only imports, zero React dependencies) providing:
 *   1. Cross-module GuidedInboxItem generation sorted CRITICAL_BLOCKER -> HIGH_PRIORITY -> ROUTINE_REVIEW.
 *   2. Non-destructive weekly deferral key helpers, predicates, and summary counts.
 *   3. Rolling WeeklyExecutiveSnapshot builder capped at MAX_EXECUTIVE_HISTORY_WEEKS (96).
 *   4. Baseline snapshot seeding for brand-new saves and v12 migration backfills.
 */

import type {
  DeferredInboxIdsByWeek,
  GuidedInboxItem,
  GuidedInboxSummary,
  InboxSeverity,
  WeeklyExecutiveSnapshot,
} from '../types/executiveInbox';
import type { VetInspectionRecord } from '../types/expansion';
import type {
  ProtestHearingCase,
  RegionalWeatherFront,
} from '../types/filmRoomAndWeather';
import type { AntiDopingSample } from '../types/hospitalityAndAntiDoping';
import type {
  IntegrityCase,
  OddsDriftAlert,
  PostTimeSlot,
} from '../types/integrityAndMedia';
import type { LaborGuildState } from '../types/laborAndFixedOdds';
import type { Horse, Racecourse, ScheduledRace } from '../types/racing';
import type { CrossBorderLicenseRequest } from '../types/reciprocityAndExotics';
import type { MediaRenewalTalk } from '../types/renewalsAndRecords';
import type {
  PressConferenceSession,
  SummitResolution,
} from '../types/summitAndPress';

export const MAX_EXECUTIVE_HISTORY_WEEKS = 96;
export const UNSAFE_TURF_PENETROMETER_THRESHOLD = 4.6;

export interface BuildGuidedInboxInput {
  seasonYear: number;
  currentWeek: number;
  horses: Horse[];
  racecourses: Racecourse[];
  schedule: ScheduledRace[];
  vetRecords: VetInspectionRecord[];
  protestCases: ProtestHearingCase[];
  dopingSamples: AntiDopingSample[];
  integrityCases: IntegrityCase[];
  oddsAlerts: OddsDriftAlert[];
  weatherFronts: RegionalWeatherFront[];
  laborGuilds: LaborGuildState[];
  licenseRequests: CrossBorderLicenseRequest[];
  postTimeSlots: PostTimeSlot[];
  pressSessions: PressConferenceSession[];
  renewalTalks: MediaRenewalTalk[];
  summitResolutions: SummitResolution[];
  /** Optional map of `${seasonYear}-W${week}` -> deferred inbox item IDs. */
  deferredInboxIdsByWeek?: DeferredInboxIdsByWeek;
}

const SEVERITY_RANK: Record<InboxSeverity, number> = {
  CRITICAL_BLOCKER: 0,
  HIGH_PRIORITY: 1,
  ROUTINE_REVIEW: 2,
};

const WEEK_KEY_PATTERN = /^\d{4}-W([1-9]|[1-3]\d|4[0-8])$/;

/** Builds the canonical weekly deferral bucket key: `${seasonYear}-W${week}`. */
export function formatDeferredInboxWeekKey(seasonYear: number, week: number): string {
  const safeYear = Math.max(1950, Math.round(Number.isFinite(seasonYear) ? seasonYear : 2026));
  const safeWeek = Math.max(1, Math.min(48, Math.round(Number.isFinite(week) ? week : 1)));
  return `${safeYear}-W${safeWeek}`;
}

/** True when an item blocks advancing to Race Day or is a CRITICAL_BLOCKER. */
export function isCriticalBlockerItem(item: GuidedInboxItem): boolean {
  return item.isAdvanceBlocker || item.severity === 'CRITICAL_BLOCKER';
}

/** True strictly for non-blocking ROUTINE_REVIEW items. */
export function isRoutineReviewOnlyDeferrable(item: GuidedInboxItem): boolean {
  return item.isAdvanceBlocker === false && item.severity === 'ROUTINE_REVIEW';
}

/**
 * True for every item eligible for non-critical auto-deferral:
 * both ROUTINE_REVIEW and non-blocking HIGH_PRIORITY items.
 * Never matches CRITICAL_BLOCKER or isAdvanceBlocker: true items.
 */
export function isDeferrableNonCriticalItem(item: GuidedInboxItem): boolean {
  return item.isAdvanceBlocker === false && item.severity !== 'CRITICAL_BLOCKER';
}

/** Returns IDs of all non-blocking, non-critical items (ROUTINE_REVIEW + non-blocking HIGH_PRIORITY). */
export function getDeferrableNonCriticalIds(items: GuidedInboxItem[]): string[] {
  return items.filter(isDeferrableNonCriticalItem).map((item) => item.id);
}

/** Returns IDs of all non-blocking ROUTINE_REVIEW items only. */
export function getRoutineReviewDeferrableIds(items: GuidedInboxItem[]): string[] {
  return items.filter(isRoutineReviewOnlyDeferrable).map((item) => item.id);
}

/**
 * Validates and normalizes a raw deferredInboxIdsByWeek record from persistence.
 * Ensures keys match `${seasonYear}-W${week}`, IDs are unique non-empty strings,
 * and empty buckets are omitted.
 */
export function sanitizeDeferredInboxIdsByWeek(
  raw: unknown
): { sanitized: DeferredInboxIdsByWeek; repairedCount: number } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { sanitized: {}, repairedCount: raw === undefined || raw === null ? 0 : 1 };
  }
  const record = raw as Record<string, unknown>;
  const sanitized: DeferredInboxIdsByWeek = {};
  let repairedCount = 0;

  for (const [key, value] of Object.entries(record)) {
    if (!WEEK_KEY_PATTERN.test(key) || !Array.isArray(value)) {
      repairedCount += 1;
      continue;
    }
    const seen = new Set<string>();
    const cleanIds: string[] = [];
    for (const entry of value) {
      if (typeof entry === 'string' && entry.trim().length > 0) {
        const trimmed = entry.trim();
        if (!seen.has(trimmed)) {
          seen.add(trimmed);
          cleanIds.push(trimmed);
        } else {
          repairedCount += 1;
        }
      } else {
        repairedCount += 1;
      }
    }
    if (cleanIds.length > 0) {
      sanitized[key] = cleanIds;
    } else if (value.length > 0) {
      repairedCount += 1;
    }
  }

  return { sanitized, repairedCount };
}

function formatRoleLabel(role: string): string {
  return role
    .split('_')
    .map((p) => (p.length > 0 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p))
    .join(' ');
}

function formatRegionLabel(region: string): string {
  return region.replace(/_/g, ' ');
}

function collectRawGuidedInboxItems(
  input: Omit<BuildGuidedInboxInput, 'deferredInboxIdsByWeek'>
): GuidedInboxItem[] {
  const {
    currentWeek,
    horses,
    racecourses,
    schedule,
    vetRecords,
    protestCases,
    dopingSamples,
    integrityCases,
    oddsAlerts,
    weatherFronts,
    laborGuilds,
    licenseRequests,
    postTimeSlots,
    pressSessions,
    renewalTalks,
    summitResolutions,
  } = input;

  const horseById = new Map(horses.map((h) => [h.id, h]));
  const courseById = new Map(racecourses.map((c) => [c.id, c]));
  const raceById = new Map(schedule.map((r) => [r.id, r]));

  const items: GuidedInboxItem[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: GuidedInboxItem) => {
    if (seenIds.has(item.id)) return;
    seenIds.add(item.id);
    items.push(item);
  };

  // 1. MANDATORY_SCRATCH vet records awaiting confirmation (CRITICAL_BLOCKER)
  for (const rec of vetRecords) {
    if (rec.status !== 'MANDATORY_SCRATCH') continue;
    if (rec.week < currentWeek - 1 && !rec.appealFiled) continue;
    const horseName = horseById.get(rec.horseId)?.name ?? rec.horseId;
    const raceName = raceById.get(rec.raceId)?.name ?? rec.raceId;
    pushUnique({
      id: `inbox_vet_${rec.id}`,
      severity: 'CRITICAL_BLOCKER',
      domain: 'WELFARE_VET',
      title: `Confirm Mandatory Vet Scratch: ${horseName}`,
      summary: `Asymmetry ${rec.strideAsymmetry}/100 (${rec.fetlockHeatFlag ? 'fetlock heat flagged' : `${rec.heartRecoveryBpm} BPM recovery`}) ahead of ${raceName}.`,
      impactPreview: 'Upholding scratch protects Equine Welfare (+2) and prevents catastrophic breakdown risk.',
      targetViewTab: 'OPERATIONS',
      targetEntityId: rec.id,
      isAdvanceBlocker: true,
      quickActionLabel: 'Uphold Scratch',
      quickActionKind: 'UPHOLD_VET_SCRATCH',
    });
  }

  // 2. Open ProtestHearingCase items (CRITICAL_BLOCKER)
  for (const protest of protestCases) {
    if (protest.ruling !== 'OPEN') continue;
    const raceName = raceById.get(protest.raceId)?.name ?? protest.raceId;
    const appellant = horseById.get(protest.appellantHorseId)?.name ?? protest.appellantHorseId;
    const respondent = horseById.get(protest.respondentHorseId)?.name ?? protest.respondentHorseId;
    pushUnique({
      id: `inbox_protest_${protest.id}`,
      severity: 'CRITICAL_BLOCKER',
      domain: 'INTEGRITY',
      title: `Open Protest Hearing: ${raceName}`,
      summary: `${appellant} alleges ${formatRoleLabel(protest.category)} by ${respondent} (margin ${protest.marginAtWireLengths.toFixed(2)}L).`,
      impactPreview: 'Entering a precedent-aware ruling finalizes purse distribution and public trust.',
      targetViewTab: 'FILM_WEATHER',
      targetEntityId: protest.id,
      isAdvanceBlocker: true,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  // 3. Adverse A-samples in dopingSamples awaiting split-B confirmation (CRITICAL_BLOCKER)
  for (const sample of dopingSamples) {
    if (
      sample.aSampleResult !== 'ADVERSE_ANALYTICAL' ||
      sample.bSampleStatus === 'CONFIRMED_POSITIVE' ||
      sample.bSampleStatus === 'CLEARED_NEGATIVE'
    ) {
      continue;
    }
    const horseName = horseById.get(sample.horseId)?.name ?? sample.horseId;
    const canOrderSplit = sample.bSampleStatus === 'NOT_REQUESTED';
    pushUnique({
      id: `inbox_doping_${sample.id}`,
      severity: 'CRITICAL_BLOCKER',
      domain: 'INTEGRITY',
      title: `Adverse A-Sample (${sample.chainOfCustodyCode}): ${horseName}`,
      summary: `${sample.detectedSubstanceClass ?? 'Prohibited agent'} flagged; split-B status is ${formatRoleLabel(sample.bSampleStatus)}.`,
      impactPreview: 'Split-B confirmation enforces strict due process and triggers press transparency review.',
      targetViewTab: 'HOSPITALITY_LAB',
      targetEntityId: sample.id,
      isAdvanceBlocker: true,
      quickActionLabel: canOrderSplit ? 'Order Split-B' : null,
      quickActionKind: canOrderSplit ? 'ORDER_SPLIT_B_SAMPLE' : null,
    });
  }

  // 4. Active backstretch labor stoppages / strike notices
  for (const guild of laborGuilds) {
    if (guild.status !== 'ACTIVE_STOPPAGE' && guild.status !== 'STRIKE_NOTICE') continue;
    const isStoppage = guild.status === 'ACTIVE_STOPPAGE';
    pushUnique({
      id: `inbox_labor_${guild.id}`,
      severity: isStoppage ? 'CRITICAL_BLOCKER' : 'HIGH_PRIORITY',
      domain: 'LABOR',
      title: `${isStoppage ? 'Active Stoppage' : 'Strike Notice'}: ${formatRoleLabel(guild.role)} (${formatRegionLabel(guild.region)})`,
      summary: `${guild.memberCount} workers · morale ${guild.morale}/100 · strike risk ${guild.strikeRiskPct}%.`,
      impactPreview: isStoppage
        ? 'Active stoppages suppress gate handle and require CBA bargaining before advancing.'
        : 'Negotiating wage index or dorm upgrades prevents an imminent work stoppage.',
      targetViewTab: 'LABOR_BOOKIES',
      targetEntityId: guild.id,
      isAdvanceBlocker: isStoppage,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  // 5. Active IntegrityCase files (HIGH_PRIORITY)
  for (const c of integrityCases) {
    if (c.status !== 'INVESTIGATING') continue;
    const raceName = raceById.get(c.raceId)?.name ?? c.raceId;
    pushUnique({
      id: `inbox_case_${c.id}`,
      severity: 'HIGH_PRIORITY',
      domain: 'INTEGRITY',
      title: `Integrity Case: ${formatRoleLabel(c.chargeType)}`,
      summary: `Opened W${c.openedWeek} on ${raceName} · target ${formatRoleLabel(c.targetRole)} · evidence ${c.evidenceScore}/100.`,
      impactPreview: 'Closing cases strengthens Board Confidence and broadcast renewal leverage.',
      targetViewTab: 'MEDIA_INTEGRITY',
      targetEntityId: c.id,
      isAdvanceBlocker: false,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  // 6. Odds-drift alerts (CRITICAL = HIGH_PRIORITY, ELEVATED/LOW = ROUTINE_REVIEW with dismiss quick action)
  for (const alert of oddsAlerts) {
    if (alert.status !== 'OPEN') continue;
    const horseName = horseById.get(alert.horseId)?.name ?? alert.horseId;
    const isCritical = alert.severity === 'CRITICAL';
    pushUnique({
      id: `inbox_alert_${alert.id}`,
      severity: isCritical ? 'HIGH_PRIORITY' : 'ROUTINE_REVIEW',
      domain: 'INTEGRITY',
      title: `${alert.severity} Odds Drift: ${horseName}`,
      summary: `ML ${alert.morningLineOdds.toFixed(1)} -> Close ${alert.closingOdds.toFixed(1)} (${alert.driftRatio.toFixed(2)}x) in ${formatRoleLabel(alert.poolChannel)}.`,
      impactPreview: isCritical
        ? 'Unresolved critical drift alerts lower the integrity audit score.'
        : 'Low/elevated drift can be cleared swiftly if consistent with paddock updates.',
      targetViewTab: 'MEDIA_INTEGRITY',
      targetEntityId: alert.id,
      isAdvanceBlocker: false,
      quickActionLabel: isCritical ? null : 'Dismiss Alert',
      quickActionKind: isCritical ? null : 'DISMISS_LOW_ALERT',
    });
  }

  // 7. Turf racecourses impacted by an active RegionalWeatherFront exceeding safe penetrometerReading
  const activeFronts = weatherFronts.filter(
    (f) => currentWeek >= f.startWeek && currentWeek < f.startWeek + f.durationWeeks
  );
  for (const front of activeFronts) {
    for (const courseId of front.affectedRacecourseIds) {
      const course = courseById.get(courseId);
      if (!course || course.surface !== 'TURF') continue;
      const pen = course.telemetry?.penetrometerReading ?? 3.3;
      if (pen < UNSAFE_TURF_PENETROMETER_THRESHOLD) continue;
      pushUnique({
        id: `inbox_weather_${front.id}_${course.id}`,
        severity: 'HIGH_PRIORITY',
        domain: 'WEATHER_SURFACE',
        title: `Waterlogged Turf Alert: ${course.name}`,
        summary: `${front.name} (${front.rainfallInches.toFixed(1)}" rain) pushed penetrometer to ${pen.toFixed(1)} (safe < ${UNSAFE_TURF_PENETROMETER_THRESHOLD.toFixed(1)}).`,
        impactPreview: 'Consider Off-the-Turf switching or postponing affected grass fixtures.',
        targetViewTab: 'FILM_WEATHER',
        targetEntityId: course.id,
        isAdvanceBlocker: false,
        quickActionLabel: null,
        quickActionKind: null,
      });
    }
  }

  // 8. Overlapping broadcast post-time slots (overlapClashCount > 0)
  for (const slot of postTimeSlots) {
    if (slot.overlapClashCount <= 0 || slot.week < currentWeek) continue;
    const raceName = raceById.get(slot.raceId)?.name ?? slot.raceId;
    pushUnique({
      id: `inbox_slot_${slot.raceId}`,
      severity: 'HIGH_PRIORITY',
      domain: 'MEDIA_ECONOMY',
      title: `Broadcast Clash: ${raceName}`,
      summary: `W${slot.week} post time overlaps ${slot.overlapClashCount} marquee card(s) (rating ×${slot.ratingMultiplier.toFixed(2)}).`,
      impactPreview: 'Shifting post time by +30 min recovers simulcast audience multiplier.',
      targetViewTab: 'MEDIA_INTEGRITY',
      targetEntityId: slot.raceId,
      isAdvanceBlocker: false,
      quickActionLabel: 'Shift +30m',
      quickActionKind: 'SHIFT_CLASHING_POST_TIME',
    });
  }

  // 9. Unanswered Press Conference sessions
  for (const session of pressSessions) {
    if (session.status !== 'PENDING') continue;
    pushUnique({
      id: `inbox_press_${session.id}`,
      severity: 'HIGH_PRIORITY',
      domain: 'GOVERNANCE',
      title: `Press Room: ${session.headline}`,
      summary: `${session.outletName} (${session.reporterName}) awaits your official response.`,
      impactPreview: 'Your statement directly shifts Public Trust and Board Confidence.',
      targetViewTab: 'SUMMIT_PRESS',
      targetEntityId: session.id,
      isAdvanceBlocker: false,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  // 10. Pending CrossBorderLicenseRequest permits (ROUTINE_REVIEW)
  for (const req of licenseRequests) {
    if (req.status !== 'PENDING') continue;
    const raceName = raceById.get(req.targetRaceId)?.name ?? req.targetRaceId;
    pushUnique({
      id: `inbox_permit_${req.id}`,
      severity: 'ROUTINE_REVIEW',
      domain: 'GOVERNANCE',
      title: `Cross-Border Permit: ${formatRegionLabel(req.originRegion)} -> ${formatRegionLabel(req.targetRegion)}`,
      summary: `Requested W${req.requestedWeek} for ${raceName} (${req.activeSuspensionDays} suspension day(s) active).`,
      impactPreview: 'Approving clean permits raises reciprocity revenue; bans uphold treaty parity.',
      targetViewTab: 'RECIPROCITY_POOLS',
      targetEntityId: req.id,
      isAdvanceBlocker: false,
      quickActionLabel: req.activeSuspensionDays === 0 ? 'Approve Permit' : null,
      quickActionKind: req.activeSuspensionDays === 0 ? 'APPROVE_GUEST_PERMIT' : null,
    });
  }

  // 11. Open Media Renewal Talks (ROUTINE_REVIEW)
  for (const talk of renewalTalks) {
    if (talk.status !== 'PENDING' && talk.status !== 'COUNTERED') continue;
    pushUnique({
      id: `inbox_renewal_${talk.id}`,
      severity: 'ROUTINE_REVIEW',
      domain: 'MEDIA_ECONOMY',
      title: `Broadcast Renewal Negotiation (S${talk.seasonYear})`,
      summary: `${talk.contractYears}-yr term · ${talk.roundsRemaining} round(s) left · ${formatRoleLabel(talk.requiredConcession)} requested.`,
      impactPreview: 'Closing renewals secures multi-season guaranteed simulcast fees.',
      targetViewTab: 'GOVERNANCE',
      targetEntityId: talk.id,
      isAdvanceBlocker: false,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  // 12. Open Global Stewards' Summit resolutions (ROUTINE_REVIEW)
  for (const res of summitResolutions) {
    if (res.status !== 'ON_FLOOR' && res.status !== 'DRAFT') continue;
    pushUnique({
      id: `inbox_summit_${res.id}`,
      severity: 'ROUTINE_REVIEW',
      domain: 'GOVERNANCE',
      title: `Summit Resolution: ${res.title}`,
      summary: `${formatRoleLabel(res.status)} · ${res.supermajorityRequiredPct}% supermajority threshold · target ${res.targetStrictness}.`,
      impactPreview: 'Ratified resolutions grant lasting international integrity & compliance bonuses.',
      targetViewTab: 'SUMMIT_PRESS',
      targetEntityId: res.id,
      isAdvanceBlocker: false,
      quickActionLabel: null,
      quickActionKind: null,
    });
  }

  items.sort((a, b) => {
    const sevDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (sevDiff !== 0) return sevDiff;
    if (a.isAdvanceBlocker !== b.isAdvanceBlocker) return a.isAdvanceBlocker ? -1 : 1;
    return a.title.localeCompare(b.title);
  });

  return items;
}

/**
 * Evaluates active and deferred inbox items for the current week, ensuring
 * CRITICAL_BLOCKER / isAdvanceBlocker items are never suppressed by deferrals.
 */
export function buildGuidedInboxSummary(input: BuildGuidedInboxInput): GuidedInboxSummary {
  const allItems = collectRawGuidedInboxItems(input);
  const weekKey = formatDeferredInboxWeekKey(input.seasonYear, input.currentWeek);
  const rawDeferredIds = input.deferredInboxIdsByWeek?.[weekKey] ?? [];
  const deferredSet = new Set(rawDeferredIds);

  const activeItems: GuidedInboxItem[] = [];
  const deferredIdsThisWeek: string[] = [];

  for (const item of allItems) {
    if (!isCriticalBlockerItem(item) && deferredSet.has(item.id)) {
      deferredIdsThisWeek.push(item.id);
    } else {
      activeItems.push(item);
    }
  }

  return {
    activeItems,
    allItems,
    deferredIdsThisWeek,
    deferredCountThisWeek: deferredIdsThisWeek.length,
    blockerCount: activeItems.filter(isCriticalBlockerItem).length,
    deferrableNonCriticalCount: activeItems.filter(isDeferrableNonCriticalItem).length,
    routineReviewDeferrableCount: activeItems.filter(isRoutineReviewOnlyDeferrable).length,
  };
}

/**
 * Scans active state across all existing modules and emits a deduplicated,
 * severity-sorted queue of active GuidedInboxItem entries. Excludes non-critical
 * IDs present in the current week's `deferredInboxIdsByWeek` bucket when supplied.
 */
export function buildGuidedWeeklyInbox(input: BuildGuidedInboxInput): GuidedInboxItem[] {
  return buildGuidedInboxSummary(input).activeItems;
}

function clampMetric(value: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function safeUsd(value: number, fallback = 0): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(0, Math.round(num));
}

/** Builds a clean rolling label like "Y1 W12" relative to base season 2026. */
export function formatExecutiveWeekLabel(seasonYear: number, week: number): string {
  const yearIndex = Math.max(1, seasonYear - 2025);
  return `Y${yearIndex} W${week}`;
}

/** Creates a single baseline WeeklyExecutiveSnapshot for Week 1 on new saves or migration backfills. */
export function createBaselineExecutiveSnapshot(params: {
  seasonYear: number;
  week?: number;
  treasuryUsd: number;
  publicTrust: number;
  horseWelfareRating: number;
  boardConfidenceOffset?: number;
  pariMutuelHandleUsd?: number;
  fixedOddsTurnoverUsd?: number;
}): WeeklyExecutiveSnapshot {
  const week = Math.max(1, Math.min(48, Math.round(params.week ?? 1)));
  const boardConf = clampMetric(
    (params.publicTrust + params.horseWelfareRating) / 2 + (params.boardConfidenceOffset ?? 0),
    80
  );
  return {
    seasonYear: params.seasonYear,
    week,
    label: formatExecutiveWeekLabel(params.seasonYear, week),
    treasuryUsd: Math.round(
      typeof params.treasuryUsd === 'number' && Number.isFinite(params.treasuryUsd)
        ? params.treasuryUsd
        : 14_500_000
    ),
    pariMutuelHandleUsd: safeUsd(params.pariMutuelHandleUsd ?? 12_400_000, 12_400_000),
    fixedOddsTurnoverUsd: safeUsd(params.fixedOddsTurnoverUsd ?? 2_850_000, 2_850_000),
    publicTrust: clampMetric(params.publicTrust, 82),
    horseWelfareRating: clampMetric(params.horseWelfareRating, 86),
    boardConfidence: boardConf,
  };
}

/**
 * Appends one WeeklyExecutiveSnapshot while replacing duplicate (seasonYear, week)
 * entries and capping rolling history at MAX_EXECUTIVE_HISTORY_WEEKS (96).
 */
export function appendExecutiveSnapshot(
  existing: WeeklyExecutiveSnapshot[],
  next: WeeklyExecutiveSnapshot
): WeeklyExecutiveSnapshot[] {
  const deduped = existing.filter(
    (item) => !(item.seasonYear === next.seasonYear && item.week === next.week)
  );
  const combined = [...deduped, next];
  combined.sort((a, b) => a.seasonYear - b.seasonYear || a.week - b.week);
  return combined.slice(-MAX_EXECUTIVE_HISTORY_WEEKS);
}
