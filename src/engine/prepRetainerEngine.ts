/**
 * Turf & Track Commissioner — Prep Trails & Jockey/Driver Retainer Engine
 * Pure TypeScript logic managing:
 *   1. Regional Derby/Championship prep trails across all 5 TravelRegions
 *      with post-inquiry points standings, gradedEarnings tiebreakers, and bubble cuts.
 *   2. Deterministic jockey/driver agent assignments, seasonal first-call retainer
 *      bidding, RETAINER_FIRST_CALL conflict switches, and SUSPENSION_REPLACEMENT rebooks.
 */

import type { SyndicateFaction, TravelRegion } from '../types/expansion';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  RaceFinishResult,
  ScheduledRace,
} from '../types/racing';
import type {
  MountSwitchEvent,
  MountSwitchReason,
  PrepAwardSummary,
  PrepStandingRow,
  PrepTrailSeries,
  RetainerContract,
  RetainerStatus,
} from '../types/prepAndRetainers';

export const EARLY_PREP_POINT_TIERS = [50, 25, 15, 10, 5];
export const FINAL_PREP_POINT_TIERS = [100, 50, 25, 15, 10];

export const RETAINER_STATUS_LABELS: Record<RetainerStatus, string> = {
  ACTIVE: 'Active',
  BIDDING: 'Open Bidding',
  RELEASED: 'Released',
};

export const MOUNT_SWITCH_REASON_LABELS: Record<MountSwitchReason, string> = {
  RETAINER_FIRST_CALL: 'Retainer First-Call',
  SUSPENSION_REPLACEMENT: 'Suspension Replacement',
  VET_SCRATCH_REBOOK: 'Vet Scratch Rebook',
  AGENT_BUYOUT: 'Agent Buyout',
};

const AGENT_ROSTER = [
  'Arthur Pendelton',
  'Mireille Delacroix',
  'Kenji Takahashi',
  'Fiona McAllister',
  'Salim Al-Mansoor',
  'Garrett Holloway',
  'Beatrice Hargrove',
  'Damon Gallagher',
  'Nadia Benali',
  'Victor Lindholm',
];

const REGION_SERIES_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'American Championship Trail',
  EUROPE: 'European Classic Trial Series',
  JAPAN: 'Japan Graded Points Road',
  AUSTRALIA: 'Southern Hemisphere Sprint & Cup Road',
  MIDDLE_EAST: 'Gulf International Carnival Trail',
};

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministically maps a Jockey or Driver ID to a realistic bloodstock/riding agent. */
export function assignAgentNameForActor(actorId: string): string {
  return AGENT_ROSTER[stableHash(actorId) % AGENT_ROSTER.length];
}

/**
 * Seeds regional prep trails across NORTH_AMERICA, EUROPE, JAPAN, AUSTRALIA, and MIDDLE_EAST
 * anchored to flagship G1 / Triple Crown races in the schedule.
 */
export function createStarterPrepSeries(
  schedule: ScheduledRace[],
  racecourses: Racecourse[]
): PrepTrailSeries[] {
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const regions: TravelRegion[] = [
    'NORTH_AMERICA',
    'EUROPE',
    'JAPAN',
    'AUSTRALIA',
    'MIDDLE_EAST',
  ];

  const targetsByDiscipline = (disc: Discipline): ScheduledRace[] =>
    schedule
      .filter((r) => r.discipline === disc && (r.isTripleCrownLeg || r.grade === 'G1'))
      .sort((a, b) => b.purse - a.purse || b.week - a.week);

  const series: PrepTrailSeries[] = [];
  const usedTargets = new Set<string>();

  const preferredDisciplines: Record<TravelRegion, Discipline> = {
    NORTH_AMERICA: 'FLAT_DIRT',
    EUROPE: 'FLAT_TURF',
    JAPAN: 'FLAT_TURF',
    AUSTRALIA: 'STEEPLECHASE',
    MIDDLE_EAST: 'HARNESS',
  };

  for (const region of regions) {
    const preferredDisc = preferredDisciplines[region];
    // Prefer a flagship race hosted in this region first; fallback to discipline G1.
    const regionalTarget = schedule
      .filter(
        (r) =>
          (r.isTripleCrownLeg || r.grade === 'G1') &&
          !usedTargets.has(r.id) &&
          coursesById.get(r.racecourseId)?.homeRegion === region
      )
      .sort((a, b) => b.week - a.week || b.purse - a.purse)[0];

    const target =
      regionalTarget ??
      targetsByDiscipline(preferredDisc).find((r) => !usedTargets.has(r.id)) ??
      schedule.filter((r) => r.grade === 'G1' && !usedTargets.has(r.id)).sort((a, b) => b.week - a.week)[0];

    if (!target) continue;
    usedTargets.add(target.id);

    // Gather up to 4 earlier same-discipline races as point-paying preps.
    const preps = schedule
      .filter(
        (r) =>
          r.id !== target.id &&
          r.discipline === target.discipline &&
          r.week <= target.week &&
          (r.grade === 'G1' || r.grade === 'G2' || r.grade === 'G3' || r.grade === 'LISTED')
      )
      .sort((a, b) => a.week - b.week);

    const pickedPreps = preps.slice(-4).map((p) => p.id);
    if (pickedPreps.length === 0) {
      pickedPreps.push(
        ...schedule
          .filter((r) => r.id !== target.id && r.discipline === target.discipline)
          .slice(0, 3)
          .map((p) => p.id)
      );
    }

    series.push({
      id: `prep_${region.toLowerCase()}_${target.discipline.toLowerCase()}`,
      name: `${REGION_SERIES_LABELS[region]} (${target.name})`,
      discipline: target.discipline,
      region,
      targetChampionshipRaceId: target.id,
      fieldCap: region === 'NORTH_AMERICA' ? 20 : region === 'EUROPE' ? 16 : 14,
      prepRaceIds: pickedPreps,
      pointTiers: [...FINAL_PREP_POINT_TIERS],
    });
  }

  return series;
}

/**
 * Recomputes official PrepStandingRow[] across all series using post-inquiry
 * official placedPosition values, breaking ties by gradedEarnings.
 */
export function recomputePrepStandings(
  prepSeries: PrepTrailSeries[],
  schedule: ScheduledRace[],
  horses: Horse[],
  racecourses: Racecourse[]
): PrepStandingRow[] {
  const racesById = new Map(schedule.map((r) => [r.id, r]));
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));

  const rows: PrepStandingRow[] = [];

  for (const series of prepSeries) {
    const accumulator = new Map<
      string,
      { points: number; gradedEarnings: number; prepStarts: number }
    >();

    // Seed contenders from the discipline so standings tables are always populated cleanly.
    for (const h of horses) {
      if (h.discipline === series.discipline && !h.isRetired) {
        accumulator.set(h.id, {
          points: 0,
          gradedEarnings: h.earnings,
          prepStarts: 0,
        });
      }
    }

    const lastPrepId = series.prepRaceIds[series.prepRaceIds.length - 1];
    for (const prepId of series.prepRaceIds) {
      const race = racesById.get(prepId);
      if (!race || race.results.length === 0) continue;
      const tiers = prepId === lastPrepId ? series.pointTiers : EARLY_PREP_POINT_TIERS;
      const sorted = [...race.results].sort((a, b) => a.placedPosition - b.placedPosition);

      for (const res of sorted) {
        const current = accumulator.get(res.horseId) ?? {
          points: 0,
          gradedEarnings: horsesById.get(res.horseId)?.earnings ?? 0,
          prepStarts: 0,
        };
        const tierPts =
          res.placedPosition >= 1 && res.placedPosition <= tiers.length
            ? tiers[res.placedPosition - 1]
            : 0;
        const isGraded = race.grade === 'G1' || race.grade === 'G2' || race.grade === 'G3';
        accumulator.set(res.horseId, {
          points: current.points + tierPts,
          gradedEarnings: current.gradedEarnings + (isGraded ? res.purseEarned : 0),
          prepStarts: current.prepStarts + 1,
        });
      }
    }

    const seriesRows: PrepStandingRow[] = [];
    for (const [horseId, stats] of accumulator.entries()) {
      const horse = horsesById.get(horseId);
      if (!horse) continue;
      const targetCourse = coursesById.get(racesById.get(series.targetChampionshipRaceId)?.racecourseId ?? '');
      seriesRows.push({
        seriesId: series.id,
        horseId,
        horseName: horse.name,
        trainerId: horse.trainerId,
        region: targetCourse ? horse.homeRegion : series.region,
        points: stats.points,
        gradedEarnings: Math.round(stats.gradedEarnings),
        prepStarts: stats.prepStarts,
        qualified: false,
        bubbleRank: 0,
      });
    }

    seriesRows.sort(
      (a, b) =>
        b.points - a.points ||
        b.gradedEarnings - a.gradedEarnings ||
        a.horseName.localeCompare(b.horseName)
    );

    seriesRows.forEach((row, idx) => {
      row.qualified = idx < series.fieldCap;
      row.bubbleRank =
        idx >= series.fieldCap && idx < series.fieldCap + 4
          ? idx - series.fieldCap + 1
          : 0;
    });

    rows.push(...seriesRows);
  }

  return rows;
}

/** Awards prep trail points preview for a single completed race simulation. */
export function computePrepPointsForRace(
  race: ScheduledRace,
  results: RaceFinishResult[],
  prepSeries: PrepTrailSeries[],
  horses: Horse[]
): PrepAwardSummary[] {
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const summaries: PrepAwardSummary[] = [];

  for (const series of prepSeries) {
    if (!series.prepRaceIds.includes(race.id)) continue;
    const isFinalRoundPrep = series.prepRaceIds[series.prepRaceIds.length - 1] === race.id;
    const tiers = isFinalRoundPrep ? series.pointTiers : EARLY_PREP_POINT_TIERS;
    const sorted = [...results].sort((a, b) => a.placedPosition - b.placedPosition).slice(0, tiers.length);

    summaries.push({
      seriesId: series.id,
      seriesName: series.name,
      raceId: race.id,
      isFinalRoundPrep,
      awards: sorted.map((res) => ({
        horseId: res.horseId,
        horseName: horsesById.get(res.horseId)?.name ?? res.horseId,
        placedPosition: res.placedPosition,
        pointsAwarded: tiers[res.placedPosition - 1] ?? 0,
      })),
    });
  }

  return summaries;
}

/** Seeds seasonal RetainerContracts pairing syndicates with top riders and drivers. */
export function createStarterRetainers(
  humans: HumanActor[],
  syndicates: SyndicateFaction[],
  seasonYear: number
): RetainerContract[] {
  const riders = humans
    .filter((h) => h.role === 'JOCKEY' || h.role === 'DRIVER')
    .sort((a, b) => b.skill - a.skill || b.wins - a.wins);

  if (riders.length === 0 || syndicates.length === 0) return [];

  return riders.slice(0, Math.min(8, riders.length)).map((actor, idx) => {
    const syn = syndicates[idx % syndicates.length];
    const isOpenBid = idx >= Math.min(5, syndicates.length);
    const baseFee = Math.round((160_000 + actor.skill * 4_200) / 10_000) * 10_000;
    return {
      id: `ret_${seasonYear}_${actor.id}`,
      actorId: actor.id,
      agentName: assignAgentNameForActor(actor.id),
      syndicateId: syn.id,
      seasonYear,
      annualRetainerFee: baseFee,
      firstCallPriority: !isOpenBid,
      winSharePct: 0.1,
      status: isOpenBid ? 'BIDDING' : 'ACTIVE',
    };
  });
}

/** Detects and resolves RETAINER_FIRST_CALL double-bookings on a single race card. */
export function resolveFirstCallConflicts(params: {
  race: ScheduledRace;
  retainers: RetainerContract[];
  syndicates: SyndicateFaction[];
  humans: HumanActor[];
  horses: Horse[];
}): { updatedRace: ScheduledRace; events: MountSwitchEvent[] } {
  const { race, retainers, syndicates, humans, horses } = params;
  const activeFirstCalls = retainers.filter((r) => r.status === 'ACTIVE' && r.firstCallPriority);
  if (activeFirstCalls.length === 0 || race.entries.length < 2) {
    return { updatedRace: race, events: [] };
  }

  const syndicateById = new Map(syndicates.map((s) => [s.id, s]));
  const horseById = new Map(horses.map((h) => [h.id, h]));
  const bookedActors = new Set(race.entries.map((e) => e.jockeyOrDriverId));
  const eligibleActors = humans
    .filter((h) => (h.role === 'JOCKEY' || h.role === 'DRIVER') && h.suspensionWeeks === 0)
    .sort((a, b) => b.skill - a.skill);

  const updatedEntries = race.entries.map((e) => ({ ...e }));
  const events: MountSwitchEvent[] = [];

  for (const contract of activeFirstCalls) {
    const matchingIdxs = updatedEntries
      .map((entry, idx) => (entry.jockeyOrDriverId === contract.actorId ? idx : -1))
      .filter((idx) => idx >= 0);

    if (matchingIdxs.length <= 1) continue;
    const syn = syndicateById.get(contract.syndicateId);
    const flagshipSet = new Set(syn?.flagshipHorseIds ?? []);

    // Keep rider on syndicate flagship entry (or highest-earnings horse if none flagged).
    matchingIdxs.sort((a, b) => {
      const ha = updatedEntries[a];
      const hb = updatedEntries[b];
      const aFlag = flagshipSet.has(ha.horseId) ? 1 : 0;
      const bFlag = flagshipSet.has(hb.horseId) ? 1 : 0;
      if (aFlag !== bFlag) return bFlag - aFlag;
      return (horseById.get(hb.horseId)?.earnings ?? 0) - (horseById.get(ha.horseId)?.earnings ?? 0);
    });

    for (let i = 1; i < matchingIdxs.length; i++) {
      const bumpIdx = matchingIdxs[i];
      const bumpedEntry = updatedEntries[bumpIdx];
      const replacement = eligibleActors.find(
        (cand) => cand.id !== contract.actorId && !bookedActors.has(cand.id)
      );
      if (!replacement) continue;
      bookedActors.add(replacement.id);
      bumpedEntry.jockeyOrDriverId = replacement.id;
      events.push({
        id: `ms_fc_${race.id}_${bumpedEntry.horseId}_${Date.now()}_${i}`,
        raceId: race.id,
        week: race.week,
        horseId: bumpedEntry.horseId,
        outgoingActorId: contract.actorId,
        incomingActorId: replacement.id,
        reason: 'RETAINER_FIRST_CALL',
        buyoutFeePaid: 0,
      });
    }
  }

  return {
    updatedRace: { ...race, entries: updatedEntries },
    events,
  };
}

/**
 * Automatically replaces a suspended jockey/driver across upcoming unrun fixtures
 * and emits SUSPENSION_REPLACEMENT MountSwitchEvent records.
 */
export function generateSuspensionReplacements(params: {
  actorId: string;
  schedule: ScheduledRace[];
  currentWeek: number;
  humans: HumanActor[];
  reason?: MountSwitchReason;
}): { updatedSchedule: ScheduledRace[]; events: MountSwitchEvent[] } {
  const { actorId, schedule, currentWeek, humans, reason = 'SUSPENSION_REPLACEMENT' } = params;
  const availableReplacements = humans
    .filter(
      (h) =>
        (h.role === 'JOCKEY' || h.role === 'DRIVER') &&
        h.id !== actorId &&
        h.suspensionWeeks === 0
    )
    .sort((a, b) => b.skill - a.skill || b.reputation - a.reputation);

  if (availableReplacements.length === 0) {
    return { updatedSchedule: schedule, events: [] };
  }

  const events: MountSwitchEvent[] = [];
  const updatedSchedule = schedule.map((race) => {
    if (race.results.length > 0 || race.week < currentWeek) return race;
    if (!race.entries.some((e) => e.jockeyOrDriverId === actorId)) return race;

    const bookedIds = new Set(race.entries.map((e) => e.jockeyOrDriverId));
    const nextEntries = race.entries.map((entry) => {
      if (entry.jockeyOrDriverId !== actorId) return entry;
      const replacement =
        availableReplacements.find((cand) => !bookedIds.has(cand.id)) ??
        availableReplacements[0];
      bookedIds.add(replacement.id);
      events.push({
        id: `ms_susp_${race.id}_${entry.horseId}_${Date.now()}_${events.length}`,
        raceId: race.id,
        week: race.week,
        horseId: entry.horseId,
        outgoingActorId: actorId,
        incomingActorId: replacement.id,
        reason,
        buyoutFeePaid: reason === 'AGENT_BUYOUT' ? 35_000 : 0,
      });
      return { ...entry, jockeyOrDriverId: replacement.id };
    });

    return { ...race, entries: nextEntries };
  });

  return { updatedSchedule, events };
}

/** Places or upgrades a syndicate bid on a seasonal retainer contract. */
export function submitRetainerBid(params: {
  retainers: RetainerContract[];
  contractId: string;
  syndicateId: string;
  bidFeeUsd: number;
  activateImmediately?: boolean;
}): {
  retainers: RetainerContract[];
  updated: RetainerContract | null;
  buyoutPaid: number;
} {
  const { retainers, contractId, syndicateId, bidFeeUsd, activateImmediately = false } = params;
  const target = retainers.find((r) => r.id === contractId);
  if (!target) return { retainers, updated: null, buyoutPaid: 0 };

  const safeFee = Math.max(100_000, Math.round(bidFeeUsd));
  const isBuyout = target.status === 'ACTIVE' && target.syndicateId !== syndicateId;
  const buyoutPaid = isBuyout ? Math.round(target.annualRetainerFee * 0.2) : 0;

  const updated: RetainerContract = {
    ...target,
    syndicateId,
    annualRetainerFee: safeFee,
    firstCallPriority: activateImmediately ? true : target.firstCallPriority,
    status: activateImmediately ? 'ACTIVE' : 'BIDDING',
  };

  return {
    retainers: retainers.map((r) => (r.id === contractId ? updated : r)),
    updated,
    buyoutPaid,
  };
}
