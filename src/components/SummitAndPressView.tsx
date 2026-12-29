/**
 * Turf & Track Commissioner — Global Stewards' Summit & Press Conference Room View
 * Two Heritage Turf Club tabs:
 *   1. Global Stewards' Summit: Active multilateral resolution cards, 5-region weighted
 *      delegate tallies with monospace supermajority progress bar, exemption/subsidy
 *      lobby actions, Call Floor Vote, and ratified treaty archive.
 *   2. Press Conference Room: Live reporter transcript feed with outlet/reporter
 *      attribution, 4 selectable quote cards showing tone badges & stat-impact
 *      previews, and a chronological past Q&A log.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Gavel,
  Globe2,
  Landmark,
  MessageSquareQuote,
  Mic,
  Newspaper,
  ScrollText,
  ShieldCheck,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsdCompact } from '../engine/economyEngine';
import {
  computeSummitIntegrityBonus,
  computeSummitVoteTally,
  EXEMPTION_COST_USD,
  PRESS_TONE_LABELS,
  PRESS_TOPIC_LABELS,
  RESOLUTION_CATEGORY_LABELS,
  RESOLUTION_TO_POLICY_CATEGORY,
  SUBSIDY_COST_USD,
  SUMMIT_REGION_LABELS,
} from '../engine/summitPressEngine';
import { playStewardGavel } from '../engine/soundEngine';
import type {
  DelegateStance,
  PressResponseTone,
  SummitResolutionStatus,
} from '../types/summitAndPress';

type SummitPressTab = 'SUMMIT' | 'PRESS';

const STANCE_STYLE: Record<DelegateStance, string> = {
  SUPPORT: 'bg-[#1e6f4e]/20 text-[#1e6f4e] border-[#1e6f4e]/50',
  UNDECIDED: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  OPPOSE: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

const RESOLUTION_STATUS_STYLE: Record<SummitResolutionStatus, string> = {
  DRAFT: 'bg-[#253036] text-[#c9d4dc] border-[#4b5563]',
  ON_FLOOR: 'bg-[#c59b27]/20 text-[#ddb74b] border-[#c59b27]/60',
  RATIFIED: 'bg-[#1e6f4e]/25 text-[#7ad9a8] border-[#1e6f4e]/60',
  DEFEATED: 'bg-[#8b2635]/25 text-[#f28c9b] border-[#8b2635]/60',
};

const TONE_STYLE: Record<PressResponseTone, string> = {
  TRANSPARENT: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  DEFENSIVE: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/40',
  REFORMIST: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40',
  COMMERCIAL: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
};

function formatSigned(val: number): string {
  return val > 0 ? `+${val}` : String(val);
}

export const SummitAndPressView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    summitResolutions,
    pressSessions,
    boardConfidenceOffset,
    conveneAnnualSummit,
    lobbySummitBloc,
    callSummitVote,
    answerPressQuestion,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<SummitPressTab>('SUMMIT');
  const [toast, setToast] = useState<{ kind: 'OK' | 'ERR'; message: string } | null>(null);

  const pushToast = (kind: 'OK' | 'ERR', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 3200);
  };

  const activeResolutions = useMemo(
    () => summitResolutions.filter((r) => r.status === 'DRAFT' || r.status === 'ON_FLOOR'),
    [summitResolutions]
  );

  const archivedResolutions = useMemo(
    () => summitResolutions.filter((r) => r.status === 'RATIFIED' || r.status === 'DEFEATED'),
    [summitResolutions]
  );

  const ratifiedCount = useMemo(
    () => summitResolutions.filter((r) => r.status === 'RATIFIED').length,
    [summitResolutions]
  );

  const defeatedCount = useMemo(
    () => summitResolutions.filter((r) => r.status === 'DEFEATED').length,
    [summitResolutions]
  );

  const integrityBonus = useMemo(
    () => computeSummitIntegrityBonus(summitResolutions),
    [summitResolutions]
  );

  const hasCurrentSeasonSummit = useMemo(
    () => summitResolutions.some((r) => r.seasonYear === seasonYear),
    [summitResolutions, seasonYear]
  );

  const pendingSessions = useMemo(
    () => pressSessions.filter((s) => s.status === 'PENDING'),
    [pressSessions]
  );

  const answeredSessions = useMemo(
    () => pressSessions.filter((s) => s.status === 'ANSWERED'),
    [pressSessions]
  );

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Hunter Green Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Globe2 className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Week {currentWeek} · Multilateral Diplomacy &amp; Media Desk
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Global Stewards&apos; Summit &amp; Press Room
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Treasury</span>
              <span className="font-bold text-[#ddb74b]">{formatUsdCompact(treasury)}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Ratified</span>
              <span className="font-bold text-[#7ad9a8]">{ratifiedCount}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Pending Press</span>
              <span
                className={`font-bold ${
                  pendingSessions.length > 0 ? 'text-[#f2c464]' : 'text-[#7ad9a8]'
                }`}
              >
                {pendingSessions.length}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              {
                id: 'SUMMIT',
                label: "Global Stewards' Summit",
                icon: Landmark,
                badge: activeResolutions.length,
              },
              {
                id: 'PRESS',
                label: 'Press Conference Room',
                icon: Mic,
                badge: pendingSessions.length,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-t-xl px-4 py-2.5 font-mono text-xs font-bold transition-colors border-t border-x ${
                  isActive
                    ? 'bg-[#ede8dc] text-[#0f291e] border-[#c59b27]'
                    : 'bg-[#1a4331]/40 text-[#f8f5ee]/80 border-transparent hover:bg-[#1a4331]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      isActive
                        ? 'bg-[#0f291e] text-[#ddb74b]'
                        : 'bg-[#c59b27] text-[#0f291e]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {toast && (
          <div
            className={`rounded-xl border px-4 py-3 font-mono text-xs font-bold flex items-center gap-2 ${
              toast.kind === 'OK'
                ? 'border-[#1e6f4e] bg-[#e4f0e9] text-[#0f291e]'
                : 'border-[#8b2635] bg-[#f7e4e7] text-[#8b2635]'
            }`}
          >
            {toast.kind === 'OK' ? (
              <CheckCircle2 className="h-4 w-4 text-[#1e6f4e] shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-[#8b2635] shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        )}

        {/* ── TAB 1: GLOBAL STEWARDS' SUMMIT ───────────────────────────────────── */}
        {activeTab === 'SUMMIT' && (
          <div className="space-y-6">
            {/* Telemetry Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Open Floor Bills</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">
                  {activeResolutions.length}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">5 regional blocs voting</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Ratified Treaties</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">{ratifiedCount}</p>
                <p className="text-[10px] text-[#697882] mt-1">Harmonized rulebooks</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Defeated Bills</p>
                <p className="text-2xl font-bold text-[#f28c9b] mt-1">{defeatedCount}</p>
                <p className="text-[10px] text-[#697882] mt-1">May spark press briefing</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Integrity Audit Bonus</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">+{integrityBonus}</p>
                <p className="text-[10px] text-[#697882] mt-1">Season report pillar lift</p>
              </div>
            </section>

            {/* Convene CTA if current season hasn't convened */}
            {!hasCurrentSeasonSummit && (
              <section className="rounded-2xl border border-[#c59b27] bg-[#f8f5ee] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#0f291e]">
                    Convene Season {seasonYear} Global Stewards&apos; Summit
                  </h2>
                  <p className="text-xs text-[#4f5752]">
                    Place four new harmonization resolutions on the floor weighted by graded-race volume and reciprocity treaties.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    conveneAnnualSummit();
                    pushToast('OK', `Season ${seasonYear} summit resolutions convened.`);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331] shrink-0"
                >
                  <Landmark className="h-4 w-4" />
                  Convene Summit
                </button>
              </section>
            )}

            {/* Active Resolution Cards */}
            {activeResolutions.length === 0 ? (
              <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                All current summit resolutions have been voted on. Check the ratified treaty archive below or advance to next season.
              </div>
            ) : (
              <section className="space-y-5">
                {activeResolutions.map((res) => {
                  const tally = computeSummitVoteTally(res);
                  const policyTarget = RESOLUTION_TO_POLICY_CATEGORY[res.category];
                  return (
                    <article
                      key={res.id}
                      className="rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] overflow-hidden shadow-md"
                    >
                      {/* Card Header */}
                      <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]/50 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                            <span className="rounded bg-[#c59b27] px-2 py-0.5 font-bold text-[#0f291e]">
                              S{res.seasonYear} · {RESOLUTION_CATEGORY_LABELS[res.category]}
                            </span>
                            <span className="rounded border border-[#f8f5ee]/25 px-2 py-0.5 text-[#f8f5ee]/85">
                              Maps to {policyTarget} → {res.targetStrictness}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-bold ${RESOLUTION_STATUS_STYLE[res.status]}`}
                            >
                              {res.status}
                            </span>
                          </div>
                          <h2 className="font-serif text-xl font-bold">{res.title}</h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const out = callSummitVote(res.id);
                            if (out.ok) {
                              playStewardGavel();
                              pushToast(
                                out.ratified ? 'OK' : 'ERR',
                                out.ratified
                                  ? `Ratified (${tally.supportPct}%)! ${policyTarget} harmonized to ${res.targetStrictness}.`
                                  : `Defeated (${tally.supportPct}% vs ${res.supermajorityRequiredPct}% required).`
                              );
                            } else {
                              pushToast('ERR', out.error ?? 'Vote could not be called.');
                            }
                          }}
                          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-mono text-xs font-bold shrink-0 transition-colors ${
                            tally.meetsThreshold
                              ? 'bg-[#c59b27] text-[#0f291e] hover:bg-[#ddb74b]'
                              : 'border border-[#c59b27]/70 bg-[#1a4331] text-[#ddb74b] hover:bg-[#245740]'
                          }`}
                        >
                          <Gavel className="h-4 w-4" />
                          Call Floor Vote ({tally.supportPct}%/{res.supermajorityRequiredPct}%)
                        </button>
                      </div>

                      {/* Monospace Supermajority Tally Bar */}
                      <div className="px-5 py-4 bg-[#1b2328] text-[#e6ebf0] font-mono text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Weighted Tally: <strong className="text-[#7ad9a8]">{tally.supportWeight} Support</strong>{' '}
                            · <strong className="text-[#ddb74b]">{tally.undecidedWeight} Undecided</strong>{' '}
                            · <strong className="text-[#f28c9b]">{tally.opposeWeight} Oppose</strong>{' '}
                            <span className="text-[#9aa7b0]">(of {tally.totalWeight})</span>
                          </span>
                          <span
                            className={
                              tally.meetsThreshold
                                ? 'font-bold text-[#7ad9a8]'
                                : 'font-bold text-[#f2c464]'
                            }
                          >
                            {tally.supportPct}% / {res.supermajorityRequiredPct}% Req.{' '}
                            {tally.meetsThreshold ? '· PASS READY' : '· SHORT'}
                          </span>
                        </div>
                        <div className="relative h-3.5 rounded-full bg-[#253036] overflow-hidden border border-[#36454e]">
                          <div
                            className={`h-full transition-all ${
                              tally.meetsThreshold ? 'bg-[#1e6f4e]' : 'bg-[#c59b27]'
                            }`}
                            style={{ width: `${tally.supportPct}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-[#f8f5ee]"
                            style={{ left: `${res.supermajorityRequiredPct}%` }}
                            title={`Supermajority threshold: ${res.supermajorityRequiredPct}%`}
                          />
                        </div>
                      </div>

                      {/* 5-Region Delegate Blocs */}
                      <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                        {res.delegateVotes.map((vote) => {
                          const canLobby = vote.stance !== 'SUPPORT';
                          return (
                            <div
                              key={vote.region}
                              className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3.5 flex flex-col justify-between gap-3"
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                                  <span className="font-bold text-[#0f291e]">
                                    {SUMMIT_REGION_LABELS[vote.region]}
                                  </span>
                                  <span className="rounded bg-[#0f291e] px-1.5 py-0.5 font-bold text-[#ddb74b]">
                                    ×{vote.votingWeight}
                                  </span>
                                </div>
                                <span
                                  className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${STANCE_STYLE[vote.stance]}`}
                                >
                                  {vote.stance}
                                </span>
                                <p className="text-[11px] leading-snug text-[#4f5752]">
                                  {vote.keyConcern}
                                </p>
                              </div>

                              {canLobby ? (
                                <div className="space-y-1.5 pt-2 border-t border-[#e0d8c8]">
                                  <button
                                    type="button"
                                    disabled={treasury < EXEMPTION_COST_USD}
                                    onClick={() => {
                                      const out = lobbySummitBloc(res.id, vote.region, 'EXEMPTION');
                                      if (out.ok) {
                                        pushToast(
                                          'OK',
                                          `Regional exemption granted to ${SUMMIT_REGION_LABELS[vote.region]}.`
                                        );
                                      } else {
                                        pushToast('ERR', out.error ?? 'Could not grant exemption.');
                                      }
                                    }}
                                    className="w-full inline-flex items-center justify-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#e8d6a3] disabled:opacity-40"
                                  >
                                    <ScrollText className="h-3 w-3 text-[#8c6b14]" />
                                    Exemption ({formatUsdCompact(EXEMPTION_COST_USD)})
                                  </button>
                                  <button
                                    type="button"
                                    disabled={treasury < SUBSIDY_COST_USD}
                                    onClick={() => {
                                      const out = lobbySummitBloc(res.id, vote.region, 'SUBSIDY');
                                      if (out.ok) {
                                        pushToast(
                                          'OK',
                                          `Lab/travel subsidy flipped ${SUMMIT_REGION_LABELS[vote.region]} to SUPPORT.`
                                        );
                                      } else {
                                        pushToast('ERR', out.error ?? 'Could not commit subsidy.');
                                      }
                                    }}
                                    className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f291e] px-2 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331] disabled:opacity-40"
                                  >
                                    <Coins className="h-3 w-3" />
                                    Subsidy ({formatUsdCompact(SUBSIDY_COST_USD)})
                                  </button>
                                </div>
                              ) : (
                                <div className="pt-2 border-t border-[#e0d8c8] flex items-center gap-1 font-mono text-[10px] font-bold text-[#1e6f4e]">
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                  Pledged Support
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}

            {/* Ratified Treaty & Vote Archive */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-[#c59b27]" />
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Treaty &amp; Floor Vote Archive
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  {archivedResolutions.length} finalized
                </span>
              </div>

              {archivedResolutions.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#9aa7b0]">
                  No treaties ratified or defeated yet. Call a floor vote on an active resolution above.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="bg-[#253036] text-[#9aa7b0] uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Season</th>
                        <th className="py-3 px-4">Resolution</th>
                        <th className="py-3 px-4">Policy Target</th>
                        <th className="py-3 px-4 text-right">Support %</th>
                        <th className="py-3 px-4 text-center">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#36454e]">
                      {archivedResolutions.map((res) => {
                        const tally = computeSummitVoteTally(res);
                        return (
                          <tr key={res.id} className="hover:bg-[#253036]/60">
                            <td className="py-3 px-4 font-bold text-[#ddb74b]">S{res.seasonYear}</td>
                            <td className="py-3 px-4 font-sans font-semibold text-[#f8f5ee]">
                              {res.title}
                            </td>
                            <td className="py-3 px-4 text-[#c9d4dc]">
                              {RESOLUTION_TO_POLICY_CATEGORY[res.category]} → {res.targetStrictness}
                            </td>
                            <td className="py-3 px-4 text-right font-bold">
                              {tally.supportPct}% / {res.supermajorityRequiredPct}%
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${RESOLUTION_STATUS_STYLE[res.status]}`}
                              >
                                {res.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── TAB 2: PRESS CONFERENCE ROOM ─────────────────────────────────────── */}
        {activeTab === 'PRESS' && (
          <div className="space-y-6">
            {/* Telemetry Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Pending Briefings</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    pendingSessions.length > 0 ? 'text-[#f2c464]' : 'text-[#7ad9a8]'
                  }`}
                >
                  {pendingSessions.length}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Awaiting official quote</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Answered Q&amp;As</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">{answeredSessions.length}</p>
                <p className="text-[10px] text-[#697882] mt-1">Logged in news feed</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Public Trust / Welfare</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {publicTrust} / {horseWelfareRating}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Live regulatory pulse</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Board Press Delta</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    boardConfidenceOffset >= 0 ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'
                  }`}
                >
                  {formatSigned(boardConfidenceOffset)}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Applied to report cards</p>
              </div>
            </section>

            {/* Live Pending Transcript Feed */}
            <section className="space-y-5">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#8c6b14]" />
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Live Press Podium Queue
                </h2>
              </div>

              {pendingSessions.length === 0 ? (
                <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                  The press room is quiet. New questions arrive automatically after confirmed split-B positives, precedent reversals, labor stoppages, track records, or contested summit votes.
                </div>
              ) : (
                pendingSessions.map((session) => (
                  <article
                    key={session.id}
                    className="rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] overflow-hidden shadow-md"
                  >
                    <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]/50 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] mb-1">
                          <span className="rounded bg-[#c59b27] px-2 py-0.5 font-bold text-[#0f291e]">
                            {PRESS_TOPIC_LABELS[session.topic]}
                          </span>
                          <span className="text-[#ddb74b]">
                            S{session.seasonYear} · W{session.week}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl font-bold">{session.headline}</h3>
                      </div>
                      <div className="text-right font-mono text-[11px]">
                        <p className="font-bold text-[#ddb74b]">{session.outletName}</p>
                        <p className="text-[#f8f5ee]/75">{session.reporterName}</p>
                      </div>
                    </div>

                    <div className="p-5 space-y-4">
                      <blockquote className="rounded-xl border-l-4 border-[#c59b27] bg-[#fffcf7] px-4 py-3.5 text-sm italic text-[#1c201e]">
                        &ldquo;{session.promptQuestion}&rdquo;
                      </blockquote>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {session.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              answerPressQuestion(session.id, opt.id);
                              pushToast(
                                'OK',
                                `Statement issued to ${session.outletName} (${PRESS_TONE_LABELS[opt.tone]}).`
                              );
                            }}
                            className="text-left rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 hover:border-[#c59b27] hover:bg-[#f5ebd0]/50 transition-colors flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-serif text-sm font-bold text-[#0f291e]">
                                  {opt.label}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold shrink-0 ${TONE_STYLE[opt.tone]}`}
                                >
                                  {PRESS_TONE_LABELS[opt.tone]}
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed text-[#4f5752]">
                                &ldquo;{opt.quotePreview}&rdquo;
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-[#e0d8c8] font-mono text-[10px] font-bold">
                              <span
                                className={
                                  opt.publicTrustDelta >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'
                                }
                              >
                                Trust {formatSigned(opt.publicTrustDelta)}
                              </span>
                              <span
                                className={
                                  opt.horseWelfareDelta >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'
                                }
                              >
                                Welfare {formatSigned(opt.horseWelfareDelta)}
                              </span>
                              <span
                                className={
                                  opt.syndicateSatisfactionDelta >= 0
                                    ? 'text-[#1e6f4e]'
                                    : 'text-[#8b2635]'
                                }
                              >
                                Syndicates {formatSigned(opt.syndicateSatisfactionDelta)}
                              </span>
                              <span
                                className={
                                  opt.boardConfidenceDelta >= 0
                                    ? 'text-[#1d4e89]'
                                    : 'text-[#8b2635]'
                                }
                              >
                                Board {formatSigned(opt.boardConfidenceDelta)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </section>

            {/* Past Q&A Log */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Newspaper className="h-4 w-4 text-[#c59b27]" />
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Recorded Transcript &amp; Q&amp;A Log
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  {answeredSessions.length} transcript(s)
                </span>
              </div>

              {answeredSessions.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#9aa7b0]">
                  No completed press statements recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[#36454e]">
                  {answeredSessions.map((session) => {
                    const chosen = session.options.find((o) => o.id === session.chosenOptionId);
                    return (
                      <div key={session.id} className="p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#ddb74b]">
                              S{session.seasonYear} · W{session.week}
                            </span>
                            <span className="text-[#c9d4dc]">
                              {session.outletName} ({session.reporterName})
                            </span>
                          </div>
                          {chosen && (
                            <span className="rounded-full border border-[#c59b27]/50 bg-[#c59b27]/15 px-2.5 py-0.5 font-bold text-[#ddb74b]">
                              {PRESS_TONE_LABELS[chosen.tone]}
                            </span>
                          )}
                        </div>
                        <p className="font-serif text-base font-bold text-[#f8f5ee]">
                          {session.headline}
                        </p>
                        {chosen && (
                          <div className="rounded-xl bg-[#253036] px-4 py-3 text-xs text-[#e6ebf0] flex items-start gap-2.5">
                            <MessageSquareQuote className="h-4 w-4 text-[#c59b27] shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <p className="italic">&ldquo;{chosen.quotePreview}&rdquo;</p>
                              <p className="font-mono text-[10px] text-[#9aa7b0]">
                                Trust {formatSigned(chosen.publicTrustDelta)} · Welfare{' '}
                                {formatSigned(chosen.horseWelfareDelta)} · Syndicates{' '}
                                {formatSigned(chosen.syndicateSatisfactionDelta)} · Board{' '}
                                {formatSigned(chosen.boardConfidenceDelta)}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default SummitAndPressView;
