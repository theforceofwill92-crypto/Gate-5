/**
 * Turf & Track Commissioner — Commissioner Scenarios & Challenge Modes Types
 * Pure TypeScript schema definitions for replayable regulatory charters,
 * multi-objective challenge mandates, and live completion evaluation.
 */

export type ScenarioId =
  | 'SANDBOX_STEWARD'
  | 'TURNAROUND_TRUST'
  | 'TRIPLE_CROWN_REVIVAL'
  | 'WORLD_CUP_DOMINANCE'
  | 'CLEAN_SPORT_ZERO_TOLERANCE';

export type ScenarioDifficulty = 'STANDARD' | 'CHALLENGING' | 'EXPERT';

export type ScenarioStatus = 'IN_PROGRESS' | 'ACHIEVED' | 'FAILED';

export interface ScenarioStartingOverrides {
  treasuryUsd: number;
  publicTrust: number;
  horseWelfareRating: number;
  barnRaidIntensity: number;
}

export interface ScenarioObjectiveProgress {
  id: string;
  label: string;
  targetLabel: string;
  currentLabel: string;
  progressPct: number;
  completed: boolean;
  isHardConstraint?: boolean;
}

export interface CommissionerScenarioDef {
  id: ScenarioId;
  title: string;
  subtitle: string;
  difficulty: ScenarioDifficulty;
  targetSeasonEnd: number | null;
  rewardBadge: string;
  summary: string;
  startingOverrides: ScenarioStartingOverrides;
  objectiveLabels: string[];
}

export interface ScenarioEvaluationInput {
  scenarioId: ScenarioId;
  seasonYear: number;
  currentWeek: number;
  treasury: number;
  publicTrust: number;
  horseWelfareRating: number;
  activeDisciplinesCount: number;
  barnRaidIntensity: number;
  resolvedIntegrityCases: number;
  resolvedProtests: number;
  openCriticalOddsAlerts: number;
  ratifiedSummitResolutions: number;
  topWorldCupPoints: number;
  activeNamingAssetsCount: number;
  activeLaborStoppages: number;
}

export interface ScenarioEvaluationResult {
  scenario: CommissionerScenarioDef;
  status: ScenarioStatus;
  completionPct: number;
  completedCount: number;
  totalObjectives: number;
  seasonsRemainingLabel: string;
  objectives: ScenarioObjectiveProgress[];
}
