/**
 * Turf & Track Commissioner — Backstretch Labor Guilds & Fixed-Odds Bookmaker View
 * Two Heritage Turf Club tabs:
 *   1. Backstretch Guilds: 20 regional union units (5 regions x 4 roles) with morale
 *      & strike-risk bars, dormitory audit score, CBA expiry year, and 3 bargaining actions.
 *   2. Fixed-Odds Licensing: 6 global operator license cards with source-market fee
 *      (4%–15%) & minimum-liability sliders, integrity-feed toggles, Suspend/Reinstate
 *      controls, and a monospace ToteBookieSplitSnapshot revenue ledger.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  CheckCircle2,
  Handshake,
  Landmark,
  Radio,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  GUILD_ROLE_LABELS,
  GUILD_STATUS_LABELS,
  LABOR_REGIONS,
  LABOR_REGION_LABELS,
} from '../engine/laborFixedOddsEngine';
import type { TravelRegion } from '../types/expansion';
import type {
  BookmakerLicenseStatus,
  LaborGuildStatus,
} from '../types/laborAndFixedOdds';

type LaborViewTab = 'GUILDS' | 'FIXED_ODDS';
type BargainingAction =
  | 'RENOVATE_DORMITORY'
  | 'RATIFY_WAGE_HEALTH'
  | 'COOLING_OFF_MEDIATION';

const GUILD_STATUS_STYLE: Record<LaborGuildStatus, string> = {
  HARMONY: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40',
  WORK_TO_RULE: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  STRIKE_NOTICE: 'bg-[#b45309]/15 text-[#b45309] border-[#b45309]/50',
  ACTIVE_STOPPAGE: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

const LICENSE_STATUS_STYLE: Record<BookmakerLicenseStatus, string> = {
  ACTIVE: 'bg-[#1e6f4e]/20 text-[#7ad9a8] border-[#1e6f4e]/60',
  PROBATION: 'bg-[#c59b27]/20 text-[#ddb74b] border-[#c59b27]/60',
  SUSPENDED: 'bg-[#8b2635]/25 text-[#f28c9b] border-[#8b2635]/60',
};

export const LaborAndFixedOddsView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    laborGuilds,
    fixedOddsOperators,
    toteBookieSnapshots,
    performGuildBargaining,
    updateFixedOddsOperator,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<LaborViewTab>('GUILDS');
  const [regionFilter, setRegionFilter] = useState<'ALL' | TravelRegion>('ALL');
  const [toast, setToast] = useState<{ kind: 'OK' | 'ERR'; message: string } | null>(null);

  const pushToast = (kind: 'OK' | 'ERR', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 3200);
  };

  const filteredGuilds = useMemo(() => {
    if (regionFilter === 'ALL') return laborGuilds;
    return laborGuilds.filter((g) => g.region === regionFilter);
  }, [laborGuilds, regionFilter]);

  const guildStats = useMemo(() => {
    const count = laborGuilds.length || 1;
    const avgMorale = Math.round(
      laborGuilds.reduce((sum, g) => sum + g.morale, 0) / count
    );
    const avgStrikeRisk = Math.round(
      laborGuilds.reduce((sum, g) => sum + g.strikeRiskPct, 0) / count
    );
    const disruptedCount = laborGuilds.filter((g) => g.status !== 'HARMONY').length;
    const expiringSoon = laborGuilds.filter(
      (g) => g.cbaExpiresSeasonYear <= seasonYear + 1
    ).length;
    return { avgMorale, avgStrikeRisk, disruptedCount, expiringSoon };
  }, [laborGuilds, seasonYear]);

  const operatorStats = useMemo(() => {
    const activeCount = fixedOddsOperators.filter(
      (op) => op.licenseStatus === 'ACTIVE'
    ).length;
    const suspendedCount = fixedOddsOperators.filter(
      (op) => op.licenseStatus === 'SUSPENDED'
    ).length;
    const subscribedCount = fixedOddsOperators.filter(
      (op) => op.licenseStatus !== 'SUSPENDED' && op.integrityFeedSubscribed
    ).length;
    const nonSuspendedCount = fixedOddsOperators.filter(
      (op) => op.licenseStatus !== 'SUSPENDED'
    ).length;
    const quarterlyTurnover = fixedOddsOperators
      .filter((op) => op.licenseStatus !== 'SUSPENDED')
      .reduce((sum, op) => sum + op.quarterlyTurnoverUsd, 0);
    return {
      activeCount,
      suspendedCount,
      subscribedCount,
      nonSuspendedCount,
      quarterlyTurnover,
    };
  }, [fixedOddsOperators]);

  const latestSplit = toteBookieSnapshots[0] ?? null;

  const handleBargaining = (guildId: string, action: BargainingAction, label: string) => {
    const res = performGuildBargaining(guildId, action);
    if (res.ok) {
      pushToast('OK', `${label} executed.`);
    } else {
      pushToast('ERR', res.error ?? 'Bargaining action failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Deep Hunter Green Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Briefcase className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Week {currentWeek} · Labor Relations &amp; Bookmaker Desk
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Backstretch Guilds &amp; Fixed-Odds Licensing
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Treasury</span>
              <span className="font-bold text-[#ddb74b]">{formatUsdCompact(treasury)}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Disrupted Units</span>
              <span
                className={`font-bold ${
                  guildStats.disruptedCount > 0 ? 'text-[#f28c9b]' : 'text-[#7ad9a8]'
                }`}
              >
                {guildStats.disruptedCount} / {laborGuilds.length}
              </span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Feed Coverage</span>
              <span className="font-bold text-[#7ad9a8]">
                {operatorStats.subscribedCount}/{operatorStats.nonSuspendedCount}
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              {
                id: 'GUILDS',
                label: 'Backstretch Guilds',
                icon: Users,
                badge: guildStats.disruptedCount > 0 ? guildStats.disruptedCount : laborGuilds.length,
              },
              {
                id: 'FIXED_ODDS',
                label: 'Fixed-Odds Licensing',
                icon: Scale,
                badge: fixedOddsOperators.length,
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
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    isActive
                      ? 'bg-[#0f291e] text-[#ddb74b]'
                      : 'bg-[#c59b27] text-[#0f291e]'
                  }`}
                >
                  {tab.badge}
                </span>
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

        {/* ── TAB 1: BACKSTRETCH GUILDS ────────────────────────────────────────── */}
        {activeTab === 'GUILDS' && (
          <div className="space-y-6">
            {/* Summary Telemetry Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Average Morale</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {guildStats.avgMorale} / 100
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Across {laborGuilds.length} units</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Avg Strike Risk</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    guildStats.avgStrikeRisk >= 55
                      ? 'text-[#f28c9b]'
                      : guildStats.avgStrikeRisk >= 35
                        ? 'text-[#ddb74b]'
                        : 'text-[#7ad9a8]'
                  }`}
                >
                  {guildStats.avgStrikeRisk}%
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Work-to-rule at 40%+</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Disrupted Units</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    guildStats.disruptedCount > 0 ? 'text-[#f28c9b]' : 'text-[#7ad9a8]'
                  }`}
                >
                  {guildStats.disruptedCount}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Impacts gate variance</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">CBAs Expiring Soon</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">
                  {guildStats.expiringSoon}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Due by S{seasonYear + 1}</p>
              </div>
            </section>

            {/* Region Filter Pills */}
            <section className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRegionFilter('ALL')}
                className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold border transition-colors ${
                  regionFilter === 'ALL'
                    ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                    : 'bg-[#f8f5ee] text-[#4f5752] border-[#d5ccba] hover:border-[#c59b27]'
                }`}
              >
                All Regions ({laborGuilds.length})
              </button>
              {LABOR_REGIONS.map((region) => {
                const regionDisrupted = laborGuilds.filter(
                  (g) => g.region === region && g.status !== 'HARMONY'
                ).length;
                const active = regionFilter === region;
                return (
                  <button
                    key={region}
                    type="button"
                    onClick={() => setRegionFilter(region)}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                        : 'bg-[#f8f5ee] text-[#4f5752] border-[#d5ccba] hover:border-[#c59b27]'
                    }`}
                  >
                    <span>{LABOR_REGION_LABELS[region]}</span>
                    {regionDisrupted > 0 && (
                      <span className="rounded-full bg-[#8b2635] px-1.5 py-0.5 text-[9px] text-white">
                        {regionDisrupted}
                      </span>
                    )}
                  </button>
                );
              })}
            </section>

            {/* Regional Guild Bargaining Table */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
              <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold">
                    Regional Backstretch Bargaining Ledger
                  </h2>
                  <p className="font-mono text-[10px] text-[#ddb74b]">
                    Dormitory audits, wage parity, heavy cards, and storm recovery shifts drive weekly morale.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#f8f5ee]/80">
                  Showing {filteredGuilds.length} unit(s)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#ede8dc] border-b border-[#d5ccba] font-mono text-[10px] uppercase text-[#4f5752]">
                    <tr>
                      <th className="py-3 px-4">Region / Guild Role</th>
                      <th className="py-3 px-3 text-right">Members</th>
                      <th className="py-3 px-3 text-right">Wage Idx</th>
                      <th className="py-3 px-3 text-right">Dorm Audit</th>
                      <th className="py-3 px-3 text-center">CBA Exp</th>
                      <th className="py-3 px-3 min-w-[130px]">Morale</th>
                      <th className="py-3 px-3 min-w-[130px]">Strike Risk</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-4 min-w-[300px]">Bargaining Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8c8] text-xs">
                    {filteredGuilds.map((guild) => {
                      const moraleColor =
                        guild.morale >= 70
                          ? 'bg-[#1e6f4e]'
                          : guild.morale >= 48
                            ? 'bg-[#c59b27]'
                            : 'bg-[#8b2635]';
                      const riskColor =
                        guild.strikeRiskPct >= 62
                          ? 'bg-[#8b2635]'
                          : guild.strikeRiskPct >= 40
                            ? 'bg-[#c59b27]'
                            : 'bg-[#1e6f4e]';
                      return (
                        <tr key={guild.id} className="hover:bg-[#f5ebd0]/35 align-middle">
                          <td className="py-3.5 px-4">
                            <p className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                              {LABOR_REGION_LABELS[guild.region]}
                            </p>
                            <p className="font-serif text-sm font-bold text-[#0f291e]">
                              {GUILD_ROLE_LABELS[guild.role]}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono font-semibold text-[#1c201e]">
                            {guild.memberCount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono font-bold text-[#0f291e]">
                            {guild.hourlyWageIndex}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono">
                            <span
                              className={
                                guild.dormitoryQualityScore < 55
                                  ? 'font-bold text-[#8b2635]'
                                  : guild.dormitoryQualityScore >= 78
                                    ? 'font-bold text-[#1e6f4e]'
                                    : 'font-semibold text-[#1c201e]'
                              }
                            >
                              {guild.dormitoryQualityScore}/100
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-center font-mono font-bold text-[#4f5752]">
                            S{guild.cbaExpiresSeasonYear}
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                              <span className="text-[#4f5752]">Morale</span>
                              <span className="font-bold text-[#0f291e]">{guild.morale}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                              <div
                                className={`h-full transition-all ${moraleColor}`}
                                style={{ width: `${guild.morale}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                              <span className="text-[#4f5752]">Risk</span>
                              <span className="font-bold text-[#0f291e]">{guild.strikeRiskPct}%</span>
                            </div>
                            <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                              <div
                                className={`h-full transition-all ${riskColor}`}
                                style={{ width: `${guild.strikeRiskPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <span
                              className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                GUILD_STATUS_STYLE[guild.status]
                              }`}
                            >
                              {GUILD_STATUS_LABELS[guild.status]}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={treasury < 480_000}
                                onClick={() =>
                                  handleBargaining(
                                    guild.id,
                                    'RENOVATE_DORMITORY',
                                    'Fund Dormitory Renovation'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#0f291e]/30 bg-[#fffcf7] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:border-[#c59b27] hover:bg-[#f5ebd0] disabled:opacity-40"
                                title="Cost $480k · +18 dorm audit, +14 morale, -18% strike risk"
                              >
                                <Building2 className="h-3 w-3 text-[#8c6b14]" />
                                Fund Dorm ($480k)
                              </button>
                              <button
                                type="button"
                                disabled={treasury < 620_000}
                                onClick={() =>
                                  handleBargaining(
                                    guild.id,
                                    'RATIFY_WAGE_HEALTH',
                                    'Ratify Wage & Health Bump'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331] disabled:opacity-40"
                                title="Cost $620k · +12 wage index, +20 morale, -26% strike risk, +3 yr CBA"
                              >
                                <Handshake className="h-3 w-3" />
                                Ratify Wage ($620k)
                              </button>
                              <button
                                type="button"
                                disabled={treasury < 160_000}
                                onClick={() =>
                                  handleBargaining(
                                    guild.id,
                                    'COOLING_OFF_MEDIATION',
                                    'Invoke Cooling-Off Mediation'
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#e8d6a3] disabled:opacity-40"
                                title="Cost $160k · +10 morale, -22% strike risk"
                              >
                                <ShieldAlert className="h-3 w-3 text-[#8c6b14]" />
                                Mediate ($160k)
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 2: FIXED-ODDS LICENSING ──────────────────────────────────────── */}
        {activeTab === 'FIXED_ODDS' && (
          <div className="space-y-6">
            {/* Telemetry Summary Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Active Licenses</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {operatorStats.activeCount} / {fixedOddsOperators.length}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">
                  {operatorStats.suspendedCount} suspended
                </p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Active Qtr Turnover</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">
                  {formatUsdCompact(operatorStats.quarterlyTurnover)}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Non-suspended books</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Last Wk Source Fees</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {latestSplit ? formatUsdCompact(latestSplit.sourceMarketFeesCollectedUsd) : '—'}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">52% purses · 48% league</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Integrity Feed Sync</p>
                <p className="text-2xl font-bold text-[#f8f5ee] mt-1">
                  {operatorStats.subscribedCount} / {operatorStats.nonSuspendedCount}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Boosts audit integrity</p>
              </div>
            </section>

            {/* 6 Operator License Cards */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {fixedOddsOperators.map((op) => {
                const isSuspended = op.licenseStatus === 'SUSPENDED';
                const feePctDisplay = (op.sourceMarketFeePct * 100).toFixed(1);
                return (
                  <article
                    key={op.id}
                    className={`rounded-2xl border shadow-md overflow-hidden transition-opacity ${
                      isSuspended
                        ? 'border-[#8b2635]/60 bg-[#1b2328]/90 opacity-85'
                        : 'border-[#36454e] bg-[#1b2328]'
                    } text-[#e6ebf0]`}
                  >
                    <div className="bg-[#0f291e] px-5 py-4 border-b border-[#c59b27]/40 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] font-bold uppercase text-[#ddb74b]">
                          {LABOR_REGION_LABELS[op.region]} · Licensed Bookmaker
                        </p>
                        <h3 className="font-serif text-lg font-bold text-[#f8f5ee]">
                          {op.operatorName}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                          LICENSE_STATUS_STYLE[op.licenseStatus]
                        }`}
                      >
                        {op.licenseStatus}
                      </span>
                    </div>

                    <div className="p-5 space-y-4 font-mono text-xs">
                      {/* Turnover & Cannibalization Telemetry */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-[#253036] px-3 py-2.5">
                          <p className="text-[10px] text-[#9aa7b0]">Quarterly Turnover</p>
                          <p className="text-sm font-bold text-[#ddb74b]">
                            {formatUsdCompact(op.quarterlyTurnoverUsd)}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#253036] px-3 py-2.5">
                          <p className="text-[10px] text-[#9aa7b0]">Tote Substitution</p>
                          <p className="text-sm font-bold text-[#f2c464]">
                            {(op.toteCannibalizationPct * 100).toFixed(0)}%
                          </p>
                        </div>
                      </div>

                      {/* Source-Market Fee Slider (4%–15%) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`fee-${op.id}`}
                            className="text-[11px] text-[#9aa7b0]"
                          >
                            Source-Market Fee (4%–15%)
                          </label>
                          <span className="font-bold text-[#7ad9a8]">{feePctDisplay}%</span>
                        </div>
                        <input
                          id={`fee-${op.id}`}
                          type="range"
                          min={0.04}
                          max={0.15}
                          step={0.005}
                          value={op.sourceMarketFeePct}
                          onChange={(e) =>
                            updateFixedOddsOperator(op.id, {
                              sourceMarketFeePct: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#c59b27] cursor-pointer"
                        />
                      </div>

                      {/* Minimum Bet Liability Slider ($50–$2,500) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`liab-${op.id}`}
                            className="text-[11px] text-[#9aa7b0]"
                          >
                            Minimum Bet Liability
                          </label>
                          <span className="font-bold text-[#f8f5ee]">
                            {formatUsd(op.minimumBetLiabilityUsd)}
                          </span>
                        </div>
                        <input
                          id={`liab-${op.id}`}
                          type="range"
                          min={50}
                          max={2500}
                          step={50}
                          value={op.minimumBetLiabilityUsd}
                          onChange={(e) =>
                            updateFixedOddsOperator(op.id, {
                              minimumBetLiabilityUsd: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#c59b27] cursor-pointer"
                        />
                      </div>

                      {/* Integrity-Feed Toggle & License Control */}
                      <div className="pt-2 border-t border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = !op.integrityFeedSubscribed;
                            updateFixedOddsOperator(op.id, {
                              integrityFeedSubscribed: next,
                            });
                            pushToast(
                              'OK',
                              `${op.operatorName} integrity feed ${
                                next ? 'enabled' : 'disabled'
                              }.`
                            );
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-bold transition-colors ${
                            op.integrityFeedSubscribed
                              ? 'border-[#1e6f4e] bg-[#1e6f4e]/20 text-[#7ad9a8]'
                              : 'border-[#c59b27]/50 bg-[#253036] text-[#ddb74b]'
                          }`}
                        >
                          {op.integrityFeedSubscribed ? (
                            <Radio className="h-3.5 w-3.5" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          Integrity Feed: {op.integrityFeedSubscribed ? 'ON' : 'OFF'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const nextStatus: BookmakerLicenseStatus = isSuspended
                              ? 'ACTIVE'
                              : 'SUSPENDED';
                            updateFixedOddsOperator(op.id, { licenseStatus: nextStatus });
                            pushToast(
                              nextStatus === 'ACTIVE' ? 'OK' : 'ERR',
                              `${op.operatorName} license ${
                                nextStatus === 'ACTIVE' ? 'reinstated' : 'suspended'
                              }.`
                            );
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[11px] font-bold transition-colors ${
                            isSuspended
                              ? 'bg-[#c59b27] text-[#0f291e] hover:bg-[#ddb74b]'
                              : 'border border-[#8b2635] bg-[#8b2635]/20 text-[#f28c9b] hover:bg-[#8b2635]/35'
                          }`}
                        >
                          {isSuspended ? (
                            <ShieldCheck className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          {isSuspended ? 'Reinstate License' : 'Suspend License'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>

            {/* Monospace ToteBookieSplitSnapshot Revenue Ledger */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-[#c59b27]" />
                  <div>
                    <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                      Tote vs. Fixed-Odds Split Revenue Ledger
                    </h2>
                    <p className="font-mono text-[10px] text-[#9aa7b0]">
                      Weekly pari-mutuel handle adjusted for substitution against source-market fees collected.
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  {toteBookieSnapshots.length} snapshot(s)
                </span>
              </div>

              {toteBookieSnapshots.length === 0 ? (
                <div className="p-8 text-center font-mono text-xs text-[#9aa7b0]">
                  No weekly split snapshots logged yet. Advance the week from the Desk to record pari-mutuel vs. fixed-odds receipts.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="bg-[#253036] text-[#9aa7b0] uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Season / Wk</th>
                        <th className="py-3 px-4 text-right">Adj. Tote Handle</th>
                        <th className="py-3 px-4 text-right">Fixed-Odds Turnover</th>
                        <th className="py-3 px-4 text-right">Source-Market Fees</th>
                        <th className="py-3 px-4 text-right">Net Purse Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#36454e]">
                      {toteBookieSnapshots.map((snap) => (
                        <tr key={snap.id} className="hover:bg-[#253036]/60">
                          <td className="py-3 px-4 font-bold text-[#ddb74b]">
                            S{snap.seasonYear} · W{snap.week}
                          </td>
                          <td className="py-3 px-4 text-right text-[#f8f5ee]">
                            {formatUsd(snap.pariMutuelHandleUsd)}
                          </td>
                          <td className="py-3 px-4 text-right text-[#c9d4dc]">
                            {formatUsd(snap.fixedOddsTurnoverUsd)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold text-[#7ad9a8]">
                            {formatUsd(snap.sourceMarketFeesCollectedUsd)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-bold ${
                              snap.netPurseFundingDeltaUsd >= 0
                                ? 'text-[#7ad9a8]'
                                : 'text-[#f28c9b]'
                            }`}
                          >
                            {snap.netPurseFundingDeltaUsd >= 0 ? '+' : ''}
                            {formatUsd(snap.netPurseFundingDeltaUsd)}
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

export default LaborAndFixedOddsView;
