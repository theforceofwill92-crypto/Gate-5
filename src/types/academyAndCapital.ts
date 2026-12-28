/**
 * Turf & Track Commissioner — Apprentice Academy & Track Capital Works Types
 * Strict TypeScript schemas covering jockey/driver bug allowances, mentorship,
 * graduation milestones, and long-horizon racecourse capital infrastructure.
 */

import type { TravelRegion } from './expansion';
import type { Discipline } from './racing';

export type BugAllowanceTier =
  | 'TEN_LB_BUG'
  | 'SEVEN_LB_BUG'
  | 'FIVE_LB_BUG'
  | 'GRADUATED_JOURNEYMAN';

export interface ApprenticeProfile {
  id: string;
  /** References HumanActor.id where role is 'JOCKEY' or 'DRIVER'. */
  actorId: string;
  disciplineSpecialty: Discipline;
  homeRegion: TravelRegion;
  academyCohortYear: number;
  careerWins: number;
  bugTier: BugAllowanceTier;
  weightAllowanceLbs: 10 | 7 | 5 | 0;
  /** Optional veteran HumanActor.id mentoring this apprentice for skill growth. */
  mentorActorId: string | null;
  rookiePoints: number;
  graduatedSeasonYear: number | null;
}

export type CapitalProjectType =
  | 'SYNTHETIC_ALL_WEATHER_STRIP'
  | 'TURF_SUB_DRAINAGE'
  | 'FLOODLIGHT_NIGHT_RACING'
  | 'SAFETY_RAIL_UPGRADE';

export type CapitalProjectStatus =
  | 'PLANNED'
  | 'UNDER_CONSTRUCTION'
  | 'COMPLETED';

export interface TrackCapitalProject {
  id: string;
  racecourseId: string;
  projectType: CapitalProjectType;
  totalCostUsd: number;
  paidUsd: number;
  startWeek: number;
  completionWeek: number;
  status: CapitalProjectStatus;
  /** Fractional weekly maintenance delta (e.g., -0.10 = 10% lower, +0.08 = 8% higher). */
  maintenanceDeltaPct: number;
  /** Fractional injury risk delta (e.g., -0.35 = 35% lower injury scare probability). */
  injuryRiskDeltaPct: number;
  nightSlotUnlocked: boolean;
}
