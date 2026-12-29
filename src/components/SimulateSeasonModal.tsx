/**
 * Turf & Track Commissioner — Simulate Entire Season Confirmation & Digest Modal
 * Shared across DashboardView and CalendarView with hunter green (#0f291e),
 * ivory parchment (#f8f5ee), and burnished gold (#c59b27) heritage styling.
 */

import React, { useState } from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  FastForward,
  Flag,
  Globe,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import type { SeasonSimMode, SeasonSimResult } from '../engine/seasonSimEngine';
import { formatRaceDistanceLabel } from '../types/aptitudesAndTracks';

export interface SimulateSeasonModalProps {
  open: boolean;
  seasonYear: number;
  currentWeek: number;
  onClose: () => void;
  onRunSimulation: (mode: SeasonSimMode) => SeasonSimResult;
  onJumpToView?: (targetViewTab: string, targetEntityId?: string | null) => void;
}

export const SimulateSeasonModal: React.FC<SimulateSeasonModalProps> = ({
  open,
  seasonYear,
  currentWeek,
  onClose,
  onRunSimulation,
  onJumpToView,
}) => {
  const [selectedMode, setSelectedMode] = useState<SeasonSimMode>('STOP_ON_CRITICAL_BLOCKER');
  const [digest, setDigest] = useState<SeasonSimResult | null>(null);
  const [running, setRunning] = useState(false);

  if (!open) return null;

  const remainingWeeks = Math.max(0, 48 - currentWeek + 1);

  const handleConfirm = () => {
    setRunning(true);
    const result = onRunSimulation(selectedMode);
    setDigest(result);
    setRunning(false);
  };

  const handleClose = () => {
    setDigest(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Simulate Entire Season"
    >
      <div className="w-full max-w-2xl rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#0f291e] text-[#f8f5ee] px-6 py-4 border-b border-[#c59b27]/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg border border-[#c59b27] bg-[#1a4331] flex items-center justify-center">
              <FastForward className="h-5 w-5 text-[#ddb74b]" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddb74b]">
                Season {digest ? digest.simulatedSeasonYear : seasonYear} · Commissioner Fast-Forward
              </p>
              <h2 className="font-serif text-xl font-bold">
                {digest
                  ? digest.stoppedEarly
                    ? `Paused at Week ${digest.stoppedAtWeek}`
                    : `Season ${digest.simulatedSeasonYear} Complete`
                  : 'Simulate Entire Season'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#f8f5ee]/70 hover:text-[#f8f5ee] hover:bg-white/10 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {!digest ? (
            <>
              <div className="rounded-xl border border-[#d5ccba] bg-[#efeadd] p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                <div>
                  <span className="text-[#707873] uppercase">Current Position</span>
                  <p className="text-[#0f291e] font-bold text-sm mt-0.5">
                    Week {currentWeek} of 48
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[#707873] uppercase">Weeks to Simulate</span>
                  <p className="text-[#8c6b14] font-bold text-sm mt-0.5">
                    {remainingWeeks} week{remainingWeeks === 1 ? '' : 's'} + Off-Season Rollover
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0f291e]">
                  Select Ruling &amp; Blocker Mode
                </p>

                <button
                  type="button"
                  onClick={() => setSelectedMode('STOP_ON_CRITICAL_BLOCKER')}
                  className={`w-full text-left rounded-xl border-2 p-4 transition ${
                    selectedMode === 'STOP_ON_CRITICAL_BLOCKER'
                      ? 'border-[#c59b27] bg-[#f5ebd0]/50'
                      : 'border-[#d5ccba] bg-white hover:border-[#c59b27]/60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="h-5 w-5 text-[#8b2635] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-serif font-bold text-base text-[#0f291e]">
                        Stop on Critical Blocker{' '}
                        <span className="ml-1.5 rounded bg-[#0f291e] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#ddb74b]">
                          Default
                        </span>
                      </p>
                      <p className="text-xs text-[#4f5752] mt-1">
                        Pauses cleanly on the first week with a confirmed doping positive, open
                        stewards&apos; protest, mandatory vet scratch appeal, or active labor
                        stoppage so you can rule manually.
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMode('AUTO_RULE_AND_FINISH')}
                  className={`w-full text-left rounded-xl border-2 p-4 transition ${
                    selectedMode === 'AUTO_RULE_AND_FINISH'
                      ? 'border-[#c59b27] bg-[#f5ebd0]/50'
                      : 'border-[#d5ccba] bg-white hover:border-[#c59b27]/60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Sparkles className="h-5 w-5 text-[#8c6b14] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-serif font-bold text-base text-[#0f291e]">
                        Auto-Rule &amp; Finish Season
                      </p>
                      <p className="text-xs text-[#4f5752] mt-1">
                        Applies conservative standard regulatory rulings to intermediate alerts,
                        simulates every card through Week 48, archives the Season Report Card, and
                        rolls directly into Season {seasonYear + 1}.
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* Stopped Early Banner */}
              {digest.stoppedEarly && (
                <div className="rounded-xl border-2 border-[#8b2635] bg-[#f7e4e7] p-4 flex items-start gap-3">
                  <AlertOctagon className="h-6 w-6 text-[#8b2635] shrink-0 mt-0.5" />
                  <div className="space-y-1.5 flex-1">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8b2635]">
                      Simulation Paused · Critical Blocker at Week {digest.stoppedAtWeek}
                    </p>
                    <p className="font-serif font-bold text-sm text-[#0f291e]">
                      {digest.blockerItem?.title ?? 'Stewards Intervention Required'}
                    </p>
                    <p className="text-xs text-[#4f5752]">
                      {digest.blockerReason ?? 'Resolve this critical issue to continue.'}
                    </p>
                    {digest.blockerItem && onJumpToView && (
                      <button
                        type="button"
                        onClick={() => {
                          const item = digest.blockerItem;
                          handleClose();
                          if (item) {
                            onJumpToView(item.targetViewTab, item.targetEntityId);
                          }
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#8b2635] px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-[#a32e3f]"
                      >
                        Jump to Blocker
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!digest.stoppedEarly && (
                <div className="rounded-xl border border-[#1e6f4e] bg-[#e4f0e9] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-6 w-6 text-[#1e6f4e] shrink-0" />
                    <div>
                      <p className="font-serif font-bold text-base text-[#0f291e]">
                        Rolled into Season {digest.updatedPatch.seasonYear} (Week 1)
                      </p>
                      <p className="text-xs text-[#314b3e]">
                        {digest.autoRulingsAppliedCount > 0
                          ? `${digest.autoRulingsAppliedCount} conservative auto-ruling(s) applied.`
                          : 'No critical blockers required intervention.'}
                      </p>
                    </div>
                  </div>
                  {digest.seasonReportCard && (
                    <div className="rounded-xl border-2 border-[#c59b27] bg-[#0f291e] px-4 py-2 text-center shrink-0">
                      <p className="font-mono text-[9px] uppercase tracking-widest text-[#ddb74b]">
                        Report Grade
                      </p>
                      <p className="font-serif text-2xl font-bold text-[#f8f5ee]">
                        {digest.seasonReportCard.overallGrade}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* KPI Digest Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-3 text-[#f8f5ee]">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#9aa7b0]">
                    Races Run
                  </p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#ddb74b] mt-0.5">
                    {digest.racesRun}
                  </p>
                </div>
                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-3 text-[#f8f5ee]">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#9aa7b0]">
                    Total Handle
                  </p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#f8f5ee] mt-0.5">
                    {formatUsdCompact(digest.totalHandleUsd)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-3 text-[#f8f5ee]">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#9aa7b0]">
                    Net Treasury Δ
                  </p>
                  <p
                    className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${
                      digest.netTreasuryDeltaUsd >= 0 ? 'text-emerald-300' : 'text-rose-400'
                    }`}
                  >
                    {digest.netTreasuryDeltaUsd >= 0 ? '+' : ''}
                    {formatUsdCompact(digest.netTreasuryDeltaUsd)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-3 text-[#f8f5ee]">
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#9aa7b0]">
                    Track Records
                  </p>
                  <p className="font-mono text-xl font-bold tabular-nums text-[#ddb74b] mt-0.5">
                    {digest.newTrackRecords.length}
                  </p>
                </div>
              </div>

              {/* Triple Crown & World Cup Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#d5ccba] bg-white p-3.5 space-y-1.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] flex items-center gap-1.5">
                    <Trophy className="h-3.5 w-3.5" />
                    Triple Crown Winners
                  </p>
                  {digest.tripleCrownWinners.length === 0 ? (
                    <p className="text-xs text-[#707873]">No sweep achieved this season.</p>
                  ) : (
                    digest.tripleCrownWinners.map((w) => (
                      <p key={w.horseId} className="font-serif font-bold text-sm text-[#0f291e]">
                        {w.horseName}{' '}
                        <span className="font-mono text-[10px] text-[#8c6b14]">({w.circuit})</span>
                      </p>
                    ))
                  )}
                </div>

                <div className="rounded-xl border border-[#d5ccba] bg-white p-3.5 space-y-1.5">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0f291e] flex items-center gap-1.5">
                    <Globe className="h-3.5 w-3.5 text-[#c59b27]" />
                    World Cup Champion
                  </p>
                  {digest.worldCupChampion ? (
                    <p className="font-serif font-bold text-sm text-[#0f291e]">
                      {digest.worldCupChampion.region.replace('_', ' ')}{' '}
                      <span className="font-mono text-[11px] text-[#1e6f4e]">
                        ({digest.worldCupChampion.totalPoints} pts)
                      </span>
                    </p>
                  ) : (
                    <p className="text-xs text-[#707873]">Standings pending.</p>
                  )}
                </div>
              </div>

              {/* New Track Records List */}
              {digest.newTrackRecords.length > 0 && (
                <div className="rounded-xl border border-[#d5ccba] bg-white p-3.5 space-y-2">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0f291e] flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-[#c59b27]" />
                    New Track Records Set ({digest.newTrackRecords.length})
                  </p>
                  <div className="max-h-32 overflow-y-auto divide-y divide-[#efeadd] text-xs">
                    {digest.newTrackRecords.slice(0, 8).map((rec) => (
                      <div key={`${rec.raceId}_${rec.timeSeconds}`} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[#0f291e]">
                          <strong>{rec.horseName}</strong> · {rec.racecourseName} (
                          {formatRaceDistanceLabel(rec.distanceFurlongs, rec.discipline)})
                        </span>
                        <span className="font-mono font-bold text-[#8c6b14] shrink-0 tabular-nums">
                          {rec.timeSeconds.toFixed(2)}s
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* End of Season Breeding/Sales summary */}
              {digest.endOfSeasonReport && (
                <div className="rounded-xl border border-[#d5ccba] bg-[#efeadd] px-4 py-3 text-xs text-[#4f5752] flex flex-wrap gap-x-4 gap-y-1 font-mono">
                  <span>
                    <strong className="text-[#0f291e]">+{digest.endOfSeasonReport.foalCrop.length}</strong>{' '}
                    Homebred 2YOs
                  </span>
                  <span>
                    <strong className="text-[#0f291e]">{digest.endOfSeasonReport.auctionCatalog.length}</strong>{' '}
                    New Yearling Lots
                  </span>
                  <span>
                    <strong className="text-[#0f291e]">
                      {formatUsd(digest.updatedPatch.treasury)}
                    </strong>{' '}
                    Ending Treasury
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-[#efeadd] px-6 py-3.5 border-t border-[#d5ccba] flex items-center justify-end gap-2.5 shrink-0">
          {!digest ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-[#c5baa3] px-4 py-2 font-mono text-xs font-bold text-[#4f5752] hover:bg-[#e5dfd0]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={running}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] border border-[#c59b27] px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331] disabled:opacity-60 transition"
              >
                <Flag className="h-3.5 w-3.5" />
                {running ? 'Simulating...' : 'Run Simulation'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl bg-[#0f291e] border border-[#c59b27] px-5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331]"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SimulateSeasonModal;
