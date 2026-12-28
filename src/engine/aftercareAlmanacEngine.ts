/**
 * Turf & Track Commissioner — Aftercare Endowment & Historical Almanac Engine
 * Pure TypeScript logic driving:
 *   1. Accredited regional sanctuaries across all 5 TravelRegion zones and the
 *      permanent AftercareEndowmentState funded by takeout contributions + syndicate match.
 *   2. End-of-season retiree routing for non-breeding or injury-flagged veterans,
 *      one-click grant funding, sanctuary upgrades to GOLD_STANDARD, and welfare modifiers.
 *   3. Multi-decade Commissioner Almanac ranking against 5 historical rival commissioners.
 */

import type {
  AccreditationTier,
  AftercareEndowmentState,
  AftercarePlacement,
  AftercareTrack,
  RehomingStatus,
  RivalCommissionerBenchmark,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type { TravelRegion, VetInspectionRecord } from '../types/expansion';
import type { SeasonReportCard } from '../types/governanceAudit';
import type { Horse } from '../types/racing';
import type { TrackRecordEntry, TripleCrownLedgerEntry } from '../types/renewalsAndRecords';

export const ENDOWMENT_ANNUAL_YIELD_RATE = 0.045;

export const AFTERCARE_TRACK_LABELS: Record<AftercareTrack, string> = {
  STUD_OR_BROODMARE: 'Stud / Broodmare',
  ACCREDITED_SANCTUARY: 'Accredited Sanctuary',
  SPORT_HORSE_RETRAINING: 'Sport Horse Retraining',
  THERAPEUTIC_PARTNER: 'Therapeutic Partner',
};

export const ACCREDITATION_LABELS: Record<AccreditationTier, string> = {
  PROVISIONAL: 'Provisional',
  ACCREDITED: 'Accredited',
  GOLD_STANDARD: 'Gold Standard',
};

export const REHOMING_STATUS_LABELS: Record<RehomingStatus, string> = {
  TRANSITIONING: 'Transitioning',
  PLACED: 'Placed',
  UNFUNDED_WAITLIST: 'Waitlist (Unfunded)',
};

export const GRANT_COST_BY_TRACK: Record<AftercareTrack, number> = {
  STUD_OR_BROODMARE: 0,
  ACCREDITED_SANCTUARY: 85_000,
  SPORT_HORSE_RETRAINING: 55_000,
  THERAPEUTIC_PARTNER: 65_000,
};

export const SANCTUARY_UPGRADE_COST: Record<AccreditationTier, number> = {
  PROVISIONAL: 450_000,
  ACCREDITED: 900_000,
  GOLD_STANDARD: 0,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Seeds accredited equine sanctuary facilities across all 5 TravelRegion zones. */
export function createStarterSanctuaries(): SanctuaryFacility[] {
  return [
    {
      id: 'sanc_na_01',
      name: 'Bluegrass Commons Sanctuary',
      region: 'NORTH_AMERICA',
      capacity: 18,
      occupiedSlots: 6,
      annualUpkeepUsd: 420_000,
      accreditationTier: 'GOLD_STANDARD',
      welfareBonus: 6,
    },
    {
      id: 'sanc_eu_01',
      name: 'Newmarket Meadow Trust',
      region: 'EUROPE',
      capacity: 16,
      occupiedSlots: 5,
      annualUpkeepUsd: 380_000,
      accreditationTier: 'ACCREDITED',
      welfareBonus: 4,
    },
    {
      id: 'sanc_jp_01',
      name: 'Hokkaido Pastures Reserve',
      region: 'JAPAN',
      capacity: 14,
      occupiedSlots: 4,
      annualUpkeepUsd: 340_000,
      accreditationTier: 'ACCREDITED',
      welfareBonus: 4,
    },
    {
      id: 'sanc_au_01',
      name: 'Hunter Valley Second-Stride Farm',
      region: 'AUSTRALIA',
      capacity: 12,
      occupiedSlots: 3,
      annualUpkeepUsd: 260_000,
      accreditationTier: 'PROVISIONAL',
      welfareBonus: 2,
    },
    {
      id: 'sanc_me_01',
      name: 'Oasis Heritage Equine Haven',
      region: 'MIDDLE_EAST',
      capacity: 10,
      occupiedSlots: 2,
      annualUpkeepUsd: 310_000,
      accreditationTier: 'ACCREDITED',
      welfareBonus: 4,
    },
  ];
}

/** Seeds the league's permanent Aftercare Endowment balance and takeout contribution rate. */
export function createStarterAftercareEndowment(): AftercareEndowmentState {
  const principalUsd = 4_200_000;
  return {
    principalUsd,
    takeoutContributionPct: 0.01,
    annualYieldUsd: Math.round(principalUsd * ENDOWMENT_ANNUAL_YIELD_RATE),
    mandatorySyndicateMatchPct: 0.15,
  };
}

/** Seeds 5 historical rival commissioners spanning classic through modern regulatory eras. */
export function createRivalCommissionerBenchmarks(): RivalCommissionerBenchmark[] {
  return [
    {
      id: 'rival_classic',
      name: 'Arthur Pendelton',
      eraLabel: 'Classic Steward (1954–1976)',
      jurisdiction: 'British & Irish Turf Club',
      seasonsServed: 22,
      avgIntegrityScore: 76,
      avgWelfareScore: 62,
      peakHandleIndex: 64,
      tripleCrownCount: 3,
      compositeLegacyIndex: 71.4,
    },
    {
      id: 'rival_broadcast',
      name: 'Evelyn Hargrove',
      eraLabel: 'Broadcast Boom (1981–1998)',
      jurisdiction: 'North American Racing Commission',
      seasonsServed: 17,
      avgIntegrityScore: 78,
      avgWelfareScore: 69,
      peakHandleIndex: 88,
      tripleCrownCount: 2,
      compositeLegacyIndex: 77.9,
    },
    {
      id: 'rival_syndicate',
      name: 'Kenji Takahashi',
      eraLabel: 'Global Syndicate (2000–2014)',
      jurisdiction: 'Pacific-Eurasia Racing Council',
      seasonsServed: 14,
      avgIntegrityScore: 83,
      avgWelfareScore: 78,
      peakHandleIndex: 94,
      tripleCrownCount: 4,
      compositeLegacyIndex: 85.2,
    },
    {
      id: 'rival_welfare',
      name: 'Miriam Lindholm',
      eraLabel: 'Welfare Charter (2012–2023)',
      jurisdiction: 'Continental Equine Authority',
      seasonsServed: 11,
      avgIntegrityScore: 86,
      avgWelfareScore: 93,
      peakHandleIndex: 79,
      tripleCrownCount: 1,
      compositeLegacyIndex: 82.6,
    },
    {
      id: 'rival_integrity',
      name: 'Tariq Al-Mansoor',
      eraLabel: 'Modern Integrity (2018–2026)',
      jurisdiction: 'Global Pari-Mutuel Commission',
      seasonsServed: 8,
      avgIntegrityScore: 92,
      avgWelfareScore: 85,
      peakHandleIndex: 96,
      tripleCrownCount: 2,
      compositeLegacyIndex: 87.8,
    },
  ];
}

/** Updates takeoutContributionPct (clamped 0.5%–3.0%) and refreshes annual yield. */
export function updateEndowmentContributionRate(
  endowment: AftercareEndowmentState,
  nextRate: number
): AftercareEndowmentState {
  const clamped = Math.round(clamp(nextRate, 0.005, 0.03) * 1000) / 1000;
  return {
    ...endowment,
    takeoutContributionPct: clamped,
    annualYieldUsd: Math.round(endowment.principalUsd * ENDOWMENT_ANNUAL_YIELD_RATE),
  };
}

/** Computes weekly aftercare takeout contribution deducted cleanly from pari-mutuel takeout. */
export function computeWeeklyAftercareTakeoutContribution(
  totalTakeoutRevenue: number,
  endowment?: AftercareEndowmentState
): number {
  if (!endowment || totalTakeoutRevenue <= 0) return 0;
  return Math.max(0, Math.round(totalTakeoutRevenue * endowment.takeoutContributionPct));
}

/** Returns the percentage (0–100) of retired placements successfully funded & placed. */
export function computePlacementRatePct(placements: AftercarePlacement[]): number {
  if (placements.length === 0) return 100;
  const placed = placements.filter((p) => p.rehomingStatus === 'PLACED').length;
  return Math.round((placed / placements.length) * 100);
}

/** Computes net welfare score modifier from placed retirees vs unfunded waitlists. */
export function computeAftercareWelfareModifier(
  placements?: AftercarePlacement[],
  sanctuaries?: SanctuaryFacility[]
): { welfareDelta: number; trustDelta: number; unfundedCount: number } {
  if (!placements || placements.length === 0) {
    return { welfareDelta: 0, trustDelta: 0, unfundedCount: 0 };
  }
  const sanctById = new Map((sanctuaries ?? []).map((s) => [s.id, s]));
  let bonus = 0;
  let unfundedCount = 0;

  for (const p of placements) {
    if (p.rehomingStatus === 'UNFUNDED_WAITLIST') {
      unfundedCount += 1;
    } else if (p.rehomingStatus === 'PLACED') {
      const fac = p.facilityId ? sanctById.get(p.facilityId) : undefined;
      if (fac?.accreditationTier === 'GOLD_STANDARD') bonus += 1.5;
      else if (fac?.accreditationTier === 'ACCREDITED') bonus += 1.0;
      else bonus += 0.5;
    }
  }

  const penalty = unfundedCount * 3.0;
  const welfareDelta = round1(clamp(bonus - penalty, -18, 12));
  const trustDelta = round1(clamp(bonus * 0.5 - unfundedCount * 2.5, -14, 8));
  return { welfareDelta, trustDelta, unfundedCount };
}

/**
 * Routes newly retired horses without breeding demand (or with career-ending vet flags)
 * into AftercarePlacement records during end-of-season rollover.
 */
export function routeRetireesToAftercare(params: {
  newlyRetiredHorses: Horse[];
  vetRecords?: VetInspectionRecord[];
  sanctuaries?: SanctuaryFacility[];
  endowment?: AftercareEndowmentState;
  seasonYear: number;
  existingPlacements?: AftercarePlacement[];
}): {
  placements: AftercarePlacement[];
  newPlacements: AftercarePlacement[];
  updatedSanctuaries: SanctuaryFacility[];
  updatedEndowment: AftercareEndowmentState;
} {
  const {
    newlyRetiredHorses,
    vetRecords = [],
    sanctuaries = createStarterSanctuaries(),
    endowment = createStarterAftercareEndowment(),
    seasonYear,
    existingPlacements = [],
  } = params;

  const flaggedHorseIds = new Set(
    vetRecords
      .filter((r) => r.status === 'MANDATORY_SCRATCH' || r.strideAsymmetry >= 72)
      .map((r) => r.horseId)
  );
  const existingHorseIds = new Set(existingPlacements.map((p) => p.horseId));

  let yieldPool = endowment.annualYieldUsd;
  const updatedSanctuaries = sanctuaries.map((s) => ({ ...s }));
  const newPlacements: AftercarePlacement[] = [];

  for (const horse of newlyRetiredHorses) {
    if (existingHorseIds.has(horse.id)) continue;

    const injuryFlagged = flaggedHorseIds.has(horse.id) || horse.stats.soundness < 55;
    const hasBreedingDemand =
      !injuryFlagged &&
      horse.sex !== 'GELDING' &&
      (horse.studFee >= 25_000 || horse.wins >= 3);

    const track: AftercareTrack = hasBreedingDemand
      ? 'STUD_OR_BROODMARE'
      : injuryFlagged
        ? 'ACCREDITED_SANCTUARY'
        : horse.age <= 6
          ? 'SPORT_HORSE_RETRAINING'
          : 'THERAPEUTIC_PARTNER';

    if (track === 'STUD_OR_BROODMARE') {
      newPlacements.push({
        id: `afc_${seasonYear}_${horse.id}`,
        horseId: horse.id,
        horseName: horse.name,
        discipline: horse.discipline,
        retiredSeasonYear: seasonYear,
        track,
        facilityId: null,
        grantAllocatedUsd: 0,
        rehomingStatus: 'PLACED',
      });
      continue;
    }

    const regionalFac =
      updatedSanctuaries.find(
        (s) => s.region === horse.homeRegion && s.occupiedSlots < s.capacity
      ) ?? updatedSanctuaries.find((s) => s.occupiedSlots < s.capacity);

    const grossGrant = GRANT_COST_BY_TRACK[track];
    const netEndowmentShare = Math.round(
      grossGrant * (1 - endowment.mandatorySyndicateMatchPct)
    );

    if (regionalFac && yieldPool >= netEndowmentShare) {
      yieldPool -= netEndowmentShare;
      regionalFac.occupiedSlots += 1;
      newPlacements.push({
        id: `afc_${seasonYear}_${horse.id}`,
        horseId: horse.id,
        horseName: horse.name,
        discipline: horse.discipline,
        retiredSeasonYear: seasonYear,
        track,
        facilityId: regionalFac.id,
        grantAllocatedUsd: grossGrant,
        rehomingStatus: 'PLACED',
      });
    } else {
      newPlacements.push({
        id: `afc_${seasonYear}_${horse.id}`,
        horseId: horse.id,
        horseName: horse.name,
        discipline: horse.discipline,
        retiredSeasonYear: seasonYear,
        track,
        facilityId: regionalFac?.id ?? null,
        grantAllocatedUsd: 0,
        rehomingStatus: 'UNFUNDED_WAITLIST',
      });
    }
  }

  return {
    placements: [...newPlacements, ...existingPlacements].slice(0, 120),
    newPlacements,
    updatedSanctuaries,
    updatedEndowment: {
      ...endowment,
      annualYieldUsd: Math.round(endowment.principalUsd * ENDOWMENT_ANNUAL_YIELD_RATE),
    },
  };
}

/** Funds an unfunded or transitioning AftercarePlacement into an accredited sanctuary. */
export function fundAftercarePlacement(params: {
  placement: AftercarePlacement;
  sanctuaries: SanctuaryFacility[];
  endowment: AftercareEndowmentState;
  horses: Horse[];
  targetTrack?: AftercareTrack;
}): {
  ok: boolean;
  error?: string;
  updatedPlacement?: AftercarePlacement;
  updatedSanctuaries?: SanctuaryFacility[];
  treasuryCostUsd: number;
  welfareBonus: number;
} {
  const { placement, sanctuaries, endowment, horses, targetTrack } = params;
  if (placement.rehomingStatus === 'PLACED') {
    return { ok: false, error: 'Horse is already placed.', treasuryCostUsd: 0, welfareBonus: 0 };
  }
  const chosenTrack =
    targetTrack ??
    (placement.track === 'STUD_OR_BROODMARE' ? 'ACCREDITED_SANCTUARY' : placement.track);
  const horse = horses.find((h) => h.id === placement.horseId);
  const preferredRegion: TravelRegion | undefined = horse?.homeRegion;
  const facility =
    sanctuaries.find((s) => s.id === placement.facilityId && s.occupiedSlots < s.capacity) ??
    sanctuaries.find((s) => s.region === preferredRegion && s.occupiedSlots < s.capacity) ??
    sanctuaries.find((s) => s.occupiedSlots < s.capacity);

  if (!facility) {
    return {
      ok: false,
      error: 'No sanctuary capacity available. Upgrade or add space in your region.',
      treasuryCostUsd: 0,
      welfareBonus: 0,
    };
  }

  const grossGrant = GRANT_COST_BY_TRACK[chosenTrack];
  const leagueNetGrant = Math.round(grossGrant * (1 - endowment.mandatorySyndicateMatchPct));

  const updatedSanctuaries = sanctuaries.map((s) =>
    s.id === facility.id ? { ...s, occupiedSlots: Math.min(s.capacity, s.occupiedSlots + 1) } : s
  );

  return {
    ok: true,
    updatedPlacement: {
      ...placement,
      track: chosenTrack,
      facilityId: facility.id,
      grantAllocatedUsd: grossGrant,
      rehomingStatus: 'PLACED',
    },
    updatedSanctuaries,
    treasuryCostUsd: leagueNetGrant,
    welfareBonus: facility.accreditationTier === 'GOLD_STANDARD' ? 2 : 1,
  };
}

/** Upgrades a sanctuary's accreditation tier (PROVISIONAL -> ACCREDITED -> GOLD_STANDARD). */
export function upgradeSanctuaryTier(sanctuary: SanctuaryFacility): {
  ok: boolean;
  error?: string;
  costUsd: number;
  updatedSanctuary?: SanctuaryFacility;
  welfareBonusDelta: number;
} {
  if (sanctuary.accreditationTier === 'GOLD_STANDARD') {
    return {
      ok: false,
      error: 'Facility already holds Gold Standard accreditation.',
      costUsd: 0,
      welfareBonusDelta: 0,
    };
  }
  const costUsd = SANCTUARY_UPGRADE_COST[sanctuary.accreditationTier];
  const nextTier: AccreditationTier =
    sanctuary.accreditationTier === 'PROVISIONAL' ? 'ACCREDITED' : 'GOLD_STANDARD';
  const nextWelfareBonus = nextTier === 'GOLD_STANDARD' ? 7 : 4;
  const nextCapacity = sanctuary.capacity + 4;
  return {
    ok: true,
    costUsd,
    welfareBonusDelta: nextWelfareBonus - sanctuary.welfareBonus,
    updatedSanctuary: {
      ...sanctuary,
      accreditationTier: nextTier,
      capacity: nextCapacity,
      welfareBonus: nextWelfareBonus,
    },
  };
}

/** Aggregates the player's live Commissioner Legacy Index for ranking vs. historical rivals. */
export function computePlayerLegacySummary(params: {
  seasonReports: SeasonReportCard[];
  tripleCrownLedger: TripleCrownLedgerEntry[];
  trackRecords: TrackRecordEntry[];
  aftercarePlacements: AftercarePlacement[];
  publicTrust: number;
  horseWelfareRating: number;
  currentSeasonYear: number;
}): {
  avgIntegrityScore: number;
  avgWelfareScore: number;
  peakHandleIndex: number;
  tripleCrownCount: number;
  recordsBrokenCount: number;
  aftercarePlacementRatePct: number;
  compositeLegacyIndex: number;
} {
  const {
    seasonReports,
    tripleCrownLedger,
    trackRecords,
    aftercarePlacements,
    publicTrust,
    horseWelfareRating,
  } = params;

  const avgForPillar = (pillar: 'INTEGRITY' | 'EQUINE_WELFARE' | 'HANDLE_GROWTH', fallback: number): number => {
    if (seasonReports.length === 0) return fallback;
    const sum = seasonReports.reduce((acc, r) => {
      const score = r.pillars.find((p) => p.pillar === pillar)?.score ?? fallback;
      return acc + score;
    }, 0);
    return round1(sum / seasonReports.length);
  };

  const avgIntegrityScore = avgForPillar('INTEGRITY', round1(publicTrust));
  const avgWelfareScore = avgForPillar('EQUINE_WELFARE', round1(horseWelfareRating));
  const peakHandleIndex =
    seasonReports.length === 0
      ? 72
      : Math.round(
          Math.max(
            ...seasonReports.map(
              (r) => r.pillars.find((p) => p.pillar === 'HANDLE_GROWTH')?.score ?? 70
            )
          )
        );
  const tripleCrownCount = tripleCrownLedger.length;
  const recordsBrokenCount = trackRecords.length;
  const aftercarePlacementRatePct = computePlacementRatePct(aftercarePlacements);

  const compositeLegacyIndex = round1(
    clamp(
      avgIntegrityScore * 0.3 +
        avgWelfareScore * 0.28 +
        peakHandleIndex * 0.22 +
        Math.min(100, aftercarePlacementRatePct) * 0.1 +
        Math.min(10, tripleCrownCount * 2.5 + recordsBrokenCount * 0.4),
      0,
      100
    )
  );

  return {
    avgIntegrityScore,
    avgWelfareScore,
    peakHandleIndex,
    tripleCrownCount,
    recordsBrokenCount,
    aftercarePlacementRatePct,
    compositeLegacyIndex,
  };
}
