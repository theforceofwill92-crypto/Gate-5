/**
 * Turf & Track Commissioner — Governance, QA Audit & Season Report Engine
 * Pure TypeScript logic providing:
 *   1. Save-state schema migration, orphan-reference repair, and numeric clamping
 *      emitting DiagnosticCheckResult[] across all Prompts 1–10+ collections.
 *   2. RulebookPolicy strictness management & soft-clamped economic modifiers.
 *   3. End-of-season four-pillar grading & Board Confidence tenure evaluation.
 */

import type { WeeklyFinancialReport } from './economyEngine';
import {
  computeFixedOddsIntegrityFeedBonus,
  computeReciprocityIntegrityBonus,
  createDefaultWageringCaps,
  createStarterBroadcastPartners,
  createStarterIntegrityData,
  createStarterPostTimeSlots,
} from './integrityMediaEngine';
import {
  createStarterPrecedentLog,
  generateSeasonalWeatherFronts,
} from './filmRoomWeatherEngine';
import {
  createStarterExoticPools,
  createStarterLicenseRequests,
  createStarterReciprocityTreaties,
} from './reciprocityExoticsEngine';
import {
  createStarterBioPassports,
  createStarterMarqueeSponsors,
  createStarterVenueHospitality,
  syncBioPassports,
} from './hospitalityAntiDopingEngine';
import {
  createStarterFixedOddsOperators,
  createStarterLaborGuilds,
} from './laborFixedOddsEngine';
import {
  computeSummitIntegrityBonus,
  conveneAnnualSummitResolutions,
  createStarterPressSessions,
} from './summitPressEngine';
import {
  createStarterNamingAssets,
  createStarterNamingBids,
  createStarterWorldCupStandings,
} from './worldCupNamingEngine';
import {
  createStarterShipments,
  createStarterSyndicates,
  createStarterVetRecords,
} from './operationsEngine';
import {
  computeAftercareWelfareModifier,
  createRivalCommissionerBenchmarks,
  createStarterAftercareEndowment,
  createStarterSanctuaries,
  ENDOWMENT_ANNUAL_YIELD_RATE,
} from './aftercareAlmanacEngine';
import {
  createStarterApprentices,
  resolveBugTierFromWins,
} from './academyCapitalEngine';
import { generateYearlingAuctionCatalog } from './auctionPromoterEngine';
import type {
  AftercareEndowmentState,
  AftercarePlacement,
  RivalCommissionerBenchmark,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type {
  ApprenticeProfile,
  TrackCapitalProject,
} from '../types/academyAndCapital';
import {
  createStarterPrepSeries,
  createStarterRetainers,
  recomputePrepStandings,
} from './prepRetainerEngine';
import {
  createStarterTrackRecords,
  createStarterTripleCrownLedger,
  generateOffSeasonRenewalTalks,
} from './renewalsRecordsEngine';
import type {
  AuctionBidEvent,
  AuctionLot,
  CustomMatchEvent,
} from '../types/auctionAndPromoter';
import type {
  QuarantineShipment,
  SyndicateFaction,
  VetInspectionRecord,
} from '../types/expansion';
import type {
  AuditPillar,
  DiagnosticCheckResult,
  LetterGrade,
  PillarScore,
  PolicyCategory,
  PolicyStrictness,
  RulebookAggregateModifiers,
  RulebookPolicy,
  SeasonReportCard,
  TenureStatus,
} from '../types/governanceAudit';
import type {
  BroadcastPartner,
  IntegrityCase,
  OddsDriftAlert,
  PostTimeSlot,
  WageringCapRule,
} from '../types/integrityAndMedia';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  ScheduledRace,
} from '../types/racing';
import type {
  MountSwitchEvent,
  PrepStandingRow,
  PrepTrailSeries,
  RetainerContract,
} from '../types/prepAndRetainers';
import type {
  MediaRenewalTalk,
  TrackRecordEntry,
  TripleCrownLedgerEntry,
} from '../types/renewalsAndRecords';
import type {
  PrecedentRulingEntry,
  ProtestHearingCase,
  RegionalWeatherFront,
  SurfaceSwitchOrder,
} from '../types/filmRoomAndWeather';
import type {
  CarryoverSnapshot,
  CrossBorderLicenseRequest,
  ExoticPoolConfig,
  ReciprocityTreaty,
} from '../types/reciprocityAndExotics';
import type {
  AntiDopingSample,
  BiologicalPassport,
  MarqueeSponsorDeal,
  VenueHospitalityProfile,
} from '../types/hospitalityAndAntiDoping';
import type {
  FixedOddsOperator,
  LaborGuildState,
  ToteBookieSplitSnapshot,
} from '../types/laborAndFixedOdds';
import type {
  PressConferenceSession,
  SummitResolution,
} from '../types/summitAndPress';
import type {
  NamingRightsAsset,
  NamingRightsBid,
  RegionalCupStanding,
} from '../types/worldCupAndNaming';
import type {
  DeferredInboxIdsByWeek,
  WeeklyExecutiveSnapshot,
} from '../types/executiveInbox';
import { sanitizeHorseAptitudes } from '../types/aptitudesAndTracks';
import {
  buildRacecourseFromCatalogEntry,
  getCatalogAnnualAffiliationFeeUsd,
  getCatalogLicenseFeeUsd,
  getTrackCatalogEntryById,
  getTrackDistancePresets,
  GLOBAL_TRACK_CATALOG,
  isStarterLicensedCourse,
} from '../data/globalTrackCatalog';
import { validateNoRepeatRotation } from './rotationSchedulerEngine';
import {
  createStarterMaintenanceLog,
} from './trackMaintenanceEngine';
import {
  isValidRailOffsetFt,
  normalizeRailOffsetFt,
  type MaintenanceTaskType,
  type TrackMaintenanceEntry,
  type TrackMaintenanceStatus,
} from '../types/trackMaintenanceAndLicensing';
import {
  CALENDAR_PRESET_TEMPLATES,
  DEFAULT_CALENDAR_PRESET_ID,
  type CalendarPresetId,
} from '../data/calendarPresets';
import {
  createBaselineExecutiveSnapshot,
  formatExecutiveWeekLabel,
  MAX_EXECUTIVE_HISTORY_WEEKS,
  sanitizeDeferredInboxIdsByWeek,
} from './executiveInboxEngine';

export const POLICY_CATEGORY_LABELS: Record<PolicyCategory, string> = {
  MEDICATION: 'Therapeutic Medication',
  WHIP_AND_CROP: 'Whip & Riding Crop',
  VET_SCRATCH: 'Pre-Race Veterinary Scratch',
  CAW_WAGERING: 'CAW & Computer Wagering',
  QUARANTINE: 'International Biosecurity',
};

export const POLICY_CATEGORY_DESCRIPTIONS: Record<PolicyCategory, string> = {
  MEDICATION: 'Threshold limits for race-day anti-bleeders, NSAIDs, and post-race lab clearances.',
  WHIP_AND_CROP: 'Cushioned-crop strike limits, enforcement fines, and stretch disqualification triggers.',
  VET_SCRATCH: 'Independent regulatory vet authority to mandate withdrawals on lameness flags.',
  CAW_WAGERING: 'Computer-assisted wagering throttling, batch-feed cutoffs, and retail pool protection.',
  QUARANTINE: 'Arrival isolation windows, blood-panel gating, and airlift transit monitoring.',
};

export const STRICTNESS_LABELS: Record<PolicyStrictness, string> = {
  LENIENT: 'Lenient',
  STANDARD: 'Standard',
  STRICT: 'Strict',
};

export const PILLAR_LABELS: Record<AuditPillar, string> = {
  INTEGRITY: 'Integrity & Surveillance',
  EQUINE_WELFARE: 'Equine Welfare',
  HANDLE_GROWTH: 'Handle Growth',
  BROADCAST_REACH: 'Broadcast Reach',
};

export const TENURE_STATUS_LABELS: Record<TenureStatus, string> = {
  RETAINED: 'Retained by Board',
  ON_PROBATION: 'On Probation',
  DISMISSED: 'Dismissed (Vote of No Confidence)',
};

interface PolicyProfile {
  welfareModifier: number;
  handleModifier: number;
  publicTrustModifier: number;
  syndicateSatisfactionModifier: number;
}

const POLICY_MATRIX: Record<PolicyCategory, Record<PolicyStrictness, PolicyProfile>> = {
  MEDICATION: {
    LENIENT: { welfareModifier: -4, handleModifier: 0.03, publicTrustModifier: -4, syndicateSatisfactionModifier: 5 },
    STANDARD: { welfareModifier: 0, handleModifier: 0, publicTrustModifier: 0, syndicateSatisfactionModifier: 0 },
    STRICT: { welfareModifier: 6, handleModifier: -0.025, publicTrustModifier: 5, syndicateSatisfactionModifier: -4 },
  },
  WHIP_AND_CROP: {
    LENIENT: { welfareModifier: -3, handleModifier: 0.02, publicTrustModifier: -3, syndicateSatisfactionModifier: 3 },
    STANDARD: { welfareModifier: 1, handleModifier: 0, publicTrustModifier: 1, syndicateSatisfactionModifier: 0 },
    STRICT: { welfareModifier: 5, handleModifier: -0.015, publicTrustModifier: 6, syndicateSatisfactionModifier: -3 },
  },
  VET_SCRATCH: {
    LENIENT: { welfareModifier: -5, handleModifier: 0.035, publicTrustModifier: -4, syndicateSatisfactionModifier: 4 },
    STANDARD: { welfareModifier: 1, handleModifier: 0, publicTrustModifier: 1, syndicateSatisfactionModifier: 0 },
    STRICT: { welfareModifier: 7, handleModifier: -0.03, publicTrustModifier: 5, syndicateSatisfactionModifier: -5 },
  },
  CAW_WAGERING: {
    LENIENT: { welfareModifier: 0, handleModifier: 0.045, publicTrustModifier: -4, syndicateSatisfactionModifier: 2 },
    STANDARD: { welfareModifier: 0, handleModifier: 0, publicTrustModifier: 1, syndicateSatisfactionModifier: 0 },
    STRICT: { welfareModifier: 0, handleModifier: -0.035, publicTrustModifier: 6, syndicateSatisfactionModifier: -2 },
  },
  QUARANTINE: {
    LENIENT: { welfareModifier: -3, handleModifier: 0.025, publicTrustModifier: -2, syndicateSatisfactionModifier: 4 },
    STANDARD: { welfareModifier: 1, handleModifier: 0, publicTrustModifier: 1, syndicateSatisfactionModifier: 0 },
    STRICT: { welfareModifier: 5, handleModifier: -0.02, publicTrustModifier: 3, syndicateSatisfactionModifier: -4 },
  },
};

const POLICY_DEFINITIONS: { id: string; category: PolicyCategory; title: string }[] = [
  { id: 'pol_medication', category: 'MEDICATION', title: 'Race-Day Medication Charter' },
  { id: 'pol_whip_crop', category: 'WHIP_AND_CROP', title: 'Cushioned Crop Strike Cap' },
  { id: 'pol_vet_scratch', category: 'VET_SCRATCH', title: 'Mandatory Vet Scratch Protocol' },
  { id: 'pol_caw_wagering', category: 'CAW_WAGERING', title: 'CAW Pool Access & Cutoff Rule' },
  { id: 'pol_quarantine', category: 'QUARANTINE', title: 'Biosecure Quarantine Mandate' },
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function safeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Seeds all 5 core Stewards' Rulebook policies at STANDARD strictness. */
export function createStarterRulebookPolicies(seasonYear: number): RulebookPolicy[] {
  return POLICY_DEFINITIONS.map((def) => {
    const profile = POLICY_MATRIX[def.category].STANDARD;
    return {
      id: def.id,
      category: def.category,
      title: def.title,
      strictness: 'STANDARD',
      welfareModifier: profile.welfareModifier,
      handleModifier: profile.handleModifier,
      publicTrustModifier: profile.publicTrustModifier,
      syndicateSatisfactionModifier: profile.syndicateSatisfactionModifier,
      lastAmendedSeason: seasonYear,
    };
  });
}

export function getPolicyProfile(
  category: PolicyCategory,
  strictness: PolicyStrictness
): PolicyProfile {
  return POLICY_MATRIX[category][strictness];
}

/** Returns updated policies plus exact preview deltas when amending strictness. */
export function amendRulebookPolicy(params: {
  policies: RulebookPolicy[];
  policyId: string;
  strictness: PolicyStrictness;
  seasonYear: number;
}): {
  policies: RulebookPolicy[];
  updatedPolicy: RulebookPolicy | null;
  welfareDelta: number;
  publicTrustDelta: number;
  syndicateDelta: number;
  handleDeltaPct: number;
} {
  const { policies, policyId, strictness, seasonYear } = params;
  const existing = policies.find((p) => p.id === policyId);
  if (!existing || existing.strictness === strictness) {
    return {
      policies,
      updatedPolicy: null,
      welfareDelta: 0,
      publicTrustDelta: 0,
      syndicateDelta: 0,
      handleDeltaPct: 0,
    };
  }

  const nextProfile = getPolicyProfile(existing.category, strictness);
  const updatedPolicy: RulebookPolicy = {
    ...existing,
    strictness,
    welfareModifier: nextProfile.welfareModifier,
    handleModifier: nextProfile.handleModifier,
    publicTrustModifier: nextProfile.publicTrustModifier,
    syndicateSatisfactionModifier: nextProfile.syndicateSatisfactionModifier,
    lastAmendedSeason: seasonYear,
  };

  return {
    policies: policies.map((p) => (p.id === policyId ? updatedPolicy : p)),
    updatedPolicy,
    welfareDelta: updatedPolicy.welfareModifier - existing.welfareModifier,
    publicTrustDelta: updatedPolicy.publicTrustModifier - existing.publicTrustModifier,
    syndicateDelta:
      updatedPolicy.syndicateSatisfactionModifier - existing.syndicateSatisfactionModifier,
    handleDeltaPct: round3((updatedPolicy.handleModifier - existing.handleModifier) * 100),
  };
}

/**
 * Computes soft-clamped aggregate modifiers across all RulebookPolicy rows so stacked
 * strict or lenient amendments can never produce NaN, negative takeout, or zero handle.
 */
export function computeAggregateRulebookModifiers(
  policies?: RulebookPolicy[]
): RulebookAggregateModifiers {
  if (!Array.isArray(policies) || policies.length === 0) {
    return {
      handleMultiplier: 1.0,
      takeoutShift: 0,
      regulatoryCostMultiplier: 1.0,
      netWelfareModifier: 0,
      netPublicTrustModifier: 0,
      netSyndicateModifier: 0,
    };
  }

  let handleSum = 0;
  let welfareSum = 0;
  let trustSum = 0;
  let syndicateSum = 0;
  let strictCount = 0;
  let lenientCount = 0;

  for (const policy of policies) {
    handleSum += safeNumber(policy.handleModifier, 0);
    welfareSum += safeNumber(policy.welfareModifier, 0);
    trustSum += safeNumber(policy.publicTrustModifier, 0);
    syndicateSum += safeNumber(policy.syndicateSatisfactionModifier, 0);
    if (policy.strictness === 'STRICT') strictCount += 1;
    if (policy.strictness === 'LENIENT') lenientCount += 1;
  }

  // Soft floor/ceiling protects against stacked extreme settings.
  const handleMultiplier = round3(clamp(1 + handleSum, 0.78, 1.18));
  const takeoutShift = round3(clamp((lenientCount - strictCount) * 0.0025, -0.025, 0.025));
  const regulatoryCostMultiplier = round3(
    clamp(1 + (strictCount - lenientCount) * 0.05, 0.85, 1.3)
  );

  return {
    handleMultiplier,
    takeoutShift,
    regulatoryCostMultiplier,
    netWelfareModifier: Math.round(clamp(welfareSum, -18, 28)),
    netPublicTrustModifier: Math.round(clamp(trustSum, -18, 28)),
    netSyndicateModifier: Math.round(clamp(syndicateSum, -20, 18)),
  };
}

export function scoreToLetterGrade(score: number): LetterGrade {
  const s = clamp(score, 0, 100);
  if (s >= 94) return 'A+';
  if (s >= 86) return 'A';
  if (s >= 78) return 'B+';
  if (s >= 70) return 'B';
  if (s >= 60) return 'C';
  if (s >= 50) return 'D';
  return 'F';
}

export interface GenerateReportCardInput {
  seasonYear: number;
  publicTrust: number;
  horseWelfareRating: number;
  integrityCases: IntegrityCase[];
  oddsAlerts: OddsDriftAlert[];
  vetRecords: VetInspectionRecord[];
  financialHistory: WeeklyFinancialReport[];
  broadcastPartners: BroadcastPartner[];
  postTimeSlots: PostTimeSlot[];
  trackRecords: TrackRecordEntry[];
  tripleCrownLedger: TripleCrownLedgerEntry[];
  syndicates: SyndicateFaction[];
  rulebookPolicies: RulebookPolicy[];
  priorReportCard?: SeasonReportCard | null;
  aftercarePlacements?: AftercarePlacement[];
  sanctuaries?: SanctuaryFacility[];
  reciprocityTreaties?: ReciprocityTreaty[];
  licenseRequests?: CrossBorderLicenseRequest[];
  fixedOddsOperators?: FixedOddsOperator[];
  summitResolutions?: SummitResolution[];
  pressBoardConfidenceDelta?: number;
}

/** Computes a complete SeasonReportCard evaluating all 4 governance pillars. */
export function generateSeasonReportCard(input: GenerateReportCardInput): SeasonReportCard {
  const {
    seasonYear,
    publicTrust,
    horseWelfareRating,
    integrityCases,
    oddsAlerts,
    vetRecords,
    financialHistory,
    broadcastPartners,
    postTimeSlots,
    trackRecords,
    tripleCrownLedger,
    syndicates,
    rulebookPolicies,
    priorReportCard,
  } = input;

  const priorPillarMap = new Map<AuditPillar, number>(
    (priorReportCard?.pillars ?? []).map((p) => [p.pillar, p.score])
  );

  // 1. INTEGRITY pillar
  const sanctionedCases = integrityCases.filter((c) => c.status === 'SANCTIONED').length;
  const openCases = integrityCases.filter((c) => c.status === 'INVESTIGATING').length;
  const openAlerts = oddsAlerts.filter((a) => a.status === 'OPEN').length;
  const cawPolicy = rulebookPolicies.find((p) => p.category === 'CAW_WAGERING');
  const integrityPolicyBonus =
    cawPolicy?.strictness === 'STRICT' ? 6 : cawPolicy?.strictness === 'LENIENT' ? -5 : 0;
  const treaties = input.reciprocityTreaties ?? [];
  const licRequests = input.licenseRequests ?? [];
  const mutualBanRatio =
    treaties.length > 0
      ? treaties.filter((t) => t.mutualBanEnforcement).length / treaties.length
      : 0.7;
  const enforcedBansCount = licRequests.filter((r) => r.status === 'DENIED_RECIPROCITY').length;
  const temporaryStaysCount = licRequests.filter((r) => r.status === 'TEMPORARY_STAY').length;
  const reciprocityBonus = computeReciprocityIntegrityBonus({
    mutualBanRatio,
    enforcedBansCount,
    temporaryStaysCount,
  });
  const activeBookies = (input.fixedOddsOperators ?? []).filter(
    (op) => op.licenseStatus !== 'SUSPENDED'
  );
  const feedBonus = computeFixedOddsIntegrityFeedBonus({
    activeOperatorsCount: activeBookies.length,
    subscribedCount: activeBookies.filter((op) => op.integrityFeedSubscribed).length,
  });
  const summitBonus = computeSummitIntegrityBonus(input.summitResolutions);
  const integrityScore = Math.round(
    clamp(
      publicTrust * 0.65 +
        35 +
        sanctionedCases * 4 -
        openCases * 8 -
        openAlerts * 2.5 +
        integrityPolicyBonus +
        reciprocityBonus +
        feedBonus +
        summitBonus,
      15,
      100
    )
  );

  // 2. EQUINE_WELFARE pillar
  const mandatoryVetScratches = vetRecords.filter((r) => r.ruling === 'SCRATCH_MANDATORY').length;
  const waiversIssued = vetRecords.filter((r) => r.ruling === 'GRANT_WAIVER').length;
  const policyMods = computeAggregateRulebookModifiers(rulebookPolicies);
  const aftercareMod = computeAftercareWelfareModifier(
    input.aftercarePlacements,
    input.sanctuaries
  );
  const welfareScore = Math.round(
    clamp(
      horseWelfareRating * 0.78 +
        18 +
        mandatoryVetScratches * 3 -
        waiversIssued * 5 +
        policyMods.netWelfareModifier * 0.45 +
        aftercareMod.welfareDelta,
      15,
      100
    )
  );

  // 3. HANDLE_GROWTH pillar
  const seasonReports = financialHistory.filter((r) => r.seasonYear === seasonYear);
  const activeReports = seasonReports.length > 0 ? seasonReports : financialHistory.slice(0, 12);
  const netTreasuryDelta = Math.round(
    activeReports.reduce((sum, r) => sum + safeNumber(r.netCashflow, 0), 0)
  );
  const totalHandle = activeReports.reduce((sum, r) => sum + safeNumber(r.totalHandle, 0), 0);
  const avgWeeklyHandle = activeReports.length > 0 ? totalHandle / activeReports.length : 12_000_000;
  const handleScore = Math.round(
    clamp(
      54 +
        ((avgWeeklyHandle - 12_000_000) / 14_000_000) * 32 +
        (netTreasuryDelta >= 0 ? 12 : -10) +
        (policyMods.handleMultiplier - 1) * 45,
      18,
      100
    )
  );

  // 4. BROADCAST_REACH pillar
  const avgRatingMultiplier =
    postTimeSlots.length > 0
      ? postTimeSlots.reduce((sum, s) => sum + safeNumber(s.ratingMultiplier, 1), 0) /
        postTimeSlots.length
      : 1.0;
  const avgPartnerSat =
    broadcastPartners.length > 0
      ? broadcastPartners.reduce((sum, p) => sum + safeNumber(p.satisfaction, 70), 0) /
        broadcastPartners.length
      : 70;
  const totalClashes = postTimeSlots.reduce((sum, s) => sum + safeNumber(s.overlapClashCount, 0), 0);
  const broadcastScore = Math.round(
    clamp(
      avgPartnerSat * 0.45 +
        clamp(avgRatingMultiplier * 48, 25, 62) -
        Math.min(18, totalClashes * 2.5),
      18,
      100
    )
  );

  const delta = (pillar: AuditPillar, score: number): number => {
    const prev = priorPillarMap.get(pillar);
    return typeof prev === 'number' ? Math.round(score - prev) : 0;
  };

  const pillars: PillarScore[] = [
    {
      pillar: 'INTEGRITY',
      score: integrityScore,
      letterGrade: scoreToLetterGrade(integrityScore),
      deltaFromPriorSeason: delta('INTEGRITY', integrityScore),
      summaryNote: `${sanctionedCases} sanctioned, ${openCases} open case(s), ${openAlerts} open drift alert(s).`,
    },
    {
      pillar: 'EQUINE_WELFARE',
      score: welfareScore,
      letterGrade: scoreToLetterGrade(welfareScore),
      deltaFromPriorSeason: delta('EQUINE_WELFARE', welfareScore),
      summaryNote: `Welfare ${Math.round(horseWelfareRating)}/100 · ${mandatoryVetScratches} mandatory scratch(es), ${waiversIssued} waiver(s).`,
    },
    {
      pillar: 'HANDLE_GROWTH',
      score: handleScore,
      letterGrade: scoreToLetterGrade(handleScore),
      deltaFromPriorSeason: delta('HANDLE_GROWTH', handleScore),
      summaryNote: `Avg weekly handle $${(avgWeeklyHandle / 1_000_000).toFixed(2)}M · policy mult ${policyMods.handleMultiplier.toFixed(2)}x.`,
    },
    {
      pillar: 'BROADCAST_REACH',
      score: broadcastScore,
      letterGrade: scoreToLetterGrade(broadcastScore),
      deltaFromPriorSeason: delta('BROADCAST_REACH', broadcastScore),
      summaryNote: `Avg rating ${avgRatingMultiplier.toFixed(2)}x · partner sentiment ${Math.round(avgPartnerSat)}% · ${totalClashes} clash(es).`,
    },
  ];

  const avgPillarScore =
    pillars.reduce((sum, p) => sum + p.score, 0) / Math.max(1, pillars.length);
  const avgSyndicateSat =
    syndicates.length > 0
      ? syndicates.reduce((sum, s) => sum + safeNumber(s.satisfaction, 70), 0) / syndicates.length
      : 70;
  const boardConfidence = Math.round(
    clamp(
      avgPillarScore * 0.65 +
        avgSyndicateSat * 0.25 +
        (netTreasuryDelta >= 0 ? 8 : -6) +
        safeNumber(input.pressBoardConfidenceDelta, 0),
      0,
      100
    )
  );
  const tenureStatus: TenureStatus =
    boardConfidence >= 62 ? 'RETAINED' : boardConfidence >= 42 ? 'ON_PROBATION' : 'DISMISSED';

  const recordsBrokenCount = trackRecords.filter((r) => r.seasonYear === seasonYear).length;
  const tripleCrownWinnersCount = tripleCrownLedger.filter(
    (e) => e.seasonYear === seasonYear
  ).length;

  return {
    seasonYear,
    overallGrade: scoreToLetterGrade(avgPillarScore),
    pillars,
    netTreasuryDelta,
    sanctionedIntegrityCases: sanctionedCases,
    mandatoryVetScratches,
    recordsBrokenCount,
    tripleCrownWinnersCount,
    boardConfidence,
    tenureStatus,
  };
}

export interface AuditedStateCollections {
  schemaVersion: number;
  seasonYear: number;
  currentWeek: number;
  treasury: number;
  publicTrust: number;
  horseWelfareRating: number;
  activeDisciplines: Discipline[];
  horses: Horse[];
  humans: HumanActor[];
  racecourses: Racecourse[];
  schedule: ScheduledRace[];
  shipments: QuarantineShipment[];
  syndicates: SyndicateFaction[];
  vetRecords: VetInspectionRecord[];
  waiverHorseIds: string[];
  oddsAlerts: OddsDriftAlert[];
  wageringCaps: WageringCapRule[];
  integrityCases: IntegrityCase[];
  broadcastPartners: BroadcastPartner[];
  postTimeSlots: PostTimeSlot[];
  renewalTalks: MediaRenewalTalk[];
  tripleCrownLedger: TripleCrownLedgerEntry[];
  trackRecords: TrackRecordEntry[];
  rulebookPolicies: RulebookPolicy[];
  seasonReports: SeasonReportCard[];
  prepSeries: PrepTrailSeries[];
  prepStandings: PrepStandingRow[];
  retainers: RetainerContract[];
  mountSwitches: MountSwitchEvent[];
  auctionLots: AuctionLot[];
  auctionBids: AuctionBidEvent[];
  customMatchEvents: CustomMatchEvent[];
  apprentices: ApprenticeProfile[];
  capitalProjects: TrackCapitalProject[];
  sanctuaries: SanctuaryFacility[];
  aftercarePlacements: AftercarePlacement[];
  aftercareEndowment: AftercareEndowmentState;
  rivalBenchmarks: RivalCommissionerBenchmark[];
  protestCases: ProtestHearingCase[];
  precedentLog: PrecedentRulingEntry[];
  weatherFronts: RegionalWeatherFront[];
  surfaceSwitches: SurfaceSwitchOrder[];
  reciprocityTreaties: ReciprocityTreaty[];
  licenseRequests: CrossBorderLicenseRequest[];
  exoticPools: ExoticPoolConfig[];
  carryoverHistory: CarryoverSnapshot[];
  venueHospitality: VenueHospitalityProfile[];
  marqueeSponsors: MarqueeSponsorDeal[];
  bioPassports: BiologicalPassport[];
  dopingSamples: AntiDopingSample[];
  barnRaidIntensity: number;
  laborGuilds: LaborGuildState[];
  fixedOddsOperators: FixedOddsOperator[];
  toteBookieSnapshots: ToteBookieSplitSnapshot[];
  summitResolutions: SummitResolution[];
  pressSessions: PressConferenceSession[];
  boardConfidenceOffset: number;
  worldCupStandings: RegionalCupStanding[];
  namingAssets: NamingRightsAsset[];
  namingBids: NamingRightsBid[];
  executiveHistory: WeeklyExecutiveSnapshot[];
  deferredInboxIdsByWeek: DeferredInboxIdsByWeek;
  activeCalendarPresetId: CalendarPresetId;
  maintenanceLog: TrackMaintenanceEntry[];
  diagnostics: DiagnosticCheckResult[];
}

const ALL_DISCIPLINES: Discipline[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];

/**
 * Validates and auto-repairs a raw save object across all Prompts 1–10+ collections,
 * clamping 0–100 metrics, backfilling missing arrays, fixing orphaned racecourseId/partnerId
 * references, and returning a full DiagnosticCheckResult[] log.
 */
export function runSaveStateMigrationAndAudit(
  parsed: unknown
): AuditedStateCollections | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const raw = parsed as Record<string, unknown>;

  if (
    !Array.isArray(raw.horses) ||
    !Array.isArray(raw.humans) ||
    !Array.isArray(raw.racecourses) ||
    !Array.isArray(raw.schedule) ||
    raw.racecourses.length === 0
  ) {
    return null;
  }

  const diagnostics: DiagnosticCheckResult[] = [];

  const rawSeasonYear = safeNumber(raw.seasonYear, 2026);
  const seasonYear = Math.max(1950, Math.round(rawSeasonYear));
  const rawWeek = safeNumber(raw.currentWeek, 1);
  const currentWeek = Math.max(1, Math.min(48, Math.round(rawWeek)));
  const treasury = Math.round(safeNumber(raw.treasury, 14_500_000));

  const rawTrust = safeNumber(raw.publicTrust, 80);
  const publicTrust = Math.round(clamp(rawTrust, 0, 100));
  const rawWelfare = safeNumber(raw.horseWelfareRating, 80);
  const horseWelfareRating = Math.round(clamp(rawWelfare, 0, 100));

  const coreClamped =
    rawTrust !== publicTrust ||
    rawWelfare !== horseWelfareRating ||
    rawWeek !== currentWeek ||
    typeof raw.treasury !== 'number' ||
    !Number.isFinite(raw.treasury);
  diagnostics.push({
    key: 'core_metrics',
    label: 'Core Commissioner Metrics',
    status: coreClamped ? 'REPAIRED' : 'OK',
    detail: coreClamped
      ? 'Clamped out-of-range trust/welfare/week values or replaced non-finite treasury.'
      : `Season ${seasonYear}, Week ${currentWeek}, Trust ${publicTrust}, Welfare ${horseWelfareRating}.`,
  });

  // 1. Racecourses, Surface Telemetry & Global Track Catalog Backfill
  let courseRepairs = 0;
  let coursesAdded = 0;
  const racecourses: Racecourse[] = (raw.racecourses as Racecourse[]).map((course) => {
    const catalogMeta = getTrackCatalogEntryById(course.id);
    const hasRegion = Boolean(course.homeRegion);
    const hasTelemetry = Boolean(course.telemetry);
    const hasPresets =
      Array.isArray(course.distancePresetsFurlongs) &&
      course.distancePresetsFurlongs.length > 0;
    const hasLicensedFlag = typeof course.isLicensed === 'boolean';
    const hasLicenseFee =
      typeof course.licenseFeeUsd === 'number' &&
      Number.isFinite(course.licenseFeeUsd) &&
      course.licenseFeeUsd >= 0;
    const hasAffiliationFee =
      typeof course.annualAffiliationFeeUsd === 'number' &&
      Number.isFinite(course.annualAffiliationFeeUsd) &&
      course.annualAffiliationFeeUsd >= 0;
    const hasValidRail = isValidRailOffsetFt(course.activeRailOffsetFt);
    if (
      !hasRegion ||
      !hasTelemetry ||
      !hasPresets ||
      !hasLicensedFlag ||
      !hasLicenseFee ||
      !hasAffiliationFee ||
      !hasValidRail
    ) {
      courseRepairs += 1;
    }
    const baseRegion =
      course.homeRegion ??
      catalogMeta?.homeRegion ??
      (course.country === 'USA' ? 'NORTH_AMERICA' : 'EUROPE');
    const distancePresetsFurlongs = hasPresets
      ? [...course.distancePresetsFurlongs]
      : catalogMeta
        ? [...catalogMeta.distancePresetsFurlongs]
        : [...getTrackDistancePresets(course)];
    const isLicensed = hasLicensedFlag
      ? course.isLicensed
      : isStarterLicensedCourse(course.id);
    const licenseFeeUsd = hasLicenseFee
      ? Math.round(course.licenseFeeUsd)
      : catalogMeta
        ? getCatalogLicenseFeeUsd(catalogMeta)
        : 550_000;
    const annualAffiliationFeeUsd = hasAffiliationFee
      ? Math.round(course.annualAffiliationFeeUsd)
      : catalogMeta
        ? getCatalogAnnualAffiliationFeeUsd(catalogMeta)
        : 110_000;
    const activeRailOffsetFt = hasValidRail
      ? course.activeRailOffsetFt
      : normalizeRailOffsetFt(course.activeRailOffsetFt);
    const telemetry = course.telemetry
      ? {
          ...course.telemetry,
          racecourseId: course.id,
          cushionDepthInches: clamp(safeNumber(course.telemetry.cushionDepthInches, 3.4), 1.5, 6.0),
          moisturePercent: clamp(safeNumber(course.telemetry.moisturePercent, 16), 2, 45),
          penetrometerReading: clamp(safeNumber(course.telemetry.penetrometerReading, 3.3), 1.2, 7.0),
          compactionIndex: Math.round(clamp(safeNumber(course.telemetry.compactionIndex, 45), 0, 100)),
          lastInspectedWeek: Math.max(1, Math.min(48, Math.round(safeNumber(course.telemetry.lastInspectedWeek, currentWeek)))),
        }
      : {
          racecourseId: course.id,
          cushionDepthInches: 3.4,
          moisturePercent: 16,
          penetrometerReading: 3.3,
          compactionIndex: 45,
          lastInspectedWeek: currentWeek,
        };
    return {
      ...course,
      homeRegion: baseRegion,
      isLicensed,
      licenseFeeUsd,
      annualAffiliationFeeUsd,
      activeRailOffsetFt,
      distancePresetsFurlongs,
      telemetry,
    };
  });
  const courseIds = new Set(racecourses.map((c) => c.id));
  for (const catalogEntry of GLOBAL_TRACK_CATALOG) {
    if (!courseIds.has(catalogEntry.id)) {
      racecourses.push(
        buildRacecourseFromCatalogEntry(
          catalogEntry,
          currentWeek,
          isStarterLicensedCourse(catalogEntry.id)
        )
      );
      courseIds.add(catalogEntry.id);
      coursesAdded += 1;
    }
  }
  const fallbackCourseId = racecourses[0].id;
  diagnostics.push({
    key: 'racecourses',
    label: 'Racecourses, Global Catalog & Telemetry',
    status: courseRepairs > 0 || coursesAdded > 0 ? 'REPAIRED' : 'OK',
    detail:
      courseRepairs > 0 || coursesAdded > 0
        ? `Repaired ${courseRepairs} venue(s) and added ${coursesAdded} missing international track(s) (${racecourses.length} total).`
        : `All ${racecourses.length} venues passed catalog and telemetry checks.`,
  });

  // 2. Horses (clamped 0–100 ratings + home/current region + S–G aptitude matrix)
  let horseRepairs = 0;
  let aptitudeRepairs = 0;
  const horses: Horse[] = (raw.horses as Horse[]).map((horse) => {
    const inferredRegion =
      horse.discipline === 'FLAT_TURF' || horse.discipline === 'STEEPLECHASE'
        ? 'EUROPE'
        : 'NORTH_AMERICA';
    const homeRegion = horse.homeRegion ?? inferredRegion;
    const currentRegion = horse.currentRegion ?? homeRegion;
    const nextSoundness = Math.round(clamp(safeNumber(horse.stats?.soundness, 85), 0, 100));
    const nextSpeed = Math.round(clamp(safeNumber(horse.stats?.speed, 70), 0, 100));
    const nextStamina = Math.round(clamp(safeNumber(horse.stats?.stamina, 70), 0, 100));
    const nextAccel = Math.round(clamp(safeNumber(horse.stats?.acceleration, 70), 0, 100));
    const nextHeart = Math.round(clamp(safeNumber(horse.stats?.heart, 70), 0, 100));
    const nextJump = Math.round(clamp(safeNumber(horse.stats?.jumpingOrGait, 70), 0, 100));
    const nextStats = {
      speed: nextSpeed,
      stamina: nextStamina,
      acceleration: nextAccel,
      heart: nextHeart,
      jumpingOrGait: nextJump,
      soundness: nextSoundness,
    };
    const aptAudit = sanitizeHorseAptitudes(horse.aptitudes, {
      id: horse.id,
      discipline: horse.discipline,
      preferredSurface: horse.preferredSurface,
      optimalDistanceFurlongs: horse.optimalDistanceFurlongs,
      runningStyle: horse.runningStyle,
      stats: nextStats,
    });
    if (aptAudit.repaired) {
      aptitudeRepairs += 1;
    }
    if (
      !horse.homeRegion ||
      !horse.currentRegion ||
      nextSoundness !== horse.stats?.soundness ||
      nextSpeed !== horse.stats?.speed
    ) {
      horseRepairs += 1;
    }
    return {
      ...horse,
      homeRegion,
      currentRegion,
      earnings: Math.max(0, Math.round(safeNumber(horse.earnings, 0))),
      stats: nextStats,
      aptitudes: aptAudit.aptitudes,
    };
  });
  const horseIds = new Set(horses.map((h) => h.id));
  if (aptitudeRepairs > 0) {
    diagnostics.push({
      key: 'horse_aptitudes',
      label: 'Equine Aptitude Matrix (S–G)',
      status: 'REPAIRED',
      detail: `Backfilled deterministic S–G aptitude profiles on ${aptitudeRepairs} horse(s).`,
    });
  } else {
    diagnostics.push({
      key: 'horse_aptitudes',
      label: 'Equine Aptitude Matrix (S–G)',
      status: 'OK',
      detail: `All ${horses.length} horses have valid S–G aptitude profiles.`,
    });
  }

  // 3. Humans (clamped skill/reputation)
  let humanRepairs = 0;
  const humans: HumanActor[] = (raw.humans as HumanActor[]).map((actor) => {
    const skill = Math.round(clamp(safeNumber(actor.skill, 75), 0, 100));
    const reputation = Math.round(clamp(safeNumber(actor.reputation, 75), 0, 100));
    if (skill !== actor.skill || reputation !== actor.reputation) humanRepairs += 1;
    return {
      ...actor,
      skill,
      reputation,
      suspensionWeeks: Math.max(0, Math.round(safeNumber(actor.suspensionWeeks, 0))),
    };
  });
  diagnostics.push({
    key: 'roster',
    label: 'Horses & Licensed Humans',
    status: horseRepairs + humanRepairs > 0 ? 'REPAIRED' : 'OK',
    detail:
      horseRepairs + humanRepairs > 0
        ? `Normalized ${horseRepairs} horse(s) and ${humanRepairs} human rating(s) into 0–100 bounds.`
        : `${horses.length} horses and ${humans.length} humans validated cleanly.`,
  });

  // 4. Schedule (orphan racecourseId repair)
  let orphanScheduleCount = 0;
  const schedule: ScheduledRace[] = (raw.schedule as ScheduledRace[]).map((race) => {
    if (!courseIds.has(race.racecourseId)) {
      orphanScheduleCount += 1;
      return { ...race, racecourseId: fallbackCourseId };
    }
    return race;
  });
  diagnostics.push({
    key: 'schedule',
    label: 'Seasonal Race Schedule',
    status: orphanScheduleCount > 0 ? 'REPAIRED' : 'OK',
    detail:
      orphanScheduleCount > 0
        ? `Repaired ${orphanScheduleCount} orphaned racecourseId reference(s) in schedule.`
        : `${schedule.length} scheduled fixtures reference valid racecourses.`,
  });

  // 5. Active disciplines
  const activeDisciplines: Discipline[] =
    Array.isArray(raw.activeDisciplines) && raw.activeDisciplines.length > 0
      ? (raw.activeDisciplines as Discipline[])
      : [...ALL_DISCIPLINES];

  // 6. Operations collections (shipments, syndicates, vetRecords)
  const shipments: QuarantineShipment[] = Array.isArray(raw.shipments)
    ? (raw.shipments as QuarantineShipment[]).filter((s) => horseIds.has(s.horseId)).map((s) => ({
        ...s,
        shippingFatigue: Math.round(clamp(safeNumber(s.shippingFatigue, 10), 0, 100)),
      }))
    : createStarterShipments(horses, schedule, currentWeek);
  const droppedShipments = Array.isArray(raw.shipments)
    ? (raw.shipments as QuarantineShipment[]).length - shipments.length
    : 0;

  const syndicates: SyndicateFaction[] =
    Array.isArray(raw.syndicates) && raw.syndicates.length > 0
      ? (raw.syndicates as SyndicateFaction[]).map((syn) => ({
          ...syn,
          votingPower: Math.round(clamp(safeNumber(syn.votingPower, 20), 1, 100)),
          satisfaction: Math.round(clamp(safeNumber(syn.satisfaction, 70), 0, 100)),
          breakawayRisk: Math.round(clamp(safeNumber(syn.breakawayRisk, 10), 0, 100)),
        }))
      : createStarterSyndicates();

  let orphanVetCount = 0;
  const vetRecords: VetInspectionRecord[] = Array.isArray(raw.vetRecords)
    ? (raw.vetRecords as VetInspectionRecord[]).map((rec) => {
        if (!courseIds.has(rec.racecourseId)) {
          orphanVetCount += 1;
          return {
            ...rec,
            racecourseId: fallbackCourseId,
            gaitSymmetryScore: Math.round(clamp(safeNumber(rec.gaitSymmetryScore, 80), 0, 100)),
            lamenessRisk: Math.round(clamp(safeNumber(rec.lamenessRisk, 20), 0, 100)),
          };
        }
        return {
          ...rec,
          gaitSymmetryScore: Math.round(clamp(safeNumber(rec.gaitSymmetryScore, 80), 0, 100)),
          lamenessRisk: Math.round(clamp(safeNumber(rec.lamenessRisk, 20), 0, 100)),
        };
      })
    : createStarterVetRecords(schedule, racecourses, horses, shipments);

  const opsBackfilled =
    !Array.isArray(raw.shipments) ||
    !Array.isArray(raw.syndicates) ||
    raw.syndicates.length === 0 ||
    !Array.isArray(raw.vetRecords);
  diagnostics.push({
    key: 'operations',
    label: 'Global Ops, Syndicates & Vet Lab',
    status: opsBackfilled || orphanVetCount > 0 || droppedShipments > 0 ? 'REPAIRED' : 'OK',
    detail: opsBackfilled
      ? 'Backfilled missing operations arrays from starter snapshots.'
      : orphanVetCount > 0 || droppedShipments > 0
        ? `Repaired ${orphanVetCount} vet course ref(s) and pruned ${droppedShipments} orphan shipment(s).`
        : `${shipments.length} shipments, ${syndicates.length} syndicates, ${vetRecords.length} vet records OK.`,
  });

  // 7. Integrity & Media collections
  const wageringCaps: WageringCapRule[] =
    Array.isArray(raw.wageringCaps) && raw.wageringCaps.length > 0
      ? (raw.wageringCaps as WageringCapRule[]).map((cap) => ({
          ...cap,
          maxSingleTicketUsd: Math.max(1000, Math.round(safeNumber(cap.maxSingleTicketUsd, 25_000))),
          computerAssistedWageringCutoffMinutes: Math.round(
            clamp(safeNumber(cap.computerAssistedWageringCutoffMinutes, 2), 0, 15)
          ),
          comminglingTakeoutSplit: round3(
            clamp(safeNumber(cap.comminglingTakeoutSplit, 0.15), 0.05, 0.35)
          ),
        }))
      : createDefaultWageringCaps();

  const broadcastPartners: BroadcastPartner[] =
    Array.isArray(raw.broadcastPartners) && raw.broadcastPartners.length > 0
      ? (raw.broadcastPartners as BroadcastPartner[]).map((p) => ({
          ...p,
          annualRightsFee: Math.max(250_000, Math.round(safeNumber(p.annualRightsFee, 2_000_000))),
          simulcastShare: round3(clamp(safeNumber(p.simulcastShare, 0.2), 0.05, 0.85)),
          audienceReach: Math.round(clamp(safeNumber(p.audienceReach, 70), 0, 100)),
          satisfaction: Math.round(clamp(safeNumber(p.satisfaction, 75), 0, 100)),
        }))
      : createStarterBroadcastPartners();
  const partnerIds = new Set(broadcastPartners.map((p) => p.id));
  const fallbackPartnerId = broadcastPartners[0].id;

  let orphanSlotPartnerCount = 0;
  const postTimeSlots: PostTimeSlot[] =
    Array.isArray(raw.postTimeSlots) && raw.postTimeSlots.length > 0
      ? (raw.postTimeSlots as PostTimeSlot[]).map((slot) => {
          const validPartner = partnerIds.has(slot.broadcastPartnerId);
          if (!validPartner) orphanSlotPartnerCount += 1;
          return {
            ...slot,
            broadcastPartnerId: validPartner ? slot.broadcastPartnerId : fallbackPartnerId,
            ratingMultiplier: round3(clamp(safeNumber(slot.ratingMultiplier, 1.0), 0.5, 1.85)),
          };
        })
      : createStarterPostTimeSlots(schedule, racecourses, broadcastPartners);

  const starterIntegrity = createStarterIntegrityData(schedule, horses);
  const rawOddsAlerts = Array.isArray(raw.oddsAlerts)
    ? (raw.oddsAlerts as OddsDriftAlert[])
    : starterIntegrity.oddsAlerts;
  const oddsAlerts: OddsDriftAlert[] = rawOddsAlerts
    .filter((a) => raceIds.has(a.raceId))
    .map((a) => ({
      ...a,
      morningLineOdds: round3(Math.max(1.01, safeNumber(a.morningLineOdds, 2))),
      closingOdds: round3(Math.max(1.01, safeNumber(a.closingOdds, 2))),
      driftRatio: round3(clamp(safeNumber(a.driftRatio, 1), 0.1, 10)),
    }));
  const droppedOddsAlerts = Array.isArray(raw.oddsAlerts)
    ? rawOddsAlerts.length - oddsAlerts.length
    : 0;

  const rawIntegrityCases = Array.isArray(raw.integrityCases)
    ? (raw.integrityCases as IntegrityCase[])
    : starterIntegrity.integrityCases;
  let repairedIntegrityCases = 0;
  const integrityCases: IntegrityCase[] = rawIntegrityCases.map((c) => {
    const validRace = !c.raceId || raceIds.has(c.raceId);
    if (!validRace) repairedIntegrityCases += 1;
    const rawEvidence = safeNumber(c.evidenceScore, 50);
    const evidenceScore = Math.round(clamp(rawEvidence, 0, 100));
    if (evidenceScore !== c.evidenceScore) repairedIntegrityCases += 1;
    return {
      ...c,
      raceId: validRace ? c.raceId : schedule[0]?.id ?? c.raceId,
      evidenceScore,
    };
  });

  const mediaBackfilled =
    !Array.isArray(raw.wageringCaps) ||
    !Array.isArray(raw.broadcastPartners) ||
    !Array.isArray(raw.postTimeSlots) ||
    !Array.isArray(raw.oddsAlerts) ||
    !Array.isArray(raw.integrityCases);
  diagnostics.push({
    key: 'integrity_media',
    label: 'Integrity Surveillance & Media Partners',
    status:
      mediaBackfilled ||
      orphanSlotPartnerCount > 0 ||
      droppedOddsAlerts > 0 ||
      repairedIntegrityCases > 0
        ? 'REPAIRED'
        : 'OK',
    detail: mediaBackfilled
      ? 'Backfilled missing integrity/media arrays with canonical defaults.'
      : orphanSlotPartnerCount > 0 || droppedOddsAlerts > 0 || repairedIntegrityCases > 0
        ? `Re-linked ${orphanSlotPartnerCount} slot partner ref(s), pruned ${droppedOddsAlerts} orphan alert(s), repaired ${repairedIntegrityCases} case field(s).`
        : `${broadcastPartners.length} partners, ${postTimeSlots.length} slots, ${integrityCases.length} case(s) OK.`,
  });

  // 8. Renewals & Historical Ledgers
  let orphanTalkPartnerCount = 0;
  const renewalTalks: MediaRenewalTalk[] =
    Array.isArray(raw.renewalTalks) && raw.renewalTalks.length > 0
      ? (raw.renewalTalks as MediaRenewalTalk[]).map((talk) => {
          const validPartner = partnerIds.has(talk.partnerId);
          if (!validPartner) orphanTalkPartnerCount += 1;
          return {
            ...talk,
            partnerId: validPartner ? talk.partnerId : fallbackPartnerId,
            contractYears: Math.round(clamp(safeNumber(talk.contractYears, 3), 1, 5)),
            roundsRemaining: Math.round(clamp(safeNumber(talk.roundsRemaining, 1), 0, 3)),
          };
        })
      : generateOffSeasonRenewalTalks({
          seasonYear,
          broadcastPartners,
          integrityCases,
          postTimeSlots,
          schedule,
        });

  const tripleCrownLedger: TripleCrownLedgerEntry[] =
    Array.isArray(raw.tripleCrownLedger) && raw.tripleCrownLedger.length > 0
      ? (raw.tripleCrownLedger as TripleCrownLedgerEntry[])
      : createStarterTripleCrownLedger();

  let orphanRecordCourseCount = 0;
  const trackRecords: TrackRecordEntry[] =
    Array.isArray(raw.trackRecords) && raw.trackRecords.length > 0
      ? (raw.trackRecords as TrackRecordEntry[]).map((rec) => {
          if (!courseIds.has(rec.racecourseId)) {
            orphanRecordCourseCount += 1;
            return { ...rec, racecourseId: fallbackCourseId };
          }
          return rec;
        })
      : createStarterTrackRecords(racecourses, schedule);

  const ledgerBackfilled =
    !Array.isArray(raw.renewalTalks) ||
    !Array.isArray(raw.tripleCrownLedger) ||
    !Array.isArray(raw.trackRecords);
  diagnostics.push({
    key: 'renewals_ledgers',
    label: 'Renewals, Triple Crown & Track Records',
    status:
      ledgerBackfilled || orphanTalkPartnerCount > 0 || orphanRecordCourseCount > 0
        ? 'REPAIRED'
        : 'OK',
    detail: ledgerBackfilled
      ? 'Initialized missing renewal talks, Triple Crown ledger, or track records.'
      : orphanTalkPartnerCount > 0 || orphanRecordCourseCount > 0
        ? `Repaired ${orphanTalkPartnerCount} renewal partner ref(s) and ${orphanRecordCourseCount} track-record course ref(s).`
        : `${renewalTalks.length} renewal(s), ${tripleCrownLedger.length} Triple Crown entry/entries, ${trackRecords.length} record(s) OK.`,
  });

  // 9. Rulebook Policies & Season Report Cards
  const rulebookPolicies: RulebookPolicy[] =
    Array.isArray(raw.rulebookPolicies) && raw.rulebookPolicies.length > 0
      ? (raw.rulebookPolicies as RulebookPolicy[])
      : createStarterRulebookPolicies(seasonYear);
  const seasonReports: SeasonReportCard[] = Array.isArray(raw.seasonReports)
    ? (raw.seasonReports as SeasonReportCard[]).map((rep) => ({
        ...rep,
        boardConfidence: Math.round(clamp(safeNumber(rep.boardConfidence, 75), 0, 100)),
      }))
    : [];
  const governanceBackfilled =
    !Array.isArray(raw.rulebookPolicies) || raw.rulebookPolicies.length === 0;
  diagnostics.push({
    key: 'governance',
    label: 'Stewards Rulebook & Season Reports',
    status: governanceBackfilled ? 'REPAIRED' : 'OK',
    detail: governanceBackfilled
      ? 'Seeded 5 standard Stewards Rulebook policies.'
      : `${rulebookPolicies.length} policies active · ${seasonReports.length} season report card(s) archived.`,
  });

  // 10. Prep Trails, Retainer Contracts & Mount Switches
  const actorIds = new Set(humans.map((h) => h.id));
  const syndicateIds = new Set(syndicates.map((s) => s.id));
  const raceIds = new Set(schedule.map((r) => r.id));
  const fallbackSyndicateId = syndicates[0]?.id ?? '';
  const fallbackActorId =
    humans.find((h) => h.role === 'JOCKEY' || h.role === 'DRIVER')?.id ?? humans[0]?.id ?? '';

  let prepRepairs = 0;
  const prepSeries: PrepTrailSeries[] =
    Array.isArray(raw.prepSeries) && raw.prepSeries.length > 0
      ? (raw.prepSeries as PrepTrailSeries[]).map((series) => {
          const validTarget = raceIds.has(series.targetChampionshipRaceId);
          const validPreps = series.prepRaceIds.filter((id) => raceIds.has(id));
          if (!validTarget || validPreps.length !== series.prepRaceIds.length) {
            prepRepairs += 1;
          }
          return {
            ...series,
            targetChampionshipRaceId: validTarget
              ? series.targetChampionshipRaceId
              : schedule[0]?.id ?? series.targetChampionshipRaceId,
            prepRaceIds: validPreps,
            fieldCap: Math.round(clamp(safeNumber(series.fieldCap, 16), 8, 24)),
          };
        })
      : createStarterPrepSeries(schedule, racecourses);

  const prepStandings: PrepStandingRow[] =
    Array.isArray(raw.prepStandings) && raw.prepStandings.length > 0
      ? (raw.prepStandings as PrepStandingRow[])
      : recomputePrepStandings(prepSeries, schedule, horses, racecourses);

  let retainerRepairs = 0;
  const retainers: RetainerContract[] =
    Array.isArray(raw.retainers) && raw.retainers.length > 0
      ? (raw.retainers as RetainerContract[]).map((ret) => {
          const validActor = actorIds.has(ret.actorId);
          const validSyn = syndicateIds.has(ret.syndicateId);
          if (!validActor || !validSyn) retainerRepairs += 1;
          return {
            ...ret,
            actorId: validActor ? ret.actorId : fallbackActorId,
            syndicateId: validSyn ? ret.syndicateId : fallbackSyndicateId,
            annualRetainerFee: Math.max(50_000, Math.round(safeNumber(ret.annualRetainerFee, 250_000))),
            winSharePct: round3(clamp(safeNumber(ret.winSharePct, 0.1), 0.05, 0.2)),
          };
        })
      : createStarterRetainers(humans, syndicates, seasonYear);

  const mountSwitches: MountSwitchEvent[] = Array.isArray(raw.mountSwitches)
    ? (raw.mountSwitches as MountSwitchEvent[]).filter(
        (m) => raceIds.has(m.raceId) && horseIds.has(m.horseId)
      )
    : [];

  const prepBackfilled =
    !Array.isArray(raw.prepSeries) ||
    !Array.isArray(raw.prepStandings) ||
    !Array.isArray(raw.retainers) ||
    !Array.isArray(raw.mountSwitches);
  diagnostics.push({
    key: 'prep_retainers',
    label: 'Prep Trails, Agents & Retainer Desk',
    status: prepBackfilled || prepRepairs > 0 || retainerRepairs > 0 ? 'REPAIRED' : 'OK',
    detail: prepBackfilled
      ? 'Initialized missing prep trails, qualification standings, retainers, or mount-switch log.'
      : prepRepairs > 0 || retainerRepairs > 0
        ? `Repaired ${prepRepairs} prep trail ref(s) and ${retainerRepairs} retainer link(s).`
        : `${prepSeries.length} series, ${retainers.length} retainers, ${mountSwitches.length} mount switch(es) OK.`,
  });

  // 11. Yearling Sales Ring & Custom Match-Race Promoter
  const auctionLots: AuctionLot[] =
    Array.isArray(raw.auctionLots) && raw.auctionLots.length > 0
      ? (raw.auctionLots as AuctionLot[]).map((lot) => ({
          ...lot,
          conformationScore: Math.round(clamp(safeNumber(lot.conformationScore, 75), 1, 100)),
          reservePriceUsd: Math.max(20_000, Math.round(safeNumber(lot.reservePriceUsd, 100_000))),
          currentBidUsd: Math.max(0, Math.round(safeNumber(lot.currentBidUsd, 0))),
          highBidderSyndicateId:
            lot.highBidderSyndicateId && syndicateIds.has(lot.highBidderSyndicateId)
              ? lot.highBidderSyndicateId
              : null,
        }))
      : generateYearlingAuctionCatalog({
          seasonYear,
          horses,
          tripleCrownLedger,
          count: 8,
        });

  const lotIds = new Set(auctionLots.map((l) => l.id));
  const auctionBids: AuctionBidEvent[] = Array.isArray(raw.auctionBids)
    ? (raw.auctionBids as AuctionBidEvent[]).filter((b) => lotIds.has(b.lotId))
    : [];

  let matchRepairs = 0;
  const customMatchEvents: CustomMatchEvent[] = Array.isArray(raw.customMatchEvents)
    ? (raw.customMatchEvents as CustomMatchEvent[]).map((ev) => {
        const validCourse = courseIds.has(ev.racecourseId);
        if (!validCourse) matchRepairs += 1;
        return {
          ...ev,
          racecourseId: validCourse ? ev.racecourseId : fallbackCourseId,
          projectedHandleMultiplier: round3(clamp(safeNumber(ev.projectedHandleMultiplier, 1.35), 1.0, 3.0)),
        };
      })
    : [];

  const salesBackfilled =
    !Array.isArray(raw.auctionLots) ||
    !Array.isArray(raw.auctionBids) ||
    !Array.isArray(raw.customMatchEvents);
  diagnostics.push({
    key: 'auction_promoter',
    label: 'Yearling Sales Ring & Match Promoter',
    status: salesBackfilled || matchRepairs > 0 ? 'REPAIRED' : 'OK',
    detail: salesBackfilled
      ? 'Initialized missing yearling auction catalog, bids, or custom match-event arrays.'
      : matchRepairs > 0
        ? `Repaired ${matchRepairs} custom match-event course reference(s).`
        : `${auctionLots.length} lot(s), ${auctionBids.length} bid(s), ${customMatchEvents.length} showcase event(s) OK.`,
  });

  // 12. Apprentice Academy & Track Capital Works
  let academyRepairs = 0;
  let apprentices: ApprenticeProfile[] = [];
  if (Array.isArray(raw.apprentices) && raw.apprentices.length > 0) {
    apprentices = (raw.apprentices as ApprenticeProfile[]).map((app) => {
      const wins = Math.max(0, Math.floor(safeNumber(app.careerWins, 0)));
      const tier = resolveBugTierFromWins(wins);
      if (tier.bugTier !== app.bugTier || tier.weightAllowanceLbs !== app.weightAllowanceLbs) {
        academyRepairs += 1;
      }
      const validMentor =
        app.mentorActorId && humans.some((h) => h.id === app.mentorActorId)
          ? app.mentorActorId
          : null;
      return {
        ...app,
        careerWins: wins,
        bugTier: tier.bugTier,
        weightAllowanceLbs: tier.weightAllowanceLbs,
        rookiePoints: Math.max(0, Math.round(safeNumber(app.rookiePoints, 0))),
        mentorActorId: validMentor,
      };
    });
  } else {
    const seeded = createStarterApprentices(humans, seasonYear);
    apprentices = seeded.apprentices;
    if (seeded.addedActors.length > 0) {
      const existingIds = new Set(humans.map((h) => h.id));
      for (const actor of seeded.addedActors) {
        if (!existingIds.has(actor.id)) humans.push(actor);
      }
    }
  }

  let capitalRepairs = 0;
  const capitalProjects: TrackCapitalProject[] = Array.isArray(raw.capitalProjects)
    ? (raw.capitalProjects as TrackCapitalProject[]).map((proj) => {
        const validCourse = courseIds.has(proj.racecourseId);
        if (!validCourse) capitalRepairs += 1;
        const totalCostUsd = Math.max(100_000, Math.round(safeNumber(proj.totalCostUsd, 1_900_000)));
        const paidUsd = Math.round(clamp(safeNumber(proj.paidUsd, 0), 0, totalCostUsd));
        return {
          ...proj,
          racecourseId: validCourse ? proj.racecourseId : fallbackCourseId,
          totalCostUsd,
          paidUsd,
        };
      })
    : [];

  const academyBackfilled =
    !Array.isArray(raw.apprentices) || !Array.isArray(raw.capitalProjects);
  diagnostics.push({
    key: 'academy_capital',
    label: 'Apprentice Academy & Capital Works',
    status: academyBackfilled || academyRepairs > 0 || capitalRepairs > 0 ? 'REPAIRED' : 'OK',
    detail: academyBackfilled
      ? 'Initialized starter apprentice cohort and track capital projects collection.'
      : academyRepairs > 0 || capitalRepairs > 0
        ? `Repaired ${academyRepairs} bug-tier milestone(s) and ${capitalRepairs} capital course reference(s).`
        : `${apprentices.length} apprentice(s), ${capitalProjects.length} capital project(s) OK.`,
  });

  // 13. Aftercare Endowment, Sanctuaries & Historical Rival Almanac
  const sanctuaries: SanctuaryFacility[] =
    Array.isArray(raw.sanctuaries) && raw.sanctuaries.length > 0
      ? (raw.sanctuaries as SanctuaryFacility[]).map((s) => ({
          ...s,
          capacity: Math.max(4, Math.round(safeNumber(s.capacity, 12))),
          occupiedSlots: Math.round(
            clamp(safeNumber(s.occupiedSlots, 0), 0, Math.max(4, Math.round(safeNumber(s.capacity, 12))))
          ),
          annualUpkeepUsd: Math.max(50_000, Math.round(safeNumber(s.annualUpkeepUsd, 300_000))),
        }))
      : createStarterSanctuaries();

  const sanctIds = new Set(sanctuaries.map((s) => s.id));
  let repairedPlacements = 0;
  const aftercarePlacements: AftercarePlacement[] = Array.isArray(raw.aftercarePlacements)
    ? (raw.aftercarePlacements as AftercarePlacement[]).map((p) => {
        const validFacility = !p.facilityId || sanctIds.has(p.facilityId);
        if (!validFacility) repairedPlacements += 1;
        const grantAllocatedUsd = Math.max(0, Math.round(safeNumber(p.grantAllocatedUsd, 0)));
        if (grantAllocatedUsd !== p.grantAllocatedUsd) repairedPlacements += 1;
        return {
          ...p,
          facilityId: validFacility ? p.facilityId : null,
          grantAllocatedUsd,
        };
      })
    : [];

  const defaultEndowment = createStarterAftercareEndowment();
  const rawEndow =
    raw.aftercareEndowment && typeof raw.aftercareEndowment === 'object'
      ? (raw.aftercareEndowment as Partial<AftercareEndowmentState>)
      : null;
  const principalUsd = Math.max(
    0,
    Math.round(safeNumber(rawEndow?.principalUsd, defaultEndowment.principalUsd))
  );
  const aftercareEndowment: AftercareEndowmentState = {
    principalUsd,
    takeoutContributionPct: clamp(
      safeNumber(rawEndow?.takeoutContributionPct, defaultEndowment.takeoutContributionPct),
      0.005,
      0.03
    ),
    annualYieldUsd: Math.round(principalUsd * ENDOWMENT_ANNUAL_YIELD_RATE),
    mandatorySyndicateMatchPct: clamp(
      safeNumber(rawEndow?.mandatorySyndicateMatchPct, defaultEndowment.mandatorySyndicateMatchPct),
      0,
      0.5
    ),
  };

  const rivalBenchmarks: RivalCommissionerBenchmark[] =
    Array.isArray(raw.rivalBenchmarks) && raw.rivalBenchmarks.length >= 5
      ? (raw.rivalBenchmarks as RivalCommissionerBenchmark[])
      : createRivalCommissionerBenchmarks();

  const aftercareBackfilled =
    !Array.isArray(raw.sanctuaries) ||
    !Array.isArray(raw.aftercarePlacements) ||
    !rawEndow ||
    !Array.isArray(raw.rivalBenchmarks);
  diagnostics.push({
    key: 'aftercare_almanac',
    label: 'Aftercare Endowment & Historical Almanac',
    status: aftercareBackfilled || repairedPlacements > 0 ? 'REPAIRED' : 'OK',
    detail: aftercareBackfilled
      ? 'Initialized missing regional sanctuaries, aftercare endowment, placements, or rival benchmarks.'
      : repairedPlacements > 0
        ? `Repaired ${repairedPlacements} aftercare placement link(s) or non-finite grant value(s).`
        : `${sanctuaries.length} sanctuaries, ${aftercarePlacements.length} placement(s), ${rivalBenchmarks.length} rival benchmarks OK.`,
  });

  // 14. Stewards' Film Room & Regional Weather Fronts
  const rawProtestCases = Array.isArray(raw.protestCases)
    ? (raw.protestCases as ProtestHearingCase[])
    : [];
  const protestCases: ProtestHearingCase[] = rawProtestCases
    .filter(
      (p) =>
        raceIds.has(p.raceId) &&
        horseIds.has(p.appellantHorseId) &&
        horseIds.has(p.respondentHorseId)
    )
    .map((p) => ({
      ...p,
      respondentActorId: actorIds.has(p.respondentActorId) ? p.respondentActorId : fallbackActorId,
      marginAtWireLengths: round3(Math.max(0, safeNumber(p.marginAtWireLengths, 0))),
    }));
  const droppedProtests = rawProtestCases.length - protestCases.length;
  const precedentLog: PrecedentRulingEntry[] =
    Array.isArray(raw.precedentLog) && raw.precedentLog.length > 0
      ? (raw.precedentLog as PrecedentRulingEntry[])
      : createStarterPrecedentLog(seasonYear);
  const weatherFronts: RegionalWeatherFront[] =
    Array.isArray(raw.weatherFronts) && raw.weatherFronts.length > 0
      ? (raw.weatherFronts as RegionalWeatherFront[]).map((f) => ({
          ...f,
          startWeek: Math.round(clamp(safeNumber(f.startWeek, 1), 1, 48)),
          durationWeeks: Math.round(clamp(safeNumber(f.durationWeeks, 2), 1, 8)),
          rainfallInches: Math.max(0.2, safeNumber(f.rainfallInches, 1.2)),
          windGustMph: Math.round(clamp(safeNumber(f.windGustMph, 22), 5, 95)),
          affectedRacecourseIds: Array.isArray(f.affectedRacecourseIds)
            ? f.affectedRacecourseIds.filter((id) => courseIds.has(id))
            : racecourses.filter((c) => c.homeRegion === f.region).map((c) => c.id),
        }))
      : generateSeasonalWeatherFronts(seasonYear, racecourses);
  const rawSwitches = Array.isArray(raw.surfaceSwitches)
    ? (raw.surfaceSwitches as SurfaceSwitchOrder[])
    : [];
  const surfaceSwitches: SurfaceSwitchOrder[] = rawSwitches.filter(
    (s) => courseIds.has(s.racecourseId) && raceIds.has(s.raceId)
  );
  const droppedSwitches = rawSwitches.length - surfaceSwitches.length;

  const filmWeatherBackfilled =
    !Array.isArray(raw.protestCases) ||
    !Array.isArray(raw.precedentLog) ||
    raw.precedentLog.length === 0 ||
    !Array.isArray(raw.weatherFronts) ||
    raw.weatherFronts.length === 0 ||
    !Array.isArray(raw.surfaceSwitches);
  diagnostics.push({
    key: 'film_weather',
    label: "Stewards' Film Room & Weather Radar",
    status:
      filmWeatherBackfilled || droppedProtests > 0 || droppedSwitches > 0
        ? 'REPAIRED'
        : 'OK',
    detail: filmWeatherBackfilled
      ? 'Initialized missing protest cases, precedent log, seasonal weather fronts, or surface switches.'
      : droppedProtests > 0 || droppedSwitches > 0
        ? `Pruned ${droppedProtests} orphan protest(s) and ${droppedSwitches} orphan surface switch(es).`
        : `${protestCases.length} protest(s), ${precedentLog.length} precedent(s), ${weatherFronts.length} storm front(s), ${surfaceSwitches.length} switch(es) OK.`,
  });

  // 15. International Licensing Reciprocity & Exotic Pools
  const reciprocityTreaties: ReciprocityTreaty[] =
    Array.isArray(raw.reciprocityTreaties) && raw.reciprocityTreaties.length >= 12
      ? (raw.reciprocityTreaties as ReciprocityTreaty[]).map((t) => ({
          ...t,
          guestPermitFeeUsd: Math.max(500, Math.round(safeNumber(t.guestPermitFeeUsd, 2_500))),
        }))
      : createStarterReciprocityTreaties();
  const licenseRequests: CrossBorderLicenseRequest[] = Array.isArray(raw.licenseRequests)
    ? (raw.licenseRequests as CrossBorderLicenseRequest[]).filter(
        (req) => actorIds.has(req.actorId) && raceIds.has(req.targetRaceId)
      )
    : createStarterLicenseRequests(humans, schedule, racecourses);
  const exoticPools: ExoticPoolConfig[] =
    Array.isArray(raw.exoticPools) && raw.exoticPools.length > 0
      ? (raw.exoticPools as ExoticPoolConfig[]).map((p) => ({
          ...p,
          takeoutRate: round3(clamp(safeNumber(p.takeoutRate, 0.2), 0.12, 0.28)),
          baseBetUsd: Math.max(0.1, safeNumber(p.baseBetUsd, 1)),
          jackpotSharePct: round3(clamp(safeNumber(p.jackpotSharePct, 0), 0, 0.4)),
          carryoverPoolUsd: Math.max(0, Math.round(safeNumber(p.carryoverPoolUsd, 0))),
          consecutiveCarryoverWeeks: Math.max(
            0,
            Math.round(safeNumber(p.consecutiveCarryoverWeeks, 0))
          ),
        }))
      : createStarterExoticPools();
  const carryoverHistory: CarryoverSnapshot[] = Array.isArray(raw.carryoverHistory)
    ? (raw.carryoverHistory as CarryoverSnapshot[]).filter((snap) => courseIds.has(snap.racecourseId))
    : [];

  const reciprocityBackfilled =
    !Array.isArray(raw.reciprocityTreaties) ||
    raw.reciprocityTreaties.length < 12 ||
    !Array.isArray(raw.licenseRequests) ||
    !Array.isArray(raw.exoticPools) ||
    raw.exoticPools.length === 0 ||
    !Array.isArray(raw.carryoverHistory);
  diagnostics.push({
    key: 'reciprocity_exotics',
    label: 'Licensing Reciprocity & Exotic Pools',
    status: reciprocityBackfilled ? 'REPAIRED' : 'OK',
    detail: reciprocityBackfilled
      ? 'Initialized missing reciprocity treaties, guest permits, exotic pool rules, or carryover history.'
      : `${reciprocityTreaties.length} treaties, ${licenseRequests.length} permit(s), ${exoticPools.length} pool(s), ${carryoverHistory.length} snapshot(s) OK.`,
  });

  // 16. Hospitality, Marquee Sponsors & Anti-Doping Lab
  const venueHospitality: VenueHospitalityProfile[] =
    Array.isArray(raw.venueHospitality) && raw.venueHospitality.length > 0
      ? (raw.venueHospitality as VenueHospitalityProfile[])
          .filter((p) => courseIds.has(p.racecourseId))
          .map((p) => ({
            ...p,
            hospitalityUpgradeLevel: Math.round(clamp(safeNumber(p.hospitalityUpgradeLevel, 3), 1, 5)),
            lastAttendance: Math.max(0, Math.round(safeNumber(p.lastAttendance, 0))),
            lastGateRevenueUsd: Math.max(0, Math.round(safeNumber(p.lastGateRevenueUsd, 0))),
          }))
      : createStarterVenueHospitality(racecourses);
  let repairedSponsors = 0;
  const marqueeSponsors: MarqueeSponsorDeal[] =
    Array.isArray(raw.marqueeSponsors) && raw.marqueeSponsors.length > 0
      ? (raw.marqueeSponsors as MarqueeSponsorDeal[]).map((s) => {
          const validRace = raceIds.has(s.sponsoredRaceId);
          if (!validRace) repairedSponsors += 1;
          return {
            ...s,
            sponsoredRaceId: validRace
              ? s.sponsoredRaceId
              : schedule[0]?.id ?? s.sponsoredRaceId,
            titleFeeUsd: Math.max(0, Math.round(safeNumber(s.titleFeeUsd, 0))),
            activationBonusUsd: Math.max(0, Math.round(safeNumber(s.activationBonusUsd, 0))),
            minAttendanceTarget: Math.max(0, Math.round(safeNumber(s.minAttendanceTarget, 0))),
            minIntegrityScore: Math.round(clamp(safeNumber(s.minIntegrityScore, 70), 0, 100)),
          };
        })
      : createStarterMarqueeSponsors(schedule);
  const bioPassports: BiologicalPassport[] = Array.isArray(raw.bioPassports)
    ? syncBioPassports(horses, raw.bioPassports as BiologicalPassport[], seasonYear)
    : createStarterBioPassports(horses, seasonYear);
  const rawDopingSamples = Array.isArray(raw.dopingSamples)
    ? (raw.dopingSamples as AntiDopingSample[])
    : [];
  const dopingSamples: AntiDopingSample[] = rawDopingSamples.filter((s) => horseIds.has(s.horseId));
  const droppedDopingSamples = rawDopingSamples.length - dopingSamples.length;
  const barnRaidIntensity = Math.round(clamp(safeNumber(raw.barnRaidIntensity, 2), 0, 5));

  const hospitalityBackfilled =
    !Array.isArray(raw.venueHospitality) ||
    raw.venueHospitality.length === 0 ||
    !Array.isArray(raw.marqueeSponsors) ||
    raw.marqueeSponsors.length === 0 ||
    !Array.isArray(raw.bioPassports) ||
    !Array.isArray(raw.dopingSamples);
  diagnostics.push({
    key: 'hospitality_antidoping',
    label: 'Hospitality, Sponsors & Anti-Doping Lab',
    status:
      hospitalityBackfilled || repairedSponsors > 0 || droppedDopingSamples > 0
        ? 'REPAIRED'
        : 'OK',
    detail: hospitalityBackfilled
      ? 'Initialized missing venue hospitality profiles, sponsor deals, biological passports, or doping samples.'
      : repairedSponsors > 0 || droppedDopingSamples > 0
        ? `Repaired ${repairedSponsors} sponsor race ref(s) and pruned ${droppedDopingSamples} orphan lab sample(s).`
        : `${venueHospitality.length} venue profiles, ${marqueeSponsors.length} sponsors, ${bioPassports.length} passports, ${dopingSamples.length} sample(s) OK.`,
  });

  // 17. Backstretch Labor Guilds & Fixed-Odds Bookmaker Licensing
  const laborGuilds: LaborGuildState[] =
    Array.isArray(raw.laborGuilds) && raw.laborGuilds.length > 0
      ? (raw.laborGuilds as LaborGuildState[]).map((g) => ({
          ...g,
          hourlyWageIndex: Math.round(clamp(safeNumber(g.hourlyWageIndex, 100), 80, 140)),
          dormitoryQualityScore: Math.round(clamp(safeNumber(g.dormitoryQualityScore, 65), 0, 100)),
          morale: Math.round(clamp(safeNumber(g.morale, 70), 0, 100)),
          strikeRiskPct: Math.round(clamp(safeNumber(g.strikeRiskPct, 20), 0, 100)),
        }))
      : createStarterLaborGuilds(seasonYear);
  const fixedOddsOperators: FixedOddsOperator[] =
    Array.isArray(raw.fixedOddsOperators) && raw.fixedOddsOperators.length > 0
      ? (raw.fixedOddsOperators as FixedOddsOperator[]).map((op) => ({
          ...op,
          sourceMarketFeePct: round3(clamp(safeNumber(op.sourceMarketFeePct, 0.08), 0.04, 0.15)),
          minimumBetLiabilityUsd: Math.max(50, Math.round(safeNumber(op.minimumBetLiabilityUsd, 250))),
          toteCannibalizationPct: round3(clamp(safeNumber(op.toteCannibalizationPct, 0.12), 0, 0.35)),
        }))
      : createStarterFixedOddsOperators();
  const toteBookieSnapshots: ToteBookieSplitSnapshot[] = Array.isArray(raw.toteBookieSnapshots)
    ? (raw.toteBookieSnapshots as ToteBookieSplitSnapshot[])
    : [];

  const laborBookiesBackfilled =
    !Array.isArray(raw.laborGuilds) ||
    raw.laborGuilds.length === 0 ||
    !Array.isArray(raw.fixedOddsOperators) ||
    raw.fixedOddsOperators.length === 0 ||
    !Array.isArray(raw.toteBookieSnapshots);
  diagnostics.push({
    key: 'labor_fixed_odds',
    label: 'Backstretch Labor & Fixed-Odds Operators',
    status: laborBookiesBackfilled ? 'REPAIRED' : 'OK',
    detail: laborBookiesBackfilled
      ? 'Initialized missing regional labor guilds, fixed-odds bookmakers, or tote-vs-bookie ledger.'
      : `${laborGuilds.length} guilds, ${fixedOddsOperators.length} operators, ${toteBookieSnapshots.length} split snapshot(s) OK.`,
  });

  // 18. Global Stewards' Summit & Commissioner Press Conference Room
  const summitResolutions: SummitResolution[] =
    Array.isArray(raw.summitResolutions) && raw.summitResolutions.length > 0
      ? (raw.summitResolutions as SummitResolution[]).map((res) => ({
          ...res,
          delegateVotes: Array.isArray(res.delegateVotes)
            ? res.delegateVotes.map((v) => ({
                ...v,
                votingWeight: Math.round(clamp(safeNumber(v.votingWeight, 2), 1, 3)),
              }))
            : [],
        }))
      : conveneAnnualSummitResolutions({
          seasonYear,
          schedule,
          racecourses,
          treaties: reciprocityTreaties,
        });
  const pressSessions: PressConferenceSession[] =
    Array.isArray(raw.pressSessions) && raw.pressSessions.length > 0
      ? (raw.pressSessions as PressConferenceSession[])
      : createStarterPressSessions(seasonYear);
  const boardConfidenceOffset = Math.round(
    clamp(safeNumber(raw.boardConfidenceOffset, 0), -25, 25)
  );

  const summitPressBackfilled =
    !Array.isArray(raw.summitResolutions) ||
    raw.summitResolutions.length === 0 ||
    !Array.isArray(raw.pressSessions) ||
    raw.pressSessions.length === 0 ||
    typeof raw.boardConfidenceOffset !== 'number';
  diagnostics.push({
    key: 'summit_and_press',
    label: "Global Stewards' Summit & Press Room",
    status: summitPressBackfilled ? 'REPAIRED' : 'OK',
    detail: summitPressBackfilled
      ? 'Initialized missing annual summit resolutions, press conference transcript queue, or board confidence offset.'
      : `${summitResolutions.length} resolution(s), ${pressSessions.length} press session(s) OK.`,
  });

  // 19. Regional Championship World Cup & Naming-Rights Auctions
  let cupRepairs = 0;
  const worldCupStandings: RegionalCupStanding[] =
    Array.isArray(raw.worldCupStandings) && raw.worldCupStandings.length > 0
      ? (raw.worldCupStandings as RegionalCupStanding[]).map((s) => {
          const validCaptain = actorIds.has(s.captainActorId);
          if (!validCaptain) cupRepairs += 1;
          const nominated = Array.isArray(s.nominatedHorseIds)
            ? s.nominatedHorseIds.filter((id) => horseIds.has(id))
            : [];
          if (
            Array.isArray(s.nominatedHorseIds) &&
            nominated.length !== s.nominatedHorseIds.length
          ) {
            cupRepairs += 1;
          }
          const sanitizedDiv: Record<Discipline, number> = {
            FLAT_TURF: Math.max(0, Math.round(safeNumber(s.divisionPoints?.FLAT_TURF, 0))),
            FLAT_DIRT: Math.max(0, Math.round(safeNumber(s.divisionPoints?.FLAT_DIRT, 0))),
            STEEPLECHASE: Math.max(0, Math.round(safeNumber(s.divisionPoints?.STEEPLECHASE, 0))),
            HARNESS: Math.max(0, Math.round(safeNumber(s.divisionPoints?.HARNESS, 0))),
            QUARTER_HORSE: Math.max(0, Math.round(safeNumber(s.divisionPoints?.QUARTER_HORSE, 0))),
          };
          const awayWinBonusPoints = Math.max(0, Math.round(safeNumber(s.awayWinBonusPoints, 0)));
          const totalPoints = Math.max(0, Math.round(safeNumber(s.totalPoints, 0)));
          return {
            ...s,
            captainActorId: validCaptain ? s.captainActorId : fallbackActorId,
            nominatedHorseIds: nominated,
            divisionPoints: sanitizedDiv,
            cupRank: Math.round(clamp(safeNumber(s.cupRank, 1), 1, 5)),
            totalPoints,
            awayWinBonusPoints,
          };
        })
      : createStarterWorldCupStandings(seasonYear, horses, humans);
  const namingAssets: NamingRightsAsset[] =
    Array.isArray(raw.namingAssets) && raw.namingAssets.length > 0
      ? (raw.namingAssets as NamingRightsAsset[]).map((a) => ({
          ...a,
          heritageSensitivityPct: Math.round(clamp(safeNumber(a.heritageSensitivityPct, 50), 0, 100)),
          contractYearsRemaining: Math.max(0, Math.round(safeNumber(a.contractYearsRemaining, 0))),
          annualFeeUsd: Math.max(0, Math.round(safeNumber(a.annualFeeUsd, 0))),
        }))
      : createStarterNamingAssets(racecourses);
  const validAssetIds = new Set(namingAssets.map((a) => a.id));
  const rawNamingBids = Array.isArray(raw.namingBids)
    ? (raw.namingBids as NamingRightsBid[])
    : [];
  const namingBids: NamingRightsBid[] =
    rawNamingBids.length > 0
      ? rawNamingBids
          .filter((b) => validAssetIds.has(b.assetId))
          .map((b) => ({
            ...b,
            annualFeeUsd: Math.max(0, Math.round(safeNumber(b.annualFeeUsd, 0))),
            contractYears: Math.round(clamp(safeNumber(b.contractYears, 3), 1, 10)),
            trustImpactDelta: Math.round(clamp(safeNumber(b.trustImpactDelta, 0), -25, 25)),
          }))
      : createStarterNamingBids(namingAssets);
  const droppedNamingBids =
    rawNamingBids.length > 0 ? rawNamingBids.length - namingBids.length : 0;

  const cupNamingBackfilled =
    !Array.isArray(raw.worldCupStandings) ||
    raw.worldCupStandings.length === 0 ||
    !Array.isArray(raw.namingAssets) ||
    raw.namingAssets.length === 0 ||
    !Array.isArray(raw.namingBids) ||
    raw.namingBids.length === 0;
  diagnostics.push({
    key: 'world_cup_naming',
    label: 'World Cup Series & Naming-Rights Auctions',
    status:
      cupNamingBackfilled || cupRepairs > 0 || droppedNamingBids > 0
        ? 'REPAIRED'
        : 'OK',
    detail: cupNamingBackfilled
      ? 'Initialized missing 5-region World Cup standings, naming-rights assets, or competing bids.'
      : cupRepairs > 0 || droppedNamingBids > 0
        ? `Repaired ${cupRepairs} World Cup link(s) and pruned ${droppedNamingBids} orphan naming bid(s).`
        : `${worldCupStandings.length} regions, ${namingAssets.length} assets, ${namingBids.length} bids OK.`,
  });

  // Executive KPI Trend History (rolling 96-week snapshot ledger)
  const rawExecHistory = Array.isArray(raw.executiveHistory)
    ? (raw.executiveHistory as Partial<WeeklyExecutiveSnapshot>[])
    : [];
  let execRepaired = 0;
  const seenExecWeeks = new Set<string>();
  const sanitizedExecHistory: WeeklyExecutiveSnapshot[] = [];
  for (const row of rawExecHistory) {
    if (!row || typeof row !== 'object') {
      execRepaired += 1;
      continue;
    }
    const sYear = Math.max(1950, Math.round(safeNumber(row.seasonYear, seasonYear)));
    const wk = Math.max(1, Math.min(48, Math.round(safeNumber(row.week, 1))));
    const wkKey = `${sYear}_${wk}`;
    if (seenExecWeeks.has(wkKey)) {
      execRepaired += 1;
      continue;
    }
    seenExecWeeks.add(wkKey);
    const tUsd = Math.round(safeNumber(row.treasuryUsd, treasury));
    const pmUsd = Math.max(0, Math.round(safeNumber(row.pariMutuelHandleUsd, 0)));
    const foUsd = Math.max(0, Math.round(safeNumber(row.fixedOddsTurnoverUsd, 0)));
    const pTrust = Math.round(clamp(safeNumber(row.publicTrust, publicTrust), 0, 100));
    const hWelfare = Math.round(
      clamp(safeNumber(row.horseWelfareRating, horseWelfareRating), 0, 100)
    );
    const bConf = Math.round(
      clamp(safeNumber(row.boardConfidence, (pTrust + hWelfare) / 2), 0, 100)
    );
    const label =
      typeof row.label === 'string' && row.label.trim().length > 0
        ? row.label.trim()
        : formatExecutiveWeekLabel(sYear, wk);
    if (
      row.treasuryUsd !== tUsd ||
      row.pariMutuelHandleUsd !== pmUsd ||
      row.fixedOddsTurnoverUsd !== foUsd ||
      row.publicTrust !== pTrust ||
      row.horseWelfareRating !== hWelfare ||
      row.boardConfidence !== bConf ||
      row.label !== label
    ) {
      execRepaired += 1;
    }
    sanitizedExecHistory.push({
      seasonYear: sYear,
      week: wk,
      label,
      treasuryUsd: tUsd,
      pariMutuelHandleUsd: pmUsd,
      fixedOddsTurnoverUsd: foUsd,
      publicTrust: pTrust,
      horseWelfareRating: hWelfare,
      boardConfidence: bConf,
    });
  }
  sanitizedExecHistory.sort((a, b) => a.seasonYear - b.seasonYear || a.week - b.week);
  const execBackfilled = sanitizedExecHistory.length === 0;
  const executiveHistory: WeeklyExecutiveSnapshot[] = execBackfilled
    ? [
        createBaselineExecutiveSnapshot({
          seasonYear,
          week: currentWeek,
          treasuryUsd: treasury,
          publicTrust,
          horseWelfareRating,
          boardConfidenceOffset,
        }),
      ]
    : sanitizedExecHistory.slice(-MAX_EXECUTIVE_HISTORY_WEEKS);
  diagnostics.push({
    key: 'executive_history',
    label: 'Executive KPI Trend History',
    status: execBackfilled || execRepaired > 0 ? 'REPAIRED' : 'OK',
    detail: execBackfilled
      ? `Backfilled baseline snapshot for Season ${seasonYear}, Week ${currentWeek}.`
      : execRepaired > 0
        ? `Sanitized/deduplicated ${execRepaired} executive history record(s) (${executiveHistory.length} weeks retained).`
        : `${executiveHistory.length} weekly executive snapshot(s) verified OK.`,
  });

  // Deferred Inbox IDs by Week (non-destructive weekly triage ledger)
  const deferredAudit = sanitizeDeferredInboxIdsByWeek(raw.deferredInboxIdsByWeek);
  const deferredInboxIdsByWeek: DeferredInboxIdsByWeek = deferredAudit.sanitized;
  const deferredMissing = raw.deferredInboxIdsByWeek === undefined || raw.deferredInboxIdsByWeek === null;
  const deferredWeekBuckets = Object.keys(deferredInboxIdsByWeek).length;
  diagnostics.push({
    key: 'deferred_inbox_ids',
    label: 'Executive Inbox Deferral Ledger',
    status: deferredMissing || deferredAudit.repairedCount > 0 ? 'REPAIRED' : 'OK',
    detail: deferredMissing
      ? 'Initialized missing deferredInboxIdsByWeek map to {}.'
      : deferredAudit.repairedCount > 0
        ? `Cleaned ${deferredAudit.repairedCount} malformed/duplicate deferred inbox entry(s) (${deferredWeekBuckets} week bucket(s)).`
        : `${deferredWeekBuckets} week bucket(s) verified OK.`,
  });

  // Active Calendar Preset ID backfill
  const validPresetIds = new Set<string>(CALENDAR_PRESET_TEMPLATES.map((p) => p.id));
  const rawPresetId = typeof raw.activeCalendarPresetId === 'string' ? raw.activeCalendarPresetId : '';
  const presetRepaired = !validPresetIds.has(rawPresetId);
  const activeCalendarPresetId: CalendarPresetId = presetRepaired
    ? DEFAULT_CALENDAR_PRESET_ID
    : (rawPresetId as CalendarPresetId);
  diagnostics.push({
    key: 'active_calendar_preset',
    label: 'Seasonal Calendar Preset',
    status: presetRepaired ? 'REPAIRED' : 'OK',
    detail: presetRepaired
      ? `Backfilled activeCalendarPresetId to ${DEFAULT_CALENDAR_PRESET_ID}.`
      : `Preset ${activeCalendarPresetId} verified OK.`,
  });

  // Track Maintenance Schedule & History Log backfill
  const validTaskTypes = new Set<MaintenanceTaskType>([
    'SOIL_AERATION',
    'RAIL_ADJUSTMENT',
    'WEATHER_REMEDIATION',
  ]);
  const validMntStatuses = new Set<TrackMaintenanceStatus>([
    'SCHEDULED',
    'COMPLETED',
    'CANCELLED',
  ]);
  const rawMaintenanceMissing = !Array.isArray(raw.maintenanceLog);
  let maintenanceRepaired = 0;
  const maintenanceLog: TrackMaintenanceEntry[] = rawMaintenanceMissing
    ? createStarterMaintenanceLog(racecourses, seasonYear, currentWeek)
    : (raw.maintenanceLog as unknown[])
        .map((item, idx): TrackMaintenanceEntry | null => {
          if (!item || typeof item !== 'object') {
            maintenanceRepaired += 1;
            return null;
          }
          const e = item as Partial<TrackMaintenanceEntry>;
          if (typeof e.racecourseId !== 'string' || !courseIds.has(e.racecourseId)) {
            maintenanceRepaired += 1;
            return null;
          }
          const taskType: MaintenanceTaskType =
            e.taskType && validTaskTypes.has(e.taskType)
              ? e.taskType
              : 'SOIL_AERATION';
          const status: TrackMaintenanceStatus =
            e.status && validMntStatuses.has(e.status)
              ? e.status
              : 'SCHEDULED';
          const scheduledWeek = Math.max(
            1,
            Math.min(48, Math.round(safeNumber(e.scheduledWeek, currentWeek)))
          );
          const completedWeek =
            typeof e.completedWeek === 'number' && Number.isFinite(e.completedWeek)
              ? Math.max(1, Math.min(48, Math.round(e.completedWeek)))
              : null;
          const railOffsetFt =
            taskType === 'RAIL_ADJUSTMENT'
              ? normalizeRailOffsetFt(e.railOffsetFt)
              : null;
          if (
            taskType !== e.taskType ||
            status !== e.status ||
            scheduledWeek !== e.scheduledWeek ||
            completedWeek !== e.completedWeek
          ) {
            maintenanceRepaired += 1;
          }
          return {
            id: typeof e.id === 'string' && e.id.length > 0 ? e.id : `mnt_mig_${idx}_${Date.now()}`,
            racecourseId: e.racecourseId,
            seasonYear: Math.max(1950, Math.round(safeNumber(e.seasonYear, seasonYear))),
            scheduledWeek,
            completedWeek,
            taskType,
            railOffsetFt,
            costUsd: Math.max(0, Math.round(safeNumber(e.costUsd, 50_000))),
            compactionDelta: safeNumber(e.compactionDelta, 0),
            moistureDelta: safeNumber(e.moistureDelta, 0),
            penetrometerDelta: safeNumber(e.penetrometerDelta, 0),
            welfareSafetyBonus: Math.round(safeNumber(e.welfareSafetyBonus, 0)),
            status,
            stewardNotes:
              typeof e.stewardNotes === 'string' ? e.stewardNotes : 'Migrated maintenance record.',
          };
        })
        .filter((x): x is TrackMaintenanceEntry => x !== null)
        .slice(0, 240);

  diagnostics.push({
    key: 'maintenance_log',
    label: 'Track Maintenance & Licensing Ledger',
    status: rawMaintenanceMissing || maintenanceRepaired > 0 ? 'REPAIRED' : 'OK',
    detail: rawMaintenanceMissing
      ? `Seeded starter maintenance log (${maintenanceLog.length} entries) and verified ${racecourses.filter((c) => c.isLicensed).length}/${racecourses.length} licensed courses.`
      : maintenanceRepaired > 0
        ? `Repaired ${maintenanceRepaired} malformed/orphaned maintenance log entry(s) (${maintenanceLog.length} kept).`
        : `${maintenanceLog.length} maintenance entries verified (${racecourses.filter((c) => c.isLicensed).length}/${racecourses.length} courses licensed).`,
  });

  const rotationCheck = validateNoRepeatRotation(schedule, racecourses);
  diagnostics.push({
    key: 'rotation_schedule',
    label: '48-Course Weekly Rotation Integrity',
    status: rotationCheck.consecutiveRepeats.length > 0 ? 'WARNING' : 'OK',
    detail:
      rotationCheck.isValid
        ? `Strict no-repeat rotation intact: ${rotationCheck.uniqueVenueCount} unique host venues across ${rotationCheck.totalWeeksCovered} week(s) (${rotationCheck.licensedHostCount} licensed, ${rotationCheck.guestHostCount} guest-host).`
        : `${rotationCheck.uniqueVenueCount} unique host venue(s) across ${rotationCheck.totalWeeksCovered} week(s); ${rotationCheck.consecutiveRepeats.length} back-to-back repeat(s) and ${rotationCheck.duplicateVenueIds.length} duplicate venue(s) detected (${rotationCheck.licensedHostCount} licensed, ${rotationCheck.guestHostCount} guest-host).`,
  });

  const openHighSeverityAlerts = oddsAlerts.filter(
    (a) => a.status === 'OPEN' && a.severity === 'CRITICAL'
  ).length;
  if (openHighSeverityAlerts > 0) {
    diagnostics.push({
      key: 'integrity_warning',
      label: 'Active Surveillance Advisory',
      status: 'WARNING',
      detail: `${openHighSeverityAlerts} critical odds-drift alert(s) remain OPEN in the surveillance queue.`,
    });
  }

  return {
    schemaVersion: 12,
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    activeDisciplines,
    horses,
    humans,
    racecourses,
    schedule,
    shipments,
    syndicates,
    vetRecords,
    waiverHorseIds: Array.isArray(raw.waiverHorseIds) ? (raw.waiverHorseIds as string[]) : [],
    oddsAlerts,
    wageringCaps,
    integrityCases,
    broadcastPartners,
    postTimeSlots,
    renewalTalks,
    tripleCrownLedger,
    trackRecords,
    rulebookPolicies,
    seasonReports,
    prepSeries,
    prepStandings,
    retainers,
    mountSwitches,
    auctionLots,
    auctionBids,
    customMatchEvents,
    apprentices,
    capitalProjects,
    sanctuaries,
    aftercarePlacements,
    aftercareEndowment,
    rivalBenchmarks,
    protestCases,
    precedentLog,
    weatherFronts,
    surfaceSwitches,
    reciprocityTreaties,
    licenseRequests,
    exoticPools,
    carryoverHistory,
    venueHospitality,
    marqueeSponsors,
    bioPassports,
    dopingSamples,
    barnRaidIntensity,
    laborGuilds,
    fixedOddsOperators,
    toteBookieSnapshots,
    summitResolutions,
    pressSessions,
    boardConfidenceOffset,
    worldCupStandings,
    namingAssets,
    namingBids,
    executiveHistory,
    deferredInboxIdsByWeek,
    activeCalendarPresetId,
    maintenanceLog,
    diagnostics,
  };
}
