/**
 * Turf & Track Commissioner — Bloodstock Auction & Match-Race Promoter View
 * Heritage Turf Club & Stewards' Stand workspace featuring:
 *   1. Yearling Sales Ring: Filterable sales catalog, pedigree & vet scope badges,
 *      live multi-round syndicate bidding controls, hammer settlement, and bid ticker.
 *   2. Match-Race Promoter: Custom Head-to-Head Match, Weight-for-Age Showcase,
 *      and Regional Invitational builder with weight allowance previews, purse vs.
 *      sponsor subsidy budget bar, projected handle multiplier, and showcase cards.
 */

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Coins,
  Flag,
  Gavel,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  calculateSalesCommissionUsd,
  computeWeightAllowanceLbs,
  estimateMatchHandleMultiplier,
  LOT_STATUS_LABELS,
  MATCH_FORMAT_LABELS,
  MATCH_STATUS_LABELS,
  PEDIGREE_GRADE_LABELS,
  VET_SCOPE_LABELS,
} from '../engine/auctionPromoterEngine';
import { playAuctionHammer } from '../engine/soundEngine';
import type {
  AuctionLot,
  AuctionLotStatus,
  MatchEventFormat,
  PedigreeGrade,
  VetScopeStatus,
} from '../types/auctionAndPromoter';
import type { Discipline } from '../types/racing';

type SalesPromoterTab = 'SALES_RING' | 'PROMOTER';

export interface AuctionAndPromoterViewProps {
  onOpenRace?: (raceId: string) => void;
}

const DISCIPLINE_OPTIONS: { value: Discipline; label: string }[] = [
  { value: 'FLAT_TURF', label: 'Flat Turf' },
  { value: 'FLAT_DIRT', label: 'Flat Dirt' },
  { value: 'STEEPLECHASE', label: 'Steeplechase' },
  { value: 'HARNESS', label: 'Harness' },
  { value: 'QUARTER_HORSE', label: 'Quarter Horse' },
];

const PEDIGREE_BADGE_STYLE: Record<PedigreeGrade, string> = {
  'BLUE_HEN_A+': 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]',
  GRADED_A: 'bg-[#f5ebd0] text-[#5e460d] border-[#c59b27]/70',
  COMMERCIAL_B: 'bg-[#e9ecea] text-[#1f3b2e] border-[#9fb0a7]',
  VALUE_C: 'bg-[#f3f0e8] text-[#5e5a50] border-[#c8c2b3]',
};

const VET_BADGE_STYLE: Record<VetScopeStatus, string> = {
  CLEAN: 'bg-emerald-950/10 text-emerald-900 border-emerald-700/40',
  MINOR_NOTE: 'bg-amber-950/10 text-amber-900 border-amber-700/40',
  RESERVE_FLAG: 'bg-rose-950/10 text-rose-900 border-rose-700/40',
};

const LOT_STATUS_STYLE: Record<AuctionLotStatus, string> = {
  UPCOMING: 'bg-[#efeadd] text-[#4c4637] border-[#cfc6b0]',
  IN_RING: 'bg-[#0f291e] text-[#f8f5ee] border-[#c59b27]',
  SOLD: 'bg-emerald-900 text-emerald-50 border-emerald-600',
  RNA_PASSED: 'bg-stone-700 text-stone-100 border-stone-500',
};

const NICK_STYLE: Record<'GOLD_NICK' | 'SOLID_CROSS' | 'OUTCROSS', { label: string; cls: string }> = {
  GOLD_NICK: {
    label: 'GOLD NICK',
    cls: 'bg-[#c59b27] text-[#0f291e] border-[#ddb74b]',
  },
  SOLID_CROSS: {
    label: 'SOLID CROSS',
    cls: 'bg-[#e4f0e9] text-[#1e6f4e] border-[#1e6f4e]/40',
  },
  OUTCROSS: {
    label: 'OUTCROSS',
    cls: 'bg-[#efeadd] text-[#5e5a50] border-[#cfc6b0]',
  },
};

function gradeChipCls(grade: string): string {
  if (grade === 'S') return 'bg-[#c59b27] text-[#0f291e]';
  if (grade === 'A') return 'bg-[#1e6f4e] text-[#f8f5ee]';
  if (grade === 'B' || grade === 'C') return 'bg-[#ede8dc] text-[#0f291e]';
  return 'bg-[#f2e2e0] text-[#7a3931]';
}

function getFormatBounds(format: MatchEventFormat): { min: number; max: number; helper: string } {
  if (format === 'HEAD_TO_HEAD_MATCH') {
    return { min: 2, max: 2, helper: 'Select exactly 2 active runners.' };
  }
  if (format === 'WEIGHT_FOR_AGE_SHOWCASE') {
    return { min: 4, max: 8, helper: 'Select 4 to 8 active runners.' };
  }
  return { min: 4, max: 10, helper: 'Select 4 to 10 active runners.' };
}

export const AuctionAndPromoterView: React.FC<AuctionAndPromoterViewProps> = ({
  onOpenRace,
}) => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    horses,
    racecourses,
    syndicates,
    auctionLots,
    auctionBids,
    customMatchEvents,
    generateSalesCatalog,
    advanceAuctionBiddingRound,
    hammerLot,
    announceCustomMatchEvent,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<SalesPromoterTab>('SALES_RING');

  // --- Sales Ring Filters & Selection ---
  const [gradeFilter, setGradeFilter] = useState<'ALL' | PedigreeGrade>('ALL');
  const [vetFilter, setVetFilter] = useState<'ALL' | VetScopeStatus>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AuctionLotStatus>('ALL');
  const [discFilter, setDiscFilter] = useState<'ALL' | Discipline>('ALL');
  const [selectedLotId, setSelectedLotId] = useState<string | null>(null);
  const [salesToast, setSalesToast] = useState<string | null>(null);

  // --- Match-Race Promoter Builder State ---
  const defaultCourse = racecourses[0];
  const [matchTitle, setMatchTitle] = useState('Autumn Turf Champions Clash');
  const [matchFormat, setMatchFormat] = useState<MatchEventFormat>('HEAD_TO_HEAD_MATCH');
  const [matchCourseId, setMatchCourseId] = useState<string>(defaultCourse?.id ?? '');
  const [matchDiscipline, setMatchDiscipline] = useState<Discipline>(
    defaultCourse?.discipline ?? 'FLAT_TURF'
  );
  const [matchDistance, setMatchDistance] = useState<number>(10);
  const [matchWeek, setMatchWeek] = useState<number>(Math.min(48, currentWeek + 2));
  const [guaranteedPurseUsd, setGuaranteedPurseUsd] = useState<number>(1_500_000);
  const [sponsorSubsidyUsd, setSponsorSubsidyUsd] = useState<number>(600_000);
  const [runnerSearch, setRunnerSearch] = useState('');
  const [runnerDiscFilter, setRunnerDiscFilter] = useState<'ALL' | Discipline>('ALL');
  const [invitedHorseIds, setInvitedHorseIds] = useState<string[]>([]);
  const [promoterNotice, setPromoterNotice] = useState<{
    kind: 'error' | 'ok';
    message: string;
  } | null>(null);

  const syndicatesById = useMemo(
    () => new Map(syndicates.map((s) => [s.id, s])),
    [syndicates]
  );
  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const coursesById = useMemo(
    () => new Map(racecourses.map((c) => [c.id, c])),
    [racecourses]
  );
  const lotsById = useMemo(
    () => new Map(auctionLots.map((l) => [l.id, l])),
    [auctionLots]
  );

  // --- Derived Sales Metrics ---
  const salesMetrics = useMemo(() => {
    const sold = auctionLots.filter((l) => l.status === 'SOLD');
    const rna = auctionLots.filter((l) => l.status === 'RNA_PASSED');
    const active = auctionLots.filter((l) => l.status === 'IN_RING' || l.status === 'UPCOMING');
    const grossVolume = sold.reduce((sum, l) => sum + l.currentBidUsd, 0);
    const commission = calculateSalesCommissionUsd(auctionLots);
    return { sold: sold.length, rna: rna.length, active: active.length, grossVolume, commission };
  }, [auctionLots]);

  const filteredLots = useMemo(() => {
    return auctionLots.filter((lot) => {
      if (gradeFilter !== 'ALL' && lot.pedigreeGrade !== gradeFilter) return false;
      if (vetFilter !== 'ALL' && lot.vetScopeStatus !== vetFilter) return false;
      if (statusFilter !== 'ALL' && lot.status !== statusFilter) return false;
      if (discFilter !== 'ALL' && lot.discipline !== discFilter) return false;
      return true;
    });
  }, [auctionLots, gradeFilter, vetFilter, statusFilter, discFilter]);

  const spotlightLot: AuctionLot | null = useMemo(() => {
    if (selectedLotId) {
      const explicit = auctionLots.find((l) => l.id === selectedLotId);
      if (explicit) return explicit;
    }
    return (
      auctionLots.find((l) => l.status === 'IN_RING') ??
      filteredLots[0] ??
      auctionLots[0] ??
      null
    );
  }, [auctionLots, filteredLots, selectedLotId]);

  const showSalesToast = (msg: string) => {
    setSalesToast(msg);
    window.setTimeout(() => setSalesToast(null), 2800);
  };

  // --- Derived Promoter Values ---
  const formatBounds = useMemo(() => getFormatBounds(matchFormat), [matchFormat]);
  const selectedCourse = coursesById.get(matchCourseId) ?? racecourses[0];

  const activeHorses = useMemo(
    () =>
      horses
        .filter((h) => !h.isRetired)
        .filter((h) => (runnerDiscFilter === 'ALL' ? true : h.discipline === runnerDiscFilter))
        .filter((h) =>
          runnerSearch.trim() === ''
            ? true
            : `${h.name} ${h.sire} ${h.homeRegion}`
                .toLowerCase()
                .includes(runnerSearch.toLowerCase())
        )
        .sort((a, b) => b.stats.speed + b.stats.heart - (a.stats.speed + a.stats.heart)),
    [horses, runnerDiscFilter, runnerSearch]
  );

  const invitedHorses = useMemo(
    () =>
      invitedHorseIds
        .map((id) => horsesById.get(id))
        .filter((h): h is NonNullable<typeof h> => Boolean(h && !h.isRetired)),
    [invitedHorseIds, horsesById]
  );

  const previewAllowances = useMemo(
    () => computeWeightAllowanceLbs(invitedHorses),
    [invitedHorses]
  );

  const previewHandleMultiplier = useMemo(
    () => estimateMatchHandleMultiplier(invitedHorses, matchFormat),
    [invitedHorses, matchFormat]
  );

  const clampedSubsidy = Math.min(Math.max(0, sponsorSubsidyUsd), Math.max(0, guaranteedPurseUsd));
  const leagueOutlayUsd = Math.max(0, guaranteedPurseUsd - clampedSubsidy);
  const sponsorSharePct =
    guaranteedPurseUsd > 0 ? Math.round((clampedSubsidy / guaranteedPurseUsd) * 100) : 0;

  const toggleInvitedHorse = (horseId: string) => {
    setPromoterNotice(null);
    setInvitedHorseIds((prev) => {
      if (prev.includes(horseId)) return prev.filter((id) => id !== horseId);
      if (prev.length >= formatBounds.max) {
        return [...prev.slice(1), horseId];
      }
      return [...prev, horseId];
    });
  };

  const handleFormatChange = (next: MatchEventFormat) => {
    setMatchFormat(next);
    setPromoterNotice(null);
    const bounds = getFormatBounds(next);
    setInvitedHorseIds((prev) => prev.slice(0, bounds.max));
  };

  const handleAnnounceMatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) {
      setPromoterNotice({ kind: 'error', message: 'Select a valid racecourse first.' });
      return;
    }
    const result = announceCustomMatchEvent({
      title: matchTitle,
      scheduledWeek: matchWeek,
      racecourseId: selectedCourse.id,
      discipline: matchDiscipline,
      distanceFurlongs: matchDistance,
      format: matchFormat,
      invitedHorseIds,
      guaranteedPurseUsd,
      sponsorSubsidyUsd: clampedSubsidy,
    });
    if (!result.ok) {
      setPromoterNotice({
        kind: 'error',
        message: result.error ?? 'Could not schedule showcase event.',
      });
      return;
    }
    setPromoterNotice({
      kind: 'ok',
      message: `Announced "${matchTitle}" for Week ${matchWeek} and added to the Race Day calendar.`,
    });
    setInvitedHorseIds([]);
  };

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1a221e] pb-16">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddb74b]">
              Bloodstock Pavilion &amp; Special Events Desk · Season {seasonYear}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 flex items-center gap-2.5">
              <Gavel className="h-6 w-6 text-[#c59b27]" />
              Sales Ring &amp; Match-Race Promoter
            </h1>
            <p className="text-xs sm:text-sm text-[#f8f5ee]/75 mt-1 max-w-2xl">
              Conduct agenda-driven syndicate yearling auctions, collect 5% league sales
              commissions, and promote bespoke Head-to-Head or Weight-for-Age showcases.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-[#091b13] p-1.5 rounded-xl border border-[#c59b27]/40">
            <button
              type="button"
              onClick={() => setActiveTab('SALES_RING')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'SALES_RING'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <Gavel className="h-3.5 w-3.5" />
              Yearling Sales Ring
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PROMOTER')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'PROMOTER'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Match-Race Promoter
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {activeTab === 'SALES_RING' ? (
          <>
            {/* Sales KPI Telemetry Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Active / Cataloged
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {salesMetrics.active}{' '}
                  <span className="text-sm font-normal text-[#9aa7b0]">/ {auctionLots.length}</span>
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  {salesMetrics.rna} RNA passed
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Lots Knocked Down
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300 mt-1">
                  {salesMetrics.sold}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Direct to 2YO racing crop
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Gross Hammer Volume
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#f8f5ee] mt-1">
                  {formatUsdCompact(salesMetrics.grossVolume)}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  {formatUsd(salesMetrics.grossVolume)}
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                  5% Sales Commission
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {formatUsdCompact(salesMetrics.commission)}
                </p>
                <p className="font-mono text-[11px] text-[#f8f5ee]/70 mt-0.5">
                  Treasury: {formatUsdCompact(treasury)}
                </p>
              </div>
            </section>

            {/* Filters + Catalog Controls */}
            <section className="rounded-xl border border-[#d6ccb4] bg-[#fdfbf6] p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by pedigree grade"
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value as 'ALL' | PedigreeGrade)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Pedigrees</option>
                  {(Object.keys(PEDIGREE_GRADE_LABELS) as PedigreeGrade[]).map((g) => (
                    <option key={g} value={g}>
                      {PEDIGREE_GRADE_LABELS[g]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by vet scope status"
                  value={vetFilter}
                  onChange={(e) => setVetFilter(e.target.value as 'ALL' | VetScopeStatus)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Vet Scopes</option>
                  {(Object.keys(VET_SCOPE_LABELS) as VetScopeStatus[]).map((v) => (
                    <option key={v} value={v}>
                      {VET_SCOPE_LABELS[v]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by lot status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AuctionLotStatus)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Statuses</option>
                  {(Object.keys(LOT_STATUS_LABELS) as AuctionLotStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {LOT_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by discipline"
                  value={discFilter}
                  onChange={(e) => setDiscFilter(e.target.value as 'ALL' | Discipline)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Disciplines</option>
                  {DISCIPLINE_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                {salesToast && (
                  <span className="font-mono text-xs text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1">
                    {salesToast}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    generateSalesCatalog(8);
                    showSalesToast('Issued 8 fresh yearling lots.');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f291e] hover:bg-[#173c2c] text-[#f8f5ee] border border-[#c59b27] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#ddb74b]" />
                  Issue New Catalog
                </button>
              </div>
            </section>

            {/* Main Sales Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Catalog Table */}
              <section className="lg:col-span-8 rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] shadow-sm overflow-hidden">
                <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                  <h2 className="font-serif text-base font-bold">
                    Sales Catalog ({filteredLots.length} lots)
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                    Click row to spotlight
                  </span>
                </div>

                {filteredLots.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#5e5a50]">
                    No lots match the active filters. Adjust filters or issue a new catalog.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#f1ecdf] border-b border-[#d6ccb4] font-mono text-[10px] uppercase tracking-wider text-[#524c3e]">
                          <th className="px-3 py-2.5">Lot &amp; Lineage</th>
                          <th className="px-3 py-2.5">Pedigree / Scope</th>
                          <th className="px-3 py-2.5 text-right">Conf.</th>
                          <th className="px-3 py-2.5 text-right">Reserve</th>
                          <th className="px-3 py-2.5 text-right">Current / Hammer</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5 text-right">Ring Controls</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#e6dfd0] text-xs">
                        {filteredLots.map((lot) => {
                          const isSelected = spotlightLot?.id === lot.id;
                          const isClosed = lot.status === 'SOLD' || lot.status === 'RNA_PASSED';
                          const bidderName = lot.highBidderSyndicateId
                            ? syndicatesById.get(lot.highBidderSyndicateId)?.name ??
                              lot.highBidderSyndicateId
                            : '—';
                          return (
                            <tr
                              key={lot.id}
                              onClick={() => setSelectedLotId(lot.id)}
                              className={`cursor-pointer transition ${
                                isSelected ? 'bg-[#f4ebd3]/70' : 'hover:bg-[#f7f2e6]'
                              }`}
                            >
                              <td className="px-3 py-2.5">
                                <p className="font-serif font-bold text-sm text-[#0f291e]">
                                  {lot.horseName}
                                </p>
                                <p className="text-[11px] text-[#5e5a50]">
                                  {lot.sex} · {lot.sireName} × {lot.damName}
                                </p>
                                <p className="font-mono text-[10px] text-[#7a7364]">
                                  {lot.discipline.replace('_', ' ')} · {lot.homeRegion.replace('_', ' ')}
                                </p>
                                {lot.projectedAptitudes && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[9px]">
                                    <span className={`rounded px-1.5 py-0.5 font-bold ${gradeChipCls(lot.projectedAptitudes.surfaceGrades.TURF)}`}>
                                      TRF {lot.projectedAptitudes.surfaceGrades.TURF}
                                    </span>
                                    <span className={`rounded px-1.5 py-0.5 font-bold ${gradeChipCls(lot.projectedAptitudes.surfaceGrades.DIRT)}`}>
                                      DRT {lot.projectedAptitudes.surfaceGrades.DIRT}
                                    </span>
                                    <span className={`rounded px-1.5 py-0.5 font-bold ${gradeChipCls(lot.projectedAptitudes.distanceGrades.MILE)}`}>
                                      MIL {lot.projectedAptitudes.distanceGrades.MILE}
                                    </span>
                                    <span className={`rounded px-1.5 py-0.5 font-bold ${gradeChipCls(lot.projectedAptitudes.distanceGrades.INTERMEDIATE)}`}>
                                      INT {lot.projectedAptitudes.distanceGrades.INTERMEDIATE}
                                    </span>
                                  </div>
                                )}
                                {lot.inheritanceSummary && (
                                  <p className="font-mono text-[9px] text-[#8c6b14] mt-0.5">
                                    {lot.inheritanceSummary}
                                  </p>
                                )}
                              </td>
                              <td className="px-3 py-2.5 space-y-1">
                                <div>
                                  <span
                                    className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${PEDIGREE_BADGE_STYLE[lot.pedigreeGrade]}`}
                                  >
                                    {PEDIGREE_GRADE_LABELS[lot.pedigreeGrade]}
                                  </span>
                                </div>
                                <div>
                                  <span
                                    className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] ${VET_BADGE_STYLE[lot.vetScopeStatus]}`}
                                  >
                                    {VET_SCOPE_LABELS[lot.vetScopeStatus]}
                                  </span>
                                </div>
                                {lot.nickRating && (
                                  <div>
                                    <span
                                      className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${NICK_STYLE[lot.nickRating].cls}`}
                                    >
                                      {NICK_STYLE[lot.nickRating].label}
                                    </span>
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                <span className="font-bold text-[#0f291e]">
                                  {lot.conformationScore}
                                </span>
                                <span className="text-[10px] text-[#7a7364]">/100</span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#524c3e]">
                                {formatUsd(lot.reservePriceUsd)}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                                <p
                                  className={`font-bold ${
                                    lot.currentBidUsd >= lot.reservePriceUsd
                                      ? 'text-emerald-800'
                                      : 'text-[#0f291e]'
                                  }`}
                                >
                                  {lot.currentBidUsd > 0 ? formatUsd(lot.currentBidUsd) : 'No Bid'}
                                </p>
                                <p className="text-[10px] text-[#6d6657] truncate max-w-[140px] ml-auto">
                                  {bidderName} ({lot.bidCount})
                                </p>
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${LOT_STATUS_STYLE[lot.status]}`}
                                >
                                  {LOT_STATUS_LABELS[lot.status]}
                                </span>
                              </td>
                              <td
                                className="px-3 py-2.5 text-right whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {isClosed ? (
                                  <span className="font-mono text-[10px] text-[#7a7364]">
                                    Closed
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        advanceAuctionBiddingRound(lot.id);
                                        setSelectedLotId(lot.id);
                                      }}
                                      className="rounded-md bg-[#f5ebd0] hover:bg-[#e8d5a2] border border-[#c59b27] px-2 py-1 font-mono text-[10px] font-bold text-[#0f291e]"
                                    >
                                      + Bid Round
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        hammerLot(lot.id);
                                        playAuctionHammer();
                                        setSelectedLotId(lot.id);
                                        showSalesToast(`Hammer dropped on ${lot.horseName}.`);
                                      }}
                                      className="rounded-md bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] px-2 py-1 font-mono text-[10px] font-bold text-[#ddb74b]"
                                    >
                                      Hammer
                                    </button>
                                  </div>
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

              {/* Right Column: Spotlight + Bid Ticker */}
              <aside className="lg:col-span-4 space-y-4">
                {spotlightLot && (
                  <div className="rounded-2xl border-2 border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-5 shadow-md space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddb74b]">
                          Ring Spotlight
                        </p>
                        <h3 className="font-serif text-xl font-bold mt-0.5">
                          {spotlightLot.horseName}
                        </h3>
                        <p className="text-xs text-[#f8f5ee]/75">
                          {spotlightLot.sireName} × {spotlightLot.damName} ({spotlightLot.sex})
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${LOT_STATUS_STYLE[spotlightLot.status]}`}
                      >
                        {LOT_STATUS_LABELS[spotlightLot.status]}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 font-mono text-xs bg-[#091b13] border border-[#c59b27]/30 rounded-xl p-3">
                      <div>
                        <p className="text-[10px] text-[#9aa7b0]">Reserve</p>
                        <p className="font-bold tabular-nums text-[#f8f5ee]">
                          {formatUsd(spotlightLot.reservePriceUsd)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[#9aa7b0]">High Bid</p>
                        <p
                          className={`font-bold tabular-nums ${
                            spotlightLot.currentBidUsd >= spotlightLot.reservePriceUsd
                              ? 'text-emerald-300'
                              : 'text-[#ddb74b]'
                          }`}
                        >
                          {spotlightLot.currentBidUsd > 0
                            ? formatUsd(spotlightLot.currentBidUsd)
                            : 'Open'}
                        </p>
                      </div>
                    </div>

                    {/* Reserve Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#f8f5ee]/75 mb-1">
                        <span>Reserve Clearance</span>
                        <span>
                          {spotlightLot.reservePriceUsd > 0
                            ? `${Math.min(
                                150,
                                Math.round(
                                  (spotlightLot.currentBidUsd / spotlightLot.reservePriceUsd) * 100
                                )
                              )}%`
                            : '0%'}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#091b13] overflow-hidden border border-[#c59b27]/30">
                        <div
                          className={`h-full transition-all duration-300 ${
                            spotlightLot.currentBidUsd >= spotlightLot.reservePriceUsd
                              ? 'bg-emerald-400'
                              : 'bg-[#c59b27]'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              spotlightLot.reservePriceUsd > 0
                                ? Math.round(
                                    (spotlightLot.currentBidUsd / spotlightLot.reservePriceUsd) *
                                      100
                                  )
                                : 0
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono text-[#f8f5ee]/80">
                      <span>Conformation: {spotlightLot.conformationScore}/100</span>
                      <span>{VET_SCOPE_LABELS[spotlightLot.vetScopeStatus]}</span>
                    </div>

                    {spotlightLot.projectedAptitudes && (
                      <div className="rounded-xl border border-[#c59b27]/35 bg-[#091b13] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[9px] uppercase tracking-widest text-[#ddb74b]">
                            Projected Aptitudes (S–G)
                          </span>
                          {spotlightLot.nickRating && (
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${NICK_STYLE[spotlightLot.nickRating].cls}`}
                            >
                              {NICK_STYLE[spotlightLot.nickRating].label}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-1 font-mono text-[10px] text-center">
                          <span className={`rounded py-1 font-bold ${gradeChipCls(spotlightLot.projectedAptitudes.surfaceGrades.TURF)}`}>
                            TRF {spotlightLot.projectedAptitudes.surfaceGrades.TURF}
                          </span>
                          <span className={`rounded py-1 font-bold ${gradeChipCls(spotlightLot.projectedAptitudes.surfaceGrades.DIRT)}`}>
                            DRT {spotlightLot.projectedAptitudes.surfaceGrades.DIRT}
                          </span>
                          <span className={`rounded py-1 font-bold ${gradeChipCls(spotlightLot.projectedAptitudes.distanceGrades.SPRINT)}`}>
                            SPR {spotlightLot.projectedAptitudes.distanceGrades.SPRINT}
                          </span>
                          <span className={`rounded py-1 font-bold ${gradeChipCls(spotlightLot.projectedAptitudes.distanceGrades.LONG)}`}>
                            LNG {spotlightLot.projectedAptitudes.distanceGrades.LONG}
                          </span>
                        </div>
                        {spotlightLot.inheritanceSummary && (
                          <p className="font-mono text-[10px] text-[#ddb74b]/90 text-center">
                            {spotlightLot.inheritanceSummary}
                          </p>
                        )}
                      </div>
                    )}

                    {spotlightLot.status !== 'SOLD' && spotlightLot.status !== 'RNA_PASSED' ? (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => advanceAuctionBiddingRound(spotlightLot.id)}
                          className="rounded-xl bg-[#f5ebd0] hover:bg-[#ebd8a4] text-[#0f291e] font-mono text-xs font-bold py-2.5 px-3 transition flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Run Bid Round
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            hammerLot(spotlightLot.id);
                            playAuctionHammer();
                            showSalesToast(`Hammer dropped on ${spotlightLot.horseName}.`);
                          }}
                          className="rounded-xl bg-[#c59b27] hover:bg-[#d8ad35] text-[#0f291e] font-mono text-xs font-bold py-2.5 px-3 transition flex items-center justify-center gap-1.5"
                        >
                          <Gavel className="h-3.5 w-3.5" />
                          Hammer Lot
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-[#c59b27]/40 bg-[#091b13] px-3 py-2 text-center font-mono text-xs text-[#ddb74b]">
                        {spotlightLot.status === 'SOLD'
                          ? `Sold to ${syndicatesById.get(spotlightLot.highBidderSyndicateId ?? '')?.name ?? 'Buyer'} · 5% Fee ${formatUsd(Math.round(spotlightLot.currentBidUsd * 0.05))}`
                          : 'Passed RNA — reserve price not met'}
                      </div>
                    )}
                  </div>
                )}

                {/* Syndicate Bid Ticker */}
                <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
                  <div className="px-4 py-3 border-b border-[#36454e] flex items-center justify-between">
                    <h3 className="font-serif text-sm font-bold text-[#f8f5ee] flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-[#ddb74b]" />
                      Syndicate Bid Ticker
                    </h3>
                    <span className="font-mono text-[10px] text-[#9aa7b0]">
                      {auctionBids.length} calls
                    </span>
                  </div>
                  <div className="max-h-[340px] overflow-y-auto divide-y divide-[#2d3b43]">
                    {auctionBids.length === 0 ? (
                      <p className="p-4 text-xs font-mono text-[#9aa7b0]">
                        No bids recorded yet. Run a bidding round to trigger agenda-driven syndicate
                        competition.
                      </p>
                    ) : (
                      auctionBids.slice(0, 32).map((bid) => {
                        const lotName = lotsById.get(bid.lotId)?.horseName ?? bid.lotId;
                        const synName = syndicatesById.get(bid.syndicateId)?.name ?? bid.syndicateId;
                        return (
                          <div
                            key={bid.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-serif text-xs font-bold text-[#f8f5ee] truncate">
                                {lotName}
                              </p>
                              <p className="font-mono text-[10px] text-[#9aa7b0] truncate">
                                {synName} · {bid.timestampLabel}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-bold tabular-nums text-[#ddb74b] shrink-0">
                              {formatUsd(bid.amountUsd)}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </>
        ) : (
          /* ===================== MATCH-RACE PROMOTER TAB ===================== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Builder Form */}
            <form
              onSubmit={handleAnnounceMatch}
              className="lg:col-span-7 rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                <h2 className="font-serif text-lg font-bold flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[#ddb74b]" />
                  Match-Race &amp; Showcase Builder
                </h2>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#ddb74b]">
                  Treasury: {formatUsdCompact(treasury)}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block sm:col-span-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                      Event Title
                    </span>
                    <input
                      type="text"
                      value={matchTitle}
                      onChange={(e) => setMatchTitle(e.target.value)}
                      placeholder="e.g., Sovereign vs. Monarch Match of the Century"
                      className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-sm font-serif text-[#0f291e]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                      Format
                    </span>
                    <select
                      value={matchFormat}
                      onChange={(e) => handleFormatChange(e.target.value as MatchEventFormat)}
                      className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-xs font-mono text-[#0f291e]"
                    >
                      {(Object.keys(MATCH_FORMAT_LABELS) as MatchEventFormat[]).map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {MATCH_FORMAT_LABELS[fmt]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                      Host Racecourse (Licensed)
                    </span>
                    <select
                      value={matchCourseId}
                      onChange={(e) => setMatchCourseId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-xs font-mono text-[#0f291e]"
                    >
                      {racecourses.map((c) => (
                        <option key={c.id} value={c.id} disabled={!c.isLicensed}>
                          {c.name} ({c.surface} · {c.homeRegion.replace('_', ' ')}
                          {c.isLicensed ? '' : ' · Unlicensed'})
                        </option>
                      ))}
                    </select>
                    {racecourses.some((c) => !c.isLicensed) && (
                      <p className="mt-1 font-mono text-[9.5px] text-[#8c6b14]">
                        License additional venues in Registry → Courses to host match races there.
                      </p>
                    )}
                  </label>

                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                      Discipline
                    </span>
                    <select
                      value={matchDiscipline}
                      onChange={(e) => setMatchDiscipline(e.target.value as Discipline)}
                      className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-xs font-mono text-[#0f291e]"
                    >
                      {DISCIPLINE_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                        Distance (f)
                      </span>
                      <input
                        type="number"
                        min={2}
                        max={24}
                        step={0.5}
                        value={matchDistance}
                        onChange={(e) => setMatchDistance(Math.max(2, Number(e.target.value) || 8))}
                        className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-xs font-mono tabular-nums text-[#0f291e]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#524c3e] font-bold">
                        Week (1–48)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={48}
                        value={matchWeek}
                        onChange={(e) =>
                          setMatchWeek(Math.max(1, Math.min(48, Math.round(Number(e.target.value) || 1))))
                        }
                        className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-2 text-xs font-mono tabular-nums text-[#0f291e]"
                      />
                    </label>
                  </div>
                </div>

                {/* Purse vs Sponsor Subsidy Budget Bar */}
                <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#9aa7b0]">
                        Guaranteed Purse (USD)
                      </span>
                      <input
                        type="number"
                        min={250000}
                        step={50000}
                        value={guaranteedPurseUsd}
                        onChange={(e) =>
                          setGuaranteedPurseUsd(Math.max(250_000, Number(e.target.value) || 250_000))
                        }
                        className="mt-1 w-full rounded-lg border border-[#3c4d57] bg-[#12181c] px-3 py-1.5 text-xs font-mono tabular-nums text-[#ddb74b]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#9aa7b0]">
                        Sponsor Subsidy (USD)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={guaranteedPurseUsd}
                        step={50000}
                        value={sponsorSubsidyUsd}
                        onChange={(e) =>
                          setSponsorSubsidyUsd(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="mt-1 w-full rounded-lg border border-[#3c4d57] bg-[#12181c] px-3 py-1.5 text-xs font-mono tabular-nums text-emerald-300"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between font-mono text-[11px] mb-1.5 gap-2">
                      <span className="text-emerald-300">
                        Sponsor: {formatUsd(clampedSubsidy)} ({sponsorSharePct}%)
                      </span>
                      <span className={leagueOutlayUsd > treasury ? 'text-rose-400 font-bold' : 'text-[#ddb74b]'}>
                        League Outlay: {formatUsd(leagueOutlayUsd)}
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-full bg-[#36454e] overflow-hidden flex">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${sponsorSharePct}%` }}
                      />
                      <div
                        className="h-full bg-[#c59b27] transition-all duration-300"
                        style={{ width: `${Math.max(0, 100 - sponsorSharePct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between font-mono text-xs pt-1 border-t border-[#36454e]">
                    <span className="text-[#9aa7b0]">Projected Handle Multiplier</span>
                    <span className="font-bold text-[#ddb74b] text-sm tabular-nums">
                      {previewHandleMultiplier.toFixed(2)}×
                    </span>
                  </div>
                </div>

                {/* Runner Entrant Selection */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-sm font-bold text-[#0f291e]">
                        Invited Runners ({invitedHorseIds.length} / {formatBounds.max})
                      </h3>
                      <p className="font-mono text-[10px] text-[#6d6657]">
                        {formatBounds.helper}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <Search className="h-3.5 w-3.5 text-[#7a7364] absolute left-2.5 top-2" />
                        <input
                          type="text"
                          value={runnerSearch}
                          onChange={(e) => setRunnerSearch(e.target.value)}
                          placeholder="Search runners..."
                          className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] pl-8 pr-2.5 py-1 text-xs font-mono text-[#0f291e] w-36 sm:w-44"
                        />
                      </div>
                      <select
                        aria-label="Filter entrants by discipline"
                        value={runnerDiscFilter}
                        onChange={(e) => setRunnerDiscFilter(e.target.value as 'ALL' | Discipline)}
                        className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-2 py-1 text-xs font-mono text-[#0f291e]"
                      >
                        <option value="ALL">All</option>
                        {DISCIPLINE_OPTIONS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-2.5 rounded-xl border border-[#d6ccb4] bg-[#f8f5ee]">
                    {activeHorses.slice(0, 36).map((horse) => {
                      const selected = invitedHorseIds.includes(horse.id);
                      const star = Math.round(horse.stats.speed * 0.55 + horse.stats.heart * 0.45);
                      return (
                        <button
                          key={horse.id}
                          type="button"
                          onClick={() => toggleInvitedHorse(horse.id)}
                          className={`rounded-full px-3 py-1 font-mono text-[11px] border transition flex items-center gap-1.5 ${
                            selected
                              ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27] font-bold'
                              : 'bg-[#fdfbf6] text-[#1a221e] border-[#c9bfa7] hover:border-[#0f291e]'
                          }`}
                        >
                          <span>{horse.name}</span>
                          <span className="opacity-70 text-[10px]">
                            {horse.age}{horse.sex[0]} · {star}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Weight Allowance Preview */}
                  {invitedHorses.length > 0 && (
                    <div className="rounded-xl border border-[#c59b27]/40 bg-[#f5ebd0]/55 p-3">
                      <p className="font-mono text-[10px] uppercase tracking-wider font-bold text-[#5e460d] mb-2">
                        Weight-for-Age &amp; Sex Allowance Preview
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {invitedHorses.map((horse) => (
                          <div
                            key={horse.id}
                            className="rounded-lg border border-[#c59b27]/50 bg-[#fdfbf6] px-2.5 py-1 flex items-center gap-2 text-xs"
                          >
                            <span className="font-serif font-bold text-[#0f291e]">
                              {horse.name}
                            </span>
                            <span className="font-mono font-bold tabular-nums text-[#5e460d]">
                              {previewAllowances[horse.id] ?? 126} lbs
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {promoterNotice && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs font-mono flex items-center gap-2 ${
                      promoterNotice.kind === 'error'
                        ? 'bg-rose-50 border-rose-300 text-rose-900'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    }`}
                  >
                    {promoterNotice.kind === 'error' ? (
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    )}
                    <span>{promoterNotice.message}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] text-[#ddb74b] font-mono text-xs font-bold uppercase tracking-widest py-3 transition flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Announce &amp; Schedule Showcase ({formatUsdCompact(leagueOutlayUsd)} Outlay)
                </button>
              </div>
            </form>

            {/* Scheduled Showcase Cards */}
            <section className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] overflow-hidden shadow-sm">
                <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                  <h2 className="font-serif text-base font-bold flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#ddb74b]" />
                    Showcase Slate ({customMatchEvents.length})
                  </h2>
                  <span className="font-mono text-[10px] text-[#ddb74b]">Injected to Calendar</span>
                </div>

                <div className="p-4 space-y-3 max-h-[700px] overflow-y-auto">
                  {customMatchEvents.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#c9bfa7] bg-[#f8f5ee] p-6 text-center text-xs text-[#6d6657]">
                      No custom showcases scheduled yet. Configure a Head-to-Head Match,
                      Weight-for-Age Showcase, or Regional Invitational to inject it directly into
                      the Race Day calendar.
                    </div>
                  ) : (
                    customMatchEvents.map((ev) => {
                      const course = coursesById.get(ev.racecourseId);
                      const winner = ev.winnerHorseId ? horsesById.get(ev.winnerHorseId) : null;
                      return (
                        <article
                          key={ev.id}
                          className="rounded-xl border border-[#c59b27]/50 bg-[#f8f5ee] p-4 space-y-2.5 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5e460d]">
                                {MATCH_FORMAT_LABELS[ev.format]}
                              </p>
                              <h3 className="font-serif text-base font-bold text-[#0f291e]">
                                {ev.title}
                              </h3>
                              <p className="font-mono text-[11px] text-[#5e5a50]">
                                Wk {ev.scheduledWeek} · {course?.name ?? ev.racecourseId} ·{' '}
                                {ev.distanceFurlongs}f {ev.surface}
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                                ev.status === 'COMPLETED'
                                  ? 'bg-emerald-900 text-emerald-50 border-emerald-600'
                                  : 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                              }`}
                            >
                              {MATCH_STATUS_LABELS[ev.status]}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 font-mono text-[11px] bg-[#1b2328] text-[#e6ebf0] rounded-lg px-3 py-2">
                            <div>
                              <p className="text-[9px] text-[#9aa7b0]">Purse</p>
                              <p className="font-bold text-[#ddb74b] tabular-nums">
                                {formatUsdCompact(ev.guaranteedPurseUsd)}
                              </p>
                            </div>
                            <div>
                              <p className="text-[9px] text-[#9aa7b0]">Sponsor</p>
                              <p className="font-bold text-emerald-300 tabular-nums">
                                {formatUsdCompact(ev.sponsorSubsidyUsd)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[9px] text-[#9aa7b0]">Handle</p>
                              <p className="font-bold text-[#f8f5ee] tabular-nums">
                                {ev.projectedHandleMultiplier.toFixed(2)}×
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {ev.invitedHorseIds.map((hId) => {
                              const horse = horsesById.get(hId);
                              const isWinner = ev.winnerHorseId === hId;
                              return (
                                <span
                                  key={hId}
                                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                                    isWinner
                                      ? 'bg-emerald-900 text-emerald-50 border-emerald-600 font-bold'
                                      : 'bg-[#fdfbf6] text-[#0f291e] border-[#cfc6b0]'
                                  }`}
                                >
                                  {isWinner ? '★ ' : ''}
                                  {horse?.name ?? hId} ({ev.weightAllowanceLbs[hId] ?? 126} lb)
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            {winner ? (
                              <span className="font-mono text-[11px] font-bold text-emerald-800">
                                Winner: {winner.name}
                              </span>
                            ) : (
                              <span className="font-mono text-[10px] text-[#6d6657]">
                                Scheduled Race ID: race_{ev.id}
                              </span>
                            )}
                            {onOpenRace && (
                              <button
                                type="button"
                                onClick={() => onOpenRace(`race_${ev.id}`)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] text-[#ddb74b] px-2.5 py-1 font-mono text-[10px] font-bold hover:bg-[#194030]"
                              >
                                Race Day
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default AuctionAndPromoterView;
