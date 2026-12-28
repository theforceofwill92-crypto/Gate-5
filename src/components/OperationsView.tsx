/**
 * Turf & Track Commissioner — International Operations, Syndicates & Track/Vet Lab View
 * Three Heritage Turf Club tabs:
 *   1. Quarantine & Airlift (active shipments, 5x5 region matrix, protocol upgrades)
 *   2. Syndicate Boardroom (voting-power bars, fractional stakes, breakaway meters, demands)
 *   3. Track & Vet Lab (cushion depth, watering, penetrometer controls & vet clearance queue)
 */

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Droplets,
  Gauge,
  Globe,
  Plane,
  ShieldAlert,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  AGENDA_LABELS,
  computeTransitEstimate,
  getRouteSpec,
  PROTOCOL_TIER_SPECS,
  REGION_LABELS,
  REGION_SHORT,
  TRAVEL_REGIONS,
} from '../engine/operationsEngine';
import type {
  ShipmentProtocolTier,
  SyndicateActionType,
  TrackLabAdjustment,
  VetRulingType,
} from '../types/expansion';

type OperationsTab = 'QUARANTINE' | 'SYNDICATES' | 'TRACK_VET';

const STATUS_STYLE: Record<string, string> = {
  IN_TRANSIT: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  QUARANTINE: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/50',
  CLEARED: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40',
  HELD: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
  WATCHLIST: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/50',
  MANDATORY_SCRATCH: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/50',
};

export const OperationsView: React.FC = () => {
  const {
    currentWeek,
    treasury,
    horses,
    racecourses,
    schedule,
    shipments,
    syndicates,
    vetRecords,
    dispatchInternationalShipment,
    upgradeShipmentTier,
    performSyndicateAction,
    updateRacecourseTelemetry,
    applyTrackPrepPreset,
    ruleOnVetInspection,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<OperationsTab>('QUARANTINE');
  const [useCopay, setUseCopay] = useState<boolean>(true);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(racecourses[0]?.id ?? '');
  const [vetFilter, setVetFilter] = useState<'ACTIONABLE' | 'ALL'>('ACTIONABLE');

  // Airlift dispatch form state
  const activeHorses = useMemo(() => horses.filter((h) => !h.isRetired), [horses]);
  const upcomingRaces = useMemo(
    () =>
      [...schedule]
        .filter((r) => r.results.length === 0)
        .sort((a, b) => a.week - b.week),
    [schedule]
  );

  const [dispatchHorseId, setDispatchHorseId] = useState<string>(activeHorses[0]?.id ?? '');
  const [dispatchRaceId, setDispatchRaceId] = useState<string>(upcomingRaces[0]?.id ?? '');
  const [dispatchTier, setDispatchTier] = useState<ShipmentProtocolTier>('STANDARD');

  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const coursesById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);

  const selectedCourse =
    coursesById.get(selectedCourseId) ?? racecourses[0] ?? null;

  const dispatchHorse = horsesById.get(dispatchHorseId);
  const dispatchRace = racesById.get(dispatchRaceId);
  const dispatchDest =
    dispatchRace ? coursesById.get(dispatchRace.racecourseId)?.homeRegion ?? 'NORTH_AMERICA' : 'EUROPE';
  const dispatchEstimate = dispatchHorse
    ? computeTransitEstimate(dispatchHorse.currentRegion, dispatchDest, dispatchTier)
    : null;

  const heldCount = shipments.filter((s) => s.status === 'HELD').length;
  const activeAirCount = shipments.filter((s) => s.status !== 'CLEARED').length;
  const highRiskSyndicates = syndicates.filter((s) => s.breakawayRisk >= 50).length;
  const totalVotes = syndicates.reduce((sum, s) => sum + s.votingPower, 0) || 1;
  const scratchCount = vetRecords.filter((v) => v.status === 'MANDATORY_SCRATCH').length;
  const watchlistCount = vetRecords.filter((v) => v.status === 'WATCHLIST').length;

  const displayedVetRecords = useMemo(() => {
    const filtered =
      vetFilter === 'ACTIONABLE'
        ? vetRecords.filter((v) => v.status !== 'CLEARED')
        : vetRecords;
    return filtered.slice(0, 24);
  }, [vetRecords, vetFilter]);

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Globe className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Week {currentWeek} · Global Operations &amp; Biosecurity Directorate
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Operations Command Center
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1a4331]/70 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Treasury</span>
              <span className="font-bold text-[#ddb74b]">{formatUsdCompact(treasury)}</span>
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Airlifts</span>
              <span className="font-bold text-[#f8f5ee]">{activeAirCount}</span>
              {heldCount > 0 && (
                <span className="ml-1.5 text-[#f28c9b]">({heldCount} HELD)</span>
              )}
            </div>
            <div className="rounded-lg border border-[#f8f5ee]/20 bg-[#091b13]/60 px-3 py-1.5">
              <span className="text-[#f8f5ee]/70 mr-1.5">Vet Flags</span>
              <span className="font-bold text-[#f2c464]">{scratchCount + watchlistCount}</span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-2 overflow-x-auto pb-0">
          {(
            [
              { id: 'QUARANTINE', label: 'Quarantine & Airlift', icon: Plane, badge: activeAirCount },
              { id: 'SYNDICATES', label: 'Syndicate Boardroom', icon: Users, badge: highRiskSyndicates || undefined },
              { id: 'TRACK_VET', label: 'Track & Vet Lab', icon: Stethoscope, badge: scratchCount || undefined },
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
        {/* ── TAB 1: QUARANTINE & AIRLIFT ─────────────────────────────────────────── */}
        {activeTab === 'QUARANTINE' && (
          <div className="space-y-6">
            {/* Dispatch Form & Upgrade Co-Pay Bar */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                    International Airlift Desk
                  </p>
                  <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                    Dispatch Horse to Foreign Fixture
                  </h2>
                </div>
                <label className="inline-flex items-center gap-2 rounded-lg border border-[#d5ccba] bg-[#fffcf7] px-3 py-1.5 text-xs font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCopay}
                    onChange={(e) => setUseCopay(e.target.checked)}
                    className="accent-[#0f291e]"
                  />
                  <span>Use Syndicate Co-Pay on Upgrades</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#4f5752]">Runner</span>
                  <select
                    value={dispatchHorseId}
                    onChange={(e) => setDispatchHorseId(e.target.value)}
                    className="w-full rounded-xl border border-[#cfc5b2] bg-[#fffcf7] px-3 py-2 text-sm text-[#0f291e]"
                  >
                    {activeHorses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({REGION_SHORT[h.currentRegion]})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#4f5752]">Target Race</span>
                  <select
                    value={dispatchRaceId}
                    onChange={(e) => setDispatchRaceId(e.target.value)}
                    className="w-full rounded-xl border border-[#cfc5b2] bg-[#fffcf7] px-3 py-2 text-sm text-[#0f291e]"
                  >
                    {upcomingRaces.map((r) => {
                      const c = coursesById.get(r.racecourseId);
                      return (
                        <option key={r.id} value={r.id}>
                          W{r.week} · {r.name} ({c ? REGION_SHORT[c.homeRegion] : 'NA'})
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#4f5752]">Protocol Tier</span>
                  <select
                    value={dispatchTier}
                    onChange={(e) => setDispatchTier(e.target.value as ShipmentProtocolTier)}
                    className="w-full rounded-xl border border-[#cfc5b2] bg-[#fffcf7] px-3 py-2 text-sm text-[#0f291e]"
                  >
                    {(['STANDARD', 'BIOSECURE_EXPRESS', 'CHARTER_POD'] as ShipmentProtocolTier[]).map((t) => (
                      <option key={t} value={t}>
                        {PROTOCOL_TIER_SPECS[t].label} ({formatUsdCompact(PROTOCOL_TIER_SPECS[t].treasuryCostUsd)})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={!dispatchHorse || !dispatchRace || dispatchHorse.currentRegion === dispatchDest}
                    onClick={() => {
                      if (dispatchHorse && dispatchRace) {
                        dispatchInternationalShipment(dispatchHorse.id, dispatchRace.id, dispatchTier);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f291e] px-4 py-2.5 text-sm font-bold text-[#ddb74b] hover:bg-[#1a4331] disabled:opacity-40 transition-colors"
                  >
                    <Plane className="h-4 w-4" />
                    Book Airlift
                  </button>
                </div>
              </div>

              {dispatchEstimate && dispatchHorse && (
                <div className="rounded-xl bg-[#1b2328] text-[#e6ebf0] px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs">
                  <span className="text-[#ddb74b] font-bold">
                    {REGION_LABELS[dispatchEstimate.origin]} &rarr; {REGION_LABELS[dispatchEstimate.destination]}
                  </span>
                  {dispatchEstimate.origin === dispatchEstimate.destination ? (
                    <span className="text-[#7ad9a8]">Domestic entry — no quarantine required.</span>
                  ) : (
                    <>
                      <span>Transit: <strong>{dispatchEstimate.transitWeeks} wk</strong></span>
                      <span>Quarantine: <strong>{dispatchEstimate.quarantineDays}d</strong></span>
                      <span>Est. Fatigue: <strong className="text-[#f2c464]">{dispatchEstimate.shippingFatigue}%</strong></span>
                      <span>Hold Risk: <strong>{dispatchEstimate.holdRiskPct}%</strong></span>
                      <span>Fee: <strong className="text-[#7ad9a8]">{formatUsd(dispatchEstimate.treasuryCostUsd)}</strong></span>
                    </>
                  )}
                </div>
              )}
            </section>

            {/* Active Shipments List */}
            <section className="space-y-3">
              <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                Active Quarantine &amp; Transit Manifest ({shipments.length})
              </h2>
              {shipments.length === 0 ? (
                <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                  No active international shipments on the airlift manifest.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {shipments.map((shp) => {
                    const horse = horsesById.get(shp.horseId);
                    const race = racesById.get(shp.targetRaceId);
                    return (
                      <article
                        key={shp.id}
                        className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-serif text-lg font-bold text-[#0f291e]">
                                {horse?.name ?? shp.horseId}
                              </h3>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  STATUS_STYLE[shp.status] ?? ''
                                }`}
                              >
                                {shp.status.replace('_', ' ')}
                              </span>
                            </div>
                            <p className="font-mono text-xs text-[#4f5752] mt-0.5">
                              {REGION_LABELS[shp.origin]} &rarr; {REGION_LABELS[shp.destination]}
                              {race ? ` · ${race.name} (W${race.week})` : ''}
                            </p>
                          </div>
                          <span className="rounded-lg bg-[#0f291e] px-2.5 py-1 font-mono text-[10px] font-bold text-[#ddb74b] shrink-0">
                            {PROTOCOL_TIER_SPECS[shp.protocolTier].label}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">ETA Week</p>
                            <p className="font-bold text-[#0f291e]">Wk {shp.arrivalWeek}</p>
                          </div>
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">Quarantine</p>
                            <p className="font-bold text-[#0f291e]">{shp.quarantineDays} days</p>
                          </div>
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">Fatigue</p>
                            <p className={`font-bold ${shp.shippingFatigue >= 50 ? 'text-[#8b2635]' : 'text-[#1e6f4e]'}`}>
                              {shp.shippingFatigue}%
                            </p>
                          </div>
                        </div>

                        {/* Shipping Fatigue Meter */}
                        <div className="h-2 w-full rounded-full bg-[#e0d8c8] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              shp.shippingFatigue >= 55 ? 'bg-[#8b2635]' : shp.shippingFatigue >= 30 ? 'bg-[#c59b27]' : 'bg-[#1e6f4e]'
                            }`}
                            style={{ width: `${Math.min(100, shp.shippingFatigue)}%` }}
                          />
                        </div>

                        {shp.status !== 'CLEARED' && shp.protocolTier !== 'CHARTER_POD' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {shp.protocolTier === 'STANDARD' && (
                              <button
                                type="button"
                                onClick={() => upgradeShipmentTier(shp.id, 'BIOSECURE_EXPRESS', useCopay)}
                                className="rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-1.5 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#e8d6a3]"
                              >
                                Upgrade: Biosecure ({useCopay ? '$70k net' : '$145k'})
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => upgradeShipmentTier(shp.id, 'CHARTER_POD', useCopay)}
                              className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                            >
                              Charter Pod ({shp.status === 'HELD' ? 'Clear Hold' : 'Cut Fatigue'})
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 5x5 Global Region Transit Matrix */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    International Transit &amp; Quarantine Matrix
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Base Standard Carrier: Weeks / Quarantine Days / Fatigue %
                  </p>
                </div>
                <Globe className="h-5 w-5 text-[#c59b27]" />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="bg-[#253036] text-[#ddb74b]">
                      <th className="px-4 py-2.5">Origin \ Dest</th>
                      {TRAVEL_REGIONS.map((dest) => (
                        <th key={dest} className="px-4 py-2.5">{REGION_SHORT[dest]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {TRAVEL_REGIONS.map((origin) => (
                      <tr key={origin}>
                        <td className="px-4 py-2.5 font-bold text-[#f8f5ee]">{REGION_LABELS[origin]}</td>
                        {TRAVEL_REGIONS.map((dest) => {
                          const spec = getRouteSpec(origin, dest);
                          return (
                            <td key={dest} className="px-4 py-2.5 text-[#c7d2d9]">
                              {origin === dest ? (
                                <span className="text-[#697882]">Domestic</span>
                              ) : (
                                <span>
                                  {spec.transitWeeks}w · {spec.quarantineDays}d ·{' '}
                                  <strong className={spec.baseFatigue >= 65 ? 'text-[#f28c9b]' : 'text-[#f2c464]'}>
                                    {spec.baseFatigue}%
                                  </strong>
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* ── TAB 2: SYNDICATE BOARDROOM ──────────────────────────────────────────── */}
        {activeTab === 'SYNDICATES' && (
          <div className="space-y-6">
            {/* Voting-Power Stacked Bar */}
            <section className="rounded-2xl border border-[#c59b27]/70 bg-[#1b2328] text-[#f8f5ee] p-5 shadow-md space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#c59b27]" />
                  <h2 className="font-serif text-xl font-bold">Boardroom Voting-Power Balance</h2>
                </div>
                <span className="font-mono text-xs text-[#ddb74b]">
                  {totalVotes} Total Charter Votes · {highRiskSyndicates} Elevated Risk
                </span>
              </div>
              <div className="flex h-5 w-full overflow-hidden rounded-full border border-[#36454e]">
                {syndicates.map((syn, idx) => {
                  const colors = ['#c59b27', '#1e6f4e', '#2a6f97', '#8b2635', '#7c5d3b'];
                  const pct = (syn.votingPower / totalVotes) * 100;
                  return (
                    <div
                      key={syn.id}
                      style={{ width: `${pct}%`, backgroundColor: colors[idx % colors.length] }}
                      className="h-full transition-all"
                      title={`${syn.name}: ${syn.votingPower} votes`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-4 font-mono text-[11px] text-[#c7d2d9]">
                {syndicates.map((syn, idx) => {
                  const colors = ['#c59b27', '#1e6f4e', '#2a6f97', '#8b2635', '#7c5d3b'];
                  return (
                    <div key={syn.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: colors[idx % colors.length] }}
                      />
                      <span>{syn.name}</span>
                      <strong className="text-[#f8f5ee]">{syn.votingPower}v</strong>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Syndicate Faction Cards */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {syndicates.map((syn) => {
                const flagships = syn.flagshipHorseIds
                  .map((id) => horsesById.get(id)?.name)
                  .filter(Boolean)
                  .join(', ');
                return (
                  <article
                    key={syn.id}
                    className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full bg-[#0f291e] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#ddb74b]">
                            {AGENDA_LABELS[syn.agenda]}
                          </span>
                          <h3 className="font-serif text-xl font-bold text-[#0f291e] mt-1">
                            {syn.name}
                          </h3>
                          <p className="font-mono text-[11px] text-[#4f5752]">
                            {syn.votingPower} Charter Votes · {syn.fractionalSharesCount.toLocaleString()} Fractional Shares
                          </p>
                        </div>
                        {syn.breakawayRisk >= 50 && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#f7e4e7] border border-[#8b2635]/40 px-2 py-1 font-mono text-[10px] font-bold text-[#8b2635]">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            BREAKAWAY
                          </span>
                        )}
                      </div>

                      {flagships && (
                        <p className="text-xs text-[#4f5752]">
                          <strong className="text-[#0f291e]">Flagships:</strong> {flagships}
                        </p>
                      )}

                      {/* Satisfaction & Breakaway Meters */}
                      <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-[#4f5752]">Satisfaction</span>
                            <strong className="text-[#1e6f4e]">{syn.satisfaction}%</strong>
                          </div>
                          <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                            <div
                              className="h-full bg-[#1e6f4e] transition-all"
                              style={{ width: `${syn.satisfaction}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between mb-1">
                            <span className="text-[#4f5752]">Breakaway Risk</span>
                            <strong className={syn.breakawayRisk >= 50 ? 'text-[#8b2635]' : 'text-[#8c6b14]'}>
                              {syn.breakawayRisk}%
                            </strong>
                          </div>
                          <div className="h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                syn.breakawayRisk >= 50 ? 'bg-[#8b2635]' : 'bg-[#c59b27]'
                              }`}
                              style={{ width: `${syn.breakawayRisk}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {syn.activeDemand ? (
                        <div className="rounded-xl border border-[#c59b27]/60 bg-[#f5ebd0]/60 px-3 py-2 text-xs text-[#1c201e]">
                          <span className="font-mono text-[10px] font-bold uppercase text-[#8c6b14] block">
                            Active Lobbying Demand
                          </span>
                          {syn.activeDemand}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-[#1e6f4e]/30 bg-[#e4f0e9] px-3 py-2 text-xs text-[#1e6f4e] inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aligned with current charter directives.
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-[#e0d8c8]">
                      {(
                        [
                          { id: 'GRANT_PURSE_REBATE', label: 'Purse Rebate (-$325k)', cls: 'bg-[#0f291e] text-[#ddb74b]' },
                          { id: 'ISSUE_CHARTER_SEAT', label: 'Issue Charter Seat', cls: 'bg-[#f5ebd0] text-[#0f291e] border border-[#c59b27]' },
                          { id: 'ENFORCE_REGULATORY_FREEZE', label: 'Enforce Freeze', cls: 'bg-[#f7e4e7] text-[#8b2635] border border-[#8b2635]/40' },
                        ] as { id: SyndicateActionType; label: string; cls: string }[]
                      ).map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => performSyndicateAction(syn.id, act.id)}
                          className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold hover:opacity-90 transition-opacity ${act.cls}`}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          </div>
        )}

        {/* ── TAB 3: TRACK & VET LAB ──────────────────────────────────────────────── */}
        {activeTab === 'TRACK_VET' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Surface Telemetry Controls */}
            <section className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                      Physical Surface Telemetry
                    </p>
                    <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                      Track Lab &amp; Going Stick
                    </h2>
                  </div>
                  <Gauge className="h-5 w-5 text-[#c59b27]" />
                </div>

                <select
                  value={selectedCourse?.id ?? ''}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full rounded-xl border border-[#cfc5b2] bg-[#fffcf7] px-3 py-2 text-sm font-bold text-[#0f291e]"
                >
                  {racecourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.surface} · {c.currentGoing})
                    </option>
                  ))}
                </select>

                {selectedCourse && (
                  <>
                    <div className="rounded-xl bg-[#1b2328] text-[#f8f5ee] p-3.5 flex items-center justify-between">
                      <div>
                        <p className="font-mono text-[10px] text-[#9aa7b0]">
                          {selectedCourse.surface} · {REGION_LABELS[selectedCourse.homeRegion]}
                        </p>
                        <p className="font-serif text-lg font-bold">
                          Official Going: <span className="text-[#ddb74b]">{selectedCourse.currentGoing}</span>
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-[#9aa7b0]">
                        Inspected W{selectedCourse.telemetry.lastInspectedWeek}
                      </span>
                    </div>

                    <div className="space-y-3 font-mono text-xs">
                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Cushion Depth (Dirt/Synth)</span>
                          <strong className="text-[#0f291e]">
                            {selectedCourse.telemetry.cushionDepthInches.toFixed(1)} in
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={2.0}
                          max={5.0}
                          step={0.1}
                          value={selectedCourse.telemetry.cushionDepthInches}
                          onChange={(e) =>
                            updateRacecourseTelemetry(selectedCourse.id, {
                              cushionDepthInches: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#0f291e]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Moisture Saturation</span>
                          <strong className="text-[#1d4e89]">
                            {selectedCourse.telemetry.moisturePercent.toFixed(1)}%
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={5}
                          max={35}
                          step={0.5}
                          value={selectedCourse.telemetry.moisturePercent}
                          onChange={(e) =>
                            updateRacecourseTelemetry(selectedCourse.id, {
                              moisturePercent: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#1d4e89]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Penetrometer Reading</span>
                          <strong className="text-[#8c6b14]">
                            {selectedCourse.telemetry.penetrometerReading.toFixed(1)}
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={2.0}
                          max={6.0}
                          step={0.1}
                          value={selectedCourse.telemetry.penetrometerReading}
                          onChange={(e) =>
                            updateRacecourseTelemetry(selectedCourse.id, {
                              penetrometerReading: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#c59b27]"
                        />
                      </label>

                      <label className="block space-y-1">
                        <div className="flex justify-between">
                          <span>Compaction Index (Risk &ge; 65)</span>
                          <strong
                            className={
                              selectedCourse.telemetry.compactionIndex >= 65
                                ? 'text-[#8b2635]'
                                : 'text-[#1e6f4e]'
                            }
                          >
                            {selectedCourse.telemetry.compactionIndex} / 100
                          </strong>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={100}
                          step={1}
                          value={selectedCourse.telemetry.compactionIndex}
                          onChange={(e) =>
                            updateRacecourseTelemetry(selectedCourse.id, {
                              compactionIndex: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#8b2635]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#e0d8c8]">
                      {(
                        [
                          { id: 'HARROW_DEEP', label: 'Deep Harrow (-$55k)' },
                          { id: 'WATER_SURFACE', label: 'Water Surface (-$30k)' },
                          { id: 'AERATE_TURF', label: 'Aerate Turf (-$48k)' },
                          { id: 'COMPACT_ROLL', label: 'Roll & Firm (-$20k)' },
                        ] as { id: TrackLabAdjustment; label: string }[]
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyTrackPrepPreset(selectedCourse.id, preset.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f291e] px-3 py-2 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                        >
                          <Droplets className="h-3 w-3" />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Right: Pre-Race Vet Clearance Queue */}
            <section className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-[#8b2635]" />
                  <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                    Pre-Race Veterinary Clearance Queue
                  </h2>
                </div>
                <div className="inline-flex rounded-lg border border-[#cfc5b2] bg-[#f8f5ee] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVetFilter('ACTIONABLE')}
                    className={`rounded-md px-3 py-1 font-bold ${
                      vetFilter === 'ACTIONABLE' ? 'bg-[#0f291e] text-[#ddb74b]' : 'text-[#4f5752]'
                    }`}
                  >
                    Flagged ({scratchCount + watchlistCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVetFilter('ALL')}
                    className={`rounded-md px-3 py-1 font-bold ${
                      vetFilter === 'ALL' ? 'bg-[#0f291e] text-[#ddb74b]' : 'text-[#4f5752]'
                    }`}
                  >
                    All ({vetRecords.length})
                  </button>
                </div>
              </div>

              {displayedVetRecords.length === 0 ? (
                <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#4f5752]">
                  All graded entries currently pass veterinary biometric clearance.
                </div>
              ) : (
                <div className="space-y-3">
                  {displayedVetRecords.map((rec) => {
                    const horse = horsesById.get(rec.horseId);
                    const race = racesById.get(rec.raceId);
                    return (
                      <article
                        key={rec.id}
                        className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-serif text-lg font-bold text-[#0f291e]">
                                {horse?.name ?? rec.horseId}
                              </h3>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                  STATUS_STYLE[rec.status] ?? ''
                                }`}
                              >
                                {rec.status.replace('_', ' ')}
                              </span>
                              {rec.appealFiled && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#8b2635] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                  <AlertTriangle className="h-3 w-3" />
                                  APPEAL FILED
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-xs text-[#4f5752]">
                              W{rec.week} · {race?.name ?? rec.raceId}
                            </p>
                          </div>
                          {rec.fetlockHeatFlag && (
                            <span className="rounded-lg bg-[#f7e4e7] px-2 py-1 font-mono text-[10px] font-bold text-[#8b2635]">
                              FETLOCK HEAT
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">Asymmetry</p>
                            <p className={`font-bold ${rec.strideAsymmetry >= 65 ? 'text-[#8b2635]' : 'text-[#0f291e]'}`}>
                              {rec.strideAsymmetry} / 100
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">HR Recovery</p>
                            <p className="font-bold text-[#0f291e]">{rec.heartRecoveryBpm} bpm</p>
                          </div>
                          <div className="rounded-lg bg-[#fffcf7] border border-[#e0d8c8] p-2">
                            <p className="text-[10px] text-[#707873]">Soundness</p>
                            <p className="font-bold text-[#0f291e]">{horse?.stats.soundness ?? '—'}</p>
                          </div>
                        </div>

                        {rec.status !== 'CLEARED' && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {(
                              [
                                { id: 'UPHOLD_SCRATCH', label: 'Uphold Scratch (+Welfare)', cls: 'bg-[#1e6f4e] text-white' },
                                { id: 'INDEPENDENT_REEXAM', label: 'Re-Exam (-$65k)', cls: 'bg-[#f5ebd0] text-[#0f291e] border border-[#c59b27]' },
                                { id: 'OVERRIDE_WAIVER', label: 'Override Waiver (Risk)', cls: 'bg-[#f7e4e7] text-[#8b2635] border border-[#8b2635]/40' },
                              ] as { id: VetRulingType; label: string; cls: string }[]
                            ).map((act) => (
                              <button
                                key={act.id}
                                type="button"
                                onClick={() => ruleOnVetInspection(rec.id, act.id)}
                                className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold hover:opacity-90 ${act.cls}`}
                              >
                                {act.label}
                              </button>
                            ))}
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
      </main>
    </div>
  );
};

export default OperationsView;
