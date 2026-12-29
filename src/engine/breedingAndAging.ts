/**
 * Turf & Track Commissioner — End-of-Season Aging, Stud Book & Breeding Engine
 * Pure TypeScript lifecycle processor that ages the roster, retires veterans and
 * injured runners to stud/broodmare duty, calculates stud fees from G1 triumphs,
 * produces inherited 2-year-old maiden crops, and flags Hall of Fame inductions.
 */

import type { HallOfFameEntry } from '../context/CommissionerContext';
import { routeRetireesToAftercare } from './aftercareAlmanacEngine';
import { generateYearlingAuctionCatalog } from './auctionPromoterEngine';
import { inheritHorseAptitudes } from './pedigreeInheritanceEngine';
import {
  buildTripleCrownLedgerEntry,
  generateOffSeasonRenewalTalks,
} from './renewalsRecordsEngine';
import type {
  AftercareEndowmentState,
  AftercarePlacement,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type { AuctionLot } from '../types/auctionAndPromoter';
import type { VetInspectionRecord } from '../types/expansion';
import type {
  BroadcastPartner,
  IntegrityCase,
  PostTimeSlot,
} from '../types/integrityAndMedia';
import type {
  Discipline,
  Horse,
  HorseSex,
  HumanActor,
  Racecourse,
  RunningStyle,
  ScheduledRace,
} from '../types/racing';
import type {
  MediaRenewalTalk,
  TripleCrownLedgerEntry,
} from '../types/renewalsAndRecords';

export interface EndOfSeasonInput {
  seasonYear: number;
  horses: Horse[];
  humans: HumanActor[];
  schedule: ScheduledRace[];
  existingHallOfFame: HallOfFameEntry[];
  activeDisciplines: Discipline[];
  /** Number of new 2-year-old maidens to generate each season (default 6). */
  foalCropSize?: number;
  /** Optional seed for deterministic breeding rolls. */
  seed?: number;
  /** Optional broadcast/integrity context for opening off-season MediaRenewalTalks. */
  broadcastPartners?: BroadcastPartner[];
  integrityCases?: IntegrityCase[];
  postTimeSlots?: PostTimeSlot[];
  racecourses?: Racecourse[];
  tripleCrownLedger?: TripleCrownLedgerEntry[];
  vetRecords?: VetInspectionRecord[];
  sanctuaries?: SanctuaryFacility[];
  aftercareEndowment?: AftercareEndowmentState;
  existingAftercarePlacements?: AftercarePlacement[];
}

export interface EndOfSeasonReport {
  newSeasonYear: number;
  horses: Horse[];
  newlyRetiredIds: string[];
  foalCrop: Horse[];
  auctionCatalog: AuctionLot[];
  newInductions: HallOfFameEntry[];
  tripleCrownWinners: { horseId: string; horseName: string; circuit: 'DIRT' | 'TURF' }[];
  newTripleCrownEntries: TripleCrownLedgerEntry[];
  renewalTalks: MediaRenewalTalk[];
  g1WinsByHorseId: Record<string, number>;
  aftercarePlacements: AftercarePlacement[];
  newAftercarePlacements: AftercarePlacement[];
  updatedSanctuaries: SanctuaryFacility[];
  updatedAftercareEndowment: AftercareEndowmentState;
  summaryLines: string[];
}

const FOAL_PREFIXES = [
  'Sovereign', 'Vellum', 'Gilded', 'Emerald', 'Alderney', 'Kensington', 'Bluegrass',
  'Meridian', 'Thistle', 'Calder', 'Lantern', 'Cotswold', 'Monarch', 'Beacon',
  'Wexford', 'Limestone', 'Copper', 'Ironwood', 'Briar', 'Harbor',
];

const FOAL_SUFFIXES = [
  'Charter', 'Verdict', 'Crown', 'Anthem', 'Ribbon', 'Stride', 'Compass',
  'Ledger', 'Lance', 'Beacon', 'Vow', 'Waltz', 'Arrow', 'Legacy',
  'Sentinel', 'Spark', 'Mist', 'Oath', 'Heritage', 'Banner',
];

const SYNDICATES = [
  'Harrington Bloodstock',
  'Vandenberg Turf Trust',
  'Kilkenny Racing Club',
  'St. James Thoroughbreds',
  'Bluegrass Legacy Syndicate',
  'Ashford Manor Stables',
  'Calderwood Harness Group',
  'High Plains Quarter Co.',
];

const RUNNING_STYLES: RunningStyle[] = ['FRONT_RUNNER', 'STALKER', 'CLOSER', 'DEEP_CLOSER'];

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 42;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampStat(val: number): number {
  return Math.max(45, Math.min(99, Math.round(val)));
}

/**
 * Counts G1 victories earned by each horse during the completed season schedule.
 */
export function countSeasonG1Wins(schedule: ScheduledRace[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const race of schedule) {
    if (race.grade !== 'G1' || race.results.length === 0) continue;
    const winner = race.results.find((r) => r.placedPosition === 1);
    if (winner) {
      counts[winner.horseId] = (counts[winner.horseId] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Detects whether any horse swept all 3 Dirt or Turf Triple Crown legs in the schedule.
 */
export function detectTripleCrownWinners(
  schedule: ScheduledRace[],
  horses: Horse[]
): { horseId: string; horseName: string; circuit: 'DIRT' | 'TURF' }[] {
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const winners: { horseId: string; horseName: string; circuit: 'DIRT' | 'TURF' }[] = [];

  for (const circuit of ['DIRT', 'TURF'] as const) {
    const discipline: Discipline = circuit === 'DIRT' ? 'FLAT_DIRT' : 'FLAT_TURF';
    const legs = schedule.filter((r) => r.isTripleCrownLeg && r.discipline === discipline);
    if (legs.length < 3 || legs.some((l) => l.results.length === 0)) continue;

    const legWinners = legs.map((l) => l.results.find((r) => r.placedPosition === 1)?.horseId);
    const candidate = legWinners[0];
    if (candidate && legWinners.every((id) => id === candidate)) {
      const horse = horsesById.get(candidate);
      winners.push({
        horseId: candidate,
        horseName: horse?.name ?? candidate,
        circuit,
      });
    }
  }

  return winners;
}

/**
 * Computes annual stud fee from G1 victories, career earnings, total wins, and ability.
 * Geldings, young fillies, and low-profile runners return $0.
 */
export function calculateStudFee(horse: Horse, g1Wins: number): number {
  if (horse.sex === 'GELDING') return 0;
  const ratingAvg =
    (horse.stats.speed +
      horse.stats.stamina +
      horse.stats.acceleration +
      horse.stats.jumpingOrGait +
      horse.stats.heart) /
    5;
  const base =
    g1Wins * 28_000 +
    Math.min(55_000, horse.wins * 4_200) +
    Math.min(45_000, Math.floor(horse.earnings / 80_000) * 1_500) +
    Math.max(0, ratingAvg - 78) * 1_800;

  if (base < 10_000) return 0;
  const sexMultiplier = horse.sex === 'STALLION' || horse.sex === 'COLT' ? 1.0 : 0.65;
  return Math.round((base * sexMultiplier) / 2_500) * 2_500;
}

function shouldRetire(horse: Horse): boolean {
  if (horse.isRetired) return false;
  if (horse.stats.soundness < 55) return true;
  if (horse.discipline === 'STEEPLECHASE') return horse.age >= 10;
  if (horse.discipline === 'HARNESS') return horse.age >= 8;
  return horse.age >= 7;
}

function generateInheritedStat(
  sireVal: number,
  damVal: number,
  rng: () => number
): number {
  // Blend sire (52%) + dam (42%) + modest development variance.
  const blended = sireVal * 0.52 + damVal * 0.42 + 6;
  const variance = (rng() - 0.45) * 14;
  return clampStat(blended + variance);
}

/**
 * Executes the full end-of-season lifecycle transition.
 */
export function processEndOfSeason(input: EndOfSeasonInput): EndOfSeasonReport {
  const {
    seasonYear,
    horses,
    humans,
    schedule,
    existingHallOfFame,
    activeDisciplines,
    foalCropSize = 6,
  } = input;

  const rng = createRng(input.seed ?? seasonYear * 7919 + horses.length * 101);
  const g1WinsByHorseId = countSeasonG1Wins(schedule);
  const tripleCrownWinners = detectTripleCrownWinners(schedule, horses);
  const tripleCrownSet = new Set(tripleCrownWinners.map((w) => w.horseId));
  const alreadyInducted = new Set(existingHallOfFame.map((e) => e.horseId));
  const trainers = humans.filter((h) => h.role === 'TRAINER');

  const newlyRetiredIds: string[] = [];
  const newInductions: HallOfFameEntry[] = [];

  // 1. Age every horse, evaluate retirements, update stud fees, and induct champions.
  const agedHorses: Horse[] = horses.map((horse) => {
    const nextAge = Math.min(18, horse.age + 1);
    const g1Count = g1WinsByHorseId[horse.id] ?? 0;
    const retiredNow = !horse.isRetired && shouldRetire({ ...horse, age: nextAge });
    if (retiredNow) newlyRetiredIds.push(horse.id);

    const isRetired = horse.isRetired || retiredNow;
    const nextSex: HorseSex =
      horse.sex === 'COLT' && nextAge >= 4
        ? 'STALLION'
        : horse.sex === 'FILLY' && nextAge >= 4
          ? 'MARE'
          : horse.sex;

    const updatedFee = isRetired
      ? Math.max(horse.studFee, calculateStudFee({ ...horse, age: nextAge, sex: nextSex }, g1Count))
      : horse.studFee;

    const updatedHorse: Horse = {
      ...horse,
      age: nextAge,
      sex: nextSex,
      isRetired,
      studFee: updatedFee,
      stats: {
        ...horse.stats,
        // Gentle soundness wear for older active runners; slight recovery for retired stock.
        soundness: isRetired
          ? Math.min(95, horse.stats.soundness + 4)
          : nextAge >= 6
            ? Math.max(40, horse.stats.soundness - 3)
            : horse.stats.soundness,
      },
    };

    // Induct multi-G1 winners or Triple Crown champions into the Hall of Fame.
    const isTripleCrown = tripleCrownSet.has(horse.id);
    if (!alreadyInducted.has(horse.id) && (isTripleCrown || g1Count >= 2)) {
      alreadyInducted.add(horse.id);
      const tcInfo = tripleCrownWinners.find((w) => w.horseId === horse.id);
      const citation = isTripleCrown
        ? `Immortalized after sweeping the ${seasonYear} ${tcInfo?.circuit ?? ''} Triple Crown.`
        : `Captured ${g1Count} Grade I championships in the ${seasonYear} season.`;

      newInductions.push({
        id: `hof_${horse.id}_${seasonYear}`,
        horseId: horse.id,
        horseName: horse.name,
        discipline: horse.discipline,
        sire: horse.sire,
        dam: horse.dam,
        inductedSeason: seasonYear,
        wins: updatedHorse.wins,
        careerStarts: updatedHorse.careerStarts,
        earnings: updatedHorse.earnings,
        citation,
      });
    }

    return updatedHorse;
  });

  // 2. Build breeding pools from retired stallions & mares (falling back to top active veterans).
  const retiredSires = agedHorses.filter(
    (h) => h.isRetired && (h.sex === 'STALLION' || h.sex === 'COLT')
  );
  const retiredDams = agedHorses.filter(
    (h) => h.isRetired && (h.sex === 'MARE' || h.sex === 'FILLY')
  );
  const fallbackSires = agedHorses.filter((h) => h.sex === 'STALLION' || h.sex === 'COLT');
  const fallbackDams = agedHorses.filter((h) => h.sex === 'MARE' || h.sex === 'FILLY');

  const existingNames = new Set(agedHorses.map((h) => h.name));
  const foalCrop: Horse[] = [];
  const discPool = activeDisciplines.length > 0 ? activeDisciplines : (['FLAT_TURF', 'FLAT_DIRT'] as Discipline[]);

  const tcChampionNames = new Set<string>([
    ...(input.tripleCrownLedger ?? []).map((e) => e.horseName),
    ...tripleCrownWinners.map((w) => w.horseName),
  ]);

  for (let i = 0; i < foalCropSize; i++) {
    const targetDisc = discPool[i % discPool.length];
    const sirePool = retiredSires.filter((s) => s.discipline === targetDisc);
    const damPool = retiredDams.filter((d) => d.discipline === targetDisc);

    const sire =
      sirePool[Math.floor(rng() * sirePool.length)] ??
      retiredSires[Math.floor(rng() * retiredSires.length)] ??
      fallbackSires[Math.floor(rng() * fallbackSires.length)] ??
      agedHorses[0];

    const dam =
      damPool[Math.floor(rng() * damPool.length)] ??
      retiredDams[Math.floor(rng() * retiredDams.length)] ??
      fallbackDams[Math.floor(rng() * fallbackDams.length)] ??
      agedHorses[agedHorses.length - 1];

    // Generate unique classic horse name.
    let foalName = `${FOAL_PREFIXES[Math.floor(rng() * FOAL_PREFIXES.length)]} ${FOAL_SUFFIXES[Math.floor(rng() * FOAL_SUFFIXES.length)]}`;
    let attempt = 0;
    while (existingNames.has(foalName) && attempt < 15) {
      foalName = `${FOAL_PREFIXES[Math.floor(rng() * FOAL_PREFIXES.length)]} ${FOAL_SUFFIXES[Math.floor(rng() * FOAL_SUFFIXES.length)]}`;
      attempt += 1;
    }
    if (existingNames.has(foalName)) {
      foalName = `${foalName} II`;
    }
    existingNames.add(foalName);

    const isColt = rng() >= 0.48;
    const disciplineTrainer =
      trainers.find((t) => t.disciplineSpecialty === targetDisc) ??
      trainers[i % Math.max(1, trainers.length)];

    const tcBonus = tcChampionNames.has(sire.name) || tcChampionNames.has(dam.name);
    const inherited = inheritHorseAptitudes(
      sire,
      dam,
      (input.seed ?? seasonYear * 97) + (i + 1) * 193,
      tcBonus
    );
    const nickStatBoost = inherited.nickRating === 'GOLD_NICK' ? 3 : 0;

    foalCrop.push({
      id: `hrs_foal_${seasonYear + 1}_${i + 1}`,
      name: foalName,
      age: 2,
      sex: isColt ? 'COLT' : 'FILLY',
      sire: sire.name,
      dam: dam.name,
      discipline: targetDisc,
      preferredSurface: sire.preferredSurface,
      preferredGoing: rng() < 0.5 ? sire.preferredGoing : dam.preferredGoing,
      optimalDistanceFurlongs: inherited.optimalDistanceFurlongs,
      runningStyle: inherited.runningStyle ?? RUNNING_STYLES[Math.floor(rng() * RUNNING_STYLES.length)],
      stats: {
        speed: clampStat(generateInheritedStat(sire.stats.speed, dam.stats.speed, rng) + nickStatBoost),
        stamina: clampStat(generateInheritedStat(sire.stats.stamina, dam.stats.stamina, rng) + nickStatBoost),
        acceleration: generateInheritedStat(sire.stats.acceleration, dam.stats.acceleration, rng),
        jumpingOrGait: generateInheritedStat(sire.stats.jumpingOrGait, dam.stats.jumpingOrGait, rng),
        heart: generateInheritedStat(sire.stats.heart, dam.stats.heart, rng),
        soundness: clampStat(84 + rng() * 14),
      },
      formString: '0-0-0-0-0',
      careerStarts: 0,
      wins: 0,
      places: 0,
      shows: 0,
      earnings: 0,
      trainerId: disciplineTrainer?.id ?? 'trn_01',
      ownerName: SYNDICATES[Math.floor(rng() * SYNDICATES.length)],
      isRetired: false,
      studFee: 0,
      homeRegion: dam.homeRegion,
      currentRegion: dam.homeRegion,
      syndicateId: dam.syndicateId ?? sire.syndicateId,
      aptitudes: inherited.aptitudes,
      nickRating: inherited.nickRating,
      inheritanceSummary: inherited.inheritanceSummary,
    });
  }

  const summaryLines: string[] = [
    `Aged ${agedHorses.length} registered horses into the ${seasonYear + 1} racing year.`,
    `${newlyRetiredIds.length} veteran/injured runner(s) transitioned to the Stud Book.`,
    `Registered ${foalCrop.length} new 2-year-old maiden prospects from active bloodlines.`,
  ];
  if (newInductions.length > 0) {
    summaryLines.push(
      `Hall of Fame inducted: ${newInductions.map((i) => i.horseName).join(', ')}.`
    );
  }

  const newTripleCrownEntries: TripleCrownLedgerEntry[] = [];
  if (input.racecourses) {
    for (const tc of tripleCrownWinners) {
      const entry = buildTripleCrownLedgerEntry({
        seasonYear,
        discipline: tc.circuit === 'DIRT' ? 'FLAT_DIRT' : 'FLAT_TURF',
        horseId: tc.horseId,
        horses: agedHorses,
        humans,
        schedule,
        racecourses: input.racecourses,
        postTimeSlots: input.postTimeSlots,
      });
      if (entry) newTripleCrownEntries.push(entry);
    }
  }

  const renewalTalks: MediaRenewalTalk[] =
    input.broadcastPartners && input.broadcastPartners.length > 0
      ? generateOffSeasonRenewalTalks({
          seasonYear: seasonYear + 1,
          broadcastPartners: input.broadcastPartners,
          integrityCases: input.integrityCases ?? [],
          postTimeSlots: input.postTimeSlots ?? [],
          schedule,
        })
      : [];

  if (renewalTalks.length > 0) {
    summaryLines.push(
      `Opened ${renewalTalks.length} off-season broadcast renewal negotiation(s) for Season ${seasonYear + 1}.`
    );
  }
  if (newTripleCrownEntries.length > 0) {
    summaryLines.push(
      `Logged ${newTripleCrownEntries.length} Triple Crown sweep(s) into the permanent archive ledger.`
    );
  }

  const auctionCatalog = generateYearlingAuctionCatalog({
    seasonYear: seasonYear + 1,
    horses: agedHorses,
    tripleCrownLedger: [...(input.tripleCrownLedger ?? []), ...newTripleCrownEntries],
    count: 8,
    seed: input.seed,
  });
  if (auctionCatalog.length > 0) {
    summaryLines.push(
      `Cataloged ${auctionCatalog.length} yearling lot(s) for the Season ${seasonYear + 1} Sales Ring.`
    );
  }

  const newlyRetiredSet = new Set(newlyRetiredIds);
  const newlyRetiredHorses = agedHorses.filter((h) => newlyRetiredSet.has(h.id));
  const aftercareResult = routeRetireesToAftercare({
    newlyRetiredHorses,
    vetRecords: input.vetRecords,
    sanctuaries: input.sanctuaries,
    endowment: input.aftercareEndowment,
    seasonYear,
    existingPlacements: input.existingAftercarePlacements,
  });
  if (aftercareResult.newPlacements.length > 0) {
    const waitlisted = aftercareResult.newPlacements.filter(
      (p) => p.rehomingStatus === 'UNFUNDED_WAITLIST'
    ).length;
    summaryLines.push(
      `Routed ${aftercareResult.newPlacements.length} retiree(s) to aftercare (${waitlisted} unfunded waitlist).`
    );
  }

  return {
    newSeasonYear: seasonYear + 1,
    horses: [...agedHorses, ...foalCrop],
    newlyRetiredIds,
    foalCrop,
    auctionCatalog,
    newInductions,
    tripleCrownWinners,
    newTripleCrownEntries,
    renewalTalks,
    g1WinsByHorseId,
    aftercarePlacements: aftercareResult.placements,
    newAftercarePlacements: aftercareResult.newPlacements,
    updatedSanctuaries: aftercareResult.updatedSanctuaries,
    updatedAftercareEndowment: aftercareResult.updatedEndowment,
    summaryLines,
  };
}
