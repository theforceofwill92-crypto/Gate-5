/**
 * Turf & Track Commissioner — International Licensing Reciprocity & Exotic Pools Types
 * Strict TypeScript schemas covering bilateral reciprocity treaties, cross-border
 * guest permit requests, exotic pool configurations, and jackpot carryover snapshots.
 */

import type { TravelRegion } from './expansion';

export type TreatyStatus =
  | 'FULL_RECIPROCITY'
  | 'PROVISIONAL'
  | 'SUSPENDED';

export interface ReciprocityTreaty {
  id: string;
  originRegion: TravelRegion;
  hostRegion: TravelRegion;
  mutualBanEnforcement: boolean;
  guestPermitFeeUsd: number;
  stewardExchangeActive: boolean;
  status: TreatyStatus;
}

export type LicenseRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'DENIED_RECIPROCITY'
  | 'TEMPORARY_STAY';

export interface CrossBorderLicenseRequest {
  id: string;
  actorId: string;
  originRegion: TravelRegion;
  targetRegion: TravelRegion;
  targetRaceId: string;
  requestedWeek: number;
  activeSuspensionDays: number;
  /** Steward endorsement score from origin jurisdiction (0–100). */
  stewardReferralScore: number;
  status: LicenseRequestStatus;
}

export type ExoticPoolType =
  | 'EXACTA'
  | 'TRIFECTA'
  | 'SUPERFECTA'
  | 'DAILY_DOUBLE'
  | 'PICK_4'
  | 'PICK_6_JACKPOT';

export interface ExoticPoolConfig {
  poolType: ExoticPoolType;
  /** Blended pool takeout rate (0.12–0.28). */
  takeoutRate: number;
  baseBetUsd: number;
  /** Share of pool diverted into rolling jackpot (0–0.40, primarily PICK_6_JACKPOT). */
  jackpotSharePct: number;
  carryoverPoolUsd: number;
  consecutiveCarryoverWeeks: number;
  mandatoryPayoutWeek: number | null;
}

export interface CarryoverSnapshot {
  id: string;
  seasonYear: number;
  week: number;
  racecourseId: string;
  poolType: ExoticPoolType;
  carryoverBeforeUsd: number;
  newHandleAddedUsd: number;
  carryoverAfterUsd: number;
  wasMandatoryPayout: boolean;
  uniqueTicketsHit: number;
}
