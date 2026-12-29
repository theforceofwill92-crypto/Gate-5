/**
 * Turf & Track Commissioner — Scenario Challenge Card
 * Displays the active charter mandate, live objective progress bars,
 * deadline countdown, and ACHIEVED/FAILED status seal on the Executive Desk.
 */

import React, { useMemo } from 'react';
import { Award, CheckCircle2, Clock, Compass, Flag, RotateCcw, XCircle } from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { evaluateScenarioProgress } from '../engine/scenarioEngine';
import type { ScenarioDifficulty, ScenarioId } from '../types/scenarios';

export interface ScenarioChallengeCardProps {
  scenarioId: ScenarioId;
  onChangeScenario?: () => void;
}

const DIFFICULTY_BADGE: Record<ScenarioDifficulty, string> = {
  STANDARD: 'bg-[#e4f0e9] text-[#1e6f4e]',
  CHALLENGING: 'bg-[#f5ebd0] text-[#8c6b14]',
  EXPERT: 'bg-[#f7e4e7] text-[#8b2635]',
};

export const ScenarioChallengeCard: React.FC<ScenarioChallengeCardProps> = ({
  scenarioId,
  onChangeScenario,
}) => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    activeDisciplines,
    barnRaidIntensity,
    integrityCases,
    protestCases,
    oddsAlerts,
    summitResolutions,
    worldCupStandings,
    namingAssets,
    laborGuilds,
  } = useCommissioner();

  const evaluation = useMemo(() => {
    const resolvedIntegrityCases = integrityCases.filter(
      (c) => c.status === 'SANCTIONED' || c.status === 'DISMISSED'
    ).length;
    const resolvedProtests = protestCases.filter((p) => p.ruling !== 'OPEN').length;
    const openCriticalOddsAlerts = oddsAlerts.filter(
      (a) => a.status === 'OPEN' && a.severity === 'CRITICAL'
    ).length;
    const ratifiedSummitResolutions = summitResolutions.filter(
      (r) => r.status === 'RATIFIED'
    ).length;
    const topWorldCupPoints = worldCupStandings.reduce(
      (max, s) => Math.max(max, s.totalPoints),
      0
    );
    const activeNamingAssetsCount = namingAssets.filter(
      (a) => a.incumbentPartnerName !== null && a.contractYearsRemaining > 0
    ).length;
    const activeLaborStoppages = laborGuilds.filter(
      (g) => g.status === 'ACTIVE_STOPPAGE'
    ).length;

    return evaluateScenarioProgress({
      scenarioId,
      seasonYear,
      currentWeek,
      treasury,
      publicTrust,
      horseWelfareRating,
      activeDisciplinesCount: activeDisciplines.length,
      barnRaidIntensity,
      resolvedIntegrityCases,
      resolvedProtests,
      openCriticalOddsAlerts,
      ratifiedSummitResolutions,
      topWorldCupPoints,
      activeNamingAssetsCount,
      activeLaborStoppages,
    });
  }, [
    scenarioId,
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    activeDisciplines.length,
    barnRaidIntensity,
    integrityCases,
    protestCases,
    oddsAlerts,
    summitResolutions,
    worldCupStandings,
    namingAssets,
    laborGuilds,
  ]);

  const { scenario, status, completionPct, completedCount, totalObjectives, seasonsRemainingLabel, objectives } = evaluation;

  return (
    <section
      aria-label="Active Commissioner Scenario Objectives"
      className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] shadow-sm overflow-hidden"
    >
      <div className="px-5 py-3.5 bg-[#fffcf7] border-b border-[#e0d8c8] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-lg bg-[#0f291e] border border-[#c59b27] flex items-center justify-center shrink-0 mt-0.5">
            {status === 'ACHIEVED' ? (
              <Award className="h-4 w-4 text-[#ddb74b]" />
            ) : status === 'FAILED' ? (
              <XCircle className="h-4 w-4 text-[#f0a3ad]" />
            ) : (
              <Compass className="h-4 w-4 text-[#c59b27]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${DIFFICULTY_BADGE[scenario.difficulty]}`}
              >
                {scenario.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#707873]">
                <Clock className="h-3 w-3 text-[#8c6b14]" />
                {seasonsRemainingLabel}
              </span>
              {status === 'ACHIEVED' && (
                <span className="rounded bg-[#1e6f4e] px-2 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                  Mandate Achieved · {scenario.rewardBadge}
                </span>
              )}
              {status === 'FAILED' && (
                <span className="rounded bg-[#8b2635] px-2 py-0.5 font-mono text-[9px] font-bold text-white uppercase">
                  Deadline Missed
                </span>
              )}
            </div>
            <h2 className="font-serif text-lg font-bold text-[#0f291e] mt-0.5 truncate">
              {scenario.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right font-mono">
            <p className="text-[10px] uppercase text-[#707873]">
              {completedCount}/{totalObjectives} Met
            </p>
            <p className="text-base font-bold text-[#0f291e] tabular-nums">{completionPct}%</p>
          </div>
          {onChangeScenario && (
            <button
              type="button"
              onClick={onChangeScenario}
              className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#e9d7a5] transition-colors"
            >
              <RotateCcw className="h-3 w-3" />
              Switch
            </button>
          )}
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {objectives.map((obj) => (
          <div
            key={obj.id}
            className={`rounded-xl border p-3 transition-colors ${
              obj.completed
                ? 'border-[#1e6f4e]/50 bg-[#e4f0e9]/60'
                : 'border-[#e0d8c8] bg-[#fffcf7]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-serif text-xs font-bold text-[#0f291e] leading-snug">
                {obj.label}
              </p>
              {obj.completed ? (
                <CheckCircle2 className="h-4 w-4 text-[#1e6f4e] shrink-0" />
              ) : (
                <Flag className="h-3.5 w-3.5 text-[#8c6b14] shrink-0 mt-0.5" />
              )}
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#e0d8c8] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${obj.progressPct}%`,
                  background: obj.completed ? '#1e6f4e' : '#c59b27',
                }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] tabular-nums">
              <span className="font-bold text-[#0f291e]">{obj.currentLabel}</span>
              <span className="text-[#707873]">Goal {obj.targetLabel}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ScenarioChallengeCard;
