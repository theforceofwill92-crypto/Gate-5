/**
 * Turf & Track Commissioner — League Economy & Financial Simulation Engine
 * Pure TypeScript functions for computing weekly pari-mutuel handle projections,
 * takeout policy allocations, track maintenance expenses, purse pool contributions,
 * and broadcast/simulcast revenue.
 */

import { computeWeeklyAftercareTakeoutContribution } from './aftercareAlmanacEngine';
import {
  computeWeeklyCapitalDrawUsd,
  getCourseCapitalModifiers,
} from './academyCapitalEngine';
import { computeAggregateRulebookModifiers } from './auditAndReportEngine';
import { computeCapHandleMultiplier } from './integrityMediaEngine';
import { computeExoticPoolMetrics } from './reciprocityExoticsEngine';
import {
  computeWeeklyHospitalityRevenue,
  type RaceAttendanceSnapshot,
} from './hospitalityAntiDopingEngine';
import { computeToteBookieSplit } from './laborFixedOddsEngine';
import { computeWeeklyNamingRightsRevenue } from './worldCupNamingEngine';
import { getDueMaintenanceCostUsd } from './trackMaintenanceEngine';
import type { NamingRightsAsset } from '../types/worldCupAndNaming';
import type { TrackMaintenanceEntry } from '../types/trackMaintenanceAndLicensing';
import type { AftercareEndowmentState } from '../types/aftercareAndAlmanac';
import type { TrackCapitalProject } from '../types/academyAndCapital';
import type { RulebookPolicy } from '../types/governanceAudit';
import type { ExoticPoolConfig } from '../types/reciprocityAndExotics';
import type { RegionalWeatherFront } from '../types/filmRoomAndWeather';
import type {
  MarqueeSponsorDeal,
  VenueHospitalityProfile,
} from '../types/hospitalityAndAntiDoping';
import type {
  FixedOddsOperator,
  ToteBookieSplitSnapshot,
} from '../types/laborAndFixedOdds';
import type {
  BroadcastPartner,
  PostTimeSlot,
  WageringCapRule,
} from '../types/integrityAndMedia';
import type {
  Discipline,
  GoingCondition,
  Horse,
  HumanActor,
  Racecourse,
  RaceGrade,
  ScheduledRace,
  WeatherCondition,
} from '../types/racing';

export interface TakeoutPolicy {
  /** Base blended takeout rate across pools (decimal, e.g. 0.18 = 18%). */
  baseTakeoutRate: number;
  /** Share of takeout returned to the host racecourse for operations (0–1). */
  trackSharePct: number;
  /** Share of takeout dedicated to sanctioned purse pools (0–1). */
  purseContributionPct: number;
  /** Share of takeout allocated to league regulatory & commissioner treasury (0–1). */
  leagueAdminPct: number;
}

export interface RaceHandleBreakdown {
  raceId: string;
  raceName: string;
  grade: RaceGrade;
  discipline: Discipline;
  racecourseId: string;
  fieldSize: number;
  going: GoingCondition;
  weather: WeatherCondition;
  starPowerScore: number;
  estimatedHandle: number;
  takeoutRate: number;
  takeoutRevenue: number;
  purseContribution: number;
  trackShare: number;
  leagueShare: number;
  simulcastBonus: number;
}

export interface WeeklyFinancialReport {
  seasonYear: number;
  week: number;
  totalHandle: number;
  effectiveTakeoutRate: number;
  totalTakeoutRevenue: number;
  purseContributionsPaid: number;
  trackRetainedRevenue: number;
  leagueCommissionRevenue: number;
  simulcastRevenue: number;
  salesCommissionRevenue: number;
  exoticTotalHandle: number;
  exoticTakeoutRevenue: number;
  hospitalityRevenueUsd: number;
  sponsorRevenueUsd: number;
  hospitalitySnapshots?: RaceAttendanceSnapshot[];
  sourceMarketFeesRevenueUsd: number;
  toteBookieSnapshot?: ToteBookieSplitSnapshot | null;
  namingRightsRevenueUsd: number;
  trackMaintenanceCost: number;
  scheduledMaintenanceCost?: number;
  annualAffiliationFeesCost?: number;
  capitalConstructionCost: number;
  aftercareContributionCost: number;
  regulatoryOperatingCost: number;
  netCashflow: number;
  raceBreakdowns: RaceHandleBreakdown[];
  summaryNotes: string[];
}

export interface WeeklyEconomyInput {
  seasonYear: number;
  week: number;
  weekRaces: ScheduledRace[];
  racecourses: Racecourse[];
  horses: Horse[];
  humans: HumanActor[];
  activeDisciplines: Discipline[];
  publicTrust: number;
  horseWelfareRating: number;
  customBaseTakeoutRate?: number | null;
  wageringCaps?: WageringCapRule[];
  broadcastPartners?: BroadcastPartner[];
  postTimeSlots?: PostTimeSlot[];
  rulebookPolicies?: RulebookPolicy[];
  auctionCommissionRevenue?: number;
  capitalProjects?: TrackCapitalProject[];
  aftercareEndowment?: AftercareEndowmentState;
  exoticPools?: ExoticPoolConfig[];
  venueHospitality?: VenueHospitalityProfile[];
  marqueeSponsors?: MarqueeSponsorDeal[];
  weatherFronts?: RegionalWeatherFront[];
  fixedOddsOperators?: FixedOddsOperator[];
  namingAssets?: NamingRightsAsset[];
  maintenanceLog?: TrackMaintenanceEntry[];
}

export const DEFAULT_TAKEOUT_POLICY: TakeoutPolicy = {
  baseTakeoutRate: 0.18,
  trackSharePct: 0.34,
  purseContributionPct: 0.48,
  leagueAdminPct: 0.18,
};

const BASE_HANDLE_BY_GRADE: Record<RaceGrade, number> = {
  G1: 14_500_000,
  G2: 6_800_000,
  G3: 3_900_000,
  LISTED: 2_250_000,
  MAIDEN: 1_150_000,
};

const GRADE_TAKEOUT_SPREAD: Record<RaceGrade, number> = {
  G1: -0.015,
  G2: -0.005,
  G3: 0.0,
  LISTED: 0.008,
  MAIDEN: 0.02,
};

const DISCIPLINE_HANDLE_MULTIPLIER: Record<Discipline, number> = {
  FLAT_DIRT: 1.18,
  FLAT_TURF: 1.12,
  STEEPLECHASE: 0.84,
  HARNESS: 0.92,
  QUARTER_HORSE: 0.88,
};

const DISCIPLINE_TAKEOUT_ADJUSTMENT: Record<Discipline, number> = {
  FLAT_DIRT: 0.0,
  FLAT_TURF: -0.005,
  STEEPLECHASE: 0.006,
  HARNESS: 0.012,
  QUARTER_HORSE: 0.015,
};

const GOING_HANDLE_FACTOR: Record<GoingCondition, number> = {
  FAST: 1.06,
  FIRM: 1.04,
  GOOD: 1.0,
  SOFT: 0.93,
  MUDDY: 0.86,
  SLOPPY: 0.84,
  HEAVY: 0.8,
};

const WEATHER_HANDLE_FACTOR: Record<WeatherCondition, number> = {
  CLEAR: 1.05,
  PARTLY_CLOUDY: 1.02,
  OVERCAST: 0.97,
  MIST: 0.94,
  LIGHT_RAIN: 0.89,
  HEAVY_RAIN: 0.78,
};

const GOING_MAINTENANCE_SURCHARGE: Record<GoingCondition, number> = {
  FAST: 1.0,
  FIRM: 1.02,
  GOOD: 1.0,
  SOFT: 1.1,
  MUDDY: 1.22,
  SLOPPY: 1.24,
  HEAVY: 1.32,
};

const WEEKS_PER_SEASON = 48;
const BASE_REGULATORY_WEEKLY_COST = 95_000;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundCurrency(value: number): number {
  return Math.round(value);
}

/**
 * Computes the blended takeout rate (decimal 0.12–0.25) for a given race grade and discipline.
 */
export function calculateEffectiveTakeoutRate(
  grade: RaceGrade,
  discipline: Discipline,
  customBaseTakeoutRate?: number | null,
  policyTakeoutShift = 0
): number {
  const base =
    typeof customBaseTakeoutRate === 'number' && Number.isFinite(customBaseTakeoutRate)
      ? clamp(customBaseTakeoutRate, 0.12, 0.25)
      : DEFAULT_TAKEOUT_POLICY.baseTakeoutRate;
  const safeShift = Number.isFinite(policyTakeoutShift)
    ? clamp(policyTakeoutShift, -0.025, 0.025)
    : 0;

  const adjusted =
    base + safeShift + GRADE_TAKEOUT_SPREAD[grade] + DISCIPLINE_TAKEOUT_ADJUSTMENT[discipline];
  return Math.round(clamp(adjusted, 0.12, 0.25) * 1000) / 1000;
}

/**
 * Evaluates public star power (0–100) for a race field based on runner ratings,
 * career earnings, rider/driver skill, and Triple Crown marquee status.
 */
export function calculateStarPowerScore(
  race: ScheduledRace,
  horsesById: Map<string, Horse>,
  humansById: Map<string, HumanActor>
): number {
  if (race.entries.length === 0) {
    return race.isTripleCrownLeg ? 55 : 28;
  }

  let cumulativeHorsePower = 0;
  let cumulativeEarningsPower = 0;
  let cumulativeActorPower = 0;
  let validCount = 0;

  for (const entry of race.entries) {
    const horse = horsesById.get(entry.horseId);
    const actor = humansById.get(entry.jockeyOrDriverId);

    if (horse) {
      validCount += 1;
      const rating =
        horse.stats.speed * 0.35 +
        horse.stats.stamina * 0.2 +
        horse.stats.acceleration * 0.15 +
        horse.stats.heart * 0.15 +
        horse.stats.jumpingOrGait * 0.15;
      cumulativeHorsePower += rating;
      cumulativeEarningsPower += clamp(Math.log10(Math.max(10_000, horse.earnings)) * 14, 15, 98);
    }

    if (actor) {
      cumulativeActorPower += actor.skill;
    }
  }

  const divisor = Math.max(1, validCount);
  const avgHorse = cumulativeHorsePower / divisor;
  const avgEarnings = cumulativeEarningsPower / divisor;
  const avgActor = cumulativeActorPower / Math.max(1, race.entries.length);
  const tripleCrownBoost = race.isTripleCrownLeg ? 14 : 0;
  const gradeBoost = race.grade === 'G1' ? 8 : race.grade === 'G2' ? 4 : 0;

  const raw = avgHorse * 0.45 + avgEarnings * 0.25 + avgActor * 0.2 + tripleCrownBoost + gradeBoost;
  return Math.round(clamp(raw, 10, 100));
}

/**
 * Larger competitive fields meaningfully stimulate pari-mutuel handle liquidity.
 */
export function calculateFieldSizeFactor(fieldSize: number): number {
  if (fieldSize <= 0) return 0;
  if (fieldSize <= 3) return 0.58;
  if (fieldSize <= 5) return 0.8 + (fieldSize - 4) * 0.08;
  if (fieldSize <= 10) return 0.96 + (fieldSize - 6) * 0.065;
  return Math.min(1.42, 1.22 + (fieldSize - 10) * 0.04);
}

/**
 * Combines track surface going and forecast weather into a single attendance/handle modifier.
 */
export function calculateGoingWeatherFactor(
  going: GoingCondition,
  weather: WeatherCondition
): number {
  return clamp(GOING_HANDLE_FACTOR[going] * WEATHER_HANDLE_FACTOR[weather], 0.62, 1.15);
}

/**
 * Estimates aggregate handle, takeout revenue, and split allocations for one scheduled race.
 */
export function calculateRaceHandleBreakdown(
  race: ScheduledRace,
  course: Racecourse,
  horsesById: Map<string, Horse>,
  humansById: Map<string, HumanActor>,
  publicTrust: number,
  customBaseTakeoutRate?: number | null,
  capHandleMultiplier = 1.0,
  policyHandleMultiplier = 1.0,
  policyTakeoutShift = 0
): RaceHandleBreakdown {
  const fieldSize = race.entries.length;
  const starPowerScore = calculateStarPowerScore(race, horsesById, humansById);
  const baseHandle = BASE_HANDLE_BY_GRADE[race.grade];
  const disciplineMult = DISCIPLINE_HANDLE_MULTIPLIER[race.discipline];
  const fieldMult = calculateFieldSizeFactor(fieldSize);
  const weatherGoingMult = calculateGoingWeatherFactor(course.currentGoing, course.weatherForecast);
  const starMult = 0.65 + (starPowerScore / 100) * 0.72;
  const prestigeMult = 0.78 + course.prestige * 0.075;
  const trustMult = 0.68 + (clamp(publicTrust, 0, 100) / 100) * 0.45;
  const tripleCrownMult = race.isTripleCrownLeg ? 1.85 : 1.0;

  const takeoutRate = calculateEffectiveTakeoutRate(
    race.grade,
    race.discipline,
    customBaseTakeoutRate,
    policyTakeoutShift
  );
  // Excessive takeout subtly dampens customer handle churn.
  const takeoutElasticity = 1.0 - (takeoutRate - DEFAULT_TAKEOUT_POLICY.baseTakeoutRate) * 2.2;
  const safePolicyMult = Number.isFinite(policyHandleMultiplier)
    ? clamp(policyHandleMultiplier, 0.78, 1.18)
    : 1.0;
  const safeCapMult = Number.isFinite(capHandleMultiplier)
    ? clamp(capHandleMultiplier, 0.78, 1.06)
    : 1.0;

  // Soft minimum handle floor prevents zero-handle deadlocks when entries exist.
  const rawEstimate =
    baseHandle *
    disciplineMult *
    fieldMult *
    weatherGoingMult *
    starMult *
    prestigeMult *
    trustMult *
    tripleCrownMult *
    clamp(takeoutElasticity, 0.75, 1.2) *
    safeCapMult *
    safePolicyMult;

  const estimatedHandle =
    fieldSize === 0
      ? 0
      : roundCurrency(
          Math.max(
            baseHandle * 0.35,
            Number.isFinite(rawEstimate) ? rawEstimate : baseHandle
          )
        );

  const takeoutRevenue = roundCurrency(estimatedHandle * takeoutRate);
  const purseContribution = roundCurrency(takeoutRevenue * DEFAULT_TAKEOUT_POLICY.purseContributionPct);
  const trackShare = roundCurrency(takeoutRevenue * DEFAULT_TAKEOUT_POLICY.trackSharePct);
  const leagueShare = takeoutRevenue - purseContribution - trackShare;

  const simulcastBonus = roundCurrency(
    (race.isTripleCrownLeg ? 480_000 : race.grade === 'G1' ? 195_000 : race.grade === 'G2' ? 92_000 : 38_000) *
      (0.7 + (starPowerScore / 100) * 0.6)
  );

  return {
    raceId: race.id,
    raceName: race.name,
    grade: race.grade,
    discipline: race.discipline,
    racecourseId: race.racecourseId,
    fieldSize,
    going: course.currentGoing,
    weather: course.weatherForecast,
    starPowerScore,
    estimatedHandle,
    takeoutRate,
    takeoutRevenue,
    purseContribution,
    trackShare,
    leagueShare,
    simulcastBonus,
  };
}

/**
 * Computes weekly amortized maintenance expense for a racecourse, factoring in
 * surface-condition wear and whether the course's discipline is currently sanctioned.
 */
export function calculateTrackMaintenanceCost(
  racecourse: Racecourse,
  activeDisciplines: Discipline[]
): number {
  if (racecourse.isLicensed === false) {
    return 0;
  }
  const isActive = activeDisciplines.includes(racecourse.discipline);
  const baseWeekly = racecourse.maintenanceBudget / WEEKS_PER_SEASON;
  const activeFactor = isActive ? 1.0 : 0.42;
  const conditionFactor = GOING_MAINTENANCE_SURCHARGE[racecourse.currentGoing];
  return roundCurrency(baseWeekly * activeFactor * conditionFactor);
}

/**
 * Computes weekly television and international simulcast broadcast revenue.
 */
export function calculateSimulcastRevenue(
  weekRaces: ScheduledRace[],
  racecoursesById: Map<string, Racecourse>,
  publicTrust: number,
  horseWelfareRating: number,
  averageStarPower: number,
  broadcastPartners?: BroadcastPartner[],
  postTimeSlots?: PostTimeSlot[]
): number {
  // Baseline syndication rights amortized from contracted media partners when present.
  const partnerRightsWeekly =
    broadcastPartners && broadcastPartners.length > 0
      ? broadcastPartners.reduce(
          (sum, p) => sum + (p.annualRightsFee / WEEKS_PER_SEASON) * (0.4 + p.simulcastShare * 0.6),
          0
        ) * 0.35
      : 185_000;
  const slotByRace = new Map((postTimeSlots ?? []).map((s) => [s.raceId, s]));
  let marqueeBonus = 0;

  for (const race of weekRaces) {
    const course = racecoursesById.get(race.racecourseId);
    const prestigeFactor = course ? 0.75 + course.prestige * 0.1 : 1.0;
    const gradeBase =
      race.grade === 'G1'
        ? 260_000
        : race.grade === 'G2'
          ? 125_000
          : race.grade === 'G3'
            ? 70_000
            : race.grade === 'LISTED'
              ? 42_000
              : 18_000;
    const tripleCrownBoost = race.isTripleCrownLeg ? 2.15 : 1.0;
    const slotRating = slotByRace.get(race.id)?.ratingMultiplier ?? 1.0;
    marqueeBonus += gradeBase * prestigeFactor * tripleCrownBoost * slotRating;
  }

  const brandHealth =
    0.55 +
    (clamp(publicTrust, 0, 100) / 100) * 0.25 +
    (clamp(horseWelfareRating, 0, 100) / 100) * 0.2 +
    (clamp(averageStarPower, 0, 100) / 100) * 0.15;

  return roundCurrency((partnerRightsWeekly + marqueeBonus) * brandHealth);
}

/**
 * Runs the complete weekly financial ledger model across all active venues and scheduled stakes.
 */
export function calculateWeeklyFinancialReport(input: WeeklyEconomyInput): WeeklyFinancialReport {
  const horsesById = new Map(input.horses.map((h) => [h.id, h]));
  const humansById = new Map(input.humans.map((a) => [a.id, a]));
  const racecoursesById = new Map(input.racecourses.map((c) => [c.id, c]));
  const activeSet = new Set(input.activeDisciplines);

  const sanctionedRaces = input.weekRaces.filter((r) => activeSet.has(r.discipline));
  const capHandleMultiplier = input.wageringCaps
    ? computeCapHandleMultiplier(input.wageringCaps)
    : 1.0;
  const policyMods = computeAggregateRulebookModifiers(input.rulebookPolicies);
  const raceBreakdowns: RaceHandleBreakdown[] = [];

  for (const race of sanctionedRaces) {
    const course = racecoursesById.get(race.racecourseId);
    if (!course) continue;
    raceBreakdowns.push(
      calculateRaceHandleBreakdown(
        race,
        course,
        horsesById,
        humansById,
        input.publicTrust,
        input.customBaseTakeoutRate,
        capHandleMultiplier,
        policyMods.handleMultiplier,
        policyMods.takeoutShift
      )
    );
  }

  const totalHandle = raceBreakdowns.reduce((sum, r) => sum + r.estimatedHandle, 0);
  const totalTakeoutRevenue = raceBreakdowns.reduce((sum, r) => sum + r.takeoutRevenue, 0);
  const purseContributionsPaid = raceBreakdowns.reduce((sum, r) => sum + r.purseContribution, 0);
  const trackRetainedRevenue = raceBreakdowns.reduce((sum, r) => sum + r.trackShare, 0);
  const leagueCommissionRevenue = raceBreakdowns.reduce((sum, r) => sum + r.leagueShare, 0);

  const effectiveTakeoutRate =
    totalHandle > 0 ? Math.round((totalTakeoutRevenue / totalHandle) * 1000) / 1000 : 0;

  const avgStarPower =
    raceBreakdowns.length > 0
      ? raceBreakdowns.reduce((sum, r) => sum + r.starPowerScore, 0) / raceBreakdowns.length
      : 52;

  const simulcastRevenue = calculateSimulcastRevenue(
    sanctionedRaces,
    racecoursesById,
    input.publicTrust,
    input.horseWelfareRating,
    avgStarPower,
    input.broadcastPartners,
    input.postTimeSlots
  );

  const trackMaintenanceCost = input.racecourses.reduce((sum, course) => {
    const mods = getCourseCapitalModifiers(course.id, input.capitalProjects);
    return (
      sum +
      roundCurrency(
        calculateTrackMaintenanceCost(course, input.activeDisciplines) *
          mods.maintenanceMultiplier
      )
    );
  }, 0);

  const capitalConstructionCost = roundCurrency(
    computeWeeklyCapitalDrawUsd(input.capitalProjects)
  );

  const activeDisciplineOverhead = input.activeDisciplines.length * 16_500;
  const regulatoryOperatingCost = roundCurrency(
    (BASE_REGULATORY_WEEKLY_COST + activeDisciplineOverhead) *
      policyMods.regulatoryCostMultiplier
  );

  const salesCommissionRevenue = Math.max(
    0,
    roundCurrency(
      typeof input.auctionCommissionRevenue === 'number' && Number.isFinite(input.auctionCommissionRevenue)
        ? input.auctionCommissionRevenue
        : 0
    )
  );
  const exoticMetrics = computeExoticPoolMetrics(totalHandle, input.exoticPools);
  const exoticTotalHandle = roundCurrency(exoticMetrics.exoticTotalHandle);
  const exoticTakeoutRevenue = roundCurrency(exoticMetrics.exoticTakeoutRevenue);
  const exoticLeagueCommission = roundCurrency(exoticTakeoutRevenue * DEFAULT_TAKEOUT_POLICY.leagueAdminPct);

  const hospitalityResult = computeWeeklyHospitalityRevenue({
    weekRaces: sanctionedRaces,
    racecourses: input.racecourses,
    venueHospitality: input.venueHospitality,
    marqueeSponsors: input.marqueeSponsors,
    week: input.week,
    exoticPools: input.exoticPools,
    weatherFronts: input.weatherFronts,
    publicTrust: input.publicTrust,
  });
  const hospitalityRevenueUsd = hospitalityResult.gateAndHospitalityRevenueUsd;
  const sponsorRevenueUsd = hospitalityResult.sponsorRevenueUsd;
  // League collects 25% of on-track hospitality/gate margin plus marquee sponsor fees.
  const hospitalityLeagueShare = roundCurrency(hospitalityRevenueUsd * 0.25);

  const toteBookie = computeToteBookieSplit({
    seasonYear: input.seasonYear,
    week: input.week,
    grossPariMutuelHandleUsd: totalHandle,
    fixedOddsOperators: input.fixedOddsOperators,
    takeoutRate: effectiveTakeoutRate || DEFAULT_TAKEOUT_POLICY.baseTakeoutRate,
  });
  const sourceMarketFeesRevenueUsd = toteBookie.sourceMarketFeesCollectedUsd;
  // League retains 48% of source-market fee receipts (52% supports purses).
  const fixedOddsLeagueShare = roundCurrency(sourceMarketFeesRevenueUsd * 0.48);
  const namingRightsRevenueUsd = computeWeeklyNamingRightsRevenue(input.namingAssets);

  const aftercareContributionCost = roundCurrency(
    computeWeeklyAftercareTakeoutContribution(
      totalTakeoutRevenue + exoticTakeoutRevenue,
      input.aftercareEndowment
    )
  );
  const leagueTotalInflow =
    leagueCommissionRevenue +
    simulcastRevenue +
    salesCommissionRevenue +
    exoticLeagueCommission +
    hospitalityLeagueShare +
    sponsorRevenueUsd +
    fixedOddsLeagueShare +
    namingRightsRevenueUsd;
  const scheduledMaintenanceCost = roundCurrency(
    getDueMaintenanceCostUsd(input.maintenanceLog, input.seasonYear, input.week)
  );
  const annualAffiliationFeesCost = roundCurrency(
    input.racecourses.reduce((sum, c) => {
      if (c.isLicensed === false) return sum;
      const annualFee =
        typeof c.annualAffiliationFeeUsd === 'number' && Number.isFinite(c.annualAffiliationFeeUsd)
          ? Math.max(0, c.annualAffiliationFeeUsd)
          : 0;
      return sum + annualFee / WEEKS_PER_SEASON;
    }, 0)
  );

  const leagueTotalOutflow =
    trackMaintenanceCost * 0.32 +
    scheduledMaintenanceCost +
    annualAffiliationFeesCost +
    regulatoryOperatingCost +
    capitalConstructionCost +
    aftercareContributionCost;
  const netCashflow = roundCurrency(leagueTotalInflow - leagueTotalOutflow);

  const summaryNotes: string[] = [];
  if (sanctionedRaces.length === 0) {
    summaryNotes.push('No graded stakes scheduled; baseline syndication rights collected.');
  } else {
    summaryNotes.push(
      `${sanctionedRaces.length} sanctioned race(s) drew ${formatUsdCompact(totalHandle)} estimated handle.`
    );
  }
  if (namingRightsRevenueUsd > 0) {
    summaryNotes.push(
      `Naming-rights title partners contributed ${formatUsdCompact(namingRightsRevenueUsd)} this week.`
    );
  }
  if (sourceMarketFeesRevenueUsd > 0) {
    summaryNotes.push(
      `Fixed-odds books paid ${formatUsdCompact(sourceMarketFeesRevenueUsd)} source-market fees (net purse delta ${formatUsdCompact(toteBookie.netPurseFundingDeltaUsd)}).`
    );
  }
  if (exoticTotalHandle > 0) {
    summaryNotes.push(
      `Exotic pools added ${formatUsdCompact(exoticTotalHandle)} handle (Pick 6 boost ${exoticMetrics.pick6CarryoverBoost.toFixed(2)}×).`
    );
  }
  if (hospitalityRevenueUsd > 0) {
    summaryNotes.push(
      `On-track gate & F&B generated ${formatUsdCompact(hospitalityRevenueUsd)} (${formatUsdCompact(hospitalityLeagueShare)} league share).`
    );
  }
  if (sponsorRevenueUsd > 0) {
    summaryNotes.push(
      `Marquee sponsor title fees credited ${formatUsdCompact(sponsorRevenueUsd)}.`
    );
  }
  if (salesCommissionRevenue > 0) {
    summaryNotes.push(`Sales Ring commission credited ${formatUsdCompact(salesCommissionRevenue)}.`);
  }
  if (capitalConstructionCost > 0) {
    summaryNotes.push(
      `Staged capital works draw deducted ${formatUsdCompact(capitalConstructionCost)}.`
    );
  }
  if (aftercareContributionCost > 0) {
    summaryNotes.push(
      `Aftercare endowment funded ${formatUsdCompact(aftercareContributionCost)} from takeout.`
    );
  }
  if (scheduledMaintenanceCost > 0) {
    summaryNotes.push(
      `Scheduled track maintenance works deducted ${formatUsdCompact(scheduledMaintenanceCost)}.`
    );
  }
  if (annualAffiliationFeesCost > 0) {
    summaryNotes.push(
      `Amortized licensed-course affiliation fees: ${formatUsdCompact(annualAffiliationFeesCost)}.`
    );
  }

  if (sanctionedRaces.some((r) => r.isTripleCrownLeg)) {
    summaryNotes.push('Triple Crown leg boosted national simulcast and handle volume.');
  }

  const heavyTracks = input.racecourses.filter(
    (c) => c.currentGoing === 'HEAVY' || c.currentGoing === 'MUDDY' || c.currentGoing === 'SLOPPY'
  );
  if (heavyTracks.length > 0) {
    summaryNotes.push(
      `Wet-track surcharge active across ${heavyTracks.length} venue(s), increasing upkeep.`
    );
  }

  return {
    seasonYear: input.seasonYear,
    week: input.week,
    totalHandle,
    effectiveTakeoutRate,
    totalTakeoutRevenue,
    purseContributionsPaid,
    trackRetainedRevenue,
    leagueCommissionRevenue,
    simulcastRevenue,
    salesCommissionRevenue,
    exoticTotalHandle,
    exoticTakeoutRevenue,
    hospitalityRevenueUsd,
    sponsorRevenueUsd,
    hospitalitySnapshots: hospitalityResult.snapshots,
    sourceMarketFeesRevenueUsd,
    toteBookieSnapshot: toteBookie.snapshot,
    namingRightsRevenueUsd,
    trackMaintenanceCost,
    scheduledMaintenanceCost,
    annualAffiliationFeesCost,
    capitalConstructionCost,
    aftercareContributionCost,
    regulatoryOperatingCost,
    netCashflow,
    raceBreakdowns,
    summaryNotes,
  };
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatUsdCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}k`;
  return `${sign}$${Math.round(abs)}`;
}
