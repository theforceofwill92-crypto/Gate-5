/**
 * Turf & Track Commissioner — Bloodstock Auction & Match-Race Promoter Types
 * Strict TypeScript schemas covering yearling sales lots, syndicate bidding events,
 * and bespoke Championship / Head-to-Head Match Race promotions.
 */

import type { HorseAptitudes } from './aptitudesAndTracks';
import type { TravelRegion } from './expansion';
import type { Discipline, RunningStyle, SurfaceType } from './racing';

export type PedigreeGrade =
  | 'BLUE_HEN_A+'
  | 'GRADED_A'
  | 'COMMERCIAL_B'
  | 'VALUE_C';

export type VetScopeStatus = 'CLEAN' | 'MINOR_NOTE' | 'RESERVE_FLAG';

export type AuctionLotStatus = 'UPCOMING' | 'IN_RING' | 'SOLD' | 'RNA_PASSED';

export interface AuctionLot {
  id: string;
  seasonYear: number;
  horseName: string;
  sex: 'COLT' | 'FILLY';
  sireName: string;
  damName: string;
  discipline: Discipline;
  homeRegion: TravelRegion;
  pedigreeGrade: PedigreeGrade;
  /** Physical conformation evaluation (1–100). */
  conformationScore: number;
  vetScopeStatus: VetScopeStatus;
  reservePriceUsd: number;
  currentBidUsd: number;
  highBidderSyndicateId: string | null;
  bidCount: number;
  status: AuctionLotStatus;
  /** Projected S–G aptitude matrix inherited from sire and dam lines. */
  projectedAptitudes?: HorseAptitudes;
  /** Pedigree cross synergy classification. */
  nickRating?: 'GOLD_NICK' | 'SOLID_CROSS' | 'OUTCROSS';
  /** Compact aptitude inheritance highlight label. */
  inheritanceSummary?: string;
  /** Inherited optimal race distance in furlongs. */
  optimalDistanceFurlongs?: number;
  /** Inherited running style. */
  runningStyle?: RunningStyle;
}

export interface AuctionBidEvent {
  id: string;
  lotId: string;
  syndicateId: string;
  amountUsd: number;
  round: number;
  timestampLabel: string;
}

export type MatchEventFormat =
  | 'HEAD_TO_HEAD_MATCH'
  | 'WEIGHT_FOR_AGE_SHOWCASE'
  | 'REGIONAL_INVITATIONAL';

export type MatchEventStatus = 'DRAFT' | 'ANNOUNCED' | 'COMPLETED';

export interface CustomMatchEvent {
  id: string;
  title: string;
  seasonYear: number;
  scheduledWeek: number;
  racecourseId: string;
  discipline: Discipline;
  surface: SurfaceType;
  distanceFurlongs: number;
  format: MatchEventFormat;
  invitedHorseIds: string[];
  /** Weight assigned in lbs keyed by horseId (reflecting age/sex allowances). */
  weightAllowanceLbs: Record<string, number>;
  guaranteedPurseUsd: number;
  sponsorSubsidyUsd: number;
  projectedHandleMultiplier: number;
  status: MatchEventStatus;
  winnerHorseId: string | null;
}
