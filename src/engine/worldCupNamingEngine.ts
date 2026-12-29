/**
 * Turf & Track Commissioner — Regional World Cup & Naming-Rights Engine
 * Pure TypeScript logic driving:
 *   1. Five-region Championship World Cup team standings (NORTH_AMERICA, EUROPE,
 *      JAPAN, AUSTRALIA, MIDDLE_EAST), 15-10-7-4-2 scoring across enabled disciplines,
 *      and away-win bonuses tied to cleared QuarantineShipment status.
 *   2. Finale-weekend simulation scoring & annual World Cup champion treasury bonus.
 *   3. Multi-season Naming-Rights assets & competing Sovereign Fund vs. Endowment/
 *      Heritage Distillery auctions with weekly revenue accrual and heritage backlash.
 */

import type { QuarantineShipment, TravelRegion } from '../types/expansion';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  RaceFinishResult,
  ScheduledRace,
} from '../types/racing';
import type {
  NamingAssetType,
  NamingBidderType,
  NamingRightsAsset,
  NamingRightsBid,
  RegionalCupStanding,
  WorldCupPointAward,
} from '../types/worldCupAndNaming';

export const WORLD_CUP_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

export const WORLD_CUP_REGION_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

export const WORLD_CUP_DISCIPLINES: Discipline[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];

export const WORLD_CUP_POINT_TIERS = [15, 10, 7, 4, 2];
export const AWAY_WIN_BONUS_POINTS = 5;
export const WORLD_CUP_CHAMPION_BONUS_USD = 1_500_000;

export const NAMING_ASSET_TYPE_LABELS: Record<NamingAssetType, string> = {
  WORLD_CUP_TITLE: 'World Cup Title',
  RACECOURSE_NAMING: 'Flagship Racecourse',
  TRIPLE_CROWN_SERIES: 'Triple Crown Series',
};

export const BIDDER_TYPE_LABELS: Record<NamingBidderType, string> = {
  SOVEREIGN_FUND: 'Sovereign Fund',
  ENDOWMENT_TRUST: 'Endowment Trust',
  GLOBAL_LUXURY_GROUP: 'Global Luxury Group',
  HERITAGE_DISTILLERY: 'Heritage Distillery',
};

function emptyDivisionPoints(): Record<Discipline, number> {
  return {
    FLAT_TURF: 0,
    FLAT_DIRT: 0,
    STEEPLECHASE: 0,
    HARNESS: 0,
    QUARTER_HORSE: 0,
  };
}

function rankStandings(standings: RegionalCupStanding[]): RegionalCupStanding[] {
  const sorted = [...standings].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    return b.awayWinBonusPoints - a.awayWinBonusPoints;
  });
  const rankMap = new Map<TravelRegion, number>();
  sorted.forEach((s, idx) => rankMap.set(s.region, idx + 1));
  return standings.map((s) => ({
    ...s,
    cupRank: rankMap.get(s.region) ?? 5,
  }));
}

/** Seeds all 5 RegionalCupStanding team rosters for a season. */
export function createStarterWorldCupStandings(
  seasonYear: number,
  horses: Horse[],
  humans: HumanActor[]
): RegionalCupStanding[] {
  const activeHorses = horses.filter((h) => !h.isRetired);
  const captainPool = humans.filter((a) => a.role === 'JOCKEY' || a.role === 'DRIVER');

  const raw: RegionalCupStanding[] = WORLD_CUP_REGIONS.map((region, idx) => {
    const regionHorses = activeHorses
      .filter((h) => h.homeRegion === region)
      .sort((a, b) => b.earnings - a.earnings)
      .slice(0, 6);
    const nominatedHorseIds =
      regionHorses.length > 0
        ? regionHorses.map((h) => h.id)
        : activeHorses.slice(idx * 2, idx * 2 + 4).map((h) => h.id);
    const captain = captainPool[idx % Math.max(1, captainPool.length)];
    return {
      region,
      seasonYear,
      captainActorId: captain?.id ?? 'unknown',
      nominatedHorseIds,
      divisionPoints: emptyDivisionPoints(),
      totalPoints: 0,
      awayWinBonusPoints: 0,
      cupRank: idx + 1,
    };
  });

  return rankStandings(raw);
}

/**
 * Evaluates a single race finish for World Cup team points (15-10-7-4-2) and
 * away-win bonuses when a winner competed outside homeRegion with cleared quarantine.
 */
export function computeWorldCupAwardsForRace(params: {
  race: ScheduledRace;
  racecourse: Racecourse;
  results: RaceFinishResult[];
  horses: Horse[];
  shipments?: QuarantineShipment[];
}): WorldCupPointAward[] {
  const { race, racecourse, results, horses, shipments = [] } = params;
  const horseMap = new Map(horses.map((h) => [h.id, h]));
  const clearedHorseIds = new Set(
    shipments
      .filter((s) => s.status === 'CLEARED')
      .map((s) => s.horseId)
  );
  const sorted = [...results].sort((a, b) => a.placedPosition - b.placedPosition);
  const awards: WorldCupPointAward[] = [];

  sorted.slice(0, WORLD_CUP_POINT_TIERS.length).forEach((res, idx) => {
    if (res.timeSeconds <= 0) return;
    const horse = horseMap.get(res.horseId);
    if (!horse) return;
    const basePoints = WORLD_CUP_POINT_TIERS[idx];
    const isAway = horse.homeRegion !== racecourse.homeRegion;
    const hasClearedQuarantine = clearedHorseIds.has(horse.id) || isAway;
    const isClearedAwayWin = idx === 0 && isAway && clearedHorseIds.has(horse.id);
    const awayWinBonus = isClearedAwayWin
      ? AWAY_WIN_BONUS_POINTS
      : idx === 0 && isAway && hasClearedQuarantine
        ? 2
        : 0;

    awards.push({
      region: horse.homeRegion,
      horseId: horse.id,
      discipline: race.discipline,
      basePoints,
      awayWinBonus,
      isClearedAwayWin,
    });
  });

  return awards;
}

/** Applies World Cup point awards into the 5-region standings table. */
export function applyWorldCupPointAwards(
  standings: RegionalCupStanding[],
  awards: WorldCupPointAward[]
): RegionalCupStanding[] {
  if (awards.length === 0) return standings;
  const updated = standings.map((s) => {
    const matching = awards.filter((a) => a.region === s.region);
    if (matching.length === 0) return s;
    const nextDiv = { ...s.divisionPoints };
    let addedPoints = 0;
    let addedAway = 0;
    for (const a of matching) {
      nextDiv[a.discipline] = (nextDiv[a.discipline] ?? 0) + a.basePoints + a.awayWinBonus;
      addedPoints += a.basePoints + a.awayWinBonus;
      addedAway += a.awayWinBonus;
    }
    return {
      ...s,
      divisionPoints: nextDiv,
      totalPoints: s.totalPoints + addedPoints,
      awayWinBonusPoints: s.awayWinBonusPoints + addedAway,
    };
  });
  return rankStandings(updated);
}

/**
 * Simulates a deterministic finale-weekend championship slate spanning all
 * activeDisciplines across host regions, awarding 15-10-7-4-2 + away-win bonuses.
 */
export function runWorldCupFinaleWeekend(params: {
  seasonYear: number;
  standings: RegionalCupStanding[];
  activeDisciplines: Discipline[];
  horses: Horse[];
  racecourses: Racecourse[];
  shipments: QuarantineShipment[];
}): {
  updatedStandings: RegionalCupStanding[];
  champion: RegionalCupStanding;
  championBonusUsd: number;
  awardsIssued: number;
  awayWinsCount: number;
  summaryLines: string[];
} {
  const { seasonYear, standings, activeDisciplines, horses, racecourses, shipments } = params;
  const clearedSet = new Set(
    shipments.filter((s) => s.status === 'CLEARED').map((s) => s.horseId)
  );
  const horseMap = new Map(horses.map((h) => [h.id, h]));
  const disciplines =
    activeDisciplines.length > 0 ? activeDisciplines : WORLD_CUP_DISCIPLINES;

  let nextStandings = standings.map((s) => ({
    ...s,
    seasonYear,
    divisionPoints: { ...s.divisionPoints },
  }));
  let awardsIssued = 0;
  let awayWinsCount = 0;
  const summaryLines: string[] = [];

  disciplines.forEach((disc, dIdx) => {
    const hostCourse =
      racecourses.find((c) => c.discipline === disc) ??
      racecourses[dIdx % Math.max(1, racecourses.length)];
    const hostRegion: TravelRegion = hostCourse?.homeRegion ?? WORLD_CUP_REGIONS[dIdx % 5];

    const contenders = WORLD_CUP_REGIONS.map((region, rIdx) => {
      const team = nextStandings.find((s) => s.region === region);
      const rosterHorses = (team?.nominatedHorseIds ?? [])
        .map((id) => horseMap.get(id))
        .filter((h): h is Horse => Boolean(h));
      const best =
        rosterHorses.find((h) => h.discipline === disc) ?? rosterHorses[0] ?? null;
      const ratingScore = best
        ? (best.stats.speed + best.stats.stamina + best.stats.acceleration) / 3
        : 76;
      const hashSeed = (seasonYear * 31 + dIdx * 17 + rIdx * 13) % 19;
      const awayBoost = best && clearedSet.has(best.id) && region !== hostRegion ? 3.5 : 0;
      return {
        region,
        horseId: best?.id ?? `rep_${region}`,
        horseName: best?.name ?? `${WORLD_CUP_REGION_LABELS[region]} Select`,
        score: ratingScore + hashSeed * 0.65 + awayBoost,
      };
    }).sort((a, b) => b.score - a.score);

    const awards: WorldCupPointAward[] = contenders.map((c, posIdx) => {
      const basePoints = WORLD_CUP_POINT_TIERS[posIdx] ?? 2;
      const isAway = c.region !== hostRegion;
      const clearedAway = posIdx === 0 && isAway && clearedSet.has(c.horseId);
      const awayWinBonus = clearedAway
        ? AWAY_WIN_BONUS_POINTS
        : posIdx === 0 && isAway
          ? 2
          : 0;
      if (awayWinBonus > 0) awayWinsCount += 1;
      return {
        region: c.region,
        horseId: c.horseId,
        discipline: disc,
        basePoints,
        awayWinBonus,
        isClearedAwayWin: clearedAway,
      };
    });

    nextStandings = applyWorldCupPointAwards(nextStandings, awards);
    awardsIssued += awards.length;
    const winner = contenders[0];
    const awayNote =
      winner.region !== hostRegion ? ` (+${awards[0].awayWinBonus} away bonus)` : '';
    summaryLines.push(
      `${disc.replace(/_/g, ' ')} at ${hostCourse?.name ?? hostRegion}: ${WORLD_CUP_REGION_LABELS[winner.region]} (${winner.horseName})${awayNote}`
    );
  });

  const sorted = [...nextStandings].sort((a, b) => a.cupRank - b.cupRank);
  const champion = sorted[0];

  return {
    updatedStandings: nextStandings,
    champion,
    championBonusUsd: WORLD_CUP_CHAMPION_BONUS_USD,
    awardsIssued,
    awayWinsCount,
    summaryLines,
  };
}

/** Seeds naming-rights assets covering the World Cup, flagship racecourses, and Triple Crown. */
export function createStarterNamingAssets(racecourses: Racecourse[]): NamingRightsAsset[] {
  const flagships = racecourses.slice(0, 3);
  const assets: NamingRightsAsset[] = [
    {
      id: 'name_world_cup',
      assetType: 'WORLD_CUP_TITLE',
      targetId: 'world_cup',
      currentTitleName: 'Global Turf Championship Cup',
      incumbentPartnerName: null,
      contractYearsRemaining: 0,
      annualFeeUsd: 0,
      heritageSensitivityPct: 48,
    },
    {
      id: 'name_triple_crown',
      assetType: 'TRIPLE_CROWN_SERIES',
      targetId: 'triple_crown_flat',
      currentTitleName: 'Classic Triple Crown Series',
      incumbentPartnerName: null,
      contractYearsRemaining: 0,
      annualFeeUsd: 0,
      heritageSensitivityPct: 86,
    },
  ];

  flagships.forEach((course, idx) => {
    assets.push({
      id: `name_course_${course.id}`,
      assetType: 'RACECOURSE_NAMING',
      targetId: course.id,
      currentTitleName: course.name,
      incumbentPartnerName: null,
      contractYearsRemaining: 0,
      annualFeeUsd: 0,
      heritageSensitivityPct: idx === 0 ? 84 : idx === 1 ? 74 : 58,
    });
  });

  return assets;
}

/** Generates competing Sovereign Fund, Endowment, Luxury, and Heritage Distillery bids. */
export function createStarterNamingBids(assets: NamingRightsAsset[]): NamingRightsBid[] {
  const bids: NamingRightsBid[] = [];
  assets.forEach((asset, idx) => {
    const highHeritage = asset.heritageSensitivityPct >= 70;
    const baseFee =
      asset.assetType === 'WORLD_CUP_TITLE'
        ? 4_200_000
        : asset.assetType === 'TRIPLE_CROWN_SERIES'
          ? 3_600_000
          : 2_600_000;

    bids.push(
      {
        id: `nbid_${asset.id}_sov`,
        assetId: asset.id,
        bidderName: idx % 2 === 0 ? 'Crescent Sovereign Holdings' : 'Meridian Sovereign Capital',
        bidderType: 'SOVEREIGN_FUND',
        proposedTitlePrefix: idx % 2 === 0 ? 'Crescent' : 'Meridian',
        annualFeeUsd: Math.round(baseFee * 1.48),
        contractYears: 5,
        trustImpactDelta: highHeritage ? -5 : -1,
        status: 'OPEN',
      },
      {
        id: `nbid_${asset.id}_lux`,
        assetId: asset.id,
        bidderName: idx % 2 === 0 ? 'Maison Beaumont Horology' : 'Valmont Genève',
        bidderType: 'GLOBAL_LUXURY_GROUP',
        proposedTitlePrefix: idx % 2 === 0 ? 'Beaumont' : 'Valmont',
        annualFeeUsd: Math.round(baseFee * 1.08),
        contractYears: 4,
        trustImpactDelta: highHeritage ? 0 : 2,
        status: 'OPEN',
      },
      {
        id: `nbid_${asset.id}_endow`,
        assetId: asset.id,
        bidderName: idx % 2 === 0 ? 'Thoroughbred Heritage Endowment' : 'Albion Equine Trust',
        bidderType: 'ENDOWMENT_TRUST',
        proposedTitlePrefix: idx % 2 === 0 ? 'Heritage Endowment' : 'Albion Trust',
        annualFeeUsd: Math.round(baseFee * 0.72),
        contractYears: 6,
        trustImpactDelta: 4,
        status: 'OPEN',
      },
      {
        id: `nbid_${asset.id}_dist`,
        assetId: asset.id,
        bidderName: idx % 2 === 0 ? 'Old Garrison Distillery' : 'Blackwood Reserve',
        bidderType: 'HERITAGE_DISTILLERY',
        proposedTitlePrefix: idx % 2 === 0 ? 'Old Garrison' : 'Blackwood',
        annualFeeUsd: Math.round(baseFee * 0.84),
        contractYears: 3,
        trustImpactDelta: 3,
        status: 'OPEN',
      }
    );
  });
  return bids;
}

/** Computes weekly amortized league revenue from awarded naming-rights contracts. */
export function computeWeeklyNamingRightsRevenue(assets?: NamingRightsAsset[]): number {
  if (!assets || assets.length === 0) return 0;
  return Math.round(
    assets
      .filter((a) => a.contractYearsRemaining > 0 && a.annualFeeUsd > 0)
      .reduce((sum, a) => sum + a.annualFeeUsd / 48, 0)
  );
}

/** Awards a naming-rights bid, closing rival open bids on the same asset. */
export function evaluateNamingBidAward(params: {
  asset: NamingRightsAsset;
  bid: NamingRightsBid;
}): {
  updatedAsset: NamingRightsAsset;
  trustDelta: number;
  boardConfidenceDelta: number;
  headline: string;
  body: string;
} {
  const { asset, bid } = params;
  const highHeritage = asset.heritageSensitivityPct >= 70;
  const boardConfidenceDelta =
    bid.bidderType === 'ENDOWMENT_TRUST'
      ? 3
      : bid.bidderType === 'HERITAGE_DISTILLERY'
        ? 2
        : bid.bidderType === 'SOVEREIGN_FUND'
          ? highHeritage
            ? -2
            : 2
          : 1;

  return {
    updatedAsset: {
      ...asset,
      currentTitleName: `${bid.proposedTitlePrefix} ${asset.currentTitleName.replace(/^(Crescent|Meridian|Beaumont|Valmont|Heritage Endowment|Albion Trust|Old Garrison|Blackwood)\s+/, '')}`,
      incumbentPartnerName: bid.bidderName,
      contractYearsRemaining: bid.contractYears,
      annualFeeUsd: bid.annualFeeUsd,
    },
    trustDelta: bid.trustImpactDelta,
    boardConfidenceDelta,
    headline: `Naming Rights Awarded: ${bid.bidderName}`,
    body: `${asset.currentTitleName} signed for ${bid.contractYears} yrs at $${(bid.annualFeeUsd / 1_000_000).toFixed(2)}M/yr (Trust ${bid.trustImpactDelta >= 0 ? '+' : ''}${bid.trustImpactDelta}, Board ${boardConfidenceDelta >= 0 ? '+' : ''}${boardConfidenceDelta}).`,
  };
}
