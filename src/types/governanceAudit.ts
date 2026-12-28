/**
 * Turf & Track Commissioner — Governance, Rulebook & Season Audit Types
 * Strict TypeScript schemas covering amendable stewards' rulebook policies,
 * four-pillar end-of-season report cards, board confidence tenure tracking,
 * and save-state schema migration diagnostics.
 */

export type PolicyCategory =
  | 'MEDICATION'
  | 'WHIP_AND_CROP'
  | 'VET_SCRATCH'
  | 'CAW_WAGERING'
  | 'QUARANTINE';

export type PolicyStrictness = 'LENIENT' | 'STANDARD' | 'STRICT';

export interface RulebookPolicy {
  id: string;
  category: PolicyCategory;
  title: string;
  strictness: PolicyStrictness;
  /** Seasonal/amendment impact on horseWelfareRating (bounded integer). */
  welfareModifier: number;
  /** Relative handle percentage adjustment (e.g., -0.06 = -6%, +0.05 = +5%). */
  handleModifier: number;
  /** Impact on publicTrust index (bounded integer). */
  publicTrustModifier: number;
  /** Impact on syndicate faction satisfaction (bounded integer). */
  syndicateSatisfactionModifier: number;
  lastAmendedSeason: number;
}

export type AuditPillar =
  | 'INTEGRITY'
  | 'EQUINE_WELFARE'
  | 'HANDLE_GROWTH'
  | 'BROADCAST_REACH';

export type LetterGrade = 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'F';

export interface PillarScore {
  pillar: AuditPillar;
  score: number;
  letterGrade: LetterGrade;
  deltaFromPriorSeason: number;
  summaryNote: string;
}

export type TenureStatus = 'RETAINED' | 'ON_PROBATION' | 'DISMISSED';

export interface SeasonReportCard {
  seasonYear: number;
  overallGrade: LetterGrade;
  pillars: PillarScore[];
  netTreasuryDelta: number;
  sanctionedIntegrityCases: number;
  mandatoryVetScratches: number;
  recordsBrokenCount: number;
  tripleCrownWinnersCount: number;
  boardConfidence: number;
  tenureStatus: TenureStatus;
}

export type DiagnosticStatus = 'OK' | 'REPAIRED' | 'WARNING';

export interface DiagnosticCheckResult {
  key: string;
  label: string;
  status: DiagnosticStatus;
  detail: string;
}

export interface RulebookAggregateModifiers {
  /** Soft-clamped multiplier applied to estimated race handle (0.78–1.18). */
  handleMultiplier: number;
  /** Soft-clamped decimal shift applied to base takeout rate (-0.025 to +0.025). */
  takeoutShift: number;
  /** Soft-clamped weekly regulatory cost multiplier (0.88–1.28). */
  regulatoryCostMultiplier: number;
  /** Sum of welfare modifiers clamped safely (-15 to +20). */
  netWelfareModifier: number;
  /** Sum of public trust modifiers clamped safely (-15 to +20). */
  netPublicTrustModifier: number;
  /** Sum of syndicate satisfaction modifiers clamped safely (-18 to +15). */
  netSyndicateModifier: number;
}
