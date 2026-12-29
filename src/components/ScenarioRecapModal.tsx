/**
 * Turf & Track Commissioner — Scenario Victory & Defeat Recap Modal
 * Celebratory / post-mortem charter modal triggered once when an active
 * commissioner scenario reaches ACHIEVED or FAILED status.
 */

import React from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Landmark,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type { ScenarioEvaluationResult } from '../types/scenarios';

export interface ScenarioRecapModalProps {
  open: boolean;
  evaluation: ScenarioEvaluationResult;
  seasonYear: number;
  currentWeek: number;
  treasury: number;
  publicTrust: number;
  horseWelfareRating: number;
  onClose: () => void;
  onChangeScenario?: () => void;
}

const fmtCurrency = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}k`;
  return `${sign}$${Math.round(abs)}`;
};

export const ScenarioRecapModal: React.FC<ScenarioRecapModalProps> = ({
  open,
  evaluation,
  seasonYear,
  currentWeek,
  treasury,
  publicTrust,
  horseWelfareRating,
  onClose,
  onChangeScenario,
}) => {
  if (!open || evaluation.status === 'IN_PROGRESS') return null;

  const isVictory = evaluation.status === 'ACHIEVED';
  const { scenario, completionPct, completedCount, totalObjectives, objectives } = evaluation;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scenario-recap-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1f2421] shadow-2xl">
        {/* Header Seal Banner */}
        <div
          className={`relative px-6 py-6 text-[#f8f5ee] border-b-2 border-[#c59b27] ${
            isVictory ? 'bg-[#0f291e]' : 'bg-[#3d1218]'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scenario recap"
            className="absolute top-4 right-4 rounded-lg border border-[#c59b27]/40 bg-black/20 p-1.5 text-[#f8f5ee]/80 hover:text-[#f8f5ee] hover:bg-black/40 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pr-8">
            <div
              className={`h-16 w-16 rounded-2xl border-2 flex items-center justify-center shrink-0 shadow-lg ${
                isVictory
                  ? 'bg-[#173d2d] border-[#ddb74b] text-[#ddb74b]'
                  : 'bg-[#5c1a23] border-[#e08b97] text-[#f5b7c0]'
              }`}
            >
              {isVictory ? <Award className="h-9 w-9" /> : <XCircle className="h-9 w-9" />}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                    isVictory
                      ? 'bg-[#c59b27] text-[#0f291e]'
                      : 'bg-[#8b2635] text-white border border-[#f5b7c0]/40'
                  }`}
                >
                  {isVictory ? (
                    <>
                      <Sparkles className="h-3 w-3" />
                      Charter Achieved
                    </>
                  ) : (
                    <>
                      <Compass className="h-3 w-3" />
                      Mandate Failed
                    </>
                  )}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#f8f5ee]/75">
                  Season {seasonYear} · Week {currentWeek} · {scenario.difficulty}
                </span>
              </div>

              <h2
                id="scenario-recap-title"
                className="font-serif text-2xl sm:text-3xl font-bold mt-1.5 leading-tight"
              >
                {scenario.title}
              </h2>

              <p className="mt-1 text-xs sm:text-sm text-[#f8f5ee]/85 leading-relaxed">
                {isVictory
                  ? `The Commission Board has ratified your tenure and conferred the "${scenario.rewardBadge}" seal of distinction.`
                  : `The statutory charter window closed with ${completedCount} of ${totalObjectives} required objectives fulfilled. The Board requests a formal post-mortem before your next mandate.`}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Reward / Seal Strip */}
          {isVictory && (
            <div className="rounded-xl border border-[#c59b27] bg-[#f5ebd0] px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5 text-[#8c6b14] shrink-0" />
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14]">
                    Commendation Awarded
                  </p>
                  <p className="font-serif text-base font-bold text-[#0f291e]">
                    {scenario.rewardBadge}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-[#1e6f4e] bg-[#e4f0e9] border border-[#1e6f4e]/30 rounded-lg px-2.5 py-1">
                {completedCount}/{totalObjectives} Met
              </span>
            </div>
          )}

          {/* KPI Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3">
              <p className="font-mono text-[10px] uppercase text-[#707873] flex items-center gap-1">
                <Landmark className="h-3 w-3 text-[#8c6b14]" />
                Treasury
              </p>
              <p className="font-mono text-lg font-bold text-[#0f291e] tabular-nums mt-0.5">
                {fmtCurrency(treasury)}
              </p>
            </div>
            <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3">
              <p className="font-mono text-[10px] uppercase text-[#707873]">Public Trust</p>
              <p className="font-mono text-lg font-bold text-[#0f291e] tabular-nums mt-0.5">
                {publicTrust.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3">
              <p className="font-mono text-[10px] uppercase text-[#707873]">Horse Welfare</p>
              <p className="font-mono text-lg font-bold text-[#0f291e] tabular-nums mt-0.5">
                {horseWelfareRating.toFixed(1)}%
              </p>
            </div>
            <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3">
              <p className="font-mono text-[10px] uppercase text-[#707873]">Completion</p>
              <p
                className={`font-mono text-lg font-bold tabular-nums mt-0.5 ${
                  isVictory ? 'text-[#1e6f4e]' : 'text-[#8b2635]'
                }`}
              >
                {completionPct}%
              </p>
            </div>
          </div>

          {/* Objective Pass/Fail Checklist */}
          <div>
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#4f5752] mb-2.5">
              Final Charter Objective Audit ({completedCount}/{totalObjectives})
            </h3>
            <div className="space-y-2">
              {objectives.map((obj) => (
                <div
                  key={obj.id}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                    obj.completed
                      ? 'border-[#1e6f4e]/40 bg-[#e4f0e9]/60'
                      : 'border-[#8b2635]/35 bg-[#f7e4e7]/50'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {obj.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#1e6f4e] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="h-4 w-4 text-[#8b2635] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="font-serif text-sm font-bold text-[#0f291e] leading-snug">
                        {obj.label}
                      </p>
                      <p className="font-mono text-[10px] text-[#4f5752] mt-0.5 tabular-nums">
                        Final {obj.currentLabel} · Goal {obj.targetLabel}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      obj.completed
                        ? 'bg-[#1e6f4e] text-white'
                        : 'bg-[#8b2635] text-white'
                    }`}
                  >
                    {obj.completed ? 'Pass' : 'Missed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-[#e0d8c8] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#0f291e] bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#173d2d] transition-colors"
            >
              Continue Legacy
            </button>
            {onChangeScenario && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onChangeScenario();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c59b27] bg-[#f5ebd0] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0f291e] hover:bg-[#e9d7a5] transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Select New Scenario
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScenarioRecapModal;
