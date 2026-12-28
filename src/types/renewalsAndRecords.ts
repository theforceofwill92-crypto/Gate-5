/**
 * Turf & Track Commissioner — Media Contract Renewals & Historical Ledger Types
 * Strict TypeScript schemas covering off-season broadcast renewal negotiations,
 * all-time Triple Crown honors, and venue/surface track-record history.
 */

import type { TravelRegion } from './expansion';
import type { Discipline, GoingCondition, SurfaceType } from './racing';

export type RenewalConcession =
  | 'NONE'
  | 'STRICT_CAW_CUTOFF'
  | 'ZERO_G1_CLASHES'
  | 'EXCLUSIVE_TRIPLE_CROWN_WINDOW';

export type RenewalStatus =
  | 'PENDING'
  | 'COUNTERED'
  | 'SIGNED'
  | 'WALKED_AWAY';

export interface MediaRenewalTalk {
  id: string;
  partnerId: string;
  seasonYear: number;
  /** Proposed deal duration in seasons (1–5). */
  contractYears: number;
  proposedAnnualRightsFee: number;
  proposedSimulcastShare: number;
  /** Fee haircut percentage attributable to sanctioned/open IntegrityCases. */
  integrityPenaltyPct: number;
  /** Fee premium percentage attributable to Triple Crown ratingMultiplier performance. */
  tripleCrownRatingBonusPct: number;
  requiredConcession: RenewalConcession;
  /** Remaining negotiation rounds before partner walks (1–3). */
  roundsRemaining: number;
  status: RenewalStatus;
}

export interface TripleCrownLedgerEntry {
  id: string;
  seasonYear: number;
  discipline: Discipline;
  region: TravelRegion;
  horseId: string;
  horseName: string;
  jockeyOrDriverName: string;
  trainerName: string;
  legRaceIds: string[];
  avgMarginLengths: number;
  peakRatingMultiplier: number;
}

export interface TrackRecordEntry {
  id: string;
  racecourseId: string;
  racecourseName: string;
  discipline: Discipline;
  surface: SurfaceType;
  distanceFurlongs: number;
  goingAtRecord: GoingCondition;
  timeSeconds: number;
  formattedTime: string;
  horseName: string;
  seasonYear: number;
  raceName: string;
}

export interface RenewalCounterInput {
  proposedAnnualRightsFee: number;
  contractYears: number;
  concedeRequirement: boolean;
}

export interface TrackRecordCheckResult {
  broken: boolean;
  newRecord: TrackRecordEntry | null;
  previousRecord: TrackRecordEntry | null;
  records: TrackRecordEntry[];
}
