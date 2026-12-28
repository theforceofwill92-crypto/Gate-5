/**
 * Turf & Track Commissioner — Legacy Archive & Stud Book View
 * Displays the Triple Crown / Discipline Grand Slam Tracker, Hall of Fame Plaques,
 * All-Time Leading Earners, Active Stud Book, and End-of-Season rollover processor.
 */

import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Crown,
  Gauge,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { generateSeasonReportCard } from '../engine/auditAndReportEngine';
import {
  countSeasonG1Wins,
  detectTripleCrownWinners,
  processEndOfSeason,
  type EndOfSeasonReport,
} from '../engine/breedingAndAging';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import { REGION_SHORT } from '../engine/operationsEngine';
import type { TravelRegion } from '../types/expansion';
import type { Discipline, SurfaceType } from '../types/racing';

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  FLAT_DIRT: 'Flat · Dirt',
  FLAT_TURF: 'Flat · Turf',
  STEEPLECHASE: 'Steeplechase',
  HARNESS: 'Harness',
  QUARTER_HORSE: 'Quarter Sprint',
};

export const LegacyArchive: React.FC = () => {
  const {
    seasonYear,
    horses,
    humans,
    racecourses,
    schedule,
    hallOfFame,
    activeDisciplines,
    broadcastPartners,
    integrityCases,
    postTimeSlots,
    tripleCrownLedger,
    trackRecords,
    publicTrust,
    horseWelfareRating,
    oddsAlerts,
    vetRecords,
    financialHistory,
    syndicates,
    rulebookPolicies,
    seasonReports,
    sanctuaries,
    aftercarePlacements,
    aftercareEndowment,
    inductIntoHallOfFame,
    applyEndOfSeasonRenewalsAndLedger,
    pushNewsItem,
    exportSaveJson,
    importSaveJson,
  } = useCommissioner();

  const [seasonReport, setSeasonReport] = useState<EndOfSeasonReport | null>(null);
  const [tcDisciplineFilter, setTcDisciplineFilter] = useState<Discipline | 'ALL'>('ALL');
  const [tcRegionFilter, setTcRegionFilter] = useState<TravelRegion | 'ALL'>('ALL');
  const [recCourseFilter, setRecCourseFilter] = useState<string>('ALL');
  const [recSurfaceFilter, setRecSurfaceFilter] = useState<SurfaceType | 'ALL'>('ALL');
  const [recDistanceFilter, setRecDistanceFilter] = useState<string>('ALL');

  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);

  const dirtLegs = useMemo(
    () => schedule.filter((r) => r.isTripleCrownLeg && r.discipline === 'FLAT_DIRT').sort((a, b) => a.week - b.week),
    [schedule]
  );

  const turfLegs = useMemo(
    () => schedule.filter((r) => r.isTripleCrownLeg && r.discipline === 'FLAT_TURF').sort((a, b) => a.week - b.week),
    [schedule]
  );

  const tripleCrownWinners = useMemo(
    () => detectTripleCrownWinners(schedule, horses),
    [schedule, horses]
  );

  const g1Wins = useMemo(() => countSeasonG1Wins(schedule), [schedule]);

  const disciplineGrandSlamLeaders = useMemo(() => {
    return (['STEEPLECHASE', 'HARNESS', 'QUARTER_HORSE'] as Discipline[]).map((disc) => {
      const g1Races = schedule.filter((r) => r.discipline === disc && r.grade === 'G1');
      const completed = g1Races.filter((r) => r.results.length > 0).length;
      const leaderId = Object.entries(g1Wins)
        .filter(([id]) => horsesById.get(id)?.discipline === disc)
        .sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        discipline: disc,
        totalG1: g1Races.length,
        completedG1: completed,
        leaderName: leaderId ? horsesById.get(leaderId)?.name ?? '—' : 'Undecided',
      };
    });
  }, [schedule, g1Wins, horsesById]);

  const leadingEarners = useMemo(
    () => [...horses].sort((a, b) => b.earnings - a.earnings).slice(0, 10),
    [horses]
  );

  const studBook = useMemo(() => {
    return horses
      .filter((h) => h.isRetired || h.studFee > 0)
      .sort((a, b) => b.studFee - a.studFee || b.earnings - a.earnings)
      .map((horse) => ({
        horse,
        progenyCount: horses.filter((f) => f.sire === horse.name || f.dam === horse.name).length,
      }));
  }, [horses]);

  const filteredTripleCrownLedger = useMemo(() => {
    return [...tripleCrownLedger]
      .filter((entry) => (tcDisciplineFilter === 'ALL' ? true : entry.discipline === tcDisciplineFilter))
      .filter((entry) => (tcRegionFilter === 'ALL' ? true : entry.region === tcRegionFilter))
      .sort((a, b) => b.seasonYear - a.seasonYear || b.peakRatingMultiplier - a.peakRatingMultiplier);
  }, [tripleCrownLedger, tcDisciplineFilter, tcRegionFilter]);

  const availableDistances = useMemo(() => {
    const uniq = new Set(trackRecords.map((r) => r.distanceFurlongs));
    return [...uniq].sort((a, b) => a - b);
  }, [trackRecords]);

  const availableSurfaces = useMemo(() => {
    const uniq = new Set(trackRecords.map((r) => r.surface));
    return [...uniq].sort();
  }, [trackRecords]);

  const filteredTrackRecords = useMemo(() => {
    return [...trackRecords]
      .filter((rec) => (recCourseFilter === 'ALL' ? true : rec.racecourseId === recCourseFilter))
      .filter((rec) => (recSurfaceFilter === 'ALL' ? true : rec.surface === recSurfaceFilter))
      .filter((rec) =>
        recDistanceFilter === 'ALL' ? true : String(rec.distanceFurlongs) === recDistanceFilter
      )
      .sort((a, b) => a.racecourseName.localeCompare(b.racecourseName) || a.distanceFurlongs - b.distanceFurlongs);
  }, [trackRecords, recCourseFilter, recSurfaceFilter, recDistanceFilter]);

  const handleRunEndOfSeason = () => {
    const report = processEndOfSeason({
      seasonYear,
      horses,
      humans,
      schedule,
      existingHallOfFame: hallOfFame,
      activeDisciplines,
      foalCropSize: 6,
      broadcastPartners,
      integrityCases,
      postTimeSlots,
      racecourses,
      tripleCrownLedger,
      vetRecords,
      sanctuaries,
      aftercareEndowment,
      existingAftercarePlacements: aftercarePlacements,
    });
    setSeasonReport(report);

    const existingTcIds = new Set(tripleCrownLedger.map((e) => e.id));
    const mergedTcLedger = [
      ...report.newTripleCrownEntries.filter((e) => !existingTcIds.has(e.id)),
      ...tripleCrownLedger,
    ];
    const seasonCard = generateSeasonReportCard({
      seasonYear,
      publicTrust,
      horseWelfareRating,
      integrityCases,
      oddsAlerts,
      vetRecords,
      financialHistory,
      broadcastPartners,
      postTimeSlots,
      trackRecords,
      tripleCrownLedger: mergedTcLedger,
      syndicates,
      rulebookPolicies,
      priorReportCard: seasonReports[0] ?? null,
      aftercarePlacements: report.aftercarePlacements,
      sanctuaries: report.updatedSanctuaries,
    });
    const mergedSeasonReports = [
      seasonCard,
      ...seasonReports.filter((c) => c.seasonYear !== seasonCard.seasonYear),
    ];

    // Apply via validated state snapshot round-trip so CommissionerContext stays authoritative.
    const rawSnapshot = exportSaveJson();
    try {
      const parsed = JSON.parse(rawSnapshot) as Record<string, unknown>;
      parsed.seasonYear = report.newSeasonYear;
      parsed.currentWeek = 1;
      parsed.horses = report.horses;
      parsed.schedule = schedule.map((r) => ({ ...r, results: [], inquiryTriggered: false }));
      parsed.renewalTalks = report.renewalTalks;
      parsed.tripleCrownLedger = mergedTcLedger;
      parsed.seasonReports = mergedSeasonReports;
      parsed.auctionLots = report.auctionCatalog;
      parsed.aftercarePlacements = report.aftercarePlacements;
      parsed.sanctuaries = report.updatedSanctuaries;
      parsed.aftercareEndowment = report.updatedAftercareEndowment;
      importSaveJson(JSON.stringify(parsed));
    } catch {
      applyEndOfSeasonRenewalsAndLedger(report.renewalTalks, report.newTripleCrownEntries);
    }

    report.newInductions.forEach((entry) => {
      inductIntoHallOfFame(entry.horseId, entry.citation);
    });

    pushNewsItem({
      category: 'HERITAGE',
      headline: `Season ${seasonYear} Archived · ${report.foalCrop.length} Foals Registered`,
      body: report.summaryLines.join(' '),
    });
  };

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Crown className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Turf Club Archives · Season {seasonYear}
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Legacy, Hall of Fame &amp; Stud Book
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunEndOfSeason}
            className="inline-flex items-center gap-2 rounded-xl bg-[#c59b27] px-5 py-2.5 text-sm font-bold text-[#0f291e] hover:bg-[#ddb74b] transition-colors shadow-md"
          >
            <Sparkles className="h-4 w-4" />
            Process End-of-Season &amp; Foal Crop
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Rollover Summary Banner */}
        {seasonReport && (
          <section className="rounded-2xl border-2 border-[#1e6f4e] bg-[#e4f0e9] p-5 space-y-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#1e6f4e]" />
              <h2 className="font-serif text-lg font-bold text-[#0f291e]">
                Season {seasonReport.newSeasonYear} Rollover Complete
              </h2>
            </div>
            <ul className="space-y-1 text-sm text-[#1c201e]">
              {seasonReport.summaryLines.map((line, i) => (
                <li key={i}>• {line}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Triple Crown & Discipline Grand Slam Tracker */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            { title: 'Dirt Triple Crown', circuit: 'DIRT' as const, legs: dirtLegs },
            { title: 'Turf Triple Crown', circuit: 'TURF' as const, legs: turfLegs },
          ].map(({ title, circuit, legs }) => {
            const swept = tripleCrownWinners.find((w) => w.circuit === circuit);
            return (
              <div
                key={circuit}
                className="rounded-2xl border border-[#c59b27]/70 bg-[#1b2328] text-[#e6ebf0] p-5 shadow-md space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="h-5 w-5 text-[#c59b27]" />
                    <h2 className="font-serif text-xl font-bold text-[#f8f5ee]">{title}</h2>
                  </div>
                  {swept ? (
                    <span className="rounded-full bg-[#c59b27] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0f291e]">
                      SWEPT: {swept.horseName}
                    </span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#9aa7b0]">
                      {legs.filter((l) => l.results.length > 0).length} / {legs.length} Legs Run
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {legs.map((leg) => {
                    const winner = leg.results.find((r) => r.placedPosition === 1);
                    const winnerHorse = winner ? horsesById.get(winner.horseId) : null;
                    return (
                      <div
                        key={leg.id}
                        className="rounded-xl border border-[#36454e] bg-[#253036] p-3"
                      >
                        <p className="font-mono text-[10px] text-[#ddb74b]">WK {leg.week} · {leg.distanceFurlongs}f</p>
                        <p className="font-serif text-sm font-bold text-[#f8f5ee] leading-snug mt-0.5">
                          {leg.name}
                        </p>
                        <p className="font-mono text-[11px] text-[#7ad9a8] mt-2">
                          {winnerHorse ? winnerHorse.name : 'Awaiting Post'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* Discipline Grand Slam Trackers */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {disciplineGrandSlamLeaders.map((item) => (
            <div
              key={item.discipline}
              className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#8c6b14] font-bold">
                  {DISCIPLINE_LABEL[item.discipline]} G1 Series
                </p>
                <p className="font-serif text-lg font-bold text-[#0f291e] mt-0.5">
                  {item.leaderName}
                </p>
              </div>
              <span className="rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-xs font-bold text-[#ddb74b]">
                {item.completedG1}/{item.totalG1}
              </span>
            </div>
          ))}
        </section>

        {/* Hall of Fame Plaques */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#c59b27]" />
            <h2 className="font-serif text-2xl font-bold text-[#0f291e]">Hall of Fame Plaques</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {hallOfFame.map((plaque) => (
              <article
                key={plaque.id}
                className="rounded-2xl border-2 border-[#c59b27] bg-gradient-to-br from-[#0f291e] to-[#1a4331] text-[#f8f5ee] p-5 shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                      Class of {plaque.inductedSeason}
                    </span>
                    <Trophy className="h-4 w-4 text-[#c59b27]" />
                  </div>
                  <h3 className="font-serif text-xl font-bold text-[#f8f5ee]">{plaque.horseName}</h3>
                  <p className="text-xs text-[#ddb74b]/90 mt-0.5">
                    {DISCIPLINE_LABEL[plaque.discipline]} · {plaque.sire} × {plaque.dam}
                  </p>
                  <p className="text-xs text-[#f8f5ee]/80 italic mt-3 leading-relaxed">
                    &ldquo;{plaque.citation}&rdquo;
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#c59b27]/35 flex items-center justify-between font-mono text-xs">
                  <span>{plaque.wins}W / {plaque.careerStarts}S</span>
                  <span className="font-bold text-[#ddb74b]">{formatUsdCompact(plaque.earnings)}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom Split: All-Time Leading Earners & Active Stud Book */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Leading Earners */}
          <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
            <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">All-Time Leading Earners</h2>
              <span className="font-mono text-[10px] text-[#9aa7b0]">TOP 10</span>
            </div>
            <div className="divide-y divide-[#36454e]">
              {leadingEarners.map((horse, idx) => (
                <div
                  key={horse.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#253036]/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 font-mono text-xs font-bold text-[#ddb74b]">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-serif text-sm font-bold text-[#f8f5ee] truncate">
                        {horse.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#9aa7b0]">
                        {DISCIPLINE_LABEL[horse.discipline]} · {horse.wins}-{horse.places}-{horse.shows} ({horse.careerStarts} st)
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#7ad9a8] shrink-0">
                    {formatUsd(horse.earnings)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Stud Book */}
          <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-[#e0d8c8] bg-[#fffcf7] flex items-center justify-between">
              <h2 className="font-serif text-lg font-bold text-[#0f291e]">Active Stud Book</h2>
              <span className="font-mono text-[10px] font-bold text-[#8c6b14]">
                {studBook.length} Registered
              </span>
            </div>
            <div className="divide-y divide-[#e0d8c8]">
              {studBook.map(({ horse, progenyCount }) => (
                <div
                  key={horse.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#fffcf7]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-serif text-base font-bold text-[#0f291e] truncate">
                        {horse.name}
                      </p>
                      <span className="rounded bg-[#ede8dc] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#4f5752]">
                        {horse.sex} · {horse.age}YO
                      </span>
                      {horse.isRetired && (
                        <span className="rounded bg-[#0f291e] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#ddb74b]">
                          RETIRED
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#707873]">
                      {horse.sire} × {horse.dam} · {progenyCount} progeny registered
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-[10px] uppercase text-[#707873]">Stud Fee</p>
                    <p className="font-mono text-sm font-bold text-[#8c6b14]">
                      {horse.studFee > 0 ? formatUsdCompact(horse.studFee) : 'Private'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Monospace Historical Ledgers: Triple Crown Winners & Surface Track Records */}
        <section className="space-y-6">
          {/* All-Time Triple Crown Winners Ledger */}
          <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
            <div className="px-5 py-4 border-b border-[#36454e] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-[#c59b27]" />
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    All-Time Triple Crown Winners ({filteredTripleCrownLedger.length})
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Complete historical ledger of swept Triple Crown circuits &amp; peak broadcast multipliers.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <select
                  value={tcDisciplineFilter}
                  onChange={(e) => setTcDisciplineFilter(e.target.value as Discipline | 'ALL')}
                  className="rounded-lg border border-[#4d5e69] bg-[#253036] px-2.5 py-1.5 text-[#f8f5ee]"
                >
                  <option value="ALL">All Disciplines</option>
                  {(Object.keys(DISCIPLINE_LABEL) as Discipline[]).map((disc) => (
                    <option key={disc} value={disc}>
                      {DISCIPLINE_LABEL[disc]}
                    </option>
                  ))}
                </select>
                <select
                  value={tcRegionFilter}
                  onChange={(e) => setTcRegionFilter(e.target.value as TravelRegion | 'ALL')}
                  className="rounded-lg border border-[#4d5e69] bg-[#253036] px-2.5 py-1.5 text-[#f8f5ee]"
                >
                  <option value="ALL">All Regions</option>
                  {(Object.keys(REGION_SHORT) as TravelRegion[]).map((region) => (
                    <option key={region} value={region}>
                      {REGION_SHORT[region]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTripleCrownLedger.length === 0 ? (
              <p className="p-6 text-center font-mono text-xs text-[#9aa7b0]">
                No Triple Crown sweeps match the selected filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="bg-[#253036] text-[#ddb74b]">
                      <th className="px-4 py-2.5">Season</th>
                      <th className="px-4 py-2.5">Horse</th>
                      <th className="px-4 py-2.5">Circuit</th>
                      <th className="px-4 py-2.5">Region</th>
                      <th className="px-4 py-2.5">Rider / Driver</th>
                      <th className="px-4 py-2.5">Trainer</th>
                      <th className="px-4 py-2.5 text-right">Avg Margin</th>
                      <th className="px-4 py-2.5 text-right">Peak Rating</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {filteredTripleCrownLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#253036]/60">
                        <td className="px-4 py-3 font-bold text-[#ddb74b]">{entry.seasonYear}</td>
                        <td className="px-4 py-3 font-sans font-bold text-[#f8f5ee]">
                          {entry.horseName}
                        </td>
                        <td className="px-4 py-3 text-[#c7d2d9]">
                          {DISCIPLINE_LABEL[entry.discipline]}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-[#0f291e] px-1.5 py-0.5 text-[10px] font-bold text-[#ddb74b]">
                            {REGION_SHORT[entry.region]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[#c7d2d9]">{entry.jockeyOrDriverName}</td>
                        <td className="px-4 py-3 text-[#9aa7b0]">{entry.trainerName}</td>
                        <td className="px-4 py-3 text-right text-[#7ad9a8]">
                          {entry.avgMarginLengths.toFixed(2)} L
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#ddb74b]">
                          {entry.peakRatingMultiplier.toFixed(2)}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Surface Track Records Ledger */}
          <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
            <div className="px-5 py-4 border-b border-[#36454e] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex items-center gap-2">
                <Gauge className="h-5 w-5 text-[#c59b27]" />
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                    Surface Track Records ({filteredTrackRecords.length})
                  </h2>
                  <p className="font-mono text-[10px] text-[#9aa7b0]">
                    Keyed by venue, discipline, surface &amp; distance. Current-season marks carry a NEW flag.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                <select
                  value={recCourseFilter}
                  onChange={(e) => setRecCourseFilter(e.target.value)}
                  className="rounded-lg border border-[#4d5e69] bg-[#253036] px-2.5 py-1.5 text-[#f8f5ee]"
                >
                  <option value="ALL">All Racecourses</option>
                  {racecourses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
                <select
                  value={recSurfaceFilter}
                  onChange={(e) => setRecSurfaceFilter(e.target.value as SurfaceType | 'ALL')}
                  className="rounded-lg border border-[#4d5e69] bg-[#253036] px-2.5 py-1.5 text-[#f8f5ee]"
                >
                  <option value="ALL">All Surfaces</option>
                  {availableSurfaces.map((surface) => (
                    <option key={surface} value={surface}>
                      {surface}
                    </option>
                  ))}
                </select>
                <select
                  value={recDistanceFilter}
                  onChange={(e) => setRecDistanceFilter(e.target.value)}
                  className="rounded-lg border border-[#4d5e69] bg-[#253036] px-2.5 py-1.5 text-[#f8f5ee]"
                >
                  <option value="ALL">All Distances</option>
                  {availableDistances.map((dist) => (
                    <option key={dist} value={String(dist)}>
                      {dist}f
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTrackRecords.length === 0 ? (
              <p className="p-6 text-center font-mono text-xs text-[#9aa7b0]">
                No track records match the selected filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="bg-[#253036] text-[#ddb74b]">
                      <th className="px-4 py-2.5">Racecourse</th>
                      <th className="px-4 py-2.5">Surface</th>
                      <th className="px-4 py-2.5">Dist</th>
                      <th className="px-4 py-2.5">Clock</th>
                      <th className="px-4 py-2.5">Record Holder</th>
                      <th className="px-4 py-2.5">Going</th>
                      <th className="px-4 py-2.5">Race / Season</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {filteredTrackRecords.map((rec) => {
                      const isNewThisSeason = rec.seasonYear === seasonYear;
                      return (
                        <tr
                          key={rec.id}
                          className={
                            isNewThisSeason
                              ? 'bg-[#1e6f4e]/20 hover:bg-[#1e6f4e]/30'
                              : 'hover:bg-[#253036]/60'
                          }
                        >
                          <td className="px-4 py-3 font-sans font-bold text-[#f8f5ee]">
                            {rec.racecourseName}
                            <span className="block font-mono text-[10px] font-normal text-[#9aa7b0]">
                              {DISCIPLINE_LABEL[rec.discipline]}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#c7d2d9]">{rec.surface}</td>
                          <td className="px-4 py-3 text-[#ddb74b] font-bold">{rec.distanceFurlongs}f</td>
                          <td className="px-4 py-3">
                            <span className="font-bold text-[#7ad9a8]">{rec.formattedTime}</span>
                            {isNewThisSeason && (
                              <span className="ml-2 rounded bg-[#c59b27] px-1.5 py-0.5 text-[9px] font-bold text-[#0f291e]">
                                NEW
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 font-sans font-bold text-[#f8f5ee]">
                            {rec.horseName}
                          </td>
                          <td className="px-4 py-3 text-[#c7d2d9]">{rec.goingAtRecord}</td>
                          <td className="px-4 py-3 text-[#9aa7b0]">
                            {rec.raceName} ({rec.seasonYear})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default LegacyArchive;
