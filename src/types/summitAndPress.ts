/**
 * Turf & Track Commissioner — Global Stewards' Summit & Press Room Types
 * Strict TypeScript schemas covering multilateral rulebook harmonization bills,
 * weighted 5-region delegate voting blocs, and interactive Commissioner press
 * conference transcripts triggered by live league milestones.
 */

import type { TravelRegion } from './expansion';
import type { PolicyStrictness } from './governanceAudit';

export type SummitResolutionCategory =
  | 'UNIFIED_WHIP_STANDARD'
  | 'ZERO_RACE_DAY_MEDICATION'
  | 'GLOBAL_BLACKOUT_CALENDAR'
  | 'HARMONIZED_ANTI_DOPING_BAN';

export type DelegateStance = 'SUPPORT' | 'UNDECIDED' | 'OPPOSE';

export interface DelegateVote {
  region: TravelRegion;
  /** Regional bloc voting power (1–3) derived from graded-race volume & treaty ties. */
  votingWeight: number;
  stance: DelegateStance;
  keyConcern: string;
}

export type SummitResolutionStatus =
  | 'DRAFT'
  | 'ON_FLOOR'
  | 'RATIFIED'
  | 'DEFEATED';

export interface SummitResolution {
  id: string;
  seasonYear: number;
  category: SummitResolutionCategory;
  title: string;
  targetStrictness: PolicyStrictness;
  delegateVotes: DelegateVote[];
  supermajorityRequiredPct: 60 | 67;
  status: SummitResolutionStatus;
}

export type PressQuestionTopic =
  | 'ANTI_DOPING_OR_INTEGRITY'
  | 'TRACK_RECORD_OR_TRIPLE_CROWN'
  | 'LABOR_DISPUTE'
  | 'WEATHER_OR_SCRATCH'
  | 'SUMMIT_POLICY';

export type PressResponseTone =
  | 'TRANSPARENT'
  | 'DEFENSIVE'
  | 'REFORMIST'
  | 'COMMERCIAL';

export interface PressResponseOption {
  id: string;
  label: string;
  tone: PressResponseTone;
  quotePreview: string;
  publicTrustDelta: number;
  horseWelfareDelta: number;
  syndicateSatisfactionDelta: number;
  boardConfidenceDelta: number;
}

export type PressSessionStatus = 'PENDING' | 'ANSWERED';

export interface PressConferenceSession {
  id: string;
  week: number;
  seasonYear: number;
  headline: string;
  topic: PressQuestionTopic;
  outletName: string;
  reporterName: string;
  promptQuestion: string;
  options: PressResponseOption[];
  chosenOptionId: string | null;
  status: PressSessionStatus;
}
