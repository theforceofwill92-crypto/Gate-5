/**
 * Turf & Track Commissioner — Global State Context & Persistence Provider
 * Manages season calendar, treasury, trust/welfare indices, registries, crises,
 * stewards' inquiries, Hall of Fame, multi-slot LocalStorage persistence,
 * and validated JSON save export/import.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createStarterRosterSnapshot } from '../data/starterRoster';
import {
  calculateWeeklyFinancialReport,
  formatUsd,
  type WeeklyFinancialReport,
} from '../engine/economyEngine';
import {
  adjustRacecourseTelemetry,
  applySyndicateAction,
  applyTrackLabPreset,
  applyWeatherDriftToTelemetry,
  createQuarantineShipment,
  createStarterShipments,
  createStarterSyndicates,
  createStarterVetRecords,
  processOperationsWeeklyTick,
  PROTOCOL_TIER_SPECS,
  resolveVetInspection,
  upgradeShipmentProtocol,
} from '../engine/operationsEngine';
import {
  applyMediaPartnerAction,
  createDefaultWageringCaps,
  createStarterBroadcastPartners,
  createStarterIntegrityData,
  createStarterPostTimeSlots,
  openIntegrityCaseFromAlert,
  processIntegrityMediaWeeklyTick,
  ruleOnIntegrityCase,
  shiftPostTimeSlot,
} from '../engine/integrityMediaEngine';
import {
  acceptRenewalTerms,
  buildTripleCrownLedgerEntry,
  checkAndUpdateTrackRecord,
  createStarterTrackRecords,
  createStarterTripleCrownLedger,
  generateOffSeasonRenewalTalks,
  releasePartnerToOpenMarket,
  submitRenewalCounterOffer,
} from '../engine/renewalsRecordsEngine';
import {
  amendRulebookPolicy,
  createStarterRulebookPolicies,
  generateSeasonReportCard,
  runSaveStateMigrationAndAudit,
} from '../engine/auditAndReportEngine';
import {
  createStarterPrepSeries,
  createStarterRetainers,
  generateSuspensionReplacements,
  recomputePrepStandings,
  resolveFirstCallConflicts,
  submitRetainerBid,
} from '../engine/prepRetainerEngine';
import {
  buildScheduledRaceFromMatchEvent,
  calculateSalesCommissionUsd,
  createCustomMatchEvent,
  generateYearlingAuctionCatalog,
  hammerAuctionLot,
  runAuctionRoundForLot,
} from '../engine/auctionPromoterEngine';
import {
  applyApprenticeRaceUpdates,
  assignApprenticeMentor,
  CAPITAL_PROJECT_SPECS,
  createCapitalProject,
  createStarterApprentices,
  mintSeasonalAcademyGraduates,
  processCapitalProjectsWeeklyTick,
} from '../engine/academyCapitalEngine';
import {
  createRivalCommissionerBenchmarks,
  createStarterAftercareEndowment,
  createStarterSanctuaries,
  ENDOWMENT_ANNUAL_YIELD_RATE,
  fundAftercarePlacement,
  updateEndowmentContributionRate,
  upgradeSanctuaryTier,
} from '../engine/aftercareAlmanacEngine';
import type {
  AftercareEndowmentState,
  AftercarePlacement,
  AftercareTrack,
  RivalCommissionerBenchmark,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type {
  ApprenticeProfile,
  CapitalProjectType,
  TrackCapitalProject,
} from '../types/academyAndCapital';
import type {
  AuctionBidEvent,
  AuctionLot,
  CustomMatchEvent,
  MatchEventFormat,
} from '../types/auctionAndPromoter';
import type {
  DiagnosticCheckResult,
  PolicyStrictness,
  RulebookPolicy,
  SeasonReportCard,
} from '../types/governanceAudit';
import type {
  MountSwitchEvent,
  PrepStandingRow,
  PrepTrailSeries,
  RetainerContract,
} from '../types/prepAndRetainers';
import type {
  BroadcastPartner,
  IntegrityCase,
  IntegrityRulingType,
  MediaActionType,
  OddsDriftAlert,
  PoolChannel,
  PostTimeSlot,
  WageringCapRule,
} from '../types/integrityAndMedia';
import type {
  MediaRenewalTalk,
  RenewalCounterInput,
  TrackRecordEntry,
  TripleCrownLedgerEntry,
} from '../types/renewalsAndRecords';
import type {
  QuarantineShipment,
  ShipmentProtocolTier,
  SurfaceTelemetry,
  SyndicateActionType,
  SyndicateFaction,
  TrackLabAdjustment,
  VetInspectionRecord,
  VetRulingType,
} from '../types/expansion';
import type {
  Discipline,
  Horse,
  HumanActor,
  InquiryStatus,
  Racecourse,
  RaceFinishResult,
  ScheduledRace,
  StewardsInquiryRecord,
  WeatherCondition,
} from '../types/racing';

export type SaveSlotId = 1 | 2 | 3;

export interface CrisisChoice {
  id: string;
  label: string;
  description: string;
  treasuryDelta: number;
  publicTrustDelta: number;
  welfareDelta: number;
}

export interface CommissionerCrisis {
  id: string;
  title: string;
  category: 'WELFARE' | 'INTEGRITY' | 'WEATHER' | 'FINANCE';
  severity: 'MODERATE' | 'HIGH' | 'CRITICAL';
  description: string;
  weekTriggered: number;
  choices: CrisisChoice[];
}

export interface NewsItem {
  id: string;
  seasonYear: number;
  week: number;
  category: 'ECONOMY' | 'STEWARDS' | 'WELFARE' | 'RACING' | 'CRISIS' | 'HERITAGE';
  headline: string;
  body: string;
  timestamp: string;
}

export interface HallOfFameEntry {
  id: string;
  horseId: string;
  horseName: string;
  discipline: Discipline;
  sire: string;
  dam: string;
  inductedSeason: number;
  wins: number;
  careerStarts: number;
  earnings: number;
  citation: string;
}

export interface SaveSlotSummary {
  slot: SaveSlotId;
  exists: boolean;
  seasonYear: number;
  currentWeek: number;
  treasury: number;
  publicTrust: number;
  horseWelfareRating: number;
  lastSavedAt: string | null;
}

export interface InquiryResolutionInput {
  status: Exclude<InquiryStatus, 'NONE' | 'PENDING'>;
  fineAmountUsd: number;
  suspensionWeeks: number;
  rulingNotes: string;
}

export interface CommissionerState {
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
  activeCrisis: CommissionerCrisis | null;
  newsFeed: NewsItem[];
  hallOfFame: HallOfFameEntry[];
  inquiries: StewardsInquiryRecord[];
  takeoutRateOverride: number | null;
  lastFinancialReport: WeeklyFinancialReport | null;
  financialHistory: WeeklyFinancialReport[];
  activeSlot: SaveSlotId;
  lastSavedAt: string | null;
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
  lastDiagnostics: DiagnosticCheckResult[];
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
}

export interface CommissionerContextValue extends CommissionerState {
  advanceWeek: () => WeeklyFinancialReport;
  adjustTrackMaintenanceBudget: (racecourseId: string, newAnnualBudget: number) => void;
  toggleDiscipline: (discipline: Discipline) => void;
  setTakeoutRateOverride: (rate: number | null) => void;
  resolveStewardsInquiry: (inquiryId: string, resolution: InquiryResolutionInput) => void;
  resolveCrisis: (choiceId: string) => void;
  recordRaceResults: (
    raceId: string,
    results: RaceFinishResult[],
    inquiry?: Omit<StewardsInquiryRecord, 'id'>,
    newOddsAlerts?: OddsDriftAlert[]
  ) => void;
  inductIntoHallOfFame: (horseId: string, citation: string) => void;
  pushNewsItem: (
    item: Omit<NewsItem, 'id' | 'week' | 'seasonYear' | 'timestamp'>
  ) => void;
  dispatchInternationalShipment: (
    horseId: string,
    targetRaceId: string,
    protocolTier: ShipmentProtocolTier
  ) => void;
  upgradeShipmentTier: (
    shipmentId: string,
    nextTier: ShipmentProtocolTier,
    useSyndicateCopay: boolean
  ) => void;
  performSyndicateAction: (syndicateId: string, action: SyndicateActionType) => void;
  updateRacecourseTelemetry: (
    racecourseId: string,
    patch: Partial<
      Pick<
        SurfaceTelemetry,
        'cushionDepthInches' | 'moisturePercent' | 'penetrometerReading' | 'compactionIndex'
      >
    >
  ) => void;
  applyTrackPrepPreset: (racecourseId: string, action: TrackLabAdjustment) => void;
  ruleOnVetInspection: (recordId: string, ruling: VetRulingType) => void;
  updateWageringCapRule: (
    poolChannel: PoolChannel,
    patch: Partial<
      Pick<
        WageringCapRule,
        'maxSingleTicketUsd' | 'computerAssistedWageringCutoffMinutes' | 'comminglingTakeoutSplit'
      >
    >
  ) => void;
  escalateOddsAlert: (alertId: string) => void;
  clearOddsAlert: (alertId: string) => void;
  decideIntegrityCase: (caseId: string, ruling: IntegrityRulingType) => void;
  shiftRacePostTime: (raceId: string, deltaMinutes: number) => void;
  executeMediaPartnerAction: (
    partnerId: string,
    action: MediaActionType,
    raceContextLabel?: string
  ) => void;
  acceptMediaRenewal: (talkId: string) => void;
  counterMediaRenewal: (talkId: string, counter: RenewalCounterInput) => void;
  releaseMediaPartner: (talkId: string) => void;
  openOffSeasonRenewals: () => void;
  applyEndOfSeasonRenewalsAndLedger: (
    renewalTalks: MediaRenewalTalk[],
    newTripleCrownEntries: TripleCrownLedgerEntry[]
  ) => void;
  amendPolicyStrictness: (policyId: string, strictness: PolicyStrictness) => void;
  runDiagnosticsAudit: () => DiagnosticCheckResult[];
  generateCurrentSeasonReport: () => SeasonReportCard;
  placeRetainerOffer: (
    contractId: string,
    syndicateId: string,
    bidFeeUsd: number,
    activateImmediately?: boolean
  ) => void;
  toggleRetainerFirstCall: (contractId: string) => void;
  releaseRetainer: (contractId: string) => void;
  resolveRaceFirstCallConflicts: (raceId: string) => void;
  recalculatePrepStandingsNow: () => void;
  generateSalesCatalog: (count?: number) => void;
  advanceAuctionBiddingRound: (lotId: string) => void;
  hammerLot: (lotId: string) => void;
  announceCustomMatchEvent: (input: {
    title: string;
    scheduledWeek: number;
    racecourseId: string;
    discipline: Discipline;
    distanceFurlongs: number;
    format: MatchEventFormat;
    invitedHorseIds: string[];
    guaranteedPurseUsd: number;
    sponsorSubsidyUsd: number;
  }) => { ok: boolean; error?: string };
  setApprenticeMentor: (apprenticeId: string, mentorActorId: string | null) => void;
  fundCapitalProject: (
    racecourseId: string,
    projectType: CapitalProjectType
  ) => { ok: boolean; error?: string };
  mintAcademyClassNow: (count?: number) => void;
  setAftercareTakeoutRate: (rate: number) => void;
  contributeToEndowmentPrincipal: (amountUsd: number) => { ok: boolean; error?: string };
  fundRetireePlacement: (
    placementId: string,
    targetTrack?: AftercareTrack
  ) => { ok: boolean; error?: string };
  upgradeSanctuary: (sanctuaryId: string) => { ok: boolean; error?: string };
  saveToSlot: (slot: SaveSlotId) => void;
  loadFromSlot: (slot: SaveSlotId) => boolean;
  deleteSlot: (slot: SaveSlotId) => void;
  listSaveSlots: () => SaveSlotSummary[];
  exportSaveJson: () => string;
  importSaveJson: (rawJson: string) => { ok: boolean; error?: string };
  resetNewSeason: () => void;
}

const SCHEMA_VERSION = 6;
const ALL_DISCIPLINES: Discipline[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];
const ACTIVE_SLOT_STORAGE_KEY = 'ttc_commissioner_active_slot';
const slotKey = (slot: SaveSlotId): string => `ttc_commissioner_save_slot_${slot}`;
const MAX_NEWS_ITEMS = 60;
const MAX_FINANCIAL_HISTORY = 48;

const WEATHER_OPTIONS: WeatherCondition[] = [
  'CLEAR',
  'PARTLY_CLOUDY',
  'OVERCAST',
  'MIST',
  'LIGHT_RAIN',
  'HEAVY_RAIN',
];

function clampMetric(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function createInitialState(slot: SaveSlotId = 1): CommissionerState {
  const roster = createStarterRosterSnapshot();
  const nowIso = new Date().toISOString();
  const shipments = createStarterShipments(roster.horses, roster.calendar, 1);
  const syndicates = createStarterSyndicates();
  const vetRecords = createStarterVetRecords(
    roster.calendar,
    roster.racecourses,
    roster.horses,
    shipments
  );
  const wageringCaps = createDefaultWageringCaps();
  const broadcastPartners = createStarterBroadcastPartners();
  const postTimeSlots = createStarterPostTimeSlots(
    roster.calendar,
    roster.racecourses,
    broadcastPartners
  );
  const { oddsAlerts, integrityCases } = createStarterIntegrityData(
    roster.calendar,
    roster.horses
  );
  const trackRecords = createStarterTrackRecords(roster.racecourses, roster.calendar);
  const tripleCrownLedger = createStarterTripleCrownLedger();
  const renewalTalks = generateOffSeasonRenewalTalks({
    seasonYear: 2026,
    broadcastPartners,
    integrityCases,
    postTimeSlots,
    schedule: roster.calendar,
  });
  const rulebookPolicies = createStarterRulebookPolicies(2026);
  const prepSeries = createStarterPrepSeries(roster.calendar, roster.racecourses);
  const prepStandings = recomputePrepStandings(
    prepSeries,
    roster.calendar,
    roster.horses,
    roster.racecourses
  );
  const retainers = createStarterRetainers(
    [...roster.jockeysAndDrivers, ...roster.trainers],
    syndicates,
    2026
  );
  const auctionLots = generateYearlingAuctionCatalog({
    seasonYear: 2026,
    horses: roster.horses,
    tripleCrownLedger,
    count: 8,
  });
  const baseHumans = [...roster.jockeysAndDrivers, ...roster.trainers];
  const { apprentices, addedActors: academyActors } = createStarterApprentices(baseHumans, 2026);
  const allStarterHumans = [...baseHumans, ...academyActors];
  const sanctuaries = createStarterSanctuaries();
  const aftercareEndowment = createStarterAftercareEndowment();
  const rivalBenchmarks = createRivalCommissionerBenchmarks();

  return {
    schemaVersion: SCHEMA_VERSION,
    seasonYear: 2026,
    currentWeek: 1,
    treasury: 14_500_000,
    publicTrust: 82,
    horseWelfareRating: 86,
    activeDisciplines: [...ALL_DISCIPLINES],
    horses: roster.horses,
    humans: allStarterHumans,
    racecourses: roster.racecourses,
    schedule: roster.calendar,
    activeCrisis: null,
    newsFeed: [
      {
        id: 'news_opening_charter',
        seasonYear: 2026,
        week: 1,
        category: 'HERITAGE',
        headline: '2026 Racing Charter Convened',
        body: 'All five sanctioned disciplines, 10 licensed racecourses, 5 voting syndicates, and global biosecurity airlift corridors are active for Week 1.',
        timestamp: nowIso,
      },
    ],
    hallOfFame: [
      {
        id: 'hof_starter_windsor',
        horseId: 'hrs_turf_07',
        horseName: 'Windsor Anthem',
        discipline: 'FLAT_TURF',
        sire: 'Wootton Harp',
        dam: 'Golden Abbey',
        inductedSeason: 2025,
        wins: 9,
        careerStarts: 24,
        earnings: 1_980_000,
        citation: 'Inaugural modern turf mare honoree for sustained Group I excellence.',
      },
    ],
    inquiries: [],
    takeoutRateOverride: null,
    lastFinancialReport: null,
    financialHistory: [],
    activeSlot: slot,
    lastSavedAt: nowIso,
    shipments,
    syndicates,
    vetRecords,
    waiverHorseIds: [],
    oddsAlerts,
    wageringCaps,
    integrityCases,
    broadcastPartners,
    postTimeSlots,
    renewalTalks,
    tripleCrownLedger,
    trackRecords,
    rulebookPolicies,
    seasonReports: [],
    prepSeries,
    prepStandings,
    retainers,
    mountSwitches: [],
    auctionLots,
    auctionBids: [],
    customMatchEvents: [],
    apprentices,
    capitalProjects: [],
    sanctuaries,
    aftercarePlacements: [],
    aftercareEndowment,
    rivalBenchmarks,
    lastDiagnostics: [
      {
        key: 'boot',
        label: 'Initial Charter Snapshot',
        status: 'OK',
        detail: 'All starter registries, policies, prep trails, retainers, sales catalog, academy, aftercare, and ledgers verified.',
      },
    ],
  };
}

function deterministicHash(seed: number): number {
  let x = (seed ^ 0x6d2b79f5) >>> 0;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

function maybeGenerateWeeklyCrisis(
  week: number,
  welfare: number,
  publicTrust: number,
  seasonYear: number
): CommissionerCrisis | null {
  const roll = deterministicHash(seasonYear * 997 + week * 131);
  if (roll > 0.22) return null;

  if (welfare < 72) {
    return {
      id: `crisis_welfare_w${week}`,
      title: 'Equine Safety Coalition Inquiry',
      category: 'WELFARE',
      severity: 'HIGH',
      description:
        'Independent veterinarians flagged rising fatigue and surface-hardness complaints across recent racecards.',
      weekTriggered: week,
      choices: [
        {
          id: 'choice_full_audit',
          label: 'Commission Track-Wide Vet Audit',
          description: 'Fund mandatory diagnostic imaging and cushion resurfacing across venues.',
          treasuryDelta: -420_000,
          publicTrustDelta: 7,
          welfareDelta: 9,
        },
        {
          id: 'choice_partial_review',
          label: 'Issue Advisory Guidelines Only',
          description: 'Keep costs contained with non-binding trainer advisories.',
          treasuryDelta: -60_000,
          publicTrustDelta: -4,
          welfareDelta: -2,
        },
      ],
    };
  }

  if (publicTrust < 75) {
    return {
      id: `crisis_integrity_w${week}`,
      title: 'Media Scrutiny on Stewards Transparency',
      category: 'INTEGRITY',
      severity: 'MODERATE',
      description:
        'Broadcast analysts are requesting public release of head-on inquiry footage and steward ruling rationales.',
      weekTriggered: week,
      choices: [
        {
          id: 'choice_publish_logs',
          label: 'Publish Full Ruling Transcripts',
          description: 'Modernize the stewards feed with public camera breakdowns.',
          treasuryDelta: -185_000,
          publicTrustDelta: 8,
          welfareDelta: 2,
        },
        {
          id: 'choice_decline_release',
          label: 'Retain Closed Review Protocol',
          description: 'Protect internal deliberation privacy at the expense of public sentiment.',
          treasuryDelta: 0,
          publicTrustDelta: -6,
          welfareDelta: 0,
        },
      ],
    };
  }

  return {
    id: `crisis_weather_w${week}`,
    title: 'Regional Storm System Alert',
    category: 'WEATHER',
    severity: 'MODERATE',
    description:
      'Severe rain bands threaten drainage capacity ahead of upcoming graded fixtures.',
    weekTriggered: week,
    choices: [
      {
        id: 'choice_emergency_drainage',
        label: 'Deploy Emergency Drainage Crews',
        description: 'Run round-the-clock pumping and aeration to protect turf footing.',
        treasuryDelta: -210_000,
        publicTrustDelta: 3,
        welfareDelta: 5,
      },
      {
        id: 'choice_accept_heavy_track',
        label: 'Proceed on Heavy Footing',
        description: 'Save emergency capital and run fixtures on rain-softened going.',
        treasuryDelta: 0,
        publicTrustDelta: -2,
        welfareDelta: -4,
      },
    ],
  };
}

function validateImportedState(parsed: unknown): CommissionerState | null {
  const audited = runSaveStateMigrationAndAudit(parsed);
  if (!audited) return null;
  const candidate = parsed as Partial<CommissionerState>;

  const slotCandidate: SaveSlotId =
    candidate.activeSlot === 1 || candidate.activeSlot === 2 || candidate.activeSlot === 3
      ? candidate.activeSlot
      : 1;

  return {
    schemaVersion: audited.schemaVersion,
    seasonYear: audited.seasonYear,
    currentWeek: audited.currentWeek,
    treasury: audited.treasury,
    publicTrust: audited.publicTrust,
    horseWelfareRating: audited.horseWelfareRating,
    activeDisciplines: audited.activeDisciplines,
    horses: audited.horses,
    humans: audited.humans,
    racecourses: audited.racecourses,
    schedule: audited.schedule,
    activeCrisis: candidate.activeCrisis ?? null,
    newsFeed: Array.isArray(candidate.newsFeed) ? candidate.newsFeed.slice(0, MAX_NEWS_ITEMS) : [],
    hallOfFame: Array.isArray(candidate.hallOfFame) ? candidate.hallOfFame : [],
    inquiries: Array.isArray(candidate.inquiries) ? candidate.inquiries : [],
    takeoutRateOverride:
      typeof candidate.takeoutRateOverride === 'number' && Number.isFinite(candidate.takeoutRateOverride)
        ? candidate.takeoutRateOverride
        : null,
    lastFinancialReport: candidate.lastFinancialReport ?? null,
    financialHistory: Array.isArray(candidate.financialHistory)
      ? candidate.financialHistory.slice(0, MAX_FINANCIAL_HISTORY)
      : [],
    activeSlot: slotCandidate,
    lastSavedAt: new Date().toISOString(),
    shipments: audited.shipments,
    syndicates: audited.syndicates,
    vetRecords: audited.vetRecords,
    waiverHorseIds: audited.waiverHorseIds,
    oddsAlerts: audited.oddsAlerts,
    wageringCaps: audited.wageringCaps,
    integrityCases: audited.integrityCases,
    broadcastPartners: audited.broadcastPartners,
    postTimeSlots: audited.postTimeSlots,
    renewalTalks: audited.renewalTalks,
    tripleCrownLedger: audited.tripleCrownLedger,
    trackRecords: audited.trackRecords,
    rulebookPolicies: audited.rulebookPolicies,
    seasonReports: audited.seasonReports,
    prepSeries: audited.prepSeries,
    prepStandings: audited.prepStandings,
    retainers: audited.retainers,
    mountSwitches: audited.mountSwitches,
    auctionLots: audited.auctionLots,
    auctionBids: audited.auctionBids,
    customMatchEvents: audited.customMatchEvents,
    apprentices: audited.apprentices,
    capitalProjects: audited.capitalProjects,
    sanctuaries: audited.sanctuaries,
    aftercarePlacements: audited.aftercarePlacements,
    aftercareEndowment: audited.aftercareEndowment,
    rivalBenchmarks: audited.rivalBenchmarks,
    lastDiagnostics: audited.diagnostics,
  };
}

function readSlotFromStorage(slot: SaveSlotId): CommissionerState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(slotKey(slot));
    if (!raw) return null;
    return validateImportedState(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeSlotToStorage(slot: SaveSlotId, state: CommissionerState): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_SLOT_STORAGE_KEY, String(slot));
    storage.setItem(
      slotKey(slot),
      JSON.stringify({ ...state, activeSlot: slot, lastSavedAt: new Date().toISOString() })
    );
  } catch {
    // Quota or private-mode errors are swallowed safely to keep session running.
  }
}

const CommissionerContext = createContext<CommissionerContextValue | null>(null);

export interface CommissionerProviderProps {
  children: React.ReactNode;
}

export const CommissionerProvider: React.FC<CommissionerProviderProps> = ({ children }) => {
  const [state, setState] = useState<CommissionerState>(() => {
    const storage = getStorage();
    const rawSlot = storage?.getItem(ACTIVE_SLOT_STORAGE_KEY);
    const preferredSlot: SaveSlotId = rawSlot === '2' ? 2 : rawSlot === '3' ? 3 : 1;
    return readSlotFromStorage(preferredSlot) ?? createInitialState(preferredSlot);
  });

  // Automatic LocalStorage persistence whenever commissioner state updates.
  useEffect(() => {
    writeSlotToStorage(state.activeSlot, state);
  }, [state]);

  const pushNewsItem = useCallback(
    (item: Omit<NewsItem, 'id' | 'week' | 'seasonYear' | 'timestamp'>) => {
      setState((prev) => {
        const entry: NewsItem = {
          ...item,
          id: `news_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          timestamp: new Date().toISOString(),
        };
        return {
          ...prev,
          newsFeed: [entry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        };
      });
    },
    []
  );

  const advanceWeek = useCallback((): WeeklyFinancialReport => {
    const weekRaces = state.schedule.filter((r) => r.week === state.currentWeek);
    const report = calculateWeeklyFinancialReport({
      seasonYear: state.seasonYear,
      week: state.currentWeek,
      weekRaces,
      racecourses: state.racecourses,
      horses: state.horses,
      humans: state.humans,
      activeDisciplines: state.activeDisciplines,
      publicTrust: state.publicTrust,
      horseWelfareRating: state.horseWelfareRating,
      customBaseTakeoutRate: state.takeoutRateOverride,
      wageringCaps: state.wageringCaps,
      broadcastPartners: state.broadcastPartners,
      postTimeSlots: state.postTimeSlots,
      rulebookPolicies: state.rulebookPolicies,
      // Sales commissions settle directly into treasury on hammer fall to prevent double-counting.
      auctionCommissionRevenue: 0,
      capitalProjects: state.capitalProjects,
      aftercareEndowment: state.aftercareEndowment,
    });

    setState((prev) => {
      const nextWeekRaw = prev.currentWeek + 1;
      const rolledSeason = nextWeekRaw > 48;
      const nextWeek = rolledSeason ? 1 : nextWeekRaw;
      const nextYear = rolledSeason ? prev.seasonYear + 1 : prev.seasonYear;

      // Update racecourse weather and drift physical surface telemetry accordingly.
      const updatedCourses = prev.racecourses.map((course, idx) => {
        const pick = Math.floor(
          deterministicHash(nextYear * 409 + nextWeek * 97 + idx * 31) * WEATHER_OPTIONS.length
        );
        const weatherForecast = WEATHER_OPTIONS[pick % WEATHER_OPTIONS.length];
        const drifted = applyWeatherDriftToTelemetry(
          course,
          weatherForecast,
          nextWeek,
          prev.capitalProjects
        );
        return {
          ...drifted,
          weatherForecast,
        };
      });

      // Horses gradually recover soundness during rest weeks; suspended licensees serve time.
      const baseHorses = prev.horses.map((horse) => ({
        ...horse,
        stats: {
          ...horse.stats,
          soundness: horse.isRetired
            ? horse.stats.soundness
            : Math.min(100, horse.stats.soundness + 2),
        },
      }));

      const updatedHumans = prev.humans.map((actor) => ({
        ...actor,
        suspensionWeeks: Math.max(0, actor.suspensionWeeks - 1),
      }));

      // Process international shipments, pre-race vet exams, and syndicate politics.
      const ops = processOperationsWeeklyTick({
        seasonYear: nextYear,
        nextWeek,
        shipments: prev.shipments,
        syndicates: prev.syndicates,
        vetRecords: prev.vetRecords,
        horses: baseHorses,
        racecourses: updatedCourses,
        schedule: prev.schedule,
        publicTrust: prev.publicTrust,
        horseWelfareRating: prev.horseWelfareRating,
        recentNetCashflow: report.netCashflow,
      });

      const regionUpdates = new Map(ops.horsesUpdatedRegions.map((u) => [u.horseId, u.region]));
      const updatedHorses = baseHorses.map((horse) => {
        const newRegion = regionUpdates.get(horse.id);
        return newRegion ? { ...horse, currentRegion: newRegion } : horse;
      });

      // Process integrity surveillance alerts and broadcast post-time clashes.
      const mediaTick = processIntegrityMediaWeeklyTick({
        nextWeek,
        oddsAlerts: prev.oddsAlerts,
        integrityCases: prev.integrityCases,
        wageringCaps: prev.wageringCaps,
        broadcastPartners: prev.broadcastPartners,
        postTimeSlots: prev.postTimeSlots,
        schedule: prev.schedule,
        racecourses: updatedCourses,
        horses: updatedHorses,
      });

      const pendingInquiriesCount = prev.inquiries.filter((i) => i.status === 'PENDING').length;
      const trustDelta =
        (pendingInquiriesCount > 0 ? -pendingInquiriesCount : 0) +
        ops.trustDelta +
        mediaTick.trustDelta;
      const avgBudgetRatio =
        updatedCourses.reduce((sum, c) => sum + c.maintenanceBudget, 0) /
        Math.max(1, updatedCourses.length * 1_900_000);
      const welfareDelta = (avgBudgetRatio >= 1.05 ? 1 : avgBudgetRatio < 0.75 ? -2 : 0) + ops.welfareDelta;

      const nextTrust = clampMetric(prev.publicTrust + trustDelta);
      const nextWelfare = clampMetric(prev.horseWelfareRating + welfareDelta);

      const triggeredCrisis =
        prev.activeCrisis ?? maybeGenerateWeeklyCrisis(nextWeek, nextWelfare, nextTrust, nextYear);

      const nowIso = new Date().toISOString();
      const newItems: NewsItem[] = [
        {
          id: `news_w${nextYear}_${nextWeek}_econ`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'ECONOMY',
          headline: `Week ${prev.currentWeek} Settlement: ${formatUsd(report.netCashflow)}`,
          body: report.summaryNotes.join(' '),
          timestamp: nowIso,
        },
        ...ops.newsEntries.map((entry, idx) => ({
          id: `news_ops_${nextYear}_${nextWeek}_${idx}`,
          seasonYear: nextYear,
          week: nextWeek,
          category: entry.category,
          headline: entry.headline,
          body: entry.body,
          timestamp: nowIso,
        })),
        ...mediaTick.newsEntries.map((entry, idx) => ({
          id: `news_media_${nextYear}_${nextWeek}_${idx}`,
          seasonYear: nextYear,
          week: nextWeek,
          category: entry.category,
          headline: entry.headline,
          body: entry.body,
          timestamp: nowIso,
        })),
      ];

      if (rolledSeason) {
        newItems.unshift({
          id: `news_season_${nextYear}`,
          seasonYear: nextYear,
          week: 1,
          category: 'HERITAGE',
          headline: `Season ${nextYear} Begins`,
          body: 'Annual graded stakes calendars reset and fresh licensing audits take effect.',
          timestamp: nowIso,
        });
      }

      if (triggeredCrisis && !prev.activeCrisis) {
        newItems.unshift({
          id: `news_crisis_${triggeredCrisis.id}`,
          seasonYear: nextYear,
          week: nextWeek,
          category: 'CRISIS',
          headline: `Crisis Alert: ${triggeredCrisis.title}`,
          body: triggeredCrisis.description,
          timestamp: nowIso,
        });
      }

      // On season rollover, clear old results and archive the SeasonReportCard.
      const nextSchedule = rolledSeason
        ? prev.schedule.map((r) => ({ ...r, results: [], inquiryTriggered: false }))
        : prev.schedule;
      const nextSeasonReports = rolledSeason
        ? [
            generateSeasonReportCard({
              seasonYear: prev.seasonYear,
              publicTrust: nextTrust,
              horseWelfareRating: nextWelfare,
              integrityCases: mediaTick.integrityCases,
              oddsAlerts: mediaTick.oddsAlerts,
              vetRecords: ops.vetRecords,
              financialHistory: [report, ...prev.financialHistory],
              broadcastPartners: mediaTick.broadcastPartners,
              postTimeSlots: prev.postTimeSlots,
              trackRecords: prev.trackRecords,
              tripleCrownLedger: prev.tripleCrownLedger,
              syndicates: ops.syndicates,
              rulebookPolicies: prev.rulebookPolicies,
              priorReportCard: prev.seasonReports[0] ?? null,
              aftercarePlacements: prev.aftercarePlacements,
              sanctuaries: prev.sanctuaries,
            }),
            ...prev.seasonReports.filter((r) => r.seasonYear !== prev.seasonYear),
          ]
        : prev.seasonReports;

      const nextAuctionLots = rolledSeason
        ? [
            ...generateYearlingAuctionCatalog({
              seasonYear: nextYear,
              horses: updatedHorses,
              tripleCrownLedger: prev.tripleCrownLedger,
              count: 8,
            }),
            ...prev.auctionLots,
          ].slice(0, 64)
        : prev.auctionLots;

      const capitalTick = processCapitalProjectsWeeklyTick({
        capitalProjects: prev.capitalProjects,
        racecourses: updatedCourses,
        postTimeSlots: mediaTick.postTimeSlots,
        schedule: nextSchedule,
        currentWeek: nextWeek,
      });

      const academyRoll = rolledSeason
        ? mintSeasonalAcademyGraduates({
            seasonYear: nextYear,
            existingApprentices: prev.apprentices,
            existingHumans: updatedHumans,
            count: 2,
          })
        : { newApprentices: [] as ApprenticeProfile[], newActors: [] as HumanActor[] };

      const capitalNews: NewsItem[] = capitalTick.completedHeadlines.map((headline, idx) => ({
        id: `news_cap_done_${nextYear}_${nextWeek}_${idx}`,
        seasonYear: nextYear,
        week: nextWeek,
        category: 'ECONOMY',
        headline,
        body: 'Permanent track capital modifiers and any unlocked evening broadcast slots are now active.',
        timestamp: nowIso,
      }));
      if (academyRoll.newApprentices.length > 0) {
        capitalNews.push({
          id: `news_acad_${nextYear}`,
          seasonYear: nextYear,
          week: 1,
          category: 'HERITAGE',
          headline: `Academy Cohort ${nextYear}: ${academyRoll.newApprentices.length} New Apprentices Licensed`,
          body: academyRoll.newActors.map((a) => `${a.name} (${a.disciplineSpecialty.replace('_', ' ')})`).join(', '),
          timestamp: nowIso,
        });
      }

      const nextPrincipal =
        prev.aftercareEndowment.principalUsd + report.aftercareContributionCost;
      const nextEndowment: AftercareEndowmentState = {
        ...prev.aftercareEndowment,
        principalUsd: nextPrincipal,
        annualYieldUsd: Math.round(nextPrincipal * ENDOWMENT_ANNUAL_YIELD_RATE),
      };
      const waitlistCount = prev.aftercarePlacements.filter(
        (p) => p.rehomingStatus === 'UNFUNDED_WAITLIST'
      ).length;
      const waitlistBacklash = waitlistCount > 0 && nextWeek % 4 === 0 ? -Math.min(3, waitlistCount) : 0;

      return {
        ...prev,
        seasonYear: nextYear,
        currentWeek: nextWeek,
        treasury: prev.treasury + report.netCashflow,
        publicTrust: clampMetric(nextTrust + waitlistBacklash),
        horseWelfareRating: clampMetric(nextWelfare + capitalTick.welfareDelta + waitlistBacklash),
        racecourses: capitalTick.racecourses,
        horses: updatedHorses,
        humans: academyRoll.newActors.length > 0 ? [...updatedHumans, ...academyRoll.newActors] : updatedHumans,
        schedule: nextSchedule,
        activeCrisis: triggeredCrisis,
        lastFinancialReport: report,
        financialHistory: [report, ...prev.financialHistory].slice(0, MAX_FINANCIAL_HISTORY),
        newsFeed: [...capitalNews, ...newItems, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        shipments: ops.shipments,
        syndicates: ops.syndicates,
        vetRecords: ops.vetRecords,
        waiverHorseIds: rolledSeason ? [] : prev.waiverHorseIds,
        oddsAlerts: mediaTick.oddsAlerts,
        integrityCases: mediaTick.integrityCases,
        broadcastPartners: mediaTick.broadcastPartners,
        seasonReports: nextSeasonReports,
        postTimeSlots: capitalTick.postTimeSlots,
        auctionLots: nextAuctionLots,
        apprentices: academyRoll.newApprentices.length > 0
          ? [...academyRoll.newApprentices, ...prev.apprentices]
          : prev.apprentices,
        capitalProjects: capitalTick.capitalProjects,
        aftercareEndowment: nextEndowment,
        lastSavedAt: nowIso,
      };
    });

    return report;
  }, [state]);

  const adjustTrackMaintenanceBudget = useCallback(
    (racecourseId: string, newAnnualBudget: number) => {
      const sanitizedBudget = Math.max(250_000, Math.min(10_000_000, Math.round(newAnnualBudget)));
      setState((prev) => {
        const course = prev.racecourses.find((c) => c.id === racecourseId);
        if (!course) return prev;
        const delta = sanitizedBudget - course.maintenanceBudget;
        const welfareShift = delta >= 250_000 ? 2 : delta <= -250_000 ? -3 : 0;

        return {
          ...prev,
          racecourses: prev.racecourses.map((c) =>
            c.id === racecourseId ? { ...c, maintenanceBudget: sanitizedBudget } : c
          ),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + welfareShift),
          newsFeed: [
            {
              id: `news_maint_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'WELFARE',
              headline: `${course.name} Budget Adjusted`,
              body: `Annual maintenance budget updated to ${formatUsd(sanitizedBudget)}.`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const toggleDiscipline = useCallback((discipline: Discipline) => {
    setState((prev) => {
      const exists = prev.activeDisciplines.includes(discipline);
      if (exists && prev.activeDisciplines.length === 1) {
        return prev;
      }
      const next = exists
        ? prev.activeDisciplines.filter((d) => d !== discipline)
        : [...prev.activeDisciplines, discipline];
      return {
        ...prev,
        activeDisciplines: next,
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const setTakeoutRateOverride = useCallback((rate: number | null) => {
    setState((prev) => {
      const sanitized =
        rate === null ? null : Math.round(Math.max(0.12, Math.min(0.25, rate)) * 1000) / 1000;
      const trustDelta =
        sanitized !== null && sanitized >= 0.22
          ? -3
          : sanitized !== null && sanitized <= 0.16
            ? 2
            : 0;
      return {
        ...prev,
        takeoutRateOverride: sanitized,
        publicTrust: clampMetric(prev.publicTrust + trustDelta),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const resolveStewardsInquiry = useCallback(
    (inquiryId: string, resolution: InquiryResolutionInput) => {
      setState((prev) => {
        const inquiry = prev.inquiries.find((i) => i.id === inquiryId);
        if (!inquiry || inquiry.status !== 'PENDING') return prev;

        const updatedInquiries = prev.inquiries.map((i) =>
          i.id === inquiryId
            ? {
                ...i,
                status: resolution.status,
                fineAmountUsd: Math.max(0, Math.round(resolution.fineAmountUsd)),
                suspensionWeeks: Math.max(0, Math.round(resolution.suspensionWeeks)),
                rulingNotes: resolution.rulingNotes,
              }
            : i
        );

        const updatedHumans = prev.humans.map((actor) =>
          actor.id === inquiry.offendingActorId
            ? {
                ...actor,
                suspensionWeeks:
                  actor.suspensionWeeks + Math.max(0, Math.round(resolution.suspensionWeeks)),
              }
            : actor
        );

        const updatedSchedule = prev.schedule.map((race) => {
          if (race.id !== inquiry.raceId) return race;
          if (resolution.status !== 'UPHELD_DQ' || race.results.length === 0) {
            return { ...race, inquiryTriggered: false };
          }
          const reordered = [...race.results].sort((a, b) => a.placedPosition - b.placedPosition);
          const offIdx = reordered.findIndex((r) => r.horseId === inquiry.offendingHorseId);
          const affIdx = reordered.findIndex((r) => r.horseId === inquiry.affectedHorseId);
          if (offIdx >= 0 && affIdx >= 0 && offIdx < affIdx) {
            const [offender] = reordered.splice(offIdx, 1);
            reordered.splice(affIdx, 0, {
              ...offender,
              dqApplied: true,
              note: 'Disqualified and placed behind affected runner by Stewards.',
            });
          }
          const adjustedResults = reordered.map((entry, idx) => ({
            ...entry,
            placedPosition: idx + 1,
          }));
          return {
            ...race,
            inquiryTriggered: false,
            results: adjustedResults,
          };
        });

        const trustDelta =
          resolution.status === 'UPHELD_DQ'
            ? 4
            : resolution.status === 'FINED_ONLY'
              ? 2
              : -1;
        const welfareDelta = resolution.status === 'UPHELD_DQ' ? 2 : 0;
        const fineCredit = Math.max(0, Math.round(resolution.fineAmountUsd));
        const suspRes =
          resolution.suspensionWeeks > 0
            ? generateSuspensionReplacements({
                actorId: inquiry.offendingActorId,
                schedule: updatedSchedule,
                currentWeek: prev.currentWeek,
                humans: updatedHumans,
                reason: 'SUSPENSION_REPLACEMENT',
              })
            : { updatedSchedule, events: [] as MountSwitchEvent[] };
        const nextPrepStandings = recomputePrepStandings(
          prev.prepSeries,
          suspRes.updatedSchedule,
          prev.horses,
          prev.racecourses
        );

        return {
          ...prev,
          treasury: prev.treasury + fineCredit,
          publicTrust: clampMetric(prev.publicTrust + trustDelta),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + welfareDelta),
          inquiries: updatedInquiries,
          humans: updatedHumans,
          schedule: suspRes.updatedSchedule,
          prepStandings: nextPrepStandings,
          mountSwitches:
            suspRes.events.length > 0
              ? [...suspRes.events, ...prev.mountSwitches].slice(0, 60)
              : prev.mountSwitches,
          newsFeed: [
            {
              id: `news_ruling_${inquiryId}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'STEWARDS',
              headline: `Stewards Ruling: ${resolution.status}`,
              body: `Inquiry ${inquiryId} resolved. Fine: ${formatUsd(fineCredit)}, Suspension: ${resolution.suspensionWeeks} wk(s).${suspRes.events.length > 0 ? ` ${suspRes.events.length} mount(s) rebooked.` : ''}`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const resolveCrisis = useCallback((choiceId: string) => {
    setState((prev) => {
      if (!prev.activeCrisis) return prev;
      const choice = prev.activeCrisis.choices.find((c) => c.id === choiceId);
      if (!choice) return prev;

      return {
        ...prev,
        treasury: prev.treasury + choice.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + choice.publicTrustDelta),
        horseWelfareRating: clampMetric(prev.horseWelfareRating + choice.welfareDelta),
        activeCrisis: null,
        newsFeed: [
          {
            id: `news_crisis_resolved_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'CRISIS',
            headline: `Resolved: ${prev.activeCrisis.title}`,
            body: `Commissioner enacted "${choice.label}".`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const recordRaceResults = useCallback(
    (
      raceId: string,
      results: RaceFinishResult[],
      inquiry?: Omit<StewardsInquiryRecord, 'id'>,
      newOddsAlerts?: OddsDriftAlert[]
    ) => {
      setState((prev) => {
        const resultByHorse = new Map(results.map((r) => [r.horseId, r]));
        const winningActorIds = new Set(
          results.filter((r) => r.placedPosition === 1).map((r) => r.jockeyOrDriverId)
        );

        const updatedSchedule = prev.schedule.map((race) =>
          race.id === raceId
            ? { ...race, results, inquiryTriggered: Boolean(inquiry) }
            : race
        );

        const updatedHorses = prev.horses.map((horse) => {
          const res = resultByHorse.get(horse.id);
          if (!res) return horse;
          const prevForm = horse.formString.split('-').filter((t) => t !== '');
          const nextForm = [...prevForm.slice(-4), String(res.placedPosition)].join('-');
          return {
            ...horse,
            careerStarts: horse.careerStarts + 1,
            wins: horse.wins + (res.placedPosition === 1 ? 1 : 0),
            places: horse.places + (res.placedPosition === 2 ? 1 : 0),
            shows: horse.shows + (res.placedPosition === 3 ? 1 : 0),
            earnings: horse.earnings + res.purseEarned,
            formString: nextForm,
          };
        });

        const updatedHumans = prev.humans.map((actor) =>
          winningActorIds.has(actor.id) ? { ...actor, wins: actor.wins + 1 } : actor
        );

        const nextInquiries = inquiry
          ? [
              {
                ...inquiry,
                id: `inq_${raceId}_${Date.now()}`,
              },
              ...prev.inquiries,
            ]
          : prev.inquiries;

        const existingIds = new Set(prev.oddsAlerts.map((a) => a.id));
        const mergedAlerts = newOddsAlerts && newOddsAlerts.length > 0
          ? [...newOddsAlerts.filter((a) => !existingIds.has(a.id)), ...prev.oddsAlerts].slice(0, 80)
          : prev.oddsAlerts;

        let nextTrackRecords = prev.trackRecords;
        let nextTripleCrownLedger = prev.tripleCrownLedger;
        const extraNews: NewsItem[] = [];
        const completedRace = updatedSchedule.find((r) => r.id === raceId);
        const winningResult = results.find((r) => r.placedPosition === 1);

        if (completedRace && winningResult) {
          const racecourse = prev.racecourses.find((c) => c.id === completedRace.racecourseId);
          const winnerHorse = updatedHorses.find((h) => h.id === winningResult.horseId);
          if (racecourse && winnerHorse && winningResult.timeSeconds > 0) {
            const check = checkAndUpdateTrackRecord({
              race: completedRace,
              racecourse,
              winnerHorseName: winnerHorse.name,
              timeSeconds: winningResult.timeSeconds,
              seasonYear: prev.seasonYear,
              existingRecords: prev.trackRecords,
            });
            if (check.broken && check.newRecord) {
              nextTrackRecords = check.records;
              extraNews.push({
                id: `news_record_${raceId}_${Date.now()}`,
                seasonYear: prev.seasonYear,
                week: prev.currentWeek,
                category: 'RACING',
                headline: `NEW TRACK RECORD: ${winnerHorse.name} (${check.newRecord.formattedTime})`,
                body: check.previousRecord
                  ? `Broke ${check.previousRecord.horseName}'s mark of ${check.previousRecord.formattedTime} at ${racecourse.name} (${completedRace.distanceFurlongs}f ${racecourse.surface}).`
                  : `Established inaugural benchmark at ${racecourse.name} (${completedRace.distanceFurlongs}f ${racecourse.surface}).`,
                timestamp: new Date().toISOString(),
              });
            }
          }

          if (completedRace.isTripleCrownLeg) {
            const disciplineLegs = updatedSchedule.filter(
              (r) => r.isTripleCrownLeg && r.discipline === completedRace.discipline
            );
            const allCompleted =
              disciplineLegs.length >= 3 && disciplineLegs.every((l) => l.results.length > 0);
            if (allCompleted) {
              const legWinners = disciplineLegs.map(
                (l) => l.results.find((res) => res.placedPosition === 1)?.horseId
              );
              const sweepHorseId = legWinners[0];
              if (sweepHorseId && legWinners.every((id) => id === sweepHorseId)) {
                const entry = buildTripleCrownLedgerEntry({
                  seasonYear: prev.seasonYear,
                  discipline: completedRace.discipline,
                  horseId: sweepHorseId,
                  horses: updatedHorses,
                  humans: updatedHumans,
                  schedule: updatedSchedule,
                  racecourses: prev.racecourses,
                  postTimeSlots: prev.postTimeSlots,
                });
                if (entry && !prev.tripleCrownLedger.some((existing) => existing.id === entry.id)) {
                  nextTripleCrownLedger = [entry, ...prev.tripleCrownLedger];
                  extraNews.push({
                    id: `news_tc_${entry.id}_${Date.now()}`,
                    seasonYear: prev.seasonYear,
                    week: prev.currentWeek,
                    category: 'HERITAGE',
                    headline: `TRIPLE CROWN SWEEP: ${entry.horseName}`,
                    body: `Swept all ${disciplineLegs.length} ${completedRace.discipline.replace('_', ' ')} legs with ${entry.jockeyOrDriverName} aboard (avg margin ${entry.avgMarginLengths.toFixed(2)} L).`,
                    timestamp: new Date().toISOString(),
                  });
                }
              }
            }
          }
        }

        const nextNewsFeed =
          extraNews.length > 0
            ? [...extraNews, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS)
            : prev.newsFeed;
        const nextPrepStandings = recomputePrepStandings(
          prev.prepSeries,
          updatedSchedule,
          updatedHorses,
          prev.racecourses
        );

        const updatedMatchEvents = prev.customMatchEvents.map((ev) =>
          `race_${ev.id}` === raceId
            ? {
                ...ev,
                status: 'COMPLETED' as const,
                winnerHorseId: winningResult?.horseId ?? ev.winnerHorseId,
              }
            : ev
        );

        const appUpdate = applyApprenticeRaceUpdates({
          results,
          apprentices: prev.apprentices,
          humans: updatedHumans,
          seasonYear: prev.seasonYear,
        });
        const milestoneNews: NewsItem[] = appUpdate.milestones.map((text, idx) => ({
          id: `news_app_ms_${raceId}_${idx}_${Date.now()}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'HERITAGE',
          headline: 'Apprentice Academy Milestone',
          body: text,
          timestamp: new Date().toISOString(),
        }));

        return {
          ...prev,
          schedule: updatedSchedule,
          horses: updatedHorses,
          humans: appUpdate.humans,
          inquiries: nextInquiries,
          oddsAlerts: mergedAlerts,
          trackRecords: nextTrackRecords,
          tripleCrownLedger: nextTripleCrownLedger,
          prepStandings: nextPrepStandings,
          customMatchEvents: updatedMatchEvents,
          apprentices: appUpdate.apprentices,
          newsFeed:
            milestoneNews.length > 0
              ? [...milestoneNews, ...nextNewsFeed].slice(0, MAX_NEWS_ITEMS)
              : nextNewsFeed,
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const inductIntoHallOfFame = useCallback((horseId: string, citation: string) => {
    setState((prev) => {
      const horse = prev.horses.find((h) => h.id === horseId);
      if (!horse) return prev;
      if (prev.hallOfFame.some((entry) => entry.horseId === horseId)) return prev;

      const entry: HallOfFameEntry = {
        id: `hof_${horseId}_${prev.seasonYear}`,
        horseId: horse.id,
        horseName: horse.name,
        discipline: horse.discipline,
        sire: horse.sire,
        dam: horse.dam,
        inductedSeason: prev.seasonYear,
        wins: horse.wins,
        careerStarts: horse.careerStarts,
        earnings: horse.earnings,
        citation,
      };

      return {
        ...prev,
        horses: prev.horses.map((h) => (h.id === horseId ? { ...h, isRetired: true } : h)),
        hallOfFame: [entry, ...prev.hallOfFame],
        publicTrust: clampMetric(prev.publicTrust + 1),
        newsFeed: [
          {
            id: `news_hof_${horseId}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'HERITAGE',
            headline: `Hall of Fame Induction: ${horse.name}`,
            body: citation,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const saveToSlot = useCallback((slot: SaveSlotId) => {
    setState((prev) => {
      const updated = { ...prev, activeSlot: slot, lastSavedAt: new Date().toISOString() };
      writeSlotToStorage(slot, updated);
      return updated;
    });
  }, []);

  const loadFromSlot = useCallback((slot: SaveSlotId): boolean => {
    const loaded = readSlotFromStorage(slot);
    if (!loaded) return false;
    setState({ ...loaded, activeSlot: slot });
    return true;
  }, []);

  const deleteSlot = useCallback((slot: SaveSlotId) => {
    const storage = getStorage();
    if (!storage) return;
    storage.removeItem(slotKey(slot));
  }, []);

  const listSaveSlots = useCallback((): SaveSlotSummary[] => {
    return ([1, 2, 3] as SaveSlotId[]).map((slot) => {
      const saved = readSlotFromStorage(slot);
      if (!saved) {
        return {
          slot,
          exists: false,
          seasonYear: 0,
          currentWeek: 0,
          treasury: 0,
          publicTrust: 0,
          horseWelfareRating: 0,
          lastSavedAt: null,
        };
      }
      return {
        slot,
        exists: true,
        seasonYear: saved.seasonYear,
        currentWeek: saved.currentWeek,
        treasury: saved.treasury,
        publicTrust: saved.publicTrust,
        horseWelfareRating: saved.horseWelfareRating,
        lastSavedAt: saved.lastSavedAt,
      };
    });
  }, []);

  const exportSaveJson = useCallback((): string => {
    return JSON.stringify(
      { ...state, schemaVersion: SCHEMA_VERSION, lastSavedAt: new Date().toISOString() },
      null,
      2
    );
  }, [state]);

  const importSaveJson = useCallback((rawJson: string): { ok: boolean; error?: string } => {
    try {
      const parsed: unknown = JSON.parse(rawJson);
      const validated = validateImportedState(parsed);
      if (!validated) {
        return { ok: false, error: 'Invalid Turf & Track Commissioner save schema.' };
      }
      writeSlotToStorage(validated.activeSlot, validated);
      setState(validated);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to parse save JSON.',
      };
    }
  }, []);

  const resetNewSeason = useCallback(() => {
    const fresh = createInitialState(state.activeSlot);
    writeSlotToStorage(state.activeSlot, fresh);
    setState(fresh);
  }, [state.activeSlot]);

  const dispatchInternationalShipment = useCallback(
    (horseId: string, targetRaceId: string, protocolTier: ShipmentProtocolTier) => {
      setState((prev) => {
        const horse = prev.horses.find((h) => h.id === horseId);
        const race = prev.schedule.find((r) => r.id === targetRaceId);
        if (!horse || !race) return prev;
        const course = prev.racecourses.find((c) => c.id === race.racecourseId);
        const destination = course?.homeRegion ?? 'NORTH_AMERICA';
        const cost = PROTOCOL_TIER_SPECS[protocolTier].treasuryCostUsd;
        const shipment = createQuarantineShipment(
          horse,
          race,
          destination,
          prev.currentWeek,
          protocolTier
        );
        return {
          ...prev,
          treasury: prev.treasury - cost,
          shipments: [shipment, ...prev.shipments],
          newsFeed: [
            {
              id: `news_shp_${shipment.id}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'RACING',
              headline: `Airlift Dispatched: ${horse.name}`,
              body: `Protocol ${PROTOCOL_TIER_SPECS[protocolTier].label} to ${destination} for ${race.name}.`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const upgradeShipmentTier = useCallback(
    (shipmentId: string, nextTier: ShipmentProtocolTier, useSyndicateCopay: boolean) => {
      setState((prev) => {
        const target = prev.shipments.find((s) => s.id === shipmentId);
        if (!target) return prev;
        const horse = prev.horses.find((h) => h.id === target.horseId);
        const result = upgradeShipmentProtocol(target, nextTier, useSyndicateCopay);
        const nextSyndicates =
          horse?.syndicateId && result.syndicateSatisfactionDelta !== 0
            ? prev.syndicates.map((syn) =>
                syn.id === horse.syndicateId
                  ? {
                      ...syn,
                      satisfaction: clampMetric(syn.satisfaction + result.syndicateSatisfactionDelta),
                    }
                  : syn
              )
            : prev.syndicates;
        return {
          ...prev,
          treasury: prev.treasury + result.treasuryDelta,
          shipments: prev.shipments.map((s) => (s.id === shipmentId ? result.shipment : s)),
          syndicates: nextSyndicates,
          newsFeed: [
            {
              id: `news_shp_upg_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'RACING',
              headline: `Transit Upgrade: ${horse?.name ?? shipmentId}`,
              body: result.note,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const performSyndicateAction = useCallback(
    (syndicateId: string, action: SyndicateActionType) => {
      setState((prev) => {
        const target = prev.syndicates.find((s) => s.id === syndicateId);
        if (!target) return prev;
        const outcome = applySyndicateAction(target, action);
        return {
          ...prev,
          treasury: prev.treasury + outcome.treasuryDelta,
          publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareDelta),
          syndicates: prev.syndicates.map((s) => (s.id === syndicateId ? outcome.syndicate : s)),
          newsFeed: [
            {
              id: `news_syn_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'HERITAGE',
              headline: outcome.headline,
              body: outcome.note,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const updateRacecourseTelemetry = useCallback(
    (
      racecourseId: string,
      patch: Partial<
        Pick<
          SurfaceTelemetry,
          'cushionDepthInches' | 'moisturePercent' | 'penetrometerReading' | 'compactionIndex'
        >
      >
    ) => {
      setState((prev) => {
        const course = prev.racecourses.find((c) => c.id === racecourseId);
        if (!course) return prev;
        const updated = adjustRacecourseTelemetry(course, patch, prev.currentWeek);
        return {
          ...prev,
          racecourses: prev.racecourses.map((c) => (c.id === racecourseId ? updated : c)),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const applyTrackPrepPreset = useCallback(
    (racecourseId: string, action: TrackLabAdjustment) => {
      setState((prev) => {
        const course = prev.racecourses.find((c) => c.id === racecourseId);
        if (!course) return prev;
        const outcome = applyTrackLabPreset(course, action, prev.currentWeek);
        return {
          ...prev,
          treasury: prev.treasury + outcome.treasuryDelta,
          horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareDelta),
          racecourses: prev.racecourses.map((c) =>
            c.id === racecourseId ? outcome.racecourse : c
          ),
          newsFeed: [
            {
              id: `news_lab_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'WELFARE',
              headline: `Track Lab: ${course.name}`,
              body: outcome.note,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const ruleOnVetInspection = useCallback((recordId: string, ruling: VetRulingType) => {
    setState((prev) => {
      const record = prev.vetRecords.find((v) => v.id === recordId);
      if (!record) return prev;
      const race = prev.schedule.find((r) => r.id === record.raceId);
      const horse = prev.horses.find((h) => h.id === record.horseId);
      const outcome = resolveVetInspection(
        record,
        ruling,
        race,
        horse,
        prev.seasonYear * 71 + prev.currentWeek
      );

      const nextSyndicates = horse?.syndicateId
        ? prev.syndicates.map((syn) =>
            syn.id === horse.syndicateId
              ? {
                  ...syn,
                  satisfaction: clampMetric(syn.satisfaction + outcome.syndicateSatisfactionDelta),
                  breakawayRisk: clampMetric(
                    syn.breakawayRisk + (outcome.syndicateSatisfactionDelta < 0 ? 5 : -3)
                  ),
                }
              : syn
          )
        : prev.syndicates;

      const nextWaivers = outcome.waiverRiskActive
        ? Array.from(new Set([...prev.waiverHorseIds, record.horseId]))
        : prev.waiverHorseIds;

      return {
        ...prev,
        treasury: prev.treasury + outcome.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
        horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareDelta),
        vetRecords: prev.vetRecords.map((v) => (v.id === recordId ? outcome.record : v)),
        syndicates: nextSyndicates,
        waiverHorseIds: nextWaivers,
        newsFeed: [
          {
            id: `news_vet_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'WELFARE',
            headline: outcome.headline,
            body: outcome.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const updateWageringCapRule = useCallback(
    (
      poolChannel: PoolChannel,
      patch: Partial<
        Pick<
          WageringCapRule,
          'maxSingleTicketUsd' | 'computerAssistedWageringCutoffMinutes' | 'comminglingTakeoutSplit'
        >
      >
    ) => {
      setState((prev) => {
        const nextCaps = prev.wageringCaps.map((rule) => {
          if (rule.poolChannel !== poolChannel) return rule;
          return {
            ...rule,
            maxSingleTicketUsd:
              patch.maxSingleTicketUsd !== undefined
                ? Math.max(2_500, Math.min(50_000, Math.round(patch.maxSingleTicketUsd)))
                : rule.maxSingleTicketUsd,
            computerAssistedWageringCutoffMinutes:
              patch.computerAssistedWageringCutoffMinutes !== undefined
                ? Math.max(0, Math.min(10, Math.round(patch.computerAssistedWageringCutoffMinutes)))
                : rule.computerAssistedWageringCutoffMinutes,
            comminglingTakeoutSplit:
              patch.comminglingTakeoutSplit !== undefined
                ? Math.round(Math.max(0.05, Math.min(0.3, patch.comminglingTakeoutSplit)) * 100) / 100
                : rule.comminglingTakeoutSplit,
          };
        });
        const prevCutoff = prev.wageringCaps.find((c) => c.poolChannel === poolChannel)?.computerAssistedWageringCutoffMinutes ?? 2;
        const newCutoff = nextCaps.find((c) => c.poolChannel === poolChannel)?.computerAssistedWageringCutoffMinutes ?? 2;
        const trustBump = newCutoff > prevCutoff ? 1 : newCutoff < prevCutoff ? -1 : 0;

        return {
          ...prev,
          wageringCaps: nextCaps,
          publicTrust: clampMetric(prev.publicTrust + trustBump),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const escalateOddsAlert = useCallback((alertId: string) => {
    setState((prev) => {
      const alert = prev.oddsAlerts.find((a) => a.id === alertId);
      if (!alert || prev.integrityCases.some((c) => c.alertId === alertId)) {
        return {
          ...prev,
          oddsAlerts: prev.oddsAlerts.map((a) => (a.id === alertId ? { ...a, status: 'ESCALATED' } : a)),
        };
      }
      const horse = prev.horses.find((h) => h.id === alert.horseId);
      const opened = openIntegrityCaseFromAlert(alert, horse, prev.seasonYear * 89 + prev.currentWeek);
      return {
        ...prev,
        oddsAlerts: prev.oddsAlerts.map((a) => (a.id === alertId ? { ...a, status: 'ESCALATED' } : a)),
        integrityCases: [opened, ...prev.integrityCases],
        newsFeed: [
          {
            id: `news_case_open_${opened.id}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'STEWARDS',
            headline: `Case Opened: ${horse?.name ?? alert.horseId}`,
            body: `Escalated ${alert.poolChannel} drift (${alert.morningLineOdds} -> ${alert.closingOdds}) into formal investigation.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const clearOddsAlert = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      oddsAlerts: prev.oddsAlerts.map((a) => (a.id === alertId ? { ...a, status: 'CLEARED' } : a)),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const decideIntegrityCase = useCallback((caseId: string, ruling: IntegrityRulingType) => {
    setState((prev) => {
      const targetCase = prev.integrityCases.find((c) => c.id === caseId);
      if (!targetCase) return prev;
      const actor = prev.humans.find((h) => h.id === targetCase.targetId);
      const syndicate = prev.syndicates.find((s) => s.id === targetCase.targetId);
      const targetLabel = actor?.name ?? syndicate?.name ?? targetCase.targetId;
      const outcome = ruleOnIntegrityCase(targetCase, ruling, targetLabel);

      const nextHumans =
        outcome.suspensionWeeksApplied > 0
          ? prev.humans.map((h) =>
              h.id === targetCase.targetId
                ? { ...h, suspensionWeeks: h.suspensionWeeks + outcome.suspensionWeeksApplied }
                : h
            )
          : prev.humans;

      const nextSyndicates =
        targetCase.targetRole === 'SYNDICATE' && outcome.syndicateSatisfactionDelta !== 0
          ? prev.syndicates.map((s) =>
              s.id === targetCase.targetId
                ? {
                    ...s,
                    satisfaction: clampMetric(s.satisfaction + outcome.syndicateSatisfactionDelta),
                    breakawayRisk: clampMetric(
                      s.breakawayRisk + (outcome.syndicateSatisfactionDelta < 0 ? 6 : -3)
                    ),
                  }
                : s
            )
          : prev.syndicates;

      const suspRes =
        outcome.suspensionWeeksApplied > 0 && targetCase.targetRole !== 'SYNDICATE'
          ? generateSuspensionReplacements({
              actorId: targetCase.targetId,
              schedule: prev.schedule,
              currentWeek: prev.currentWeek,
              humans: nextHumans,
              reason: 'SUSPENSION_REPLACEMENT',
            })
          : { updatedSchedule: prev.schedule, events: [] as MountSwitchEvent[] };

      return {
        ...prev,
        treasury: prev.treasury + outcome.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
        humans: nextHumans,
        syndicates: nextSyndicates,
        schedule: suspRes.updatedSchedule,
        mountSwitches:
          suspRes.events.length > 0
            ? [...suspRes.events, ...prev.mountSwitches].slice(0, 60)
            : prev.mountSwitches,
        integrityCases: prev.integrityCases.map((c) => (c.id === caseId ? outcome.updatedCase : c)),
        oddsAlerts: prev.oddsAlerts.map((a) =>
          a.id === targetCase.alertId ? { ...a, status: outcome.alertStatus } : a
        ),
        newsFeed: [
          {
            id: `news_case_rule_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'STEWARDS',
            headline: outcome.headline,
            body: outcome.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const shiftRacePostTime = useCallback((raceId: string, deltaMinutes: number) => {
    setState((prev) => {
      const shifted = shiftPostTimeSlot(
        prev.postTimeSlots,
        raceId,
        deltaMinutes,
        prev.schedule,
        prev.racecourses
      );
      const race = prev.schedule.find((r) => r.id === raceId);
      return {
        ...prev,
        postTimeSlots: shifted.slots,
        publicTrust: clampMetric(prev.publicTrust + shifted.attendanceTrustDelta),
        newsFeed: [
          {
            id: `news_slot_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `Post Time Shifted: ${race?.name ?? raceId}`,
            body: shifted.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const executeMediaPartnerAction = useCallback(
    (partnerId: string, action: MediaActionType, raceContextLabel?: string) => {
      setState((prev) => {
        const outcome = applyMediaPartnerAction(
          prev.broadcastPartners,
          partnerId,
          action,
          raceContextLabel
        );
        return {
          ...prev,
          treasury: prev.treasury + outcome.treasuryDelta,
          publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
          broadcastPartners: outcome.partners,
          newsFeed: [
            {
              id: `news_media_act_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'ECONOMY',
              headline: outcome.headline,
              body: outcome.note,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const acceptMediaRenewal = useCallback((talkId: string) => {
    setState((prev) => {
      const target = prev.renewalTalks.find((t) => t.id === talkId);
      if (!target || (target.status !== 'PENDING' && target.status !== 'COUNTERED')) return prev;
      const outcome = acceptRenewalTerms({
        talk: target,
        partners: prev.broadcastPartners,
        wageringCaps: prev.wageringCaps,
      });
      return {
        ...prev,
        treasury: prev.treasury + outcome.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
        broadcastPartners: outcome.partners,
        wageringCaps: outcome.wageringCaps,
        renewalTalks: prev.renewalTalks.map((t) => (t.id === talkId ? outcome.talk : t)),
        newsFeed: [
          {
            id: `news_ren_acc_${talkId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: outcome.headline,
            body: outcome.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const counterMediaRenewal = useCallback((talkId: string, counter: RenewalCounterInput) => {
    setState((prev) => {
      const target = prev.renewalTalks.find((t) => t.id === talkId);
      if (!target || (target.status !== 'PENDING' && target.status !== 'COUNTERED')) return prev;
      const outcome = submitRenewalCounterOffer({
        talk: target,
        counter,
        partners: prev.broadcastPartners,
        wageringCaps: prev.wageringCaps,
      });
      return {
        ...prev,
        treasury: prev.treasury + outcome.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
        broadcastPartners: outcome.partners,
        wageringCaps: outcome.wageringCaps,
        renewalTalks: prev.renewalTalks.map((t) => (t.id === talkId ? outcome.talk : t)),
        newsFeed: [
          {
            id: `news_ren_ctr_${talkId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: outcome.headline,
            body: outcome.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const releaseMediaPartner = useCallback((talkId: string) => {
    setState((prev) => {
      const target = prev.renewalTalks.find((t) => t.id === talkId);
      if (!target || (target.status !== 'PENDING' && target.status !== 'COUNTERED')) return prev;
      const outcome = releasePartnerToOpenMarket(
        target,
        prev.broadcastPartners,
        prev.wageringCaps,
        prev.seasonYear
      );
      return {
        ...prev,
        treasury: prev.treasury + outcome.treasuryDelta,
        publicTrust: clampMetric(prev.publicTrust + outcome.publicTrustDelta),
        broadcastPartners: outcome.partners,
        wageringCaps: outcome.wageringCaps,
        renewalTalks: prev.renewalTalks.map((t) => (t.id === talkId ? outcome.talk : t)),
        newsFeed: [
          {
            id: `news_ren_rel_${talkId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: outcome.headline,
            body: outcome.note,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const openOffSeasonRenewals = useCallback(() => {
    setState((prev) => {
      const talks = generateOffSeasonRenewalTalks({
        seasonYear: prev.seasonYear,
        broadcastPartners: prev.broadcastPartners,
        integrityCases: prev.integrityCases,
        postTimeSlots: prev.postTimeSlots,
        schedule: prev.schedule,
      });
      return {
        ...prev,
        renewalTalks: talks,
        newsFeed: [
          {
            id: `news_ren_open_${prev.seasonYear}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `${prev.seasonYear} Broadcast Renewal Window Opened`,
            body: `${talks.length} partner package(s) repriced from integrity rulings and Triple Crown ratings.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const applyEndOfSeasonRenewalsAndLedger = useCallback(
    (renewalTalks: MediaRenewalTalk[], newTripleCrownEntries: TripleCrownLedgerEntry[]) => {
      setState((prev) => {
        const existingIds = new Set(prev.tripleCrownLedger.map((e) => e.id));
        const mergedLedger = [
          ...newTripleCrownEntries.filter((e) => !existingIds.has(e.id)),
          ...prev.tripleCrownLedger,
        ];
        return {
          ...prev,
          renewalTalks: renewalTalks.length > 0 ? renewalTalks : prev.renewalTalks,
          tripleCrownLedger: mergedLedger,
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const amendPolicyStrictness = useCallback(
    (policyId: string, strictness: PolicyStrictness) => {
      setState((prev) => {
        const result = amendRulebookPolicy({
          policies: prev.rulebookPolicies,
          policyId,
          strictness,
          seasonYear: prev.seasonYear,
        });
        if (!result.updatedPolicy) return prev;
        return {
          ...prev,
          rulebookPolicies: result.policies,
          horseWelfareRating: clampMetric(prev.horseWelfareRating + result.welfareDelta),
          publicTrust: clampMetric(prev.publicTrust + result.publicTrustDelta),
          syndicates: prev.syndicates.map((syn) => ({
            ...syn,
            satisfaction: clampMetric(syn.satisfaction + result.syndicateDelta),
          })),
          newsFeed: [
            {
              id: `news_pol_${policyId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'HERITAGE',
              headline: `Rulebook Amended: ${result.updatedPolicy.title} (${strictness})`,
              body: `Welfare ${result.welfareDelta >= 0 ? '+' : ''}${result.welfareDelta}, Trust ${result.publicTrustDelta >= 0 ? '+' : ''}${result.publicTrustDelta}, Handle est. ${result.handleDeltaPct >= 0 ? '+' : ''}${result.handleDeltaPct.toFixed(1)}%.`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const runDiagnosticsAudit = useCallback((): DiagnosticCheckResult[] => {
    const audited = runSaveStateMigrationAndAudit(state);
    if (!audited) return [];
    setState((prev) => ({
      ...prev,
      seasonYear: audited.seasonYear,
      currentWeek: audited.currentWeek,
      treasury: audited.treasury,
      publicTrust: audited.publicTrust,
      horseWelfareRating: audited.horseWelfareRating,
      activeDisciplines: audited.activeDisciplines,
      horses: audited.horses,
      humans: audited.humans,
      racecourses: audited.racecourses,
      schedule: audited.schedule,
      shipments: audited.shipments,
      syndicates: audited.syndicates,
      vetRecords: audited.vetRecords,
      waiverHorseIds: audited.waiverHorseIds,
      oddsAlerts: audited.oddsAlerts,
      wageringCaps: audited.wageringCaps,
      integrityCases: audited.integrityCases,
      broadcastPartners: audited.broadcastPartners,
      postTimeSlots: audited.postTimeSlots,
      renewalTalks: audited.renewalTalks,
      tripleCrownLedger: audited.tripleCrownLedger,
      trackRecords: audited.trackRecords,
      rulebookPolicies: audited.rulebookPolicies,
      seasonReports: audited.seasonReports,
      prepSeries: audited.prepSeries,
      prepStandings: audited.prepStandings,
      retainers: audited.retainers,
      mountSwitches: audited.mountSwitches,
      auctionLots: audited.auctionLots,
      auctionBids: audited.auctionBids,
      customMatchEvents: audited.customMatchEvents,
      apprentices: audited.apprentices,
      capitalProjects: audited.capitalProjects,
      sanctuaries: audited.sanctuaries,
      aftercarePlacements: audited.aftercarePlacements,
      aftercareEndowment: audited.aftercareEndowment,
      rivalBenchmarks: audited.rivalBenchmarks,
      lastDiagnostics: audited.diagnostics,
      lastSavedAt: new Date().toISOString(),
    }));
    return audited.diagnostics;
  }, [state]);

  const placeRetainerOffer = useCallback(
    (
      contractId: string,
      syndicateId: string,
      bidFeeUsd: number,
      activateImmediately = false
    ) => {
      setState((prev) => {
        const res = submitRetainerBid({
          retainers: prev.retainers,
          contractId,
          syndicateId,
          bidFeeUsd,
          activateImmediately,
        });
        if (!res.updated) return prev;
        const actorName = prev.humans.find((h) => h.id === res.updated?.actorId)?.name ?? res.updated.actorId;
        const synName = prev.syndicates.find((s) => s.id === syndicateId)?.name ?? syndicateId;
        return {
          ...prev,
          treasury: prev.treasury - res.buyoutPaid,
          retainers: res.retainers,
          newsFeed: [
            {
              id: `news_ret_${contractId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'ECONOMY',
              headline: `${activateImmediately ? 'Retainer Signed' : 'Retainer Bid'}: ${actorName}`,
              body: `${synName} offered ${formatUsd(res.updated.annualRetainerFee)}/yr${res.buyoutPaid > 0 ? ` (Buyout: ${formatUsd(res.buyoutPaid)})` : ''}.`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const toggleRetainerFirstCall = useCallback((contractId: string) => {
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.map((r) =>
        r.id === contractId ? { ...r, firstCallPriority: !r.firstCallPriority } : r
      ),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const releaseRetainer = useCallback((contractId: string) => {
    setState((prev) => ({
      ...prev,
      retainers: prev.retainers.map((r) =>
        r.id === contractId ? { ...r, status: 'RELEASED', firstCallPriority: false } : r
      ),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const resolveRaceFirstCallConflicts = useCallback((raceId: string) => {
    setState((prev) => {
      const target = prev.schedule.find((r) => r.id === raceId);
      if (!target) return prev;
      const res = resolveFirstCallConflicts({
        race: target,
        retainers: prev.retainers,
        syndicates: prev.syndicates,
        humans: prev.humans,
        horses: prev.horses,
      });
      if (res.events.length === 0) return prev;
      return {
        ...prev,
        schedule: prev.schedule.map((r) => (r.id === raceId ? res.updatedRace : r)),
        mountSwitches: [...res.events, ...prev.mountSwitches].slice(0, 60),
        newsFeed: [
          {
            id: `news_fc_${raceId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'RACING',
            headline: `First-Call Rebooking: ${target.name}`,
            body: `Resolved ${res.events.length} retainer mount conflict(s) onto flagship syndicate entries.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const recalculatePrepStandingsNow = useCallback(() => {
    setState((prev) => ({
      ...prev,
      prepStandings: recomputePrepStandings(
        prev.prepSeries,
        prev.schedule,
        prev.horses,
        prev.racecourses
      ),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const generateSalesCatalog = useCallback((count = 8) => {
    setState((prev) => {
      const freshLots = generateYearlingAuctionCatalog({
        seasonYear: prev.seasonYear,
        horses: prev.horses,
        tripleCrownLedger: prev.tripleCrownLedger,
        count,
        seed: prev.seasonYear * 997 + prev.auctionLots.length * 131 + Date.now() % 1000,
      });
      const keptSettled = prev.auctionLots.filter(
        (l) => l.status === 'SOLD' || l.status === 'RNA_PASSED'
      );
      return {
        ...prev,
        auctionLots: [...freshLots, ...keptSettled].slice(0, 64),
        newsFeed: [
          {
            id: `news_cat_${prev.seasonYear}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `Yearling Sales Ring Catalog Issued (${freshLots.length} Lots)`,
            body: `Fresh ${prev.seasonYear} yearlings cataloged from active sires, broodmares, and Triple Crown bloodlines.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const advanceAuctionBiddingRound = useCallback((lotId: string) => {
    setState((prev) => {
      const lot = prev.auctionLots.find((l) => l.id === lotId);
      if (!lot || lot.status === 'SOLD' || lot.status === 'RNA_PASSED') return prev;
      const existingRounds = prev.auctionBids
        .filter((b) => b.lotId === lotId)
        .reduce((max, b) => Math.max(max, b.round), 0);
      const nextRound = existingRounds + 1;
      const { updatedLot, bidEvents } = runAuctionRoundForLot({
        lot,
        syndicates: prev.syndicates,
        round: nextRound,
        seed: prev.seasonYear * 71 + nextRound * 37 + prev.auctionBids.length * 19,
      });
      return {
        ...prev,
        auctionLots: prev.auctionLots.map((l) => (l.id === lotId ? updatedLot : l)),
        auctionBids: [...bidEvents, ...prev.auctionBids].slice(0, 160),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const hammerLot = useCallback((lotId: string) => {
    setState((prev) => {
      const lot = prev.auctionLots.find((l) => l.id === lotId);
      if (!lot || lot.status === 'SOLD' || lot.status === 'RNA_PASSED') return prev;
      const { updatedLot, newHorse, commissionUsd } = hammerAuctionLot({
        lot,
        syndicates: prev.syndicates,
        humans: prev.humans,
      });
      const updatedLots = prev.auctionLots.map((l) => (l.id === lotId ? updatedLot : l));
      // Promote next upcoming lot into the ring if available.
      const hasInRing = updatedLots.some((l) => l.status === 'IN_RING');
      const promotedLots = hasInRing
        ? updatedLots
        : (() => {
            const nextUpcomingId = updatedLots.find((l) => l.status === 'UPCOMING')?.id;
            return nextUpcomingId
              ? updatedLots.map((l) =>
                  l.id === nextUpcomingId ? { ...l, status: 'IN_RING' as const } : l
                )
              : updatedLots;
          })();
      const totalCommission = calculateSalesCommissionUsd(promotedLots);
      const buyerName =
        prev.syndicates.find((s) => s.id === updatedLot.highBidderSyndicateId)?.name ??
        'Syndicate Buyer';

      return {
        ...prev,
        treasury: prev.treasury + commissionUsd,
        horses: newHorse ? [newHorse, ...prev.horses] : prev.horses,
        auctionLots: promotedLots,
        newsFeed: [
          {
            id: `news_hammer_${lotId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline:
              updatedLot.status === 'SOLD'
                ? `HAMMER SOLD: ${updatedLot.horseName} (${formatUsd(updatedLot.currentBidUsd)})`
                : `RNA PASSED: ${updatedLot.horseName}`,
            body:
              updatedLot.status === 'SOLD'
                ? `Acquired by ${buyerName} · Entered into 2YO crop · 5% League Commission ${formatUsd(commissionUsd)} (Cumulative ${formatUsd(totalCommission)}).`
                : `Top bid of ${formatUsd(updatedLot.currentBidUsd)} fell short of the ${formatUsd(updatedLot.reservePriceUsd)} reserve.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const announceCustomMatchEvent = useCallback(
    (input: {
      title: string;
      scheduledWeek: number;
      racecourseId: string;
      discipline: Discipline;
      distanceFurlongs: number;
      format: MatchEventFormat;
      invitedHorseIds: string[];
      guaranteedPurseUsd: number;
      sponsorSubsidyUsd: number;
    }): { ok: boolean; error?: string } => {
      const course = state.racecourses.find((c) => c.id === input.racecourseId);
      if (!course) {
        return { ok: false, error: 'Selected racecourse not found.' };
      }
      const idSet = new Set(input.invitedHorseIds);
      const invitedHorses = state.horses.filter((h) => idSet.has(h.id) && !h.isRetired);
      if (input.format === 'HEAD_TO_HEAD_MATCH' && invitedHorses.length !== 2) {
        return { ok: false, error: 'Head-to-Head Match requires exactly 2 active runners.' };
      }
      if (
        input.format === 'WEIGHT_FOR_AGE_SHOWCASE' &&
        (invitedHorses.length < 4 || invitedHorses.length > 8)
      ) {
        return { ok: false, error: 'Weight-for-Age Showcase requires 4 to 8 active runners.' };
      }
      if (
        input.format === 'REGIONAL_INVITATIONAL' &&
        (invitedHorses.length < 4 || invitedHorses.length > 10)
      ) {
        return { ok: false, error: 'Regional Invitational requires 4 to 10 active runners.' };
      }
      const leagueOutlay = Math.max(
        0,
        Math.round(input.guaranteedPurseUsd - Math.min(input.sponsorSubsidyUsd, input.guaranteedPurseUsd))
      );
      if (leagueOutlay > state.treasury) {
        return {
          ok: false,
          error: `Insufficient treasury for league purse outlay (${formatUsd(leagueOutlay)}).`,
        };
      }

      const event = createCustomMatchEvent({
        title: input.title,
        seasonYear: state.seasonYear,
        scheduledWeek: input.scheduledWeek,
        racecourse: course,
        discipline: input.discipline,
        distanceFurlongs: input.distanceFurlongs,
        format: input.format,
        invitedHorses,
        guaranteedPurseUsd: input.guaranteedPurseUsd,
        sponsorSubsidyUsd: input.sponsorSubsidyUsd,
      });
      const scheduledRace = buildScheduledRaceFromMatchEvent({
        event,
        horses: state.horses,
        humans: state.humans,
      });

      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - leagueOutlay,
        customMatchEvents: [event, ...prev.customMatchEvents],
        schedule: [...prev.schedule, scheduledRace],
        newsFeed: [
          {
            id: `news_match_${event.id}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'RACING',
            headline: `Showcase Announced: ${event.title}`,
            body: `Week ${event.scheduledWeek} at ${course.name} · Purse ${formatUsd(event.guaranteedPurseUsd)} (Sponsor ${formatUsd(event.sponsorSubsidyUsd)}) · Est. Handle ${event.projectedHandleMultiplier.toFixed(2)}x.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));

      return { ok: true };
    },
    [state.horses, state.humans, state.racecourses, state.seasonYear, state.treasury]
  );

  const setApprenticeMentor = useCallback(
    (apprenticeId: string, mentorActorId: string | null) => {
      setState((prev) => ({
        ...prev,
        apprentices: assignApprenticeMentor(prev.apprentices, apprenticeId, mentorActorId),
        lastSavedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const fundCapitalProject = useCallback(
    (
      racecourseId: string,
      projectType: CapitalProjectType
    ): { ok: boolean; error?: string } => {
      const course = state.racecourses.find((c) => c.id === racecourseId);
      if (!course) {
        return { ok: false, error: 'Selected racecourse was not found.' };
      }
      const alreadyExists = state.capitalProjects.some(
        (p) =>
          p.racecourseId === racecourseId &&
          p.projectType === projectType &&
          (p.status === 'UNDER_CONSTRUCTION' || p.status === 'COMPLETED')
      );
      if (alreadyExists) {
        return { ok: false, error: 'This upgrade is already active or completed at that venue.' };
      }
      const project = createCapitalProject({
        racecourseId,
        projectType,
        currentWeek: state.currentWeek,
        seasonYear: state.seasonYear,
      });
      if (project.paidUsd > state.treasury) {
        return {
          ok: false,
          error: `Insufficient treasury for mobilization deposit (${formatUsd(project.paidUsd)}).`,
        };
      }
      const spec = CAPITAL_PROJECT_SPECS[projectType];
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - project.paidUsd,
        capitalProjects: [project, ...prev.capitalProjects],
        newsFeed: [
          {
            id: `news_cap_start_${project.id}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `Capital Works Funded: ${spec.shortLabel} at ${course.name}`,
            body: `Mobilization draw ${formatUsd(project.paidUsd)} of ${formatUsd(project.totalCostUsd)} total · Est. completion Week ${project.completionWeek}.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.capitalProjects, state.currentWeek, state.racecourses, state.seasonYear, state.treasury]
  );

  const mintAcademyClassNow = useCallback((count = 2) => {
    setState((prev) => {
      const minted = mintSeasonalAcademyGraduates({
        seasonYear: prev.seasonYear,
        existingApprentices: prev.apprentices,
        existingHumans: prev.humans,
        count,
      });
      return {
        ...prev,
        humans: [...prev.humans, ...minted.newActors],
        apprentices: [...minted.newApprentices, ...prev.apprentices],
        newsFeed: [
          {
            id: `news_acad_mint_${prev.seasonYear}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'HERITAGE',
            headline: `Academy Intake: ${minted.newApprentices.length} New Apprentices Licensed`,
            body: minted.newActors.map((a) => a.name).join(', '),
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const setAftercareTakeoutRate = useCallback((rate: number) => {
    setState((prev) => ({
      ...prev,
      aftercareEndowment: updateEndowmentContributionRate(prev.aftercareEndowment, rate),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const contributeToEndowmentPrincipal = useCallback(
    (amountUsd: number): { ok: boolean; error?: string } => {
      const sanitized = Math.max(50_000, Math.round(amountUsd));
      if (sanitized > state.treasury) {
        return {
          ok: false,
          error: `Insufficient treasury for endowment transfer (${formatUsd(sanitized)}).`,
        };
      }
      setState((prev) => {
        const nextPrincipal = prev.aftercareEndowment.principalUsd + sanitized;
        return {
          ...prev,
          treasury: prev.treasury - sanitized,
          publicTrust: clampMetric(prev.publicTrust + 1),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + 1),
          aftercareEndowment: {
            ...prev.aftercareEndowment,
            principalUsd: nextPrincipal,
            annualYieldUsd: Math.round(nextPrincipal * ENDOWMENT_ANNUAL_YIELD_RATE),
          },
          newsFeed: [
            {
              id: `news_endow_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'WELFARE',
              headline: `Aftercare Endowment Deposit: ${formatUsd(sanitized)}`,
              body: `Principal raised to ${formatUsd(nextPrincipal)}, strengthening permanent sanctuary funding.`,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
      return { ok: true };
    },
    [state.treasury]
  );

  const fundRetireePlacement = useCallback(
    (
      placementId: string,
      targetTrack?: AftercareTrack
    ): { ok: boolean; error?: string } => {
      const target = state.aftercarePlacements.find((p) => p.id === placementId);
      if (!target) return { ok: false, error: 'Placement record not found.' };
      const outcome = fundAftercarePlacement({
        placement: target,
        sanctuaries: state.sanctuaries,
        endowment: state.aftercareEndowment,
        horses: state.horses,
        targetTrack,
      });
      if (!outcome.ok || !outcome.updatedPlacement || !outcome.updatedSanctuaries) {
        return { ok: false, error: outcome.error ?? 'Could not fund placement.' };
      }
      if (outcome.treasuryCostUsd > state.treasury) {
        return {
          ok: false,
          error: `Insufficient treasury for league grant share (${formatUsd(outcome.treasuryCostUsd)}).`,
        };
      }
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - outcome.treasuryCostUsd,
        horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareBonus),
        publicTrust: clampMetric(prev.publicTrust + 1),
        sanctuaries: outcome.updatedSanctuaries ?? prev.sanctuaries,
        aftercarePlacements: prev.aftercarePlacements.map((p) =>
          p.id === placementId && outcome.updatedPlacement ? outcome.updatedPlacement : p
        ),
        newsFeed: [
          {
            id: `news_afc_fund_${placementId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'WELFARE',
            headline: `Retiree Placed: ${target.horseName}`,
            body: `Funded ${formatUsd(outcome.treasuryCostUsd)} league grant (with syndicate match) into accredited aftercare.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.aftercareEndowment, state.aftercarePlacements, state.horses, state.sanctuaries, state.treasury]
  );

  const upgradeSanctuary = useCallback(
    (sanctuaryId: string): { ok: boolean; error?: string } => {
      const target = state.sanctuaries.find((s) => s.id === sanctuaryId);
      if (!target) return { ok: false, error: 'Sanctuary facility not found.' };
      const outcome = upgradeSanctuaryTier(target);
      if (!outcome.ok || !outcome.updatedSanctuary) {
        return { ok: false, error: outcome.error ?? 'Cannot upgrade facility.' };
      }
      if (outcome.costUsd > state.treasury) {
        return {
          ok: false,
          error: `Insufficient treasury for upgrade (${formatUsd(outcome.costUsd)}).`,
        };
      }
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - outcome.costUsd,
        horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareBonusDelta),
        publicTrust: clampMetric(prev.publicTrust + 1),
        sanctuaries: prev.sanctuaries.map((s) =>
          s.id === sanctuaryId && outcome.updatedSanctuary ? outcome.updatedSanctuary : s
        ),
        newsFeed: [
          {
            id: `news_sanc_up_${sanctuaryId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'WELFARE',
            headline: `Sanctuary Upgraded: ${target.name} (${outcome.updatedSanctuary?.accreditationTier.replace('_', ' ')})`,
            body: `Added +4 stalls and raised welfare rating bonus by +${outcome.welfareBonusDelta}.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.sanctuaries, state.treasury]
  );

  const generateCurrentSeasonReport = useCallback((): SeasonReportCard => {
    const card = generateSeasonReportCard({
      seasonYear: state.seasonYear,
      publicTrust: state.publicTrust,
      horseWelfareRating: state.horseWelfareRating,
      integrityCases: state.integrityCases,
      oddsAlerts: state.oddsAlerts,
      vetRecords: state.vetRecords,
      financialHistory: state.financialHistory,
      broadcastPartners: state.broadcastPartners,
      postTimeSlots: state.postTimeSlots,
      trackRecords: state.trackRecords,
      tripleCrownLedger: state.tripleCrownLedger,
      syndicates: state.syndicates,
      rulebookPolicies: state.rulebookPolicies,
      priorReportCard: state.seasonReports.find((r) => r.seasonYear < state.seasonYear) ?? null,
      aftercarePlacements: state.aftercarePlacements,
      sanctuaries: state.sanctuaries,
    });
    setState((prev) => ({
      ...prev,
      seasonReports: [
        card,
        ...prev.seasonReports.filter((r) => r.seasonYear !== card.seasonYear),
      ],
      newsFeed: [
        {
          id: `news_rcard_${card.seasonYear}_${Date.now()}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'HERITAGE',
          headline: `Season ${card.seasonYear} Report Card Filed: ${card.overallGrade}`,
          body: `Board Confidence ${card.boardConfidence}/100 · Tenure Status: ${card.tenureStatus.replace('_', ' ')}.`,
          timestamp: new Date().toISOString(),
        },
        ...prev.newsFeed,
      ].slice(0, MAX_NEWS_ITEMS),
      lastSavedAt: new Date().toISOString(),
    }));
    return card;
  }, [state]);

  const value = useMemo<CommissionerContextValue>(
    () => ({
      ...state,
      advanceWeek,
      adjustTrackMaintenanceBudget,
      toggleDiscipline,
      setTakeoutRateOverride,
      resolveStewardsInquiry,
      resolveCrisis,
      recordRaceResults,
      inductIntoHallOfFame,
      pushNewsItem,
      dispatchInternationalShipment,
      upgradeShipmentTier,
      performSyndicateAction,
      updateRacecourseTelemetry,
      applyTrackPrepPreset,
      ruleOnVetInspection,
      updateWageringCapRule,
      escalateOddsAlert,
      clearOddsAlert,
      decideIntegrityCase,
      shiftRacePostTime,
      executeMediaPartnerAction,
      acceptMediaRenewal,
      counterMediaRenewal,
      releaseMediaPartner,
      openOffSeasonRenewals,
      applyEndOfSeasonRenewalsAndLedger,
      amendPolicyStrictness,
      runDiagnosticsAudit,
      generateCurrentSeasonReport,
      placeRetainerOffer,
      toggleRetainerFirstCall,
      releaseRetainer,
      resolveRaceFirstCallConflicts,
      recalculatePrepStandingsNow,
      generateSalesCatalog,
      advanceAuctionBiddingRound,
      hammerLot,
      announceCustomMatchEvent,
      setApprenticeMentor,
      fundCapitalProject,
      mintAcademyClassNow,
      setAftercareTakeoutRate,
      contributeToEndowmentPrincipal,
      fundRetireePlacement,
      upgradeSanctuary,
      saveToSlot,
      loadFromSlot,
      deleteSlot,
      listSaveSlots,
      exportSaveJson,
      importSaveJson,
      resetNewSeason,
    }),
    [
      state,
      advanceWeek,
      adjustTrackMaintenanceBudget,
      toggleDiscipline,
      setTakeoutRateOverride,
      resolveStewardsInquiry,
      resolveCrisis,
      recordRaceResults,
      inductIntoHallOfFame,
      pushNewsItem,
      dispatchInternationalShipment,
      upgradeShipmentTier,
      performSyndicateAction,
      updateRacecourseTelemetry,
      applyTrackPrepPreset,
      ruleOnVetInspection,
      updateWageringCapRule,
      escalateOddsAlert,
      clearOddsAlert,
      decideIntegrityCase,
      shiftRacePostTime,
      executeMediaPartnerAction,
      acceptMediaRenewal,
      counterMediaRenewal,
      releaseMediaPartner,
      openOffSeasonRenewals,
      applyEndOfSeasonRenewalsAndLedger,
      amendPolicyStrictness,
      runDiagnosticsAudit,
      generateCurrentSeasonReport,
      placeRetainerOffer,
      toggleRetainerFirstCall,
      releaseRetainer,
      resolveRaceFirstCallConflicts,
      recalculatePrepStandingsNow,
      generateSalesCatalog,
      advanceAuctionBiddingRound,
      hammerLot,
      announceCustomMatchEvent,
      setApprenticeMentor,
      fundCapitalProject,
      mintAcademyClassNow,
      setAftercareTakeoutRate,
      contributeToEndowmentPrincipal,
      fundRetireePlacement,
      upgradeSanctuary,
      saveToSlot,
      loadFromSlot,
      deleteSlot,
      listSaveSlots,
      exportSaveJson,
      importSaveJson,
      resetNewSeason,
    ]
  );

  return (
    <CommissionerContext.Provider value={value}>
      {children}
    </CommissionerContext.Provider>
  );
};

export function useCommissioner(): CommissionerContextValue {
  const ctx = useContext(CommissionerContext);
  if (!ctx) {
    throw new Error('useCommissioner must be used inside a CommissionerProvider.');
  }
  return ctx;
}
