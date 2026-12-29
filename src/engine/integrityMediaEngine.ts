/**
 * Turf & Track Commissioner — Pari-Mutuel Integrity & Broadcast Media Engine
 * Pure TypeScript logic for late-pool odds drift surveillance, CAW wagering cap
 * modeling, integrity rulings, competing broadcast rights contracts, and
 * cross-region Triple Crown / G1 post-time clash resolution.
 */

import type { VetInspectionRecord } from '../types/expansion';
import type {
  BroadcastPartner,
  IntegrityCase,
  IntegrityChargeType,
  IntegrityMediaWeeklySummary,
  IntegrityRulingOutcome,
  IntegrityRulingType,
  MediaActionOutcome,
  MediaActionType,
  OddsAlertSeverity,
  OddsDriftAlert,
  PoolChannel,
  PostTimeSlot,
  WageringCapRule,
} from '../types/integrityAndMedia';
import type {
  Horse,
  Racecourse,
  RaceEntry,
  ScheduledRace,
} from '../types/racing';

export const POOL_CHANNELS: PoolChannel[] = [
  'ON_TRACK',
  'DOMESTIC_ADW',
  'GLOBAL_COMMINGLED',
];

export const POOL_CHANNEL_LABELS: Record<PoolChannel, string> = {
  ON_TRACK: 'On-Track Mutual',
  DOMESTIC_ADW: 'Domestic ADW',
  GLOBAL_COMMINGLED: 'Global Commingled',
};

export const CHARGE_TYPE_LABELS: Record<IntegrityChargeType, string> = {
  LATE_STEAM_ANOMALY: 'Late Steam Anomaly',
  NON_TRYING_RIDE: 'Non-Trying Ride',
  INSIDER_SCRATCH_LEAK: 'Insider Scratch Leak',
  COORDINATED_EXOTIC_SPIKE: 'Coordinated Exotic Spike',
};

export const PARTNER_TIER_LABELS = {
  FREE_TO_AIR_NETWORK: 'Free-to-Air Network',
  DEDICATED_RACING_CABLE: 'Dedicated Racing Cable',
  GLOBAL_STREAMING: 'Global Streaming',
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function deterministicRoll(seed: number): number {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function formatMinutesToTime(minuteOfDay: number): string {
  const safe = ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
  const hrs24 = Math.floor(safe / 60);
  const mins = safe % 60;
  const suffix = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${hrs12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

/** Default pool-level wagering caps and CAW cutoff thresholds. */
export function createDefaultWageringCaps(): WageringCapRule[] {
  return [
    {
      poolChannel: 'ON_TRACK',
      maxSingleTicketUsd: 25_000,
      computerAssistedWageringCutoffMinutes: 2,
      comminglingTakeoutSplit: 0.14,
    },
    {
      poolChannel: 'DOMESTIC_ADW',
      maxSingleTicketUsd: 15_000,
      computerAssistedWageringCutoffMinutes: 3,
      comminglingTakeoutSplit: 0.18,
    },
    {
      poolChannel: 'GLOBAL_COMMINGLED',
      maxSingleTicketUsd: 20_000,
      computerAssistedWageringCutoffMinutes: 4,
      comminglingTakeoutSplit: 0.21,
    },
  ];
}

/**
 * Computes how tightly wagering caps & CAW cutoffs restrain peak liquidity handle.
 * Tighter cutoffs (higher minutes) and lower single-ticket caps reduce handle slightly
 * while strengthening integrity protection and public trust.
 */
export function computeCapHandleMultiplier(caps: WageringCapRule[]): number {
  if (caps.length === 0) return 1.0;
  const avgCutoff =
    caps.reduce((sum, c) => sum + c.computerAssistedWageringCutoffMinutes, 0) / caps.length;
  const avgTicket =
    caps.reduce((sum, c) => sum + c.maxSingleTicketUsd, 0) / caps.length;

  const cutoffDrag = avgCutoff > 2 ? (avgCutoff - 2) * 0.018 : -avgCutoff * 0.008;
  const ticketDrag = avgTicket < 18_000 ? ((18_000 - avgTicket) / 18_000) * 0.075 : 0;
  return round2(clamp(1.0 - cutoffDrag - ticketDrag, 0.78, 1.06));
}

/**
 * Evaluates international reciprocity enforcement strength from bilateral treaty
 * mutualBanEnforcement ratios and cross-border license rulings.
 */
export function computeReciprocityIntegrityBonus(params: {
  mutualBanRatio: number;
  enforcedBansCount: number;
  temporaryStaysCount: number;
}): number {
  const { mutualBanRatio, enforcedBansCount, temporaryStaysCount } = params;
  return round2(
    clamp(
      (mutualBanRatio - 0.5) * 6 + enforcedBansCount * 1.5 - temporaryStaysCount * 2.0,
      -6,
      8
    )
  );
}

/** Spawns a formal IntegrityCase targeting the trainer when a split B-sample confirms positive. */
export function createIntegrityCaseFromDopingSample(params: {
  sampleId: string;
  raceId: string;
  openedWeek: number;
  trainerId: string;
  evidenceScore: number;
}): IntegrityCase {
  const { sampleId, raceId, openedWeek, trainerId, evidenceScore } = params;
  return {
    id: `case_ad_${sampleId}`,
    alertId: `ad_${sampleId}`,
    raceId,
    openedWeek,
    targetRole: 'TRAINER',
    targetId: trainerId,
    chargeType: 'LATE_STEAM_ANOMALY',
    evidenceScore: Math.round(clamp(evidenceScore, 60, 99)),
    status: 'INVESTIGATING',
  };
}

/** Computes integrity surveillance adjustment based on active fixed-odds operator feed compliance. */
export function computeFixedOddsIntegrityFeedBonus(params: {
  activeOperatorsCount: number;
  subscribedCount: number;
}): number {
  const { activeOperatorsCount, subscribedCount } = params;
  if (activeOperatorsCount <= 0) return 0;
  const ratio = subscribedCount / activeOperatorsCount;
  return round2(clamp((ratio - 0.65) * 12, -5, 4));
}

function parseFormAverage(formString: string): number {
  const nums = formString
    .split('-')
    .map((p) => Number.parseInt(p.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return 3.5;
  return nums.reduce((s, n) => s + n, 0) / nums.length;
}

/**
 * Compares morning-line odds against simulated late-pool activity across ON_TRACK,
 * DOMESTIC_ADW, and GLOBAL_COMMINGLED pools. Divergences from equine form or
 * active VetInspectionRecord warnings trigger an OddsDriftAlert.
 */
export function evaluateLatePoolOddsDrift(params: {
  race: ScheduledRace;
  morningLineEntries: RaceEntry[];
  horses: Horse[];
  vetRecords?: VetInspectionRecord[];
  wageringCaps?: WageringCapRule[];
  seed?: number;
}): OddsDriftAlert[] {
  const {
    race,
    morningLineEntries,
    horses,
    vetRecords = [],
    wageringCaps = createDefaultWageringCaps(),
    seed = race.week * 997 + morningLineEntries.length * 37,
  } = params;

  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const vetByHorse = new Map<string, VetInspectionRecord>();
  for (const rec of vetRecords) {
    if (rec.raceId === race.id) vetByHorse.set(rec.horseId, rec);
  }
  const capsByChannel = new Map(wageringCaps.map((c) => [c.poolChannel, c]));
  const alerts: OddsDriftAlert[] = [];

  for (let i = 0; i < morningLineEntries.length; i++) {
    const entry = morningLineEntries[i];
    const horse = horsesById.get(entry.horseId);
    if (!horse) continue;

    const channel = POOL_CHANNELS[(i + race.week) % POOL_CHANNELS.length];
    const rule = capsByChannel.get(channel);
    const cutoffProtection = rule
      ? clamp(rule.computerAssistedWageringCutoffMinutes / 10, 0, 1) * 0.45
      : 0.1;
    const ticketProtection = rule
      ? clamp((25_000 - rule.maxSingleTicketUsd) / 22_000, 0, 1) * 0.35
      : 0;
    const anomalySuppression = clamp(cutoffProtection + ticketProtection, 0, 0.72);

    const vet = vetByHorse.get(horse.id);
    const formAvg = parseFormAverage(horse.formString);
    const r1 = deterministicRoll(seed + i * 53 + horse.name.length * 11);
    const r2 = deterministicRoll(seed + i * 97 + race.distanceFurlongs * 7);

    let driftFactor = 1.0 + (r1 - 0.5) * 0.34;

    // Suspicious insider drift if vet flagged a horse OR sharp steam on a weak-form runner.
    const hasVetFlag = vet && (vet.status === 'MANDATORY_SCRATCH' || vet.status === 'WATCHLIST');
    const anomalyGate = r2 * (1 + anomalySuppression * 0.9);
    if (hasVetFlag && anomalyGate < 0.46) {
      // Heavy late drift away from a flagged horse suggests leaked vet exam info.
      driftFactor = 1.55 + r1 * 0.65;
    } else if (formAvg >= 2.8 && anomalyGate < 0.24) {
      // Sharp late steam backing an inconsistent runner.
      driftFactor = 0.44 + r1 * 0.16;
    } else if (r2 > 0.9 && anomalySuppression < 0.45) {
      driftFactor = r1 > 0.5 ? 1.52 : 0.54;
    }

    const closingOdds = round2(clamp(entry.morningLineDecimal * driftFactor, 1.25, 45.0));
    const driftRatio = round2(closingOdds / Math.max(1.01, entry.morningLineDecimal));
    const divergence = Math.abs(1 - driftRatio);

    if (divergence >= 0.34) {
      const severity: OddsAlertSeverity =
        divergence >= 0.52 || (hasVetFlag && driftRatio >= 1.48)
          ? 'CRITICAL'
          : divergence >= 0.42
            ? 'ELEVATED'
            : 'LOW';

      alerts.push({
        id: `alt_${race.id}_${horse.id}_w${race.week}`,
        raceId: race.id,
        week: race.week,
        horseId: horse.id,
        jockeyOrDriverId: entry.jockeyOrDriverId,
        morningLineOdds: round2(entry.morningLineDecimal),
        closingOdds,
        driftRatio,
        poolChannel: channel,
        severity,
        status: 'OPEN',
      });
    }
  }

  return alerts;
}

/** Creates an IntegrityCase linked to an escalated OddsDriftAlert. */
export function openIntegrityCaseFromAlert(
  alert: OddsDriftAlert,
  horse: Horse | undefined,
  seed: number
): IntegrityCase {
  const roll = deterministicRoll(seed + Math.round(alert.driftRatio * 100));
  const isSteam = alert.driftRatio < 1;
  const chargeType: IntegrityChargeType = isSteam
    ? alert.poolChannel === 'GLOBAL_COMMINGLED'
      ? 'COORDINATED_EXOTIC_SPIKE'
      : 'LATE_STEAM_ANOMALY'
    : roll > 0.5
      ? 'INSIDER_SCRATCH_LEAK'
      : 'NON_TRYING_RIDE';

  const useSyndicate = horse?.syndicateId && chargeType === 'COORDINATED_EXOTIC_SPIKE';
  const targetRole = useSyndicate
    ? 'SYNDICATE'
    : chargeType === 'INSIDER_SCRATCH_LEAK'
      ? 'TRAINER'
      : horse?.discipline === 'HARNESS'
        ? 'DRIVER'
        : 'JOCKEY';
  const targetId =
    targetRole === 'SYNDICATE'
      ? horse?.syndicateId ?? alert.jockeyOrDriverId
      : targetRole === 'TRAINER'
        ? horse?.trainerId ?? alert.jockeyOrDriverId
        : alert.jockeyOrDriverId;

  const evidenceScore = Math.round(
    clamp(
      (alert.severity === 'CRITICAL' ? 72 : alert.severity === 'ELEVATED' ? 54 : 36) +
        (roll - 0.3) * 26,
      20,
      96
    )
  );

  return {
    id: `case_${alert.id}`,
    alertId: alert.id,
    raceId: alert.raceId,
    openedWeek: alert.week,
    targetRole,
    targetId,
    chargeType,
    evidenceScore,
    status: 'INVESTIGATING',
  };
}

/** Executes one of the three Commissioner rulings on an open IntegrityCase. */
export function ruleOnIntegrityCase(
  integrityCase: IntegrityCase,
  ruling: IntegrityRulingType,
  targetLabel: string
): IntegrityRulingOutcome {
  if (ruling === 'ISSUE_FINE_SUSPENSION') {
    const fine = integrityCase.evidenceScore >= 70 ? 125_000 : 65_000;
    const weeks = integrityCase.targetRole === 'SYNDICATE' ? 0 : integrityCase.evidenceScore >= 70 ? 3 : 2;
    return {
      updatedCase: { ...integrityCase, status: 'SANCTIONED' },
      alertStatus: 'ESCALATED',
      treasuryDelta: fine,
      publicTrustDelta: 6,
      suspensionWeeksApplied: weeks,
      syndicateSatisfactionDelta: integrityCase.targetRole === 'SYNDICATE' ? -14 : 0,
      headline: `Sanction Issued: ${targetLabel}`,
      note:
        weeks > 0
          ? `Fine ${Math.round(fine / 1000)}k & ${weeks}-week suspension applied for ${CHARGE_TYPE_LABELS[integrityCase.chargeType]}.`
          : `Syndicate fined ${Math.round(fine / 1000)}k; boardroom satisfaction -14.`,
    };
  }

  if (ruling === 'FREEZE_COMMINGLED_POOL') {
    const boostedEvidence = Math.min(99, integrityCase.evidenceScore + 18);
    return {
      updatedCase: { ...integrityCase, evidenceScore: boostedEvidence, status: 'INVESTIGATING' },
      alertStatus: 'ESCALATED',
      treasuryDelta: -55_000,
      publicTrustDelta: 5,
      suspensionWeeksApplied: 0,
      syndicateSatisfactionDelta: -4,
      headline: `Pool Frozen & Audited: ${targetLabel}`,
      note: `Commingled wagering audit underway ($55k forensic cost). Evidence strengthened to ${boostedEvidence}/100.`,
    };
  }

  // DISMISS_CASE
  const trustPenalty = integrityCase.evidenceScore >= 70 ? -5 : -1;
  return {
    updatedCase: { ...integrityCase, status: 'DISMISSED' },
    alertStatus: 'CLEARED',
    treasuryDelta: 0,
    publicTrustDelta: trustPenalty,
    suspensionWeeksApplied: 0,
    syndicateSatisfactionDelta: 3,
    headline: `Integrity Case Dismissed: ${targetLabel}`,
    note:
      trustPenalty <= -5
        ? 'High-evidence inquiry dismissed; public confidence dipped (-5).'
        : 'Closed with insufficient proof of coordinated manipulation.',
  };
}

/** Seeds the 4 competing media partners spanning network TV, racing cable, and global streaming. */
export function createStarterBroadcastPartners(): BroadcastPartner[] {
  return [
    {
      id: 'bp_sovereign_net',
      name: 'Sovereign National Network',
      tier: 'FREE_TO_AIR_NETWORK',
      annualRightsFee: 14_500_000,
      simulcastShare: 0.24,
      audienceReach: 92,
      exclusivityClauses: ['Triple Crown Final Stretch Window'],
      satisfaction: 78,
    },
    {
      id: 'bp_heritage_cable',
      name: 'Turf Club Racing Channel',
      tier: 'DEDICATED_RACING_CABLE',
      annualRightsFee: 6_800_000,
      simulcastShare: 0.36,
      audienceReach: 64,
      exclusivityClauses: ['Daily Morning Gallop & Stewards Feed'],
      satisfaction: 72,
    },
    {
      id: 'bp_apex_stream',
      name: 'Apex Global Turf+',
      tier: 'GLOBAL_STREAMING',
      annualRightsFee: 11_200_000,
      simulcastShare: 0.28,
      audienceReach: 84,
      exclusivityClauses: ['International G1 Commingled Hub'],
      satisfaction: 80,
    },
    {
      id: 'bp_meridian_world',
      name: 'Meridian World Simulcast',
      tier: 'GLOBAL_STREAMING',
      annualRightsFee: 8_400_000,
      simulcastShare: 0.22,
      audienceReach: 71,
      exclusivityClauses: ['Asia-Pacific & Middle East Replays'],
      satisfaction: 69,
    },
  ];
}

/**
 * Recomputes same-week post-time clashes across isTripleCrownLeg and G1 cards across regions
 * (within a 45-minute window), deriving overlapClashCount and ratingMultiplier.
 */
export function recomputePostTimeClashes(
  slots: PostTimeSlot[],
  schedule: ScheduledRace[],
  racecourses: Racecourse[]
): PostTimeSlot[] {
  const racesById = new Map(schedule.map((r) => [r.id, r]));
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));

  return slots.map((slot) => {
    const race = racesById.get(slot.raceId);
    const isMarquee = Boolean(race && (race.grade === 'G1' || race.isTripleCrownLeg));
    const myRegion = race ? coursesById.get(race.racecourseId)?.homeRegion : undefined;

    let overlapCount = 0;
    let crossRegionBoost = 0;

    for (const other of slots) {
      if (other.raceId === slot.raceId || other.week !== slot.week) continue;
      const otherRace = racesById.get(other.raceId);
      const otherIsMarquee = Boolean(
        otherRace && (otherRace.grade === 'G1' || otherRace.isTripleCrownLeg)
      );
      const diff = Math.abs(other.postTimeMinuteOfDay - slot.postTimeMinuteOfDay);
      if (diff <= 45 && (isMarquee || otherIsMarquee)) {
        overlapCount += 1;
      } else if (diff >= 90 && otherRace && coursesById.get(otherRace.racecourseId)?.homeRegion !== myRegion) {
        crossRegionBoost += 0.04;
      }
    }

    // Sweet-spot afternoon TV window bonus (1:00 PM – 6:30 PM = 780..1110).
    const primeWindowBonus =
      slot.postTimeMinuteOfDay >= 780 && slot.postTimeMinuteOfDay <= 1110 ? 0.08 : -0.05;
    const penalty = overlapCount * 0.14;
    const ratingMultiplier = round2(
      clamp(1.0 + primeWindowBonus + Math.min(0.12, crossRegionBoost) - penalty, 0.68, 1.28)
    );

    return {
      ...slot,
      overlapClashCount: overlapCount,
      ratingMultiplier,
    };
  });
}

/** Seeds post-time slots for all scheduled races with intentional marquee overlaps to manage. */
export function createStarterPostTimeSlots(
  schedule: ScheduledRace[],
  racecourses: Racecourse[],
  partners: BroadcastPartner[]
): PostTimeSlot[] {
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const pIds = partners.map((p) => p.id);

  const rawSlots: PostTimeSlot[] = schedule.map((race, idx) => {
    const region = coursesById.get(race.racecourseId)?.homeRegion ?? 'NORTH_AMERICA';
    // Regional baseline post times normalized to league broadcast clock.
    let baseMinute =
      region === 'EUROPE'
        ? 870 // 2:30 PM
        : region === 'JAPAN'
          ? 780 // 1:00 PM
          : region === 'AUSTRALIA'
            ? 810 // 1:30 PM
            : region === 'MIDDLE_EAST'
              ? 900 // 3:00 PM
              : 960; // 4:00 PM

    // Create deliberate marquee scheduling pressure around Triple Crown / G1 cluster weeks.
    if (race.id === 'race_w18_tc_dirt_1') baseMinute = 930;
    else if (race.id === 'race_w16_tc_turf_1') baseMinute = 900;
    else if (race.id === 'race_w20_tc_dirt_2') baseMinute = 930;
    else if (race.id === 'race_w23_tc_dirt_3') baseMinute = 945;
    else if (idx % 3 === 0) baseMinute += 30;
    else if (idx % 3 === 1) baseMinute -= 15;

    const partnerId =
      race.isTripleCrownLeg
        ? pIds[0] ?? 'bp_sovereign_net'
        : race.grade === 'G1'
          ? pIds[idx % Math.min(3, pIds.length)] ?? 'bp_apex_stream'
          : pIds[idx % pIds.length] ?? 'bp_heritage_cable';

    return {
      raceId: race.id,
      week: race.week,
      postTimeMinuteOfDay: baseMinute,
      broadcastPartnerId: partnerId,
      overlapClashCount: 0,
      ratingMultiplier: 1.0,
    };
  });

  // Ensure at least two upcoming races share a week/window so the War Room immediately highlights a clash.
  const firstG1 = rawSlots.find((s) => s.raceId === 'race_w16_tc_turf_1');
  const secondG1 = rawSlots.find((s) => s.raceId === 'race_w18_tc_dirt_1');
  if (firstG1 && secondG1) {
    // Also place a close-window card in the same week as a G1 only if already paired; otherwise nudge a neighbor.
    const sameWeekPairs = new Map<number, number>();
    for (const s of rawSlots) {
      sameWeekPairs.set(s.week, (sameWeekPairs.get(s.week) ?? 0) + 1);
    }
    if (![...sameWeekPairs.values()].some((cnt) => cnt >= 2)) {
      const target = rawSlots.find((s) => s.raceId === 'race_w20_tc_dirt_2');
      if (target) {
        target.week = firstG1.week;
        target.postTimeMinuteOfDay = firstG1.postTimeMinuteOfDay + 20;
      }
    }
  }

  return recomputePostTimeClashes(rawSlots, schedule, racecourses);
}

/** Shifts a race post-time slot and recalculates clash metrics. */
export function shiftPostTimeSlot(
  slots: PostTimeSlot[],
  raceId: string,
  deltaMinutes: number,
  schedule: ScheduledRace[],
  racecourses: Racecourse[]
): {
  slots: PostTimeSlot[];
  attendanceTrustDelta: number;
  note: string;
} {
  const shifted = slots.map((slot) => {
    if (slot.raceId !== raceId) return slot;
    const nextMin = Math.round(clamp(slot.postTimeMinuteOfDay + deltaMinutes, 540, 1320));
    return { ...slot, postTimeMinuteOfDay: nextMin };
  });
  const recomputed = recomputePostTimeClashes(shifted, schedule, racecourses);
  const updated = recomputed.find((s) => s.raceId === raceId);
  const offPeak = updated && (updated.postTimeMinuteOfDay < 720 || updated.postTimeMinuteOfDay > 1140);
  return {
    slots: recomputed,
    attendanceTrustDelta: offPeak ? -1 : 0,
    note: updated
      ? `Moved post time to ${formatMinutesToTime(updated.postTimeMinuteOfDay)} (${updated.overlapClashCount} clash(es), ${updated.ratingMultiplier.toFixed(2)}x rating).`
      : 'Updated post-time slot.',
  };
}

/** Executes Commissioner broadcast contract actions. */
export function applyMediaPartnerAction(
  partners: BroadcastPartner[],
  partnerId: string,
  action: MediaActionType,
  raceContextLabel = 'Triple Crown & G1 Window'
): MediaActionOutcome {
  const target = partners.find((p) => p.id === partnerId);
  if (!target) {
    return {
      partners,
      treasuryDelta: 0,
      publicTrustDelta: 0,
      headline: 'Broadcast Action Skipped',
      note: 'Selected partner was not found.',
    };
  }

  if (action === 'GRANT_WINDOW_EXCLUSIVITY') {
    const updated = partners.map((p) => {
      if (p.id === partnerId) {
        const feeBoost = Math.round(p.annualRightsFee * 0.14);
        return {
          ...p,
          annualRightsFee: p.annualRightsFee + feeBoost,
          satisfaction: Math.round(clamp(p.satisfaction + 12, 0, 100)),
          exclusivityClauses: p.exclusivityClauses.includes(raceContextLabel)
            ? p.exclusivityClauses
            : [...p.exclusivityClauses, raceContextLabel],
        };
      }
      return {
        ...p,
        simulcastShare: round2(clamp(p.simulcastShare - 0.04, 0.05, 0.65)),
        satisfaction: Math.round(clamp(p.satisfaction - 6, 0, 100)),
      };
    });
    const bonusCash = Math.round(target.annualRightsFee * 0.03);
    return {
      partners: updated,
      treasuryDelta: bonusCash,
      publicTrustDelta: -1,
      headline: `Window Exclusivity Granted: ${target.name}`,
      note: `Annual rights fee lifted +14% (signing bonus +$${Math.round(bonusCash / 1000)}k); rival simulcast shares trimmed.`,
    };
  }

  // SPLIT_SIMULCAST_FEED
  const updated = partners.map((p) => {
    if (p.id === partnerId) {
      return {
        ...p,
        simulcastShare: round2(clamp(p.simulcastShare + 0.05, 0.05, 0.65)),
        satisfaction: Math.round(clamp(p.satisfaction + 6, 0, 100)),
      };
    }
    return {
      ...p,
      simulcastShare: round2(clamp(p.simulcastShare + 0.01, 0.05, 0.65)),
      satisfaction: Math.round(clamp(p.satisfaction + 2, 0, 100)),
    };
  });
  return {
    partners: updated,
    treasuryDelta: 45_000,
    publicTrustDelta: 2,
    headline: `Simulcast Feed Split with ${target.name}`,
    note: 'Expanded open multi-channel distribution (+2 Trust, +$45k syndication setup fee).',
  };
}

/** Seeds starter surveillance alerts and one active integrity case on Week 1. */
export function createStarterIntegrityData(
  schedule: ScheduledRace[],
  horses: Horse[]
): { oddsAlerts: OddsDriftAlert[]; integrityCases: IntegrityCase[] } {
  const firstRace = schedule.find((r) => r.entries.length >= 2) ?? schedule[0];
  if (!firstRace) return { oddsAlerts: [], integrityCases: [] };

  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const e0 = firstRace.entries[0];
  const e1 = firstRace.entries[1];
  const alert1: OddsDriftAlert = {
    id: `alt_seed_${firstRace.id}_0`,
    raceId: firstRace.id,
    week: firstRace.week,
    horseId: e0.horseId,
    jockeyOrDriverId: e0.jockeyOrDriverId,
    morningLineOdds: e0.morningLineDecimal,
    closingOdds: round2(e0.morningLineDecimal * 1.64),
    driftRatio: 1.64,
    poolChannel: 'GLOBAL_COMMINGLED',
    severity: 'CRITICAL',
    status: 'ESCALATED',
  };
  const alert2: OddsDriftAlert = {
    id: `alt_seed_${firstRace.id}_1`,
    raceId: firstRace.id,
    week: firstRace.week,
    horseId: e1.horseId,
    jockeyOrDriverId: e1.jockeyOrDriverId,
    morningLineOdds: e1.morningLineDecimal,
    closingOdds: round2(Math.max(1.3, e1.morningLineDecimal * 0.56)),
    driftRatio: 0.56,
    poolChannel: 'DOMESTIC_ADW',
    severity: 'ELEVATED',
    status: 'OPEN',
  };

  const openCase = openIntegrityCaseFromAlert(alert1, horsesById.get(e0.horseId), 2026);
  return {
    oddsAlerts: [alert1, alert2],
    integrityCases: [openCase],
  };
}

/** Weekly processor updating broadcast satisfaction, clashes, and surveillance trust drift. */
export function processIntegrityMediaWeeklyTick(params: {
  nextWeek: number;
  oddsAlerts: OddsDriftAlert[];
  integrityCases: IntegrityCase[];
  wageringCaps: WageringCapRule[];
  broadcastPartners: BroadcastPartner[];
  postTimeSlots: PostTimeSlot[];
  schedule: ScheduledRace[];
  racecourses: Racecourse[];
  horses: Horse[];
}): IntegrityMediaWeeklySummary {
  const {
    nextWeek,
    oddsAlerts,
    integrityCases,
    wageringCaps,
    broadcastPartners,
    postTimeSlots,
    schedule,
    racecourses,
    horses,
  } = params;

  const newsEntries: IntegrityMediaWeeklySummary['newsEntries'] = [];
  let trustDelta = 0;

  // Tightened CAW cutoffs steadily lift public confidence.
  const avgCutoff =
    wageringCaps.reduce((s, c) => s + c.computerAssistedWageringCutoffMinutes, 0) /
    Math.max(1, wageringCaps.length);
  if (avgCutoff >= 5) {
    trustDelta += 1;
  }

  // Recompute post-time clashes across the live calendar.
  const nextSlots = recomputePostTimeClashes(postTimeSlots, schedule, racecourses);
  const weekClashes = nextSlots
    .filter((s) => s.week === nextWeek && s.overlapClashCount > 0)
    .reduce((sum, s) => sum + s.overlapClashCount, 0);

  const nextPartners = broadcastPartners.map((partner) => {
    const partnerClashes = nextSlots.filter(
      (s) => s.broadcastPartnerId === partner.id && s.week === nextWeek && s.overlapClashCount > 0
    ).length;
    const satShift = partnerClashes > 0 ? -3 * partnerClashes : 1;
    return {
      ...partner,
      satisfaction: Math.round(clamp(partner.satisfaction + satShift, 0, 100)),
    };
  });

  if (weekClashes > 0) {
    newsEntries.push({
      category: 'ECONOMY',
      headline: `Broadcast Clash Alert (Week ${nextWeek})`,
      body: `${weekClashes} overlapping marquee post-time slot(s) detected in the Media War Room.`,
    });
  }

  // Auto-open an investigating case if any CRITICAL alert lacks a linked case.
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const existingAlertIds = new Set(integrityCases.map((c) => c.alertId));
  const nextCases = [...integrityCases];
  const nextAlerts = oddsAlerts.map((alert) => {
    if (
      alert.status === 'OPEN' &&
      alert.severity === 'CRITICAL' &&
      !existingAlertIds.has(alert.id)
    ) {
      const opened = openIntegrityCaseFromAlert(alert, horsesById.get(alert.horseId), nextWeek * 41);
      nextCases.unshift(opened);
      existingAlertIds.add(alert.id);
      newsEntries.push({
        category: 'STEWARDS',
        headline: `Integrity Case Opened: ${CHARGE_TYPE_LABELS[opened.chargeType]}`,
        body: `Escalated critical ${POOL_CHANNEL_LABELS[alert.poolChannel]} odds drift (${alert.morningLineOdds} -> ${alert.closingOdds}).`,
      });
      return { ...alert, status: 'ESCALATED' as const };
    }
    return alert;
  });

  const unresolvedCases = nextCases.filter((c) => c.status === 'INVESTIGATING').length;
  if (unresolvedCases >= 3) {
    trustDelta -= 1;
  }

  return {
    oddsAlerts: nextAlerts.slice(0, 80),
    integrityCases: nextCases.slice(0, 40),
    broadcastPartners: nextPartners,
    postTimeSlots: nextSlots,
    trustDelta,
    newsEntries,
  };
}
