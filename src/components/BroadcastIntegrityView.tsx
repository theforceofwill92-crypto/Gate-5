/**
 * Turf & Track Commissioner — Pari-Mutuel Integrity & Broadcast Media War Room
 * Two Heritage Turf Club tabs:
 *   1. Surveillance Desk (ML vs. closing-odds drift table, WageringCapRule controls,
 *      and active IntegrityCase ruling cards)
 *   2. Media & Post-Time War Room (4 broadcast partner contracts, weekly post-time
 *      timeline highlighting G1/Triple Crown clashes, and one-click slot shifts)
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSignature,
  Gavel,
  Lock,
  Radio,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sliders,
  Tv,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  CHARGE_TYPE_LABELS,
  computeCapHandleMultiplier,
  formatMinutesToTime,
  PARTNER_TIER_LABELS,
  POOL_CHANNEL_LABELS,
} from '../engine/integrityMediaEngine';
import { REGION_SHORT } from '../engine/operationsEngine';
import { CONCESSION_LABELS } from '../engine/renewalsRecordsEngine';
import type {
  IntegrityRulingType,
  PoolChannel,
  PostTimeSlot,
} from '../types/integrityAndMedia';
import type { MediaRenewalTalk, RenewalConcession } from '../types/renewalsAndRecords';

type IntegrityMediaTab = 'SURVEILLANCE' | 'MEDIA_WAR_ROOM' | 'RENEWALS';

const RENEWAL_STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  COUNTERED: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  SIGNED: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/50',
  WALKED_AWAY: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

const SEVERITY_STYLE: Record<string, string> = {
  LOW: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  ELEVATED: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/50',
  CRITICAL: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

const CASE_STATUS_STYLE: Record<string, string> = {
  INVESTIGATING: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/50',
  SANCTIONED: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40',
  DISMISSED: 'bg-[#4f5752]/15 text-[#4f5752] border-[#4f5752]/40',
};

export const BroadcastIntegrityView: React.FC = () => {
  const {
    currentWeek,
    horses,
    humans,
    syndicates,
    racecourses,
    schedule,
    oddsAlerts,
    wageringCaps,
    integrityCases,
    broadcastPartners,
    postTimeSlots,
    renewalTalks,
    updateWageringCapRule,
    escalateOddsAlert,
    clearOddsAlert,
    decideIntegrityCase,
    shiftRacePostTime,
    executeMediaPartnerAction,
    acceptMediaRenewal,
    counterMediaRenewal,
    releaseMediaPartner,
    openOffSeasonRenewals,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<IntegrityMediaTab>('SURVEILLANCE');
  const [slotFilter, setSlotFilter] = useState<'MARQUEE' | 'ALL'>('MARQUEE');
  const [counterDrafts, setCounterDrafts] = useState<
    Record<string, { fee: number; years: number; concede: boolean }>
  >({});

  const getDraft = (talk: MediaRenewalTalk) =>
    counterDrafts[talk.id] ?? {
      fee: Math.round((talk.proposedAnnualRightsFee * 1.06) / 50_000) * 50_000,
      years: talk.contractYears,
      concede: talk.requiredConcession !== 'NONE',
    };

  const updateDraft = (
    talk: MediaRenewalTalk,
    patch: Partial<{ fee: number; years: number; concede: boolean }>
  ) => {
    setCounterDrafts((prev) => ({
      ...prev,
      [talk.id]: { ...getDraft(talk), ...patch },
    }));
  };

  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);
  const syndicatesById = useMemo(() => new Map(syndicates.map((s) => [s.id, s])), [syndicates]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);
  const coursesById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);
  const partnersById = useMemo(
    () => new Map(broadcastPartners.map((p) => [p.id, p])),
    [broadcastPartners]
  );

  const capHandleMult = useMemo(() => computeCapHandleMultiplier(wageringCaps), [wageringCaps]);
  const openAlertsCount = oddsAlerts.filter((a) => a.status === 'OPEN').length;
  const activeCasesCount = integrityCases.filter((c) => c.status === 'INVESTIGATING').length;
  const totalRightsFee = broadcastPartners.reduce((sum, p) => sum + p.annualRightsFee, 0);
  const totalClashes = postTimeSlots.reduce((sum, s) => sum + s.overlapClashCount, 0);
  const openRenewalsCount = renewalTalks.filter(
    (t) => t.status === 'PENDING' || t.status === 'COUNTERED'
  ).length;
  const sanctionedCasesCount = integrityCases.filter((c) => c.status === 'SANCTIONED').length;

  const groupedSlots = useMemo(() => {
    const filtered = postTimeSlots.filter((slot) => {
      if (slotFilter === 'ALL') return true;
      const race = racesById.get(slot.raceId);
      return Boolean(race && (race.grade === 'G1' || race.isTripleCrownLeg || slot.overlapClashCount > 0));
    });
    const byWeek = new Map<number, PostTimeSlot[]>();
    for (const slot of filtered) {
      const list = byWeek.get(slot.week) ?? [];
      list.push(slot);
      byWeek.set(slot.week, list);
    }
    return [...byWeek.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([week, slots]) => ({
        week,
        slots: slots.sort((a, b) => a.postTimeMinuteOfDay - b.postTimeMinuteOfDay),
      }));
  }, [postTimeSlots, slotFilter, racesById]);

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Week {currentWeek} · Pari-Mutuel Integrity &amp; Broadcast Directorate
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Integrity &amp; Media War Room
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Rights</span>
              <span className="font-bold text-[#ddb74b]">{formatUsdCompact(totalRightsFee)}/yr</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Alerts</span>
              <span className="font-bold text-[#f2c464]">{openAlertsCount}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Cases</span>
              <span className="font-bold text-[#f28c9b]">{activeCasesCount}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Clashes</span>
              <span className={`font-bold ${totalClashes > 0 ? 'text-[#f28c9b]' : 'text-[#7ad9a8]'}`}>
                {totalClashes}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              { id: 'SURVEILLANCE', label: 'Surveillance Desk', icon: Scale, badge: openAlertsCount + activeCasesCount },
              { id: 'MEDIA_WAR_ROOM', label: 'Media & Post-Time War Room', icon: Tv, badge: totalClashes || undefined },
              { id: 'RENEWALS', label: 'Contract Renewals', icon: FileSignature, badge: openRenewalsCount || undefined },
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
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      isActive ? 'bg-[#0f291e] text-[#ddb74b]' : 'bg-[#c59b27] text-[#0f291e]'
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
        {/* ── TAB 1: SURVEILLANCE DESK ────────────────────────────────────────────── */}
        {activeTab === 'SURVEILLANCE' && (
          <div className="space-y-6">
            {/* Wagering Cap & CAW Cutoff Controls */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sliders className="h-5 w-5 text-[#c59b27]" />
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                      Pool Wagering Caps &amp; CAW Cutoff Rules
                    </h2>
                    <p className="text-xs text-[#4f5752]">
                      Tighter cutoffs and lower ticket caps suppress anomaly spikes &amp; raise trust while modestly trimming peak handle.
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#1b2328] px-3 py-1.5 font-mono text-xs font-bold text-[#ddb74b]">
                  Handle Factor: {(capHandleMult * 100).toFixed(0)}%
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {wageringCaps.map((rule) => (
                  <div
                    key={rule.poolChannel}
                    className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 space-y-3"
                  >
                    <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0f291e]">
                      {POOL_CHANNEL_LABELS[rule.poolChannel]}
                    </p>

                    <label className="block space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#4f5752]">Max Single Ticket</span>
                        <strong className="text-[#0f291e]">{formatUsd(rule.maxSingleTicketUsd)}</strong>
                      </div>
                      <input
                        type="range"
                        min={2500}
                        max={50000}
                        step={2500}
                        value={rule.maxSingleTicketUsd}
                        onChange={(e) =>
                          updateWageringCapRule(rule.poolChannel as PoolChannel, {
                            maxSingleTicketUsd: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#0f291e]"
                      />
                    </label>

                    <label className="block space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#4f5752]">CAW Cutoff (pre-post)</span>
                        <strong className="text-[#8c6b14]">
                          {rule.computerAssistedWageringCutoffMinutes} min
                        </strong>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        value={rule.computerAssistedWageringCutoffMinutes}
                        onChange={(e) =>
                          updateWageringCapRule(rule.poolChannel as PoolChannel, {
                            computerAssistedWageringCutoffMinutes: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#c59b27]"
                      />
                    </label>

                    <label className="block space-y-1 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#4f5752]">Commingling Split</span>
                        <strong className="text-[#1d4e89]">
                          {(rule.comminglingTakeoutSplit * 100).toFixed(0)}%
                        </strong>
                      </div>
                      <input
                        type="range"
                        min={0.05}
                        max={0.3}
                        step={0.01}
                        value={rule.comminglingTakeoutSplit}
                        onChange={(e) =>
                          updateWageringCapRule(rule.poolChannel as PoolChannel, {
                            comminglingTakeoutSplit: Number(e.target.value),
                          })
                        }
                        className="w-full accent-[#1d4e89]"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </section>

            {/* Morning-Line vs Closing-Odds Drift Table */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Morning-Line vs. Closing-Odds Drift Monitor
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Flags sharp late steam (&lt; 0.70x) or insider drift (&gt; 1.35x) diverging from form &amp; vet status.
                  </p>
                </div>
                <Radio className="h-5 w-5 text-[#c59b27]" />
              </div>

              {oddsAlerts.length === 0 ? (
                <p className="p-6 text-center text-sm text-[#9aa7b0]">
                  No late-pool odds drift anomalies currently recorded.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead>
                      <tr className="bg-[#253036] text-[#ddb74b]">
                        <th className="px-4 py-2.5">Wk / Race</th>
                        <th className="px-4 py-2.5">Runner &amp; Rider</th>
                        <th className="px-4 py-2.5">Pool</th>
                        <th className="px-4 py-2.5">ML &rarr; Close</th>
                        <th className="px-4 py-2.5">Ratio</th>
                        <th className="px-4 py-2.5">Severity</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#36454e]">
                      {oddsAlerts.slice(0, 20).map((alert) => {
                        const race = racesById.get(alert.raceId);
                        const horse = horsesById.get(alert.horseId);
                        const rider = humansById.get(alert.jockeyOrDriverId);
                        const isSteam = alert.driftRatio < 1;
                        return (
                          <tr key={alert.id} className="hover:bg-[#253036]/60">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-[#ddb74b]">W{alert.week}</span>{' '}
                              <span className="text-[#c7d2d9]">{race?.name ?? alert.raceId}</span>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-sans font-bold text-[#f8f5ee]">
                                {horse?.name ?? alert.horseId}
                              </p>
                              <p className="text-[10px] text-[#9aa7b0]">
                                {rider?.name ?? alert.jockeyOrDriverId}
                              </p>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-[#c7d2d9]">
                              {POOL_CHANNEL_LABELS[alert.poolChannel]}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {alert.morningLineOdds.toFixed(2)} &rarr;{' '}
                              <strong className={isSteam ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'}>
                                {alert.closingOdds.toFixed(2)}
                              </strong>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={isSteam ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'}>
                                {alert.driftRatio.toFixed(2)}x {isSteam ? 'STEAM' : 'DRIFT'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                  SEVERITY_STYLE[alert.severity] ?? ''
                                }`}
                              >
                                {alert.severity}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[11px]">{alert.status}</td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {alert.status === 'OPEN' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => escalateOddsAlert(alert.id)}
                                    className="rounded-lg bg-[#8b2635] px-2.5 py-1 text-[10px] font-bold text-white hover:opacity-90"
                                  >
                                    Escalate
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => clearOddsAlert(alert.id)}
                                    className="rounded-lg border border-[#697882] px-2.5 py-1 text-[10px] font-bold text-[#c7d2d9] hover:bg-[#36454e]"
                                  >
                                    Clear
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-[#697882]">Logged</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Active IntegrityCase Ruling Cards */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Gavel className="h-5 w-5 text-[#c59b27]" />
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Active Integrity Cases ({integrityCases.length})
                </h2>
              </div>

              {integrityCases.length === 0 ? (
                <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                  No open integrity investigations on the Commissioner&apos;s docket.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {integrityCases.map((c) => {
                    const targetActor = humansById.get(c.targetId);
                    const targetSyndicate = syndicatesById.get(c.targetId);
                    const targetName = targetActor?.name ?? targetSyndicate?.name ?? c.targetId;
                    const race = racesById.get(c.raceId);
                    return (
                      <article
                        key={c.id}
                        className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  CASE_STATUS_STYLE[c.status] ?? ''
                                }`}
                              >
                                {c.status}
                              </span>
                              <span className="font-mono text-[10px] font-bold text-[#8c6b14]">
                                {c.targetRole} · W{c.openedWeek}
                              </span>
                            </div>
                            <h3 className="font-serif text-lg font-bold text-[#0f291e] mt-1">
                              {CHARGE_TYPE_LABELS[c.chargeType]}
                            </h3>
                            <p className="text-xs text-[#4f5752]">
                              Respondent: <strong className="text-[#0f291e]">{targetName}</strong>
                              {race ? ` · ${race.name}` : ''}
                            </p>
                          </div>
                          <div className="text-right font-mono shrink-0">
                            <p className="text-[10px] text-[#707873]">Evidence</p>
                            <p className="text-lg font-bold text-[#8b2635]">{c.evidenceScore}%</p>
                          </div>
                        </div>

                        <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              c.evidenceScore >= 70 ? 'bg-[#8b2635]' : c.evidenceScore >= 45 ? 'bg-[#c59b27]' : 'bg-[#1d4e89]'
                            }`}
                            style={{ width: `${c.evidenceScore}%` }}
                          />
                        </div>

                        {c.status === 'INVESTIGATING' ? (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {(
                              [
                                { id: 'ISSUE_FINE_SUSPENSION', label: 'Fine & Suspend', cls: 'bg-[#0f291e] text-[#ddb74b]' },
                                { id: 'FREEZE_COMMINGLED_POOL', label: 'Freeze Pool & Audit (-$55k)', cls: 'bg-[#f5ebd0] text-[#0f291e] border border-[#c59b27]' },
                                { id: 'DISMISS_CASE', label: 'Dismiss Case', cls: 'bg-[#ede8dc] text-[#4f5752] border border-[#cfc5b2]' },
                              ] as { id: IntegrityRulingType; label: string; cls: string }[]
                            ).map((act) => (
                              <button
                                key={act.id}
                                type="button"
                                onClick={() => decideIntegrityCase(c.id, act.id)}
                                className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold hover:opacity-90 ${act.cls}`}
                              >
                                {act.label}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#1e6f4e]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Final Commissioner ruling logged.
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ── TAB 2: MEDIA & POST-TIME WAR ROOM ───────────────────────────────────── */}
        {activeTab === 'MEDIA_WAR_ROOM' && (
          <div className="space-y-6">
            {/* 4 Broadcast Partner Contract Cards */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Tv className="h-5 w-5 text-[#c59b27]" />
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Broadcast Partner Contracts ({broadcastPartners.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {broadcastPartners.map((partner) => (
                  <article
                    key={partner.id}
                    className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full bg-[#0f291e] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#ddb74b]">
                            {PARTNER_TIER_LABELS[partner.tier]}
                          </span>
                          <h3 className="font-serif text-xl font-bold text-[#0f291e] mt-1">
                            {partner.name}
                          </h3>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          <p className="text-[10px] text-[#707873]">Annual Rights</p>
                          <p className="text-base font-bold text-[#1e6f4e]">
                            {formatUsdCompact(partner.annualRightsFee)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                        <div className="rounded-lg border border-[#e0d8c8] bg-[#fffcf7] p-2">
                          <p className="text-[10px] text-[#707873]">Simulcast</p>
                          <p className="font-bold text-[#0f291e]">
                            {Math.round(partner.simulcastShare * 100)}%
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#e0d8c8] bg-[#fffcf7] p-2">
                          <p className="text-[10px] text-[#707873]">Reach</p>
                          <p className="font-bold text-[#0f291e]">{partner.audienceReach}/100</p>
                        </div>
                        <div className="rounded-lg border border-[#e0d8c8] bg-[#fffcf7] p-2">
                          <p className="text-[10px] text-[#707873]">Sentiment</p>
                          <p className={`font-bold ${partner.satisfaction >= 70 ? 'text-[#1e6f4e]' : 'text-[#8c6b14]'}`}>
                            {partner.satisfaction}%
                          </p>
                        </div>
                      </div>

                      <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            partner.satisfaction >= 70 ? 'bg-[#1e6f4e]' : partner.satisfaction >= 50 ? 'bg-[#c59b27]' : 'bg-[#8b2635]'
                          }`}
                          style={{ width: `${partner.satisfaction}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {partner.exclusivityClauses.map((clause) => (
                          <span
                            key={clause}
                            className="inline-flex items-center gap-1 rounded-md border border-[#c59b27]/50 bg-[#f5ebd0]/70 px-2 py-0.5 font-mono text-[10px] text-[#0f291e]"
                          >
                            <Lock className="h-2.5 w-2.5 text-[#8c6b14]" />
                            {clause}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e0d8c8]">
                      <button
                        type="button"
                        onClick={() =>
                          executeMediaPartnerAction(
                            partner.id,
                            'GRANT_WINDOW_EXCLUSIVITY',
                            `Season G1 Prime Exclusivity`
                          )
                        }
                        className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                      >
                        Grant Window Exclusivity
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          executeMediaPartnerAction(partner.id, 'SPLIT_SIMULCAST_FEED')
                        }
                        className="rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#e8d6a3]"
                      >
                        Split Simulcast Feed
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Weekly Post-Time Timeline */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-[#c59b27]" />
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                      Weekly Post-Time Timeline (9:00 AM – 10:00 PM)
                    </h2>
                    <p className="font-mono text-[10px] text-[#9aa7b0]">
                      Red highlights mark G1 / Triple Crown windows within 45 minutes of another card.
                    </p>
                  </div>
                </div>
                <div className="inline-flex rounded-lg border border-[#4d5e69] bg-[#253036] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSlotFilter('MARQUEE')}
                    className={`rounded-md px-3 py-1 font-bold ${
                      slotFilter === 'MARQUEE' ? 'bg-[#c59b27] text-[#0f291e]' : 'text-[#c7d2d9]'
                    }`}
                  >
                    G1 / Clashes
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlotFilter('ALL')}
                    className={`rounded-md px-3 py-1 font-bold ${
                      slotFilter === 'ALL' ? 'bg-[#c59b27] text-[#0f291e]' : 'text-[#c7d2d9]'
                    }`}
                  >
                    All Weeks
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#36454e]">
                {groupedSlots.map(({ week, slots }) => (
                  <div key={week} className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#ddb74b]">
                        WEEK {week}
                      </span>
                      <span className="font-mono text-[10px] text-[#9aa7b0]">
                        {slots.length} Broadcast Slot(s)
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {slots.map((slot) => {
                        const race = racesById.get(slot.raceId);
                        const course = race ? coursesById.get(race.racecourseId) : undefined;
                        const partner = partnersById.get(slot.broadcastPartnerId);
                        const hasClash = slot.overlapClashCount > 0;
                        const leftPct = Math.max(
                          0,
                          Math.min(84, ((slot.postTimeMinuteOfDay - 540) / (1320 - 540)) * 100)
                        );
                        return (
                          <div
                            key={slot.raceId}
                            className={`rounded-xl border p-3 space-y-2 ${
                              hasClash
                                ? 'border-[#8b2635] bg-[#8b2635]/15'
                                : 'border-[#36454e] bg-[#253036]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs font-bold text-[#f8f5ee]">
                                  {formatMinutesToTime(slot.postTimeMinuteOfDay)}
                                </span>
                                <span className="font-serif font-bold text-[#f8f5ee]">
                                  {race?.name ?? slot.raceId}
                                </span>
                                {race?.isTripleCrownLeg && (
                                  <span className="rounded bg-[#c59b27] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0f291e]">
                                    TRIPLE CROWN
                                  </span>
                                )}
                                {course && (
                                  <span className="rounded bg-[#0f291e] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#ddb74b]">
                                    {REGION_SHORT[course.homeRegion]}
                                  </span>
                                )}
                                {hasClash && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#8b2635] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    {slot.overlapClashCount} CLASH
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 font-mono text-[11px]">
                                <span className="text-[#9aa7b0] hidden sm:inline">
                                  {partner?.name ?? 'Unassigned'}
                                </span>
                                <span
                                  className={`font-bold ${
                                    slot.ratingMultiplier >= 1.05
                                      ? 'text-[#7ad9a8]'
                                      : slot.ratingMultiplier < 0.95
                                        ? 'text-[#f28c9b]'
                                        : 'text-[#ddb74b]'
                                  }`}
                                >
                                  {slot.ratingMultiplier.toFixed(2)}x
                                </span>
                              </div>
                            </div>

                            {/* Visual Horizontal Broadcast Timeline Bar */}
                            <div className="relative h-3 rounded-full bg-[#13191d] overflow-hidden">
                              <div
                                className={`absolute top-0 bottom-0 w-12 rounded-full transition-all ${
                                  hasClash ? 'bg-[#d9485f]' : 'bg-[#c59b27]'
                                }`}
                                style={{ left: `${leftPct}%` }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-1.5 font-mono text-[10px]">
                              {[-60, -30, 30, 60].map((delta) => (
                                <button
                                  key={delta}
                                  type="button"
                                  onClick={() => shiftRacePostTime(slot.raceId, delta)}
                                  className="rounded-md border border-[#4d5e69] bg-[#1b2328] px-2.5 py-1 font-bold text-[#ddb74b] hover:bg-[#0f291e]"
                                >
                                  {delta > 0 ? `+${delta}m` : `${delta}m`}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 3: OFF-SEASON CONTRACT RENEWALS ─────────────────────────────────── */}
        {activeTab === 'RENEWALS' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                  Off-Season Broadcast Renewal Table
                </p>
                <h2 className="font-serif text-xl font-bold text-[#0f291e] mt-0.5">
                  Media Rights Renewal Negotiations
                </h2>
                <p className="text-xs text-[#4f5752] mt-1">
                  Offers dynamically incorporate integrity deductions ({sanctionedCasesCount} sanctioned,{' '}
                  {activeCasesCount} open case{activeCasesCount === 1 ? '' : 's'}) and Triple Crown rating multipliers.
                </p>
              </div>
              <button
                type="button"
                onClick={openOffSeasonRenewals}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331] transition-colors shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reprice &amp; Open Renewal Window
              </button>
            </section>

            {renewalTalks.length === 0 ? (
              <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                No renewal talks are currently queued. Open the renewal window above or run End-of-Season rollover.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {renewalTalks.map((talk) => {
                  const partner = partnersById.get(talk.partnerId);
                  const draft = getDraft(talk);
                  const isOpen = talk.status === 'PENDING' || talk.status === 'COUNTERED';
                  const netAdjustPct = Math.round(
                    (talk.tripleCrownRatingBonusPct - talk.integrityPenaltyPct) * 10
                  ) / 10;

                  return (
                    <article
                      key={talk.id}
                      className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  RENEWAL_STATUS_STYLE[talk.status] ?? ''
                                }`}
                              >
                                {talk.status.replace('_', ' ')}
                              </span>
                              <span className="font-mono text-[10px] font-bold text-[#4f5752]">
                                Season {talk.seasonYear} · {talk.roundsRemaining} Round{talk.roundsRemaining === 1 ? '' : 's'} Left
                              </span>
                            </div>
                            <h3 className="font-serif text-xl font-bold text-[#0f291e] mt-1">
                              {partner?.name ?? talk.partnerId}
                            </h3>
                            <p className="font-mono text-[10px] text-[#8c6b14]">
                              {partner ? PARTNER_TIER_LABELS[partner.tier] : 'Broadcast Partner'}
                            </p>
                          </div>

                          <div className="text-right font-mono shrink-0">
                            <p className="text-[10px] text-[#707873]">Proposed Fee</p>
                            <p className="text-lg font-bold text-[#1e6f4e]">
                              {formatUsdCompact(talk.proposedAnnualRightsFee)}/yr
                            </p>
                            <p className="text-[10px] text-[#4f5752]">
                              {talk.contractYears}-yr · {Math.round(talk.proposedSimulcastShare * 100)}% sim
                            </p>
                          </div>
                        </div>

                        {/* Pricing Breakdown Telemetry */}
                        <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-3 font-mono text-xs grid grid-cols-3 gap-2">
                          <div>
                            <p className="text-[9px] uppercase text-[#9aa7b0]">Integrity Penalty</p>
                            <p className={`font-bold ${talk.integrityPenaltyPct > 0 ? 'text-[#f28c9b]' : 'text-[#7ad9a8]'}`}>
                              -{talk.integrityPenaltyPct.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] uppercase text-[#9aa7b0]">TC Rating Bonus</p>
                            <p className="font-bold text-[#ddb74b]">
                              +{talk.tripleCrownRatingBonusPct.toFixed(1)}%
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] uppercase text-[#9aa7b0]">Net Valuation</p>
                            <p className={`font-bold ${netAdjustPct >= 0 ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'}`}>
                              {netAdjustPct >= 0 ? `+${netAdjustPct.toFixed(1)}%` : `${netAdjustPct.toFixed(1)}%`}
                            </p>
                          </div>
                        </div>

                        {/* Required Concession Badge */}
                        <div className="flex items-center gap-2 rounded-lg border border-[#c59b27]/50 bg-[#f5ebd0]/70 px-3 py-2 font-mono text-[11px] text-[#0f291e]">
                          <Lock className="h-3.5 w-3.5 text-[#8c6b14] shrink-0" />
                          <span>
                            Required Concession:{' '}
                            <strong>{CONCESSION_LABELS[talk.requiredConcession as RenewalConcession]}</strong>
                          </span>
                        </div>

                        {/* Interactive Counter-Offer Controls */}
                        {isOpen && (
                          <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3.5 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px]">
                              <label className="space-y-1">
                                <span className="text-[#4f5752] block">Counter Annual Fee ($)</span>
                                <input
                                  type="number"
                                  min={250000}
                                  step={50000}
                                  value={draft.fee}
                                  onChange={(e) =>
                                    updateDraft(talk, {
                                      fee: Math.max(250_000, Number(e.target.value) || talk.proposedAnnualRightsFee),
                                    })
                                  }
                                  className="w-full rounded-lg border border-[#cfc5b2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0f291e]"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="text-[#4f5752] block">Term Length (1–5 yrs)</span>
                                <select
                                  value={draft.years}
                                  onChange={(e) =>
                                    updateDraft(talk, { years: Number(e.target.value) })
                                  }
                                  className="w-full rounded-lg border border-[#cfc5b2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0f291e]"
                                >
                                  {[1, 2, 3, 4, 5].map((yr) => (
                                    <option key={yr} value={yr}>
                                      {yr} Season{yr === 1 ? '' : 's'}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>

                            {talk.requiredConcession !== 'NONE' && (
                              <label className="flex items-center gap-2 font-mono text-[11px] text-[#0f291e] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={draft.concede}
                                  onChange={(e) => updateDraft(talk, { concede: e.target.checked })}
                                  className="accent-[#0f291e]"
                                />
                                Concede {CONCESSION_LABELS[talk.requiredConcession]} in counter-offer
                              </label>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Negotiation Action Buttons */}
                      {isOpen ? (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e0d8c8]">
                          <button
                            type="button"
                            onClick={() => acceptMediaRenewal(talk.id)}
                            className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                          >
                            Accept Terms
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              counterMediaRenewal(talk.id, {
                                proposedAnnualRightsFee: draft.fee,
                                contractYears: draft.years,
                                concedeRequirement: draft.concede,
                              })
                            }
                            className="rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#e8d6a3]"
                          >
                            Submit Counter-Offer
                          </button>
                          <button
                            type="button"
                            onClick={() => releaseMediaPartner(talk.id)}
                            className="rounded-lg border border-[#8b2635]/50 bg-[#8b2635]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#8b2635] hover:bg-[#8b2635]/20"
                          >
                            Release to Open Market
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 pt-2 border-t border-[#e0d8c8] font-mono text-xs text-[#1e6f4e]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {talk.status === 'SIGNED'
                            ? `Executed ${talk.contractYears}-year contract at ${formatUsdCompact(talk.proposedAnnualRightsFee)}/yr.`
                            : 'Partner departed; slot filled by open-market challenger bid.'}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default BroadcastIntegrityView;
