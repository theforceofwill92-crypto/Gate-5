/**
 * Turf & Track Commissioner — Yearling Auction & Match-Race Promoter Engine
 * Pure TypeScript logic driving:
 *   1. Yearling Sales Ring catalogs sourced from retired sires, dams, and
 *      TripleCrownLedgerEntry bloodlines, valued by pedigree, conformation, and vet scope.
 *   2. Agenda-aware multi-round syndicate bidding, hammer settlement into the 2YO crop,
 *      and league sales commission accounting.
 *   3. Bespoke Head-to-Head Match, Weight-for-Age Showcase, and Regional Invitational
 *      creation with automatic weight allowances and ScheduledRace calendar injection.
 */

import type { HorseAptitudes } from '../types/aptitudesAndTracks';
import {
  computeLotAptitudeReserveMultiplier,
  inheritHorseAptitudes,
  type NickRating,
} from './pedigreeInheritanceEngine';
import type {
  AuctionBidEvent,
  AuctionLot,
  AuctionLotStatus,
  CustomMatchEvent,
  MatchEventFormat,
  MatchEventStatus,
  PedigreeGrade,
  VetScopeStatus,
} from '../types/auctionAndPromoter';
import type { SyndicateFaction, TravelRegion } from '../types/expansion';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  RaceEntry,
  RunningStyle,
  ScheduledRace,
} from '../types/racing';
import type { TripleCrownLedgerEntry } from '../types/renewalsAndRecords';

export const SALES_COMMISSION_RATE = 0.05;

export const PEDIGREE_GRADE_LABELS: Record<PedigreeGrade, string> = {
  'BLUE_HEN_A+': 'Blue Hen A+',
  GRADED_A: 'Graded A',
  COMMERCIAL_B: 'Commercial B',
  VALUE_C: 'Value C',
};

export const VET_SCOPE_LABELS: Record<VetScopeStatus, string> = {
  CLEAN: 'Clean Scope',
  MINOR_NOTE: 'Minor Note',
  RESERVE_FLAG: 'Reserve Flag',
};

export const LOT_STATUS_LABELS: Record<AuctionLotStatus, string> = {
  UPCOMING: 'Upcoming',
  IN_RING: 'In Ring',
  SOLD: 'Sold',
  RNA_PASSED: 'RNA (Passed)',
};

export const MATCH_FORMAT_LABELS: Record<MatchEventFormat, string> = {
  HEAD_TO_HEAD_MATCH: 'Head-to-Head Match (2)',
  WEIGHT_FOR_AGE_SHOWCASE: 'Weight-for-Age Showcase (4–8)',
  REGIONAL_INVITATIONAL: 'Regional Invitational (4–10)',
};

export const MATCH_STATUS_LABELS: Record<MatchEventStatus, string> = {
  DRAFT: 'Draft',
  ANNOUNCED: 'Announced',
  COMPLETED: 'Completed',
};

const YEARLING_PREFIXES = [
  'Gilded', 'Emerald', 'Charter', 'Sovereign', 'Wexford', 'Cotswold',
  'Bluegrass', 'Alderney', 'Harbor', 'Vellum', 'Monarch', 'Thistle',
  'Meridian', 'Kensington', 'Limestone', 'Silver', 'Ironwood', 'Briar',
];

const YEARLING_SUFFIXES = [
  'Sovereign', 'Legacy', 'Compass', 'Banner', 'Stride', 'Anthem',
  'Ribbon', 'Oath', 'Lance', 'Beacon', 'Verdict', 'Waltz',
  'Arrow', 'Heritage', 'Crown', 'Spark', 'Ledger', 'Horizon',
];

const RUNNING_STYLES: RunningStyle[] = ['FRONT_RUNNER', 'STALKER', 'CLOSER', 'DEEP_CLOSER'];

const PEDIGREE_BASE_MULTIPLIER: Record<PedigreeGrade, number> = {
  'BLUE_HEN_A+': 2.35,
  GRADED_A: 1.55,
  COMMERCIAL_B: 1.0,
  VALUE_C: 0.62,
};

const VET_SCOPE_MULTIPLIER: Record<VetScopeStatus, number> = {
  CLEAN: 1.05,
  MINOR_NOTE: 0.86,
  RESERVE_FLAG: 0.64,
};

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 97;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTo10k(amount: number): number {
  return Math.max(20_000, Math.round(amount / 10_000) * 10_000);
}

/** Calculates a lot's reserve price from pedigree, conformation, scope, and sire stud fee. */
export function calculateReservePriceUsd(params: {
  pedigreeGrade: PedigreeGrade;
  conformationScore: number;
  vetScopeStatus: VetScopeStatus;
  sireStudFee: number;
  nickRating?: NickRating;
  projectedAptitudes?: HorseAptitudes;
}): number {
  const {
    pedigreeGrade,
    conformationScore,
    vetScopeStatus,
    sireStudFee,
    nickRating,
    projectedAptitudes,
  } = params;
  const studAnchor = Math.max(35_000, sireStudFee * 3.8);
  const confFactor = 0.62 + (clamp(conformationScore, 40, 100) / 100) * 0.78;
  const aptitudeFactor =
    nickRating || projectedAptitudes
      ? computeLotAptitudeReserveMultiplier(projectedAptitudes, nickRating)
      : 1.0;
  const raw =
    studAnchor *
    PEDIGREE_BASE_MULTIPLIER[pedigreeGrade] *
    confFactor *
    VET_SCOPE_MULTIPLIER[vetScopeStatus] *
    aptitudeFactor;
  return roundTo10k(clamp(raw, 40_000, 3_600_000));
}

/** Mints a seasonal Yearling Sales Ring catalog from retired stock and Triple Crown bloodlines. */
export function generateYearlingAuctionCatalog(params: {
  seasonYear: number;
  horses: Horse[];
  tripleCrownLedger?: TripleCrownLedgerEntry[];
  count?: number;
  seed?: number;
}): AuctionLot[] {
  const { seasonYear, horses, tripleCrownLedger = [], count = 8, seed } = params;
  if (horses.length === 0) return [];
  const rng = createRng(seed ?? seasonYear * 313 + count * 17);

  const tcHorseNames = new Set(tripleCrownLedger.map((e) => e.horseName));
  const sires = horses.filter((h) => h.sex === 'STALLION' || h.sex === 'COLT');
  const dams = horses.filter((h) => h.sex === 'MARE' || h.sex === 'FILLY');
  const sirePool = sires.length > 0 ? sires : horses;
  const damPool = dams.length > 0 ? dams : horses;
  const usedNames = new Set(horses.map((h) => h.name));

  const lots: AuctionLot[] = [];
  for (let i = 0; i < count; i++) {
    const sire = sirePool[Math.floor(rng() * sirePool.length)];
    const dam = damPool[Math.floor(rng() * damPool.length)];
    const tcBoost =
      tcHorseNames.has(sire.name) ||
      tcHorseNames.has(dam.name) ||
      tripleCrownLedger.length > 0 && i === 0;

    let name = `${YEARLING_PREFIXES[Math.floor(rng() * YEARLING_PREFIXES.length)]} ${YEARLING_SUFFIXES[Math.floor(rng() * YEARLING_SUFFIXES.length)]}`;
    let guard = 0;
    while (usedNames.has(name) && guard < 12) {
      name = `${YEARLING_PREFIXES[Math.floor(rng() * YEARLING_PREFIXES.length)]} ${YEARLING_SUFFIXES[Math.floor(rng() * YEARLING_SUFFIXES.length)]}`;
      guard += 1;
    }
    if (usedNames.has(name)) name = `${name} ${seasonYear % 100}`;
    usedNames.add(name);

    const conformationScore = Math.round(clamp(64 + rng() * 34, 52, 99));
    const scopeRoll = rng();
    const vetScopeStatus: VetScopeStatus =
      scopeRoll < 0.62 ? 'CLEAN' : scopeRoll < 0.88 ? 'MINOR_NOTE' : 'RESERVE_FLAG';

    let pedigreeGrade: PedigreeGrade = 'COMMERCIAL_B';
    if (tcBoost || (sire.studFee >= 95_000 && conformationScore >= 82)) {
      pedigreeGrade = 'BLUE_HEN_A+';
    } else if (sire.studFee >= 45_000 || conformationScore >= 85) {
      pedigreeGrade = 'GRADED_A';
    } else if (conformationScore < 72 || vetScopeStatus === 'RESERVE_FLAG') {
      pedigreeGrade = 'VALUE_C';
    }

    const inherited = inheritHorseAptitudes(
      sire,
      dam,
      (seed ?? seasonYear * 313) + (i + 1) * 149,
      tcBoost
    );

    const reservePriceUsd = calculateReservePriceUsd({
      pedigreeGrade,
      conformationScore,
      vetScopeStatus,
      sireStudFee: Math.max(sire.studFee, tcBoost ? 140_000 : 25_000),
      nickRating: inherited.nickRating,
      projectedAptitudes: inherited.aptitudes,
    });

    const homeRegion: TravelRegion =
      i === 0 && tripleCrownLedger[0] ? tripleCrownLedger[0].region : sire.homeRegion;

    lots.push({
      id: `lot_${seasonYear}_${i + 1}`,
      seasonYear,
      horseName: name,
      sex: rng() >= 0.46 ? 'COLT' : 'FILLY',
      sireName: tcBoost && tripleCrownLedger[0] ? tripleCrownLedger[0].horseName : sire.name,
      damName: dam.name,
      discipline: sire.discipline,
      homeRegion,
      pedigreeGrade,
      conformationScore,
      vetScopeStatus,
      reservePriceUsd,
      currentBidUsd: 0,
      highBidderSyndicateId: null,
      bidCount: 0,
      status: i === 0 ? 'IN_RING' : 'UPCOMING',
      projectedAptitudes: inherited.aptitudes,
      nickRating: inherited.nickRating,
      inheritanceSummary: inherited.inheritanceSummary,
      optimalDistanceFurlongs: inherited.optimalDistanceFurlongs,
      runningStyle: inherited.runningStyle,
    });
  }

  return lots;
}

/**
 * Executes one syndicate bidding round on an AuctionLot driven by each SyndicateFaction's
 * agenda (PURSE_INFLATION, GLOBAL_EXCHANGE, WELFARE_FIRST, DEREGULATE_MEDICATION).
 */
export function runAuctionRoundForLot(params: {
  lot: AuctionLot;
  syndicates: SyndicateFaction[];
  round: number;
  seed?: number;
}): { updatedLot: AuctionLot; bidEvents: AuctionBidEvent[] } {
  const { lot, syndicates, round, seed } = params;
  if (lot.status === 'SOLD' || lot.status === 'RNA_PASSED' || syndicates.length === 0) {
    return { updatedLot: lot, bidEvents: [] };
  }

  const rng = createRng(seed ?? round * 97 + lot.bidCount * 53 + lot.reservePriceUsd % 997);
  let currentBid = lot.currentBidUsd > 0 ? lot.currentBidUsd : roundTo10k(lot.reservePriceUsd * 0.58);
  let highBidder = lot.highBidderSyndicateId;
  let bidCount = lot.bidCount;
  const events: AuctionBidEvent[] = [];

  for (const syn of syndicates) {
    if (syn.id === highBidder) continue;

    // Agenda shapes max willingness-to-pay relative to reserve.
    let willingnessMult = 1.05;
    if (syn.agenda === 'PURSE_INFLATION' && lot.pedigreeGrade === 'BLUE_HEN_A+') {
      willingnessMult = 1.38;
    } else if (syn.agenda === 'GLOBAL_EXCHANGE' && lot.homeRegion !== 'NORTH_AMERICA') {
      willingnessMult = 1.32;
    } else if (syn.agenda === 'WELFARE_FIRST') {
      willingnessMult = lot.vetScopeStatus === 'CLEAN' ? 1.24 : 0.72;
    } else if (syn.agenda === 'DEREGULATE_MEDICATION') {
      willingnessMult = lot.conformationScore >= 80 ? 1.22 : 0.92;
    }

    const ceiling = roundTo10k(lot.reservePriceUsd * willingnessMult * (0.9 + (syn.satisfaction / 100) * 0.25));
    const step = currentBid >= 500_000 ? 50_000 : 25_000;
    const candidateBid = bidCount === 0 ? currentBid : currentBid + step;

    if (candidateBid <= ceiling && rng() < 0.72) {
      currentBid = candidateBid;
      highBidder = syn.id;
      bidCount += 1;
      events.push({
        id: `bid_${lot.id}_r${round}_${events.length}_${Date.now()}`,
        lotId: lot.id,
        syndicateId: syn.id,
        amountUsd: candidateBid,
        round,
        timestampLabel: `R${round} · Call ${bidCount}`,
      });
    }
  }

  return {
    updatedLot: {
      ...lot,
      currentBidUsd: bidCount > 0 ? currentBid : lot.currentBidUsd,
      highBidderSyndicateId: highBidder,
      bidCount,
      status: 'IN_RING',
    },
    bidEvents: events,
  };
}

/** Closes bidding on a lot: SOLD (minting a 2YO Horse) if reserve met, or RNA_PASSED. */
export function hammerAuctionLot(params: {
  lot: AuctionLot;
  syndicates: SyndicateFaction[];
  humans: HumanActor[];
}): {
  updatedLot: AuctionLot;
  newHorse: Horse | null;
  commissionUsd: number;
} {
  const { lot, syndicates, humans } = params;
  if (lot.currentBidUsd >= lot.reservePriceUsd && lot.highBidderSyndicateId) {
    const syn = syndicates.find((s) => s.id === lot.highBidderSyndicateId);
    const trainers = humans.filter((h) => h.role === 'TRAINER');
    const matchedTrainer =
      trainers.find((t) => t.disciplineSpecialty === lot.discipline) ?? trainers[0];
    const baseStat = clamp(66 + Math.round((lot.conformationScore - 60) * 0.65), 55, 92);
    const pedigreeBoost =
      lot.pedigreeGrade === 'BLUE_HEN_A+'
        ? 9
        : lot.pedigreeGrade === 'GRADED_A'
          ? 5
          : lot.pedigreeGrade === 'COMMERCIAL_B'
            ? 2
            : 0;
    const soundness =
      lot.vetScopeStatus === 'CLEAN' ? 92 : lot.vetScopeStatus === 'MINOR_NOTE' ? 81 : 70;

    const newHorse: Horse = {
      id: `hrs_sale_${lot.seasonYear}_${lot.id}`,
      name: lot.horseName,
      age: 2,
      sex: lot.sex,
      sire: lot.sireName,
      dam: lot.damName,
      discipline: lot.discipline,
      preferredSurface: lot.discipline === 'FLAT_DIRT' || lot.discipline === 'QUARTER_HORSE' ? 'DIRT' : 'TURF',
      preferredGoing: 'GOOD',
      optimalDistanceFurlongs:
        lot.optimalDistanceFurlongs ??
        (lot.discipline === 'QUARTER_HORSE' ? 2 : lot.discipline === 'STEEPLECHASE' ? 18 : 9),
      runningStyle:
        lot.runningStyle ?? RUNNING_STYLES[lot.conformationScore % RUNNING_STYLES.length],
      stats: {
        speed: clamp(baseStat + pedigreeBoost, 50, 96),
        stamina: clamp(baseStat + Math.round(pedigreeBoost * 0.8), 50, 95),
        acceleration: clamp(baseStat + Math.round(pedigreeBoost * 0.9), 50, 95),
        jumpingOrGait: clamp(baseStat, 50, 93),
        heart: clamp(baseStat + pedigreeBoost, 50, 96),
        soundness,
      },
      formString: '0-0-0-0-0',
      careerStarts: 0,
      wins: 0,
      places: 0,
      shows: 0,
      earnings: 0,
      trainerId: matchedTrainer?.id ?? 'trn_01',
      ownerName: syn?.name ?? 'Private Buyer',
      isRetired: false,
      studFee: 0,
      homeRegion: lot.homeRegion,
      currentRegion: lot.homeRegion,
      syndicateId: lot.highBidderSyndicateId,
      aptitudes: lot.projectedAptitudes,
      nickRating: lot.nickRating,
      inheritanceSummary: lot.inheritanceSummary,
    };

    return {
      updatedLot: { ...lot, status: 'SOLD' },
      newHorse,
      commissionUsd: Math.round(lot.currentBidUsd * SALES_COMMISSION_RATE),
    };
  }

  return {
    updatedLot: { ...lot, status: 'RNA_PASSED' },
    newHorse: null,
    commissionUsd: 0,
  };
}

/** Computes cumulative league auction sales commission across sold lots. */
export function calculateSalesCommissionUsd(lots?: AuctionLot[]): number {
  if (!Array.isArray(lots) || lots.length === 0) return 0;
  return lots
    .filter((l) => l.status === 'SOLD')
    .reduce((sum, l) => sum + Math.round(l.currentBidUsd * SALES_COMMISSION_RATE), 0);
}

/** Computes weight-for-age & sex allowances (in lbs) for invited showcase runners. */
export function computeWeightAllowanceLbs(horses: Horse[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const h of horses) {
    let lbs = 126;
    if (h.age <= 2) lbs -= 12;
    else if (h.age === 3) lbs -= 6;
    else if (h.age === 4) lbs -= 2;
    if (h.sex === 'FILLY' || h.sex === 'MARE') lbs -= 5;
    result[h.id] = Math.max(108, lbs);
  }
  return result;
}

/** Estimates projected handle multiplier from star ratings & cross-region rivalry heat. */
export function estimateMatchHandleMultiplier(
  invitedHorses: Horse[],
  format: MatchEventFormat
): number {
  if (invitedHorses.length === 0) return 1.0;
  const avgStar =
    invitedHorses.reduce((sum, h) => sum + (h.stats.speed * 0.55 + h.stats.heart * 0.45), 0) /
    invitedHorses.length;
  const uniqueRegions = new Set(invitedHorses.map((h) => h.homeRegion)).size;
  const formatBase =
    format === 'HEAD_TO_HEAD_MATCH'
      ? 1.55
      : format === 'WEIGHT_FOR_AGE_SHOWCASE'
        ? 1.38
        : 1.3;
  const starBoost = ((avgStar - 70) / 30) * 0.28;
  const rivalryBoost = Math.max(0, uniqueRegions - 1) * 0.14;
  return Math.round(clamp(formatBase + starBoost + rivalryBoost, 1.05, 2.45) * 100) / 100;
}

/** Builds a validated CustomMatchEvent with computed weight allowances & handle multiplier. */
export function createCustomMatchEvent(params: {
  title: string;
  seasonYear: number;
  scheduledWeek: number;
  racecourse: Racecourse;
  discipline: Discipline;
  distanceFurlongs: number;
  format: MatchEventFormat;
  invitedHorses: Horse[];
  guaranteedPurseUsd: number;
  sponsorSubsidyUsd: number;
}): CustomMatchEvent {
  const {
    title,
    seasonYear,
    scheduledWeek,
    racecourse,
    discipline,
    distanceFurlongs,
    format,
    invitedHorses,
    guaranteedPurseUsd,
    sponsorSubsidyUsd,
  } = params;
  return {
    id: `match_${seasonYear}_${Date.now()}`,
    title: title.trim() || 'Commissioner Championship Showcase',
    seasonYear,
    scheduledWeek: Math.max(1, Math.min(48, Math.round(scheduledWeek))),
    racecourseId: racecourse.id,
    discipline,
    surface: racecourse.surface,
    distanceFurlongs: Math.max(2, distanceFurlongs),
    format,
    invitedHorseIds: invitedHorses.map((h) => h.id),
    weightAllowanceLbs: computeWeightAllowanceLbs(invitedHorses),
    guaranteedPurseUsd: Math.max(250_000, Math.round(guaranteedPurseUsd)),
    sponsorSubsidyUsd: Math.max(0, Math.round(Math.min(sponsorSubsidyUsd, guaranteedPurseUsd))),
    projectedHandleMultiplier: estimateMatchHandleMultiplier(invitedHorses, format),
    status: 'ANNOUNCED',
    winnerHorseId: null,
  };
}

/** Injects an announced CustomMatchEvent directly into the ScheduledRace calendar. */
export function buildScheduledRaceFromMatchEvent(params: {
  event: CustomMatchEvent;
  horses: Horse[];
  humans: HumanActor[];
}): ScheduledRace {
  const { event, horses, humans } = params;
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const eligibleActors = humans
    .filter((h) => (h.role === 'JOCKEY' || h.role === 'DRIVER') && h.suspensionWeeks === 0)
    .sort((a, b) => b.skill - a.skill);

  const entries: RaceEntry[] = event.invitedHorseIds
    .map((horseId, idx): RaceEntry | null => {
      const horse = horsesById.get(horseId);
      if (!horse) return null;
      const actor = eligibleActors[idx % Math.max(1, eligibleActors.length)];
      return {
        horseId,
        jockeyOrDriverId: actor?.id ?? 'jck_01',
        postPosition: idx + 1,
        carriedWeightLbs: event.weightAllowanceLbs[horseId] ?? 126,
        morningLineDecimal: 2.5 + idx * 0.8,
        morningLineLabel: idx === 0 ? '3-2' : `${idx + 2}-1`,
      };
    })
    .filter((e): e is RaceEntry => e !== null);

  return {
    id: `race_${event.id}`,
    name: event.title,
    week: event.scheduledWeek,
    racecourseId: event.racecourseId,
    discipline: event.discipline,
    grade: 'G1',
    distanceFurlongs: event.distanceFurlongs,
    purse: event.guaranteedPurseUsd,
    isTripleCrownLeg: false,
    entries,
    results: [],
    inquiryTriggered: false,
  };
}
