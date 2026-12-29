/**
 * Turf & Track Commissioner — Regional World Cup & Naming-Rights Auctions View
 * Two Heritage Turf Club tabs:
 *   1. Regional World Cup: 5-region team standings table with discipline point splits,
 *      nominated rosters, away-win bonus badges, and finale-weekend simulation trigger.
 *   2. Naming-Rights Auctions: Asset cards with heritage sensitivity meters, competing
 *      bidder comparisons (Sovereign Fund vs. Endowment/Heritage/Luxury), and
 *      Award / Reject contract controls.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  Gem,
  Plane,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsdCompact } from '../engine/economyEngine';
import {
  BIDDER_TYPE_LABELS,
  computeWeeklyNamingRightsRevenue,
  NAMING_ASSET_TYPE_LABELS,
  WORLD_CUP_CHAMPION_BONUS_USD,
  WORLD_CUP_DISCIPLINES,
  WORLD_CUP_REGION_LABELS,
} from '../engine/worldCupNamingEngine';
import type { TravelRegion } from '../types/expansion';
import type { Discipline } from '../types/racing';
import type { NamingBidderType, NamingBidStatus } from '../types/worldCupAndNaming';

type CupNamingTab = 'WORLD_CUP' | 'NAMING';

const DISC_SHORT: Record<Discipline, string> = {
  FLAT_TURF: 'Turf',
  FLAT_DIRT: 'Dirt',
  STEEPLECHASE: 'Jump',
  HARNESS: 'Harn',
  QUARTER_HORSE: 'Qtr',
};

const BIDDER_STYLE: Record<NamingBidderType, string> = {
  SOVEREIGN_FUND: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/40',
  GLOBAL_LUXURY_GROUP: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  ENDOWMENT_TRUST: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/50',
  HERITAGE_DISTILLERY: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
};

const BID_STATUS_STYLE: Record<NamingBidStatus, string> = {
  OPEN: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  AWARDED: 'bg-[#1e6f4e]/20 text-[#1e6f4e] border-[#1e6f4e]/50',
  REJECTED: 'bg-[#253036] text-[#9aa7b0] border-[#4b5563]',
};

export const WorldCupAndNamingView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horses,
    humans,
    activeDisciplines,
    worldCupStandings,
    namingAssets,
    namingBids,
    simulateWorldCupFinale,
    awardNamingRightsBid,
    rejectNamingRightsBid,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<CupNamingTab>('WORLD_CUP');
  const [finaleResult, setFinaleResult] = useState<{
    championRegion: TravelRegion;
    bonusUsd: number;
    awayWinsCount: number;
    summaryLines: string[];
  } | null>(null);
  const [toast, setToast] = useState<{ kind: 'OK' | 'ERR'; message: string } | null>(null);

  const pushToast = (kind: 'OK' | 'ERR', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 3200);
  };

  const horseById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const humanById = useMemo(() => new Map(humans.map((a) => [a.id, a])), [humans]);

  const sortedStandings = useMemo(
    () => [...worldCupStandings].sort((a, b) => a.cupRank - b.cupRank),
    [worldCupStandings]
  );

  const leader = sortedStandings[0] ?? null;
  const totalAwayBonuses = useMemo(
    () => worldCupStandings.reduce((sum, s) => sum + s.awayWinBonusPoints, 0),
    [worldCupStandings]
  );

  const namingStats = useMemo(() => {
    const awardedAssets = namingAssets.filter((a) => a.contractYearsRemaining > 0).length;
    const annualRevenue = namingAssets
      .filter((a) => a.contractYearsRemaining > 0)
      .reduce((sum, a) => sum + a.annualFeeUsd, 0);
    const weeklyRevenue = computeWeeklyNamingRightsRevenue(namingAssets);
    const openBids = namingBids.filter((b) => b.status === 'OPEN').length;
    return { awardedAssets, annualRevenue, weeklyRevenue, openBids };
  }, [namingAssets, namingBids]);

  const displayedDisciplines =
    activeDisciplines.length > 0 ? activeDisciplines : WORLD_CUP_DISCIPLINES;

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Hunter Green Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Trophy className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Week {currentWeek} · Global Championship &amp; Title Rights
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Regional World Cup &amp; Naming-Rights Auctions
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Treasury</span>
              <span className="font-bold text-[#ddb74b]">{formatUsdCompact(treasury)}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Cup Leader</span>
              <span className="font-bold text-[#7ad9a8]">
                {leader ? WORLD_CUP_REGION_LABELS[leader.region] : '—'}
              </span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Trust</span>
              <span className="font-bold text-[#f2c464]">{publicTrust}%</span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              {
                id: 'WORLD_CUP',
                label: 'Regional World Cup',
                icon: Trophy,
                badge: sortedStandings.length,
              },
              {
                id: 'NAMING',
                label: 'Naming-Rights Auctions',
                icon: Gem,
                badge: namingStats.openBids || namingAssets.length,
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

        {/* ── TAB 1: REGIONAL WORLD CUP ─────────────────────────────────────────── */}
        {activeTab === 'WORLD_CUP' && (
          <div className="space-y-6">
            {/* Telemetry Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Current Leader</p>
                <p className="text-xl font-bold text-[#ddb74b] mt-1">
                  {leader ? WORLD_CUP_REGION_LABELS[leader.region] : '—'}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">
                  {leader ? `${leader.totalPoints} cumulative pts` : 'Season opener'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Scoring Format</p>
                <p className="text-xl font-bold text-[#f8f5ee] mt-1">15-10-7-4-2</p>
                <p className="text-[10px] text-[#697882] mt-1">+5 cleared away-win bonus</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Away-Win Bonuses</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">{totalAwayBonuses} pts</p>
                <p className="text-[10px] text-[#697882] mt-1">Cross-region quarantine clear</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Champion Bonus</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">
                  {formatUsdCompact(WORLD_CUP_CHAMPION_BONUS_USD)}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Awarded on finale weekend</p>
              </div>
            </section>

            {/* Finale-Weekend Trigger Banner */}
            <section className="rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                  Championship Slate · All Enabled Disciplines
                </p>
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Season {seasonYear} World Cup Finale Weekend
                </h2>
                <p className="text-xs text-[#4f5752]">
                  Simulates regional championship legs across {displayedDisciplines.length} disciplines, applies cleared-quarantine away-win bonuses, crowns the winning bloc, and awards {formatUsdCompact(WORLD_CUP_CHAMPION_BONUS_USD)}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const res = simulateWorldCupFinale();
                  setFinaleResult(res);
                  pushToast(
                    'OK',
                    `${WORLD_CUP_REGION_LABELS[res.championRegion]} crowned World Cup Champion (+${formatUsdCompact(res.bonusUsd)}).`
                  );
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-5 py-3 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331] shrink-0 shadow-md"
              >
                <Sparkles className="h-4 w-4 text-[#c59b27]" />
                Run Finale Weekend
              </button>
            </section>

            {/* Finale Recap Summary Card */}
            {finaleResult && (
              <section className="rounded-2xl border border-[#1e6f4e] bg-[#1b2328] text-[#e6ebf0] p-5 space-y-3 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-[#c59b27]" />
                    <h3 className="font-serif text-lg font-bold text-[#f8f5ee]">
                      Finale Weekend Results · Champion: {WORLD_CUP_REGION_LABELS[finaleResult.championRegion]}
                    </h3>
                  </div>
                  <span className="rounded-full bg-[#1e6f4e]/25 border border-[#1e6f4e]/60 px-3 py-0.5 font-mono text-[10px] font-bold text-[#7ad9a8]">
                    +{formatUsdCompact(finaleResult.bonusUsd)} · {finaleResult.awayWinsCount} Away Bonus(es)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-xs">
                  {finaleResult.summaryLines.map((line, i) => (
                    <div
                      key={`${line}-${i}`}
                      className="rounded-lg bg-[#253036] px-3 py-2 text-[#c9d4dc]"
                    >
                      {line}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5-Region Standings Table */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
              <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]/60 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-serif text-lg font-bold">
                    Five-Region World Cup Standings
                  </h2>
                  <p className="font-mono text-[10px] text-[#ddb74b]">
                    Points update automatically from Race Day finishes and Finale Weekend legs.
                  </p>
                </div>
                <span className="font-mono text-[10px] text-[#f8f5ee]/80">
                  S{seasonYear}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#ede8dc] border-b border-[#d5ccba] font-mono text-[10px] uppercase text-[#4f5752]">
                    <tr>
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Region / Captain</th>
                      <th className="py-3 px-3 min-w-[220px]">Nominated Roster</th>
                      {displayedDisciplines.map((d) => (
                        <th key={d} className="py-3 px-2 text-right">
                          {DISC_SHORT[d]}
                        </th>
                      ))}
                      <th className="py-3 px-3 text-center">Away Bonus</th>
                      <th className="py-3 px-4 text-right">Total Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8c8] text-xs">
                    {sortedStandings.map((row) => {
                      const captain = humanById.get(row.captainActorId);
                      const isFirst = row.cupRank === 1;
                      return (
                        <tr
                          key={row.region}
                          className={isFirst ? 'bg-[#f5ebd0]/45' : 'hover:bg-[#f5ebd0]/25'}
                        >
                          <td className="py-3.5 px-4 font-mono font-bold">
                            <span
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                                isFirst
                                  ? 'bg-[#c59b27] text-[#0f291e]'
                                  : 'bg-[#0f291e]/10 text-[#0f291e]'
                              }`}
                            >
                              #{row.cupRank}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-serif text-sm font-bold text-[#0f291e]">
                              {WORLD_CUP_REGION_LABELS[row.region]}
                            </p>
                            <p className="font-mono text-[10px] text-[#707873]">
                              Capt. {captain?.name ?? row.captainActorId}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {row.nominatedHorseIds.slice(0, 4).map((hid) => (
                                <span
                                  key={hid}
                                  className="rounded border border-[#d5ccba] bg-[#fffcf7] px-2 py-0.5 font-mono text-[10px] text-[#1c201e]"
                                >
                                  {horseById.get(hid)?.name ?? hid}
                                </span>
                              ))}
                              {row.nominatedHorseIds.length > 4 && (
                                <span className="font-mono text-[10px] text-[#707873] px-1">
                                  +{row.nominatedHorseIds.length - 4}
                                </span>
                              )}
                            </div>
                          </td>
                          {displayedDisciplines.map((d) => (
                            <td
                              key={d}
                              className="py-3.5 px-2 text-right font-mono font-semibold text-[#4f5752]"
                            >
                              {row.divisionPoints[d] ?? 0}
                            </td>
                          ))}
                          <td className="py-3.5 px-3 text-center">
                            {row.awayWinBonusPoints > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#1e6f4e]/40 bg-[#1e6f4e]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1e6f4e]">
                                <Plane className="h-3 w-3" />+{row.awayWinBonusPoints}
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-[#9aa7b0]">0</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-base font-bold text-[#0f291e]">
                            {row.totalPoints}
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

        {/* ── TAB 2: NAMING-RIGHTS AUCTIONS ────────────────────────────────────── */}
        {activeTab === 'NAMING' && (
          <div className="space-y-6">
            {/* Telemetry Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Active Contracts</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {namingStats.awardedAssets} / {namingAssets.length}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Multi-season title deals</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Annual Title Fees</p>
                <p className="text-2xl font-bold text-[#ddb74b] mt-1">
                  {formatUsdCompact(namingStats.annualRevenue)}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Contracted gross/year</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Weekly Accrual</p>
                <p className="text-2xl font-bold text-[#7ad9a8] mt-1">
                  {formatUsdCompact(namingStats.weeklyRevenue)}
                </p>
                <p className="text-[10px] text-[#697882] mt-1">Added to economy inflow</p>
              </div>
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                <p className="text-[10px] uppercase text-[#9aa7b0]">Open Bids</p>
                <p className="text-2xl font-bold text-[#f2c464] mt-1">{namingStats.openBids}</p>
                <p className="text-[10px] text-[#697882] mt-1">Ready for award/reject</p>
              </div>
            </section>

            {/* Asset Cards with Heritage Sensitivity Meters & Competing Bids */}
            <section className="space-y-5">
              {namingAssets.map((asset) => {
                const assetBids = namingBids.filter((b) => b.assetId === asset.id);
                const highHeritage = asset.heritageSensitivityPct >= 70;
                const isContracted = asset.contractYearsRemaining > 0;
                return (
                  <article
                    key={asset.id}
                    className="rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] overflow-hidden shadow-md"
                  >
                    {/* Asset Header */}
                    <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]/50 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                          <span className="rounded bg-[#c59b27] px-2 py-0.5 font-bold text-[#0f291e]">
                            {NAMING_ASSET_TYPE_LABELS[asset.assetType]}
                          </span>
                          {highHeritage && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#8b2635] px-2 py-0.5 font-bold text-white">
                              <ShieldAlert className="h-3 w-3" />
                              High Heritage Sensitivity
                            </span>
                          )}
                        </div>
                        <h2 className="font-serif text-xl font-bold">{asset.currentTitleName}</h2>
                        <p className="font-mono text-[11px] text-[#ddb74b]">
                          {isContracted
                            ? `Partner: ${asset.incumbentPartnerName} · ${formatUsdCompact(asset.annualFeeUsd)}/yr · ${asset.contractYearsRemaining} yr(s) left`
                            : 'No active naming-rights partner — open for auction award.'}
                        </p>
                      </div>

                      {/* Heritage Sensitivity Meter */}
                      <div className="min-w-[200px] space-y-1 font-mono text-[10px]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#f8f5ee]/75">Heritage Sensitivity</span>
                          <span
                            className={`font-bold ${
                              highHeritage ? 'text-[#f28c9b]' : 'text-[#7ad9a8]'
                            }`}
                          >
                            {asset.heritageSensitivityPct}%
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#1b2328] overflow-hidden border border-[#c59b27]/40">
                          <div
                            className={`h-full ${
                              highHeritage
                                ? 'bg-[#8b2635]'
                                : asset.heritageSensitivityPct >= 50
                                  ? 'bg-[#c59b27]'
                                  : 'bg-[#1e6f4e]'
                            }`}
                            style={{ width: `${asset.heritageSensitivityPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Competing Bids Grid */}
                    <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                      {assetBids.map((bid) => (
                        <div
                          key={bid.id}
                          className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                            bid.status === 'AWARDED'
                              ? 'border-[#1e6f4e] bg-[#e4f0e9]/60'
                              : bid.status === 'REJECTED'
                                ? 'border-[#d5ccba] bg-[#ede8dc]/70 opacity-65'
                                : 'border-[#d5ccba] bg-[#fffcf7]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${BIDDER_STYLE[bid.bidderType]}`}
                              >
                                {BIDDER_TYPE_LABELS[bid.bidderType]}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${BID_STATUS_STYLE[bid.status]}`}
                              >
                                {bid.status}
                              </span>
                            </div>

                            <div>
                              <h3 className="font-serif text-sm font-bold text-[#0f291e]">
                                {bid.bidderName}
                              </h3>
                              <p className="font-mono text-[10px] text-[#707873]">
                                Prefix: &ldquo;{bid.proposedTitlePrefix}&rdquo;
                              </p>
                            </div>

                            <div className="rounded-lg bg-[#ede8dc]/80 px-3 py-2 font-mono text-xs space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[#4f5752]">Annual Fee</span>
                                <span className="font-bold text-[#0f291e]">
                                  {formatUsdCompact(bid.annualFeeUsd)}/yr
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#4f5752]">Term</span>
                                <span className="font-bold text-[#0f291e]">
                                  {bid.contractYears} yrs
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[#4f5752]">Trust Impact</span>
                                <span
                                  className={`font-bold ${
                                    bid.trustImpactDelta >= 0
                                      ? 'text-[#1e6f4e]'
                                      : 'text-[#8b2635]'
                                  }`}
                                >
                                  {bid.trustImpactDelta >= 0 ? '+' : ''}
                                  {bid.trustImpactDelta}
                                </span>
                              </div>
                            </div>
                          </div>

                          {bid.status === 'OPEN' && (
                            <div className="flex items-center gap-1.5 pt-2 border-t border-[#e0d8c8]">
                              <button
                                type="button"
                                onClick={() => {
                                  const out = awardNamingRightsBid(bid.id);
                                  if (out.ok) {
                                    pushToast(
                                      'OK',
                                      `Awarded ${asset.currentTitleName} to ${bid.bidderName}.`
                                    );
                                  } else {
                                    pushToast('ERR', out.error ?? 'Could not award bid.');
                                  }
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f291e] px-2.5 py-2 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                              >
                                <Coins className="h-3 w-3" />
                                Award
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  rejectNamingRightsBid(bid.id);
                                  pushToast('ERR', `Rejected bid from ${bid.bidderName}.`);
                                }}
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#8b2635]/50 px-2.5 py-2 font-mono text-[10px] font-bold text-[#8b2635] hover:bg-[#f7e4e7]"
                              >
                                <XCircle className="h-3 w-3" />
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default WorldCupAndNamingView;
