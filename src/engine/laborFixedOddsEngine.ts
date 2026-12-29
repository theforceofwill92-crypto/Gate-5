/**
 * Turf & Track Commissioner — Backstretch Labor & Fixed-Odds Bookmaker Engine
 * Pure TypeScript logic driving:
 *   1. 20 regional BackstretchGuildState bargaining units (5 regions x 4 roles),
 *      weekly morale/strike-risk drift from wages, dormitories, heavy cards, and
 *      weather-front recovery shifts, plus Commissioner bargaining actions.
 *   2. Gate-break variance & post-parade turnaround penalties for raceSimulator.ts
 *      when OUTRIDERS_AND_GATE_CREW or other regional units enter slowdown/strike.
 *   3. 6 licensed FixedOddsOperator books, tote-vs-bookie substitution modeling,
 *      source-market fee receipts routed to treasury & purses, and integrity-feed
 *      compliance gating.
 */

import type { TravelRegion } from '../types/expansion';
import type { RegionalWeatherFront } from '../types/filmRoomAndWeather';
import type {
  BackstretchGuildRole,
  FixedOddsOperator,
  LaborGuildState,
  LaborGuildStatus,
  ToteBookieSplitSnapshot,
} from '../types/laborAndFixedOdds';
import type { ScheduledRace } from '../types/racing';

export const LABOR_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

export const GUILD_ROLES: BackstretchGuildRole[] = [
  'GROOMS_AND_HOTWALKERS',
  'EXERCISE_RIDERS',
  'OUTRIDERS_AND_GATE_CREW',
  'FARRIERS_AND_TRACK_CREW',
];

export const GUILD_ROLE_LABELS: Record<BackstretchGuildRole, string> = {
  GROOMS_AND_HOTWALKERS: 'Grooms & Hotwalkers',
  EXERCISE_RIDERS: 'Exercise Riders',
  OUTRIDERS_AND_GATE_CREW: 'Outriders & Gate Crew',
  FARRIERS_AND_TRACK_CREW: 'Farriers & Track Crew',
};

export const GUILD_STATUS_LABELS: Record<LaborGuildStatus, string> = {
  HARMONY: 'Harmony',
  WORK_TO_RULE: 'Work-to-Rule',
  STRIKE_NOTICE: 'Strike Notice',
  ACTIVE_STOPPAGE: 'Active Stoppage',
};

export const LABOR_REGION_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function resolveGuildStatus(morale: number, strikeRiskPct: number): LaborGuildStatus {
  if (strikeRiskPct >= 82 || morale <= 24) return 'ACTIVE_STOPPAGE';
  if (strikeRiskPct >= 62 || morale <= 40) return 'STRIKE_NOTICE';
  if (strikeRiskPct >= 40 || morale <= 56) return 'WORK_TO_RULE';
  return 'HARMONY';
}

/** Seeds all 20 regional BackstretchGuildState units (5 regions x 4 roles). */
export function createStarterLaborGuilds(seasonYear: number): LaborGuildState[] {
  const guilds: LaborGuildState[] = [];
  LABOR_REGIONS.forEach((region, rIdx) => {
    GUILD_ROLES.forEach((role, gIdx) => {
      const baseMembers =
        role === 'GROOMS_AND_HOTWALKERS'
          ? 640
          : role === 'EXERCISE_RIDERS'
            ? 240
            : role === 'OUTRIDERS_AND_GATE_CREW'
              ? 125
              : 180;
      const hourlyWageIndex = Math.round(clamp(94 + (rIdx === 2 ? 12 : rIdx === 3 ? 9 : rIdx === 1 ? 5 : 0) - gIdx * 2, 84, 128));
      const dormitoryQualityScore = Math.round(clamp(62 + (rIdx === 2 ? 18 : rIdx === 3 ? 10 : rIdx === 4 ? 14 : -4) - (gIdx === 0 ? 10 : 0), 38, 92));
      const morale = Math.round(clamp(dormitoryQualityScore * 0.5 + hourlyWageIndex * 0.34, 42, 92));
      const strikeRiskPct = Math.round(clamp(100 - morale - 6, 6, 52));
      guilds.push({
        id: `gld_${region.toLowerCase()}_${role.toLowerCase()}`,
        region,
        role,
        memberCount: baseMembers + rIdx * 35,
        hourlyWageIndex,
        dormitoryQualityScore,
        morale,
        strikeRiskPct,
        cbaExpiresSeasonYear: seasonYear + 1 + ((rIdx + gIdx) % 3),
        status: resolveGuildStatus(morale, strikeRiskPct),
      });
    });
  });
  return guilds;
}

/** Seeds 6 licensed global FixedOddsOperator bookmakers. */
export function createStarterFixedOddsOperators(): FixedOddsOperator[] {
  return [
    {
      id: 'bk_albion',
      operatorName: 'Albion Turf Exchange',
      region: 'EUROPE',
      licenseStatus: 'ACTIVE',
      sourceMarketFeePct: 0.085,
      minimumBetLiabilityUsd: 500,
      integrityFeedSubscribed: true,
      quarterlyTurnoverUsd: 118_000_000,
      toteCannibalizationPct: 0.14,
    },
    {
      id: 'bk_bluegrass',
      operatorName: 'Bluegrass Fixed Sports',
      region: 'NORTH_AMERICA',
      licenseStatus: 'ACTIVE',
      sourceMarketFeePct: 0.07,
      minimumBetLiabilityUsd: 250,
      integrityFeedSubscribed: true,
      quarterlyTurnoverUsd: 92_000_000,
      toteCannibalizationPct: 0.11,
    },
    {
      id: 'bk_southern',
      operatorName: 'Southern Cross Book',
      region: 'AUSTRALIA',
      licenseStatus: 'ACTIVE',
      sourceMarketFeePct: 0.105,
      minimumBetLiabilityUsd: 500,
      integrityFeedSubscribed: true,
      quarterlyTurnoverUsd: 145_000_000,
      toteCannibalizationPct: 0.18,
    },
    {
      id: 'bk_kanto',
      operatorName: 'Kanto Fair Odds Corp',
      region: 'JAPAN',
      licenseStatus: 'PROBATION',
      sourceMarketFeePct: 0.095,
      minimumBetLiabilityUsd: 350,
      integrityFeedSubscribed: false,
      quarterlyTurnoverUsd: 78_000_000,
      toteCannibalizationPct: 0.09,
    },
    {
      id: 'bk_desert',
      operatorName: 'Desert Crescent Markets',
      region: 'MIDDLE_EAST',
      licenseStatus: 'ACTIVE',
      sourceMarketFeePct: 0.075,
      minimumBetLiabilityUsd: 1_000,
      integrityFeedSubscribed: true,
      quarterlyTurnoverUsd: 64_000_000,
      toteCannibalizationPct: 0.07,
    },
    {
      id: 'bk_offshore',
      operatorName: 'Apex Meridian Wagering',
      region: 'EUROPE',
      licenseStatus: 'PROBATION',
      sourceMarketFeePct: 0.055,
      minimumBetLiabilityUsd: 150,
      integrityFeedSubscribed: false,
      quarterlyTurnoverUsd: 56_000_000,
      toteCannibalizationPct: 0.16,
    },
  ];
}

/**
 * Advances weekly morale & strike-risk for all 20 guilds based on dormitory score,
 * wage parity, heavy race workload, and active weather-front recovery shifts.
 */
export function processLaborGuildsWeeklyTick(params: {
  laborGuilds: LaborGuildState[];
  weekRaces: ScheduledRace[];
  weatherFronts: RegionalWeatherFront[];
  week: number;
}): {
  updatedGuilds: LaborGuildState[];
  disruptedCount: number;
  alerts: { headline: string; body: string }[];
} {
  const { laborGuilds, weekRaces, weatherFronts, week } = params;
  const heavyCardLoad = weekRaces.length >= 6 ? 2 : weekRaces.length >= 4 ? 1 : 0;
  const stormRegions = new Set(
    weatherFronts
      .filter((f) => week >= f.startWeek && week < f.startWeek + f.durationWeeks)
      .map((f) => f.region)
  );
  const alerts: { headline: string; body: string }[] = [];
  let disruptedCount = 0;

  const updatedGuilds = laborGuilds.map((guild) => {
    const dormDrift = guild.dormitoryQualityScore < 55 ? -2 : guild.dormitoryQualityScore >= 78 ? 1 : 0;
    const wageDrift = guild.hourlyWageIndex < 94 ? -2 : guild.hourlyWageIndex >= 110 ? 1 : 0;
    const stormDrift = stormRegions.has(guild.region) ? -2 : 0;
    const workloadDrift = -heavyCardLoad;

    const morale = Math.round(clamp(guild.morale + dormDrift + wageDrift + stormDrift + workloadDrift, 12, 98));
    const riskShift =
      morale < 45 ? 4 : morale < 60 ? 2 : morale >= 78 ? -3 : -1;
    const strikeRiskPct = Math.round(clamp(guild.strikeRiskPct + riskShift, 4, 96));
    const status = resolveGuildStatus(morale, strikeRiskPct);

    if (status === 'WORK_TO_RULE' || status === 'STRIKE_NOTICE' || status === 'ACTIVE_STOPPAGE') {
      disruptedCount += 1;
    }
    if (guild.status !== status && (status === 'STRIKE_NOTICE' || status === 'ACTIVE_STOPPAGE')) {
      alerts.push({
        headline: `Labor Alert: ${LABOR_REGION_LABELS[guild.region]} ${GUILD_ROLE_LABELS[guild.role]}`,
        body: `Unit shifted to ${GUILD_STATUS_LABELS[status]} (Morale ${morale}/100 · Strike Risk ${strikeRiskPct}%).`,
      });
    }

    return { ...guild, morale, strikeRiskPct, status };
  });

  return { updatedGuilds, disruptedCount, alerts };
}

/** Computes gate-break variance and post-parade turnaround modifiers for raceSimulator.ts. */
export function getRegionLaborDisruptionModifiers(
  region: TravelRegion,
  laborGuilds?: LaborGuildState[]
): {
  gateVarianceMultiplier: number;
  turnaroundDelayMinutes: number;
  cardCapacityMultiplier: number;
  activeDisruptionLabel: string | null;
} {
  if (!laborGuilds || laborGuilds.length === 0) {
    return {
      gateVarianceMultiplier: 1.0,
      turnaroundDelayMinutes: 0,
      cardCapacityMultiplier: 1.0,
      activeDisruptionLabel: null,
    };
  }
  const regionGuilds = laborGuilds.filter((g) => g.region === region);
  const stoppage = regionGuilds.some((g) => g.status === 'ACTIVE_STOPPAGE');
  const notice = regionGuilds.some((g) => g.status === 'STRIKE_NOTICE');
  const workToRule = regionGuilds.some((g) => g.status === 'WORK_TO_RULE');

  if (stoppage) {
    return {
      gateVarianceMultiplier: 2.1,
      turnaroundDelayMinutes: 18,
      cardCapacityMultiplier: 0.72,
      activeDisruptionLabel: 'ACTIVE_STOPPAGE',
    };
  }
  if (notice) {
    return {
      gateVarianceMultiplier: 1.55,
      turnaroundDelayMinutes: 10,
      cardCapacityMultiplier: 0.85,
      activeDisruptionLabel: 'STRIKE_NOTICE',
    };
  }
  if (workToRule) {
    return {
      gateVarianceMultiplier: 1.3,
      turnaroundDelayMinutes: 6,
      cardCapacityMultiplier: 0.92,
      activeDisruptionLabel: 'WORK_TO_RULE',
    };
  }
  return {
    gateVarianceMultiplier: 1.0,
    turnaroundDelayMinutes: 0,
    cardCapacityMultiplier: 1.0,
    activeDisruptionLabel: null,
  };
}

/** Applies one of the 3 Commissioner guild bargaining actions. */
export function applyGuildBargainingAction(params: {
  guild: LaborGuildState;
  action: 'RENOVATE_DORMITORY' | 'RATIFY_WAGE_HEALTH' | 'COOLING_OFF_MEDIATION';
  seasonYear: number;
}): {
  updatedGuild: LaborGuildState;
  costUsd: number;
  trustDelta: number;
  welfareDelta: number;
  headline: string;
  body: string;
} {
  const { guild, action, seasonYear } = params;
  if (action === 'RENOVATE_DORMITORY') {
    const dorm = Math.round(clamp(guild.dormitoryQualityScore + 18, 0, 100));
    const morale = Math.round(clamp(guild.morale + 14, 0, 100));
    const strikeRiskPct = Math.round(clamp(guild.strikeRiskPct - 18, 0, 100));
    return {
      costUsd: 480_000,
      trustDelta: 1,
      welfareDelta: 2,
      updatedGuild: {
        ...guild,
        dormitoryQualityScore: dorm,
        morale,
        strikeRiskPct,
        status: resolveGuildStatus(morale, strikeRiskPct),
      },
      headline: `Dormitory Renovation Funded (${LABOR_REGION_LABELS[guild.region]})`,
      body: `${GUILD_ROLE_LABELS[guild.role]} housing raised to ${dorm}/100; strike risk dropped to ${strikeRiskPct}%.`,
    };
  }
  if (action === 'RATIFY_WAGE_HEALTH') {
    const wage = Math.round(clamp(guild.hourlyWageIndex + 12, 80, 140));
    const morale = Math.round(clamp(guild.morale + 20, 0, 100));
    const strikeRiskPct = Math.round(clamp(guild.strikeRiskPct - 26, 0, 100));
    return {
      costUsd: 620_000,
      trustDelta: 2,
      welfareDelta: 1,
      updatedGuild: {
        ...guild,
        hourlyWageIndex: wage,
        morale,
        strikeRiskPct,
        cbaExpiresSeasonYear: Math.max(guild.cbaExpiresSeasonYear, seasonYear + 3),
        status: resolveGuildStatus(morale, strikeRiskPct),
      },
      headline: `Wage & Health Package Ratified (${LABOR_REGION_LABELS[guild.region]})`,
      body: `${GUILD_ROLE_LABELS[guild.role]} wage index raised to ${wage} and CBA extended through ${Math.max(guild.cbaExpiresSeasonYear, seasonYear + 3)}.`,
    };
  }
  const morale = Math.round(clamp(guild.morale + 10, 0, 100));
  const strikeRiskPct = Math.round(clamp(guild.strikeRiskPct - 22, 0, 100));
  return {
    costUsd: 160_000,
    trustDelta: 1,
    welfareDelta: 0,
    updatedGuild: {
      ...guild,
      morale,
      strikeRiskPct,
      status: resolveGuildStatus(morale, strikeRiskPct),
    },
    headline: `Cooling-Off Mediation Invoked (${LABOR_REGION_LABELS[guild.region]})`,
    body: `Independent mediator engaged ${GUILD_ROLE_LABELS[guild.role]}; strike risk eased to ${strikeRiskPct}%.`,
  };
}

/**
 * Models substitution between pari-mutuel tote pools and licensed fixed-odds books.
 * Returns cannibalization multiplier, source-market fee receipts, and ToteBookieSplitSnapshot.
 */
export function computeToteBookieSplit(params: {
  seasonYear: number;
  week: number;
  grossPariMutuelHandleUsd: number;
  fixedOddsOperators?: FixedOddsOperator[];
  takeoutRate?: number;
}): {
  adjustedToteHandleUsd: number;
  toteDilutionFactor: number;
  fixedOddsTurnoverUsd: number;
  sourceMarketFeesCollectedUsd: number;
  netPurseFundingDeltaUsd: number;
  snapshot: ToteBookieSplitSnapshot | null;
} {
  const {
    seasonYear,
    week,
    grossPariMutuelHandleUsd,
    fixedOddsOperators,
    takeoutRate = 0.18,
  } = params;
  if (!fixedOddsOperators || fixedOddsOperators.length === 0 || grossPariMutuelHandleUsd <= 0) {
    return {
      adjustedToteHandleUsd: grossPariMutuelHandleUsd,
      toteDilutionFactor: 1.0,
      fixedOddsTurnoverUsd: 0,
      sourceMarketFeesCollectedUsd: 0,
      netPurseFundingDeltaUsd: 0,
      snapshot: null,
    };
  }

  const activeBooks = fixedOddsOperators.filter((op) => op.licenseStatus !== 'SUSPENDED');
  const totalCannibalization = clamp(
    activeBooks.reduce((sum, op) => sum + op.toteCannibalizationPct, 0) * 0.24,
    0,
    0.26
  );
  const toteDilutionFactor = round3(1 - totalCannibalization);
  const adjustedToteHandleUsd = Math.round(grossPariMutuelHandleUsd * toteDilutionFactor);
  const lostToteHandleUsd = Math.max(0, grossPariMutuelHandleUsd - adjustedToteHandleUsd);

  const weeklyBaseTurnover = activeBooks.reduce(
    (sum, op) => sum + op.quarterlyTurnoverUsd / 12,
    0
  );
  const fixedOddsTurnoverUsd = Math.round(weeklyBaseTurnover * 0.52);
  const sourceMarketFeesCollectedUsd = Math.round(
    activeBooks.reduce(
      (sum, op) => sum + (op.quarterlyTurnoverUsd / 12) * 0.52 * op.sourceMarketFeePct,
      0
    )
  );

  // Purse pool loses 48% of takeout on cannibalized tote handle, recovers 52% of source-market fees.
  const lostPurseFromTote = Math.round(lostToteHandleUsd * takeoutRate * 0.48);
  const recoveredPurseFromFees = Math.round(sourceMarketFeesCollectedUsd * 0.52);
  const netPurseFundingDeltaUsd = recoveredPurseFromFees - lostPurseFromTote;

  return {
    adjustedToteHandleUsd,
    toteDilutionFactor,
    fixedOddsTurnoverUsd,
    sourceMarketFeesCollectedUsd,
    netPurseFundingDeltaUsd,
    snapshot: {
      id: `tb_${seasonYear}_w${week}`,
      seasonYear,
      week,
      pariMutuelHandleUsd: adjustedToteHandleUsd,
      fixedOddsTurnoverUsd,
      sourceMarketFeesCollectedUsd,
      netPurseFundingDeltaUsd,
    },
  };
}
