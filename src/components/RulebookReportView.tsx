/**
 * Turf & Track Commissioner — Governance, Stewards' Rulebook & Season Report View
 * Three Heritage Turf Club tabs:
 *   1. Stewards' Rulebook (amend strictness across 5 regulatory policy categories
 *      with live preview deltas and soft-clamped economic balance telemetry)
 *   2. Season Report Card (season-by-season letter-grade cards, 4-pillar breakdown,
 *      and Board Confidence tenure status meter)
 *   3. Save Diagnostics (one-click schema audit, auto-repair log, and clean JSON export)
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  computeAggregateRulebookModifiers,
  getPolicyProfile,
  PILLAR_LABELS,
  POLICY_CATEGORY_DESCRIPTIONS,
  POLICY_CATEGORY_LABELS,
  STRICTNESS_LABELS,
  TENURE_STATUS_LABELS,
} from '../engine/auditAndReportEngine';
import { formatUsdCompact } from '../engine/economyEngine';
import type {
  DiagnosticStatus,
  LetterGrade,
  PolicyStrictness,
  RulebookPolicy,
  TenureStatus,
} from '../types/governanceAudit';

type GovernanceTab = 'RULEBOOK' | 'REPORT_CARD' | 'DIAGNOSTICS';

const STRICTNESS_OPTIONS: PolicyStrictness[] = ['LENIENT', 'STANDARD', 'STRICT'];

const GRADE_STYLE: Record<LetterGrade, string> = {
  'A+': 'bg-[#1e6f4e] text-[#f8f5ee] border-[#c59b27]',
  A: 'bg-[#1e6f4e] text-[#f8f5ee] border-[#1e6f4e]',
  'B+': 'bg-[#1d4e89] text-[#f8f5ee] border-[#1d4e89]',
  B: 'bg-[#2a628f] text-[#f8f5ee] border-[#2a628f]',
  C: 'bg-[#c59b27] text-[#0f291e] border-[#c59b27]',
  D: 'bg-[#b45309] text-[#f8f5ee] border-[#b45309]',
  F: 'bg-[#8b2635] text-[#f8f5ee] border-[#8b2635]',
};

const TENURE_STYLE: Record<TenureStatus, string> = {
  RETAINED: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/50',
  ON_PROBATION: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  DISMISSED: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

const DIAGNOSTIC_STYLE: Record<DiagnosticStatus, { cls: string; Icon: React.ComponentType<{ className?: string }> }> = {
  OK: { cls: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40', Icon: CheckCircle2 },
  REPAIRED: { cls: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/50', Icon: Wrench },
  WARNING: { cls: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50', Icon: AlertTriangle },
};

function formatSignedInt(val: number): string {
  return val > 0 ? `+${val}` : String(val);
}

export const RulebookReportView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    horses,
    humans,
    racecourses,
    schedule,
    shipments,
    syndicates,
    vetRecords,
    oddsAlerts,
    integrityCases,
    broadcastPartners,
    postTimeSlots,
    renewalTalks,
    tripleCrownLedger,
    trackRecords,
    rulebookPolicies,
    seasonReports,
    lastDiagnostics,
    auctionLots,
    auctionBids,
    customMatchEvents,
    apprentices,
    capitalProjects,
    sanctuaries,
    aftercarePlacements,
    protestCases,
    precedentLog,
    weatherFronts,
    surfaceSwitches,
    reciprocityTreaties,
    licenseRequests,
    exoticPools,
    carryoverHistory,
    venueHospitality,
    marqueeSponsors,
    bioPassports,
    dopingSamples,
    laborGuilds,
    fixedOddsOperators,
    toteBookieSnapshots,
    summitResolutions,
    pressSessions,
    worldCupStandings,
    namingAssets,
    namingBids,
    amendPolicyStrictness,
    runDiagnosticsAudit,
    generateCurrentSeasonReport,
    exportSaveJson,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<GovernanceTab>('RULEBOOK');
  const [hoveredTarget, setHoveredTarget] = useState<{ policyId: string; strictness: PolicyStrictness } | null>(null);
  const [auditToast, setAuditToast] = useState<string | null>(null);

  const aggregateMods = useMemo(
    () => computeAggregateRulebookModifiers(rulebookPolicies),
    [rulebookPolicies]
  );

  const latestReport = seasonReports[0] ?? null;
  const repairedCount = lastDiagnostics.filter((d) => d.status === 'REPAIRED').length;
  const warningCount = lastDiagnostics.filter((d) => d.status === 'WARNING').length;

  const handleRunAudit = () => {
    const results = runDiagnosticsAudit();
    const repairs = results.filter((r) => r.status === 'REPAIRED').length;
    setAuditToast(
      repairs > 0
        ? `Audit complete: ${repairs} section(s) auto-repaired.`
        : 'Audit complete: All collections passed with zero repairs.'
    );
    window.setTimeout(() => setAuditToast(null), 3200);
  };

  const handleDownloadCleanExport = () => {
    runDiagnosticsAudit();
    const raw = exportSaveJson();
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `turf_track_audited_s${seasonYear}_w${currentWeek}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setAuditToast('Audited JSON save snapshot exported.');
    window.setTimeout(() => setAuditToast(null), 3000);
  };

  const renderPolicyPreviewDeltas = (policy: RulebookPolicy, targetStrictness: PolicyStrictness) => {
    const next = getPolicyProfile(policy.category, targetStrictness);
    const wDelta = next.welfareModifier - policy.welfareModifier;
    const tDelta = next.publicTrustModifier - policy.publicTrustModifier;
    const sDelta = next.syndicateSatisfactionModifier - policy.syndicateSatisfactionModifier;
    const hDeltaPct = Math.round((next.handleModifier - policy.handleModifier) * 1000) / 10;

    return (
      <div className="mt-2 rounded-lg border border-[#c59b27]/50 bg-[#f5ebd0]/70 px-3 py-2 font-mono text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-[#4f5752]">
          Preview vs. {STRICTNESS_LABELS[policy.strictness]}:
        </span>
        <span className={wDelta >= 0 ? 'text-[#1e6f4e] font-bold' : 'text-[#8b2635] font-bold'}>
          Welfare {formatSignedInt(wDelta)}
        </span>
        <span className={tDelta >= 0 ? 'text-[#1e6f4e] font-bold' : 'text-[#8b2635] font-bold'}>
          Trust {formatSignedInt(tDelta)}
        </span>
        <span className={sDelta >= 0 ? 'text-[#1e6f4e] font-bold' : 'text-[#8b2635] font-bold'}>
          Syndicates {formatSignedInt(sDelta)}
        </span>
        <span className={hDeltaPct >= 0 ? 'text-[#1e6f4e] font-bold' : 'text-[#8b2635] font-bold'}>
          Handle {hDeltaPct >= 0 ? `+${hDeltaPct.toFixed(1)}%` : `${hDeltaPct.toFixed(1)}%`}
        </span>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <ClipboardCheck className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Week {currentWeek} · Charter Governance &amp; QA
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Stewards&apos; Rulebook &amp; Audit Desk
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Handle Mult</span>
              <span className="font-bold text-[#ddb74b]">{aggregateMods.handleMultiplier.toFixed(2)}x</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Last Grade</span>
              <span className="font-bold text-[#7ad9a8]">{latestReport?.overallGrade ?? '—'}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Board</span>
              <span className="font-bold text-[#f2c464]">
                {latestReport ? `${latestReport.boardConfidence}%` : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              { id: 'RULEBOOK', label: "Stewards' Rulebook", icon: ScrollText, badge: rulebookPolicies.length },
              { id: 'REPORT_CARD', label: 'Season Report Card', icon: Award, badge: seasonReports.length || undefined },
              { id: 'DIAGNOSTICS', label: 'Save Diagnostics', icon: ShieldCheck, badge: repairedCount + warningCount || undefined },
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
        {auditToast && (
          <div className="rounded-xl border border-[#1e6f4e] bg-[#e4f0e9] px-4 py-3 font-mono text-xs font-bold text-[#0f291e]">
            {auditToast}
          </div>
        )}

        {/* ── TAB 1: STEWARDS' RULEBOOK ────────────────────────────────────────── */}
        {activeTab === 'RULEBOOK' && (
          <div className="space-y-6">
            {/* Soft-Clamped Economic Impact Telemetry Strip */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-5 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Composite Rulebook Balance Guardrails
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Stacked policy modifiers are soft-clamped so extreme rulebooks never deadlock handle or takeout.
                  </p>
                </div>
                <span className="rounded-lg bg-[#0f291e] border border-[#c59b27]/60 px-3 py-1 font-mono text-[10px] font-bold text-[#ddb74b]">
                  FLOOR / CEILING ACTIVE
                </span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3 font-mono text-xs">
                <div className="rounded-xl bg-[#253036] p-3">
                  <p className="text-[10px] text-[#9aa7b0]">Handle Factor</p>
                  <p className="text-base font-bold text-[#ddb74b]">
                    {aggregateMods.handleMultiplier.toFixed(2)}x
                  </p>
                  <p className="text-[9px] text-[#697882]">Bounds: 0.78–1.18x</p>
                </div>
                <div className="rounded-xl bg-[#253036] p-3">
                  <p className="text-[10px] text-[#9aa7b0]">Takeout Shift</p>
                  <p className="text-base font-bold text-[#7ad9a8]">
                    {aggregateMods.takeoutShift >= 0
                      ? `+${(aggregateMods.takeoutShift * 100).toFixed(2)}%`
                      : `${(aggregateMods.takeoutShift * 100).toFixed(2)}%`}
                  </p>
                  <p className="text-[9px] text-[#697882]">Bounds: ±2.50%</p>
                </div>
                <div className="rounded-xl bg-[#253036] p-3">
                  <p className="text-[10px] text-[#9aa7b0]">Reg. Overhead</p>
                  <p className="text-base font-bold text-[#f8f5ee]">
                    {aggregateMods.regulatoryCostMultiplier.toFixed(2)}x
                  </p>
                  <p className="text-[9px] text-[#697882]">Bounds: 0.85–1.30x</p>
                </div>
                <div className="rounded-xl bg-[#253036] p-3">
                  <p className="text-[10px] text-[#9aa7b0]">Net Welfare</p>
                  <p className={`text-base font-bold ${aggregateMods.netWelfareModifier >= 0 ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'}`}>
                    {formatSignedInt(aggregateMods.netWelfareModifier)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#253036] p-3">
                  <p className="text-[10px] text-[#9aa7b0]">Net Trust</p>
                  <p className={`text-base font-bold ${aggregateMods.netPublicTrustModifier >= 0 ? 'text-[#7ad9a8]' : 'text-[#f28c9b]'}`}>
                    {formatSignedInt(aggregateMods.netPublicTrustModifier)}
                  </p>
                </div>
              </div>
            </section>

            {/* Five Amendable Rulebook Policy Cards */}
            <section className="grid grid-cols-1 gap-4">
              {rulebookPolicies.map((policy) => {
                const isPreviewing =
                  hoveredTarget?.policyId === policy.id &&
                  hoveredTarget.strictness !== policy.strictness;
                return (
                  <article
                    key={policy.id}
                    className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="rounded-full bg-[#0f291e] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#ddb74b]">
                            {POLICY_CATEGORY_LABELS[policy.category]}
                          </span>
                          <span className="font-mono text-[10px] text-[#707873]">
                            Amended S{policy.lastAmendedSeason}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl font-bold text-[#0f291e]">
                          {policy.title}
                        </h3>
                        <p className="text-xs text-[#4f5752]">
                          {POLICY_CATEGORY_DESCRIPTIONS[policy.category]}
                        </p>
                      </div>

                      <div
                        className="inline-flex rounded-xl border border-[#cfc5b2] bg-[#ede8dc] p-1 font-mono text-xs shrink-0"
                        onMouseLeave={() => setHoveredTarget(null)}
                      >
                        {STRICTNESS_OPTIONS.map((opt) => {
                          const active = policy.strictness === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onMouseEnter={() =>
                                setHoveredTarget({ policyId: policy.id, strictness: opt })
                              }
                              onClick={() => amendPolicyStrictness(policy.id, opt)}
                              className={`rounded-lg px-4 py-2 font-bold transition-colors ${
                                active
                                  ? opt === 'STRICT'
                                    ? 'bg-[#0f291e] text-[#ddb74b]'
                                    : opt === 'LENIENT'
                                      ? 'bg-[#8b2635] text-white'
                                      : 'bg-[#c59b27] text-[#0f291e]'
                                  : 'text-[#4f5752] hover:bg-[#e0d8c8]'
                              }`}
                            >
                              {STRICTNESS_LABELS[opt]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 font-mono text-[11px] pt-2 border-t border-[#e0d8c8]">
                      <span className="text-[#4f5752]">
                        Active Effect — Welfare:{' '}
                        <strong className={policy.welfareModifier >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'}>
                          {formatSignedInt(policy.welfareModifier)}
                        </strong>
                      </span>
                      <span className="text-[#4f5752]">
                        Trust:{' '}
                        <strong className={policy.publicTrustModifier >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'}>
                          {formatSignedInt(policy.publicTrustModifier)}
                        </strong>
                      </span>
                      <span className="text-[#4f5752]">
                        Syndicates:{' '}
                        <strong className={policy.syndicateSatisfactionModifier >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'}>
                          {formatSignedInt(policy.syndicateSatisfactionModifier)}
                        </strong>
                      </span>
                      <span className="text-[#4f5752]">
                        Handle:{' '}
                        <strong className={policy.handleModifier >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'}>
                          {policy.handleModifier >= 0
                            ? `+${(policy.handleModifier * 100).toFixed(1)}%`
                            : `${(policy.handleModifier * 100).toFixed(1)}%`}
                        </strong>
                      </span>
                    </div>

                    {isPreviewing &&
                      hoveredTarget &&
                      renderPolicyPreviewDeltas(policy, hoveredTarget.strictness)}
                  </article>
                );
              })}
            </section>
          </div>
        )}

        {/* ── TAB 2: SEASON REPORT CARD ────────────────────────────────────────── */}
        {activeTab === 'REPORT_CARD' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                  Board of Governors Annual Review
                </p>
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Season-by-Season Commissioner Report Cards
                </h2>
                <p className="text-xs text-[#4f5752]">
                  Generated automatically at Week 48 rollover or filed on demand for mid-season board review.
                </p>
              </div>
              <button
                type="button"
                onClick={generateCurrentSeasonReport}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331] shrink-0"
              >
                <FileText className="h-3.5 w-3.5" />
                File Season {seasonYear} Report Card
              </button>
            </section>

            {seasonReports.length === 0 ? (
              <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                No season report cards archived yet. File a mid-season review above or complete Week 48 rollover.
              </div>
            ) : (
              <div className="space-y-6">
                {seasonReports.map((card) => (
                  <article
                    key={card.seasonYear}
                    className="rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] overflow-hidden shadow-md"
                  >
                    <div className="bg-[#0f291e] text-[#f8f5ee] px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#c59b27]/60">
                      <div className="flex items-center gap-4">
                        <div
                          className={`h-14 w-14 rounded-xl border-2 flex items-center justify-center font-serif text-2xl font-bold ${
                            GRADE_STYLE[card.overallGrade]
                          }`}
                        >
                          {card.overallGrade}
                        </div>
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                            Season {card.seasonYear} Executive Evaluation
                          </p>
                          <h3 className="font-serif text-2xl font-bold">
                            Commissioner Performance Card
                          </h3>
                        </div>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1 font-mono text-xs font-bold bg-[#f8f5ee] ${
                          TENURE_STYLE[card.tenureStatus]
                        }`}
                      >
                        {TENURE_STATUS_LABELS[card.tenureStatus]}
                      </span>
                    </div>

                    <div className="p-6 space-y-5">
                      {/* Board Confidence Meter */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="font-bold text-[#0f291e]">Board Confidence Index</span>
                          <span className="font-bold text-[#8c6b14]">
                            {card.boardConfidence} / 100
                          </span>
                        </div>
                        <div className="h-3 rounded-full bg-[#e0d8c8] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              card.boardConfidence >= 62
                                ? 'bg-[#1e6f4e]'
                                : card.boardConfidence >= 42
                                  ? 'bg-[#c59b27]'
                                  : 'bg-[#8b2635]'
                            }`}
                            style={{ width: `${card.boardConfidence}%` }}
                          />
                        </div>
                      </div>

                      {/* 4-Pillar Breakdown */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {card.pillars.map((pillar) => (
                          <div
                            key={pillar.pillar}
                            className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                                  {PILLAR_LABELS[pillar.pillar]}
                                </p>
                                <p className="font-mono text-xs text-[#4f5752]">
                                  {pillar.score}/100{' '}
                                  <span
                                    className={
                                      pillar.deltaFromPriorSeason > 0
                                        ? 'text-[#1e6f4e]'
                                        : pillar.deltaFromPriorSeason < 0
                                          ? 'text-[#8b2635]'
                                          : 'text-[#707873]'
                                    }
                                  >
                                    ({formatSignedInt(pillar.deltaFromPriorSeason)} YoY)
                                  </span>
                                </p>
                              </div>
                              <span
                                className={`rounded-lg border px-2.5 py-1 font-serif text-base font-bold ${
                                  GRADE_STYLE[pillar.letterGrade]
                                }`}
                              >
                                {pillar.letterGrade}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                              <div
                                className="h-full bg-[#0f291e]"
                                style={{ width: `${pillar.score}%` }}
                              />
                            </div>
                            <p className="font-mono text-[11px] text-[#4f5752]">
                              {pillar.summaryNote}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Season Metrics Footer */}
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#e0d8c8] font-mono text-xs">
                        <div>
                          <p className="text-[10px] text-[#707873]">Net Treasury</p>
                          <p className={`font-bold ${card.netTreasuryDelta >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'}`}>
                            {formatUsdCompact(card.netTreasuryDelta)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#707873]">Sanctions</p>
                          <p className="font-bold text-[#0f291e]">{card.sanctionedIntegrityCases}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#707873]">Vet Scratches</p>
                          <p className="font-bold text-[#0f291e]">{card.mandatoryVetScratches}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#707873]">Records Broken</p>
                          <p className="font-bold text-[#8c6b14]">{card.recordsBrokenCount}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-[#707873]">Triple Crowns</p>
                          <p className="font-bold text-[#8c6b14]">{card.tripleCrownWinnersCount}</p>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: SAVE DIAGNOSTICS ──────────────────────────────────────────── */}
        {activeTab === 'DIAGNOSTICS' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                  Schema Migration &amp; Reference Guard
                </p>
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Save-State Audit &amp; Auto-Repair Console
                </h2>
                <p className="text-xs text-[#4f5752]">
                  Validates all 15+ collections, backfills missing legacy arrays, clamps ratings (0–100), and repairs orphaned IDs.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRunAudit}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Run Schema Audit
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCleanExport}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#c59b27] bg-[#f5ebd0] px-4 py-2.5 font-mono text-xs font-bold text-[#0f291e] hover:bg-[#e8d6a3]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Clean JSON
                </button>
              </div>
            </section>

            {/* Collection Coverage Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 font-mono text-xs">
              {[
                ['Horses', horses.length],
                ['Humans', humans.length],
                ['Courses', racecourses.length],
                ['Fixtures', schedule.length],
                ['Shipments', shipments.length],
                ['Syndicates', syndicates.length],
                ['Vet Exams', vetRecords.length],
                ['Alerts', oddsAlerts.length],
                ['Cases', integrityCases.length],
                ['Partners', broadcastPartners.length],
                ['Post Slots', postTimeSlots.length],
                ['Renewals', renewalTalks.length],
                ['TC Ledger', tripleCrownLedger.length],
                ['Records', trackRecords.length],
                ['Policies', rulebookPolicies.length],
                ['Reports', seasonReports.length],
                ['Lots', auctionLots.length],
                ['Bids', auctionBids.length],
                ['Matches', customMatchEvents.length],
                ['Apprentices', apprentices.length],
                ['Capital', capitalProjects.length],
                ['Sanctuaries', sanctuaries.length],
                ['Placements', aftercarePlacements.length],
                ['Protests', protestCases.length],
                ['Precedents', precedentLog.length],
                ['Fronts', weatherFronts.length],
                ['Switches', surfaceSwitches.length],
                ['Treaties', reciprocityTreaties.length],
                ['Permits', licenseRequests.length],
                ['Pools', exoticPools.length],
                ['Carryovers', carryoverHistory.length],
                ['Hospitality', venueHospitality.length],
                ['Sponsors', marqueeSponsors.length],
                ['Passports', bioPassports.length],
                ['Samples', dopingSamples.length],
                ['Guilds', laborGuilds.length],
                ['Bookies', fixedOddsOperators.length],
                ['Splits', toteBookieSnapshots.length],
                ['Summits', summitResolutions.length],
                ['Press', pressSessions.length],
                ['World Cup', worldCupStandings.length],
                ['Assets', namingAssets.length],
                ['Title Bids', namingBids.length],
              ].map(([label, count]) => (
                <div
                  key={String(label)}
                  className="rounded-xl border border-[#36454e] bg-[#1b2328] px-3 py-2 text-[#e6ebf0]"
                >
                  <p className="text-[10px] text-[#9aa7b0]">{label}</p>
                  <p className="font-bold text-[#ddb74b]">{count}</p>
                </div>
              ))}
            </section>

            {/* Diagnostic Check Log */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between">
                <h3 className="font-serif text-lg font-bold text-[#f8f5ee]">
                  Latest Diagnostic Log ({lastDiagnostics.length} Checks)
                </h3>
                <span className="font-mono text-[10px] text-[#9aa7b0]">
                  SCHEMA v12
                </span>
              </div>
              <div className="divide-y divide-[#36454e]">
                {lastDiagnostics.map((item) => {
                  const cfg = DIAGNOSTIC_STYLE[item.status];
                  const Icon = cfg.Icon;
                  return (
                    <div
                      key={item.key}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold shrink-0 ${cfg.cls}`}
                        >
                          <Icon className="h-3 w-3" />
                          {item.status}
                        </span>
                        <div>
                          <p className="font-serif text-sm font-bold text-[#f8f5ee]">
                            {item.label}
                          </p>
                          <p className="font-mono text-[11px] text-[#9aa7b0]">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default RulebookReportView;
