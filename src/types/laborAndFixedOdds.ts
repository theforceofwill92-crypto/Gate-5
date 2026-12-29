/**
 * Turf & Track Commissioner — Backstretch Labor Guilds & Fixed-Odds Bookmaker Types
 * Strict TypeScript schemas covering regional union bargaining units, fixed-odds
 * bookmaker licenses, integrity-feed compliance, and tote-vs-bookie split snapshots.
 */

import type { TravelRegion } from './expansion';

export type BackstretchGuildRole =
  | 'GROOMS_AND_HOTWALKERS'
  | 'EXERCISE_RIDERS'
  | 'OUTRIDERS_AND_GATE_CREW'
  | 'FARRIERS_AND_TRACK_CREW';

export type LaborGuildStatus =
  | 'HARMONY'
  | 'WORK_TO_RULE'
  | 'STRIKE_NOTICE'
  | 'ACTIVE_STOPPAGE';

export interface LaborGuildState {
  id: string;
  region: TravelRegion;
  role: BackstretchGuildRole;
  memberCount: number;
  /** Regional hourly wage index (80–140; 100 = baseline parity). */
  hourlyWageIndex: number;
  /** Dormitory housing & sanitation audit score (0–100). */
  dormitoryQualityScore: number;
  /** Unit morale score (0–100). */
  morale: number;
  /** Strike probability percentage (0–100). */
  strikeRiskPct: number;
  cbaExpiresSeasonYear: number;
  status: LaborGuildStatus;
}

export type BookmakerLicenseStatus = 'ACTIVE' | 'PROBATION' | 'SUSPENDED';

export interface FixedOddsOperator {
  id: string;
  operatorName: string;
  region: TravelRegion;
  licenseStatus: BookmakerLicenseStatus;
  /** Regulatory source-market fee percentage levied on turnover (0.04–0.15). */
  sourceMarketFeePct: number;
  /** Minimum fixed-odds bet liability required to accept retail wagers (USD). */
  minimumBetLiabilityUsd: number;
  /** Whether the operator streams live price ticks into integrity surveillance. */
  integrityFeedSubscribed: boolean;
  quarterlyTurnoverUsd: number;
  /** Estimated substitution share pulled from traditional pari-mutuel pools (0–0.35). */
  toteCannibalizationPct: number;
}

export interface ToteBookieSplitSnapshot {
  id: string;
  seasonYear: number;
  week: number;
  pariMutuelHandleUsd: number;
  fixedOddsTurnoverUsd: number;
  sourceMarketFeesCollectedUsd: number;
  netPurseFundingDeltaUsd: number;
}
