/**
 * Turf & Track Commissioner — On-Track Hospitality, Sponsors & Anti-Doping Lab View
 * Two-tab Heritage Turf Club & Stewards' Stand workspace:
 *   1. Hospitality & Sponsors — per-venue tier capacity bars, ticket price & suite
 *      upgrade controls, weather-adjusted attendance readout, and MarqueeSponsorDeal cards.
 *   2. Anti-Doping Lab — biological passport risk table with monospace anomalyZScore
 *      values, barn raid intensity control, targeted barn/hair test dispatch, and
 *      chain-of-custody A/B split-sample queue.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FlaskConical,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  calculateRaceHospitalitySnapshot,
  COLLECTION_TYPE_LABELS,
  HOSPITALITY_TIER_LABELS,
  HOSPITALITY_TIERS,
  SPONSOR_SECTOR_LABELS,
} from '../engine/hospitalityAntiDopingEngine';
import type {
  PassportRiskBand,
  SponsorDealStatus,
} from '../types/hospitalityAndAntiDoping';

type HospitalityLabTab = 'HOSPITALITY' | 'ANTI_DOPING_LAB';

const SPONSOR_STATUS_STYLE: Record<SponsorDealStatus, string> = {
  ACTIVE: 'border-[#c59b27] bg-[#362b0f] text-[#f0ce6e]',
  BONUS_EARNED: 'border-[#3d7a5b] bg-[#1a4331] text-[#89d6a5]',
  BREACHED_MORALITY_CLAUSE: 'border-[#b33949] bg-[#3b151a] text-[#f2a2ac]',
};

const RISK_BADGE_STYLE: Record<PassportRiskBand, string> = {
  NORMAL: 'border-[#3d7a5b] bg-[#1a4331] text-[#89d6a5]',
  ELEVATED_WATCH: 'border-[#c59b27] bg-[#362b0f] text-[#f0ce6e]',
  FLAGGED: 'border-[#b33949] bg-[#3b151a] text-[#f2a2ac]',
};

export const HospitalityAndLabView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    publicTrust,
    treasury,
    horses,
    humans,
    racecourses,
    schedule,
    exoticPools,
    weatherFronts,
    venueHospitality,
    marqueeSponsors,
    bioPassports,
    dopingSamples,
    barnRaidIntensity,
    updateVenueTicketPrice,
    upgradeVenueHospitality,
    setBarnRaidIntensity,
    dispatchTargetedSample,
    orderSplitBSample,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<HospitalityLabTab>('HOSPITALITY');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    racecourses[0]?.id ?? ''
  );
  const [passportFilter, setPassportFilter] = useState<'ALL' | 'RISK'>('RISK');
  const [toast, setToast] = useState<string | null>(null);

  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);
  const coursesById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);

  const activeProfile =
    venueHospitality.find((p) => p.racecourseId === selectedCourseId) ??
    venueHospitality[0] ??
    null;
  const activeCourse = activeProfile ? coursesById.get(activeProfile.racecourseId) ?? null : null;

  const previewRace = useMemo(() => {
    if (!activeCourse) return null;
    return (
      schedule.find((r) => r.racecourseId === activeCourse.id && r.week >= currentWeek) ??
      schedule.find((r) => r.racecourseId === activeCourse.id) ??
      schedule[0] ??
      null
    );
  }, [schedule, activeCourse, currentWeek]);

  const previewSnap = useMemo(() => {
    if (!activeProfile || !activeCourse || !previewRace) return null;
    return calculateRaceHospitalitySnapshot({
      race: previewRace,
      course: activeCourse,
      profile: activeProfile,
      week: currentWeek,
      exoticPools,
      weatherFronts,
      publicTrust,
    });
  }, [activeProfile, activeCourse, previewRace, currentWeek, exoticPools, weatherFronts, publicTrust]);

  const flaggedPassportsCount = bioPassports.filter((p) => p.riskBand === 'FLAGGED').length;
  const watchPassportsCount = bioPassports.filter((p) => p.riskBand === 'ELEVATED_WATCH').length;
  const openAdverseCount = dopingSamples.filter(
    (s) => s.aSampleResult === 'ADVERSE_ANALYTICAL' && s.bSampleStatus === 'NOT_REQUESTED'
  ).length;
  const activeSponsorFees = marqueeSponsors
    .filter((s) => s.status !== 'BREACHED_MORALITY_CLAUSE')
    .reduce((sum, s) => sum + s.titleFeeUsd, 0);

  const visiblePassports = useMemo(() => {
    const sorted = [...bioPassports].sort((a, b) => b.anomalyZScore - a.anomalyZScore);
    if (passportFilter === 'RISK') {
      const risky = sorted.filter((p) => p.riskBand !== 'NORMAL');
      return risky.length > 0 ? risky : sorted.slice(0, 10);
    }
    return sorted.slice(0, 24);
  }, [bioPassports, passportFilter]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleUpgrade = () => {
    if (!activeProfile) return;
    const res = upgradeVenueHospitality(activeProfile.racecourseId);
    if (res.ok) {
      notify('Hospitality suites expanded (+650 Turf Club / +220 Private Suites).');
    } else {
      notify(res.error ?? 'Upgrade could not be completed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1c201e]">
      {/* Heritage Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27] px-4 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#ddb74b]">
              Venue Operations &amp; Equine Testing · S{seasonYear} W{currentWeek}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
              Hospitality &amp; Anti-Doping Lab
            </h1>
            <p className="text-sm text-[#f8f5ee]/80 mt-1 max-w-2xl">
              Calibrate tiered ticket pricing, suite upgrades, and marquee race sponsorships while
              directing longitudinal biological passport raids and chain-of-custody B-sample rulings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs tabular-nums">
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Sponsor Book</p>
              <p className="font-bold text-lg text-[#f8f5ee]">
                {formatUsdCompact(activeSponsorFees)}
              </p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Flagged Passports</p>
              <p className={`font-bold text-lg ${flaggedPassportsCount > 0 ? 'text-[#f2a2ac]' : 'text-[#89d6a5]'}`}>
                {flaggedPassportsCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Pending Split B</p>
              <p className={`font-bold text-lg ${openAdverseCount > 0 ? 'text-[#f0ce6e]' : 'text-[#89d6a5]'}`}>
                {openAdverseCount}
              </p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Treasury</p>
              <p className="font-bold text-lg text-[#ddb74b]">{formatUsdCompact(treasury)}</p>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="max-w-7xl mx-auto mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('HOSPITALITY')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'HOSPITALITY'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <Ticket className="h-4 w-4" />
            Hospitality &amp; Sponsors ({marqueeSponsors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ANTI_DOPING_LAB')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'ANTI_DOPING_LAB'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            Anti-Doping Lab ({openAdverseCount} Adverse)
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
        {activeTab === 'HOSPITALITY' && (
          <div className="space-y-6">
            {/* Venue Selector + Weather-Adjusted Live Snapshot */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-4 shadow-sm space-y-2">
                <h2 className="font-serif text-lg font-bold text-[#0f291e] mb-2">
                  Licensed Venues ({venueHospitality.length})
                </h2>
                <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
                  {venueHospitality.map((prof) => {
                    const course = coursesById.get(prof.racecourseId);
                    const isSelected = activeProfile?.racecourseId === prof.racecourseId;
                    return (
                      <button
                        key={prof.racecourseId}
                        type="button"
                        onClick={() => setSelectedCourseId(prof.racecourseId)}
                        className={`w-full text-left rounded-xl border p-3 transition-colors ${
                          isSelected
                            ? 'border-[#c59b27] bg-[#f5ebd0]/70'
                            : 'border-[#e0d8c8] bg-[#f8f5ee] hover:bg-[#efe9dc]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-serif font-bold text-sm text-[#0f291e]">
                            {course?.name ?? prof.racecourseId}
                          </p>
                          <span className="font-mono text-[10px] font-bold text-[#8c6b14]">
                            Lvl {prof.hospitalityUpgradeLevel}/5
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-[#4f5752] tabular-nums mt-0.5">
                          Cap: {prof.totalCapacity.toLocaleString()} · Last Gate:{' '}
                          {prof.lastGateRevenueUsd > 0
                            ? formatUsdCompact(prof.lastGateRevenueUsd)
                            : '—'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeProfile && activeCourse && previewSnap && (
                <div className="lg:col-span-8 rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-lg">
                  <div className="bg-[#0f291e] px-5 py-4 border-b border-[#c59b27]/60 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                        {activeCourse.name} · Level {activeProfile.hospitalityUpgradeLevel}/5
                      </p>
                      <h2 className="font-serif text-xl font-bold text-[#f8f5ee]">
                        Tier Capacity, Pricing &amp; Weather-Adjusted Forecast
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={activeProfile.hospitalityUpgradeLevel >= 5}
                      onClick={handleUpgrade}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#c59b27] px-4 py-2 font-mono text-xs font-bold text-[#0f291e] disabled:opacity-40 hover:bg-[#ddb74b]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {activeProfile.hospitalityUpgradeLevel >= 5
                        ? 'Max Level'
                        : `Upgrade Suites (${formatUsdCompact(1_250_000 + (activeProfile.hospitalityUpgradeLevel + 1) * 450_000)})`}
                    </button>
                  </div>

                  <div className="p-5 space-y-5">
                    {/* Live Readout Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
                      <div className="rounded-xl border border-[#36454e] bg-[#141a1e] p-3">
                        <p className="text-[10px] text-[#9aa7b0] uppercase flex items-center gap-1">
                          <Users className="h-3 w-3 text-[#ddb74b]" />
                          Proj. Crowd
                        </p>
                        <p className="font-bold text-base text-[#f8f5ee] mt-0.5">
                          {previewSnap.totalAttendance.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#36454e] bg-[#141a1e] p-3">
                        <p className="text-[10px] text-[#9aa7b0] uppercase">Ticket + F&amp;B</p>
                        <p className="font-bold text-base text-[#89d6a5] mt-0.5">
                          {formatUsdCompact(previewSnap.totalHospitalityRevenueUsd)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#36454e] bg-[#141a1e] p-3">
                        <p className="text-[10px] text-[#9aa7b0] uppercase">Weather Drag</p>
                        <p className="font-bold text-sm text-[#f0ce6e] mt-0.5">
                          Open {(previewSnap.openAirWeatherMult * 100).toFixed(0)}% / Suite{' '}
                          {(previewSnap.coveredWeatherMult * 100).toFixed(0)}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#36454e] bg-[#141a1e] p-3">
                        <p className="text-[10px] text-[#9aa7b0] uppercase flex items-center gap-1">
                          <TrendingUp className="h-3 w-3 text-[#89d6a5]" />
                          Pick 6 Boost
                        </p>
                        <p className="font-bold text-base text-[#ddb74b] mt-0.5">
                          {previewSnap.pick6Boost.toFixed(2)}x
                        </p>
                      </div>
                    </div>

                    {/* Tier Bars & Price Sliders */}
                    <div className="space-y-3.5">
                      {HOSPITALITY_TIERS.map((tier) => {
                        const cap = activeProfile.tierCapacities[tier];
                        const guests = previewSnap.tierAttendance[tier];
                        const pct = cap > 0 ? Math.min(100, Math.round((guests / cap) * 100)) : 0;
                        const isCovered =
                          tier === 'TURF_CLUB_DINING' || tier === 'OWNERS_PRIVATE_SUITES';
                        const maxPrice =
                          tier === 'GENERAL_ADMISSION'
                            ? 120
                            : tier === 'GRANDSTAND_RESERVED'
                              ? 350
                              : tier === 'TURF_CLUB_DINING'
                                ? 900
                                : 2500;
                        const minPrice =
                          tier === 'GENERAL_ADMISSION'
                            ? 10
                            : tier === 'GRANDSTAND_RESERVED'
                              ? 30
                              : tier === 'TURF_CLUB_DINING'
                                ? 100
                                : 350;
                        return (
                          <div
                            key={tier}
                            className="rounded-xl border border-[#36454e] bg-[#141a1e] p-3.5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-serif text-sm font-bold text-[#f8f5ee]">
                                  {HOSPITALITY_TIER_LABELS[tier]}
                                </span>
                                {isCovered && (
                                  <span className="rounded-full bg-[#1a4331] px-2 py-0.5 font-mono text-[9px] font-bold text-[#89d6a5]">
                                    WEATHER-COVERED
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-xs text-[#ddb74b] tabular-nums">
                                {guests.toLocaleString()} / {cap.toLocaleString()} ({pct}%) · $
                                {activeProfile.avgTicketPriceUsd[tier].toLocaleString()}/ticket
                              </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-[#242f36] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#c59b27] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <input
                              type="range"
                              min={minPrice}
                              max={maxPrice}
                              step={tier === 'GENERAL_ADMISSION' ? 2 : 10}
                              value={activeProfile.avgTicketPriceUsd[tier]}
                              onChange={(e) =>
                                updateVenueTicketPrice(
                                  activeProfile.racecourseId,
                                  tier,
                                  Number(e.target.value)
                                )
                              }
                              aria-label={`${HOSPITALITY_TIER_LABELS[tier]} ticket price`}
                              className="w-full accent-[#c59b27] cursor-pointer"
                            />
                          </div>
                        );
                      })}
                    </div>
                    <p className="font-mono text-[10px] text-[#9aa7b0]">
                      Benchmark Card: {previewRace?.name ?? 'Flagship Meeting'} (Week{' '}
                      {previewRace?.week ?? currentWeek})
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Marquee Sponsor Deal Cards */}
            <section className="space-y-3">
              <h2 className="font-serif text-xl font-bold text-[#0f291e] flex items-center gap-2">
                <Award className="h-5 w-5 text-[#c59b27]" />
                Marquee Sponsor Contracts ({marqueeSponsors.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {marqueeSponsors.map((deal) => {
                  const race = racesById.get(deal.sponsoredRaceId);
                  return (
                    <div
                      key={deal.id}
                      className="rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-4 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[10px] uppercase font-bold text-[#8c6b14]">
                            {SPONSOR_SECTOR_LABELS[deal.sector]}
                          </p>
                          <h3 className="font-serif text-lg font-bold text-[#0f291e]">
                            {deal.brandName}
                          </h3>
                        </div>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${SPONSOR_STATUS_STYLE[deal.status]}`}
                        >
                          {deal.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="text-xs text-[#4f5752]">
                        Title Partner:{' '}
                        <span className="font-bold text-[#0f291e]">
                          {race?.name ?? deal.sponsoredRaceId}
                        </span>{' '}
                        (W{race?.week ?? '—'})
                      </p>
                      <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums rounded-xl bg-[#f8f5ee] border border-[#e0d8c8] p-3">
                        <div>
                          <p className="text-[9px] text-[#6a726c] uppercase">Title Fee</p>
                          <p className="font-bold text-[#0f291e]">
                            {formatUsdCompact(deal.titleFeeUsd)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] text-[#6a726c] uppercase">Activation Bonus</p>
                          <p className="font-bold text-[#2d6a4f]">
                            +{formatUsdCompact(deal.activationBonusUsd)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] text-[#6a726c] uppercase">Min Crowd</p>
                          <p className="font-bold text-[#0f291e]">
                            {deal.minAttendanceTarget.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-[9px] text-[#6a726c] uppercase">Min Integrity</p>
                          <p className="font-bold text-[#0f291e]">{deal.minIntegrityScore}/100</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'ANTI_DOPING_LAB' && (
          <div className="space-y-6">
            {/* Random Barn-Raid Intensity Control */}
            <section className="rounded-2xl border-2 border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-5 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddb74b]">
                  Out-of-Competition Testing Mandate
                </p>
                <h2 className="font-serif text-xl font-bold mt-0.5">
                  Weekly Random Barn-Raid Intensity: {barnRaidIntensity} / 5 Horses
                </h2>
                <p className="text-xs text-[#f8f5ee]/80 mt-1">
                  Lab automatically prioritizes flagged biological passports and horses overdue for
                  testing ($14k per OOC sample). Watchlist: {watchPassportsCount} · Flagged:{' '}
                  {flaggedPassportsCount}.
                </p>
              </div>
              <div className="flex items-center gap-3 min-w-[240px]">
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={barnRaidIntensity}
                  onChange={(e) => setBarnRaidIntensity(Number(e.target.value))}
                  aria-label="Weekly barn raid intensity"
                  className="w-full accent-[#c59b27] cursor-pointer"
                />
                <span className="font-mono text-lg font-bold text-[#ddb74b] tabular-nums w-8 text-center">
                  {barnRaidIntensity}
                </span>
              </div>
            </section>

            {/* Biological Passport Risk Table */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#f8f5ee] flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#c59b27]" />
                  Equine Biological Passports ({bioPassports.length})
                </h2>
                <div className="flex gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPassportFilter('RISK')}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      passportFilter === 'RISK'
                        ? 'bg-[#c59b27] text-[#0f291e]'
                        : 'bg-[#141a1e] text-[#9aa7b0]'
                    }`}
                  >
                    Flagged / Watchlist
                  </button>
                  <button
                    type="button"
                    onClick={() => setPassportFilter('ALL')}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      passportFilter === 'ALL'
                        ? 'bg-[#c59b27] text-[#0f291e]'
                        : 'bg-[#141a1e] text-[#9aa7b0]'
                    }`}
                  >
                    Top 24 Passports
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead className="bg-[#141a1e] text-[#9aa7b0] uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Horse</th>
                      <th className="px-4 py-2.5">Risk Band</th>
                      <th className="px-4 py-2.5">Z-Score</th>
                      <th className="px-4 py-2.5">Hematocrit</th>
                      <th className="px-4 py-2.5">Cortisol</th>
                      <th className="px-4 py-2.5">Last OOC</th>
                      <th className="px-4 py-2.5 text-right">Dispatch Collection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {visiblePassports.map((pp) => {
                      const horse = horsesById.get(pp.horseId);
                      return (
                        <tr key={pp.horseId}>
                          <td className="px-4 py-2.5 font-serif text-sm font-bold text-[#f8f5ee]">
                            {horse?.name ?? pp.horseId}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${RISK_BADGE_STYLE[pp.riskBand]}`}
                            >
                              {pp.riskBand.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td
                            className={`px-4 py-2.5 font-bold ${
                              pp.anomalyZScore >= 2.4
                                ? 'text-[#f2a2ac]'
                                : pp.anomalyZScore >= 1.45
                                  ? 'text-[#f0ce6e]'
                                  : 'text-[#89d6a5]'
                            }`}
                          >
                            {pp.anomalyZScore >= 0 ? '+' : ''}
                            {pp.anomalyZScore.toFixed(2)}σ
                          </td>
                          <td className="px-4 py-2.5">{pp.baselineHematocritPct.toFixed(1)}%</td>
                          <td className="px-4 py-2.5">{pp.baselineCortisolIndex.toFixed(1)}</td>
                          <td className="px-4 py-2.5 text-[#9aa7b0]">
                            {pp.lastOutOfCompWeek !== null ? `W${pp.lastOutOfCompWeek}` : 'Never'}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  dispatchTargetedSample(pp.horseId, 'OUT_OF_COMPETITION_BARN');
                                  notify(`Barn raid sample collected from ${horse?.name ?? pp.horseId}.`);
                                }}
                                className="rounded-lg bg-[#0f291e] border border-[#c59b27]/70 px-2.5 py-1 text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                              >
                                Barn Raid
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  dispatchTargetedSample(pp.horseId, 'HAIR_FOLLICLE_ARCHIVE');
                                  notify(`Hair follicle archive logged for ${horse?.name ?? pp.horseId}.`);
                                }}
                                className="rounded-lg border border-[#4b7c96] bg-[#172f3b] px-2.5 py-1 text-[10px] font-bold text-[#9ecbe0] hover:bg-[#204253]"
                              >
                                Hair Test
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

            {/* Chain-of-Custody A/B Split-Sample Queue */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-5 shadow-sm">
              <h2 className="font-serif text-xl font-bold text-[#0f291e] mb-3 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-[#8b2635]" />
                Chain-of-Custody A/B Split-Sample Queue ({dopingSamples.length})
              </h2>
              {dopingSamples.length === 0 ? (
                <p className="text-sm text-[#4f5752]">
                  No anti-doping samples collected yet. Dispatch a barn raid or hair follicle test
                  above, or advance a week to run scheduled random collections.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {dopingSamples.map((sample) => {
                    const horse = horsesById.get(sample.horseId);
                    const trainer = humansById.get(sample.trainerId);
                    const canOrderB =
                      sample.aSampleResult === 'ADVERSE_ANALYTICAL' &&
                      sample.bSampleStatus === 'NOT_REQUESTED';
                    return (
                      <div
                        key={sample.id}
                        className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 ${
                          sample.aSampleResult === 'ADVERSE_ANALYTICAL' &&
                          sample.bSampleStatus !== 'CLEARED_NEGATIVE'
                            ? 'border-[#b33949] bg-[#f7e4e7]/60'
                            : 'border-[#e0d8c8] bg-[#f8f5ee]'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold">
                            <span className="text-[#8c6b14]">{sample.chainOfCustodyCode}</span>
                            <span className="text-[#4f5752]">
                              W{sample.week} · {COLLECTION_TYPE_LABELS[sample.collectionType]}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 ${
                                sample.aSampleResult === 'ADVERSE_ANALYTICAL'
                                  ? 'bg-[#8b2635] text-[#f8f5ee]'
                                  : sample.aSampleResult === 'ATYPICAL_FINDING'
                                    ? 'bg-[#c59b27] text-[#0f291e]'
                                    : 'bg-[#1a4331] text-[#89d6a5]'
                              }`}
                            >
                              A: {sample.aSampleResult.replace(/_/g, ' ')}
                            </span>
                            {sample.bSampleStatus !== 'NOT_REQUESTED' && (
                              <span className="rounded-full border border-[#0f291e] bg-[#fffcf7] px-2 py-0.5 text-[#0f291e]">
                                B: {sample.bSampleStatus.replace(/_/g, ' ')}
                              </span>
                            )}
                            {sample.provisionalSuspensionActive && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#3b151a] px-2 py-0.5 text-[#f2a2ac]">
                                <AlertTriangle className="h-3 w-3" />
                                PROVISIONAL HOLD
                              </span>
                            )}
                          </div>
                          <p className="font-serif text-sm font-bold text-[#0f291e]">
                            {horse?.name ?? sample.horseId}{' '}
                            <span className="font-mono text-xs font-normal text-[#4f5752]">
                              · Trainer: {trainer?.name ?? sample.trainerId}
                            </span>
                          </p>
                          {sample.detectedSubstanceClass && (
                            <p className="font-mono text-[11px] text-[#8b2635]">
                              Detected: {sample.detectedSubstanceClass}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0">
                          {canOrderB ? (
                            <button
                              type="button"
                              onClick={() => {
                                orderSplitBSample(sample.id);
                                notify(`Split B-sample analysis executed for ${sample.chainOfCustodyCode}.`);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#8b2635] px-4 py-2 font-mono text-[11px] font-bold text-[#f8f5ee] hover:bg-[#a32e3f]"
                            >
                              <FlaskConical className="h-3.5 w-3.5" />
                              Order Split B-Sample Analysis
                            </button>
                          ) : sample.bSampleStatus === 'CLEARED_NEGATIVE' ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#2d6a4f]">
                              <CheckCircle2 className="h-4 w-4" />
                              Standing Restored
                            </span>
                          ) : sample.bSampleStatus === 'CONFIRMED_POSITIVE' ? (
                            <span className="font-mono text-[11px] font-bold text-[#8b2635]">
                              Integrity Case Opened
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#6a726c]">
                              Logged to Archive
                            </span>
                          )}
                        </div>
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

export default HospitalityAndLabView;
