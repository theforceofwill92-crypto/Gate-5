/**
 * Turf & Track Commissioner — Prep Trails, Jockey Agents & Retainers Types
 * Strict TypeScript schemas covering regional Derby/Championship prep point series,
 * live qualification standings & bubble lists, seasonal rider/driver retainer contracts,
 * and mount-switch event logs.
 */

import type { TravelRegion } from './expansion';
import type { Discipline } from './racing';

export interface PrepTrailSeries {
  id: string;
  name: string;
  discipline: Discipline;
  region: TravelRegion;
  targetChampionshipRaceId: string;
  /** Maximum runners locked into the championship gate (e.g., 14–20). */
  fieldCap: number;
  prepRaceIds: string[];
  /** Default final-round point tiers (e.g., [100, 50, 25, 15, 10]). */
  pointTiers: number[];
}

export interface PrepStandingRow {
  seriesId: string;
  horseId: string;
  horseName: string;
  trainerId: string;
  region: TravelRegion;
  points: number;
  gradedEarnings: number;
  prepStarts: number;
  qualified: boolean;
  /** 1–4 for also-eligible bubble runners just outside fieldCap; 0 otherwise. */
  bubbleRank: number;
}

export type RetainerStatus = 'ACTIVE' | 'BIDDING' | 'RELEASED';

export interface RetainerContract {
  id: string;
  /** HumanActor ID referencing a JOCKEY or DRIVER. */
  actorId: string;
  agentName: string;
  syndicateId: string;
  seasonYear: number;
  annualRetainerFee: number;
  firstCallPriority: boolean;
  /** Decimal win share percentage (e.g., 0.10 = 10%). */
  winSharePct: number;
  status: RetainerStatus;
}

export type MountSwitchReason =
  | 'RETAINER_FIRST_CALL'
  | 'SUSPENSION_REPLACEMENT'
  | 'VET_SCRATCH_REBOOK'
  | 'AGENT_BUYOUT';

export interface MountSwitchEvent {
  id: string;
  raceId: string;
  week: number;
  horseId: string;
  outgoingActorId: string;
  incomingActorId: string;
  reason: MountSwitchReason;
  buyoutFeePaid: number;
}

export interface PrepAwardSummary {
  seriesId: string;
  seriesName: string;
  raceId: string;
  isFinalRoundPrep: boolean;
  awards: {
    horseId: string;
    horseName: string;
    placedPosition: number;
    pointsAwarded: number;
  }[];
}
