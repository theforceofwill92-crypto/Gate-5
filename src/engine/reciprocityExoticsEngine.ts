/**
 * Turf & Track Commissioner — Licensing Reciprocity & Exotic Pool Engine
 * Pure TypeScript logic driving:
 *   1. Bilateral 5x5 ReciprocityTreaty matrix across all TravelRegion zones,
 *      CrossBorderLicenseRequest creation when actors ride/train abroad,
 *      and Commissioner rulings on mutual suspension bans vs temporary stays.
 *   2. Exotic pool takeout elasticity modeling (lowering takeout grows recurring
 *      handle; hiking boosts yield per dollar while eroding churn) and rolling
 *      PICK_6_JACKPOT carryovers with mandatory payout week resets.
 */

import type { TravelRegion } from '../types/expansion';
import type {
  CarryoverSnapshot,
  CrossBorderLicenseRequest,
  ExoticPoolConfig,
  ExoticPoolType,
  LicenseRequestStatus,
  ReciprocityTreaty,
  TreatyStatus,
} from '../types/reciprocityAndExotics';
import type { HumanActor, Racecourse, ScheduledRace } from '../types/racing';

export const RECIPROCITY_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

export const TREATY_STATUS_LABELS: Record<TreatyStatus, string> = {
  FULL_RECIPROCITY: 'Full',
  PROVISIONAL: 'Provisional',
  SUSPENDED: 'Suspended',
};

export const LICENSE_STATUS_LABELS: Record<LicenseRequestStatus, string> = {
  PENDING: 'Pending Review',
  APPROVED: 'Approved',
  DENIED_RECIPROCITY: 'Reciprocal Ban Enforced',
  TEMPORARY_STAY: 'Temporary Stay',
};

export const EXOTIC_POOL_LABELS: Record<ExoticPoolType, string> = {
  EXACTA: 'Exacta',
  TRIFECTA: 'Trifecta',
  SUPERFECTA: 'Superfecta',
  DAILY_DOUBLE: 'Daily Double',
  PICK_4: 'Pick 4',
  PICK_6_JACKPOT: 'Pick 6 Jackpot',
};

const POOL_SHARE_WEIGHT: Record<ExoticPoolType, number> = {
  EXACTA: 0.24,
  TRIFECTA: 0.2,
  SUPERFECTA: 0.11,
  DAILY_DOUBLE: 0.12,
  PICK_4: 0.18,
  PICK_6_JACKPOT: 0.15,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Seeds bilateral reciprocity treaties across all 5 TravelRegion zones (20 directed pairs). */
export function createStarterReciprocityTreaties(): ReciprocityTreaty[] {
  const treaties: ReciprocityTreaty[] = [];
  for (const origin of RECIPROCITY_REGIONS) {
    for (const host of RECIPROCITY_REGIONS) {
      if (origin === host) continue;
      const isFlagshipPair =
        (origin === 'NORTH_AMERICA' && host === 'EUROPE') ||
        (origin === 'EUROPE' && host === 'NORTH_AMERICA') ||
        (origin === 'EUROPE' && host === 'MIDDLE_EAST') ||
        (origin === 'MIDDLE_EAST' && host === 'EUROPE') ||
        (origin === 'JAPAN' && host === 'AUSTRALIA') ||
        (origin === 'AUSTRALIA' && host === 'JAPAN');
      treaties.push({
        id: `trt_${origin.toLowerCase()}_${host.toLowerCase()}`,
        originRegion: origin,
        hostRegion: host,
        mutualBanEnforcement: isFlagshipPair || origin !== 'MIDDLE_EAST',
        guestPermitFeeUsd: isFlagshipPair ? 2_500 : 4_200,
        stewardExchangeActive: isFlagshipPair,
        status: isFlagshipPair ? 'FULL_RECIPROCITY' : 'PROVISIONAL',
      });
    }
  }
  return treaties;
}

/** Seeds all 6 default exotic pool configurations including PICK_6_JACKPOT carryover. */
export function createStarterExoticPools(): ExoticPoolConfig[] {
  return [
    {
      poolType: 'EXACTA',
      takeoutRate: 0.18,
      baseBetUsd: 2,
      jackpotSharePct: 0,
      carryoverPoolUsd: 0,
      consecutiveCarryoverWeeks: 0,
      mandatoryPayoutWeek: null,
    },
    {
      poolType: 'TRIFECTA',
      takeoutRate: 0.21,
      baseBetUsd: 1,
      jackpotSharePct: 0,
      carryoverPoolUsd: 0,
      consecutiveCarryoverWeeks: 0,
      mandatoryPayoutWeek: null,
    },
    {
      poolType: 'SUPERFECTA',
      takeoutRate: 0.23,
      baseBetUsd: 0.5,
      jackpotSharePct: 0,
      carryoverPoolUsd: 0,
      consecutiveCarryoverWeeks: 0,
      mandatoryPayoutWeek: null,
    },
    {
      poolType: 'DAILY_DOUBLE',
      takeoutRate: 0.18,
      baseBetUsd: 2,
      jackpotSharePct: 0,
      carryoverPoolUsd: 0,
      consecutiveCarryoverWeeks: 0,
      mandatoryPayoutWeek: null,
    },
    {
      poolType: 'PICK_4',
      takeoutRate: 0.19,
      baseBetUsd: 1,
      jackpotSharePct: 0,
      carryoverPoolUsd: 0,
      consecutiveCarryoverWeeks: 0,
      mandatoryPayoutWeek: null,
    },
    {
      poolType: 'PICK_6_JACKPOT',
      takeoutRate: 0.2,
      baseBetUsd: 0.5,
      jackpotSharePct: 0.2,
      carryoverPoolUsd: 420_000,
      consecutiveCarryoverWeeks: 3,
      mandatoryPayoutWeek: 24,
    },
  ];
}

/** Seeds initial pending cross-border permit requests (including one flagged suspension case). */
export function createStarterLicenseRequests(
  humans: HumanActor[],
  schedule: ScheduledRace[],
  racecourses: Racecourse[]
): CrossBorderLicenseRequest[] {
  const riders = humans.filter((h) => h.role === 'JOCKEY' || h.role === 'DRIVER');
  if (riders.length === 0 || schedule.length === 0 || racecourses.length === 0) return [];
  const firstRace = schedule.find((r) => r.grade === 'G1') ?? schedule[0];
  const course = racecourses.find((c) => c.id === firstRace.racecourseId) ?? racecourses[0];
  const targetRegion = course.homeRegion;
  const originRegion: TravelRegion = targetRegion === 'EUROPE' ? 'NORTH_AMERICA' : 'EUROPE';
  const requests: CrossBorderLicenseRequest[] = [
    {
      id: `lic_starter_1_${firstRace.id}`,
      actorId: riders[0].id,
      originRegion,
      targetRegion,
      targetRaceId: firstRace.id,
      requestedWeek: firstRace.week,
      activeSuspensionDays: 14,
      stewardReferralScore: 68,
      status: 'PENDING',
    },
  ];
  if (riders.length > 1) {
    requests.push({
      id: `lic_starter_2_${firstRace.id}`,
      actorId: riders[1].id,
      originRegion: targetRegion === 'JAPAN' ? 'AUSTRALIA' : 'JAPAN',
      targetRegion,
      targetRaceId: firstRace.id,
      requestedWeek: firstRace.week,
      activeSuspensionDays: 0,
      stewardReferralScore: 91,
      status: 'PENDING',
    });
  }
  return requests;
}

/** Builds a CrossBorderLicenseRequest when a rider/driver/trainer is booked abroad. */
export function createCrossBorderRequest(params: {
  actor: HumanActor;
  originRegion: TravelRegion;
  targetRegion: TravelRegion;
  targetRaceId: string;
  requestedWeek: number;
}): CrossBorderLicenseRequest | null {
  const { actor, originRegion, targetRegion, targetRaceId, requestedWeek } = params;
  if (originRegion === targetRegion) return null;
  const activeSuspensionDays = Math.max(0, actor.suspensionWeeks * 7);
  const referral = Math.round(clamp(actor.skill - actor.suspensionWeeks * 8 + 8, 25, 98));
  return {
    id: `lic_${actor.id}_${targetRaceId}_w${requestedWeek}`,
    actorId: actor.id,
    originRegion,
    targetRegion,
    targetRaceId,
    requestedWeek,
    activeSuspensionDays,
    stewardReferralScore: referral,
    status: activeSuspensionDays > 0 ? 'PENDING' : 'APPROVED',
  };
}

/** Evaluates Commissioner ruling on a cross-border guest license request. */
export function ruleOnLicenseRequest(params: {
  request: CrossBorderLicenseRequest;
  treaties: ReciprocityTreaty[];
  action: 'APPROVE' | 'ENFORCE_BAN' | 'TEMPORARY_STAY' | 'SUSPEND_TREATY';
}): {
  updatedRequest: CrossBorderLicenseRequest;
  updatedTreaties: ReciprocityTreaty[];
  trustDelta: number;
  feeCollectedUsd: number;
  headline: string;
  note: string;
} {
  const { request, treaties, action } = params;
  const treaty = treaties.find(
    (t) => t.originRegion === request.originRegion && t.hostRegion === request.targetRegion
  );
  const permitFee = treaty?.guestPermitFeeUsd ?? 2_500;

  if (action === 'ENFORCE_BAN') {
    return {
      updatedRequest: { ...request, status: 'DENIED_RECIPROCITY' },
      updatedTreaties: treaties,
      trustDelta: request.activeSuspensionDays > 0 ? 3 : -1,
      feeCollectedUsd: 0,
      headline: 'Reciprocal Suspension Enforced',
      note: `Honored ${request.originRegion.replace('_', ' ')} disciplinary suspension (${request.activeSuspensionDays}d); elevated integrity standing.`,
    };
  }
  if (action === 'TEMPORARY_STAY') {
    return {
      updatedRequest: { ...request, status: 'TEMPORARY_STAY' },
      updatedTreaties: treaties,
      trustDelta: request.activeSuspensionDays > 0 ? -3 : 0,
      feeCollectedUsd: permitFee,
      headline: 'Temporary Stay Granted Pending Appeal',
      note: `Mount cleared to compete while appeal proceeds; media analysts flagged reciprocity risk.`,
    };
  }
  if (action === 'SUSPEND_TREATY') {
    return {
      updatedRequest: { ...request, status: 'DENIED_RECIPROCITY' },
      updatedTreaties: treaties.map((t) =>
        t.originRegion === request.originRegion && t.hostRegion === request.targetRegion
          ? { ...t, status: 'SUSPENDED', mutualBanEnforcement: false }
          : t
      ),
      trustDelta: -2,
      feeCollectedUsd: 0,
      headline: `Bilateral Treaty Suspended (${request.originRegion.replace('_', ' ')} → ${request.targetRegion.replace('_', ' ')})`,
      note: `Reciprocity suspended between jurisdictions until steward protocols align.`,
    };
  }

  return {
    updatedRequest: { ...request, status: 'APPROVED' },
    updatedTreaties: treaties,
    trustDelta: 1,
    feeCollectedUsd: permitFee,
    headline: 'Guest License Approved',
    note: `Issued cross-border permit for Week ${request.requestedWeek} (${permitFee} USD fee).`,
  };
}

/**
 * Computes blended exotic pool handle & takeout elasticity multiplier.
 * Lowering takeoutRate boosts recurring volume; hiking it erodes player churn.
 */
export function computeExoticPoolMetrics(
  baseTotalHandle: number,
  exoticPools?: ExoticPoolConfig[]
): {
  exoticHandleMultiplier: number;
  exoticTotalHandle: number;
  exoticTakeoutRevenue: number;
  pick6CarryoverBoost: number;
} {
  if (!exoticPools || exoticPools.length === 0 || baseTotalHandle <= 0) {
    return {
      exoticHandleMultiplier: 1.0,
      exoticTotalHandle: 0,
      exoticTakeoutRevenue: 0,
      pick6CarryoverBoost: 1.0,
    };
  }

  let exoticTotalHandle = 0;
  let exoticTakeoutRevenue = 0;
  let pick6CarryoverBoost = 1.0;

  for (const pool of exoticPools) {
    const share = POOL_SHARE_WEIGHT[pool.poolType];
    // Takeout elasticity centered around 0.195 benchmark.
    const elasticity = clamp(1 + (0.195 - pool.takeoutRate) * 2.6, 0.72, 1.32);
    let poolBoost = 1.0;
    if (pool.poolType === 'PICK_6_JACKPOT' && pool.carryoverPoolUsd > 0) {
      poolBoost = clamp(1 + (pool.carryoverPoolUsd / 1_000_000) * 0.42, 1.0, 1.85);
      pick6CarryoverBoost = round2(poolBoost);
    }
    const poolHandle = Math.round(baseTotalHandle * 0.55 * share * elasticity * poolBoost);
    exoticTotalHandle += poolHandle;
    exoticTakeoutRevenue += Math.round(poolHandle * pool.takeoutRate);
  }

  const avgElasticity =
    exoticPools.reduce((sum, p) => sum + clamp(1 + (0.195 - p.takeoutRate) * 2.6, 0.72, 1.32), 0) /
    exoticPools.length;

  return {
    exoticHandleMultiplier: round2(clamp(avgElasticity * (0.94 + pick6CarryoverBoost * 0.06), 0.78, 1.45)),
    exoticTotalHandle,
    exoticTakeoutRevenue,
    pick6CarryoverBoost,
  };
}

/**
 * Advances weekly PICK_6_JACKPOT carryover balance and mandatory payout distributions,
 * returning updated pool configs and a CarryoverSnapshot ledger record.
 */
export function processWeeklyExoticCarryover(params: {
  exoticPools: ExoticPoolConfig[];
  seasonYear: number;
  week: number;
  racecourseId: string;
  totalHandle: number;
  seed?: number;
}): {
  exoticPools: ExoticPoolConfig[];
  snapshot: CarryoverSnapshot | null;
  note: string | null;
} {
  const { exoticPools, seasonYear, week, racecourseId, totalHandle, seed = seasonYear * 31 + week * 17 } = params;
  const pick6 = exoticPools.find((p) => p.poolType === 'PICK_6_JACKPOT');
  if (!pick6 || totalHandle <= 0) {
    return { exoticPools, snapshot: null, note: null };
  }

  const pick6Handle = Math.round(totalHandle * 0.55 * POOL_SHARE_WEIGHT.PICK_6_JACKPOT);
  const netPoolAdded = Math.round(pick6Handle * (1 - pick6.takeoutRate));
  const jackpotSlice = Math.round(netPoolAdded * clamp(pick6.jackpotSharePct, 0, 0.4));
  const isMandatory =
    pick6.mandatoryPayoutWeek !== null && week === pick6.mandatoryPayoutWeek;

  // Deterministic check for a single unique winning ticket when not mandatory.
  const hitRoll = Math.abs(Math.sin(seed * 12.9898)) % 1;
  const uniqueHit = !isMandatory && hitRoll > 0.84;

  const before = pick6.carryoverPoolUsd;
  const after = isMandatory || uniqueHit ? 0 : before + jackpotSlice;
  const nextConsecutive = after === 0 ? 0 : pick6.consecutiveCarryoverWeeks + 1;

  const snapshot: CarryoverSnapshot = {
    id: `cry_${seasonYear}_w${week}`,
    seasonYear,
    week,
    racecourseId,
    poolType: 'PICK_6_JACKPOT',
    carryoverBeforeUsd: before,
    newHandleAddedUsd: pick6Handle,
    carryoverAfterUsd: after,
    wasMandatoryPayout: isMandatory,
    uniqueTicketsHit: isMandatory ? Math.max(4, Math.round(pick6Handle / 45_000)) : uniqueHit ? 1 : 0,
  };

  const updatedPools = exoticPools.map((p) =>
    p.poolType === 'PICK_6_JACKPOT'
      ? {
          ...p,
          carryoverPoolUsd: after,
          consecutiveCarryoverWeeks: nextConsecutive,
          mandatoryPayoutWeek: isMandatory ? null : p.mandatoryPayoutWeek,
        }
      : p
  );

  const note = isMandatory
    ? `Mandatory Pick 6 Jackpot distributed ${before + jackpotSlice} USD across ${snapshot.uniqueTicketsHit} winning ticket(s).`
    : uniqueHit
      ? `Single unique Pick 6 ticket swept the ${before + jackpotSlice} USD jackpot!`
      : `Pick 6 Jackpot carried over to ${after} USD (${nextConsecutive} straight week(s)).`;

  return { exoticPools: updatedPools, snapshot, note };
}
