/**
 * Turf & Track Commissioner — Aftercare Endowment & Historical Almanac View
 * Heritage Turf Club & Stewards' Stand workspace featuring:
 *   1. Aftercare & Sanctuaries: Endowment principal & takeout-rate slider,
 *      regional sanctuary capacity bars with Gold Standard upgrade controls,
 *      and retiree placement queue with one-click grant funding.
 *   2. Commissioner Almanac: Decade-by-decade timeline summary, inline SVG
 *      multi-metric trend chart (Integrity, Welfare, Handle, Broadcast Reach),
 *      and monospace comparison table against 5 historical rival commissioners.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  BookOpen,
  CheckCircle2,
  Coins,
  Crown,
  Heart,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  ACCREDITATION_LABELS,
  AFTERCARE_TRACK_LABELS,
  computePlacementRatePct,
  computePlayerLegacySummary,
  GRANT_COST_BY_TRACK,
  REHOMING_STATUS_LABELS,
  SANCTUARY_UPGRADE_COST,
} from '../engine/aftercareAlmanacEngine';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import type {
  AccreditationTier,
  AftercareTrack,
  RehomingStatus,
} from '../types/aftercareAndAlmanac';

type AlmanacTab = 'AFTERCARE' | 'ALMANAC';

const TIER_BADGE_STYLE: Record<AccreditationTier, string> = {
  PROVISIONAL: 'bg-[#f3f0e8] text-[#5e5a50] border-[#c8c2b3]',
  ACCREDITED: 'bg-[#f5ebd0] text-[#5e460d] border-[#c59b27]/70',
  GOLD_STANDARD: 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]',
};

const STATUS_BADGE_STYLE: Record<RehomingStatus, string> = {
  PLACED: 'bg-emerald-900 text-emerald-50 border-emerald-600',
  TRANSITIONING: 'bg-amber-100 text-amber-900 border-amber-400',
  UNFUNDED_WAITLIST: 'bg-rose-900 text-rose-50 border-rose-600',
};

const TREND_SERIES = [
  { key: 'INTEGRITY' as const, label: 'Integrity', color: '#ddb74b' },
  { key: 'EQUINE_WELFARE' as const, label: 'Welfare', color: '#34d399' },
  { key: 'HANDLE_GROWTH' as const, label: 'Handle', color: '#60a5fa' },
  { key: 'BROADCAST_REACH' as const, label: 'Broadcast', color: '#f472b6' },
];

export const AftercareAndAlmanacView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    seasonReports,
    tripleCrownLedger,
    trackRecords,
    sanctuaries,
    aftercarePlacements,
    aftercareEndowment,
    rivalBenchmarks,
    setAftercareTakeoutRate,
    contributeToEndowmentPrincipal,
    fundRetireePlacement,
    upgradeSanctuary,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<AlmanacTab>('AFTERCARE');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [selectedTrackById, setSelectedTrackById] = useState<Record<string, AftercareTrack>>({});

  const sanctById = useMemo(() => new Map(sanctuaries.map((s) => [s.id, s])), [sanctuaries]);

  const placementRatePct = useMemo(
    () => computePlacementRatePct(aftercarePlacements),
    [aftercarePlacements]
  );
  const unfundedCount = useMemo(
    () => aftercarePlacements.filter((p) => p.rehomingStatus === 'UNFUNDED_WAITLIST').length,
    [aftercarePlacements]
  );

  const playerLegacy = useMemo(
    () =>
      computePlayerLegacySummary({
        seasonReports,
        tripleCrownLedger,
        trackRecords,
        aftercarePlacements,
        publicTrust,
        horseWelfareRating,
        currentSeasonYear: seasonYear,
      }),
    [
      seasonReports,
      tripleCrownLedger,
      trackRecords,
      aftercarePlacements,
      publicTrust,
      horseWelfareRating,
      seasonYear,
    ]
  );

  const comparisonRows = useMemo(() => {
    const playerRow = {
      id: 'player_commissioner',
      name: 'Current Commissioner (You)',
      eraLabel: `Modern Era (${Math.min(2026, seasonYear)}–${seasonYear})`,
      jurisdiction: 'Sanctioned Charter League',
      seasonsServed: Math.max(1, seasonReports.length),
      avgIntegrityScore: playerLegacy.avgIntegrityScore,
      avgWelfareScore: playerLegacy.avgWelfareScore,
      peakHandleIndex: playerLegacy.peakHandleIndex,
      tripleCrownCount: playerLegacy.tripleCrownCount,
      compositeLegacyIndex: playerLegacy.compositeLegacyIndex,
      isPlayer: true,
    };
    const rivals = rivalBenchmarks.map((r) => ({ ...r, isPlayer: false }));
    return [...rivals, playerRow].sort((a, b) => b.compositeLegacyIndex - a.compositeLegacyIndex);
  }, [playerLegacy, rivalBenchmarks, seasonReports.length, seasonYear]);

  const playerRank = comparisonRows.findIndex((r) => r.isPlayer) + 1;

  // Ordered oldest -> newest for the multi-metric SVG trend chart
  const chartPoints = useMemo(() => {
    const sorted = [...seasonReports].sort((a, b) => a.seasonYear - b.seasonYear);
    if (sorted.length >= 2) {
      return sorted.map((rep) => ({
        label: `S${rep.seasonYear}`,
        INTEGRITY: rep.pillars.find((p) => p.pillar === 'INTEGRITY')?.score ?? publicTrust,
        EQUINE_WELFARE:
          rep.pillars.find((p) => p.pillar === 'EQUINE_WELFARE')?.score ?? horseWelfareRating,
        HANDLE_GROWTH: rep.pillars.find((p) => p.pillar === 'HANDLE_GROWTH')?.score ?? 72,
        BROADCAST_REACH: rep.pillars.find((p) => p.pillar === 'BROADCAST_REACH')?.score ?? 74,
      }));
    }
    const base = sorted[0];
    return [
      {
        label: `S${seasonYear - 1}`,
        INTEGRITY: Math.max(40, Math.round(publicTrust - 3)),
        EQUINE_WELFARE: Math.max(40, Math.round(horseWelfareRating - 2)),
        HANDLE_GROWTH: 70,
        BROADCAST_REACH: 72,
      },
      {
        label: `S${seasonYear}`,
        INTEGRITY: base?.pillars.find((p) => p.pillar === 'INTEGRITY')?.score ?? publicTrust,
        EQUINE_WELFARE:
          base?.pillars.find((p) => p.pillar === 'EQUINE_WELFARE')?.score ?? horseWelfareRating,
        HANDLE_GROWTH: base?.pillars.find((p) => p.pillar === 'HANDLE_GROWTH')?.score ?? 72,
        BROADCAST_REACH: base?.pillars.find((p) => p.pillar === 'BROADCAST_REACH')?.score ?? 74,
      },
    ];
  }, [horseWelfareRating, publicTrust, seasonReports, seasonYear]);

  const showNotice = (kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 3200);
  };

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1a221e] pb-16">
      {/* Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddb74b]">
              Equine Welfare Endowment &amp; Historical Record · Season {seasonYear} Wk {currentWeek}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 flex items-center gap-2.5">
              <Heart className="h-6 w-6 text-[#c59b27]" />
              Aftercare &amp; Commissioner Almanac
            </h1>
            <p className="text-xs sm:text-sm text-[#f8f5ee]/75 mt-1 max-w-2xl">
              Steward retired runners through accredited sanctuaries and permanent endowment
              funding, then measure your tenure against five historical commissioner eras.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-[#091b13] p-1.5 rounded-xl border border-[#c59b27]/40">
            <button
              type="button"
              onClick={() => setActiveTab('AFTERCARE')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'AFTERCARE'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              Aftercare &amp; Sanctuaries
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ALMANAC')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'ALMANAC'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Commissioner Almanac
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {notice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-mono flex items-center gap-2 ${
              notice.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {notice.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {activeTab === 'AFTERCARE' ? (
          <>
            {/* KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Endowment Principal
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {formatUsdCompact(aftercareEndowment.principalUsd)}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Treasury: {formatUsdCompact(treasury)}
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Annual Yield (4.5%)
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300 mt-1">
                  {formatUsdCompact(aftercareEndowment.annualYieldUsd)}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Syndicate Match: {Math.round(aftercareEndowment.mandatorySyndicateMatchPct * 100)}%
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Placement Rate
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#f8f5ee] mt-1">
                  {placementRatePct}%
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  {aftercarePlacements.length} lifetime retiree(s)
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                  Unfunded Waitlist
                </p>
                <p
                  className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
                    unfundedCount > 0 ? 'text-rose-400' : 'text-emerald-300'
                  }`}
                >
                  {unfundedCount}
                </p>
                <p className="font-mono text-[11px] text-[#f8f5ee]/70 mt-0.5">
                  {unfundedCount > 0 ? 'Public trust penalty active' : 'Zero backlog'}
                </p>
              </div>
            </section>

            {/* Endowment Takeout Slider & Principal Deposits */}
            <section className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="aftercare-takeout-slider"
                    className="font-serif text-base font-bold text-[#0f291e] flex items-center gap-2"
                  >
                    <Coins className="h-4 w-4 text-[#c59b27]" />
                    Dedicated Takeout Contribution
                  </label>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#0f291e] bg-[#f5ebd0] border border-[#c59b27] rounded-lg px-2.5 py-0.5">
                    {(aftercareEndowment.takeoutContributionPct * 100).toFixed(2)}%
                  </span>
                </div>
                <input
                  id="aftercare-takeout-slider"
                  type="range"
                  min={0.005}
                  max={0.03}
                  step={0.001}
                  value={aftercareEndowment.takeoutContributionPct}
                  onChange={(e) => setAftercareTakeoutRate(Number(e.target.value))}
                  className="w-full accent-[#0f291e]"
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-[#6d6657]">
                  <span>0.50% Minimum</span>
                  <span>Automatically deducted in weekly economy settlement</span>
                  <span>3.00% Maximum</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {[250_000, 500_000, 1_000_000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      const res = contributeToEndowmentPrincipal(amt);
                      showNotice(
                        res.ok ? 'ok' : 'error',
                        res.ok
                          ? `Transferred ${formatUsd(amt)} into the Aftercare Endowment.`
                          : res.error ?? 'Could not deposit to endowment.'
                      );
                    }}
                    className="rounded-xl bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] text-[#ddb74b] font-mono text-xs font-bold px-3.5 py-2.5 transition"
                  >
                    + {formatUsdCompact(amt)} Principal
                  </button>
                ))}
              </div>
            </section>

            {/* Regional Sanctuary Facilities */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sanctuaries.map((fac) => {
                const utilPct = Math.min(100, Math.round((fac.occupiedSlots / fac.capacity) * 100));
                const upgradeCost = SANCTUARY_UPGRADE_COST[fac.accreditationTier];
                return (
                  <article
                    key={fac.id}
                    className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/50 flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#ddb74b]">
                          {fac.region.replace('_', ' ')}
                        </p>
                        <h3 className="font-serif text-base font-bold">{fac.name}</h3>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${TIER_BADGE_STYLE[fac.accreditationTier]}`}
                      >
                        {ACCREDITATION_LABELS[fac.accreditationTier]}
                      </span>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-mono text-xs">
                          <span className="text-[#5e5a50]">Occupancy</span>
                          <span className="font-bold tabular-nums text-[#0f291e]">
                            {fac.occupiedSlots} / {fac.capacity} stalls ({utilPct}%)
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#e2dac7] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              utilPct >= 90 ? 'bg-rose-600' : utilPct >= 70 ? 'bg-[#c59b27]' : 'bg-emerald-700'
                            }`}
                            style={{ width: `${utilPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between font-mono text-[11px] text-[#5e5a50] pt-1">
                          <span>Upkeep: {formatUsdCompact(fac.annualUpkeepUsd)}/yr</span>
                          <span className="text-emerald-800 font-bold">
                            +{fac.welfareBonus} Welfare Bonus
                          </span>
                        </div>
                      </div>

                      {fac.accreditationTier === 'GOLD_STANDARD' ? (
                        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-mono text-[10px] font-bold text-emerald-900 text-center flex items-center justify-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Gold Standard Certified
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const res = upgradeSanctuary(fac.id);
                            showNotice(
                              res.ok ? 'ok' : 'error',
                              res.ok
                                ? `Upgraded ${fac.name} (+4 stalls, higher welfare bonus).`
                                : res.error ?? 'Could not upgrade facility.'
                            );
                          }}
                          className="w-full rounded-xl bg-[#f5ebd0] hover:bg-[#ead8a6] border border-[#c59b27] text-[#0f291e] font-mono text-xs font-bold py-2 px-3 inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <ArrowUpCircle className="h-3.5 w-3.5" />
                          Upgrade to{' '}
                          {fac.accreditationTier === 'PROVISIONAL'
                            ? 'Accredited'
                            : 'Gold Standard'}{' '}
                          ({formatUsdCompact(upgradeCost)})
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Retiree Placement Queue */}
            <section className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] shadow-sm overflow-hidden">
              <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                <h2 className="font-serif text-base font-bold">
                  Retiree Placement Queue ({aftercarePlacements.length})
                </h2>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  Populated at end-of-season rollover
                </span>
              </div>
              {aftercarePlacements.length === 0 ? (
                <p className="p-6 text-center text-xs font-mono text-[#6d6657]">
                  No retired runners routed to aftercare yet. Complete an end-of-season rollover
                  in the Legacy Archive to populate retiree placements.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#f1ecdf] border-b border-[#d6ccb4] font-mono text-[10px] uppercase tracking-wider text-[#524c3e]">
                        <th className="px-3 py-2.5">Retiree</th>
                        <th className="px-3 py-2.5">Track</th>
                        <th className="px-3 py-2.5">Facility</th>
                        <th className="px-3 py-2.5 text-right">Grant</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6dfd0] text-xs">
                      {aftercarePlacements.map((p) => {
                        const fac = p.facilityId ? sanctById.get(p.facilityId) : undefined;
                        const chosenTrack =
                          selectedTrackById[p.id] ??
                          (p.track === 'STUD_OR_BROODMARE' ? 'ACCREDITED_SANCTUARY' : p.track);
                        const estLeagueShare = Math.round(
                          GRANT_COST_BY_TRACK[chosenTrack] *
                            (1 - aftercareEndowment.mandatorySyndicateMatchPct)
                        );
                        return (
                          <tr key={p.id} className="hover:bg-[#f7f2e6]">
                            <td className="px-3 py-2.5">
                              <p className="font-serif font-bold text-[#0f291e]">{p.horseName}</p>
                              <p className="font-mono text-[10px] text-[#6d6657]">
                                {p.discipline.replace('_', ' ')} · Retired S{p.retiredSeasonYear}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px]">
                              {p.rehomingStatus === 'PLACED' ? (
                                AFTERCARE_TRACK_LABELS[p.track]
                              ) : (
                                <select
                                  aria-label={`Select aftercare track for ${p.horseName}`}
                                  value={chosenTrack}
                                  onChange={(e) =>
                                    setSelectedTrackById((prev) => ({
                                      ...prev,
                                      [p.id]: e.target.value as AftercareTrack,
                                    }))
                                  }
                                  className="rounded border border-[#c9bfa7] bg-[#f8f5ee] px-2 py-1 text-[10px]"
                                >
                                  <option value="ACCREDITED_SANCTUARY">Accredited Sanctuary</option>
                                  <option value="SPORT_HORSE_RETRAINING">Sport Horse Retraining</option>
                                  <option value="THERAPEUTIC_PARTNER">Therapeutic Partner</option>
                                </select>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-[11px] text-[#4c4637]">
                              {fac?.name ?? (p.track === 'STUD_OR_BROODMARE' ? 'Private Stud' : 'Unassigned')}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {p.grantAllocatedUsd > 0 ? formatUsd(p.grantAllocatedUsd) : '—'}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${STATUS_BADGE_STYLE[p.rehomingStatus]}`}
                              >
                                {REHOMING_STATUS_LABELS[p.rehomingStatus]}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {p.rehomingStatus === 'PLACED' ? (
                                <span className="font-mono text-[10px] text-emerald-800 font-bold">
                                  Funded
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = fundRetireePlacement(p.id, chosenTrack);
                                    showNotice(
                                      res.ok ? 'ok' : 'error',
                                      res.ok
                                        ? `Placed ${p.horseName} into ${AFTERCARE_TRACK_LABELS[chosenTrack]}.`
                                        : res.error ?? 'Could not fund grant.'
                                    );
                                  }}
                                  className="rounded-md bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] text-[#ddb74b] font-mono text-[10px] font-bold px-2.5 py-1"
                                >
                                  Fund ({formatUsdCompact(estLeagueShare)})
                                </button>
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
          </>
        ) : (
          /* ===================== COMMISSIONER ALMANAC TAB ===================== */
          <>
            {/* Player Legacy Summary Banner */}
            <section className="rounded-2xl border-2 border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-5 shadow-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#ddb74b]">
                  Historical Standing · Rank #{playerRank} of {comparisonRows.length}
                </p>
                <h2 className="font-serif text-2xl font-bold mt-0.5 flex items-center gap-2">
                  <Crown className="h-5 w-5 text-[#c59b27]" />
                  Composite Legacy Index: {playerLegacy.compositeLegacyIndex.toFixed(1)}
                </h2>
                <p className="font-mono text-xs text-[#f8f5ee]/75 mt-1">
                  Avg Integrity {playerLegacy.avgIntegrityScore} · Avg Welfare{' '}
                  {playerLegacy.avgWelfareScore} · Peak Handle {playerLegacy.peakHandleIndex} ·{' '}
                  {playerLegacy.tripleCrownCount} Triple Crown(s) · {playerLegacy.recordsBrokenCount}{' '}
                  Record(s) · {playerLegacy.aftercarePlacementRatePct}% Aftercare Placed
                </p>
              </div>
              <div className="bg-[#091b13] border border-[#c59b27]/40 rounded-xl px-4 py-3 text-center shrink-0">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  All-Time Rank
                </p>
                <p className="font-serif text-3xl font-bold text-[#ddb74b]">#{playerRank}</p>
              </div>
            </section>

            {/* Inline SVG Multi-Metric Trend Chart */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-5 shadow-md space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#f8f5ee] flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-[#ddb74b]" />
                    Governance Pillar Trend Chart
                  </h3>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Tracks Integrity, Equine Welfare, Handle Growth, and Broadcast Reach across completed seasons.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                  {TREND_SERIES.map((s) => (
                    <span key={s.key} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full inline-block"
                        style={{ backgroundColor: s.color }}
                      />
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 680 220"
                  className="w-full h-56 min-w-[460px]"
                  role="img"
                  aria-label="Multi-metric season governance trend chart"
                >
                  {[25, 50, 75, 100].map((val) => {
                    const y = 190 - (val / 100) * 165;
                    return (
                      <g key={val}>
                        <line x1="42" x2="660" y1={y} y2={y} stroke="#36454e" strokeDasharray="4 4" />
                        <text
                          x="34"
                          y={y + 4}
                          textAnchor="end"
                          fill="#9aa7b0"
                          fontSize="10"
                          fontFamily="monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {TREND_SERIES.map((series) => {
                    const coords = chartPoints.map((pt, idx) => {
                      const x =
                        chartPoints.length === 1
                          ? 350
                          : 56 + (idx / (chartPoints.length - 1)) * 590;
                      const y = 190 - (Math.max(0, Math.min(100, pt[series.key])) / 100) * 165;
                      return { x, y, val: pt[series.key] };
                    });
                    const poly = coords.map((c) => `${c.x},${c.y}`).join(' ');
                    return (
                      <g key={series.key}>
                        <polyline
                          fill="none"
                          stroke={series.color}
                          strokeWidth="2.5"
                          points={poly}
                        />
                        {coords.map((c, idx) => (
                          <circle
                            key={`${series.key}_${idx}`}
                            cx={c.x}
                            cy={c.y}
                            r="4"
                            fill={series.color}
                            stroke="#1b2328"
                            strokeWidth="1.5"
                          />
                        ))}
                      </g>
                    );
                  })}

                  {chartPoints.map((pt, idx) => {
                    const x =
                      chartPoints.length === 1
                        ? 350
                        : 56 + (idx / (chartPoints.length - 1)) * 590;
                    return (
                      <text
                        key={pt.label}
                        x={x}
                        y="210"
                        textAnchor="middle"
                        fill="#e6ebf0"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {pt.label}
                      </text>
                    );
                  })}
                </svg>
              </div>
            </section>

            {/* Rival Commissioner Benchmark Table */}
            <section className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] overflow-hidden shadow-sm">
              <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                <h3 className="font-serif text-base font-bold">
                  Historical Rival Commissioner Benchmarks
                </h3>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  Sorted by Composite Legacy Index
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse font-mono text-xs">
                  <thead>
                    <tr className="bg-[#f1ecdf] border-b border-[#d6ccb4] text-[10px] uppercase tracking-wider text-[#524c3e]">
                      <th className="px-3 py-2.5">Rank</th>
                      <th className="px-3 py-2.5">Commissioner &amp; Era</th>
                      <th className="px-3 py-2.5 text-right">Seasons</th>
                      <th className="px-3 py-2.5 text-right">Integrity</th>
                      <th className="px-3 py-2.5 text-right">Welfare</th>
                      <th className="px-3 py-2.5 text-right">Handle</th>
                      <th className="px-3 py-2.5 text-right">TC</th>
                      <th className="px-3 py-2.5 text-right">Legacy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e6dfd0]">
                    {comparisonRows.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={
                          row.isPlayer
                            ? 'bg-[#0f291e] text-[#f8f5ee] font-bold'
                            : 'hover:bg-[#f7f2e6]'
                        }
                      >
                        <td className="px-3 py-3 tabular-nums">#{idx + 1}</td>
                        <td className="px-3 py-3 font-sans">
                          <p className={`font-serif font-bold text-sm ${row.isPlayer ? 'text-[#ddb74b]' : 'text-[#0f291e]'}`}>
                            {row.name}
                          </p>
                          <p className={`font-mono text-[10px] ${row.isPlayer ? 'text-[#f8f5ee]/75' : 'text-[#6d6657]'}`}>
                            {row.eraLabel} · {row.jurisdiction}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.seasonsServed}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.avgIntegrityScore}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.avgWelfareScore}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.peakHandleIndex}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{row.tripleCrownCount}</td>
                        <td className={`px-3 py-3 text-right tabular-nums font-bold ${row.isPlayer ? 'text-[#ddb74b]' : 'text-[#0f291e]'}`}>
                          {row.compositeLegacyIndex.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Decade-by-Decade Timeline Summary */}
            <section className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] p-5 shadow-sm">
              <h3 className="font-serif text-base font-bold text-[#0f291e] mb-3">
                Decade-by-Decade Regulatory Timeline
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {rivalBenchmarks.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#d6ccb4] bg-[#f8f5ee] p-3 space-y-1"
                  >
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#5e460d] font-bold">
                      {r.eraLabel.split('(')[0].trim()}
                    </p>
                    <p className="font-serif text-sm font-bold text-[#0f291e]">{r.name}</p>
                    <p className="font-mono text-[10px] text-[#6d6657]">
                      {r.eraLabel.includes('(') ? r.eraLabel.split('(')[1].replace(')', '') : ''}
                    </p>
                    <p className="font-mono text-[11px] font-bold text-[#0f291e] pt-1">
                      Legacy {r.compositeLegacyIndex.toFixed(1)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default AftercareAndAlmanacView;
