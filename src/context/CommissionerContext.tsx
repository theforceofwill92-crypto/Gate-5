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
  useRef,
  useState,
} from 'react';
import { createStarterRosterSnapshot } from '../data/starterRoster';
import {
  applyCalendarPreset,
  buildAutoEntriesForFixture,
  DEFAULT_CALENDAR_PRESET_ID,
  getCalendarPresetById,
  recalculatePostTimeSlots,
  type ApplyCalendarPresetResult,
  type CalendarPresetId,
} from '../data/calendarPresets';
import {
  simulateRemainingSeason,
  simulateToNextCrownRace,
  type CrownJumpResult,
  type SeasonSimMode,
  type SeasonSimResult,
} from '../engine/seasonSimEngine';
import {
  GUEST_HOST_FEE_SPLIT_RATE,
  shuffleNonRepeating48WeekRotation,
  validateNoRepeatRotation,
  type RotationValidationReport,
  type ShuffleRotationResult,
} from '../engine/rotationSchedulerEngine';
import { inheritHorseAptitudes } from '../engine/pedigreeInheritanceEngine';
import {
  applyMaintenanceEntryToCourse,
  createStarterMaintenanceLog,
  createTrackMaintenanceEntry,
  formatUnlicensedCourseError,
  getMaintenanceTaskSpec,
  licenseRacecourse,
} from '../engine/trackMaintenanceEngine';
import {
  MAINTENANCE_TASK_LABELS,
  type MaintenanceTaskType,
  type RailSettingOffsetFt,
  type TrackMaintenanceEntry,
} from '../types/trackMaintenanceAndLicensing';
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
import {
  createStarterPrecedentLog,
  createSurfaceSwitchOrder,
  generateSeasonalWeatherFronts,
  PROTEST_RULING_LABELS,
  resolveProtestHearing,
} from '../engine/filmRoomWeatherEngine';
import {
  createCrossBorderRequest,
  createStarterExoticPools,
  createStarterLicenseRequests,
  createStarterReciprocityTreaties,
  EXOTIC_POOL_LABELS,
  processWeeklyExoticCarryover,
  ruleOnLicenseRequest,
} from '../engine/reciprocityExoticsEngine';
import {
  analyzeSplitBSample,
  collectAntiDopingSample,
  computeWeeklyHospitalityRevenue,
  createStarterBioPassports,
  createStarterMarqueeSponsors,
  createStarterVenueHospitality,
  evaluateWeeklySponsorActivations,
  runWeeklyRandomBarnRaids,
  upgradeVenueHospitalityProfile,
} from '../engine/hospitalityAntiDopingEngine';
import {
  applyGuildBargainingAction,
  createStarterFixedOddsOperators,
  createStarterLaborGuilds,
  processLaborGuildsWeeklyTick,
} from '../engine/laborFixedOddsEngine';
import {
  callSummitFloorVote,
  commitSummitSubsidy,
  conveneAnnualSummitResolutions,
  createPressConferenceSession,
  createStarterPressSessions,
  grantRegionalExemption,
  RESOLUTION_CATEGORY_LABELS,
} from '../engine/summitPressEngine';
import {
  applyWorldCupPointAwards,
  computeWorldCupAwardsForRace,
  createStarterNamingAssets,
  createStarterNamingBids,
  createStarterWorldCupStandings,
  evaluateNamingBidAward,
  runWorldCupFinaleWeekend,
  WORLD_CUP_REGION_LABELS,
} from '../engine/worldCupNamingEngine';
import {
  appendExecutiveSnapshot,
  buildGuidedInboxSummary,
  createBaselineExecutiveSnapshot,
  formatDeferredInboxWeekKey,
  formatExecutiveWeekLabel,
  getDeferrableNonCriticalIds,
  isRoutineReviewOnlyDeferrable,
} from '../engine/executiveInboxEngine';
import { playStewardGavel, unlockAudio } from '../engine/soundEngine';
import type {
  DeferredInboxIdsByWeek,
  WeeklyExecutiveSnapshot,
} from '../types/executiveInbox';
import type {
  AftercareEndowmentState,
  AftercarePlacement,
  AftercareTrack,
  RivalCommissionerBenchmark,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type {
  PrecedentRulingEntry,
  ProtestHearingCase,
  ProtestRuling,
  RegionalWeatherFront,
  SurfaceSwitchOrder,
} from '../types/filmRoomAndWeather';
import type {
  CarryoverSnapshot,
  CrossBorderLicenseRequest,
  ExoticPoolConfig,
  ExoticPoolType,
  ReciprocityTreaty,
} from '../types/reciprocityAndExotics';
import type {
  AntiDopingSample,
  BiologicalPassport,
  HospitalityTier,
  MarqueeSponsorDeal,
  SampleCollectionType,
  VenueHospitalityProfile,
} from '../types/hospitalityAndAntiDoping';
import type {
  FixedOddsOperator,
  LaborGuildState,
  ToteBookieSplitSnapshot,
} from '../types/laborAndFixedOdds';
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
  PressConferenceSession,
  SummitResolution,
} from '../types/summitAndPress';
import type {
  NamingRightsAsset,
  NamingRightsBid,
  RegionalCupStanding,
} from '../types/worldCupAndNaming';
import type {
  QuarantineShipment,
  ShipmentProtocolTier,
  SurfaceTelemetry,
  SyndicateActionType,
  SyndicateFaction,
  TrackLabAdjustment,
  TravelRegion,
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
  SurfaceType,
  WeatherCondition,
} from '../types/racing';

export type SaveSlotId = 1 | 2 | 3;
export type SaveSlotKey = 'slot_1' | 'slot_2' | 'slot_3';

export interface SaveWriteResult {
  ok: boolean;
  slot: SaveSlotId;
  slotId: SaveSlotKey;
  error?: string;
  quotaExceeded?: boolean;
  writeSequence?: number;
}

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
  slotId: SaveSlotKey;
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
    newOddsAlerts?: OddsDriftAlert[],
    protestCase?: ProtestHearingCase | null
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
  recordProtestCase: (protestCase: ProtestHearingCase) => void;
  ruleOnProtestHearing: (caseId: string, ruling: Exclude<ProtestRuling, 'OPEN'>) => void;
  issueSurfaceSwitch: (raceId: string, targetSurface: SurfaceType, reason?: string) => void;
  postponeRaceOneWeek: (raceId: string) => void;
  toggleTreatySetting: (
    treatyId: string,
    field: 'mutualBanEnforcement' | 'stewardExchangeActive'
  ) => void;
  decideLicenseRequest: (
    requestId: string,
    action: 'APPROVE' | 'ENFORCE_BAN' | 'TEMPORARY_STAY' | 'SUSPEND_TREATY'
  ) => void;
  updateExoticPoolConfig: (
    poolType: ExoticPoolType,
    patch: Partial<
      Pick<
        ExoticPoolConfig,
        'takeoutRate' | 'baseBetUsd' | 'jackpotSharePct' | 'mandatoryPayoutWeek'
      >
    >
  ) => void;
  updateVenueTicketPrice: (
    racecourseId: string,
    tier: HospitalityTier,
    priceUsd: number
  ) => void;
  upgradeVenueHospitality: (racecourseId: string) => { ok: boolean; error?: string };
  setBarnRaidIntensity: (level: number) => void;
  dispatchTargetedSample: (
    horseId: string,
    collectionType: SampleCollectionType
  ) => void;
  orderSplitBSample: (sampleId: string) => void;
  performGuildBargaining: (
    guildId: string,
    action: 'RENOVATE_DORMITORY' | 'RATIFY_WAGE_HEALTH' | 'COOLING_OFF_MEDIATION'
  ) => { ok: boolean; error?: string };
  updateFixedOddsOperator: (
    operatorId: string,
    patch: Partial<
      Pick<
        FixedOddsOperator,
        'sourceMarketFeePct' | 'minimumBetLiabilityUsd' | 'integrityFeedSubscribed' | 'licenseStatus'
      >
    >
  ) => void;
  conveneAnnualSummit: () => void;
  lobbySummitBloc: (
    resolutionId: string,
    region: TravelRegion,
    mode: 'EXEMPTION' | 'SUBSIDY'
  ) => { ok: boolean; error?: string };
  callSummitVote: (
    resolutionId: string
  ) => { ok: boolean; ratified: boolean; error?: string };
  answerPressQuestion: (sessionId: string, optionId: string) => void;
  simulateWorldCupFinale: () => {
    championRegion: TravelRegion;
    bonusUsd: number;
    awayWinsCount: number;
    summaryLines: string[];
  };
  awardNamingRightsBid: (bidId: string) => { ok: boolean; error?: string };
  rejectNamingRightsBid: (bidId: string) => void;
  autoDeferNonCriticalInboxItems: () => number;
  restoreDeferredInboxItems: () => number;
  updateScheduledFixture: (
    raceId: string,
    patch: {
      week?: number;
      racecourseId?: string;
      distanceFurlongs?: number;
      grade?: ScheduledRace['grade'];
      purse?: number;
      isTripleCrownLeg?: boolean;
      name?: string;
    }
  ) => { ok: boolean; error?: string };
  addCustomFixture: (fixture: {
    week: number;
    name: string;
    grade: ScheduledRace['grade'];
    discipline: Discipline;
    racecourseId: string;
    distanceFurlongs: number;
    purse: number;
    isTripleCrownLeg?: boolean;
  }) => { ok: boolean; raceId?: string; error?: string };
  removeScheduledFixture: (raceId: string) => { ok: boolean; error?: string };
  applySeasonalCalendarPreset: (presetId: CalendarPresetId) => ApplyCalendarPresetResult;
  shuffleSeasonRotation: (seed?: number) => ShuffleRotationResult;
  guestHostFeeSplitRate: number;
  rotationReport: RotationValidationReport;
  simulateFullSeason: (mode: SeasonSimMode) => SeasonSimResult;
  simulateNextCrownRace: (mode?: SeasonSimMode) => CrownJumpResult;
  lastCrownJumpDigest: CrownJumpResult | null;
  dismissCrownJumpDigest: () => void;
  registerStudMating: (params: {
    sireId: string;
    damId: string;
    foalName: string;
    sex: 'COLT' | 'FILLY';
  }) => { ok: boolean; horse?: Horse; error?: string };
  scheduleTrackMaintenance: (params: {
    racecourseId: string;
    scheduledWeek: number;
    taskType: MaintenanceTaskType;
    railOffsetFt?: RailSettingOffsetFt | null;
    stewardNotes?: string;
    executeImmediately?: boolean;
  }) => { ok: boolean; entry?: TrackMaintenanceEntry; error?: string };
  cancelTrackMaintenance: (entryId: string) => { ok: boolean; error?: string };
  licenseCourse: (racecourseId: string) => { ok: boolean; course?: Racecourse; error?: string };
  registerCustomRacecourse: (params: {
    name: string;
    country: string;
    homeRegion: TravelRegion;
    discipline: Discipline;
    surface: SurfaceType;
    distancePresetsFurlongs: number[];
    prestige: 1 | 2 | 3 | 4 | 5;
    licenseImmediately?: boolean;
  }) => { ok: boolean; course?: Racecourse; error?: string };
  storageError: string | null;
  clearStorageError: () => void;
  saveToSlot: (slot: SaveSlotId) => SaveWriteResult;
  loadFromSlot: (slot: SaveSlotId) => boolean;
  deleteSlot: (slot: SaveSlotId) => void;
  listSaveSlots: () => SaveSlotSummary[];
  exportSaveJson: () => string;
  importSaveJson: (rawJson: string) => { ok: boolean; error?: string };
  resetNewSeason: (overrides?: {
    treasuryUsd?: number;
    publicTrust?: number;
    horseWelfareRating?: number;
    barnRaidIntensity?: number;
    enabledDisciplines?: Discipline[];
  }) => void;
}

const SCHEMA_VERSION = 12;
const ALL_DISCIPLINES: Discipline[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];
const ACTIVE_SLOT_STORAGE_KEY = 'ttc_commissioner_active_slot';
const slotKey = (slot: SaveSlotId): string => `ttc_commissioner_save_slot_${slot}`;
const formatSlotId = (slot: SaveSlotId): SaveSlotKey => `slot_${slot}` as SaveSlotKey;

function parseSlotId(raw: unknown, fallback: SaveSlotId = 1): SaveSlotId {
  if (raw === 1 || raw === '1' || raw === 'slot_1') return 1;
  if (raw === 2 || raw === '2' || raw === 'slot_2') return 2;
  if (raw === 3 || raw === '3' || raw === 'slot_3') return 3;
  return fallback;
}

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
  const precedentLog = createStarterPrecedentLog(2026);
  const weatherFronts = generateSeasonalWeatherFronts(2026, roster.racecourses);
  const reciprocityTreaties = createStarterReciprocityTreaties();
  const exoticPools = createStarterExoticPools();
  const licenseRequests = createStarterLicenseRequests(
    allStarterHumans,
    roster.calendar,
    roster.racecourses
  );
  const venueHospitality = createStarterVenueHospitality(roster.racecourses);
  const marqueeSponsors = createStarterMarqueeSponsors(roster.calendar);
  const bioPassports = createStarterBioPassports(roster.horses, 2026);
  const laborGuilds = createStarterLaborGuilds(2026);
  const fixedOddsOperators = createStarterFixedOddsOperators();
  const summitResolutions = conveneAnnualSummitResolutions({
    seasonYear: 2026,
    schedule: roster.calendar,
    racecourses: roster.racecourses,
    treaties: reciprocityTreaties,
  });
  const pressSessions = createStarterPressSessions(2026);
  const worldCupStandings = createStarterWorldCupStandings(
    2026,
    roster.horses,
    allStarterHumans
  );
  const namingAssets = createStarterNamingAssets(roster.racecourses);
  const namingBids = createStarterNamingBids(namingAssets);
  const maintenanceLog = createStarterMaintenanceLog(roster.racecourses, 2026, 1);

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
    slotId: formatSlotId(slot),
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
    protestCases: [],
    precedentLog,
    weatherFronts,
    surfaceSwitches: [],
    reciprocityTreaties,
    licenseRequests,
    exoticPools,
    carryoverHistory: [],
    venueHospitality,
    marqueeSponsors,
    bioPassports,
    dopingSamples: [],
    barnRaidIntensity: 2,
    laborGuilds,
    fixedOddsOperators,
    toteBookieSnapshots: [],
    summitResolutions,
    pressSessions,
    boardConfidenceOffset: 0,
    worldCupStandings,
    namingAssets,
    namingBids,
    executiveHistory: [
      createBaselineExecutiveSnapshot({
        seasonYear: 2026,
        week: 1,
        treasuryUsd: 14_500_000,
        publicTrust: 82,
        horseWelfareRating: 86,
        boardConfidenceOffset: 0,
      }),
    ],
    deferredInboxIdsByWeek: {},
    activeCalendarPresetId: DEFAULT_CALENDAR_PRESET_ID,
    maintenanceLog,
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

  const rawSlotValue =
    (candidate as { slotId?: unknown }).slotId ?? candidate.activeSlot;
  const slotCandidate: SaveSlotId = parseSlotId(rawSlotValue, 1);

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
    slotId: formatSlotId(slotCandidate),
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
    protestCases: audited.protestCases,
    precedentLog: audited.precedentLog,
    weatherFronts: audited.weatherFronts,
    surfaceSwitches: audited.surfaceSwitches,
    reciprocityTreaties: audited.reciprocityTreaties,
    licenseRequests: audited.licenseRequests,
    exoticPools: audited.exoticPools,
    carryoverHistory: audited.carryoverHistory,
    venueHospitality: audited.venueHospitality,
    marqueeSponsors: audited.marqueeSponsors,
    bioPassports: audited.bioPassports,
    dopingSamples: audited.dopingSamples,
    barnRaidIntensity: audited.barnRaidIntensity,
    laborGuilds: audited.laborGuilds,
    fixedOddsOperators: audited.fixedOddsOperators,
    toteBookieSnapshots: audited.toteBookieSnapshots,
    summitResolutions: audited.summitResolutions,
    pressSessions: audited.pressSessions,
    boardConfidenceOffset: audited.boardConfidenceOffset,
    worldCupStandings: audited.worldCupStandings,
    namingAssets: audited.namingAssets,
    namingBids: audited.namingBids,
    executiveHistory: audited.executiveHistory,
    deferredInboxIdsByWeek: audited.deferredInboxIdsByWeek,
    activeCalendarPresetId: audited.activeCalendarPresetId,
    maintenanceLog: audited.maintenanceLog,
    lastDiagnostics: audited.diagnostics,
  };
}

interface QueuedSlotWrite {
  slot: SaveSlotId;
  state: CommissionerState;
  seq: number;
  setActivePointer: boolean;
}

const pendingWriteQueue: QueuedSlotWrite[] = [];
const lastWrittenSeqBySlot = new Map<SaveSlotId, number>();
let nextWriteSeq = 0;
let isDrainingWriteQueue = false;

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: number };
  return (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    candidate.code === 22 ||
    candidate.code === 1014
  );
}

function cancelQueuedWritesForSlot(slot: SaveSlotId): void {
  for (let i = pendingWriteQueue.length - 1; i >= 0; i -= 1) {
    if (pendingWriteQueue[i].slot === slot) {
      pendingWriteQueue.splice(i, 1);
    }
  }
  lastWrittenSeqBySlot.delete(slot);
}

function readSlotFromStorage(slot: SaveSlotId): CommissionerState | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(slotKey(slot));
    if (!raw) return null;
    const validated = validateImportedState(JSON.parse(raw));
    if (!validated) return null;
    // Enforce slot isolation on load so a payload copied across keys adopts its physical slot identity.
    return { ...validated, activeSlot: slot, slotId: formatSlotId(slot) };
  } catch {
    return null;
  }
}

function writeSlotPayloadAtomic(
  slot: SaveSlotId,
  state: CommissionerState,
  seq: number,
  setActivePointer: boolean
): SaveWriteResult {
  const slotId = formatSlotId(slot);
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      slot,
      slotId,
      error: 'Browser localStorage is unavailable. Export a JSON snapshot to back up your charter.',
    };
  }

  const stampedPayload: CommissionerState = {
    ...state,
    schemaVersion: SCHEMA_VERSION,
    activeSlot: slot,
    slotId,
    lastSavedAt: new Date().toISOString(),
  };

  let serialized: string;
  try {
    serialized = JSON.stringify(stampedPayload);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Unknown serialization error';
    return {
      ok: false,
      slot,
      slotId,
      error: `Save failed (${slotId}): unable to serialize charter state to JSON (${detail}).`,
    };
  }

  try {
    // Write payload record first so the active-slot pointer never references a failed/partial write.
    storage.setItem(slotKey(slot), serialized);
    if (setActivePointer) {
      storage.setItem(ACTIVE_SLOT_STORAGE_KEY, String(slot));
    }
    lastWrittenSeqBySlot.set(slot, seq);
    return { ok: true, slot, slotId, writeSequence: seq };
  } catch (err) {
    const quota = isQuotaError(err);
    const detail = err instanceof Error ? err.message : 'Storage write rejected';
    return {
      ok: false,
      slot,
      slotId,
      quotaExceeded: quota,
      error: quota
        ? `Save failed (${slotId}): browser storage quota exceeded. Delete an unused save slot or export JSON to preserve progress.`
        : `Save failed (${slotId}): localStorage write error (${detail}).`,
    };
  }
}

/**
 * Serializes all localStorage writes through an ordered queue guard so rapid clicks
 * or overlapping React commits cannot overwrite newer state snapshots with stale data.
 */
function enqueueSlotWrite(
  slot: SaveSlotId,
  state: CommissionerState,
  setActivePointer = true
): SaveWriteResult {
  const seq = ++nextWriteSeq;
  // Drop any older queued write targeting the same slot so only the newest snapshot commits.
  for (let i = pendingWriteQueue.length - 1; i >= 0; i -= 1) {
    if (pendingWriteQueue[i].slot === slot && pendingWriteQueue[i].seq < seq) {
      pendingWriteQueue.splice(i, 1);
    }
  }
  pendingWriteQueue.push({ slot, state, seq, setActivePointer });

  if (isDrainingWriteQueue) {
    return { ok: true, slot, slotId: formatSlotId(slot), writeSequence: seq };
  }

  isDrainingWriteQueue = true;
  let lastResultForCaller: SaveWriteResult = {
    ok: true,
    slot,
    slotId: formatSlotId(slot),
    writeSequence: seq,
  };
  try {
    while (pendingWriteQueue.length > 0) {
      const next = pendingWriteQueue.shift();
      if (!next) continue;
      const lastCommitted = lastWrittenSeqBySlot.get(next.slot) ?? 0;
      if (next.seq < lastCommitted) continue;
      const res = writeSlotPayloadAtomic(
        next.slot,
        next.state,
        next.seq,
        next.setActivePointer
      );
      if (next.seq === seq || !res.ok) {
        lastResultForCaller = res;
      }
    }
  } finally {
    isDrainingWriteQueue = false;
  }
  return lastResultForCaller;
}

const CommissionerContext = createContext<CommissionerContextValue | null>(null);

export interface CommissionerProviderProps {
  children: React.ReactNode;
}

export const CommissionerProvider: React.FC<CommissionerProviderProps> = ({ children }) => {
  const [state, setState] = useState<CommissionerState>(() => {
    const storage = getStorage();
    const rawSlot = storage?.getItem(ACTIVE_SLOT_STORAGE_KEY);
    const preferredSlot: SaveSlotId = parseSlotId(rawSlot, 1);
    return readSlotFromStorage(preferredSlot) ?? createInitialState(preferredSlot);
  });
  const [storageError, setStorageError] = useState<string | null>(null);
  const [lastCrownJumpDigest, setLastCrownJumpDigest] = useState<CrownJumpResult | null>(null);
  const latestStateRef = useRef<CommissionerState>(state);
  const suppressedAutoSaveStateRef = useRef<CommissionerState | null>(null);

  latestStateRef.current = state;

  const clearStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  // Automatic queued LocalStorage persistence whenever commissioner state updates.
  useEffect(() => {
    if (suppressedAutoSaveStateRef.current === state) return;
    suppressedAutoSaveStateRef.current = null;
    const result = enqueueSlotWrite(state.activeSlot, state, true);
    if (!result.ok && result.error) {
      setStorageError(result.error);
    }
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
      exoticPools: state.exoticPools,
      venueHospitality: state.venueHospitality,
      marqueeSponsors: state.marqueeSponsors,
      weatherFronts: state.weatherFronts,
      fixedOddsOperators: state.fixedOddsOperators,
      namingAssets: state.namingAssets,
      maintenanceLog: state.maintenanceLog,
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
          prev.capitalProjects,
          prev.weatherFronts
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
        maintenanceLog: prev.maintenanceLog,
        maintenanceDueSeasonYear: prev.seasonYear,
        maintenanceDueWeek: prev.currentWeek,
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
              reciprocityTreaties: prev.reciprocityTreaties,
              licenseRequests: prev.licenseRequests,
              fixedOddsOperators: prev.fixedOddsOperators,
              summitResolutions: prev.summitResolutions,
              pressBoardConfidenceDelta: prev.boardConfidenceOffset,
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
        racecourses: ops.maintenanceTick ? ops.maintenanceTick.racecourses : updatedCourses,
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

      const carryoverTick = processWeeklyExoticCarryover({
        exoticPools: prev.exoticPools,
        seasonYear: prev.seasonYear,
        week: prev.currentWeek,
        racecourseId: updatedCourses[0]?.id ?? 'crs_01',
        totalHandle: report.totalHandle,
      });
      const carryoverNews: NewsItem[] = carryoverTick.note
        ? [
            {
              id: `news_carry_${prev.seasonYear}_${prev.currentWeek}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'ECONOMY',
              headline: carryoverTick.snapshot?.wasMandatoryPayout
                ? 'Mandatory Pick 6 Jackpot Payout'
                : 'Pick 6 Jackpot Update',
              body: carryoverTick.note,
              timestamp: nowIso,
            },
          ]
        : [];
      const nextWeatherFronts = rolledSeason
        ? generateSeasonalWeatherFronts(nextYear, updatedCourses)
        : prev.weatherFronts;

      const hospTick = computeWeeklyHospitalityRevenue({
        weekRaces: prev.schedule.filter((r) => r.week === prev.currentWeek),
        racecourses: prev.racecourses,
        venueHospitality: prev.venueHospitality,
        marqueeSponsors: prev.marqueeSponsors,
        week: prev.currentWeek,
        exoticPools: prev.exoticPools,
        weatherFronts: prev.weatherFronts,
        publicTrust: prev.publicTrust,
      });
      const confirmedPosIds = new Set(
        prev.dopingSamples
          .filter((s) => s.bSampleStatus === 'CONFIRMED_POSITIVE')
          .map((s) => s.horseId)
      );
      const sponsorTick = evaluateWeeklySponsorActivations({
        marqueeSponsors: prev.marqueeSponsors,
        weekSnapshots: hospTick.snapshots,
        publicTrust: nextTrust,
        confirmedPositiveHorseIds: confirmedPosIds,
        schedule: prev.schedule,
      });
      const raidTick = runWeeklyRandomBarnRaids({
        horses: updatedHorses,
        passports: prev.bioPassports,
        intensity: prev.barnRaidIntensity,
        seasonYear: nextYear,
        week: nextWeek,
        existingSamplesCount: prev.dopingSamples.length,
      });
      const labNews: NewsItem[] = [
        ...sponsorTick.events.map((ev, i) => ({
          id: `news_spn_${nextYear}_${nextWeek}_${i}`,
          seasonYear: nextYear,
          week: nextWeek,
          category: ev.category,
          headline: ev.headline,
          body: ev.body,
          timestamp: nowIso,
        })),
        ...raidTick.newSamples
          .filter((s) => s.aSampleResult === 'ADVERSE_ANALYTICAL')
          .map((s) => ({
            id: `news_ad_alert_${s.id}`,
            seasonYear: nextYear,
            week: nextWeek,
            category: 'STEWARDS' as const,
            headline: `Adverse A-Sample (${s.chainOfCustodyCode})`,
            body: `${s.detectedSubstanceClass ?? 'Prohibited agent'} detected during barn raid; provisional hold active pending split B-sample.`,
            timestamp: nowIso,
          })),
      ];

      const laborTick = processLaborGuildsWeeklyTick({
        laborGuilds: prev.laborGuilds,
        weekRaces: prev.schedule.filter((r) => r.week === nextWeek),
        weatherFronts: prev.weatherFronts,
        week: nextWeek,
      });
      const laborNews: NewsItem[] = laborTick.alerts.map((al, i) => ({
        id: `news_lab_gld_${nextYear}_${nextWeek}_${i}`,
        seasonYear: nextYear,
        week: nextWeek,
        category: 'CRISIS',
        headline: al.headline,
        body: al.body,
        timestamp: nowIso,
      }));

      const newStoppages = laborTick.updatedGuilds.filter(
        (g) =>
          g.status === 'ACTIVE_STOPPAGE' &&
          prev.laborGuilds.find((p) => p.id === g.id)?.status !== 'ACTIVE_STOPPAGE'
      );
      const laborPressEvents: PressConferenceSession[] = newStoppages.map((g, idx) =>
        createPressConferenceSession({
          id: `press_labor_${nextYear}_w${nextWeek}_${g.id}_${idx}`,
          seasonYear: nextYear,
          week: nextWeek,
          topic: 'LABOR_DISPUTE',
          headline: `Backstretch Stoppage Erupts in ${g.region.replace(/_/g, ' ')}`,
          outletName: 'Daily Racing Wire',
          reporterName: 'Marcus Delgado',
          promptQuestion: `With ${g.role.replace(/_/g, ' ').toLowerCase()} walking off the job (morale ${g.morale}/100, strike risk ${g.strikeRiskPct}%), will you fund dormitory renovations and ratify a wage bump before upcoming graded cards?`,
        })
      );
      const nextSummitResolutions = rolledSeason
        ? [
            ...conveneAnnualSummitResolutions({
              seasonYear: nextYear,
              schedule: nextSchedule,
              racecourses: capitalTick.racecourses,
              treaties: prev.reciprocityTreaties,
            }),
            ...prev.summitResolutions,
          ].slice(0, 24)
        : prev.summitResolutions;
      const nextPressSessions =
        laborPressEvents.length > 0
          ? [...laborPressEvents, ...prev.pressSessions].slice(0, 40)
          : prev.pressSessions;

      const nextWorldCupStandings = rolledSeason
        ? createStarterWorldCupStandings(nextYear, updatedHorses, updatedHumans)
        : prev.worldCupStandings;
      const nextNamingAssets = rolledSeason
        ? prev.namingAssets.map((a) => {
            const left = Math.max(0, a.contractYearsRemaining - 1);
            return left === 0 && a.contractYearsRemaining > 0
              ? {
                  ...a,
                  incumbentPartnerName: null,
                  contractYearsRemaining: 0,
                  annualFeeUsd: 0,
                }
              : { ...a, contractYearsRemaining: left };
          })
        : prev.namingAssets;

      const nextTreasury =
        prev.treasury +
        report.netCashflow +
        sponsorTick.bonusPayoutUsd -
        raidTick.totalLabCostUsd;
      const nextPublicTrustClamped = clampMetric(nextTrust + waitlistBacklash);
      const nextWelfareClamped = clampMetric(
        nextWelfare + capitalTick.welfareDelta + waitlistBacklash
      );
      const nextBoardConfidence = clampMetric(
        Math.round((nextPublicTrustClamped + nextWelfareClamped) / 2 + prev.boardConfidenceOffset)
      );
      const nextExecutiveHistory = appendExecutiveSnapshot(prev.executiveHistory, {
        seasonYear: prev.seasonYear,
        week: prev.currentWeek,
        label: formatExecutiveWeekLabel(prev.seasonYear, prev.currentWeek),
        treasuryUsd: Math.round(nextTreasury),
        pariMutuelHandleUsd: Math.max(
          0,
          Math.round(report.toteBookieSnapshot?.pariMutuelHandleUsd ?? report.totalHandle)
        ),
        fixedOddsTurnoverUsd: Math.max(
          0,
          Math.round(report.toteBookieSnapshot?.fixedOddsTurnoverUsd ?? 0)
        ),
        publicTrust: nextPublicTrustClamped,
        horseWelfareRating: nextWelfareClamped,
        boardConfidence: nextBoardConfidence,
      });

      return {
        ...prev,
        seasonYear: nextYear,
        currentWeek: nextWeek,
        treasury: nextTreasury,
        publicTrust: nextPublicTrustClamped,
        horseWelfareRating: nextWelfareClamped,
        racecourses: capitalTick.racecourses,
        horses: updatedHorses,
        humans: academyRoll.newActors.length > 0 ? [...updatedHumans, ...academyRoll.newActors] : updatedHumans,
        schedule: nextSchedule,
        activeCrisis: triggeredCrisis,
        lastFinancialReport: report,
        financialHistory: [report, ...prev.financialHistory].slice(0, MAX_FINANCIAL_HISTORY),
        executiveHistory: nextExecutiveHistory,
        newsFeed: [
          ...laborNews,
          ...labNews,
          ...carryoverNews,
          ...capitalNews,
          ...newItems,
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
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
        weatherFronts: nextWeatherFronts,
        exoticPools: carryoverTick.exoticPools,
        carryoverHistory: carryoverTick.snapshot
          ? [carryoverTick.snapshot, ...prev.carryoverHistory].slice(0, 60)
          : prev.carryoverHistory,
        venueHospitality: hospTick.updatedProfiles.length > 0 ? hospTick.updatedProfiles : prev.venueHospitality,
        marqueeSponsors: sponsorTick.updatedSponsors,
        bioPassports: raidTick.updatedPassports,
        dopingSamples: [...raidTick.newSamples, ...prev.dopingSamples].slice(0, 80),
        laborGuilds: laborTick.updatedGuilds,
        toteBookieSnapshots: report.toteBookieSnapshot
          ? [report.toteBookieSnapshot, ...prev.toteBookieSnapshots].slice(0, 60)
          : prev.toteBookieSnapshots,
        summitResolutions: nextSummitResolutions,
        pressSessions: nextPressSessions,
        worldCupStandings: nextWorldCupStandings,
        namingAssets: nextNamingAssets,
        maintenanceLog: ops.maintenanceTick
          ? ops.maintenanceTick.maintenanceLog
          : prev.maintenanceLog,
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
      newOddsAlerts?: OddsDriftAlert[],
      protestCase?: ProtestHearingCase | null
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
        const extraPressSessions: PressConferenceSession[] = [];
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
              extraPressSessions.push(
                createPressConferenceSession({
                  id: `press_rec_${raceId}_${Date.now()}`,
                  seasonYear: prev.seasonYear,
                  week: prev.currentWeek,
                  topic: 'TRACK_RECORD_OR_TRIPLE_CROWN',
                  headline: `${winnerHorse.name} Shatters Track Record (${check.newRecord.formattedTime})`,
                  outletName: 'Thoroughbred Herald',
                  reporterName: 'Evelyn Sato',
                  promptQuestion: `After ${winnerHorse.name} posted ${check.newRecord.formattedTime} at ${racecourse.name}, skeptics are already asking whether the ${racecourse.surface} surface was tuned abnormally fast. How do you answer them?`,
                })
              );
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

        const nextProtestCases =
          protestCase && !prev.protestCases.some((p) => p.id === protestCase.id)
            ? [protestCase, ...prev.protestCases].slice(0, 40)
            : prev.protestCases;

        let nextLicenseRequests = prev.licenseRequests;
        if (completedRace) {
          const course = prev.racecourses.find((c) => c.id === completedRace.racecourseId);
          if (course) {
            const generated: CrossBorderLicenseRequest[] = [];
            for (const res of results.slice(0, 3)) {
              const horse = updatedHorses.find((h) => h.id === res.horseId);
              const actor = appUpdate.humans.find((a) => a.id === res.jockeyOrDriverId);
              if (horse && actor && horse.homeRegion !== course.homeRegion) {
                const req = createCrossBorderRequest({
                  actor,
                  originRegion: horse.homeRegion,
                  targetRegion: course.homeRegion,
                  targetRaceId: completedRace.id,
                  requestedWeek: completedRace.week,
                });
                if (req && !prev.licenseRequests.some((lr) => lr.id === req.id)) {
                  generated.push(req);
                }
              }
            }
            if (generated.length > 0) {
              nextLicenseRequests = [...generated, ...prev.licenseRequests].slice(0, 40);
            }
          }
        }

        let nextWorldCupStandings = prev.worldCupStandings;
        if (completedRace) {
          const cupCourse = prev.racecourses.find((c) => c.id === completedRace.racecourseId);
          if (cupCourse) {
            const cupAwards = computeWorldCupAwardsForRace({
              race: completedRace,
              racecourse: cupCourse,
              results,
              horses: updatedHorses,
              shipments: prev.shipments,
            });
            nextWorldCupStandings = applyWorldCupPointAwards(
              prev.worldCupStandings,
              cupAwards
            );
          }
        }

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
          protestCases: nextProtestCases,
          licenseRequests: nextLicenseRequests,
          worldCupStandings: nextWorldCupStandings,
          pressSessions:
            extraPressSessions.length > 0
              ? [...extraPressSessions, ...prev.pressSessions].slice(0, 40)
              : prev.pressSessions,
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

  const saveToSlot = useCallback((slot: SaveSlotId): SaveWriteResult => {
    const snapshot: CommissionerState = {
      ...latestStateRef.current,
      schemaVersion: SCHEMA_VERSION,
      activeSlot: slot,
      slotId: formatSlotId(slot),
      lastSavedAt: new Date().toISOString(),
    };
    const result = enqueueSlotWrite(slot, snapshot, true);
    if (!result.ok && result.error) {
      setStorageError(result.error);
      return result;
    }
    setStorageError(null);
    suppressedAutoSaveStateRef.current = null;
    setState(snapshot);
    return result;
  }, []);

  const loadFromSlot = useCallback((slot: SaveSlotId): boolean => {
    const loaded = readSlotFromStorage(slot);
    if (!loaded) return false;
    const hydrated: CommissionerState = {
      ...loaded,
      activeSlot: slot,
      slotId: formatSlotId(slot),
    };
    suppressedAutoSaveStateRef.current = null;
    setStorageError(null);
    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(ACTIVE_SLOT_STORAGE_KEY, String(slot));
      } catch (err) {
        const quota = isQuotaError(err);
        setStorageError(
          quota
            ? `Unable to update active slot pointer (${formatSlotId(slot)}): storage quota exceeded.`
            : `Unable to update active slot pointer (${formatSlotId(slot)}).`
        );
      }
    }
    setState(hydrated);
    return true;
  }, []);

  const deleteSlot = useCallback((slot: SaveSlotId) => {
    cancelQueuedWritesForSlot(slot);
    const storage = getStorage();
    if (!storage) return;
    try {
      const currentPointer = storage.getItem(ACTIVE_SLOT_STORAGE_KEY);
      storage.removeItem(slotKey(slot));
      const wasActiveSlot =
        latestStateRef.current.activeSlot === slot || currentPointer === String(slot);
      if (wasActiveSlot) {
        storage.removeItem(ACTIVE_SLOT_STORAGE_KEY);
        // Prevent auto-save effect from immediately resurrecting the deleted active slot.
        suppressedAutoSaveStateRef.current = latestStateRef.current;
      }
      setStorageError(null);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Unable to clear storage key';
      setStorageError(`Failed to delete ${formatSlotId(slot)}: ${detail}.`);
    }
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
      {
        ...state,
        schemaVersion: SCHEMA_VERSION,
        activeSlot: state.activeSlot,
        slotId: formatSlotId(state.activeSlot),
        lastSavedAt: new Date().toISOString(),
      },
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
      const writeRes = enqueueSlotWrite(validated.activeSlot, validated, true);
      if (!writeRes.ok) {
        const message = writeRes.error ?? 'Failed to persist imported save snapshot.';
        setStorageError(message);
        return { ok: false, error: message };
      }
      setStorageError(null);
      suppressedAutoSaveStateRef.current = null;
      setState(validated);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to parse save JSON.',
      };
    }
  }, []);

  const resetNewSeason = useCallback(
    (overrides?: {
      treasuryUsd?: number;
      publicTrust?: number;
      horseWelfareRating?: number;
      barnRaidIntensity?: number;
      enabledDisciplines?: Discipline[];
    }) => {
      const targetSlot = latestStateRef.current.activeSlot;
      const base = createInitialState(targetSlot);
      const fresh: CommissionerState = overrides
        ? {
            ...base,
            treasury:
              typeof overrides.treasuryUsd === 'number'
                ? Math.max(0, Math.round(overrides.treasuryUsd))
                : base.treasury,
            publicTrust:
              typeof overrides.publicTrust === 'number'
                ? clampMetric(overrides.publicTrust)
                : base.publicTrust,
            horseWelfareRating:
              typeof overrides.horseWelfareRating === 'number'
                ? clampMetric(overrides.horseWelfareRating)
                : base.horseWelfareRating,
            barnRaidIntensity:
              typeof overrides.barnRaidIntensity === 'number'
                ? Math.max(0, Math.min(5, Math.round(overrides.barnRaidIntensity)))
                : base.barnRaidIntensity,
            activeDisciplines:
              Array.isArray(overrides.enabledDisciplines) &&
              overrides.enabledDisciplines.length > 0
                ? [...overrides.enabledDisciplines]
                : base.activeDisciplines,
          }
        : base;
      const writeRes = enqueueSlotWrite(targetSlot, fresh, true);
      if (!writeRes.ok && writeRes.error) {
        setStorageError(writeRes.error);
      } else {
        setStorageError(null);
      }
      suppressedAutoSaveStateRef.current = null;
      setState(fresh);
    },
    []
  );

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
      protestCases: audited.protestCases,
      precedentLog: audited.precedentLog,
      weatherFronts: audited.weatherFronts,
      surfaceSwitches: audited.surfaceSwitches,
      reciprocityTreaties: audited.reciprocityTreaties,
      licenseRequests: audited.licenseRequests,
      exoticPools: audited.exoticPools,
      carryoverHistory: audited.carryoverHistory,
      venueHospitality: audited.venueHospitality,
      marqueeSponsors: audited.marqueeSponsors,
      bioPassports: audited.bioPassports,
      dopingSamples: audited.dopingSamples,
      barnRaidIntensity: audited.barnRaidIntensity,
      laborGuilds: audited.laborGuilds,
      fixedOddsOperators: audited.fixedOddsOperators,
      toteBookieSnapshots: audited.toteBookieSnapshots,
      summitResolutions: audited.summitResolutions,
      pressSessions: audited.pressSessions,
      boardConfidenceOffset: audited.boardConfidenceOffset,
      worldCupStandings: audited.worldCupStandings,
      namingAssets: audited.namingAssets,
      namingBids: audited.namingBids,
      executiveHistory: audited.executiveHistory,
      deferredInboxIdsByWeek: audited.deferredInboxIdsByWeek,
      activeCalendarPresetId: audited.activeCalendarPresetId,
      maintenanceLog: audited.maintenanceLog,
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
      if (!course.isLicensed) {
        return { ok: false, error: formatUnlicensedCourseError(course) };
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
      reciprocityTreaties: state.reciprocityTreaties,
      licenseRequests: state.licenseRequests,
      fixedOddsOperators: state.fixedOddsOperators,
      summitResolutions: state.summitResolutions,
      pressBoardConfidenceDelta: state.boardConfidenceOffset,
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

  const recordProtestCase = useCallback((protestCase: ProtestHearingCase) => {
    setState((prev) => {
      if (prev.protestCases.some((p) => p.id === protestCase.id)) return prev;
      return {
        ...prev,
        protestCases: [protestCase, ...prev.protestCases].slice(0, 40),
        newsFeed: [
          {
            id: `news_prot_open_${protestCase.id}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'STEWARDS',
            headline: `Film Room Protest Opened (${protestCase.category.replace(/_/g, ' ')})`,
            body: `Head-on replay queued with ${protestCase.frames.length} frames for Stewards' ruling.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const ruleOnProtestHearing = useCallback(
    (caseId: string, ruling: Exclude<ProtestRuling, 'OPEN'>) => {
      setState((prev) => {
        const target = prev.protestCases.find((p) => p.id === caseId);
        if (!target || target.ruling !== 'OPEN') return prev;
        const resolved = resolveProtestHearing({
          protestCase: target,
          ruling,
          precedentLog: prev.precedentLog,
          seasonYear: prev.seasonYear,
        });
        const reversedPress =
          resolved.consistencyFlag === 'REVERSES_PRECEDENT'
            ? createPressConferenceSession({
                id: `press_prev_${caseId}_${Date.now()}`,
                seasonYear: prev.seasonYear,
                week: prev.currentWeek,
                topic: 'WEATHER_OR_SCRATCH',
                headline: `Stewards Reverse Prior Precedent on ${target.category.replace(/_/g, ' ')}`,
                outletName: 'Stewards Stand Digest',
                reporterName: 'Arthur Pendelton',
                promptQuestion: `Horsemen are pointing out that your ruling (${PROTEST_RULING_LABELS[ruling]}) breaks earlier precedent for similar incidents. Is consistency slipping inside the film room?`,
              })
            : null;
        return {
          ...prev,
          treasury: prev.treasury + resolved.fineUsd,
          publicTrust: clampMetric(prev.publicTrust + resolved.trustDelta),
          protestCases: prev.protestCases.map((p) =>
            p.id === caseId ? resolved.updatedCase : p
          ),
          precedentLog: resolved.updatedPrecedentLog,
          pressSessions: reversedPress
            ? [reversedPress, ...prev.pressSessions].slice(0, 40)
            : prev.pressSessions,
          newsFeed: [
            {
              id: `news_prot_rule_${caseId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'STEWARDS',
              headline: `Film Room Ruling: ${PROTEST_RULING_LABELS[ruling]}${resolved.consistencyFlag === 'REVERSES_PRECEDENT' ? ' (Reverses Precedent)' : ''}`,
              body: resolved.summaryNote,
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

  const issueSurfaceSwitch = useCallback(
    (raceId: string, targetSurface: SurfaceType, reason?: string) => {
      setState((prev) => {
        const race = prev.schedule.find((r) => r.id === raceId);
        if (!race) return prev;
        const course = prev.racecourses.find((c) => c.id === race.racecourseId);
        if (!course) return prev;
        const order = createSurfaceSwitchOrder({
          race,
          course,
          horses: prev.horses,
          targetSurface,
          reason:
            reason?.trim() ||
            `Rain-softened turf (${course.telemetry.penetrometerReading.toFixed(1)} reading) forced Off-the-Turf relocation.`,
        });
        return {
          ...prev,
          racecourses: prev.racecourses.map((c) =>
            c.id === course.id ? { ...c, surface: targetSurface } : c
          ),
          surfaceSwitches: [order, ...prev.surfaceSwitches].slice(0, 40),
          publicTrust: clampMetric(prev.publicTrust + 1),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + 2),
          newsFeed: [
            {
              id: `news_sw_${order.id}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'RACING',
              headline: `Off-the-Turf Switch: ${race.name} → ${targetSurface}`,
              body: `${order.scratchedTurfSpecialistsCount} turf specialist(s) scratched; est. handle retention ${order.handleRetentionPct}%.`,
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

  const postponeRaceOneWeek = useCallback((raceId: string) => {
    setState((prev) => {
      const race = prev.schedule.find((r) => r.id === raceId);
      if (!race || race.week >= 48) return prev;
      const nextRaceWeek = Math.min(48, race.week + 1);
      return {
        ...prev,
        schedule: prev.schedule.map((r) =>
          r.id === raceId ? { ...r, week: nextRaceWeek } : r
        ),
        horseWelfareRating: clampMetric(prev.horseWelfareRating + 1),
        newsFeed: [
          {
            id: `news_postpone_${raceId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'RACING',
            headline: `Card Postponed: ${race.name} → Week ${nextRaceWeek}`,
            body: `Stewards delayed fixture by 1 week due to severe weather front safety review.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const toggleTreatySetting = useCallback(
    (treatyId: string, field: 'mutualBanEnforcement' | 'stewardExchangeActive') => {
      setState((prev) => ({
        ...prev,
        reciprocityTreaties: prev.reciprocityTreaties.map((t) => {
          if (t.id !== treatyId) return t;
          const nextVal = !t[field];
          const nextMutual = field === 'mutualBanEnforcement' ? nextVal : t.mutualBanEnforcement;
          const nextExchange =
            field === 'stewardExchangeActive' ? nextVal : t.stewardExchangeActive;
          const status =
            nextMutual && nextExchange
              ? 'FULL_RECIPROCITY'
              : nextMutual || nextExchange
                ? 'PROVISIONAL'
                : 'SUSPENDED';
          return { ...t, [field]: nextVal, status };
        }),
        lastSavedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const decideLicenseRequest = useCallback(
    (
      requestId: string,
      action: 'APPROVE' | 'ENFORCE_BAN' | 'TEMPORARY_STAY' | 'SUSPEND_TREATY'
    ) => {
      setState((prev) => {
        const target = prev.licenseRequests.find((r) => r.id === requestId);
        if (!target || target.status !== 'PENDING') return prev;
        const outcome = ruleOnLicenseRequest({
          request: target,
          treaties: prev.reciprocityTreaties,
          action,
        });
        return {
          ...prev,
          treasury: prev.treasury + outcome.feeCollectedUsd,
          publicTrust: clampMetric(prev.publicTrust + outcome.trustDelta),
          reciprocityTreaties: outcome.updatedTreaties,
          licenseRequests: prev.licenseRequests.map((r) =>
            r.id === requestId ? outcome.updatedRequest : r
          ),
          newsFeed: [
            {
              id: `news_lic_${requestId}_${Date.now()}`,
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
    },
    []
  );

  const updateExoticPoolConfig = useCallback(
    (
      poolType: ExoticPoolType,
      patch: Partial<
        Pick<
          ExoticPoolConfig,
          'takeoutRate' | 'baseBetUsd' | 'jackpotSharePct' | 'mandatoryPayoutWeek'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        exoticPools: prev.exoticPools.map((p) => {
          if (p.poolType !== poolType) return p;
          return {
            ...p,
            takeoutRate:
              typeof patch.takeoutRate === 'number'
                ? Math.round(Math.max(0.12, Math.min(0.28, patch.takeoutRate)) * 1000) / 1000
                : p.takeoutRate,
            baseBetUsd:
              typeof patch.baseBetUsd === 'number'
                ? Math.max(0.1, Math.min(5, patch.baseBetUsd))
                : p.baseBetUsd,
            jackpotSharePct:
              typeof patch.jackpotSharePct === 'number'
                ? Math.round(Math.max(0, Math.min(0.4, patch.jackpotSharePct)) * 1000) / 1000
                : p.jackpotSharePct,
            mandatoryPayoutWeek:
              patch.mandatoryPayoutWeek === undefined
                ? p.mandatoryPayoutWeek
                : patch.mandatoryPayoutWeek === null
                  ? null
                  : Math.max(1, Math.min(48, Math.round(patch.mandatoryPayoutWeek))),
          };
        }),
        newsFeed: [
          {
            id: `news_pool_${poolType}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `Exotic Pool Updated: ${EXOTIC_POOL_LABELS[poolType]}`,
            body: 'Adjusted takeout/denomination or mandatory payout schedule across simulcast pools.',
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const updateVenueTicketPrice = useCallback(
    (racecourseId: string, tier: HospitalityTier, priceUsd: number) => {
      const clampedPrice = Math.max(10, Math.min(4_500, Math.round(priceUsd)));
      setState((prev) => ({
        ...prev,
        venueHospitality: prev.venueHospitality.map((p) =>
          p.racecourseId === racecourseId
            ? {
                ...p,
                avgTicketPriceUsd: { ...p.avgTicketPriceUsd, [tier]: clampedPrice },
              }
            : p
        ),
        lastSavedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const upgradeVenueHospitality = useCallback(
    (racecourseId: string): { ok: boolean; error?: string } => {
      const target = state.venueHospitality.find((p) => p.racecourseId === racecourseId);
      if (!target) return { ok: false, error: 'Venue hospitality profile not found.' };
      if (target.hospitalityUpgradeLevel >= 5) {
        return { ok: false, error: 'Venue is already at maximum hospitality level (5/5).' };
      }
      const { updated, upgradeCostUsd } = upgradeVenueHospitalityProfile(target);
      if (state.treasury < upgradeCostUsd) {
        return {
          ok: false,
          error: `Insufficient treasury funds (${formatUsd(upgradeCostUsd)} required).`,
        };
      }
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - upgradeCostUsd,
        venueHospitality: prev.venueHospitality.map((p) =>
          p.racecourseId === racecourseId ? updated : p
        ),
        newsFeed: [
          {
            id: `news_hosp_up_${racecourseId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'ECONOMY',
            headline: `Hospitality Suites Upgraded (Level ${updated.hospitalityUpgradeLevel}/5)`,
            body: `Invested ${formatUsd(upgradeCostUsd)} to expand covered Turf Club & Private Suite capacity.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.treasury, state.venueHospitality]
  );

  const setBarnRaidIntensity = useCallback((level: number) => {
    const safe = Math.max(0, Math.min(5, Math.round(level)));
    setState((prev) => ({
      ...prev,
      barnRaidIntensity: safe,
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const dispatchTargetedSample = useCallback(
    (horseId: string, collectionType: SampleCollectionType) => {
      setState((prev) => {
        const horse = prev.horses.find((h) => h.id === horseId);
        const passport = prev.bioPassports.find((p) => p.horseId === horseId);
        if (!horse || !passport) return prev;
        const { sample, updatedPassport, costUsd } = collectAntiDopingSample({
          horse,
          passport,
          collectionType,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          seq: prev.dopingSamples.length + 1,
        });
        return {
          ...prev,
          treasury: prev.treasury - costUsd,
          bioPassports: prev.bioPassports.map((p) =>
            p.horseId === horseId ? updatedPassport : p
          ),
          dopingSamples: [sample, ...prev.dopingSamples].slice(0, 80),
          newsFeed: [
            {
              id: `news_smp_${sample.id}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: sample.aSampleResult === 'ADVERSE_ANALYTICAL' ? 'STEWARDS' : 'WELFARE',
              headline: `Anti-Doping Sample: ${horse.name} (${sample.aSampleResult.replace(/_/g, ' ')})`,
              body: `Chain ${sample.chainOfCustodyCode} logged (${formatUsd(costUsd)} lab fee)${sample.provisionalSuspensionActive ? ' — provisional hold imposed.' : '.'}`,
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

  const orderSplitBSample = useCallback((sampleId: string) => {
    setState((prev) => {
      const target = prev.dopingSamples.find((s) => s.id === sampleId);
      if (!target || target.aSampleResult !== 'ADVERSE_ANALYTICAL') return prev;
      if (
        target.bSampleStatus === 'CONFIRMED_POSITIVE' ||
        target.bSampleStatus === 'CLEARED_NEGATIVE'
      ) {
        return prev;
      }
      const passport = prev.bioPassports.find((p) => p.horseId === target.horseId);
      if (!passport) return prev;
      const result = analyzeSplitBSample({
        sample: target,
        passport,
        schedule: prev.schedule,
        seasonYear: prev.seasonYear,
        currentWeek: prev.currentWeek,
      });
      const dopingPress =
        result.updatedSample.bSampleStatus === 'CONFIRMED_POSITIVE'
          ? createPressConferenceSession({
              id: `press_dop_${sampleId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              topic: 'ANTI_DOPING_OR_INTEGRITY',
              headline: `Confirmed Split-B Positive (${result.updatedSample.detectedSubstanceClass ?? 'Prohibited Agent'})`,
              outletName: 'Global Integrity Journal',
              reporterName: 'Nadia Benali',
              promptQuestion: `With sample ${result.updatedSample.chainOfCustodyCode} returning confirmed positive, critics are questioning whether lab sweeps caught this soon enough. What is your message to the public and owners?`,
            })
          : null;
      return {
        ...prev,
        treasury: prev.treasury + result.fineUsd,
        publicTrust: clampMetric(prev.publicTrust + result.trustDelta),
        dopingSamples: prev.dopingSamples.map((s) =>
          s.id === sampleId ? result.updatedSample : s
        ),
        bioPassports: prev.bioPassports.map((p) =>
          p.horseId === target.horseId ? result.updatedPassport : p
        ),
        integrityCases: result.spawnedIntegrityCase
          ? [result.spawnedIntegrityCase, ...prev.integrityCases].slice(0, 40)
          : prev.integrityCases,
        pressSessions: dopingPress
          ? [dopingPress, ...prev.pressSessions].slice(0, 40)
          : prev.pressSessions,
        newsFeed: [
          {
            id: `news_bsmp_${sampleId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'STEWARDS',
            headline: result.headline,
            body: result.body,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const performGuildBargaining = useCallback(
    (
      guildId: string,
      action: 'RENOVATE_DORMITORY' | 'RATIFY_WAGE_HEALTH' | 'COOLING_OFF_MEDIATION'
    ): { ok: boolean; error?: string } => {
      const target = state.laborGuilds.find((g) => g.id === guildId);
      if (!target) return { ok: false, error: 'Labor guild unit not found.' };
      const outcome = applyGuildBargainingAction({
        guild: target,
        action,
        seasonYear: state.seasonYear,
      });
      if (state.treasury < outcome.costUsd) {
        return {
          ok: false,
          error: `Insufficient treasury funds (${formatUsd(outcome.costUsd)} required).`,
        };
      }
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - outcome.costUsd,
        publicTrust: clampMetric(prev.publicTrust + outcome.trustDelta),
        horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareDelta),
        laborGuilds: prev.laborGuilds.map((g) => (g.id === guildId ? outcome.updatedGuild : g)),
        newsFeed: [
          {
            id: `news_gld_${guildId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'WELFARE',
            headline: outcome.headline,
            body: `${outcome.body} (${formatUsd(outcome.costUsd)} funded).`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.laborGuilds, state.seasonYear, state.treasury]
  );

  const updateFixedOddsOperator = useCallback(
    (
      operatorId: string,
      patch: Partial<
        Pick<
          FixedOddsOperator,
          'sourceMarketFeePct' | 'minimumBetLiabilityUsd' | 'integrityFeedSubscribed' | 'licenseStatus'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        fixedOddsOperators: prev.fixedOddsOperators.map((op) => {
          if (op.id !== operatorId) return op;
          const nextFeed =
            patch.integrityFeedSubscribed === undefined
              ? op.integrityFeedSubscribed
              : patch.integrityFeedSubscribed;
          const nextStatus =
            patch.licenseStatus !== undefined
              ? patch.licenseStatus
              : !nextFeed && op.licenseStatus === 'ACTIVE'
                ? 'PROBATION'
                : op.licenseStatus;
          return {
            ...op,
            sourceMarketFeePct:
              typeof patch.sourceMarketFeePct === 'number'
                ? Math.round(Math.max(0.04, Math.min(0.15, patch.sourceMarketFeePct)) * 1000) / 1000
                : op.sourceMarketFeePct,
            minimumBetLiabilityUsd:
              typeof patch.minimumBetLiabilityUsd === 'number'
                ? Math.max(50, Math.min(5_000, Math.round(patch.minimumBetLiabilityUsd)))
                : op.minimumBetLiabilityUsd,
            integrityFeedSubscribed: nextFeed,
            licenseStatus: nextStatus,
          };
        }),
        lastSavedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const conveneAnnualSummit = useCallback(() => {
    setState((prev) => {
      const existingThisYear = prev.summitResolutions.some(
        (r) => r.seasonYear === prev.seasonYear
      );
      if (existingThisYear) return prev;
      const slate = conveneAnnualSummitResolutions({
        seasonYear: prev.seasonYear,
        schedule: prev.schedule,
        racecourses: prev.racecourses,
        treaties: prev.reciprocityTreaties,
      });
      return {
        ...prev,
        summitResolutions: [...slate, ...prev.summitResolutions].slice(0, 24),
        newsFeed: [
          {
            id: `news_sum_conv_${prev.seasonYear}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'HERITAGE',
            headline: `Season ${prev.seasonYear} Global Stewards' Summit Convened`,
            body: `Four rulebook harmonization resolutions placed on the floor for 5-region weighted voting.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const lobbySummitBloc = useCallback(
    (
      resolutionId: string,
      region: TravelRegion,
      mode: 'EXEMPTION' | 'SUBSIDY'
    ): { ok: boolean; error?: string } => {
      const target = state.summitResolutions.find((r) => r.id === resolutionId);
      if (!target || (target.status !== 'DRAFT' && target.status !== 'ON_FLOOR')) {
        return { ok: false, error: 'Resolution is no longer open for floor lobbying.' };
      }
      const outcome =
        mode === 'EXEMPTION'
          ? grantRegionalExemption(target, region)
          : commitSummitSubsidy(target, region);
      if (state.treasury < outcome.costUsd) {
        return { ok: false, error: `Insufficient treasury funds (${outcome.costUsd.toLocaleString()} required).` };
      }
      setState((prev) => ({
        ...prev,
        treasury: prev.treasury - outcome.costUsd,
        publicTrust: clampMetric(prev.publicTrust + outcome.trustDelta),
        summitResolutions: prev.summitResolutions.map((r) =>
          r.id === resolutionId ? outcome.updatedResolution : r
        ),
        newsFeed: [
          {
            id: `news_sum_lob_${resolutionId}_${region}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'HERITAGE',
            headline: outcome.headline,
            body: outcome.body,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      }));
      return { ok: true };
    },
    [state.summitResolutions, state.treasury]
  );

  const callSummitVote = useCallback(
    (resolutionId: string): { ok: boolean; ratified: boolean; error?: string } => {
      const target = state.summitResolutions.find((r) => r.id === resolutionId);
      if (!target || (target.status !== 'DRAFT' && target.status !== 'ON_FLOOR')) {
        return { ok: false, ratified: false, error: 'Vote has already been finalized.' };
      }
      const outcome = callSummitFloorVote(target);
      const isContested =
        !outcome.ratified || outcome.supportPct < target.supermajorityRequiredPct + 12;

      setState((prev) => {
        let nextPolicies = prev.rulebookPolicies;
        if (outcome.ratified) {
          const matching = prev.rulebookPolicies.find(
            (p) => p.category === outcome.policyCategory
          );
          if (matching) {
            nextPolicies = amendRulebookPolicy({
              policies: prev.rulebookPolicies,
              policyId: matching.id,
              strictness: target.targetStrictness,
              seasonYear: prev.seasonYear,
            }).policies;
          }
        }
        const contestedPress = isContested
          ? createPressConferenceSession({
              id: `press_sum_${resolutionId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              topic: 'SUMMIT_POLICY',
              headline: `Contested Summit Vote (${outcome.supportPct}%): ${RESOLUTION_CATEGORY_LABELS[target.category]}`,
              outletName: 'International Turf Chronicle',
              reporterName: 'Claire Haverford',
              promptQuestion: outcome.ratified
                ? `The resolution narrowly passed at ${outcome.supportPct}% despite vocal opposition from dissenting blocs. Can you enforce ${outcome.policyCategory} harmonization across reluctant jurisdictions?`
                : `Your summit bill fell short at ${outcome.supportPct}% against a ${target.supermajorityRequiredPct}% threshold. Does this stall global reform for the remainder of the season?`,
            })
          : null;
        return {
          ...prev,
          publicTrust: clampMetric(prev.publicTrust + outcome.trustDelta),
          horseWelfareRating: clampMetric(prev.horseWelfareRating + outcome.welfareDelta),
          rulebookPolicies: nextPolicies,
          summitResolutions: prev.summitResolutions.map((r) =>
            r.id === resolutionId ? outcome.updatedResolution : r
          ),
          pressSessions: contestedPress
            ? [contestedPress, ...prev.pressSessions].slice(0, 40)
            : prev.pressSessions,
          newsFeed: [
            {
              id: `news_sum_vote_${resolutionId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: outcome.ratified ? 'HERITAGE' : 'STEWARDS',
              headline: outcome.headline,
              body: outcome.body,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
      return { ok: true, ratified: outcome.ratified };
    },
    [state.summitResolutions]
  );

  const answerPressQuestion = useCallback((sessionId: string, optionId: string) => {
    setState((prev) => {
      const session = prev.pressSessions.find((s) => s.id === sessionId);
      if (!session || session.status === 'ANSWERED') return prev;
      const option = session.options.find((o) => o.id === optionId);
      if (!option) return prev;
      const nextOffset = Math.max(
        -25,
        Math.min(25, prev.boardConfidenceOffset + option.boardConfidenceDelta)
      );
      const nextReports = prev.seasonReports.map((card, idx) => {
        if (idx !== 0) return card;
        const nextConf = clampMetric(card.boardConfidence + option.boardConfidenceDelta);
        return {
          ...card,
          boardConfidence: nextConf,
          tenureStatus:
            nextConf >= 62
              ? ('RETAINED' as const)
              : nextConf >= 42
                ? ('ON_PROBATION' as const)
                : ('DISMISSED' as const),
        };
      });
      return {
        ...prev,
        publicTrust: clampMetric(prev.publicTrust + option.publicTrustDelta),
        horseWelfareRating: clampMetric(prev.horseWelfareRating + option.horseWelfareDelta),
        syndicates: prev.syndicates.map((syn) => ({
          ...syn,
          satisfaction: clampMetric(syn.satisfaction + option.syndicateSatisfactionDelta),
        })),
        boardConfidenceOffset: nextOffset,
        seasonReports: nextReports,
        pressSessions: prev.pressSessions.map((s) =>
          s.id === sessionId
            ? { ...s, chosenOptionId: option.id, status: 'ANSWERED' as const }
            : s
        ),
        newsFeed: [
          {
            id: `news_press_${sessionId}_${Date.now()}`,
            seasonYear: prev.seasonYear,
            week: prev.currentWeek,
            category: 'HERITAGE',
            headline: `Press Briefing (${session.outletName}): ${session.headline}`,
            body: `"${option.quotePreview}" — Trust ${option.publicTrustDelta >= 0 ? '+' : ''}${option.publicTrustDelta}, Welfare ${option.horseWelfareDelta >= 0 ? '+' : ''}${option.horseWelfareDelta}, Board ${option.boardConfidenceDelta >= 0 ? '+' : ''}${option.boardConfidenceDelta}.`,
            timestamp: new Date().toISOString(),
          },
          ...prev.newsFeed,
        ].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: new Date().toISOString(),
      };
    });
  }, []);

  const simulateWorldCupFinale = useCallback(() => {
    const finale = runWorldCupFinaleWeekend({
      seasonYear: state.seasonYear,
      standings: state.worldCupStandings,
      activeDisciplines: state.activeDisciplines,
      horses: state.horses,
      racecourses: state.racecourses,
      shipments: state.shipments,
    });
    setState((prev) => ({
      ...prev,
      treasury: prev.treasury + finale.championBonusUsd,
      worldCupStandings: finale.updatedStandings,
      newsFeed: [
        {
          id: `news_wc_finale_${prev.seasonYear}_${Date.now()}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'RACING',
          headline: `World Cup Crowned: ${WORLD_CUP_REGION_LABELS[finale.champion.region]} (${finale.champion.totalPoints} pts)`,
          body: `Champion bonus +$${(finale.championBonusUsd / 1_000_000).toFixed(2)}M credited · ${finale.awayWinsCount} away-win bonus(es) earned across ${state.activeDisciplines.length} disciplines.`,
          timestamp: new Date().toISOString(),
        },
        ...prev.newsFeed,
      ].slice(0, MAX_NEWS_ITEMS),
      lastSavedAt: new Date().toISOString(),
    }));
    return {
      championRegion: finale.champion.region,
      bonusUsd: finale.championBonusUsd,
      awayWinsCount: finale.awayWinsCount,
      summaryLines: finale.summaryLines,
    };
  }, [
    state.seasonYear,
    state.worldCupStandings,
    state.activeDisciplines,
    state.horses,
    state.racecourses,
    state.shipments,
  ]);

  const awardNamingRightsBid = useCallback(
    (bidId: string): { ok: boolean; error?: string } => {
      const bid = state.namingBids.find((b) => b.id === bidId);
      if (!bid || bid.status !== 'OPEN') {
        return { ok: false, error: 'Selected bid is no longer open.' };
      }
      const asset = state.namingAssets.find((a) => a.id === bid.assetId);
      if (!asset) {
        return { ok: false, error: 'Target naming-rights asset not found.' };
      }
      const outcome = evaluateNamingBidAward({ asset, bid });
      setState((prev) => {
        const nextOffset = Math.max(
          -25,
          Math.min(25, prev.boardConfidenceOffset + outcome.boardConfidenceDelta)
        );
        const nextReports = prev.seasonReports.map((card, idx) => {
          if (idx !== 0) return card;
          const nextConf = clampMetric(card.boardConfidence + outcome.boardConfidenceDelta);
          return {
            ...card,
            boardConfidence: nextConf,
            tenureStatus:
              nextConf >= 62
                ? ('RETAINED' as const)
                : nextConf >= 42
                  ? ('ON_PROBATION' as const)
                  : ('DISMISSED' as const),
          };
        });
        return {
          ...prev,
          publicTrust: clampMetric(prev.publicTrust + outcome.trustDelta),
          boardConfidenceOffset: nextOffset,
          seasonReports: nextReports,
          namingAssets: prev.namingAssets.map((a) =>
            a.id === asset.id ? outcome.updatedAsset : a
          ),
          namingBids: prev.namingBids.map((b) => {
            if (b.assetId !== asset.id) return b;
            return b.id === bid.id
              ? { ...b, status: 'AWARDED' as const }
              : b.status === 'OPEN'
                ? { ...b, status: 'REJECTED' as const }
                : b;
          }),
          newsFeed: [
            {
              id: `news_name_awd_${bid.id}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: 'ECONOMY',
              headline: outcome.headline,
              body: outcome.body,
              timestamp: new Date().toISOString(),
            },
            ...prev.newsFeed,
          ].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: new Date().toISOString(),
        };
      });
      return { ok: true };
    },
    [state.namingBids, state.namingAssets]
  );

  const rejectNamingRightsBid = useCallback((bidId: string) => {
    setState((prev) => ({
      ...prev,
      namingBids: prev.namingBids.map((b) =>
        b.id === bidId && b.status === 'OPEN'
          ? { ...b, status: 'REJECTED' as const }
          : b
      ),
      lastSavedAt: new Date().toISOString(),
    }));
  }, []);

  const autoDeferNonCriticalInboxItems = useCallback((): number => {
    const snap = latestStateRef.current;
    const summary = buildGuidedInboxSummary({
      seasonYear: snap.seasonYear,
      currentWeek: snap.currentWeek,
      horses: snap.horses,
      racecourses: snap.racecourses,
      schedule: snap.schedule,
      vetRecords: snap.vetRecords,
      protestCases: snap.protestCases,
      dopingSamples: snap.dopingSamples,
      integrityCases: snap.integrityCases,
      oddsAlerts: snap.oddsAlerts,
      weatherFronts: snap.weatherFronts,
      laborGuilds: snap.laborGuilds,
      licenseRequests: snap.licenseRequests,
      postTimeSlots: snap.postTimeSlots,
      pressSessions: snap.pressSessions,
      renewalTalks: snap.renewalTalks,
      summitResolutions: snap.summitResolutions,
      deferredInboxIdsByWeek: snap.deferredInboxIdsByWeek,
    });
    const newlyDeferrableIds = getDeferrableNonCriticalIds(summary.activeItems);
    if (newlyDeferrableIds.length === 0) return 0;

    const routineCount = summary.activeItems.filter(isRoutineReviewOnlyDeferrable).length;
    const highPriorityCount = newlyDeferrableIds.length - routineCount;
    const weekKey = formatDeferredInboxWeekKey(snap.seasonYear, snap.currentWeek);
    const nowIso = new Date().toISOString();

    unlockAudio();
    playStewardGavel();

    setState((prev) => {
      const prevBucket = prev.deferredInboxIdsByWeek[weekKey] ?? [];
      const mergedSet = new Set([...prevBucket, ...newlyDeferrableIds]);
      const nextDeferredMap: DeferredInboxIdsByWeek = {
        ...prev.deferredInboxIdsByWeek,
        [weekKey]: Array.from(mergedSet),
      };
      const detailParts: string[] = [];
      if (routineCount > 0) detailParts.push(`${routineCount} routine review`);
      if (highPriorityCount > 0) detailParts.push(`${highPriorityCount} non-blocking priority`);
      const newsEntry: NewsItem = {
        id: `news_defer_${prev.seasonYear}_${prev.currentWeek}_${Date.now()}`,
        seasonYear: prev.seasonYear,
        week: prev.currentWeek,
        category: 'STEWARDS',
        headline: `Deferred ${newlyDeferrableIds.length} Non-Critical Docket Item${newlyDeferrableIds.length === 1 ? '' : 's'} (W${prev.currentWeek})`,
        body: `Commissioner auto-deferred ${detailParts.join(' and ')} item(s) for Season ${prev.seasonYear}, Week ${prev.currentWeek}. Critical blockers remain active; underlying regulatory records are preserved.`,
        timestamp: nowIso,
      };
      return {
        ...prev,
        deferredInboxIdsByWeek: nextDeferredMap,
        newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: nowIso,
      };
    });

    return newlyDeferrableIds.length;
  }, []);

  const restoreDeferredInboxItems = useCallback((): number => {
    const snap = latestStateRef.current;
    const weekKey = formatDeferredInboxWeekKey(snap.seasonYear, snap.currentWeek);
    const existingIds = snap.deferredInboxIdsByWeek[weekKey] ?? [];
    if (existingIds.length === 0) return 0;

    const nowIso = new Date().toISOString();
    unlockAudio();
    playStewardGavel();

    setState((prev) => {
      const nextMap: DeferredInboxIdsByWeek = { ...prev.deferredInboxIdsByWeek };
      delete nextMap[weekKey];
      const newsEntry: NewsItem = {
        id: `news_restore_defer_${prev.seasonYear}_${prev.currentWeek}_${Date.now()}`,
        seasonYear: prev.seasonYear,
        week: prev.currentWeek,
        category: 'STEWARDS',
        headline: `Restored ${existingIds.length} Deferred Docket Item${existingIds.length === 1 ? '' : 's'} (W${prev.currentWeek})`,
        body: `Commissioner returned ${existingIds.length} previously deferred non-critical item(s) to the active Week ${prev.currentWeek} Executive Inbox for review.`,
        timestamp: nowIso,
      };
      return {
        ...prev,
        deferredInboxIdsByWeek: nextMap,
        newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: nowIso,
      };
    });

    return existingIds.length;
  }, []);

  const updateScheduledFixture = useCallback(
    (
      raceId: string,
      patch: {
        week?: number;
        racecourseId?: string;
        distanceFurlongs?: number;
        grade?: ScheduledRace['grade'];
        purse?: number;
        isTripleCrownLeg?: boolean;
        name?: string;
      }
    ): { ok: boolean; error?: string } => {
      const snap = latestStateRef.current;
      const target = snap.schedule.find((r) => r.id === raceId);
      if (!target) {
        return { ok: false, error: 'Fixture not found.' };
      }
      if (target.results.length > 0 || target.week < snap.currentWeek) {
        return { ok: false, error: 'Only upcoming unrun fixtures can be modified.' };
      }
      if (patch.racecourseId) {
        const course = snap.racecourses.find((c) => c.id === patch.racecourseId);
        if (!course) {
          return { ok: false, error: 'Selected racecourse not found.' };
        }
        if (course.discipline !== target.discipline) {
          return {
            ok: false,
            error: `${course.name} does not host ${target.discipline.replace('_', ' ')} fixtures.`,
          };
        }
      }

      const nextWeek =
        patch.week !== undefined
          ? Math.max(snap.currentWeek, Math.min(48, Math.round(patch.week)))
          : target.week;
      const nextCourseId = patch.racecourseId ?? target.racecourseId;
      const nextDistance =
        patch.distanceFurlongs !== undefined && Number.isFinite(patch.distanceFurlongs)
          ? Math.max(1.5, Math.min(36, patch.distanceFurlongs))
          : target.distanceFurlongs;
      const nextPurse =
        patch.purse !== undefined && Number.isFinite(patch.purse)
          ? Math.max(50_000, Math.round(patch.purse))
          : target.purse;
      const nextName =
        patch.name !== undefined && patch.name.trim().length >= 3
          ? patch.name.trim()
          : target.name;

      const nowIso = new Date().toISOString();
      setState((prev) => {
        const nextSchedule = prev.schedule
          .map((r) =>
            r.id === raceId
              ? {
                  ...r,
                  week: nextWeek,
                  racecourseId: nextCourseId,
                  distanceFurlongs: nextDistance,
                  grade: patch.grade ?? r.grade,
                  purse: nextPurse,
                  isTripleCrownLeg: patch.isTripleCrownLeg ?? r.isTripleCrownLeg,
                  name: nextName,
                }
              : r
          )
          .sort((a, b) => a.week - b.week || b.purse - a.purse);

        const nextSlots = recalculatePostTimeSlots(
          nextSchedule,
          prev.postTimeSlots,
          prev.racecourses,
          prev.broadcastPartners
        );
        const updatedCourse = prev.racecourses.find((c) => c.id === nextCourseId);
        const courseName = updatedCourse?.name ?? nextCourseId;
        const guestNote =
          updatedCourse && !updatedCourse.isLicensed
            ? ` Guest venue fee split (${Math.round(GUEST_HOST_FEE_SPLIT_RATE * 100)}%) applies.`
            : '';

        const newsEntry: NewsItem = {
          id: `news_fix_edit_${raceId}_${Date.now()}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'ECONOMY',
          headline: `Calendar Amended: ${nextName} (W${nextWeek})`,
          body: `Updated fixture at ${courseName} (${nextDistance}f, ${formatUsd(nextPurse)}). Broadcast post-time clashes recalculated.${guestNote}`,
          timestamp: nowIso,
        };

        return {
          ...prev,
          schedule: nextSchedule,
          postTimeSlots: nextSlots,
          newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return { ok: true };
    },
    []
  );

  const addCustomFixture = useCallback(
    (fixture: {
      week: number;
      name: string;
      grade: ScheduledRace['grade'];
      discipline: Discipline;
      racecourseId: string;
      distanceFurlongs: number;
      purse: number;
      isTripleCrownLeg?: boolean;
    }): { ok: boolean; raceId?: string; error?: string } => {
      const snap = latestStateRef.current;
      const trimmed = fixture.name.trim();
      if (trimmed.length < 3) {
        return { ok: false, error: 'Fixture name must be at least 3 characters.' };
      }
      const course = snap.racecourses.find((c) => c.id === fixture.racecourseId);
      if (!course) {
        return { ok: false, error: 'Select a valid sanctioned racecourse.' };
      }
      const safeWeek = Math.max(snap.currentWeek, Math.min(48, Math.round(fixture.week)));
      const newId = `race_custom_y${snap.seasonYear}_w${safeWeek}_${Date.now()}`;
      const newRace: ScheduledRace = {
        id: newId,
        week: safeWeek,
        name: trimmed,
        grade: fixture.grade,
        discipline: fixture.discipline,
        racecourseId: course.id,
        distanceFurlongs: Math.max(1.5, Math.min(36, fixture.distanceFurlongs)),
        purse: Math.max(50_000, Math.round(fixture.purse)),
        isTripleCrownLeg: Boolean(fixture.isTripleCrownLeg),
        entries: buildAutoEntriesForFixture({
          discipline: fixture.discipline,
          horses: snap.horses,
          humans: snap.humans,
          maxFieldSize: fixture.grade === 'G1' ? 10 : 8,
          seed: safeWeek * 31 + snap.schedule.length * 7,
        }),
        results: [],
        inquiryTriggered: false,
      };
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const nextSchedule = [...prev.schedule, newRace].sort(
          (a, b) => a.week - b.week || b.purse - a.purse
        );
        const nextSlots = recalculatePostTimeSlots(
          nextSchedule,
          prev.postTimeSlots,
          prev.racecourses,
          prev.broadcastPartners
        );
        const guestNote = !course.isLicensed
          ? ` Unlicensed guest venue — ${Math.round(GUEST_HOST_FEE_SPLIT_RATE * 100)}% guest-host fee split applies.`
          : '';
        const newsEntry: NewsItem = {
          id: `news_fix_add_${newId}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'ECONOMY',
          headline: `New Fixture Added: ${newRace.name} (W${safeWeek})`,
          body: `Added ${newRace.grade} ${newRace.discipline.replace('_', ' ')} race at ${course.name} with purse ${formatUsd(newRace.purse)}.${guestNote}`,
          timestamp: nowIso,
        };
        return {
          ...prev,
          schedule: nextSchedule,
          postTimeSlots: nextSlots,
          newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return { ok: true, raceId: newId };
    },
    []
  );

  const removeScheduledFixture = useCallback((raceId: string): { ok: boolean; error?: string } => {
    const snap = latestStateRef.current;
    const target = snap.schedule.find((r) => r.id === raceId);
    if (!target) return { ok: false, error: 'Fixture not found.' };
    if (target.results.length > 0 || target.week < snap.currentWeek) {
      return { ok: false, error: 'Cannot remove completed or past fixtures.' };
    }
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const nextSchedule = prev.schedule.filter((r) => r.id !== raceId);
      const validIds = new Set(nextSchedule.map((r) => r.id));
      const nextPrepSeries = prev.prepSeries.map((s) => ({
        ...s,
        prepRaceIds: s.prepRaceIds.filter((id) => validIds.has(id)),
      }));
      const nextPrepStandings = recomputePrepStandings(
        nextPrepSeries,
        nextSchedule,
        prev.horses,
        prev.racecourses
      );
      const nextSlots = recalculatePostTimeSlots(
        nextSchedule,
        prev.postTimeSlots,
        prev.racecourses,
        prev.broadcastPartners
      );
      return {
        ...prev,
        schedule: nextSchedule,
        prepSeries: nextPrepSeries,
        prepStandings: nextPrepStandings,
        postTimeSlots: nextSlots,
        lastSavedAt: nowIso,
      };
    });
    return { ok: true };
  }, []);

  const applySeasonalCalendarPreset = useCallback(
    (presetId: CalendarPresetId): ApplyCalendarPresetResult => {
      const snap = latestStateRef.current;
      const result = applyCalendarPreset({
        presetId,
        mode: 'REPLACE_UNRUN_FUTURE_WEEKS',
        seasonYear: snap.seasonYear,
        currentWeek: snap.currentWeek,
        schedule: snap.schedule,
        racecourses: snap.racecourses,
        horses: snap.horses,
        humans: snap.humans,
        postTimeSlots: snap.postTimeSlots,
        broadcastPartners: snap.broadcastPartners,
        prepSeries: snap.prepSeries,
      });
      const presetMeta = getCalendarPresetById(presetId);
      const nowIso = new Date().toISOString();
      unlockAudio();
      playStewardGavel();

      setState((prev) => {
        const newsEntry: NewsItem = {
          id: `news_preset_${presetId}_${Date.now()}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'HERITAGE',
          headline: `Calendar Preset Loaded: ${presetMeta.title}`,
          body: `Preserved ${result.preservedCount} completed/past fixture(s), swapped ${result.replacedCount} unrun upcoming race(s) for ${result.addedCount} preset fixtures, and rebuilt broadcast slots & prep trails.`,
          timestamp: nowIso,
        };
        return {
          ...prev,
          activeCalendarPresetId: result.presetId,
          schedule: result.schedule,
          postTimeSlots: result.postTimeSlots,
          prepSeries: result.prepSeries,
          prepStandings: result.prepStandings,
          newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return result;
    },
    []
  );

  const shuffleSeasonRotation = useCallback((seed?: number): ShuffleRotationResult => {
    const snap = latestStateRef.current;
    const result = shuffleNonRepeating48WeekRotation({
      seasonYear: snap.seasonYear,
      currentWeek: snap.currentWeek,
      schedule: snap.schedule,
      racecourses: snap.racecourses,
      horses: snap.horses,
      humans: snap.humans,
      postTimeSlots: snap.postTimeSlots,
      broadcastPartners: snap.broadcastPartners,
      prepSeries: snap.prepSeries,
      seed,
    });
    const nowIso = new Date().toISOString();
    unlockAudio();
    playStewardGavel();

    setState((prev) => {
      const newsEntry: NewsItem = {
        id: `news_rotation_shuffle_${Date.now()}`,
        seasonYear: prev.seasonYear,
        week: prev.currentWeek,
        category: 'HERITAGE',
        headline: '48-Week Non-Repeating Rotation Shuffled',
        body: `Reassigned ${result.reassignedCount} upcoming week(s) across ${result.rotationReport.uniqueVenueCount} unique host venues (${result.rotationReport.guestHostCount} guest-host week(s), ${result.rotationReport.licensedHostCount} licensed).`,
        timestamp: nowIso,
      };
      return {
        ...prev,
        schedule: result.schedule,
        postTimeSlots: result.postTimeSlots,
        prepSeries: result.prepSeries,
        prepStandings: result.prepStandings,
        newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: nowIso,
      };
    });

    return result;
  }, []);

  const rotationReport = useMemo<RotationValidationReport>(
    () => validateNoRepeatRotation(state.schedule, state.racecourses),
    [state.schedule, state.racecourses]
  );

  const simulateFullSeason = useCallback((mode: SeasonSimMode): SeasonSimResult => {
    const snap = latestStateRef.current;
    const simResult = simulateRemainingSeason(snap, { mode });
    const nowIso = new Date().toISOString();
    unlockAudio();
    playStewardGavel();

    setState((prev) => {
      const p = simResult.updatedPatch;
      const newsEntry: NewsItem = {
        id: `news_sim_${simResult.simulatedSeasonYear}_${Date.now()}`,
        seasonYear: p.seasonYear,
        week: p.currentWeek,
        category: simResult.stoppedEarly ? 'STEWARDS' : 'HERITAGE',
        headline: simResult.stoppedEarly
          ? `Season Fast-Forward Paused (Week ${simResult.stoppedAtWeek})`
          : `Season ${simResult.simulatedSeasonYear} Completed · Grade ${simResult.seasonReportCard?.overallGrade ?? 'B'}`,
        body: simResult.stoppedEarly
          ? simResult.blockerReason ?? 'Critical blocker requires Commissioner ruling.'
          : `Ran ${simResult.racesRun} race(s), generated ${formatUsd(simResult.totalHandleUsd)} handle (${simResult.netTreasuryDeltaUsd >= 0 ? '+' : ''}${formatUsd(simResult.netTreasuryDeltaUsd)} treasury), and rolled into Season ${p.seasonYear}.`,
        timestamp: nowIso,
      };
      return {
        ...prev,
        ...p,
        newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
        lastSavedAt: nowIso,
      };
    });

    return simResult;
  }, []);

  const dismissCrownJumpDigest = useCallback(() => {
    setLastCrownJumpDigest(null);
  }, []);

  const simulateNextCrownRace = useCallback(
    (mode: SeasonSimMode = 'STOP_ON_CRITICAL_BLOCKER'): CrownJumpResult => {
      const snap = latestStateRef.current;
      const result = simulateToNextCrownRace(snap, { mode });
      const nowIso = new Date().toISOString();
      unlockAudio();
      playStewardGavel();

      if (!result.noUpcomingCrownFound) {
        setState((prev) => {
          const p = result.updatedPatch;
          const targetLabel = result.targetRace
            ? `${result.targetRace.name} (W${result.targetRace.week})`
            : `Week ${p.currentWeek}`;
          const newsEntry: NewsItem = {
            id: `news_crown_jump_${result.simulatedSeasonYear}_${p.currentWeek}_${Date.now()}`,
            seasonYear: p.seasonYear,
            week: p.currentWeek,
            category: result.stoppedEarly ? 'STEWARDS' : 'HERITAGE',
            headline: result.stoppedEarly
              ? `Crown Fast-Sim Paused at Week ${result.stoppedAtWeek}`
              : `Arrived at ${targetLabel}`,
            body: result.stoppedEarly
              ? result.blockerReason ?? 'Critical steward blocker requires ruling.'
              : `Advanced ${result.weeksAdvanced} week(s), ran ${result.racesRun} race(s) across ${result.tracksVisited.length} venue(s). Treasury ${result.netTreasuryDeltaUsd >= 0 ? '+' : ''}${formatUsd(result.netTreasuryDeltaUsd)}.`,
            timestamp: nowIso,
          };
          return {
            ...prev,
            ...p,
            newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
            lastSavedAt: nowIso,
          };
        });
      }

      setLastCrownJumpDigest(result);
      return result;
    },
    []
  );

  const registerStudMating = useCallback(
    (params: {
      sireId: string;
      damId: string;
      foalName: string;
      sex: 'COLT' | 'FILLY';
    }): { ok: boolean; horse?: Horse; error?: string } => {
      const snap = latestStateRef.current;
      const sire = snap.horses.find((h) => h.id === params.sireId);
      const dam = snap.horses.find((h) => h.id === params.damId);
      const trimmedName = params.foalName.trim();
      if (!sire || !dam) {
        return { ok: false, error: 'Select both a registered sire and dam.' };
      }
      if (sire.id === dam.id) {
        return { ok: false, error: 'Sire and dam must be different horses.' };
      }
      if (trimmedName.length < 3) {
        return { ok: false, error: 'Enter a foal name of at least 3 characters.' };
      }
      const duplicate = snap.horses.some(
        (h) => h.name.toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `"${trimmedName}" is already registered in the Stud Book.` };
      }

      const tcNames = new Set(snap.tripleCrownLedger.map((e) => e.horseName));
      const tcBonus = tcNames.has(sire.name) || tcNames.has(dam.name);
      const seed = snap.seasonYear * 701 + snap.horses.length * 137 + trimmedName.length * 29;
      const inherited = inheritHorseAptitudes(sire, dam, seed, tcBonus);
      const nickBoost =
        inherited.nickRating === 'GOLD_NICK'
          ? 3
          : inherited.nickRating === 'SOLID_CROSS'
            ? 1
            : 0;
      const avgStat = (a: number, b: number) =>
        Math.max(48, Math.min(96, Math.round((a + b) / 2 + nickBoost)));

      const trainers = snap.humans.filter((h) => h.role === 'TRAINER');
      const matchedTrainer =
        trainers.find((t) => t.disciplineSpecialty === sire.discipline) ?? trainers[0];
      const registrationFeeUsd = Math.max(
        15_000,
        Math.min(125_000, Math.round((sire.studFee || 25_000) * 0.25))
      );

      const newHorse: Horse = {
        id: `hrs_mating_${snap.seasonYear}_${Date.now()}`,
        name: trimmedName,
        age: 2,
        sex: params.sex,
        sire: sire.name,
        dam: dam.name,
        discipline: sire.discipline,
        preferredSurface: sire.preferredSurface,
        preferredGoing: sire.preferredGoing,
        optimalDistanceFurlongs: inherited.optimalDistanceFurlongs,
        runningStyle: inherited.runningStyle,
        stats: {
          speed: avgStat(sire.stats.speed, dam.stats.speed),
          stamina: avgStat(sire.stats.stamina, dam.stats.stamina),
          acceleration: avgStat(sire.stats.acceleration, dam.stats.acceleration),
          jumpingOrGait: avgStat(sire.stats.jumpingOrGait, dam.stats.jumpingOrGait),
          heart: avgStat(sire.stats.heart, dam.stats.heart),
          soundness: Math.max(82, Math.min(98, Math.round((sire.stats.soundness + dam.stats.soundness) / 2 + 4))),
        },
        formString: '0-0-0-0-0',
        careerStarts: 0,
        wins: 0,
        places: 0,
        shows: 0,
        earnings: 0,
        trainerId: matchedTrainer?.id ?? 'trn_01',
        ownerName: dam.ownerName || 'Turf Club Stud',
        isRetired: false,
        studFee: 0,
        homeRegion: dam.homeRegion,
        currentRegion: dam.homeRegion,
        syndicateId: dam.syndicateId ?? sire.syndicateId,
        aptitudes: inherited.aptitudes,
        nickRating: inherited.nickRating,
        inheritanceSummary: inherited.inheritanceSummary,
      };

      const nowIso = new Date().toISOString();
      unlockAudio();
      playStewardGavel();

      setState((prev) => {
        const newsEntry: NewsItem = {
          id: `news_mating_${newHorse.id}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'HERITAGE',
          headline: `Stud Book Foal Registered: ${newHorse.name} (${inherited.nickRating.replace('_', ' ')})`,
          body: `${sire.name} × ${dam.name} produced a 2YO ${newHorse.sex} (${inherited.inheritanceSummary}). Stud registration fee ${formatUsd(registrationFeeUsd)}.`,
          timestamp: nowIso,
        };
        return {
          ...prev,
          treasury: Math.round(prev.treasury - registrationFeeUsd),
          horses: [newHorse, ...prev.horses],
          newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return { ok: true, horse: newHorse };
    },
    []
  );

  const scheduleTrackMaintenance = useCallback(
    (params: {
      racecourseId: string;
      scheduledWeek: number;
      taskType: MaintenanceTaskType;
      railOffsetFt?: RailSettingOffsetFt | null;
      stewardNotes?: string;
      executeImmediately?: boolean;
    }): { ok: boolean; entry?: TrackMaintenanceEntry; error?: string } => {
      const snap = latestStateRef.current;
      const course = snap.racecourses.find((c) => c.id === params.racecourseId);
      if (!course) {
        return { ok: false, error: 'Racecourse not found.' };
      }
      if (!course.isLicensed) {
        return { ok: false, error: formatUnlicensedCourseError(course) };
      }

      const spec = getMaintenanceTaskSpec(params.taskType, course, params.railOffsetFt);
      const executeNow = Boolean(params.executeImmediately);
      if (executeNow && snap.treasury < spec.costUsd) {
        return {
          ok: false,
          error: `Insufficient treasury for immediate ${spec.label} (${formatUsd(spec.costUsd)} required).`,
        };
      }

      const entry = createTrackMaintenanceEntry({
        course,
        seasonYear: snap.seasonYear,
        scheduledWeek: params.scheduledWeek,
        currentWeek: snap.currentWeek,
        taskType: params.taskType,
        railOffsetFt: params.railOffsetFt,
        stewardNotes: params.stewardNotes,
        executeImmediately: executeNow,
      });

      const nowIso = new Date().toISOString();
      if (executeNow) {
        unlockAudio();
        playStewardGavel();
      }

      setState((prev) => {
        const nextCourses = executeNow
          ? prev.racecourses.map((c) =>
              c.id === course.id ? applyMaintenanceEntryToCourse(c, entry, prev.currentWeek) : c
            )
          : prev.racecourses;
        const newsEntry: NewsItem = {
          id: `news_mnt_${entry.id}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: executeNow ? 'WELFARE' : 'ECONOMY',
          headline: executeNow
            ? `Immediate ${MAINTENANCE_TASK_LABELS[entry.taskType]}: ${course.name}`
            : `Maintenance Scheduled (W${entry.scheduledWeek}): ${course.name}`,
          body: `${MAINTENANCE_TASK_LABELS[entry.taskType]}${entry.railOffsetFt !== null ? ` (Rail +${entry.railOffsetFt} ft)` : ''} · Cost ${formatUsd(entry.costUsd)}. ${entry.stewardNotes}`,
          timestamp: nowIso,
        };
        return {
          ...prev,
          treasury: executeNow ? Math.round(prev.treasury - entry.costUsd) : prev.treasury,
          horseWelfareRating: executeNow
            ? clampMetric(prev.horseWelfareRating + entry.welfareSafetyBonus)
            : prev.horseWelfareRating,
          racecourses: nextCourses,
          maintenanceLog: [entry, ...prev.maintenanceLog].slice(0, 240),
          newsFeed: [newsEntry, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return { ok: true, entry };
    },
    []
  );

  const cancelTrackMaintenance = useCallback(
    (entryId: string): { ok: boolean; error?: string } => {
      const snap = latestStateRef.current;
      const target = snap.maintenanceLog.find((e) => e.id === entryId);
      if (!target) {
        return { ok: false, error: 'Maintenance entry not found.' };
      }
      if (target.status !== 'SCHEDULED') {
        return { ok: false, error: 'Only scheduled tasks can be cancelled.' };
      }
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        maintenanceLog: prev.maintenanceLog.map((e) =>
          e.id === entryId ? { ...e, status: 'CANCELLED' } : e
        ),
        lastSavedAt: nowIso,
      }));
      return { ok: true };
    },
    []
  );

  const licenseCourse = useCallback(
    (racecourseId: string): { ok: boolean; course?: Racecourse; error?: string } => {
      const snap = latestStateRef.current;
      const check = licenseRacecourse(
        {
          racecourses: snap.racecourses,
          treasury: snap.treasury,
          venueHospitality: snap.venueHospitality,
          seasonYear: snap.seasonYear,
          currentWeek: snap.currentWeek,
        },
        racecourseId
      );
      if (!check.ok || !check.course) {
        return { ok: false, error: check.error ?? 'Could not license racecourse.' };
      }

      const nowIso = new Date().toISOString();
      unlockAudio();
      playStewardGavel();

      setState((prev) => {
        const res = licenseRacecourse(
          {
            racecourses: prev.racecourses,
            treasury: prev.treasury,
            venueHospitality: prev.venueHospitality,
            seasonYear: prev.seasonYear,
            currentWeek: prev.currentWeek,
          },
          racecourseId
        );
        if (!res.ok) return prev;
        const newsItem: NewsItem | null = res.newsEntry
          ? {
              id: `news_lic_${racecourseId}_${Date.now()}`,
              seasonYear: prev.seasonYear,
              week: prev.currentWeek,
              category: res.newsEntry.category,
              headline: res.newsEntry.headline,
              body: res.newsEntry.body,
              timestamp: nowIso,
            }
          : null;
        return {
          ...prev,
          treasury: res.treasury,
          racecourses: res.racecourses,
          venueHospitality: res.venueHospitality,
          newsFeed: newsItem
            ? [newsItem, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS)
            : prev.newsFeed,
          lastSavedAt: nowIso,
        };
      });

      return { ok: true, course: check.course };
    },
    []
  );

  const registerCustomRacecourse = useCallback(
    (params: {
      name: string;
      country: string;
      homeRegion: TravelRegion;
      discipline: Discipline;
      surface: SurfaceType;
      distancePresetsFurlongs: number[];
      prestige: 1 | 2 | 3 | 4 | 5;
      licenseImmediately?: boolean;
    }): { ok: boolean; course?: Racecourse; error?: string } => {
      const snap = latestStateRef.current;
      const trimmedName = params.name.trim();
      const trimmedCountry = params.country.trim().toUpperCase() || 'USA';
      if (trimmedName.length < 3) {
        return { ok: false, error: 'Enter a racecourse name of at least 3 characters.' };
      }
      const duplicate = snap.racecourses.some(
        (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        return { ok: false, error: `"${trimmedName}" is already registered in the world catalog.` };
      }

      const cleanedDistances = Array.from(
        new Set(
          params.distancePresetsFurlongs
            .map((d) => Number(d.toFixed(2)))
            .filter((d) => Number.isFinite(d) && d >= 1 && d <= 36)
        )
      ).sort((a, b) => a - b);
      if (cleanedDistances.length === 0) {
        return { ok: false, error: 'Provide at least one valid race distance (1–36 furlongs).' };
      }

      const licenseFeeUsd = 200_000 + params.prestige * 130_000;
      const annualAffiliationFeeUsd = 45_000 + params.prestige * 20_000;
      const wantsLicense = params.licenseImmediately ?? false;
      if (wantsLicense && snap.treasury < licenseFeeUsd) {
        return {
          ok: false,
          error: `Insufficient treasury to immediately license (${formatUsd(licenseFeeUsd)} required, ${formatUsd(snap.treasury)} available). Uncheck "License Immediately" to register as an available Guest Venue free of charge.`,
        };
      }

      const slug = trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 20);
      const id = `crs_custom_${slug || 'track'}_${Date.now().toString(36)}`;
      const isTurf = params.surface === 'TURF';
      const newCourse: Racecourse = {
        id,
        name: trimmedName,
        country: trimmedCountry,
        discipline: params.discipline,
        surface: params.surface,
        weatherForecast: 'CLEAR',
        currentGoing: isTurf ? 'GOOD' : 'FAST',
        prestige: params.prestige,
        pursePool: 1_500_000 + params.prestige * 900_000,
        maintenanceBudget: 280_000 + params.prestige * 95_000,
        homeRegion: params.homeRegion,
        isLicensed: wantsLicense,
        licenseFeeUsd,
        annualAffiliationFeeUsd,
        activeRailOffsetFt: 0,
        distancePresetsFurlongs: cleanedDistances,
        telemetry: {
          racecourseId: id,
          cushionDepthInches: isTurf ? 3.5 : 3.2,
          moisturePercent: isTurf ? 17 : 12,
          penetrometerReading: isTurf ? 3.4 : 2.8,
          compactionIndex: isTurf ? 44 : 50,
          lastInspectedWeek: snap.currentWeek,
        },
      };

      const baseTotal = Math.round((24_000 + newCourse.prestige * 11_500) / 500) * 500;
      const general = Math.round(baseTotal * 0.56);
      const grandstand = Math.round(baseTotal * 0.28);
      const turfClub = Math.round(baseTotal * 0.11);
      const suites = Math.max(400, baseTotal - general - grandstand - turfClub);
      const level = Math.max(1, Math.min(5, Math.round(newCourse.prestige / 1.1)));
      const hospitalityProfile: VenueHospitalityProfile = {
        racecourseId: id,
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

      const nowIso = new Date().toISOString();
      unlockAudio();
      playStewardGavel();

      setState((prev) => {
        const newsItem: NewsItem = {
          id: `news_custom_course_${id}`,
          seasonYear: prev.seasonYear,
          week: prev.currentWeek,
          category: 'HERITAGE',
          headline: wantsLicense
            ? `Custom Track Licensed: ${trimmedName}`
            : `Custom Guest Venue Registered: ${trimmedName}`,
          body: `${trimmedName} (${trimmedCountry} · ${params.discipline.replace('_', ' ')}) added to the global venue pool${wantsLicense ? ` for ${formatUsd(licenseFeeUsd)}` : ' as an unlicensed guest-host track (25% fee split).'}.`,
          timestamp: nowIso,
        };
        return {
          ...prev,
          treasury: wantsLicense ? Math.max(0, prev.treasury - licenseFeeUsd) : prev.treasury,
          racecourses: [...prev.racecourses, newCourse],
          venueHospitality: [...prev.venueHospitality, hospitalityProfile],
          newsFeed: [newsItem, ...prev.newsFeed].slice(0, MAX_NEWS_ITEMS),
          lastSavedAt: nowIso,
        };
      });

      return { ok: true, course: newCourse };
    },
    []
  );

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
      recordProtestCase,
      ruleOnProtestHearing,
      issueSurfaceSwitch,
      postponeRaceOneWeek,
      toggleTreatySetting,
      decideLicenseRequest,
      updateExoticPoolConfig,
      updateVenueTicketPrice,
      upgradeVenueHospitality,
      setBarnRaidIntensity,
      dispatchTargetedSample,
      orderSplitBSample,
      performGuildBargaining,
      updateFixedOddsOperator,
      conveneAnnualSummit,
      lobbySummitBloc,
      callSummitVote,
      answerPressQuestion,
      simulateWorldCupFinale,
      awardNamingRightsBid,
      rejectNamingRightsBid,
      autoDeferNonCriticalInboxItems,
      restoreDeferredInboxItems,
      updateScheduledFixture,
      addCustomFixture,
      removeScheduledFixture,
      applySeasonalCalendarPreset,
      shuffleSeasonRotation,
      guestHostFeeSplitRate: GUEST_HOST_FEE_SPLIT_RATE,
      rotationReport,
      simulateFullSeason,
      simulateNextCrownRace,
      lastCrownJumpDigest,
      dismissCrownJumpDigest,
      registerStudMating,
      scheduleTrackMaintenance,
      cancelTrackMaintenance,
      licenseCourse,
      registerCustomRacecourse,
      storageError,
      clearStorageError,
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
      recordProtestCase,
      ruleOnProtestHearing,
      issueSurfaceSwitch,
      postponeRaceOneWeek,
      toggleTreatySetting,
      decideLicenseRequest,
      updateExoticPoolConfig,
      updateVenueTicketPrice,
      upgradeVenueHospitality,
      setBarnRaidIntensity,
      dispatchTargetedSample,
      orderSplitBSample,
      performGuildBargaining,
      updateFixedOddsOperator,
      conveneAnnualSummit,
      lobbySummitBloc,
      callSummitVote,
      answerPressQuestion,
      simulateWorldCupFinale,
      awardNamingRightsBid,
      rejectNamingRightsBid,
      autoDeferNonCriticalInboxItems,
      restoreDeferredInboxItems,
      updateScheduledFixture,
      addCustomFixture,
      removeScheduledFixture,
      applySeasonalCalendarPreset,
      shuffleSeasonRotation,
      rotationReport,
      simulateFullSeason,
      simulateNextCrownRace,
      lastCrownJumpDigest,
      dismissCrownJumpDigest,
      registerStudMating,
      scheduleTrackMaintenance,
      cancelTrackMaintenance,
      licenseCourse,
      registerCustomRacecourse,
      storageError,
      clearStorageError,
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
