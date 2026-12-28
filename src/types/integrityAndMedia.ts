/**
 * Turf & Track Commissioner — Pari-Mutuel Integrity & Broadcast Media Types
 * Strict TypeScript schemas covering late-pool odds drift surveillance,
 * wagering cap & CAW cutoff rules, integrity investigations, competing
 * broadcast partners, and Triple Crown / G1 post-time slot scheduling.
 */

export type PoolChannel =
  | 'ON_TRACK'
  | 'DOMESTIC_ADW'
  | 'GLOBAL_COMMINGLED';

export type OddsAlertSeverity =
  | 'LOW'
  | 'ELEVATED'
  | 'CRITICAL';

export type OddsAlertStatus =
  | 'OPEN'
  | 'CLEARED'
  | 'ESCALATED';

export interface OddsDriftAlert {
  id: string;
  raceId: string;
  week: number;
  horseId: string;
  jockeyOrDriverId: string;
  morningLineOdds: number;
  closingOdds: number;
  /** closingOdds / morningLineOdds (< 1 indicates late steam; > 1 indicates late drift). */
  driftRatio: number;
  poolChannel: PoolChannel;
  severity: OddsAlertSeverity;
  status: OddsAlertStatus;
}

export interface WageringCapRule {
  poolChannel: PoolChannel;
  maxSingleTicketUsd: number;
  /** Minutes before post when Computer-Assisted Wagering (CAW) access closes (0–10). */
  computerAssistedWageringCutoffMinutes: number;
  /** Decimal split allocated to commingled host takeout pools (0.05–0.30). */
  comminglingTakeoutSplit: number;
}

export type IntegrityTargetRole =
  | 'JOCKEY'
  | 'DRIVER'
  | 'TRAINER'
  | 'SYNDICATE';

export type IntegrityChargeType =
  | 'LATE_STEAM_ANOMALY'
  | 'NON_TRYING_RIDE'
  | 'INSIDER_SCRATCH_LEAK'
  | 'COORDINATED_EXOTIC_SPIKE';

export type IntegrityCaseStatus =
  | 'INVESTIGATING'
  | 'SANCTIONED'
  | 'DISMISSED';

export interface IntegrityCase {
  id: string;
  alertId: string;
  raceId: string;
  openedWeek: number;
  targetRole: IntegrityTargetRole;
  targetId: string;
  chargeType: IntegrityChargeType;
  /** Evidentiary strength index (0–100). */
  evidenceScore: number;
  status: IntegrityCaseStatus;
}

export type BroadcastPartnerTier =
  | 'FREE_TO_AIR_NETWORK'
  | 'DEDICATED_RACING_CABLE'
  | 'GLOBAL_STREAMING';

export interface BroadcastPartner {
  id: string;
  name: string;
  tier: BroadcastPartnerTier;
  /** Annual guaranteed media rights fee paid to the league in USD. */
  annualRightsFee: number;
  /** Share ratio of eligible simulcast distribution (0.05–0.65). */
  simulcastShare: number;
  /** Weighted household & streaming audience reach score (1–100). */
  audienceReach: number;
  exclusivityClauses: string[];
  /** Media executive relationship satisfaction (0–100). */
  satisfaction: number;
}

export interface PostTimeSlot {
  raceId: string;
  week: number;
  /** Scheduled local/league-normalized post time in minutes from midnight (0–1439). */
  postTimeMinuteOfDay: number;
  broadcastPartnerId: string;
  /** Number of overlapping G1 or Triple Crown leg cards in the same broadcast window. */
  overlapClashCount: number;
  /** Resulting audience & simulcast rating multiplier (e.g., 0.72–1.28). */
  ratingMultiplier: number;
}

export type IntegrityRulingType =
  | 'ISSUE_FINE_SUSPENSION'
  | 'FREEZE_COMMINGLED_POOL'
  | 'DISMISS_CASE';

export type MediaActionType =
  | 'GRANT_WINDOW_EXCLUSIVITY'
  | 'SPLIT_SIMULCAST_FEED';

export interface IntegrityRulingOutcome {
  updatedCase: IntegrityCase;
  alertStatus: OddsAlertStatus;
  treasuryDelta: number;
  publicTrustDelta: number;
  suspensionWeeksApplied: number;
  syndicateSatisfactionDelta: number;
  headline: string;
  note: string;
}

export interface MediaActionOutcome {
  partners: BroadcastPartner[];
  treasuryDelta: number;
  publicTrustDelta: number;
  headline: string;
  note: string;
}

export interface IntegrityMediaWeeklySummary {
  oddsAlerts: OddsDriftAlert[];
  integrityCases: IntegrityCase[];
  broadcastPartners: BroadcastPartner[];
  postTimeSlots: PostTimeSlot[];
  trustDelta: number;
  newsEntries: {
    category: 'STEWARDS' | 'ECONOMY' | 'CRISIS' | 'HERITAGE' | 'RACING' | 'WELFARE';
    headline: string;
    body: string;
  }[];
}
