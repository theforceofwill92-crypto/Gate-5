/**
 * Turf & Track Commissioner — Hospitality, Sponsorship & Anti-Doping Lab Engine
 * Pure TypeScript logic driving:
 *   1. Tiered venue capacity/pricing profiles across all Racecourses & 5 marquee
 *      sponsor deals attached to flagship G1 / Triple Crown cards.
 *   2. Weather-adjusted attendance & F&B/ticket revenue honoring Pick 6 carryover
 *      excitement and RegionalWeatherFront rainfall/wind drag (covered Turf Club
 *      and Owners' Suites hold steady in storms).
 *   3. Longitudinal BiologicalPassport tracking, commissioner-tuned weekly barn-raid
 *      intensity, targeted out-of-competition & hair-follicle sampling, and A/B
 *      split-sample chain-of-custody rulings.
 */

import { getRegionalWeatherDrag } from './filmRoomWeatherEngine';
import { createIntegrityCaseFromDopingSample } from './integrityMediaEngine';
import type { RegionalWeatherFront } from '../types/filmRoomAndWeather';
import type {
  AntiDopingSample,
  ASampleResult,
  BiologicalPassport,
  HospitalityTier,
  MarqueeSponsorDeal,
  PassportRiskBand,
  SampleCollectionType,
  SponsorSector,
  VenueHospitalityProfile,
} from '../types/hospitalityAndAntiDoping';
import type { IntegrityCase } from '../types/integrityAndMedia';
import type { ExoticPoolConfig } from '../types/reciprocityAndExotics';
import type { Horse, Racecourse, ScheduledRace } from '../types/racing';

export const HOSPITALITY_TIERS: HospitalityTier[] = [
  'GENERAL_ADMISSION',
  'GRANDSTAND_RESERVED',
  'TURF_CLUB_DINING',
  'OWNERS_PRIVATE_SUITES',
];

export const HOSPITALITY_TIER_LABELS: Record<HospitalityTier, string> = {
  GENERAL_ADMISSION: 'General Admission',
  GRANDSTAND_RESERVED: 'Grandstand Reserved',
  TURF_CLUB_DINING: 'Turf Club Dining',
  OWNERS_PRIVATE_SUITES: "Owners' Private Suites",
};

export const SPONSOR_SECTOR_LABELS: Record<SponsorSector, string> = {
  LUXURY_TIMEPIECE: 'Luxury Timepiece',
  THOROUGHBRED_INSURANCE: 'Thoroughbred Insurance',
  BOURBON_DISTILLERY: 'Bourbon Distillery',
  PRIVATE_AVIATION: 'Private Aviation',
  AGRI_SCIENCE: 'Agri-Science',
};

export const COLLECTION_TYPE_LABELS: Record<SampleCollectionType, string> = {
  OUT_OF_COMPETITION_BARN: 'Barn Raid (OOC)',
  POST_RACE_TEST_BARN: 'Post-Race Test Barn',
  HAIR_FOLLICLE_ARCHIVE: 'Hair Follicle Archive',
};

const FNB_SPEND_PER_GUEST: Record<HospitalityTier, number> = {
  GENERAL_ADMISSION: 28,
  GRANDSTAND_RESERVED: 54,
  TURF_CLUB_DINING: 185,
  OWNERS_PRIVATE_SUITES: 340,
};

const PROHIBITED_SUBSTANCE_CLASSES = [
  'Class 2 Bronchodilator (Clenbuterol)',
  'Class 1 Erythropoiesis Agent (EPO Analog)',
  'Class 2 Corticosteroid Over-Threshold',
  'Class 3 Anabolic Metabolite',
];

const STARTER_SPONSORS: {
  id: string;
  brandName: string;
  sector: SponsorSector;
  titleFeeUsd: number;
  activationBonusUsd: number;
  minAttendanceTarget: number;
  minIntegrityScore: number;
}[] = [
  {
    id: 'spn_chronos',
    brandName: 'Vacheron Atelier',
    sector: 'LUXURY_TIMEPIECE',
    titleFeeUsd: 1_450_000,
    activationBonusUsd: 420_000,
    minAttendanceTarget: 42_000,
    minIntegrityScore: 76,
  },
  {
    id: 'spn_equishield',
    brandName: 'EquiShield Underwriters',
    sector: 'THOROUGHBRED_INSURANCE',
    titleFeeUsd: 980_000,
    activationBonusUsd: 260_000,
    minAttendanceTarget: 32_000,
    minIntegrityScore: 80,
  },
  {
    id: 'spn_bluegrass',
    brandName: 'Old Limestone Reserve',
    sector: 'BOURBON_DISTILLERY',
    titleFeeUsd: 1_200_000,
    activationBonusUsd: 350_000,
    minAttendanceTarget: 48_000,
    minIntegrityScore: 72,
  },
  {
    id: 'spn_wingspan',
    brandName: 'Meridian Air Charter',
    sector: 'PRIVATE_AVIATION',
    titleFeeUsd: 1_100_000,
    activationBonusUsd: 310_000,
    minAttendanceTarget: 36_000,
    minIntegrityScore: 78,
  },
  {
    id: 'spn_veritas',
    brandName: 'Helios Equine Biotech',
    sector: 'AGRI_SCIENCE',
    titleFeeUsd: 860_000,
    activationBonusUsd: 240_000,
    minAttendanceTarget: 28_000,
    minIntegrityScore: 82,
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function deterministicUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function makeChainOfCustodyCode(seasonYear: number, week: number, horseId: string, seq: number): string {
  const suffix = horseId.slice(-4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  return `COC-${seasonYear}W${String(week).padStart(2, '0')}-${suffix}-${String(seq % 999).padStart(3, '0')}`;
}

/** Seeds VenueHospitalityProfile rows for every licensed Racecourse. */
export function createStarterVenueHospitality(racecourses: Racecourse[]): VenueHospitalityProfile[] {
  return racecourses.map((course) => {
    const baseTotal = Math.round((24_000 + course.prestige * 11_500) / 500) * 500;
    const general = Math.round(baseTotal * 0.56);
    const grandstand = Math.round(baseTotal * 0.28);
    const turfClub = Math.round(baseTotal * 0.11);
    const suites = Math.max(400, baseTotal - general - grandstand - turfClub);
    const level = Math.max(1, Math.min(5, Math.round(course.prestige / 1.1)));

    return {
      racecourseId: course.id,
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
  });
}

/** Seeds 5 marquee sponsorship contracts attached to flagship G1 and Triple Crown legs. */
export function createStarterMarqueeSponsors(schedule: ScheduledRace[]): MarqueeSponsorDeal[] {
  const marqueeRaces = [
    ...schedule.filter((r) => r.isTripleCrownLeg),
    ...schedule.filter((r) => !r.isTripleCrownLeg && r.grade === 'G1'),
    ...schedule.filter((r) => r.grade === 'G2'),
  ];
  const uniqueIds: string[] = [];
  for (const race of marqueeRaces) {
    if (!uniqueIds.includes(race.id)) uniqueIds.push(race.id);
    if (uniqueIds.length >= STARTER_SPONSORS.length) break;
  }

  return STARTER_SPONSORS.map((cfg, idx) => ({
    id: cfg.id,
    brandName: cfg.brandName,
    sector: cfg.sector,
    sponsoredRaceId: uniqueIds[idx] ?? schedule[0]?.id ?? `race_fallback_${idx}`,
    titleFeeUsd: cfg.titleFeeUsd,
    minAttendanceTarget: cfg.minAttendanceTarget,
    minIntegrityScore: cfg.minIntegrityScore,
    activationBonusUsd: cfg.activationBonusUsd,
    status: 'ACTIVE',
  }));
}

/** Seeds baseline BiologicalPassport rows for every horse in the registry. */
export function createStarterBioPassports(horses: Horse[], seasonYear: number): BiologicalPassport[] {
  return horses.map((horse, idx) => {
    const u1 = deterministicUnit(seasonYear * 13 + idx * 7);
    const u2 = deterministicUnit(seasonYear * 29 + idx * 11);
    const anomalyRoll = deterministicUnit(seasonYear * 43 + idx * 19);
    const anomalyZScore =
      anomalyRoll > 0.9 ? round2(2.4 + (anomalyRoll - 0.9) * 14) : anomalyRoll > 0.74 ? round2(1.45 + (anomalyRoll - 0.74) * 5.2) : round2(0.15 + u1 * 1.1);
    const riskBand: PassportRiskBand =
      anomalyZScore >= 2.4 ? 'FLAGGED' : anomalyZScore >= 1.45 ? 'ELEVATED_WATCH' : 'NORMAL';

    return {
      horseId: horse.id,
      baselineHematocritPct: round1(38.5 + u1 * 5.2),
      baselineCortisolIndex: round1(42 + u2 * 16),
      lastOutOfCompWeek: null,
      anomalyZScore,
      riskBand,
    };
  });
}

/** Ensures every active horse has a BiologicalPassport without losing existing telemetry. */
export function syncBioPassports(
  horses: Horse[],
  existing: BiologicalPassport[],
  seasonYear: number
): BiologicalPassport[] {
  const byHorseId = new Map(existing.map((p) => [p.horseId, p]));
  const starter = createStarterBioPassports(horses, seasonYear);
  return starter.map((seed) => byHorseId.get(seed.horseId) ?? seed);
}

export interface RaceAttendanceSnapshot {
  raceId: string;
  racecourseId: string;
  tierAttendance: Record<HospitalityTier, number>;
  totalAttendance: number;
  ticketRevenueUsd: number;
  fnbRevenueUsd: number;
  totalHospitalityRevenueUsd: number;
  openAirWeatherMult: number;
  coveredWeatherMult: number;
  pick6Boost: number;
}

/**
 * Computes weather-adjusted attendance and ticket + F&B revenue across all 4 tiers.
 * Covered TURF_CLUB_DINING and OWNERS_PRIVATE_SUITES hold steady during rain fronts.
 */
export function calculateRaceHospitalitySnapshot(params: {
  race: ScheduledRace;
  course: Racecourse;
  profile: VenueHospitalityProfile;
  week: number;
  exoticPools?: ExoticPoolConfig[];
  weatherFronts?: RegionalWeatherFront[];
  publicTrust: number;
}): RaceAttendanceSnapshot {
  const { race, course, profile, week, exoticPools, weatherFronts, publicTrust } = params;
  const gradeDemand = race.isTripleCrownLeg
    ? 0.96
    : race.grade === 'G1'
      ? 0.86
      : race.grade === 'G2'
        ? 0.72
        : race.grade === 'G3'
          ? 0.61
          : 0.48;

  const pick6 = exoticPools?.find((p) => p.poolType === 'PICK_6_JACKPOT');
  const pick6Boost =
    pick6 && pick6.carryoverPoolUsd > 0
      ? round2(clamp(1 + (pick6.carryoverPoolUsd / 1_500_000) * 0.22, 1.0, 1.24))
      : 1.0;

  const weatherDrag = getRegionalWeatherDrag({ course, week, weatherFronts });
  const trustFactor = 0.82 + (clamp(publicTrust, 0, 100) / 100) * 0.28;
  const upgradeFactor = 0.9 + profile.hospitalityUpgradeLevel * 0.045;

  const tierAttendance: Record<HospitalityTier, number> = {
    GENERAL_ADMISSION: 0,
    GRANDSTAND_RESERVED: 0,
    TURF_CLUB_DINING: 0,
    OWNERS_PRIVATE_SUITES: 0,
  };
  let ticketRevenueUsd = 0;
  let fnbRevenueUsd = 0;

  for (const tier of HOSPITALITY_TIERS) {
    const isCovered = tier === 'TURF_CLUB_DINING' || tier === 'OWNERS_PRIVATE_SUITES';
    const weatherMult = isCovered
      ? weatherDrag.coveredAttendanceMultiplier
      : weatherDrag.openAirAttendanceMultiplier;
    // Price sensitivity gently tempers demand if ticket prices are hiked well past baseline.
    const nominal = (tier === 'GENERAL_ADMISSION' ? 34 : tier === 'GRANDSTAND_RESERVED' ? 120 : tier === 'TURF_CLUB_DINING' ? 380 : 1200);
    const priceRatio = profile.avgTicketPriceUsd[tier] / nominal;
    const priceElasticity = clamp(1.12 - (priceRatio - 1) * 0.38, 0.55, 1.18);
    const cap = profile.tierCapacities[tier];
    const fill = clamp(
      gradeDemand * pick6Boost * weatherMult * trustFactor * upgradeFactor * priceElasticity,
      0.18,
      1.0
    );
    const guests = Math.round(cap * fill);
    tierAttendance[tier] = guests;
    ticketRevenueUsd += Math.round(guests * profile.avgTicketPriceUsd[tier]);
    fnbRevenueUsd += Math.round(guests * FNB_SPEND_PER_GUEST[tier] * (isCovered ? 1.08 : 0.94));
  }

  const totalAttendance = HOSPITALITY_TIERS.reduce((sum, t) => sum + tierAttendance[t], 0);
  const fnbMarginRevenueUsd = Math.round(fnbRevenueUsd * 0.38);

  return {
    raceId: race.id,
    racecourseId: course.id,
    tierAttendance,
    totalAttendance,
    ticketRevenueUsd,
    fnbRevenueUsd: fnbMarginRevenueUsd,
    totalHospitalityRevenueUsd: ticketRevenueUsd + fnbMarginRevenueUsd,
    openAirWeatherMult: weatherDrag.openAirAttendanceMultiplier,
    coveredWeatherMult: weatherDrag.coveredAttendanceMultiplier,
    pick6Boost,
  };
}

/** Computes aggregate weekly gate + F&B margin revenue and updated profiles for economyEngine.ts. */
export function computeWeeklyHospitalityRevenue(params: {
  weekRaces: ScheduledRace[];
  racecourses: Racecourse[];
  venueHospitality?: VenueHospitalityProfile[];
  marqueeSponsors?: MarqueeSponsorDeal[];
  week: number;
  exoticPools?: ExoticPoolConfig[];
  weatherFronts?: RegionalWeatherFront[];
  publicTrust: number;
}): {
  gateAndHospitalityRevenueUsd: number;
  sponsorRevenueUsd: number;
  snapshots: RaceAttendanceSnapshot[];
  updatedProfiles: VenueHospitalityProfile[];
} {
  const {
    weekRaces,
    racecourses,
    venueHospitality,
    marqueeSponsors = [],
    week,
    exoticPools,
    weatherFronts,
    publicTrust,
  } = params;
  if (!venueHospitality || venueHospitality.length === 0) {
    return {
      gateAndHospitalityRevenueUsd: 0,
      sponsorRevenueUsd: 0,
      snapshots: [],
      updatedProfiles: [],
    };
  }

  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const profileMap = new Map(venueHospitality.map((p) => [p.racecourseId, p]));
  const snapshots: RaceAttendanceSnapshot[] = [];
  let gateAndHospitalityRevenueUsd = 0;

  for (const race of weekRaces) {
    const course = coursesById.get(race.racecourseId);
    const profile = profileMap.get(race.racecourseId);
    if (!course || !profile) continue;
    const snap = calculateRaceHospitalitySnapshot({
      race,
      course,
      profile,
      week,
      exoticPools,
      weatherFronts,
      publicTrust,
    });
    snapshots.push(snap);
    gateAndHospitalityRevenueUsd += snap.totalHospitalityRevenueUsd;
    profileMap.set(course.id, {
      ...profile,
      lastAttendance: snap.totalAttendance,
      lastGateRevenueUsd: snap.totalHospitalityRevenueUsd,
    });
  }

  const weekRaceIds = new Set(weekRaces.map((r) => r.id));
  const activeSponsorsThisWeek = marqueeSponsors.filter(
    (s) => s.status !== 'BREACHED_MORALITY_CLAUSE' && weekRaceIds.has(s.sponsoredRaceId)
  );
  const sponsorRevenueUsd = Math.round(
    activeSponsorsThisWeek.reduce((sum, s) => sum + s.titleFeeUsd * 0.25, 0)
  );

  return {
    gateAndHospitalityRevenueUsd: Math.round(gateAndHospitalityRevenueUsd),
    sponsorRevenueUsd,
    snapshots,
    updatedProfiles: venueHospitality.map((p) => profileMap.get(p.racecourseId) ?? p),
  };
}

/**
 * Evaluates MarqueeSponsorDeal activations after a week's races conclude, paying
 * activationBonusUsd when attendance and integrity thresholds are met, or triggering
 * BREACHED_MORALITY_CLAUSE on confirmed doping/integrity scandals.
 */
export function evaluateWeeklySponsorActivations(params: {
  marqueeSponsors: MarqueeSponsorDeal[];
  weekSnapshots: RaceAttendanceSnapshot[];
  publicTrust: number;
  confirmedPositiveHorseIds: Set<string>;
  schedule: ScheduledRace[];
}): {
  updatedSponsors: MarqueeSponsorDeal[];
  bonusPayoutUsd: number;
  events: { headline: string; body: string; category: 'ECONOMY' | 'STEWARDS' }[];
} {
  const { marqueeSponsors, weekSnapshots, publicTrust, confirmedPositiveHorseIds, schedule } = params;
  const snapByRace = new Map(weekSnapshots.map((s) => [s.raceId, s]));
  const racesById = new Map(schedule.map((r) => [r.id, r]));
  let bonusPayoutUsd = 0;
  const events: { headline: string; body: string; category: 'ECONOMY' | 'STEWARDS' }[] = [];

  const updatedSponsors = marqueeSponsors.map((deal) => {
    if (deal.status !== 'ACTIVE') return deal;
    const race = racesById.get(deal.sponsoredRaceId);
    const hasDopingScandal =
      race && race.entries.some((e) => confirmedPositiveHorseIds.has(e.horseId));
    if (hasDopingScandal) {
      events.push({
        category: 'STEWARDS',
        headline: `Sponsor Morality Clause Triggered: ${deal.brandName}`,
        body: `Confirmed anti-doping positive on ${race?.name ?? deal.sponsoredRaceId} breached sponsor standards.`,
      });
      return { ...deal, status: 'BREACHED_MORALITY_CLAUSE' as const };
    }

    const snap = snapByRace.get(deal.sponsoredRaceId);
    if (
      snap &&
      snap.totalAttendance >= deal.minAttendanceTarget &&
      publicTrust >= deal.minIntegrityScore
    ) {
      bonusPayoutUsd += deal.activationBonusUsd;
      events.push({
        category: 'ECONOMY',
        headline: `Sponsor Bonus Earned: ${deal.brandName}`,
        body: `${snap.totalAttendance.toLocaleString()} guests & Integrity ${publicTrust}/100 unlocked +$${deal.activationBonusUsd.toLocaleString()} activation bonus.`,
      });
      return { ...deal, status: 'BONUS_EARNED' as const };
    }
    return deal;
  });

  return { updatedSponsors, bonusPayoutUsd, events };
}

/** Upgrades a venue's hospitality level (1–5), expanding Turf Club & Suite capacities. */
export function upgradeVenueHospitalityProfile(profile: VenueHospitalityProfile): {
  updated: VenueHospitalityProfile;
  upgradeCostUsd: number;
} {
  if (profile.hospitalityUpgradeLevel >= 5) {
    return { updated: profile, upgradeCostUsd: 0 };
  }
  const nextLevel = profile.hospitalityUpgradeLevel + 1;
  const upgradeCostUsd = 1_250_000 + nextLevel * 450_000;
  const turfAdd = 650;
  const suiteAdd = 220;
  const tierCapacities: Record<HospitalityTier, number> = {
    GENERAL_ADMISSION: profile.tierCapacities.GENERAL_ADMISSION,
    GRANDSTAND_RESERVED: profile.tierCapacities.GRANDSTAND_RESERVED + 400,
    TURF_CLUB_DINING: profile.tierCapacities.TURF_CLUB_DINING + turfAdd,
    OWNERS_PRIVATE_SUITES: profile.tierCapacities.OWNERS_PRIVATE_SUITES + suiteAdd,
  };
  return {
    upgradeCostUsd,
    updated: {
      ...profile,
      hospitalityUpgradeLevel: nextLevel,
      tierCapacities,
      totalCapacity: HOSPITALITY_TIERS.reduce((sum, t) => sum + tierCapacities[t], 0),
    },
  };
}

/** Checks whether a horse is currently under a provisional anti-doping hold. */
export function isHorseProvisionallySuspended(
  horseId: string,
  dopingSamples?: AntiDopingSample[]
): boolean {
  if (!dopingSamples || dopingSamples.length === 0) return false;
  return dopingSamples.some(
    (s) => s.horseId === horseId && s.provisionalSuspensionActive
  );
}

/** Collects an AntiDopingSample (barn raid, post-race, or hair follicle archive) and updates passport. */
export function collectAntiDopingSample(params: {
  horse: Horse;
  passport: BiologicalPassport;
  collectionType: SampleCollectionType;
  seasonYear: number;
  week: number;
  seq: number;
}): {
  sample: AntiDopingSample;
  updatedPassport: BiologicalPassport;
  costUsd: number;
} {
  const { horse, passport, collectionType, seasonYear, week, seq } = params;
  const roll = deterministicUnit(seasonYear * 97 + week * 41 + seq * 19 + horse.stats.speed);
  const riskBump =
    passport.riskBand === 'FLAGGED' ? 0.34 : passport.riskBand === 'ELEVATED_WATCH' ? 0.14 : 0.02;
  const sensitivityBump = collectionType === 'HAIR_FOLLICLE_ARCHIVE' ? 0.12 : 0.04;
  const adverseChance = riskBump + sensitivityBump;

  let aSampleResult: ASampleResult = 'NEGATIVE';
  let detectedSubstanceClass: string | null = null;
  let provisionalSuspensionActive = false;

  if (roll < adverseChance) {
    aSampleResult = 'ADVERSE_ANALYTICAL';
    detectedSubstanceClass =
      PROHIBITED_SUBSTANCE_CLASSES[seq % PROHIBITED_SUBSTANCE_CLASSES.length];
    provisionalSuspensionActive = true;
  } else if (roll < adverseChance + 0.16) {
    aSampleResult = 'ATYPICAL_FINDING';
    detectedSubstanceClass = 'Borderline Biomarker Variance';
  }

  const nextZ =
    aSampleResult === 'ADVERSE_ANALYTICAL'
      ? round2(Math.max(passport.anomalyZScore, 2.75))
      : aSampleResult === 'ATYPICAL_FINDING'
        ? round2(clamp(passport.anomalyZScore + 0.45, 0.8, 2.35))
        : round2(clamp(passport.anomalyZScore * 0.72, 0.1, 1.35));
  const riskBand: PassportRiskBand =
    nextZ >= 2.4 ? 'FLAGGED' : nextZ >= 1.45 ? 'ELEVATED_WATCH' : 'NORMAL';

  const costUsd =
    collectionType === 'HAIR_FOLLICLE_ARCHIVE'
      ? 24_000
      : collectionType === 'OUT_OF_COMPETITION_BARN'
        ? 14_000
        : 8_500;

  return {
    costUsd,
    sample: {
      id: `smp_${horse.id}_w${week}_${seq}`,
      horseId: horse.id,
      trainerId: horse.trainerId,
      week,
      collectionType,
      chainOfCustodyCode: makeChainOfCustodyCode(seasonYear, week, horse.id, seq),
      aSampleResult,
      bSampleStatus: 'NOT_REQUESTED',
      detectedSubstanceClass,
      provisionalSuspensionActive,
    },
    updatedPassport: {
      ...passport,
      lastOutOfCompWeek: collectionType === 'POST_RACE_TEST_BARN' ? passport.lastOutOfCompWeek : week,
      anomalyZScore: nextZ,
      riskBand,
    },
  };
}

/**
 * Executes Split B-Sample confirmation analysis.
 * Confirmed positive spawns an IntegrityCase, lifts provisional status into formal sanction,
 * and boosts publicTrust; cleared negative restores standing immediately.
 */
export function analyzeSplitBSample(params: {
  sample: AntiDopingSample;
  passport: BiologicalPassport;
  schedule: ScheduledRace[];
  seasonYear: number;
  currentWeek: number;
}): {
  updatedSample: AntiDopingSample;
  updatedPassport: BiologicalPassport;
  spawnedIntegrityCase: IntegrityCase | null;
  trustDelta: number;
  fineUsd: number;
  headline: string;
  body: string;
} {
  const { sample, passport, schedule, seasonYear, currentWeek } = params;
  const confirmRoll = deterministicUnit(
    seasonYear * 61 + currentWeek * 23 + sample.chainOfCustodyCode.length * 17
  );
  // High-Z-score passports confirm positive more frequently (~72%), borderline clears (~50%).
  const confirmThreshold = passport.anomalyZScore >= 2.4 ? 0.72 : 0.45;
  const confirmed = confirmRoll < confirmThreshold;

  if (confirmed) {
    const linkedRace =
      schedule.find((r) => r.entries.some((e) => e.horseId === sample.horseId)) ?? schedule[0];
    const spawnedIntegrityCase = createIntegrityCaseFromDopingSample({
      sampleId: sample.id,
      raceId: linkedRace?.id ?? `race_doping_w${currentWeek}`,
      openedWeek: currentWeek,
      trainerId: sample.trainerId,
      evidenceScore: Math.round(clamp(74 + passport.anomalyZScore * 8, 72, 98)),
    });
    return {
      updatedSample: {
        ...sample,
        bSampleStatus: 'CONFIRMED_POSITIVE',
        provisionalSuspensionActive: true,
      },
      updatedPassport: {
        ...passport,
        riskBand: 'FLAGGED',
        anomalyZScore: round2(Math.max(passport.anomalyZScore, 2.9)),
      },
      spawnedIntegrityCase,
      trustDelta: 3,
      fineUsd: 35_000,
      headline: `B-Sample CONFIRMED POSITIVE (${sample.chainOfCustodyCode})`,
      body: `${sample.detectedSubstanceClass ?? 'Prohibited agent'} confirmed. Integrity case opened, affected purse held pending disqualification.`,
    };
  }

  return {
    updatedSample: {
      ...sample,
      bSampleStatus: 'CLEARED_NEGATIVE',
      provisionalSuspensionActive: false,
    },
    updatedPassport: {
      ...passport,
      riskBand: 'NORMAL',
      anomalyZScore: round2(clamp(passport.anomalyZScore * 0.45, 0.1, 1.1)),
    },
    spawnedIntegrityCase: null,
    trustDelta: 1,
    fineUsd: 0,
    headline: `B-Sample CLEARED NEGATIVE (${sample.chainOfCustodyCode})`,
    body: 'Split analysis failed to replicate A-sample finding; provisional suspension lifted and full racing standing restored.',
  };
}

/** Runs weekly random barn-raid out-of-competition testing scaled by commissioner intensity (0–5). */
export function runWeeklyRandomBarnRaids(params: {
  horses: Horse[];
  passports: BiologicalPassport[];
  intensity: number;
  seasonYear: number;
  week: number;
  existingSamplesCount: number;
}): {
  newSamples: AntiDopingSample[];
  updatedPassports: BiologicalPassport[];
  totalLabCostUsd: number;
} {
  const { horses, passports, intensity, seasonYear, week, existingSamplesCount } = params;
  const activeHorses = horses.filter((h) => !h.isRetired);
  const count = Math.min(activeHorses.length, Math.max(0, Math.round(intensity)));
  if (count === 0) {
    return { newSamples: [], updatedPassports: passports, totalLabCostUsd: 0 };
  }

  // Prioritize elevated/flagged horses and horses untested for longest window.
  const passportByHorse = new Map(passports.map((p) => [p.horseId, p]));
  const ranked = [...activeHorses].sort((a, b) => {
    const pa = passportByHorse.get(a.id);
    const pb = passportByHorse.get(b.id);
    const za = pa?.anomalyZScore ?? 0;
    const zb = pb?.anomalyZScore ?? 0;
    const wa = week - (pa?.lastOutOfCompWeek ?? -10);
    const wb = week - (pb?.lastOutOfCompWeek ?? -10);
    return zb * 10 + wb - (za * 10 + wa);
  });

  const newSamples: AntiDopingSample[] = [];
  let totalLabCostUsd = 0;

  ranked.slice(0, count).forEach((horse, idx) => {
    const passport = passportByHorse.get(horse.id);
    if (!passport) return;
    const res = collectAntiDopingSample({
      horse,
      passport,
      collectionType: 'OUT_OF_COMPETITION_BARN',
      seasonYear,
      week,
      seq: existingSamplesCount + idx + 1,
    });
    newSamples.push(res.sample);
    passportByHorse.set(horse.id, res.updatedPassport);
    totalLabCostUsd += res.costUsd;
  });

  return {
    newSamples,
    updatedPassports: passports.map((p) => passportByHorse.get(p.horseId) ?? p),
    totalLabCostUsd,
  };
}
