/**
 * Turf & Track Commissioner — Regional World Cup & Naming-Rights Types
 * Strict TypeScript schemas covering 5-region championship team standings,
 * flagship venue/series naming-rights assets, and competing sovereign vs.
 * endowment/heritage sponsorship bids.
 */

import type { TravelRegion } from './expansion';
import type { Discipline } from './racing';

export interface RegionalCupStanding {
  region: TravelRegion;
  seasonYear: number;
  captainActorId: string;
  nominatedHorseIds: string[];
  divisionPoints: Record<Discipline, number>;
  totalPoints: number;
  awayWinBonusPoints: number;
  /** Team rank (1–5). */
  cupRank: number;
}

export type NamingAssetType =
  | 'WORLD_CUP_TITLE'
  | 'RACECOURSE_NAMING'
  | 'TRIPLE_CROWN_SERIES';

export interface NamingRightsAsset {
  id: string;
  assetType: NamingAssetType;
  targetId: string;
  currentTitleName: string;
  incumbentPartnerName: string | null;
  contractYearsRemaining: number;
  annualFeeUsd: number;
  /** Cultural & historical sensitivity rating (0–100; >= 70 triggers sovereign backlash). */
  heritageSensitivityPct: number;
}

export type NamingBidderType =
  | 'SOVEREIGN_FUND'
  | 'ENDOWMENT_TRUST'
  | 'GLOBAL_LUXURY_GROUP'
  | 'HERITAGE_DISTILLERY';

export type NamingBidStatus = 'OPEN' | 'AWARDED' | 'REJECTED';

export interface NamingRightsBid {
  id: string;
  assetId: string;
  bidderName: string;
  bidderType: NamingBidderType;
  proposedTitlePrefix: string;
  annualFeeUsd: number;
  /** Proposed multi-season contract term (2–6 years). */
  contractYears: number;
  /** Net public trust delta applied upon award (negative for sovereign bids on high-heritage assets). */
  trustImpactDelta: number;
  status: NamingBidStatus;
}

export interface WorldCupPointAward {
  region: TravelRegion;
  horseId: string;
  discipline: Discipline;
  basePoints: number;
  awayWinBonus: number;
  isClearedAwayWin: boolean;
}
