/**
 * Turf & Track Commissioner — International Licensing Reciprocity & Exotic Pools View
 * Two-tab Heritage Turf Club & Stewards' Stand workspace:
 *   1. Licensing Reciprocity — 5x5 regional treaty matrix with toggleable
 *      mutualBanEnforcement & stewardExchangeActive switches, plus guest-permit queue.
 *   2. Exotic Pools & Carryovers — sliders for takeout rate, base bet denomination,
 *      jackpot split, live monospace PICK_6_JACKPOT meter, mandatory payout scheduler,
 *      and weekly CarryoverSnapshot ledger.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  CheckCircle2,
  Coins,
  Globe,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  computeExoticPoolMetrics,
  EXOTIC_POOL_LABELS,
  LICENSE_STATUS_LABELS,
  RECIPROCITY_REGIONS,
  TREATY_STATUS_LABELS,
} from '../engine/reciprocityExoticsEngine';
import type { TravelRegion } from '../types/expansion';
import type { TreatyStatus } from '../types/reciprocityAndExotics';

type ReciprocityTab = 'RECIPROCITY' | 'EXOTIC_POOLS';

const REGION_SHORT: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'NA',
  EUROPE: 'EU',
  JAPAN: 'JP',
  AUSTRALIA: 'AU',
  MIDDLE_EAST: 'ME',
};

const REGION_FULL: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

const TREATY_BADGE_STYLE: Record<TreatyStatus, string> = {
  FULL_RECIPROCITY: 'bg-[#1a4331] text-[#89d6a5] border-[#3d7a5b]',
  PROVISIONAL: 'bg-[#362b0f] text-[#f0ce6e] border-[#c59b27]',
  SUSPENDED: 'bg-[#3b151a] text-[#f2a2ac] border-[#b33949]',
};

export const ReciprocityAndExoticsView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    humans,
    racecourses,
    schedule,
    reciprocityTreaties,
    licenseRequests,
    exoticPools,
    carryoverHistory,
    lastFinancialReport,
    toggleTreatySetting,
    decideLicenseRequest,
    updateExoticPoolConfig,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<ReciprocityTab>('RECIPROCITY');
  const [toast, setToast] = useState<string | null>(null);

  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);
  const coursesById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);

  const treatyMap = useMemo(() => {
    const map = new Map<string, (typeof reciprocityTreaties)[number]>();
    for (const t of reciprocityTreaties) {
      map.set(`${t.originRegion}_${t.hostRegion}`, t);
    }
    return map;
  }, [reciprocityTreaties]);

  const pendingRequests = licenseRequests.filter((r) => r.status === 'PENDING');
  const pick6Pool = exoticPools.find((p) => p.poolType === 'PICK_6_JACKPOT') ?? null;
  const baselineHandle = lastFinancialReport?.totalHandle ?? 18_500_000;
  const exoticMetrics = useMemo(
    () => computeExoticPoolMetrics(baselineHandle, exoticPools),
    [baselineHandle, exoticPools]
  );

  const fullReciprocityCount = reciprocityTreaties.filter(
    (t) => t.status === 'FULL_RECIPROCITY'
  ).length;

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1c201e]">
      {/* Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27] px-4 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#ddb74b]">
              Global Accord &amp; Wagering Pools · S{seasonYear} W{currentWeek}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
              Licensing Reciprocity &amp; Exotic Pools
            </h1>
            <p className="text-sm text-[#f8f5ee]/80 mt-1 max-w-2xl">
              Govern bilateral 5×5 suspension treaties and guest-rider permits, while calibrating
              exotic takeout elasticity and rolling Pick 6 Jackpot carryovers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs tabular-nums">
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Full Treaties</p>
              <p className="font-bold text-lg text-[#f8f5ee]">
                {fullReciprocityCount}/{reciprocityTreaties.length}
              </p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Pending Permits</p>
              <p className="font-bold text-lg text-[#ddb74b]">{pendingRequests.length}</p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Pick 6 Jackpot</p>
              <p className="font-bold text-lg text-[#89d6a5]">
                {formatUsdCompact(pick6Pool?.carryoverPoolUsd ?? 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="max-w-7xl mx-auto mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('RECIPROCITY')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'RECIPROCITY'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <ArrowLeftRight className="h-4 w-4" />
            Licensing Reciprocity ({pendingRequests.length} Pending)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EXOTIC_POOLS')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'EXOTIC_POOLS'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <Coins className="h-4 w-4" />
            Exotic Pools &amp; Carryovers ({exoticPools.length})
          </button>
        </div>
      </header>

      {toast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-4">
          <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b]">
            {toast}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {activeTab === 'RECIPROCITY' && (
          <div className="space-y-6">
            {/* 5x5 Regional Treaty Matrix */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee] flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#c59b27]" />
                    5×5 Bilateral Reciprocity Treaty Matrix
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0] mt-0.5">
                    Rows = Origin Jurisdiction · Columns = Host Jurisdiction · Toggle Ban (B) &amp;
                    Steward Exchange (S) switches directly.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px] tabular-nums">
                  <thead className="bg-[#141a1e] text-[#ddb74b] uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2.5 border-r border-[#36454e]">Origin \ Host</th>
                      {RECIPROCITY_REGIONS.map((host) => (
                        <th key={host} className="px-3 py-2.5 text-center">
                          {REGION_SHORT[host]} · {REGION_FULL[host]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {RECIPROCITY_REGIONS.map((origin) => (
                      <tr key={origin}>
                        <td className="px-3 py-3 font-bold text-[#f8f5ee] bg-[#141a1e] border-r border-[#36454e] whitespace-nowrap">
                          {REGION_SHORT[origin]} · {REGION_FULL[origin]}
                        </td>
                        {RECIPROCITY_REGIONS.map((host) => {
                          if (origin === host) {
                            return (
                              <td
                                key={`${origin}_${host}`}
                                className="px-3 py-3 text-center text-[#5f6b73] bg-[#141a1e]/50"
                              >
                                DOMESTIC
                              </td>
                            );
                          }
                          const treaty = treatyMap.get(`${origin}_${host}`);
                          if (!treaty) return <td key={`${origin}_${host}`} />;
                          return (
                            <td key={treaty.id} className="px-2 py-2 align-top">
                              <div className="rounded-lg border border-[#36454e] bg-[#141a1e] p-2 space-y-1.5 min-w-[140px]">
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${TREATY_BADGE_STYLE[treaty.status]}`}
                                  >
                                    {TREATY_STATUS_LABELS[treaty.status]}
                                  </span>
                                  <span className="text-[9px] text-[#9aa7b0]">
                                    ${(treaty.guestPermitFeeUsd / 1000).toFixed(1)}k
                                  </span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleTreatySetting(treaty.id, 'mutualBanEnforcement');
                                      notify(
                                        `Toggled Mutual Ban Enforcement (${REGION_SHORT[origin]}→${REGION_SHORT[host]}).`
                                      );
                                    }}
                                    className={`flex-1 rounded px-1.5 py-1 text-[9px] font-bold transition-colors ${
                                      treaty.mutualBanEnforcement
                                        ? 'bg-[#c59b27] text-[#0f291e]'
                                        : 'bg-[#253037] text-[#9aa7b0]'
                                    }`}
                                  >
                                    Ban: {treaty.mutualBanEnforcement ? 'ON' : 'OFF'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      toggleTreatySetting(treaty.id, 'stewardExchangeActive');
                                      notify(
                                        `Toggled Steward Exchange (${REGION_SHORT[origin]}→${REGION_SHORT[host]}).`
                                      );
                                    }}
                                    className={`flex-1 rounded px-1.5 py-1 text-[9px] font-bold transition-colors ${
                                      treaty.stewardExchangeActive
                                        ? 'bg-[#2d6a4f] text-[#f8f5ee]'
                                        : 'bg-[#253037] text-[#9aa7b0]'
                                    }`}
                                  >
                                    Exch: {treaty.stewardExchangeActive ? 'ON' : 'OFF'}
                                  </button>
                                </div>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Cross-Border Guest Permit Ruling Queue */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Cross-Border Guest Permit Queue ({licenseRequests.length})
                </h2>
                <span className="font-mono text-xs text-[#4f5752]">
                  {pendingRequests.length} awaiting ruling
                </span>
              </div>
              {licenseRequests.length === 0 ? (
                <p className="text-sm text-[#4f5752]">
                  No international guest-rider or trainer permit requests are logged yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {licenseRequests.map((req) => {
                    const actor = humansById.get(req.actorId);
                    const race = racesById.get(req.targetRaceId);
                    const hasBan = req.activeSuspensionDays > 0;
                    return (
                      <div
                        key={req.id}
                        className={`rounded-xl border p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 ${
                          req.status === 'PENDING' && hasBan
                            ? 'border-[#b33949] bg-[#f7e4e7]/50'
                            : 'border-[#e0d8c8] bg-[#f8f5ee]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold">
                            <span className="text-[#8c6b14]">
                              {REGION_FULL[req.originRegion]} → {REGION_FULL[req.targetRegion]}
                            </span>
                            <span className="text-[#4f5752]">W{req.requestedWeek}</span>
                            {hasBan && (
                              <span className="rounded-full bg-[#8b2635] px-2 py-0.5 text-[#f8f5ee]">
                                ACTIVE {req.activeSuspensionDays}D SUSPENSION
                              </span>
                            )}
                            <span className="rounded-full border border-[#c59b27] bg-[#fffcf7] px-2 py-0.5 text-[#0f291e]">
                              {LICENSE_STATUS_LABELS[req.status]}
                            </span>
                          </div>
                          <p className="font-serif text-base font-bold text-[#0f291e]">
                            {actor?.name ?? req.actorId}{' '}
                            <span className="font-mono text-xs font-normal text-[#4f5752]">
                              ({actor?.role ?? 'LICENSEE'}) · Referral {req.stewardReferralScore}/100
                            </span>
                          </p>
                          <p className="font-mono text-[11px] text-[#4f5752]">
                            Target Fixture: {race?.name ?? req.targetRaceId}
                          </p>
                        </div>

                        {req.status === 'PENDING' && (
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                decideLicenseRequest(req.id, 'ENFORCE_BAN');
                                notify('Enforced reciprocal suspension ban.');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] px-3 py-2 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Enforce Ban
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                decideLicenseRequest(req.id, 'TEMPORARY_STAY');
                                notify('Granted temporary stay pending appeal.');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-2 font-mono text-[10px] font-bold text-[#0f291e]"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Temp Stay
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                decideLicenseRequest(req.id, 'APPROVE');
                                notify('Approved guest permit and collected fee.');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#3d7a5b] bg-[#e6f2ec] px-3 py-2 font-mono text-[10px] font-bold text-[#0f291e]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                decideLicenseRequest(req.id, 'SUSPEND_TREATY');
                                notify('Suspended bilateral treaty over dispute.');
                              }}
                              className="rounded-lg bg-[#8b2635] px-3 py-2 font-mono text-[10px] font-bold text-[#f8f5ee] hover:bg-[#a32e3f]"
                            >
                              Suspend Treaty
                            </button>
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

        {activeTab === 'EXOTIC_POOLS' && (
          <div className="space-y-6">
            {/* Live Pick 6 Jackpot Carryover Meter */}
            <section className="rounded-2xl border-2 border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-6 shadow-lg">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#ddb74b]">
                    Live Simulcast Rolling Carryover · Pick 6 Jackpot
                  </p>
                  <p className="font-mono text-4xl sm:text-5xl font-bold text-[#ddb74b] tabular-nums mt-1">
                    {formatUsd(pick6Pool?.carryoverPoolUsd ?? 0)}
                  </p>
                  <p className="font-mono text-xs text-[#f8f5ee]/80 mt-2 tabular-nums">
                    {pick6Pool?.consecutiveCarryoverWeeks ?? 0} consecutive carryover week(s) ·
                    Handle elasticity multiplier: {exoticMetrics.exoticHandleMultiplier.toFixed(2)}x
                    · Carryover boost: {exoticMetrics.pick6CarryoverBoost.toFixed(2)}x
                  </p>
                </div>

                {/* Mandatory Payout Scheduler */}
                {pick6Pool && (
                  <div className="rounded-xl border border-[#c59b27]/60 bg-[#091b13] p-4 space-y-2 min-w-[260px]">
                    <p className="font-mono text-[10px] font-bold uppercase text-[#ddb74b]">
                      Mandatory Payout Week
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={48}
                        value={pick6Pool.mandatoryPayoutWeek ?? ''}
                        placeholder="Off"
                        onChange={(e) => {
                          const raw = e.target.value;
                          updateExoticPoolConfig('PICK_6_JACKPOT', {
                            mandatoryPayoutWeek: raw === '' ? null : Number(raw),
                          });
                        }}
                        className="w-24 rounded-lg border border-[#36454e] bg-[#1b2328] px-3 py-1.5 font-mono text-xs text-[#f8f5ee] tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const target = Math.min(48, currentWeek + 2);
                          updateExoticPoolConfig('PICK_6_JACKPOT', {
                            mandatoryPayoutWeek: target,
                          });
                          notify(`Scheduled mandatory Pick 6 payout for Week ${target}.`);
                        }}
                        className="rounded-lg bg-[#c59b27] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0f291e]"
                      >
                        Set W{Math.min(48, currentWeek + 2)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateExoticPoolConfig('PICK_6_JACKPOT', {
                            mandatoryPayoutWeek: null,
                          })
                        }
                        className="rounded-lg border border-[#f8f5ee]/25 px-2.5 py-1.5 font-mono text-[10px] text-[#f8f5ee]"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
                <div className="rounded-xl bg-[#091b13] border border-[#2d5240] p-3">
                  <p className="text-[10px] text-[#9aa7b0] uppercase">Est. Exotic Handle</p>
                  <p className="font-bold text-base text-[#f8f5ee]">
                    {formatUsdCompact(exoticMetrics.exoticTotalHandle)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#091b13] border border-[#2d5240] p-3">
                  <p className="text-[10px] text-[#9aa7b0] uppercase">Est. Takeout Rev</p>
                  <p className="font-bold text-base text-[#89d6a5]">
                    {formatUsdCompact(exoticMetrics.exoticTakeoutRevenue)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#091b13] border border-[#2d5240] p-3">
                  <p className="text-[10px] text-[#9aa7b0] uppercase">Base Weekly Handle</p>
                  <p className="font-bold text-base text-[#f8f5ee]">
                    {formatUsdCompact(baselineHandle)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#091b13] border border-[#2d5240] p-3">
                  <p className="text-[10px] text-[#9aa7b0] uppercase">Snapshots Logged</p>
                  <p className="font-bold text-base text-[#ddb74b]">{carryoverHistory.length}</p>
                </div>
              </div>
            </section>

            {/* Pool Configuration Sliders */}
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {exoticPools.map((pool) => {
                const isPick6 = pool.poolType === 'PICK_6_JACKPOT';
                const elasticity = Math.max(
                  0.72,
                  Math.min(1.32, 1 + (0.195 - pool.takeoutRate) * 2.6)
                );
                return (
                  <div
                    key={pool.poolType}
                    className={`rounded-2xl border p-4 shadow-sm space-y-4 ${
                      isPick6
                        ? 'border-[#c59b27] bg-[#1b2328] text-[#f8f5ee]'
                        : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className={`font-serif text-lg font-bold ${isPick6 ? 'text-[#f8f5ee]' : 'text-[#0f291e]'}`}>
                          {EXOTIC_POOL_LABELS[pool.poolType]}
                        </h3>
                        <p className={`font-mono text-[10px] tabular-nums ${isPick6 ? 'text-[#ddb74b]' : 'text-[#8c6b14]'}`}>
                          Demand elasticity: {elasticity.toFixed(2)}x
                        </p>
                      </div>
                      <TrendingUp className={`h-4 w-4 ${elasticity >= 1 ? 'text-[#2d6a4f]' : 'text-[#b33949]'}`} />
                    </div>

                    {/* Takeout Rate */}
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-xs tabular-nums">
                        <span>Takeout Rate</span>
                        <span className="font-bold">{(pool.takeoutRate * 100).toFixed(1)}%</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={28}
                        step={0.5}
                        value={Number((pool.takeoutRate * 100).toFixed(1))}
                        onChange={(e) =>
                          updateExoticPoolConfig(pool.poolType, {
                            takeoutRate: Number(e.target.value) / 100,
                          })
                        }
                        aria-label={`${EXOTIC_POOL_LABELS[pool.poolType]} takeout rate`}
                        className="w-full accent-[#c59b27] cursor-pointer"
                      />
                      <div className="flex justify-between font-mono text-[9px] opacity-65">
                        <span>12% (Pro-Volume)</span>
                        <span>28% (High Yield)</span>
                      </div>
                    </div>

                    {/* Base Bet Denomination */}
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-xs tabular-nums">
                        <span>Base Bet</span>
                        <span className="font-bold">${pool.baseBetUsd.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={5}
                        step={0.1}
                        value={pool.baseBetUsd}
                        onChange={(e) =>
                          updateExoticPoolConfig(pool.poolType, {
                            baseBetUsd: Number(e.target.value),
                          })
                        }
                        aria-label={`${EXOTIC_POOL_LABELS[pool.poolType]} base bet`}
                        className="w-full accent-[#c59b27] cursor-pointer"
                      />
                    </div>

                    {/* Jackpot Split (Pick 6) */}
                    {isPick6 && (
                      <div className="space-y-1 pt-2 border-t border-[#36454e]">
                        <div className="flex justify-between font-mono text-xs tabular-nums">
                          <span className="text-[#ddb74b]">Rolling Jackpot Split</span>
                          <span className="font-bold text-[#ddb74b]">
                            {(pool.jackpotSharePct * 100).toFixed(0)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          step={2}
                          value={Math.round(pool.jackpotSharePct * 100)}
                          onChange={(e) =>
                            updateExoticPoolConfig(pool.poolType, {
                              jackpotSharePct: Number(e.target.value) / 100,
                            })
                          }
                          aria-label="Pick 6 jackpot share percent"
                          className="w-full accent-[#c59b27] cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Weekly Carryover Snapshot Ledger */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold text-[#f8f5ee] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#c59b27]" />
                  Weekly Carryover Snapshot Ledger ({carryoverHistory.length})
                </h2>
              </div>
              {carryoverHistory.length === 0 ? (
                <div className="p-6 text-center text-xs font-mono text-[#9aa7b0]">
                  Advance a week to record rolling Pick 6 carryover snapshots and mandatory payout
                  distributions.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs tabular-nums">
                    <thead className="bg-[#141a1e] text-[#9aa7b0] uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-2.5">Season / Wk</th>
                        <th className="px-4 py-2.5">Hub Course</th>
                        <th className="px-4 py-2.5">Before</th>
                        <th className="px-4 py-2.5">Handle Added</th>
                        <th className="px-4 py-2.5">After</th>
                        <th className="px-4 py-2.5">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#36454e]">
                      {carryoverHistory.slice(0, 20).map((snap) => (
                        <tr key={snap.id}>
                          <td className="px-4 py-2.5 font-bold text-[#ddb74b]">
                            S{snap.seasonYear} W{snap.week}
                          </td>
                          <td className="px-4 py-2.5">
                            {coursesById.get(snap.racecourseId)?.name ?? snap.racecourseId}
                          </td>
                          <td className="px-4 py-2.5">{formatUsd(snap.carryoverBeforeUsd)}</td>
                          <td className="px-4 py-2.5">{formatUsd(snap.newHandleAddedUsd)}</td>
                          <td className="px-4 py-2.5 font-bold text-[#89d6a5]">
                            {formatUsd(snap.carryoverAfterUsd)}
                          </td>
                          <td className="px-4 py-2.5">
                            {snap.wasMandatoryPayout ? (
                              <span className="rounded-full bg-[#c59b27] px-2 py-0.5 text-[10px] font-bold text-[#0f291e]">
                                MANDATORY ({snap.uniqueTicketsHit} hit)
                              </span>
                            ) : snap.uniqueTicketsHit > 0 ? (
                              <span className="rounded-full bg-[#2d6a4f] px-2 py-0.5 text-[10px] font-bold text-[#f8f5ee]">
                                SWEPT ({snap.uniqueTicketsHit} unique)
                              </span>
                            ) : (
                              <span className="text-[#9aa7b0]">Carried Over</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default ReciprocityAndExoticsView;
