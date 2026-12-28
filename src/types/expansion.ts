/**
 * Turf & Track Commissioner — International Operations, Syndicates & Biosecurity Types
 * Strict TypeScript schemas covering global travel/quarantine shipments, fractional-ownership
 * syndicate politics, physical track surface telemetry, and pre-race veterinary inspections.
 */

export type TravelRegion =
  | 'NORTH_AMERICA'
  | 'EUROPE'
  | 'JAPAN'
  | 'AUSTRALIA'
  | 'MIDDLE_EAST';

export type ShipmentProtocolTier =
  | 'STANDARD'
  | 'BIOSECURE_EXPRESS'
  | 'CHARTER_POD';

export type ShipmentStatus =
  | 'IN_TRANSIT'
  | 'QUARANTINE'
  | 'CLEARED'
  | 'HELD';

export interface QuarantineShipment {
  id: string;
  horseId: string;
  origin: TravelRegion;
  destination: TravelRegion;
  targetRaceId: string;
  departureWeek: number;
  arrivalWeek: number;
  quarantineDays: number;
  protocolTier: ShipmentProtocolTier;
  /** Accumulated travel stress (0–100); leftover fatigue penalizes stamina & acceleration. */
  shippingFatigue: number;
  status: ShipmentStatus;
}

export type SyndicateAgenda =
  | 'PURSE_INFLATION'
  | 'DEREGULATE_MEDICATION'
  | 'GLOBAL_EXCHANGE'
  | 'WELFARE_FIRST';

export interface SyndicateFaction {
  id: string;
  name: string;
  /** Governance seat weight (1–100). */
  votingPower: number;
  /** Current boardroom sentiment (0–100). */
  satisfaction: number;
  fractionalSharesCount: number;
  flagshipHorseIds: string[];
  agenda: SyndicateAgenda;
  activeDemand: string | null;
  /** Probability index (0–100) of sponsoring a rival breakaway series. */
  breakawayRisk: number;
}

export interface SurfaceTelemetry {
  racecourseId: string;
  /** Dirt/synthetic cushion depth in inches (typically 2.5–4.5 in). */
  cushionDepthInches: number;
  /** Surface moisture saturation percentage (5–35%). */
  moisturePercent: number;
  /** Turf going-stick / penetrometer reading (typically 2.0–6.0). */
  penetrometerReading: number;
  /** Base compaction hardness index (0–100; high values elevate injury & scratch risk). */
  compactionIndex: number;
  lastInspectedWeek: number;
}

export type VetInspectionStatus =
  | 'CLEARED'
  | 'WATCHLIST'
  | 'MANDATORY_SCRATCH';

export interface VetInspectionRecord {
  id: string;
  horseId: string;
  raceId: string;
  week: number;
  /** Gait asymmetry sensor reading (0–100; higher indicates lameness risk). */
  strideAsymmetry: number;
  /** Heart rate recovery benchmark in BPM post-breeze. */
  heartRecoveryBpm: number;
  fetlockHeatFlag: boolean;
  status: VetInspectionStatus;
  appealFiled: boolean;
}

export type SyndicateActionType =
  | 'GRANT_PURSE_REBATE'
  | 'ISSUE_CHARTER_SEAT'
  | 'ENFORCE_REGULATORY_FREEZE';

export type VetRulingType =
  | 'UPHOLD_SCRATCH'
  | 'INDEPENDENT_REEXAM'
  | 'OVERRIDE_WAIVER';

export type TrackLabAdjustment =
  | 'HARROW_DEEP'
  | 'WATER_SURFACE'
  | 'AERATE_TURF'
  | 'COMPACT_ROLL';

export interface ProtocolTierSpec {
  tier: ShipmentProtocolTier;
  label: string;
  description: string;
  treasuryCostUsd: number;
  syndicateCopayUsd: number;
  fatigueMultiplier: number;
  quarantineDaysReduction: number;
  holdRiskPct: number;
  transitWeeksSaved: number;
}

export interface SyndicateActionOutcome {
  syndicate: SyndicateFaction;
  treasuryDelta: number;
  publicTrustDelta: number;
  welfareDelta: number;
  headline: string;
  note: string;
}

export interface VetRulingOutcome {
  record: VetInspectionRecord;
  treasuryDelta: number;
  publicTrustDelta: number;
  welfareDelta: number;
  syndicateSatisfactionDelta: number;
  handleRefundUsd: number;
  headline: string;
  note: string;
  waiverRiskActive: boolean;
}

export interface OperationsWeeklySummary {
  shipments: QuarantineShipment[];
  horsesUpdatedRegions: { horseId: string; region: TravelRegion }[];
  syndicates: SyndicateFaction[];
  vetRecords: VetInspectionRecord[];
  trustDelta: number;
  welfareDelta: number;
  newsEntries: {
    category: 'STEWARDS' | 'WELFARE' | 'ECONOMY' | 'CRISIS' | 'HERITAGE' | 'RACING';
    headline: string;
    body: string;
  }[];
}
