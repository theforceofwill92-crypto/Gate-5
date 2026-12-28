/**
 * Turf & Track Commissioner — Prep Trails & Retainer Agent Market View
 * Two Heritage Turf Club tabs:
 *   1. Prep Trails & Points (filterable by TravelRegion and Discipline, displaying
 *      monospace points standings, cut-line divider at fieldCap, also-eligible
 *      bubble runners, and remaining point-paying prep fixtures)
 *   2. Retainer & Mount Desk (agent directory, syndicate bidding cards, first-call
 *      conflict resolver, and recent MountSwitchEvent log)
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  CheckCircle2,
  Compass,
  Flag,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import { REGION_SHORT } from '../engine/operationsEngine';
import {
  assignAgentNameForActor,
  EARLY_PREP_POINT_TIERS,
  FINAL_PREP_POINT_TIERS,
  MOUNT_SWITCH_REASON_LABELS,
  RETAINER_STATUS_LABELS,
} from '../engine/prepRetainerEngine';
import type { TravelRegion } from '../types/expansion';
import type { RetainerContract } from '../types/prepAndRetainers';
import type { Discipline } from '../types/racing';

type PrepAgentsTab = 'PREP_TRAILS' | 'RETAINERS';

const DISCIPLINE_LABELS: Record<Discipline, string> = {
  FLAT_DIRT: 'Flat · Dirt',
  FLAT_TURF: 'Flat · Turf',
  STEEPLECHASE: 'Steeplechase',
  HARNESS: 'Harness',
  QUARTER_HORSE: 'Quarter Sprint',
};

const RETAINER_BADGE_STYLE: Record<string, string> = {
  ACTIVE: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/50',
  BIDDING: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  RELEASED: 'bg-[#4f5752]/15 text-[#4f5752] border-[#4f5752]/40',
};

const SWITCH_REASON_STYLE: Record<string, string> = {
  RETAINER_FIRST_CALL: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  SUSPENSION_REPLACEMENT: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
  VET_SCRATCH_REBOOK: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  AGENT_BUYOUT: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/50',
};

export const PrepAndAgentsView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    horses,
    humans,
    syndicates,
    schedule,
    prepSeries,
    prepStandings,
    retainers,
    mountSwitches,
    placeRetainerOffer,
    toggleRetainerFirstCall,
    releaseRetainer,
    resolveRaceFirstCallConflicts,
    recalculatePrepStandingsNow,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<PrepAgentsTab>('PREP_TRAILS');
  const [regionFilter, setRegionFilter] = useState<TravelRegion | 'ALL'>('ALL');
  const [disciplineFilter, setDisciplineFilter] = useState<Discipline | 'ALL'>('ALL');
  const [selectedSeriesId, setSelectedSeriesId] = useState<string>('');
  const [bidDrafts, setBidDrafts] = useState<Record<string, { syndicateId: string; fee: number }>>({});

  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);
  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const syndicatesById = useMemo(() => new Map(syndicates.map((s) => [s.id, s])), [syndicates]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);

  const filteredSeries = useMemo(() => {
    return prepSeries
      .filter((s) => (regionFilter === 'ALL' ? true : s.region === regionFilter))
      .filter((s) => (disciplineFilter === 'ALL' ? true : s.discipline === disciplineFilter));
  }, [prepSeries, regionFilter, disciplineFilter]);

  const activeSeries = useMemo(() => {
    const exact = filteredSeries.find((s) => s.id === selectedSeriesId);
    return exact ?? filteredSeries[0] ?? null;
  }, [filteredSeries, selectedSeriesId]);

  const activeStandings = useMemo(() => {
    if (!activeSeries) return [];
    return prepStandings
      .filter((r) => r.seriesId === activeSeries.id)
      .sort((a, b) => b.points - a.points || b.gradedEarnings - a.gradedEarnings);
  }, [prepStandings, activeSeries]);

  const ridersAndDrivers = useMemo(
    () =>
      humans
        .filter((h) => h.role === 'JOCKEY' || h.role === 'DRIVER')
        .sort((a, b) => b.skill - a.skill),
    [humans]
  );

  // Detect upcoming unrun races where a first-call retained rider is double-booked.
  const firstCallConflictRaces = useMemo(() => {
    const activeFirstCallActors = new Set(
      retainers.filter((r) => r.status === 'ACTIVE' && r.firstCallPriority).map((r) => r.actorId)
    );
    return schedule.filter((race) => {
      if (race.results.length > 0) return false;
      const counts = new Map<string, number>();
      for (const entry of race.entries) {
        if (!activeFirstCallActors.has(entry.jockeyOrDriverId)) continue;
        counts.set(entry.jockeyOrDriverId, (counts.get(entry.jockeyOrDriverId) ?? 0) + 1);
      }
      return [...counts.values()].some((c) => c > 1);
    });
  }, [schedule, retainers]);

  const getDraft = (contract: RetainerContract) =>
    bidDrafts[contract.id] ?? {
      syndicateId: contract.syndicateId,
      fee: Math.round((contract.annualRetainerFee * 1.1) / 10_000) * 10_000,
    };

  const updateDraft = (
    contract: RetainerContract,
    patch: Partial<{ syndicateId: string; fee: number }>
  ) => {
    setBidDrafts((prev) => ({
      ...prev,
      [contract.id]: { ...getDraft(contract), ...patch },
    }));
  };

  const activeRetainersCount = retainers.filter((r) => r.status === 'ACTIVE').length;
  const openBidsCount = retainers.filter((r) => r.status === 'BIDDING').length;

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Compass className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Week {currentWeek} · Qualification &amp; Mount Bookings
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Prep Trails &amp; Agent Retainer Desk
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Prep Series</span>
              <span className="font-bold text-[#ddb74b]">{prepSeries.length}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Retainers</span>
              <span className="font-bold text-[#7ad9a8]">{activeRetainersCount} Active</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Open Bids</span>
              <span className="font-bold text-[#f2c464]">{openBidsCount}</span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              { id: 'PREP_TRAILS', label: 'Prep Trails & Points', icon: Flag, badge: prepSeries.length },
              {
                id: 'RETAINERS',
                label: 'Retainer & Mount Desk',
                icon: Users,
                badge: firstCallConflictRaces.length + openBidsCount || undefined,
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
        {/* ── TAB 1: PREP TRAILS & POINTS ──────────────────────────────────────── */}
        {activeTab === 'PREP_TRAILS' && (
          <div className="space-y-6">
            {/* Filters & Series Selector */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                    Regional Derby &amp; Championship Prep Roads
                  </h2>
                  <p className="text-xs text-[#4f5752]">
                    Official post-inquiry standings. Ties break by graded earnings. Top fieldCap runners lock gates; next 4 occupy the also-eligible bubble.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={recalculatePrepStandingsNow}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331] shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Recalculate Points
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as TravelRegion | 'ALL')}
                  className="rounded-lg border border-[#cfc5b2] bg-white px-3 py-2 text-[#0f291e]"
                >
                  <option value="ALL">All Regions</option>
                  {(Object.keys(REGION_SHORT) as TravelRegion[]).map((reg) => (
                    <option key={reg} value={reg}>
                      {REGION_SHORT[reg]}
                    </option>
                  ))}
                </select>
                <select
                  value={disciplineFilter}
                  onChange={(e) => setDisciplineFilter(e.target.value as Discipline | 'ALL')}
                  className="rounded-lg border border-[#cfc5b2] bg-white px-3 py-2 text-[#0f291e]"
                >
                  <option value="ALL">All Disciplines</option>
                  {(Object.keys(DISCIPLINE_LABELS) as Discipline[]).map((disc) => (
                    <option key={disc} value={disc}>
                      {DISCIPLINE_LABELS[disc]}
                    </option>
                  ))}
                </select>
                <select
                  value={activeSeries?.id ?? ''}
                  onChange={(e) => setSelectedSeriesId(e.target.value)}
                  className="rounded-lg border border-[#c59b27] bg-[#fffcf7] px-3 py-2 font-bold text-[#0f291e]"
                >
                  {filteredSeries.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {!activeSeries ? (
              <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                No prep trails match the selected Region and Discipline filters.
              </div>
            ) : (
              <>
                {/* Point-Paying Prep Fixture Cards */}
                <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {activeSeries.prepRaceIds.map((prepId, idx) => {
                    const race = racesById.get(prepId);
                    const isFinal = idx === activeSeries.prepRaceIds.length - 1;
                    const tiers = isFinal ? FINAL_PREP_POINT_TIERS : EARLY_PREP_POINT_TIERS;
                    const completed = Boolean(race && race.results.length > 0);
                    return (
                      <div
                        key={prepId}
                        className={`rounded-xl border p-4 space-y-2 ${
                          isFinal
                            ? 'border-[#c59b27] bg-[#1b2328] text-[#f8f5ee]'
                            : 'border-[#d5ccba] bg-[#f8f5ee] text-[#1c201e]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className={isFinal ? 'text-[#ddb74b] font-bold' : 'text-[#8c6b14] font-bold'}>
                            {isFinal ? 'FINAL PREP' : `ROUND ${idx + 1}`} · WK {race?.week ?? '—'}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              completed
                                ? 'bg-[#1e6f4e] text-white'
                                : 'bg-[#c59b27]/20 text-[#8c6b14]'
                            }`}
                          >
                            {completed ? 'OFFICIAL' : 'UPCOMING'}
                          </span>
                        </div>
                        <p className="font-serif text-sm font-bold leading-snug">
                          {race?.name ?? prepId}
                        </p>
                        <p className={`font-mono text-[10px] ${isFinal ? 'text-[#9aa7b0]' : 'text-[#707873]'}`}>
                          Points: {tiers.join('-')}
                        </p>
                      </div>
                    );
                  })}
                </section>

                {/* Monospace Standings Table with Cut-Line at fieldCap */}
                <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
                  <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-bold text-[#f8f5ee]">
                        {activeSeries.name}
                      </h3>
                      <p className="font-mono text-[10px] text-[#9aa7b0]">
                        Target: {racesById.get(activeSeries.targetChampionshipRaceId)?.name ?? activeSeries.targetChampionshipRaceId} · Gate Cap: {activeSeries.fieldCap} · Region: {REGION_SHORT[activeSeries.region]}
                      </p>
                    </div>
                    <span className="rounded-lg bg-[#0f291e] border border-[#c59b27]/60 px-3 py-1 font-mono text-[10px] font-bold text-[#ddb74b]">
                      {DISCIPLINE_LABELS[activeSeries.discipline]}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="bg-[#253036] text-[#ddb74b]">
                          <th className="px-4 py-2.5">Rank</th>
                          <th className="px-4 py-2.5">Contender</th>
                          <th className="px-4 py-2.5">Trainer</th>
                          <th className="px-4 py-2.5">Region</th>
                          <th className="px-4 py-2.5 text-right">Pts</th>
                          <th className="px-4 py-2.5 text-right">Graded Earn</th>
                          <th className="px-4 py-2.5 text-center">Starts</th>
                          <th className="px-4 py-2.5 text-right">Gate Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#36454e]">
                        {activeStandings.map((row, idx) => {
                          const trainer = humansById.get(row.trainerId);
                          const isCutLine = idx === activeSeries.fieldCap;
                          return (
                            <React.Fragment key={`${row.seriesId}_${row.horseId}`}>
                              {isCutLine && (
                                <tr className="bg-[#8b2635]/25">
                                  <td
                                    colSpan={8}
                                    className="px-4 py-1.5 text-center font-mono text-[10px] font-bold uppercase tracking-widest text-[#f2c464]"
                                  >
                                    ── Qualification Cut-Line (Top {activeSeries.fieldCap} Guaranteed Gate) ──
                                  </td>
                                </tr>
                              )}
                              <tr
                                className={
                                  row.qualified
                                    ? 'hover:bg-[#253036]/60'
                                    : row.bubbleRank > 0
                                      ? 'bg-[#c59b27]/10 hover:bg-[#c59b27]/20'
                                      : 'opacity-70 hover:bg-[#253036]/40'
                                }
                              >
                                <td className="px-4 py-3 font-bold text-[#ddb74b]">#{idx + 1}</td>
                                <td className="px-4 py-3 font-sans font-bold text-[#f8f5ee]">
                                  {row.horseName}
                                </td>
                                <td className="px-4 py-3 text-[#c7d2d9]">
                                  {trainer?.name ?? row.trainerId}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="rounded bg-[#0f291e] px-1.5 py-0.5 text-[10px] text-[#ddb74b]">
                                    {REGION_SHORT[row.region]}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-[#7ad9a8]">
                                  {row.points}
                                </td>
                                <td className="px-4 py-3 text-right text-[#c7d2d9]">
                                  {formatUsdCompact(row.gradedEarnings)}
                                </td>
                                <td className="px-4 py-3 text-center text-[#9aa7b0]">
                                  {row.prepStarts}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {row.qualified ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1e6f4e]/30 border border-[#7ad9a8]/40 px-2 py-0.5 text-[10px] font-bold text-[#7ad9a8]">
                                      <CheckCircle2 className="h-3 w-3" />
                                      QUALIFIED
                                    </span>
                                  ) : row.bubbleRank > 0 ? (
                                    <span className="rounded-full bg-[#c59b27]/25 border border-[#c59b27]/60 px-2 py-0.5 text-[10px] font-bold text-[#ddb74b]">
                                      AE #{row.bubbleRank}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-[#697882]">Outside Cut</span>
                                  )}
                                </td>
                              </tr>
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* ── TAB 2: RETAINER & MOUNT DESK ─────────────────────────────────────── */}
        {activeTab === 'RETAINERS' && (
          <div className="space-y-6">
            {/* First-Call Conflict Resolver Banner */}
            {firstCallConflictRaces.length > 0 && (
              <section className="rounded-2xl border-2 border-[#c59b27] bg-[#f5ebd0] p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-[#8c6b14]" />
                  <h2 className="font-serif text-lg font-bold text-[#0f291e]">
                    Active First-Call Mount Conflicts ({firstCallConflictRaces.length})
                  </h2>
                </div>
                <div className="space-y-2">
                  {firstCallConflictRaces.map((race) => (
                    <div
                      key={race.id}
                      className="rounded-xl border border-[#c59b27]/60 bg-[#fffcf7] px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-serif font-bold text-[#0f291e]">{race.name}</p>
                        <p className="font-mono text-[11px] text-[#4f5752]">
                          Week {race.week} · Retained rider double-booked across syndicate entries
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => resolveRaceFirstCallConflicts(race.id)}
                        className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-xs font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                      >
                        Resolve First-Call Conflict
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Seasonal Retainer Contracts & Bidding Cards */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#c59b27]" />
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Seasonal Retainer Contracts ({retainers.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {retainers.map((contract) => {
                  const actor = humansById.get(contract.actorId);
                  const syn = syndicatesById.get(contract.syndicateId);
                  const draft = getDraft(contract);
                  return (
                    <article
                      key={contract.id}
                      className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                RETAINER_BADGE_STYLE[contract.status] ?? ''
                              }`}
                            >
                              {RETAINER_STATUS_LABELS[contract.status]}
                            </span>
                            {contract.firstCallPriority && (
                              <span className="rounded bg-[#0f291e] px-2 py-0.5 font-mono text-[10px] font-bold text-[#ddb74b]">
                                FIRST-CALL
                              </span>
                            )}
                            {actor && actor.suspensionWeeks > 0 && (
                              <span className="rounded bg-[#8b2635] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                SUSPENDED {actor.suspensionWeeks}W
                              </span>
                            )}
                          </div>
                          <h3 className="font-serif text-xl font-bold text-[#0f291e] mt-1">
                            {actor?.name ?? contract.actorId}
                          </h3>
                          <p className="font-mono text-[11px] text-[#4f5752]">
                            Agent: <strong>{contract.agentName}</strong> · Syndicate:{' '}
                            <strong>{syn?.name ?? contract.syndicateId}</strong>
                          </p>
                        </div>

                        <div className="text-right font-mono shrink-0">
                          <p className="text-[10px] text-[#707873]">Annual Retainer</p>
                          <p className="text-lg font-bold text-[#1e6f4e]">
                            {formatUsdCompact(contract.annualRetainerFee)}
                          </p>
                          <p className="text-[10px] text-[#8c6b14]">
                            {Math.round(contract.winSharePct * 100)}% Win Share
                          </p>
                        </div>
                      </div>

                      {/* Bidding Form */}
                      <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px]">
                        <label className="space-y-1">
                          <span className="text-[#4f5752] block">Syndicate Bidder</span>
                          <select
                            value={draft.syndicateId}
                            onChange={(e) =>
                              updateDraft(contract, { syndicateId: e.target.value })
                            }
                            className="w-full rounded-lg border border-[#cfc5b2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0f291e]"
                          >
                            {syndicates.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[#4f5752] block">Annual Offer ($)</span>
                          <input
                            type="number"
                            min={100000}
                            step={25000}
                            value={draft.fee}
                            onChange={(e) =>
                              updateDraft(contract, {
                                fee: Math.max(100_000, Number(e.target.value) || contract.annualRetainerFee),
                              })
                            }
                            className="w-full rounded-lg border border-[#cfc5b2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0f291e]"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e0d8c8]">
                        <button
                          type="button"
                          onClick={() =>
                            placeRetainerOffer(contract.id, draft.syndicateId, draft.fee, true)
                          }
                          className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                        >
                          Sign Retainer
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            placeRetainerOffer(contract.id, draft.syndicateId, draft.fee, false)
                          }
                          className="rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#e8d6a3]"
                        >
                          Submit Bid
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleRetainerFirstCall(contract.id)}
                          className="rounded-lg border border-[#cfc5b2] bg-[#ede8dc] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#e0d8c8]"
                        >
                          Toggle First-Call
                        </button>
                        {contract.status !== 'RELEASED' && (
                          <button
                            type="button"
                            onClick={() => releaseRetainer(contract.id)}
                            className="rounded-lg border border-[#8b2635]/50 bg-[#8b2635]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#8b2635] hover:bg-[#8b2635]/20"
                          >
                            Release
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Agent Directory */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-[#e0d8c8] bg-[#fffcf7] flex items-center gap-2">
                <Award className="h-5 w-5 text-[#c59b27]" />
                <h2 className="font-serif text-lg font-bold text-[#0f291e]">
                  Licensed Rider &amp; Driver Agent Directory
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="bg-[#ede8dc] text-[#4f5752]">
                      <th className="px-4 py-2.5">Rider / Driver</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Represented By (Agent)</th>
                      <th className="px-4 py-2.5 text-center">Skill</th>
                      <th className="px-4 py-2.5 text-center">Wins</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8c8]">
                    {ridersAndDrivers.map((actor) => {
                      const contract = retainers.find((r) => r.actorId === actor.id);
                      const agentName = contract?.agentName ?? assignAgentNameForActor(actor.id);
                      return (
                        <tr key={actor.id} className="hover:bg-[#fffcf7]">
                          <td className="px-4 py-3 font-sans font-bold text-[#0f291e]">
                            {actor.name}
                          </td>
                          <td className="px-4 py-3 text-[#4f5752]">{actor.role}</td>
                          <td className="px-4 py-3 text-[#0f291e]">{agentName}</td>
                          <td className="px-4 py-3 text-center font-bold text-[#1e6f4e]">
                            {actor.skill}
                          </td>
                          <td className="px-4 py-3 text-center text-[#4f5752]">{actor.wins}</td>
                          <td className="px-4 py-3 text-right">
                            {actor.suspensionWeeks > 0 ? (
                              <span className="rounded bg-[#8b2635] px-2 py-0.5 text-[10px] font-bold text-white">
                                SUSP {actor.suspensionWeeks}W
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-[#1e6f4e]">ELIGIBLE</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent MountSwitchEvent Log */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5 text-[#c59b27]" />
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Recent Mount-Switch Log ({mountSwitches.length})
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Records automatic first-call moves, suspension replacements, vet rebooks, and agent buyouts.
                  </p>
                </div>
              </div>
              {mountSwitches.length === 0 ? (
                <p className="p-6 text-center font-mono text-xs text-[#9aa7b0]">
                  No mount switches recorded yet. Suspensions and first-call conflicts populate this ledger automatically.
                </p>
              ) : (
                <div className="divide-y divide-[#36454e]">
                  {mountSwitches.slice(0, 25).map((ev) => {
                    const race = racesById.get(ev.raceId);
                    const horse = horsesById.get(ev.horseId);
                    const outActor = humansById.get(ev.outgoingActorId);
                    const inActor = humansById.get(ev.incomingActorId);
                    return (
                      <div
                        key={ev.id}
                        className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 font-mono text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[#ddb74b] font-bold">W{ev.week}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${
                                SWITCH_REASON_STYLE[ev.reason] ?? ''
                              }`}
                            >
                              {MOUNT_SWITCH_REASON_LABELS[ev.reason]}
                            </span>
                            <span className="font-sans font-bold text-[#f8f5ee]">
                              {horse?.name ?? ev.horseId}
                            </span>
                            <span className="text-[#9aa7b0]">
                              · {race?.name ?? ev.raceId}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#c7d2d9]">
                            {outActor?.name ?? ev.outgoingActorId} &rarr;{' '}
                            <strong className="text-[#7ad9a8]">
                              {inActor?.name ?? ev.incomingActorId}
                            </strong>
                          </p>
                        </div>
                        {ev.buyoutFeePaid > 0 && (
                          <span className="font-bold text-[#ddb74b] shrink-0">
                            Buyout: {formatUsd(ev.buyoutFeePaid)}
                          </span>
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

export default PrepAndAgentsView;
