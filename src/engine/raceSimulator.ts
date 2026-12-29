/**
 * Turf & Track Commissioner — Discrete 0.5-Furlong Race Simulation Engine
 * Pure TypeScript tick-by-tick simulator modeling morning-line odds, pace dynamics,
 * discipline-specific hazards (steeplechase obstacles, harness gait breaks, quarter
 * horse gate reactions), going & maintenance soundness risk, stretch interference,
 * photo-finish margins, fractional splits, purse payouts, and veterinary/steward alerts.
 */

import {
  computeApprenticeBugAllowanceForRace,
  getCourseCapitalModifiers,
} from './academyCapitalEngine';
import { buildProtestHearingCase } from './filmRoomWeatherEngine';
import { isHorseProvisionallySuspended } from './hospitalityAntiDopingEngine';
import { getRegionLaborDisruptionModifiers } from './laborFixedOddsEngine';
import { computeRailWideTripVariance } from './trackMaintenanceEngine';
import { computeWorldCupAwardsForRace } from './worldCupNamingEngine';
import type { AntiDopingSample } from '../types/hospitalityAndAntiDoping';
import type { LaborGuildState } from '../types/laborAndFixedOdds';
import type { WorldCupPointAward } from '../types/worldCupAndNaming';
import { evaluateLatePoolOddsDrift } from './integrityMediaEngine';
import { computePrepPointsForRace } from './prepRetainerEngine';
import { checkAndUpdateTrackRecord, formatRecordTime } from './renewalsRecordsEngine';
import type {
  ApprenticeProfile,
  TrackCapitalProject,
} from '../types/academyAndCapital';
import type { QuarantineShipment, VetInspectionRecord } from '../types/expansion';
import type {
  PrecedentRulingEntry,
  ProtestHearingCase,
} from '../types/filmRoomAndWeather';
import type { OddsDriftAlert, WageringCapRule } from '../types/integrityAndMedia';
import type { PrepAwardSummary, PrepTrailSeries } from '../types/prepAndRetainers';
import type { CrossBorderLicenseRequest } from '../types/reciprocityAndExotics';
import type {
  TrackRecordCheckResult,
  TrackRecordEntry,
} from '../types/renewalsAndRecords';
import {
  computeAptitudeRaceScaling,
  deriveDeterministicAptitudes,
} from '../types/aptitudesAndTracks';
import type {
  Discipline,
  GoingCondition,
  Horse,
  HumanActor,
  Racecourse,
  RaceEntry,
  RaceFinishResult,
  ScheduledRace,
  StewardsInquiryRecord,
} from '../types/racing';

export interface MorningLineAssessment {
  entry: RaceEntry;
  winProbability: number;
  powerRating: number;
  goingBonus: number;
  formScore: number;
}

export type RunnerTickStatus =
  | 'RUNNING'
  | 'STUMBLED'
  | 'BREAKING_GAIT'
  | 'CHECKED'
  | 'UNSEATED'
  | 'FINISHED';

export type SimulationEventKind =
  | 'GATE_BREAK_FAST'
  | 'GATE_BREAK_SLOW'
  | 'PACE_PRESSURE'
  | 'JUMP_CLEAN'
  | 'JUMP_STUMBLE'
  | 'FALL_UNSEATED'
  | 'GAIT_BREAK'
  | 'INTERFERENCE_DRIFT'
  | 'CLOSING_KICK'
  | 'PHOTO_FINISH'
  | 'INJURY_SCARE';

export interface RaceSimulationEvent {
  furlong: number;
  kind: SimulationEventKind;
  horseId: string;
  horseName: string;
  severity: 'INFO' | 'CAUTION' | 'CRITICAL';
  description: string;
}

export interface RunnerTickSnapshot {
  horseId: string;
  horseName: string;
  postPosition: number;
  distanceFurlongs: number;
  cumulativeSeconds: number;
  splitSeconds: number;
  lane: number;
  energyPct: number;
  speedFps: number;
  groundLossFeet: number;
  rank: number;
  status: RunnerTickStatus;
}

export interface FurlongTickSnapshot {
  tickIndex: number;
  furlongMarker: number;
  leaderElapsedSeconds: number;
  paceHeat: 'SLOW' | 'HONEST' | 'HOT';
  runners: RunnerTickSnapshot[];
  events: RaceSimulationEvent[];
}

export interface FractionalSplit {
  label: string;
  furlong: number;
  leaderTimeSeconds: number;
  leaderHorseId: string;
  leaderHorseName: string;
}

export interface PayoutAllocation {
  placedPosition: number;
  horseId: string;
  horseName: string;
  sharePct: number;
  purseUsd: number;
}

export interface FinishDisplayRow {
  result: RaceFinishResult;
  horseName: string;
  jockeyOrDriverName: string;
  morningLineLabel: string;
  marginLabel: string;
  peakSpeedMph: number;
  groundLossFeet: number;
  errorsCount: number;
  unseated: boolean;
}

export interface VetAlert {
  horseId: string;
  horseName: string;
  severity: 'MONITOR' | 'INSPECTION_REQUIRED' | 'REST_MANDATED';
  soundnessDrop: number;
  reason: string;
}

export interface StewardAlert {
  horseId: string;
  horseName: string;
  severity: 'WARNING' | 'FINE_RECOMMENDED' | 'INQUIRY_TRIGGERED';
  furlong: number;
  reason: string;
}

export interface SimulateRaceInput {
  race: ScheduledRace;
  racecourse: Racecourse;
  horses: Horse[];
  humans: HumanActor[];
  /** Optional deterministic seed for reproducible race replays. */
  seed?: number;
  /** Optional leftover shipping fatigue map (0–100) keyed by horseId. */
  shippingFatigueByHorseId?: Record<string, number>;
  /** Optional horseIds racing under an overridden veterinary waiver. */
  waiverHorseIds?: string[];
  /** Optional pre-race vet records used for late-pool drift surveillance. */
  vetRecords?: VetInspectionRecord[];
  /** Optional wagering cap rules restraining anomalous late-pool steam. */
  wageringCaps?: WageringCapRule[];
  /** Optional active track records keyed by course, discipline, surface, and distance. */
  trackRecords?: TrackRecordEntry[];
  /** Optional season year recorded on newly broken track records. */
  seasonYear?: number;
  /** Optional regional prep trail series used to award top-5 qualification points. */
  prepSeries?: PrepTrailSeries[];
  /** Optional weight-for-age / sex assigned weights (lbs) keyed by horseId for match events. */
  weightAllowanceLbs?: Record<string, number>;
  /** Optional apprentice roster used for bug-allowance claims in non-G1 / non-TC races. */
  apprentices?: ApprenticeProfile[];
  /** Optional completed racecourse capital upgrades lowering injury risk. */
  capitalProjects?: TrackCapitalProject[];
  /** Optional precedent rulings used when building Stewards' Film Room hearings. */
  precedentLog?: PrecedentRulingEntry[];
  /** Optional cross-border license requests checked for reciprocity compliance. */
  licenseRequests?: CrossBorderLicenseRequest[];
  /** Optional anti-doping samples enforcing provisional eligibility holds. */
  dopingSamples?: AntiDopingSample[];
  /** Optional regional backstretch labor guilds impacting gate-break variance & turnaround. */
  laborGuilds?: LaborGuildState[];
  /** Optional travel/quarantine shipments used to award cleared away-win World Cup bonuses. */
  shipments?: QuarantineShipment[];
}

export interface RaceSimulationOutput {
  raceId: string;
  distanceFurlongs: number;
  going: GoingCondition;
  discipline: Discipline;
  totalTimeSeconds: number;
  formattedFinalTime: string;
  trackRecordResult: TrackRecordCheckResult | null;
  prepPointsAwarded: PrepAwardSummary[];
  isPhotoFinish: boolean;
  winningMarginLengths: number;
  winningMarginLabel: string;
  morningLineEntries: RaceEntry[];
  ticks: FurlongTickSnapshot[];
  fractionalTimes: FractionalSplit[];
  results: RaceFinishResult[];
  finishDisplayRows: FinishDisplayRow[];
  payoutDistribution: PayoutAllocation[];
  vetAlerts: VetAlert[];
  stewardAlerts: StewardAlert[];
  oddsDriftAlerts: OddsDriftAlert[];
  inquiryTriggered: boolean;
  stewardsInquiry: Omit<StewardsInquiryRecord, 'id'> | null;
  protestCase: ProtestHearingCase | null;
  worldCupAwards: WorldCupPointAward[];
  events: RaceSimulationEvent[];
}

const FURLONG_FEET = 660;
const LENGTH_FEET = 8.5;
const TICK_FURLONG_STEP = 0.5;
const MAINTENANCE_BASELINE_USD = 1_500_000;
const PURSE_SPLIT_SHARES = [0.6, 0.2, 0.11, 0.06, 0.03];

const BASE_FURLONG_SECONDS: Record<Discipline, number> = {
  QUARTER_HORSE: 9.7,
  FLAT_DIRT: 11.95,
  FLAT_TURF: 12.15,
  STEEPLECHASE: 14.3,
  HARNESS: 13.7,
};

const GOING_SPEED_MODIFIER: Record<GoingCondition, number> = {
  FAST: 1.025,
  FIRM: 1.02,
  GOOD: 1.0,
  SOFT: 0.955,
  MUDDY: 0.935,
  SLOPPY: 0.925,
  HEAVY: 0.905,
};

const GOING_STAMINA_PENALTY: Record<GoingCondition, number> = {
  FAST: 0.97,
  FIRM: 0.98,
  GOOD: 1.0,
  SOFT: 1.12,
  MUDDY: 1.19,
  SLOPPY: 1.22,
  HEAVY: 1.29,
};

const GOING_RISK_FACTOR: Record<GoingCondition, number> = {
  FAST: 0.95,
  FIRM: 1.05,
  GOOD: 0.92,
  SOFT: 1.18,
  MUDDY: 1.28,
  SLOPPY: 1.32,
  HEAVY: 1.42,
};

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function parseRecentFormScore(formString: string): number {
  const finishes = formString
    .split('-')
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (finishes.length === 0) return 55;

  // Weight more recent starts slightly higher.
  let weightedSum = 0;
  let weightTotal = 0;
  finishes.forEach((pos, idx) => {
    const weight = idx + 1;
    const score = pos === 1 ? 96 : pos === 2 ? 84 : pos === 3 ? 72 : Math.max(30, 66 - (pos - 3) * 10);
    weightedSum += score * weight;
    weightTotal += weight;
  });
  return weightedSum / weightTotal;
}

function decimalToFractionalLabel(decimalOdds: number): string {
  const profit = decimalOdds - 1;
  if (profit < 0.72) return '1-2';
  if (profit < 0.92) return '4-5';
  if (profit < 1.15) return 'EVS';
  if (profit < 1.45) return '6-5';
  if (profit < 1.85) return '8-5';
  if (profit < 2.25) return '2-1';
  if (profit < 2.75) return '5-2';
  if (profit < 3.4) return '3-1';
  if (profit < 4.5) return '4-1';
  if (profit < 5.6) return '5-1';
  if (profit < 7.0) return '6-1';
  if (profit < 9.0) return '8-1';
  if (profit < 11.2) return '10-1';
  if (profit < 13.8) return '12-1';
  if (profit < 17.5) return '15-1';
  if (profit < 22.5) return '20-1';
  if (profit < 28.0) return '25-1';
  return '30-1';
}

function computeGoingSuitability(horse: Horse, going: GoingCondition, surface: Racecourse['surface']): number {
  let bonus = 0;
  if (horse.preferredGoing === going) {
    bonus += 5.5;
  } else {
    const wetGroup: GoingCondition[] = ['SOFT', 'HEAVY', 'MUDDY', 'SLOPPY'];
    const dryGroup: GoingCondition[] = ['FAST', 'FIRM', 'GOOD'];
    if (wetGroup.includes(horse.preferredGoing) && wetGroup.includes(going)) {
      bonus += 2.2;
    } else if (dryGroup.includes(horse.preferredGoing) && dryGroup.includes(going)) {
      bonus += 1.5;
    } else {
      bonus -= 2.8;
    }
  }
  bonus += horse.preferredSurface === surface ? 2.5 : -3.5;
  return bonus;
}

function getHorseAptitudes(horse: Horse) {
  return (
    horse.aptitudes ??
    deriveDeterministicAptitudes({
      id: horse.id,
      discipline: horse.discipline,
      preferredSurface: horse.preferredSurface,
      optimalDistanceFurlongs: horse.optimalDistanceFurlongs,
      runningStyle: horse.runningStyle,
      stats: horse.stats,
    })
  );
}

/**
 * Formats a margin in horse lengths into classic racing terminology.
 */
export function formatMarginLabel(lengths: number): string {
  if (lengths <= 0.01) return 'Dead Heat';
  if (lengths < 0.06) return 'Nose';
  if (lengths < 0.14) return 'Head';
  if (lengths < 0.28) return 'Neck';
  if (lengths < 0.62) return '1/2 Length';
  if (lengths < 0.88) return '3/4 Length';
  if (lengths < 1.15) return '1 Length';
  const roundedQuarters = Math.round(lengths * 4) / 4;
  const whole = Math.floor(roundedQuarters);
  const rem = roundedQuarters - whole;
  const frac =
    rem === 0.25 ? ' 1/4' : rem === 0.5 ? ' 1/2' : rem === 0.75 ? ' 3/4' : '';
  return `${whole}${frac} Lengths`;
}

/**
 * Formats race clock seconds into mm:ss.xx or ss.xx for sprints.
 */
export function formatClock(seconds: number): string {
  if (seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = seconds - mins * 60;
  return mins > 0
    ? `${mins}:${secs.toFixed(2).padStart(5, '0')}`
    : `${secs.toFixed(2)}s`;
}

/**
 * Computes informational morning-line odds from composite horse ratings,
 * recent form, distance & going suitability, and rider/driver proficiency.
 */
export function calculateMorningLineOdds(
  race: ScheduledRace,
  racecourse: Racecourse,
  horses: Horse[],
  humans: HumanActor[],
  shippingFatigueByHorseId: Record<string, number> = {}
): MorningLineAssessment[] {
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const humansById = new Map(humans.map((a) => [a.id, a]));

  const assessments = race.entries.map((entry) => {
    const horse = horsesById.get(entry.horseId);
    const actor = humansById.get(entry.jockeyOrDriverId);

    if (!horse) {
      return {
        entry,
        winProbability: 0.05,
        powerRating: 50,
        goingBonus: 0,
        formScore: 50,
      };
    }

    const coreStats =
      race.discipline === 'STEEPLECHASE'
        ? horse.stats.stamina * 0.28 +
          horse.stats.jumpingOrGait * 0.34 +
          horse.stats.heart * 0.2 +
          horse.stats.speed * 0.18
        : race.discipline === 'HARNESS'
          ? horse.stats.speed * 0.3 +
            horse.stats.jumpingOrGait * 0.32 +
            horse.stats.stamina * 0.23 +
            horse.stats.heart * 0.15
          : race.discipline === 'QUARTER_HORSE'
            ? horse.stats.acceleration * 0.44 +
              horse.stats.speed * 0.4 +
              horse.stats.heart * 0.16
            : horse.stats.speed * 0.36 +
              horse.stats.stamina * 0.26 +
              horse.stats.acceleration * 0.2 +
              horse.stats.heart * 0.18;

    const formScore = parseRecentFormScore(horse.formString);
    const goingBonus = computeGoingSuitability(horse, racecourse.currentGoing, racecourse.surface);
    const distDelta = Math.abs(horse.optimalDistanceFurlongs - race.distanceFurlongs);
    const distPenalty = Math.min(8, distDelta * (race.discipline === 'QUARTER_HORSE' ? 6 : 1.4));
    const actorSkill = actor ? actor.skill : 82;
    const soundnessFactor = horse.stats.soundness < 70 ? -4.5 : 0;
    const travelFatigue = shippingFatigueByHorseId[horse.id] ?? 0;
    const fatigueFactor = travelFatigue > 0 ? -(travelFatigue / 100) * 6.5 : 0;
    const aptScale = computeAptitudeRaceScaling(getHorseAptitudes(horse), {
      surface: racecourse.surface,
      distanceFurlongs: race.distanceFurlongs,
      runningStyle: horse.runningStyle,
      discipline: race.discipline,
    });
    const aptitudeBonus = (aptScale.speedMultiplier - 1) * 90;

    const powerRating =
      coreStats * 0.68 +
      formScore * 0.18 +
      actorSkill * 0.14 +
      goingBonus +
      aptitudeBonus -
      distPenalty +
      soundnessFactor +
      fatigueFactor;

    return {
      entry,
      winProbability: 0,
      powerRating: round1(powerRating),
      goingBonus: round1(goingBonus),
      formScore: round1(formScore),
    };
  });

  if (assessments.length === 0) return [];

  const meanPower =
    assessments.reduce((sum, item) => sum + item.powerRating, 0) / assessments.length;
  const weights = assessments.map((item) => Math.exp((item.powerRating - meanPower) / 5.4));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;

  return assessments.map((item, idx) => {
    const winProbability = clamp(weights[idx] / totalWeight, 0.025, 0.68);
    // Apply ~18% blended takeout margin when quoting informational morning-line decimal odds.
    const morningLineDecimal = round1(clamp(0.82 / winProbability, 1.35, 34.0));
    const morningLineLabel = decimalToFractionalLabel(morningLineDecimal);

    return {
      ...item,
      winProbability: round2(winProbability),
      entry: {
        ...item.entry,
        morningLineDecimal,
        morningLineLabel,
      },
    };
  });
}

interface ActiveRunnerState {
  entry: RaceEntry;
  horse: Horse;
  actor: HumanActor;
  lane: number;
  energy: number;
  cumulativeSeconds: number;
  groundLossFeet: number;
  peakSpeedFps: number;
  errorsCount: number;
  unseated: boolean;
  interferenceAgainstHorseId: string | null;
  interferenceFurlong: number | null;
  lastNote: string;
  splitSeconds: number[];
}

function buildStepMarkers(distanceFurlongs: number): number[] {
  const markers: number[] = [];
  let cursor = TICK_FURLONG_STEP;
  while (cursor < distanceFurlongs - 0.01) {
    markers.push(round2(cursor));
    cursor += TICK_FURLONG_STEP;
  }
  markers.push(round2(distanceFurlongs));
  return markers;
}

/**
 * Simulates a race in discrete 0.5-furlong ticks and returns complete replay telemetry,
 * fractional times, official finishes, purse allocations, and veterinary/steward alerts.
 */
export function simulateRace(input: SimulateRaceInput): RaceSimulationOutput {
  const {
    race,
    racecourse,
    horses,
    humans,
    shippingFatigueByHorseId = {},
    waiverHorseIds = [],
    vetRecords = [],
    wageringCaps,
    trackRecords,
    seasonYear = 2026,
  } = input;
  const waiverSet = new Set(waiverHorseIds);
  const seed = input.seed ?? hashString(`${race.id}_${race.week}_${racecourse.currentGoing}`);
  const rng = createSeededRng(seed);

  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const humansById = new Map(humans.map((a) => [a.id, a]));
  const going = racecourse.currentGoing;
  const discipline = race.discipline;
  const totalDistance = race.distanceFurlongs;
  const stepMarkers = buildStepMarkers(totalDistance);

  const morningLineAssessments = calculateMorningLineOdds(
    race,
    racecourse,
    horses,
    humans,
    shippingFatigueByHorseId
  );
  const mlEntries = morningLineAssessments.map((a) => a.entry);
  const mlByHorseId = new Map(mlEntries.map((e) => [e.horseId, e]));

  const dopingSuspendedIds = new Set(
    mlEntries
      .filter((e) => isHorseProvisionallySuspended(e.horseId, input.dopingSamples))
      .map((e) => e.horseId)
  );
  const preFilteredRunners: ActiveRunnerState[] = mlEntries
    .map((entry): ActiveRunnerState | null => {
      const horse = horsesById.get(entry.horseId);
      const actor = humansById.get(entry.jockeyOrDriverId);
      if (!horse || !actor) return null;
      return {
        entry,
        horse,
        actor,
        lane: clamp(entry.postPosition, 1, 5),
        energy: 100,
        cumulativeSeconds: 0,
        groundLossFeet: 0,
        peakSpeedFps: 0,
        errorsCount: 0,
        unseated: false,
        interferenceAgainstHorseId: null,
        interferenceFurlong: null,
        lastNote: '',
        splitSeconds: [],
      };
    })
    .filter((r): r is ActiveRunnerState => r !== null);
  const eligibleRunners = preFilteredRunners.filter((r) => !dopingSuspendedIds.has(r.horse.id));
  const runners: ActiveRunnerState[] =
    eligibleRunners.length >= 2 ? eligibleRunners : preFilteredRunners;

  const laborMods = getRegionLaborDisruptionModifiers(
    racecourse.homeRegion,
    input.laborGuilds
  );

  // Underfunded maintenance elevates surface hazard & soundness wear.
  const maintenanceRatio = racecourse.maintenanceBudget / MAINTENANCE_BASELINE_USD;
  const underfundedPenalty = maintenanceRatio < 1 ? clamp(1.0 + (1 - maintenanceRatio) * 1.15, 1, 1.8) : 0.94;
  const isWetTrack = going === 'SOFT' || going === 'HEAVY' || going === 'MUDDY' || going === 'SLOPPY';

  // Determine pace heat from number of front-runners in the field.
  const frontRunnerCount = runners.filter((r) => r.horse.runningStyle === 'FRONT_RUNNER').length;
  const paceHeat: FurlongTickSnapshot['paceHeat'] =
    frontRunnerCount >= 3 ? 'HOT' : frontRunnerCount >= 1 ? 'HONEST' : 'SLOW';
  const paceMultiplier = paceHeat === 'HOT' ? 1.03 : paceHeat === 'SLOW' ? 0.97 : 1.0;

  // Obstacle schedule for steeplechase races (~every 2.5f).
  const jumpMarkers = new Set<number>();
  if (discipline === 'STEEPLECHASE') {
    for (let f = 2.5; f < totalDistance - 1.0; f += 2.5) {
      jumpMarkers.add(round2(Math.round(f * 2) / 2));
    }
  }

  const allEvents: RaceSimulationEvent[] = [];
  const vetAlerts: VetAlert[] = [];
  const stewardAlerts: StewardAlert[] = [];
  const ticks: FurlongTickSnapshot[] = [];
  const soundDrops = new Map<string, number>();
  let interferenceRecord: {
    offender: ActiveRunnerState;
    victim: ActiveRunnerState;
    furlong: number;
  } | null = null;

  // Initial gate snapshot (0.0 furlongs).
  ticks.push({
    tickIndex: 0,
    furlongMarker: 0,
    leaderElapsedSeconds: 0,
    paceHeat,
    runners: runners.map((r, idx) => ({
      horseId: r.horse.id,
      horseName: r.horse.name,
      postPosition: r.entry.postPosition,
      distanceFurlongs: 0,
      cumulativeSeconds: 0,
      splitSeconds: 0,
      lane: r.lane,
      energyPct: 100,
      speedFps: 0,
      groundLossFeet: 0,
      rank: idx + 1,
      status: 'RUNNING',
    })),
    events: [],
  });

  let prevMarker = 0;

  for (let mIdx = 0; mIdx < stepMarkers.length; mIdx++) {
    const marker = stepMarkers[mIdx];
    const stepFurlongs = Math.max(0.05, marker - prevMarker);
    const remainingAfter = totalDistance - marker;
    const isFinalTwoFurlongs = remainingAfter <= 2.0;
    const progress = clamp(marker / totalDistance, 0, 1);
    const tickEvents: RaceSimulationEvent[] = [];
    const statusMap = new Map<string, RunnerTickStatus>();
    const splitMap = new Map<string, number>();
    const speedMap = new Map<string, number>();

    const isOpeningStep = mIdx === 0;
    const isFenceTick = jumpMarkers.has(marker);

    for (const r of runners) {
      if (r.unseated) {
        statusMap.set(r.horse.id, 'UNSEATED');
        splitMap.set(r.horse.id, 0);
        speedMap.set(r.horse.id, 0);
        continue;
      }

      const h = r.horse;
      const baseSecPerFurlong = BASE_FURLONG_SECONDS[discipline];
      const aptScale = computeAptitudeRaceScaling(getHorseAptitudes(h), {
        surface: racecourse.surface,
        distanceFurlongs: totalDistance,
        runningStyle: h.runningStyle,
        discipline,
      });
      let status: RunnerTickStatus = 'RUNNING';
      let speedFactor =
        (0.9 + (h.stats.speed * 0.62 + h.stats.heart * 0.16 + r.actor.skill * 0.22) / 560) *
        GOING_SPEED_MODIFIER[going] *
        aptScale.speedMultiplier;

      // Preferred going & distance fit bonus
      const suitBonus = computeGoingSuitability(h, going, racecourse.surface) * 0.004;
      speedFactor += suitBonus;
      const distGap = Math.abs(h.optimalDistanceFurlongs - totalDistance);
      speedFactor -= Math.min(0.045, distGap * (discipline === 'QUARTER_HORSE' ? 0.04 : 0.007));

      // Soundness & international shipping fatigue impact
      const shippingFatigue = clamp(shippingFatigueByHorseId[h.id] ?? 0, 0, 100);
      const effectiveAcceleration = clamp(h.stats.acceleration - shippingFatigue * 0.28, 30, 100);
      const effectiveStamina = clamp(h.stats.stamina - shippingFatigue * 0.32, 30, 100);
      const soundnessPenalty = h.stats.soundness < 72 ? (72 - h.stats.soundness) * 0.0018 : 0;
      const accelDrag = (h.stats.acceleration - effectiveAcceleration) * (isOpeningStep || isFinalTwoFurlongs ? 0.0018 : 0.0007);
      const assignedWeight = input.weightAllowanceLbs?.[h.id];
      const weightAdjustment =
        typeof assignedWeight === 'number' && Number.isFinite(assignedWeight)
          ? clamp((126 - assignedWeight) * 0.0014, -0.015, 0.025)
          : 0;
      const bugAllowanceLbs = computeApprenticeBugAllowanceForRace({
        race,
        actorId: r.actor.id,
        apprentices: input.apprentices,
      });
      const bugSpeedBonus = bugAllowanceLbs * 0.0018;
      speedFactor += weightAdjustment + bugSpeedBonus - soundnessPenalty - accelDrag;

      // Running-style pace dynamics scaled by matched letter-grade aptitudes
      let staminaDrain = 100 / (totalDistance * (discipline === 'QUARTER_HORSE' ? 1.55 : 1.18));
      const bugStaminaScale = 1 - bugAllowanceLbs * 0.012;
      staminaDrain *=
        stepFurlongs *
        GOING_STAMINA_PENALTY[going] *
        (1 + (shippingFatigue / 100) * 0.34) *
        bugStaminaScale *
        aptScale.staminaBurnMultiplier;

      if (h.runningStyle === 'FRONT_RUNNER') {
        if (progress < 0.35) {
          speedFactor += 0.032 * paceMultiplier * aptScale.lateKickMultiplier;
          staminaDrain *= 1.24 * paceMultiplier;
        } else if (isFinalTwoFurlongs) {
          speedFactor -= paceHeat === 'HOT' ? 0.042 : 0.015;
        }
      } else if (h.runningStyle === 'STALKER') {
        if (progress < 0.4) {
          speedFactor += 0.008;
          staminaDrain *= 1.02;
        } else if (isFinalTwoFurlongs) {
          speedFactor += 0.018 * aptScale.lateKickMultiplier;
        }
      } else if (h.runningStyle === 'CLOSER') {
        if (progress < 0.55) {
          speedFactor -= 0.018;
          staminaDrain *= 0.84;
        } else if (isFinalTwoFurlongs) {
          speedFactor += (paceHeat === 'HOT' ? 0.052 : 0.034) * aptScale.lateKickMultiplier;
          if (remainingAfter <= 1.5 && r.energy > 28 && rng() < 0.35) {
            const kickEvent: RaceSimulationEvent = {
              furlong: marker,
              kind: 'CLOSING_KICK',
              horseId: h.id,
              horseName: h.name,
              severity: 'INFO',
              description: `${h.name} unleashed a strong closing kick approaching the final furlong.`,
            };
            tickEvents.push(kickEvent);
            allEvents.push(kickEvent);
          }
        }
      } else {
        // DEEP_CLOSER
        if (progress < 0.65) {
          speedFactor -= 0.028;
          staminaDrain *= 0.78;
        } else if (isFinalTwoFurlongs) {
          speedFactor += (paceHeat === 'HOT' ? 0.068 : 0.046) * aptScale.lateKickMultiplier;
        }
      }

      // Soft/muddy tracks penalize low-stamina runners disproportionately.
      if (isWetTrack && h.stats.stamina < 80) {
        speedFactor -= (80 - h.stats.stamina) * 0.0018;
      }

      // Quarter horse gate-break reaction check on the opening tick.
      if (isOpeningStep && (discipline === 'QUARTER_HORSE' || laborMods.gateVarianceMultiplier > 1)) {
        const reactionRoll = rng();
        const accelFactor = effectiveAcceleration / 100;
        const slowCut = clamp(0.82 - (laborMods.gateVarianceMultiplier - 1) * 0.14, 0.58, 0.82);
        const fastThreshold = 0.25 + accelFactor * 0.35;
        if (discipline === 'QUARTER_HORSE' && reactionRoll < fastThreshold) {
          speedFactor += 0.055;
          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'GATE_BREAK_FAST',
            horseId: h.id,
            horseName: h.name,
            severity: 'INFO',
            description: `${h.name} broke sharply out of the gate ahead of the charge.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
        } else if (reactionRoll > slowCut) {
          speedFactor -= 0.07;
          status = 'CHECKED';
          r.errorsCount += 1;
          r.lastNote = 'Slow gate break';
          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'GATE_BREAK_SLOW',
            horseId: h.id,
            horseName: h.name,
            severity: 'CAUTION',
            description: `${h.name} hesitated at the break and conceded early ground.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
        }
      }

      // Energy expenditure adjusted by stamina rating & travel fatigue
      const staminaMitigation = clamp(1.22 - (effectiveStamina / 100) * 0.52, 0.68, 1.38);
      r.energy = clamp(r.energy - staminaDrain * staminaMitigation, 4, 100);

      // Fatigue drop-off when energy runs thin (cushioned by heart rating)
      if (r.energy < 24) {
        const gritMitigation = h.stats.heart / 100;
        speedFactor -= ((24 - r.energy) / 100) * (0.28 - gritMitigation * 0.14);
      }

      // Steeplechase obstacle jumping checks
      if (discipline === 'STEEPLECHASE' && isFenceTick) {
        const hazardChance =
          clamp(1.04 - h.stats.jumpingOrGait / 100, 0.05, 0.35) *
          GOING_RISK_FACTOR[going] *
          underfundedPenalty;
        const roll = rng();
        if (roll < hazardChance * 0.14 && h.stats.soundness < 90) {
          r.unseated = true;
          r.errorsCount += 1;
          r.lastNote = `Unseated at ${marker}f fence`;
          status = 'UNSEATED';
          soundDrops.set(h.id, (soundDrops.get(h.id) ?? 0) + 10);
          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'FALL_UNSEATED',
            horseId: h.id,
            horseName: h.name,
            severity: 'CRITICAL',
            description: `${h.name} blundered at the ${marker}f obstacle and unseated ${r.actor.name}.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
          vetAlerts.push({
            horseId: h.id,
            horseName: h.name,
            severity: 'REST_MANDATED',
            soundnessDrop: 10,
            reason: `Fall / unseat incident at the ${marker}f fence on ${going} footing.`,
          });
          statusMap.set(h.id, status);
          splitMap.set(h.id, 0);
          speedMap.set(h.id, 0);
          continue;
        } else if (roll < hazardChance * 0.85) {
          speedFactor -= 0.09;
          r.energy = clamp(r.energy - 5.5, 4, 100);
          r.errorsCount += 1;
          r.lastNote = `Pecked at ${marker}f fence`;
          status = 'STUMBLED';
          soundDrops.set(h.id, (soundDrops.get(h.id) ?? 0) + 3);
          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'JUMP_STUMBLE',
            horseId: h.id,
            horseName: h.name,
            severity: 'CAUTION',
            description: `${h.name} clipped the fence at ${marker}f and lost momentum.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
        }
      }

      // Harness gait-break / gallop penalty check requiring a reset
      if (discipline === 'HARNESS' && progress > 0.15 && progress < 0.94) {
        const breakChance =
          clamp(1.02 - h.stats.jumpingOrGait / 100, 0.02, 0.22) *
          0.32 *
          GOING_RISK_FACTOR[going] *
          (paceHeat === 'HOT' ? 1.25 : 1.0);
        if (rng() < breakChance) {
          speedFactor -= 0.135;
          r.errorsCount += 1;
          r.lastNote = `Broke stride at ${marker}f`;
          status = 'BREAKING_GAIT';
          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'GAIT_BREAK',
            horseId: h.id,
            horseName: h.name,
            severity: 'CAUTION',
            description: `${h.name} went off-stride (galloped) at ${marker}f and reset to gait.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
        }
      }

      // Turn ground loss calculation (scales with active temporary rail offset)
      const isTurnPhase = discipline !== 'QUARTER_HORSE' && ((progress > 0.22 && progress < 0.48) || (progress > 0.6 && progress < 0.8));
      const railVar = computeRailWideTripVariance(racecourse.activeRailOffsetFt);
      if (isTurnPhase && r.lane > 1) {
        const extraFeet = (r.lane - 1) * 4.5 * stepFurlongs * railVar.groundLossMultiplier;
        r.groundLossFeet += extraFeet;
        speedFactor -= (r.lane - 1) * (0.008 + railVar.wideVarianceBonus);
      }

      // Slight stride randomness
      speedFactor += (rng() - 0.5) * (0.032 + railVar.wideVarianceBonus * 0.5);
      speedFactor = clamp(speedFactor, 0.62, 1.18);

      const stepSeconds = round2((baseSecPerFurlong * stepFurlongs) / speedFactor);
      const stepFeet = stepFurlongs * FURLONG_FEET + (isTurnPhase && r.lane > 1 ? (r.lane - 1) * 4.5 * stepFurlongs : 0);
      const speedFps = stepFeet / Math.max(0.1, stepSeconds);

      r.cumulativeSeconds = round2(r.cumulativeSeconds + stepSeconds);
      r.splitSeconds.push(stepSeconds);
      if (speedFps > r.peakSpeedFps) r.peakSpeedFps = speedFps;

      // Underfunded track injury scare check (mitigated by Safety Rail / Sub-Drainage / Synthetic upgrades)
      const capitalMods = getCourseCapitalModifiers(racecourse.id, input.capitalProjects);
      const injuryChance =
        0.015 * underfundedPenalty * capitalMods.injuryRiskMultiplier;
      if (isWetTrack && !capitalMods.hasSyntheticStrip && underfundedPenalty > 1.12 && rng() < injuryChance) {
        const drop = 5;
        soundDrops.set(h.id, (soundDrops.get(h.id) ?? 0) + drop);
        vetAlerts.push({
          horseId: h.id,
          horseName: h.name,
          severity: 'INSPECTION_REQUIRED',
          soundnessDrop: drop,
          reason: `Soft/inconsistent footing at underfunded ${racecourse.name} caused post-race tenderness.`,
        });
        const ev: RaceSimulationEvent = {
          furlong: marker,
          kind: 'INJURY_SCARE',
          horseId: h.id,
          horseName: h.name,
          severity: 'CAUTION',
          description: `${h.name} appeared to shorten stride slightly on contested footing at ${marker}f.`,
        };
        tickEvents.push(ev);
        allEvents.push(ev);
      }

      statusMap.set(h.id, status);
      splitMap.set(h.id, stepSeconds);
      speedMap.set(h.id, round1(speedFps));
    }

    // Stretch interference detection (drifting into an adjacent rival's path).
    const activeRunners = runners.filter((r) => !r.unseated).sort((a, b) => a.cumulativeSeconds - b.cumulativeSeconds);
    if (interferenceRecord === null && isFinalTwoFurlongs && activeRunners.length >= 2) {
      for (let i = 0; i < Math.min(3, activeRunners.length - 1); i++) {
        const candidate = activeRunners[i];
        const rival = activeRunners[i + 1];
        const gapSeconds = Math.abs(rival.cumulativeSeconds - candidate.cumulativeSeconds);
        const driftChance = candidate.energy < 38 ? 0.22 : 0.1;
        if (gapSeconds < 0.35 && rng() < driftChance) {
          interferenceRecord = { offender: candidate, victim: rival, furlong: marker };
          candidate.interferenceAgainstHorseId = rival.horse.id;
          candidate.interferenceFurlong = marker;
          candidate.lastNote = `Drifted in stretch (${marker}f)`;
          rival.cumulativeSeconds = round2(rival.cumulativeSeconds + 0.08);
          statusMap.set(rival.horse.id, 'CHECKED');

          const ev: RaceSimulationEvent = {
            furlong: marker,
            kind: 'INTERFERENCE_DRIFT',
            horseId: candidate.horse.id,
            horseName: candidate.horse.name,
            severity: 'CRITICAL',
            description: `${candidate.horse.name} drifted outward at ${marker}f, forcing ${rival.horse.name} to check.`,
          };
          tickEvents.push(ev);
          allEvents.push(ev);
          stewardAlerts.push({
            horseId: candidate.horse.id,
            horseName: candidate.horse.name,
            severity: 'INQUIRY_TRIGGERED',
            furlong: marker,
            reason: `Stretch drift into lane of ${rival.horse.name} resulting in noticeable check.`,
          });
          break;
        }
      }
    }

    const sortedSnapshot = [...runners].sort((a, b) => {
      if (a.unseated && !b.unseated) return 1;
      if (!a.unseated && b.unseated) return -1;
      return a.cumulativeSeconds - b.cumulativeSeconds;
    });

    const leaderElapsed = sortedSnapshot.find((r) => !r.unseated)?.cumulativeSeconds ?? 0;

    ticks.push({
      tickIndex: mIdx + 1,
      furlongMarker: marker,
      leaderElapsedSeconds: round2(leaderElapsed),
      paceHeat,
      runners: sortedSnapshot.map((r, idx) => ({
        horseId: r.horse.id,
        horseName: r.horse.name,
        postPosition: r.entry.postPosition,
        distanceFurlongs: r.unseated ? prevMarker : marker,
        cumulativeSeconds: r.unseated ? 0 : r.cumulativeSeconds,
        splitSeconds: splitMap.get(r.horse.id) ?? 0,
        lane: r.lane,
        energyPct: round1(r.energy),
        speedFps: speedMap.get(r.horse.id) ?? 0,
        groundLossFeet: round1(r.groundLossFeet),
        rank: idx + 1,
        status: statusMap.get(r.horse.id) ?? (marker >= totalDistance ? 'FINISHED' : 'RUNNING'),
      })),
      events: tickEvents,
    });

    prevMarker = marker;
  }

  // Final ranking & photo-finish margins
  const ordered = [...runners].sort((a, b) => {
    if (a.unseated && !b.unseated) return 1;
    if (!a.unseated && b.unseated) return -1;
    return a.cumulativeSeconds - b.cumulativeSeconds;
  });

  const winner = ordered.find((r) => !r.unseated) ?? ordered[0];
  const winnerTime = winner?.cumulativeSeconds ?? 0;
  const second = ordered.length >= 2 && !ordered[1].unseated ? ordered[1] : null;
  const winGapLengths = second
    ? round2(((second.cumulativeSeconds - winnerTime) * second.peakSpeedFps) / LENGTH_FEET)
    : 0;
  const isPhotoFinish = second !== null && winGapLengths <= 0.52;
  const winningMarginLabel = second ? formatMarginLabel(winGapLengths) : 'Walkover';

  if (isPhotoFinish && second) {
    allEvents.push({
      furlong: totalDistance,
      kind: 'PHOTO_FINISH',
      horseId: winner.horse.id,
      horseName: winner.horse.name,
      severity: 'CRITICAL',
      description: `Photo Finish! ${winner.horse.name} prevailed over ${second.horse.name} by a ${winningMarginLabel}.`,
    });
  }

  // Compute normalized purse payouts across top finishers (max 5).
  const activeFinishers = ordered.filter((r) => !r.unseated);
  const eligibleShares = PURSE_SPLIT_SHARES.slice(0, activeFinishers.length);
  const shareSum = eligibleShares.reduce((s, p) => s + p, 0) || 1;
  const payoutDistribution: PayoutAllocation[] = activeFinishers.map((r, idx) => {
    const normalizedShare = eligibleShares[idx] ? eligibleShares[idx] / shareSum : 0;
    return {
      placedPosition: idx + 1,
      horseId: r.horse.id,
      horseName: r.horse.name,
      sharePct: round1(normalizedShare * 100),
      purseUsd: Math.round(race.purse * normalizedShare),
    };
  });
  const purseByHorse = new Map(payoutDistribution.map((p) => [p.horseId, p.purseUsd]));

  const results: RaceFinishResult[] = ordered.map((r, idx) => {
    const marginLengths =
      r.unseated || idx === 0
        ? 0
        : round2(((r.cumulativeSeconds - winnerTime) * r.peakSpeedFps) / LENGTH_FEET);
    return {
      horseId: r.horse.id,
      jockeyOrDriverId: r.actor.id,
      postPosition: r.entry.postPosition,
      finishPosition: idx + 1,
      placedPosition: idx + 1,
      timeSeconds: r.unseated ? 0 : round2(r.cumulativeSeconds),
      marginLengths,
      splitSeconds: r.splitSeconds,
      purseEarned: r.unseated ? 0 : (purseByHorse.get(r.horse.id) ?? 0),
      dqApplied: false,
      note: r.lastNote,
    };
  });

  const finishDisplayRows: FinishDisplayRow[] = ordered.map((r, idx) => ({
    result: results[idx],
    horseName: r.horse.name,
    jockeyOrDriverName: r.actor.name,
    morningLineLabel: mlByHorseId.get(r.horse.id)?.morningLineLabel ?? '—',
    marginLabel: r.unseated ? 'DNF' : idx === 0 ? 'WON' : formatMarginLabel(results[idx].marginLengths),
    peakSpeedMph: round1(r.peakSpeedFps * 0.681818),
    groundLossFeet: round1(r.groundLossFeet),
    errorsCount: r.errorsCount,
    unseated: r.unseated,
  }));

  // Post-race vet checks for low soundness, heavy travel fatigue, or overridden vet waivers.
  for (const r of runners) {
    const fatigue = shippingFatigueByHorseId[r.horse.id] ?? 0;
    const underWaiver = waiverSet.has(r.horse.id);
    if (
      (r.horse.stats.soundness < 72 || fatigue >= 55 || underWaiver) &&
      !vetAlerts.some((v) => v.horseId === r.horse.id)
    ) {
      const drop = underWaiver ? 7 : isWetTrack ? 4 : 2;
      vetAlerts.push({
        horseId: r.horse.id,
        horseName: r.horse.name,
        severity: underWaiver ? 'INSPECTION_REQUIRED' : 'MONITOR',
        soundnessDrop: drop,
        reason: underWaiver
          ? `Raced under Commissioner veterinary waiver; post-race imaging mandatory.`
          : fatigue >= 55
            ? `Elevated travel fatigue (${fatigue}%) detected post-race on ${going} footing.`
            : `Pre-existing low soundness (${r.horse.stats.soundness}) compounded by ${going} surface.`,
      });
    }
  }

  // Build fractional split markers from the tick snapshots.
  const fractionalTimes: FractionalSplit[] = [];
  for (const tick of ticks) {
    if (tick.furlongMarker === 0) continue;
    const isStandardMark =
      discipline === 'QUARTER_HORSE'
        ? tick.furlongMarker === 0.5 || tick.furlongMarker === 1 || tick.furlongMarker === totalDistance
        : tick.furlongMarker % 2 === 0 || tick.furlongMarker === totalDistance;
    if (isStandardMark && tick.runners.length > 0) {
      const leader = tick.runners[0];
      fractionalTimes.push({
        label: tick.furlongMarker === totalDistance ? 'FINAL' : `${tick.furlongMarker}f`,
        furlong: tick.furlongMarker,
        leaderTimeSeconds: tick.leaderElapsedSeconds,
        leaderHorseId: leader.horseId,
        leaderHorseName: leader.horseName,
      });
    }
  }

  // Flag Stewards' Inquiry if interference occurred (especially impacting a close finish).
  const inquiryTriggered = interferenceRecord !== null && (isPhotoFinish || winGapLengths <= 3.5);
  const stewardsInquiry: Omit<StewardsInquiryRecord, 'id'> | null =
    inquiryTriggered && interferenceRecord
      ? {
          raceId: race.id,
          week: race.week,
          offendingHorseId: interferenceRecord.offender.horse.id,
          affectedHorseId: interferenceRecord.victim.horse.id,
          offendingActorId: interferenceRecord.offender.actor.id,
          reason: `${interferenceRecord.offender.horse.name} drifted at ${interferenceRecord.furlong}f, impeding ${interferenceRecord.victim.horse.name}. Margin: ${winningMarginLabel}.`,
          status: 'PENDING',
          fineAmountUsd: isPhotoFinish ? 15_000 : 7_500,
          suspensionWeeks: isPhotoFinish ? 2 : 1,
          rulingNotes: '',
        }
      : null;

  const oddsDriftAlerts = evaluateLatePoolOddsDrift({
    race,
    morningLineEntries: mlEntries,
    horses,
    vetRecords,
    wageringCaps,
    seed,
  });

  const finalClock = round2(winnerTime);
  const formattedFinalTime = formatRecordTime(finalClock);
  const trackRecordResult =
    trackRecords && winner
      ? checkAndUpdateTrackRecord({
          race,
          racecourse,
          winnerHorseName: winner.horse.name,
          timeSeconds: finalClock,
          seasonYear,
          existingRecords: trackRecords,
        })
      : null;

  const prepPointsAwarded =
    input.prepSeries && input.prepSeries.length > 0
      ? computePrepPointsForRace(race, results, input.prepSeries, horses)
      : [];

  const protestCase: ProtestHearingCase | null =
    (inquiryTriggered && interferenceRecord) || (isPhotoFinish && winner && second)
      ? buildProtestHearingCase({
          race,
          discipline,
          appellantHorseId: interferenceRecord?.victim.horse.id ?? second!.horse.id,
          respondentHorseId: interferenceRecord?.offender.horse.id ?? winner!.horse.id,
          respondentActorId: interferenceRecord?.offender.actor.id ?? winner!.actor.id,
          appellantName: interferenceRecord?.victim.horse.name ?? second!.horse.name,
          respondentName: interferenceRecord?.offender.horse.name ?? winner!.horse.name,
          marginAtWireLengths: winGapLengths,
          incidentFurlong: interferenceRecord?.furlong ?? Math.max(1, totalDistance - 1),
          isPhotoFinish,
          precedentLog: input.precedentLog ?? [],
        })
      : null;

  const worldCupAwards = computeWorldCupAwardsForRace({
    race,
    racecourse,
    results,
    horses,
    shipments: input.shipments,
  });

  return {
    raceId: race.id,
    distanceFurlongs: totalDistance,
    going,
    discipline,
    totalTimeSeconds: finalClock,
    formattedFinalTime,
    trackRecordResult,
    prepPointsAwarded,
    isPhotoFinish,
    winningMarginLengths: winGapLengths,
    winningMarginLabel,
    morningLineEntries: mlEntries,
    ticks,
    fractionalTimes,
    results,
    finishDisplayRows,
    payoutDistribution,
    vetAlerts,
    stewardAlerts,
    oddsDriftAlerts,
    inquiryTriggered,
    stewardsInquiry,
    protestCase,
    worldCupAwards,
    events: allEvents,
  };
}
