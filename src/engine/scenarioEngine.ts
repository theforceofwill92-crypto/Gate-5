/**
 * Turf & Track Commissioner — Commissioner Scenarios & Challenge Engine
 * Pure TypeScript definitions and live objective evaluators for replayable
 * governance mandates, turnaround crises, and championship dynasties.
 */

import type {
  CommissionerScenarioDef,
  ScenarioEvaluationInput,
  ScenarioEvaluationResult,
  ScenarioId,
  ScenarioObjectiveProgress,
} from '../types/scenarios';

export const SCENARIO_CATALOG: CommissionerScenarioDef[] = [
  {
    id: 'SANDBOX_STEWARD',
    title: 'Open Charter Mandate',
    subtitle: 'Unbounded Executive Tenure',
    difficulty: 'STANDARD',
    targetSeasonEnd: null,
    rewardBadge: 'Heritage Steward',
    summary:
      'Run the global authority at your own pace with balanced reserves, full five-discipline oversight, and open-ended seasonal progression.',
    startingOverrides: {
      treasuryUsd: 14_500_000,
      publicTrust: 82,
      horseWelfareRating: 86,
      barnRaidIntensity: 2,
    },
    objectiveLabels: [
      'Maintain $15M+ league reserve treasury',
      'Sustain Public Trust at 85+ and Equine Welfare at 88+',
      'Ratify at least 1 Global Stewards Summit resolution',
    ],
  },
  {
    id: 'TURNAROUND_TRUST',
    title: 'Public Trust Rescue',
    subtitle: '1-Season Crisis Turnaround',
    difficulty: 'CHALLENGING',
    targetSeasonEnd: 2026,
    rewardBadge: 'Reformer of the Turf',
    summary:
      'Inherit a battered commission after consecutive betting scandals. Rebuild trust, clear open hearings, and stay solvent before Season 2026 closes.',
    startingOverrides: {
      treasuryUsd: 11_200_000,
      publicTrust: 64,
      horseWelfareRating: 74,
      barnRaidIntensity: 3,
    },
    objectiveLabels: [
      'Lift Public Trust to 88 or higher',
      'Close 2+ integrity cases or protest hearings',
      'Finish Season 2026 with $10M+ in treasury reserves',
      'Keep active backstretch labor stoppages at 0',
    ],
  },
  {
    id: 'TRIPLE_CROWN_REVIVAL',
    title: 'Grand Slam Renaissance',
    subtitle: '2-Season Growth Mandate',
    difficulty: 'CHALLENGING',
    targetSeasonEnd: 2027,
    rewardBadge: 'Golden Era Architect',
    summary:
      'Expand commercial revenue across all five sanctioned disciplines without sacrificing equine welfare standards through the end of Season 2027.',
    startingOverrides: {
      treasuryUsd: 14_000_000,
      publicTrust: 78,
      horseWelfareRating: 82,
      barnRaidIntensity: 2,
    },
    objectiveLabels: [
      'Keep all 5 racing disciplines actively sanctioned',
      'Grow league treasury to $22M+',
      'Maintain Equine Welfare Rating at 85+',
    ],
  },
  {
    id: 'WORLD_CUP_DOMINANCE',
    title: 'Global Cup Dynasty',
    subtitle: '2-Season Commercial & Cup Mandate',
    difficulty: 'EXPERT',
    targetSeasonEnd: 2027,
    rewardBadge: 'World Cup Sovereign',
    summary:
      'Forge an elite cross-border racing spectacle by securing active naming-rights partnerships and driving a leading World Cup regional campaign.',
    startingOverrides: {
      treasuryUsd: 15_500_000,
      publicTrust: 76,
      horseWelfareRating: 80,
      barnRaidIntensity: 2,
    },
    objectiveLabels: [
      'Reach 60+ team points with any World Cup region',
      'Hold 2+ active commercial naming-rights contracts',
      'Keep Public Trust at 78+ during commercialization',
      'Grow treasury reserves to $18M+',
    ],
  },
  {
    id: 'CLEAN_SPORT_ZERO_TOLERANCE',
    title: 'Zero-Tolerance Reform',
    subtitle: '2-Season Anti-Doping Crusade',
    difficulty: 'EXPERT',
    targetSeasonEnd: 2027,
    rewardBadge: 'Sentinel of Clean Sport',
    summary:
      'Elevate lab surveillance to maximum rigor, extinguish critical odds alerts, ratify international reform legislation, and push trust and welfare above 90.',
    startingOverrides: {
      treasuryUsd: 13_000_000,
      publicTrust: 72,
      horseWelfareRating: 80,
      barnRaidIntensity: 4,
    },
    objectiveLabels: [
      'Maintain random barn-raid intensity at Level 4 or 5',
      'Reach 90+ Public Trust and 90+ Equine Welfare',
      'Zero OPEN critical odds-drift alerts',
      'Ratify 1+ Global Stewards Summit resolution',
    ],
  },
];

const SCENARIO_BY_ID = new Map<ScenarioId, CommissionerScenarioDef>(
  SCENARIO_CATALOG.map((s) => [s.id, s])
);

export function getScenarioById(id: ScenarioId | null | undefined): CommissionerScenarioDef {
  if (!id) return SCENARIO_CATALOG[0];
  return SCENARIO_BY_ID.get(id) ?? SCENARIO_CATALOG[0];
}

export function isValidScenarioId(raw: unknown): raw is ScenarioId {
  return typeof raw === 'string' && SCENARIO_BY_ID.has(raw as ScenarioId);
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function formatCompactMillions(usd: number): string {
  const millions = usd / 1_000_000;
  return `$${millions.toFixed(1)}M`;
}

/** Evaluates live objective progress and ACHIEVED/FAILED/IN_PROGRESS status for the active scenario. */
export function evaluateScenarioProgress(
  input: ScenarioEvaluationInput
): ScenarioEvaluationResult {
  const scenario = getScenarioById(input.scenarioId);
  const objectives: ScenarioObjectiveProgress[] = [];

  if (scenario.id === 'SANDBOX_STEWARD') {
    objectives.push({
      id: 'sbx_treasury',
      label: 'Reserve Treasury',
      targetLabel: '$15.0M+',
      currentLabel: formatCompactMillions(input.treasury),
      progressPct: clampPct((input.treasury / 15_000_000) * 100),
      completed: input.treasury >= 15_000_000,
    });
    const combinedTarget = Math.min(input.publicTrust / 85, input.horseWelfareRating / 88) * 100;
    objectives.push({
      id: 'sbx_ratings',
      label: 'Trust 85+ & Welfare 88+',
      targetLabel: '85 / 88',
      currentLabel: `${input.publicTrust} / ${input.horseWelfareRating}`,
      progressPct: clampPct(combinedTarget),
      completed: input.publicTrust >= 85 && input.horseWelfareRating >= 88,
    });
    objectives.push({
      id: 'sbx_summit',
      label: 'Summit Resolution Ratified',
      targetLabel: '1+',
      currentLabel: String(input.ratifiedSummitResolutions),
      progressPct: clampPct(input.ratifiedSummitResolutions >= 1 ? 100 : 0),
      completed: input.ratifiedSummitResolutions >= 1,
    });
  } else if (scenario.id === 'TURNAROUND_TRUST') {
    const resolvedTotal = input.resolvedIntegrityCases + input.resolvedProtests;
    objectives.push({
      id: 'trn_trust',
      label: 'Rebuild Public Trust',
      targetLabel: '88+',
      currentLabel: String(input.publicTrust),
      progressPct: clampPct(((input.publicTrust - 50) / 38) * 100),
      completed: input.publicTrust >= 88,
    });
    objectives.push({
      id: 'trn_hearings',
      label: 'Resolve Integrity / Protest Cases',
      targetLabel: '2+',
      currentLabel: String(resolvedTotal),
      progressPct: clampPct((resolvedTotal / 2) * 100),
      completed: resolvedTotal >= 2,
    });
    objectives.push({
      id: 'trn_treasury',
      label: 'Maintain Reserve Solvency',
      targetLabel: '$10.0M+',
      currentLabel: formatCompactMillions(input.treasury),
      progressPct: clampPct((input.treasury / 10_000_000) * 100),
      completed: input.treasury >= 10_000_000,
      isHardConstraint: true,
    });
    objectives.push({
      id: 'trn_labor',
      label: 'Zero Active Labor Stoppages',
      targetLabel: '0',
      currentLabel: String(input.activeLaborStoppages),
      progressPct: input.activeLaborStoppages === 0 ? 100 : 0,
      completed: input.activeLaborStoppages === 0,
      isHardConstraint: true,
    });
  } else if (scenario.id === 'TRIPLE_CROWN_REVIVAL') {
    objectives.push({
      id: 'tcr_disciplines',
      label: 'All 5 Disciplines Sanctioned',
      targetLabel: '5 / 5',
      currentLabel: `${input.activeDisciplinesCount} / 5`,
      progressPct: clampPct((input.activeDisciplinesCount / 5) * 100),
      completed: input.activeDisciplinesCount >= 5,
      isHardConstraint: true,
    });
    objectives.push({
      id: 'tcr_treasury',
      label: 'Treasury Expansion',
      targetLabel: '$22.0M+',
      currentLabel: formatCompactMillions(input.treasury),
      progressPct: clampPct((input.treasury / 22_000_000) * 100),
      completed: input.treasury >= 22_000_000,
    });
    objectives.push({
      id: 'tcr_welfare',
      label: 'Equine Welfare Floor',
      targetLabel: '85+',
      currentLabel: String(input.horseWelfareRating),
      progressPct: clampPct((input.horseWelfareRating / 85) * 100),
      completed: input.horseWelfareRating >= 85,
      isHardConstraint: true,
    });
  } else if (scenario.id === 'WORLD_CUP_DOMINANCE') {
    objectives.push({
      id: 'wcd_points',
      label: 'Leading Region Cup Points',
      targetLabel: '60+ pts',
      currentLabel: `${input.topWorldCupPoints} pts`,
      progressPct: clampPct((input.topWorldCupPoints / 60) * 100),
      completed: input.topWorldCupPoints >= 60,
    });
    objectives.push({
      id: 'wcd_naming',
      label: 'Active Naming-Rights Deals',
      targetLabel: '2+',
      currentLabel: String(input.activeNamingAssetsCount),
      progressPct: clampPct((input.activeNamingAssetsCount / 2) * 100),
      completed: input.activeNamingAssetsCount >= 2,
    });
    objectives.push({
      id: 'wcd_trust',
      label: 'Protect Public Trust',
      targetLabel: '78+',
      currentLabel: String(input.publicTrust),
      progressPct: clampPct((input.publicTrust / 78) * 100),
      completed: input.publicTrust >= 78,
      isHardConstraint: true,
    });
    objectives.push({
      id: 'wcd_treasury',
      label: 'Commercial Reserve Target',
      targetLabel: '$18.0M+',
      currentLabel: formatCompactMillions(input.treasury),
      progressPct: clampPct((input.treasury / 18_000_000) * 100),
      completed: input.treasury >= 18_000_000,
    });
  } else {
    objectives.push({
      id: 'csz_raids',
      label: 'Barn-Raid Testing Level',
      targetLabel: 'Lv 4+',
      currentLabel: `Lv ${input.barnRaidIntensity}`,
      progressPct: clampPct((input.barnRaidIntensity / 4) * 100),
      completed: input.barnRaidIntensity >= 4,
      isHardConstraint: true,
    });
    const combinedPct = Math.min(input.publicTrust / 90, input.horseWelfareRating / 90) * 100;
    objectives.push({
      id: 'csz_standards',
      label: 'Trust 90+ & Welfare 90+',
      targetLabel: '90 / 90',
      currentLabel: `${input.publicTrust} / ${input.horseWelfareRating}`,
      progressPct: clampPct(combinedPct),
      completed: input.publicTrust >= 90 && input.horseWelfareRating >= 90,
    });
    objectives.push({
      id: 'csz_alerts',
      label: 'Zero Critical Odds Alerts',
      targetLabel: '0',
      currentLabel: String(input.openCriticalOddsAlerts),
      progressPct: input.openCriticalOddsAlerts === 0 ? 100 : 0,
      completed: input.openCriticalOddsAlerts === 0,
    });
    objectives.push({
      id: 'csz_summit',
      label: 'Summit Reform Ratified',
      targetLabel: '1+',
      currentLabel: String(input.ratifiedSummitResolutions),
      progressPct: clampPct(input.ratifiedSummitResolutions >= 1 ? 100 : 0),
      completed: input.ratifiedSummitResolutions >= 1,
    });
  }

  const completedCount = objectives.filter((o) => o.completed).length;
  const totalObjectives = objectives.length;
  const completionPct =
    totalObjectives > 0
      ? Math.round(objectives.reduce((sum, o) => sum + o.progressPct, 0) / totalObjectives)
      : 0;

  const deadlinePassed =
    scenario.targetSeasonEnd !== null && input.seasonYear > scenario.targetSeasonEnd;
  const allComplete = completedCount === totalObjectives;

  let status: ScenarioEvaluationResult['status'] = 'IN_PROGRESS';
  if (allComplete) {
    status = 'ACHIEVED';
  } else if (deadlinePassed) {
    status = 'FAILED';
  }

  let seasonsRemainingLabel = 'Open-Ended';
  if (scenario.targetSeasonEnd !== null) {
    if (input.seasonYear > scenario.targetSeasonEnd) {
      seasonsRemainingLabel = `Expired (S${scenario.targetSeasonEnd})`;
    } else {
      const seasonsLeft = scenario.targetSeasonEnd - input.seasonYear;
      const weeksLeft = seasonsLeft * 48 + Math.max(0, 49 - input.currentWeek);
      seasonsRemainingLabel = `S${scenario.targetSeasonEnd} Deadline · ${weeksLeft}w left`;
    }
  }

  return {
    scenario,
    status,
    completionPct,
    completedCount,
    totalObjectives,
    seasonsRemainingLabel,
    objectives,
  };
}
