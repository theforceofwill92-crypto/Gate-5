/**
 * Turf & Track Commissioner — Aftercare Endowment & Historical Almanac Types
 * Strict TypeScript schemas covering accredited equine sanctuaries, retiree placements,
 * permanent aftercare endowment funding, and historical rival commissioner benchmarks.
 */

import type { TravelRegion } from './expansion';
import type { Discipline } from './racing';

export type AftercareTrack =
  | 'STUD_OR_BROODMARE'
  | 'ACCREDITED_SANCTUARY'
  | 'SPORT_HORSE_RETRAINING'
  | 'THERAPEUTIC_PARTNER';

export type AccreditationTier =
  | 'PROVISIONAL'
  | 'ACCREDITED'
  | 'GOLD_STANDARD';

export type RehomingStatus =
  | 'TRANSITIONING'
  | 'PLACED'
  | 'UNFUNDED_WAITLIST';

export interface SanctuaryFacility {
  id: string;
  name: string;
  region: TravelRegion;
  capacity: number;
  occupiedSlots: number;
  annualUpkeepUsd: number;
  accreditationTier: AccreditationTier;
  /** Welfare score bonus conferred per accredited placement / audit. */
  welfareBonus: number;
}

export interface AftercarePlacement {
  id: string;
  horseId: string;
  horseName: string;
  discipline: Discipline;
  retiredSeasonYear: number;
  track: AftercareTrack;
  facilityId: string | null;
  grantAllocatedUsd: number;
  rehomingStatus: RehomingStatus;
}

export interface AftercareEndowmentState {
  principalUsd: number;
  /** Share of pari-mutuel handle takeout dedicated to aftercare (0.005–0.03). */
  takeoutContributionPct: number;
  annualYieldUsd: number;
  /** Mandatory syndicate matching share for funded retiree transition grants (0–1). */
  mandatorySyndicateMatchPct: number;
}

export interface RivalCommissionerBenchmark {
  id: string;
  name: string;
  eraLabel: string;
  jurisdiction: string;
  seasonsServed: number;
  avgIntegrityScore: number;
  avgWelfareScore: number;
  peakHandleIndex: number;
  tripleCrownCount: number;
  compositeLegacyIndex: number;
}
