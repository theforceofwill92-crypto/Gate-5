/**
 * Turf & Track Commissioner — Interactive Race Day & Stewards' Booth View
 * Displays live racecards, animates a 2D SVG racecourse visualizer (oval & straightaway)
 * across 0.5-furlong simulation ticks with speed controls, haptic/visual flashes,
 * fractional callouts, and an interactive Stewards' Review panel.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudRain,
  FastForward,
  Flag,
  Gavel,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import { getEffectiveShippingFatigueMap } from '../engine/operationsEngine';
import {
  calculateMorningLineOdds,
  formatClock,
  formatMarginLabel,
  simulateRace,
  type RaceSimulationOutput,
  type RunnerTickSnapshot,
} from '../engine/raceSimulator';
import type {
  Discipline,
  InquiryStatus,
  Racecourse,
  ScheduledRace,
} from '../types/racing';

export interface RaceDayViewProps {
  initialRaceId?: string | null;
  onBackToDashboard?: () => void;
}

type PlaybackSpeed = 1 | 2;

const SADDLECLOTH_COLORS = [
  '#a62639',
  '#1d4e89',
  '#1f6f4e',
  '#c59b27',
  '#6a2e5c',
  '#1e6e78',
  '#9c4a22',
  '#1e2d4a',
  '#4b5563',
  '#6b1d2a',
];

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  FLAT_TURF: 'Flat · Turf',
  FLAT_DIRT: 'Flat · Dirt',
  STEEPLECHASE: 'Steeplechase',
  HARNESS: 'Harness',
  QUARTER_HORSE: 'Quarter Sprint',
};

const PURSE_SPLIT_SHARES = [0.6, 0.2, 0.11, 0.06, 0.03];

function safeVibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration failures on unsupported browsers/devices.
    }
  }
}

interface OvalPoint {
  x: number;
  y: number;
}

/** Maps progress [0..1] and lane [1..5] onto an oval track SVG coordinate (640 x 280 viewBox). */
function getOvalCoordinate(progress: number, lane: number): OvalPoint {
  const cx = 320;
  const cy = 140;
  const laneOffset = (lane - 1) * 9.5;
  const rx = 215 + laneOffset;
  const ry = 76 + laneOffset * 0.72;
  // Start at top-right finish line going counter-clockwise so finish lands cleanly on top stretch.
  const angle = -Math.PI / 2 - progress * Math.PI * 2;
  return {
    x: cx + Math.cos(angle) * rx,
    y: cy + Math.sin(angle) * ry,
  };
}

export const RaceDayView: React.FC<RaceDayViewProps> = ({
  initialRaceId = null,
  onBackToDashboard,
}) => {
  const {
    currentWeek,
    activeDisciplines,
    horses,
    humans,
    racecourses,
    schedule,
    inquiries,
    publicTrust,
    shipments,
    waiverHorseIds,
    vetRecords,
    wageringCaps,
    seasonYear,
    trackRecords,
    prepSeries,
    customMatchEvents,
    apprentices,
    capitalProjects,
    recordRaceResults,
    resolveStewardsInquiry,
  } = useCommissioner();

  const shippingFatigueMap = useMemo(
    () => getEffectiveShippingFatigueMap(shipments),
    [shipments]
  );

  const [scope, setScope] = useState<'WEEK' | 'ALL'>('WEEK');
  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const humansById = useMemo(() => new Map(humans.map((a) => [a.id, a])), [humans]);
  const courseById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);

  const selectableRaces = useMemo<ScheduledRace[]>(() => {
    const activeSet = new Set(activeDisciplines);
    const allAllowed = schedule.filter((r) => activeSet.has(r.discipline));
    if (scope === 'ALL') return [...allAllowed].sort((a, b) => a.week - b.week);
    const thisWeek = allAllowed.filter((r) => r.week === currentWeek);
    if (thisWeek.length > 0) return thisWeek;
    // Fallback to next upcoming week so Race Day always shows actionable fixtures.
    return allAllowed
      .filter((r) => r.week >= currentWeek)
      .sort((a, b) => a.week - b.week)
      .slice(0, 6);
  }, [schedule, activeDisciplines, scope, currentWeek]);

  const [selectedRaceId, setSelectedRaceId] = useState<string | null>(
    initialRaceId ?? selectableRaces[0]?.id ?? null
  );

  useEffect(() => {
    if (initialRaceId) {
      setSelectedRaceId(initialRaceId);
    }
  }, [initialRaceId]);

  const selectedRace = useMemo<ScheduledRace | null>(() => {
    if (selectedRaceId) {
      const exact = schedule.find((r) => r.id === selectedRaceId);
      if (exact) return exact;
    }
    return selectableRaces[0] ?? null;
  }, [selectedRaceId, schedule, selectableRaces]);

  const selectedCourse: Racecourse | null = selectedRace
    ? (courseById.get(selectedRace.racecourseId) ?? null)
    : null;

  const morningLineAssessments = useMemo(() => {
    if (!selectedRace || !selectedCourse) return [];
    return calculateMorningLineOdds(
      selectedRace,
      selectedCourse,
      horses,
      humans,
      shippingFatigueMap
    );
  }, [selectedRace, selectedCourse, horses, humans, shippingFatigueMap]);

  // Playback & simulation state
  const [simulation, setSimulation] = useState<RaceSimulationOutput | null>(null);
  const [tickIndex, setTickIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [flashKind, setFlashKind] = useState<'PHOTO' | 'INQUIRY' | null>(null);
  const committedRaceRef = useRef<string | null>(null);

  // Stewards' Booth modal / panel state
  const [stewardsOpen, setStewardsOpen] = useState<boolean>(false);
  const [manualReviewActive, setManualReviewActive] = useState<boolean>(false);
  const [rulingNotes, setRulingNotes] = useState<string>('');
  const [customFine, setCustomFine] = useState<number>(15_000);
  const [customSuspensionWeeks, setCustomSuspensionWeeks] = useState<number>(2);
  const [appliedRulingBanner, setAppliedRulingBanner] = useState<string | null>(null);

  // Reset local replay when switching races.
  useEffect(() => {
    setSimulation(null);
    setTickIndex(0);
    setIsPlaying(false);
    setFlashKind(null);
    setStewardsOpen(false);
    setManualReviewActive(false);
    setAppliedRulingBanner(null);
    setRulingNotes('');
    committedRaceRef.current = null;
  }, [selectedRace?.id]);

  // Trigger visual + haptic flash briefly on Photo Finish / Inquiry.
  const triggerAlertFlash = useCallback((kind: 'PHOTO' | 'INQUIRY') => {
    setFlashKind(kind);
    safeVibrate(kind === 'INQUIRY' ? [80, 50, 120] : [60, 40, 60]);
    window.setTimeout(() => setFlashKind(null), 1600);
  }, []);

  const commitIfNeeded = useCallback(
    (sim: RaceSimulationOutput) => {
      if (!selectedRace || committedRaceRef.current === selectedRace.id) return;
      if (selectedRace.results.length > 0) return;
      committedRaceRef.current = selectedRace.id;
      recordRaceResults(
        sim.raceId,
        sim.results,
        sim.inquiryTriggered && sim.stewardsInquiry ? sim.stewardsInquiry : undefined,
        sim.oddsDriftAlerts
      );
    },
    [recordRaceResults, selectedRace]
  );

  const startRaceSimulation = useCallback(
    (instant = false) => {
      if (!selectedRace || !selectedCourse) return;
      const matchingCustomEvent = customMatchEvents.find(
        (ev) => `race_${ev.id}` === selectedRace.id
      );
      const output = simulateRace({
        race: selectedRace,
        racecourse: selectedCourse,
        horses,
        humans,
        shippingFatigueByHorseId: shippingFatigueMap,
        waiverHorseIds,
        vetRecords,
        wageringCaps,
        trackRecords,
        seasonYear,
        prepSeries,
        weightAllowanceLbs: matchingCustomEvent?.weightAllowanceLbs,
        apprentices,
        capitalProjects,
      });
      setSimulation(output);
      setAppliedRulingBanner(null);
      setManualReviewActive(false);

      if (instant) {
        const lastIdx = Math.max(0, output.ticks.length - 1);
        setTickIndex(lastIdx);
        setIsPlaying(false);
        commitIfNeeded(output);
        if (output.inquiryTriggered) {
          triggerAlertFlash('INQUIRY');
          setStewardsOpen(true);
        } else if (output.isPhotoFinish) {
          triggerAlertFlash('PHOTO');
        }
      } else {
        setTickIndex(0);
        setIsPlaying(true);
      }
    },
    [
      selectedRace,
      selectedCourse,
      horses,
      humans,
      shippingFatigueMap,
      waiverHorseIds,
      vetRecords,
      wageringCaps,
      trackRecords,
      seasonYear,
      prepSeries,
      customMatchEvents,
      apprentices,
      capitalProjects,
      commitIfNeeded,
      triggerAlertFlash,
    ]
  );

  // Advance playback ticks smoothly according to selected speed (1x / 2x).
  useEffect(() => {
    if (!isPlaying || !simulation) return;
    const lastIdx = Math.max(0, simulation.ticks.length - 1);
    if (tickIndex >= lastIdx) {
      setIsPlaying(false);
      commitIfNeeded(simulation);
      if (simulation.inquiryTriggered) {
        triggerAlertFlash('INQUIRY');
        setStewardsOpen(true);
      } else if (simulation.isPhotoFinish) {
        triggerAlertFlash('PHOTO');
      }
      return;
    }

    const stepMs = speed === 2 ? 260 : 540;
    const timer = window.setTimeout(() => {
      setTickIndex((prev) => Math.min(lastIdx, prev + 1));
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, tickIndex, simulation, speed, commitIfNeeded, triggerAlertFlash]);

  const activeTick = simulation?.ticks[Math.min(tickIndex, simulation.ticks.length - 1)] ?? null;
  const isFinished = Boolean(
    simulation && tickIndex >= Math.max(0, simulation.ticks.length - 1)
  );

  // Find active pending inquiry linked to this race (from context or manual review).
  const activeInquiry = useMemo(() => {
    if (!selectedRace) return null;
    return inquiries.find((i) => i.raceId === selectedRace.id && i.status === 'PENDING') ?? null;
  }, [inquiries, selectedRace]);

  // Display order reflects live DQ adjustments when Commissioner rules UPHELD_DQ.
  const displayResults = useMemo(() => {
    if (!simulation) return [];
    const contextRace = schedule.find((r) => r.id === simulation.raceId);
    const sourceResults =
      contextRace && contextRace.results.length > 0 ? contextRace.results : simulation.results;

    const sorted = [...sourceResults].sort((a, b) => a.placedPosition - b.placedPosition);
    const eligibleCount = sorted.filter((r) => r.timeSeconds > 0).length;
    const shares = PURSE_SPLIT_SHARES.slice(0, eligibleCount);
    const shareSum = shares.reduce((s, p) => s + p, 0) || 1;
    const racePurse = selectedRace?.purse ?? 0;

    return sorted.map((res, idx) => {
      const horse = horsesById.get(res.horseId);
      const actor = humansById.get(res.jockeyOrDriverId);
      const ml = simulation.morningLineEntries.find((e) => e.horseId === res.horseId);
      const normalizedPurse =
        res.timeSeconds > 0 && shares[idx] ? Math.round((racePurse * shares[idx]) / shareSum) : 0;
      return {
        ...res,
        purseDisplay: res.dqApplied ? normalizedPurse : res.purseEarned,
        horseName: horse?.name ?? res.horseId,
        actorName: actor?.name ?? res.jockeyOrDriverId,
        morningLineLabel: ml?.morningLineLabel ?? '—',
        marginLabel:
          res.timeSeconds <= 0
            ? 'DNF'
            : res.placedPosition === 1
              ? 'WON'
              : formatMarginLabel(res.marginLengths),
      };
    });
  }, [simulation, schedule, selectedRace?.purse, horsesById, humansById]);

  const handleOpenManualReview = () => {
    if (!simulation) return;
    setManualReviewActive(true);
    setStewardsOpen(true);
    setCustomFine(10_000);
    setCustomSuspensionWeeks(1);
  };

  const handleStewardsRuling = (decision: Exclude<InquiryStatus, 'NONE' | 'PENDING'>) => {
    if (!selectedRace || !simulation) return;
    const fineUsd = decision === 'DISMISSED' ? 0 : Math.max(0, customFine);
    const suspWeeks = decision === 'DISMISSED' ? 0 : Math.max(0, customSuspensionWeeks);
    const fallbackNote =
      decision === 'UPHELD_DQ'
        ? 'Objection upheld — offending runner placed behind affected horse; purse distribution revised.'
        : decision === 'FINED_ONLY'
          ? `Order of finish stands. Rider assessed ${formatUsd(fineUsd)} fine and ${suspWeeks} wk suspension.`
          : 'Inquiry disallowed — official order of finish stands unchanged.';

    const note = rulingNotes.trim() || fallbackNote;

    if (activeInquiry) {
      resolveStewardsInquiry(activeInquiry.id, {
        status: decision,
        fineAmountUsd: fineUsd,
        suspensionWeeks: suspWeeks,
        rulingNotes: note,
      });
    } else if (manualReviewActive && simulation.results.length >= 2) {
      // Ensure a manual inquiry is registered before resolving if none was auto-created.
      const offender = simulation.results[0];
      const victim = simulation.results[1];
      recordRaceResults(selectedRace.id, simulation.results, {
        raceId: selectedRace.id,
        week: selectedRace.week,
        offendingHorseId: offender.horseId,
        affectedHorseId: victim.horseId,
        offendingActorId: offender.jockeyOrDriverId,
        reason: 'Commissioner-initiated manual review of stretch interference.',
        status: 'PENDING',
        fineAmountUsd: fineUsd,
        suspensionWeeks: suspWeeks,
        rulingNotes: note,
      });
    }

    setAppliedRulingBanner(
      `${
        decision === 'UPHELD_DQ'
          ? 'DQ Applied'
          : decision === 'FINED_ONLY'
            ? 'Fine / Suspension Issued'
            : 'No Change (Disallowed)'
      }: ${note}`
    );
    setStewardsOpen(false);
    setManualReviewActive(false);
    safeVibrate(decision === 'UPHELD_DQ' ? [90, 40, 90] : 50);
  };

  const trackColor =
    selectedRace?.discipline === 'HARNESS'
      ? '#6b6254'
      : selectedCourse?.surface === 'DIRT'
        ? '#7d5332'
        : '#1e5b3f';

  const isStraightTrack = selectedRace?.discipline === 'QUARTER_HORSE';

  const inquirySummary = useMemo(() => {
    if (activeInquiry) {
      const offHorse = horsesById.get(activeInquiry.offendingHorseId);
      const affHorse = horsesById.get(activeInquiry.affectedHorseId);
      const offActor = humansById.get(activeInquiry.offendingActorId);
      return {
        offendingHorseName: offHorse?.name ?? activeInquiry.offendingHorseId,
        affectedHorseName: affHorse?.name ?? activeInquiry.affectedHorseId,
        actorName: offActor?.name ?? activeInquiry.offendingActorId,
        reason: activeInquiry.reason,
        isManual: false,
      };
    }
    if (simulation && simulation.results.length >= 2) {
      const top = simulation.results[0];
      const second = simulation.results[1];
      return {
        offendingHorseName: horsesById.get(top.horseId)?.name ?? top.horseId,
        affectedHorseName: horsesById.get(second.horseId)?.name ?? second.horseId,
        actorName: humansById.get(top.jockeyOrDriverId)?.name ?? top.jockeyOrDriverId,
        reason: `Commissioner manual stretch review — margin ${simulation.winningMarginLabel}.`,
        isManual: true,
      };
    }
    return null;
  }, [activeInquiry, simulation, horsesById, humansById]);

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      {/* Screen-edge Visual Flash Overlay for Photo Finish / Stewards' Inquiry */}
      {flashKind && (
        <div
          className={`pointer-events-none fixed inset-0 z-50 border-8 transition-opacity animate-pulse ${
            flashKind === 'INQUIRY' ? 'border-[#8b2635] bg-[#8b2635]/10' : 'border-[#c59b27] bg-[#c59b27]/10'
          }`}
        />
      )}

      {/* Hunter Green Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Flag className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Stewards&apos; Stand · Race Day Control
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                {selectedRace ? selectedRace.name : 'Scheduled Race Card'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="rounded-lg border border-[#c59b27]/40 bg-[#1b2328] px-3 py-1.5 font-mono text-xs text-[#e6ebf0]">
              Trust: <span className="text-[#7ad9a8] font-bold">{publicTrust}%</span>
            </div>
            <div className="inline-flex rounded-lg overflow-hidden border border-[#c59b27]/50">
              <button
                type="button"
                onClick={() => setScope('WEEK')}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold ${
                  scope === 'WEEK' ? 'bg-[#c59b27] text-[#0f291e]' : 'bg-[#091b13] text-[#f8f5ee]/80'
                }`}
              >
                Wk {currentWeek}
              </button>
              <button
                type="button"
                onClick={() => setScope('ALL')}
                className={`px-3 py-1.5 font-mono text-[11px] font-bold ${
                  scope === 'ALL' ? 'bg-[#c59b27] text-[#0f291e]' : 'bg-[#091b13] text-[#f8f5ee]/80'
                }`}
              >
                All Races
              </button>
            </div>
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="rounded-lg border border-[#f8f5ee]/30 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider hover:bg-[#1a4331]"
              >
                Dashboard
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Horizontal Racecard Selector Strip */}
        <section className="flex gap-2 overflow-x-auto pb-1">
          {selectableRaces.map((r) => {
            const active = selectedRace?.id === r.id;
            const c = courseById.get(r.racecourseId);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRaceId(r.id)}
                className={`shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-all min-w-[190px] ${
                  active
                    ? 'border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] shadow-md'
                    : 'border-[#d5ccba] bg-[#f8f5ee] text-[#1c201e] hover:border-[#c59b27]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className={active ? 'text-[#ddb74b] font-bold' : 'text-[#8c6b14] font-bold'}>
                    WK {r.week} · {r.grade}
                  </span>
                  <span className={active ? 'text-[#7ad9a8]' : 'text-[#4f5752]'}>
                    {r.results.length > 0 ? 'OFFICIAL' : `${r.distanceFurlongs}f`}
                  </span>
                </div>
                <p className="font-serif text-sm font-bold truncate mt-0.5">{r.name}</p>
                <p className={`text-[11px] truncate ${active ? 'text-[#f8f5ee]/70' : 'text-[#707873]'}`}>
                  {c?.name ?? 'Track'} · {DISCIPLINE_LABEL[r.discipline]}
                </p>
              </button>
            );
          })}
        </section>

        {selectedRace && selectedCourse && (
          <>
            {/* Racecard Metadata Banner */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#0f291e] text-[#ddb74b]">
                      {selectedRace.grade}
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#e4f0e9] text-[#1e6f4e]">
                      {DISCIPLINE_LABEL[selectedRace.discipline]}
                    </span>
                    {selectedRace.isTripleCrownLeg && (
                      <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#f5ebd0] text-[#8c6b14] border border-[#c59b27]">
                        TRIPLE CROWN LEG
                      </span>
                    )}
                    <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#1b2328] text-[#e6ebf0] inline-flex items-center gap-1">
                      <CloudRain className="h-3 w-3 text-[#c59b27]" />
                      {selectedCourse.weatherForecast} · {selectedCourse.currentGoing}
                    </span>
                  </div>
                  <h2 className="font-serif text-2xl font-bold text-[#0f291e]">
                    {selectedRace.name}
                  </h2>
                  <p className="text-sm text-[#4f5752] mt-0.5">
                    {selectedCourse.name} ({selectedCourse.country}) · {selectedCourse.surface} ·{' '}
                    <span className="font-mono font-semibold text-[#0f291e]">
                      {selectedRace.distanceFurlongs} Furlongs
                    </span>{' '}
                    · Purse{' '}
                    <span className="font-mono font-semibold text-[#8c6b14]">
                      {formatUsd(selectedRace.purse)}
                    </span>
                  </p>
                </div>

                {/* Primary Race Launch & Speed Controls */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  {!simulation ? (
                    <>
                      <button
                        type="button"
                        onClick={() => startRaceSimulation(false)}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-5 py-3 text-sm font-bold text-[#f8f5ee] hover:bg-[#1a4331] shadow-md transition-colors"
                      >
                        <Play className="h-4 w-4 text-[#c59b27] fill-[#c59b27]" />
                        Run Race
                      </button>
                      <button
                        type="button"
                        onClick={() => startRaceSimulation(true)}
                        className="inline-flex items-center gap-2 rounded-xl border-2 border-[#c59b27] bg-[#f5ebd0] px-4 py-2.5 text-sm font-bold text-[#0f291e] hover:bg-[#eddcae] transition-colors"
                      >
                        <Zap className="h-4 w-4 text-[#8c6b14]" />
                        Instant Result
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (isFinished) {
                            setTickIndex(0);
                            setIsPlaying(true);
                          } else {
                            setIsPlaying((p) => !p);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#c59b27] px-4 py-2.5 text-sm font-bold text-[#0f291e] hover:bg-[#ddb74b]"
                      >
                        {isPlaying ? (
                          <Pause className="h-4 w-4" />
                        ) : isFinished ? (
                          <RotateCcw className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4 fill-[#0f291e]" />
                        )}
                        {isPlaying ? 'Pause' : isFinished ? 'Replay' : 'Play'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                        className="rounded-xl border border-[#0f291e] px-3.5 py-2.5 font-mono text-xs font-bold text-[#0f291e] hover:bg-[#ede8dc]"
                      >
                        {speed}x
                      </button>
                      {!isFinished && (
                        <button
                          type="button"
                          onClick={() => {
                            const end = Math.max(0, simulation.ticks.length - 1);
                            setTickIndex(end);
                            setIsPlaying(false);
                            commitIfNeeded(simulation);
                            if (simulation.inquiryTriggered) {
                              triggerAlertFlash('INQUIRY');
                              setStewardsOpen(true);
                            } else if (simulation.isPhotoFinish) {
                              triggerAlertFlash('PHOTO');
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#c59b27] bg-[#f5ebd0] px-3.5 py-2.5 font-mono text-xs font-bold text-[#0f291e]"
                        >
                          <FastForward className="h-3.5 w-3.5" />
                          Instant
                        </button>
                      )}
                      {isFinished && (
                        <button
                          type="button"
                          onClick={handleOpenManualReview}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#8b2635] bg-[#f7e4e7] px-3.5 py-2.5 text-xs font-bold text-[#8b2635] hover:bg-[#f0cfd5]"
                        >
                          <Gavel className="h-3.5 w-3.5" />
                          Stewards&apos; Review
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Ruling Confirmation Banner */}
            {appliedRulingBanner && (
              <div className="rounded-xl border border-[#1e6f4e] bg-[#e4f0e9] px-4 py-3 flex items-center gap-2.5 text-sm text-[#0f291e]">
                <CheckCircle2 className="h-5 w-5 text-[#1e6f4e] shrink-0" />
                <span className="font-medium">{appliedRulingBanner}</span>
              </div>
            )}

            {/* Animated 2D SVG Racecourse Visualizer */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-5 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#ddb74b]">
                      {isStraightTrack ? 'Straightaway Sprint Track' : '2D Oval Track Telemetry'}
                    </span>
                    {activeTick && (
                      <span className="rounded bg-[#253036] px-2 py-0.5 font-mono text-[10px] text-[#7ad9a8]">
                        PACE: {activeTick.paceHeat}
                      </span>
                    )}
                    {isFinished && simulation?.isPhotoFinish && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#c59b27] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f291e]">
                        <Camera className="h-3 w-3" />
                        PHOTO · {simulation.winningMarginLabel.toUpperCase()}
                      </span>
                    )}
                    {isFinished && simulation?.inquiryTriggered && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#8b2635] px-2 py-0.5 font-mono text-[10px] font-bold text-white animate-pulse">
                        <AlertTriangle className="h-3 w-3" />
                        STEWARDS&apos; INQUIRY
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-5 font-mono">
                  <div className="text-right">
                    <p className="text-[10px] text-[#9aa7b0] uppercase">Clock</p>
                    <p className="text-xl font-bold text-[#f8f5ee]">
                      {formatClock(activeTick?.leaderElapsedSeconds ?? 0)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[#9aa7b0] uppercase">Furlong</p>
                    <p className="text-xl font-bold text-[#ddb74b]">
                      {(activeTick?.furlongMarker ?? 0).toFixed(1)} / {selectedRace.distanceFurlongs}f
                    </p>
                  </div>
                </div>
              </div>

              {/* SVG Track Surface */}
              <div className="rounded-xl overflow-hidden border border-[#c59b27]/40 bg-[#0d1f16]">
                <svg
                  viewBox="0 0 640 280"
                  className="w-full h-auto block"
                  role="img"
                  aria-label="Animated 2D racecourse track showing saddlecloth runner positions"
                >
                  {isStraightTrack ? (
                    <>
                      {/* Quarter Horse Straightaway Chute */}
                      <rect x="0" y="0" width="640" height="280" fill="#13291e" />
                      <rect
                        x="36"
                        y="40"
                        width="568"
                        height="200"
                        rx="12"
                        fill={trackColor}
                        stroke="#c59b27"
                        strokeWidth="2.5"
                      />
                      {/* Lane dividers */}
                      {[1, 2, 3, 4, 5].map((ln) => (
                        <line
                          key={ln}
                          x1="36"
                          y1={40 + ln * (200 / 6)}
                          x2="604"
                          y2={40 + ln * (200 / 6)}
                          stroke="rgba(255,255,255,0.2)"
                          strokeDasharray="6 6"
                        />
                      ))}
                      {/* Starting Gate */}
                      <rect x="52" y="42" width="12" height="196" fill="#1b2328" stroke="#f8f5ee" strokeWidth="1.5" />
                      <text x="58" y="30" fill="#ddb74b" fontSize="10" fontFamily="monospace" textAnchor="middle">
                        GATE
                      </text>
                      {/* Furlong Marks */}
                      {[0.25, 0.5, 0.75].map((frac) => {
                        const x = 64 + frac * 508;
                        return (
                          <g key={frac}>
                            <line
                              x1={x}
                              y1="40"
                              x2={x}
                              y2="240"
                              stroke="rgba(255,255,255,0.25)"
                              strokeDasharray="4 4"
                            />
                            <text x={x} y="30" fill="#9aa7b0" fontSize="10" fontFamily="monospace" textAnchor="middle">
                              {(frac * selectedRace.distanceFurlongs).toFixed(1)}f
                            </text>
                          </g>
                        );
                      })}
                      {/* Finish Wire */}
                      <line x1="572" y1="36" x2="572" y2="244" stroke="#c59b27" strokeWidth="4" />
                      <text x="572" y="262" fill="#ddb74b" fontSize="11" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                        FINISH
                      </text>

                      {/* Straightaway Runners */}
                      {(activeTick?.runners ?? selectedRace.entries.map((e, i): RunnerTickSnapshot => ({
                        horseId: e.horseId,
                        horseName: horsesById.get(e.horseId)?.name ?? e.horseId,
                        postPosition: e.postPosition,
                        distanceFurlongs: 0,
                        cumulativeSeconds: 0,
                        splitSeconds: 0,
                        lane: e.postPosition,
                        energyPct: 100,
                        speedFps: 0,
                        groundLossFeet: 0,
                        rank: i + 1,
                        status: 'RUNNING',
                      }))).map((runner, idx, list) => {
                        const progress = Math.min(1, runner.distanceFurlongs / selectedRace.distanceFurlongs);
                        const x = 64 + progress * 508;
                        const rowH = 190 / Math.max(1, list.length);
                        const y = 45 + rowH * (idx + 0.5);
                        const bg = SADDLECLOTH_COLORS[(runner.postPosition - 1) % SADDLECLOTH_COLORS.length];
                        const hazardRing =
                          runner.status === 'UNSEATED'
                            ? '#8b2635'
                            : runner.status !== 'RUNNING' && runner.status !== 'FINISHED'
                              ? '#f5c469'
                              : '#f8f5ee';
                        return (
                          <g
                            key={runner.horseId}
                            style={{ transform: `translate(${x}px, ${y}px)`, transition: 'transform 0.45s linear' }}
                          >
                            <circle r="11" fill={bg} stroke={hazardRing} strokeWidth="2.5" />
                            <text
                              y="4"
                              fill="#f8f5ee"
                              fontSize="10"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {runner.postPosition}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  ) : (
                    <>
                      {/* Oval Course for Flat Turf, Flat Dirt, Harness, and Steeplechase */}
                      <rect x="0" y="0" width="640" height="280" fill="#0f291e" />
                      {/* Outer track band */}
                      <ellipse cx="320" cy="140" rx="262" ry="112" fill={trackColor} stroke="#c59b27" strokeWidth="2.5" />
                      {/* Inner turf infield */}
                      <ellipse cx="320" cy="140" rx="196" ry="62" fill="#173e2d" stroke="#f8f5ee" strokeWidth="2" />
                      {/* Center emblem text */}
                      <text x="320" y="136" fill="#ddb74b" fontSize="13" fontFamily="serif" fontWeight="bold" textAnchor="middle">
                        {selectedCourse.name}
                      </text>
                      <text x="320" y="154" fill="#9aa7b0" fontSize="10" fontFamily="monospace" textAnchor="middle">
                        {selectedCourse.surface} · {selectedCourse.currentGoing} · {selectedRace.distanceFurlongs}f
                      </text>

                      {/* Steeplechase hurdle obstacle markers */}
                      {selectedRace.discipline === 'STEEPLECHASE' &&
                        [0.2, 0.45, 0.7, 0.88].map((frac) => {
                          const p1 = getOvalCoordinate(frac, 1);
                          const p2 = getOvalCoordinate(frac, 5);
                          return (
                            <line
                              key={frac}
                              x1={p1.x}
                              y1={p1.y}
                              x2={p2.x}
                              y2={p2.y}
                              stroke="#8b5a2b"
                              strokeWidth="5"
                              strokeLinecap="round"
                            />
                          );
                        })}

                      {/* Finish Wire at top center */}
                      <line x1="320" y1="24" x2="320" y2="82" stroke="#c59b27" strokeWidth="4" />
                      <text x="320" y="16" fill="#ddb74b" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                        FINISH / START
                      </text>

                      {/* Oval Runners */}
                      {(activeTick?.runners ?? selectedRace.entries.map((e, i): RunnerTickSnapshot => ({
                        horseId: e.horseId,
                        horseName: horsesById.get(e.horseId)?.name ?? e.horseId,
                        postPosition: e.postPosition,
                        distanceFurlongs: 0,
                        cumulativeSeconds: 0,
                        splitSeconds: 0,
                        lane: e.postPosition,
                        energyPct: 100,
                        speedFps: 0,
                        groundLossFeet: 0,
                        rank: i + 1,
                        status: 'RUNNING',
                      }))).map((runner) => {
                        const progress = Math.min(1, runner.distanceFurlongs / selectedRace.distanceFurlongs);
                        const pt = getOvalCoordinate(progress, Math.min(5, Math.max(1, runner.lane)));
                        const bg = SADDLECLOTH_COLORS[(runner.postPosition - 1) % SADDLECLOTH_COLORS.length];
                        const hazardRing =
                          runner.status === 'UNSEATED'
                            ? '#8b2635'
                            : runner.status !== 'RUNNING' && runner.status !== 'FINISHED'
                              ? '#f5c469'
                              : '#f8f5ee';
                        return (
                          <g
                            key={runner.horseId}
                            style={{
                              transform: `translate(${pt.x}px, ${pt.y}px)`,
                              transition: 'transform 0.45s linear',
                            }}
                          >
                            <circle r="11" fill={bg} stroke={hazardRing} strokeWidth="2.5" />
                            <text
                              y="4"
                              fill="#f8f5ee"
                              fontSize="10"
                              fontFamily="monospace"
                              fontWeight="bold"
                              textAnchor="middle"
                            >
                              {runner.postPosition}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  )}
                </svg>
              </div>

              {/* Scrubber & Live Fractional Callouts */}
              {simulation && (
                <div className="mt-4 space-y-3">
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, simulation.ticks.length - 1)}
                    value={tickIndex}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setTickIndex(Number(e.target.value));
                    }}
                    className="w-full accent-[#c59b27] cursor-pointer"
                    aria-label="Race replay furlong timeline scrubber"
                  />

                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                    {simulation.fractionalTimes.map((split) => (
                      <div
                        key={split.label}
                        className="rounded-lg border border-[#36454e] bg-[#253036] px-2.5 py-2 text-center"
                      >
                        <p className="font-mono text-[10px] text-[#9aa7b0]">{split.label}</p>
                        <p className="font-mono text-sm font-bold text-[#ddb74b]">
                          {formatClock(split.leaderTimeSeconds)}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Live Events Callout */}
                  {activeTick && activeTick.events.length > 0 && (
                    <div className="rounded-lg border border-[#c59b27]/40 bg-[#253036] px-3.5 py-2.5 space-y-1">
                      {activeTick.events.map((ev, i) => (
                        <p key={`${ev.furlong}-${i}`} className="font-mono text-xs text-[#f8f5ee]">
                          <span className={ev.severity === 'CRITICAL' ? 'text-[#f28b97] font-bold' : 'text-[#ddb74b] font-bold'}>
                            [{ev.furlong}f {ev.kind}]
                          </span>{' '}
                          {ev.description}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Official Results & Payouts (once finished) */}
            {simulation && isFinished && (
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
                  <div className="px-5 py-3.5 border-b border-[#36454e] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-[#c59b27]" />
                      <h3 className="font-serif text-lg font-bold text-[#f8f5ee]">
                        Official Order &amp; Purse Payouts
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-[#7ad9a8]">
                      Final {formatClock(simulation.totalTimeSeconds)} · {simulation.winningMarginLabel}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="bg-[#253036] text-[#9aa7b0] uppercase text-[10px]">
                        <tr>
                          <th className="py-2.5 px-4">Pos</th>
                          <th className="py-2.5 px-2">PP</th>
                          <th className="py-2.5 px-3">Runner / Rider</th>
                          <th className="py-2.5 px-2 text-right">M/L</th>
                          <th className="py-2.5 px-2 text-right">Margin</th>
                          <th className="py-2.5 px-4 text-right">Purse</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#36454e]">
                        {displayResults.map((row) => (
                          <tr key={row.horseId} className="hover:bg-[#253036]/60">
                            <td className="py-2.5 px-4 font-bold text-[#ddb74b]">
                              #{row.placedPosition}
                              {row.dqApplied && (
                                <span className="ml-1.5 rounded bg-[#8b2635] px-1 py-0.5 text-[9px] text-white">
                                  DQ
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <span
                                className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold text-white"
                                style={{
                                  backgroundColor:
                                    SADDLECLOTH_COLORS[(row.postPosition - 1) % SADDLECLOTH_COLORS.length],
                                }}
                              >
                                {row.postPosition}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-sans">
                              <p className="font-semibold text-[#f8f5ee] text-sm">{row.horseName}</p>
                              <p className="text-[11px] text-[#9aa7b0]">{row.actorName}</p>
                            </td>
                            <td className="py-2.5 px-2 text-right text-[#ddb74b]">
                              {row.morningLineLabel}
                            </td>
                            <td className="py-2.5 px-2 text-right text-[#7ad9a8]">
                              {row.marginLabel}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-[#f8f5ee]">
                              {formatUsdCompact(row.purseDisplay)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Veterinary & Steward Alerts Column */}
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2.5">
                      <HeartPulse className="h-4 w-4 text-[#8b2635]" />
                      <h4 className="font-serif text-base font-bold text-[#0f291e]">
                        Post-Race Veterinary Log
                      </h4>
                    </div>
                    {simulation.vetAlerts.length === 0 ? (
                      <p className="text-xs text-[#1e6f4e] font-medium">
                        All runners cleared post-race soundness checks without incident.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {simulation.vetAlerts.map((alert, i) => (
                          <li key={i} className="rounded-lg bg-[#f7e4e7] p-2.5 text-xs border border-[#8b2635]/20">
                            <p className="font-mono font-bold text-[#8b2635]">
                              {alert.severity} · {alert.horseName} (-{alert.soundnessDrop} SND)
                            </p>
                            <p className="text-[#4f5752] mt-0.5">{alert.reason}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm">
                    <div className="flex items-center gap-2 mb-2.5">
                      <Shield className="h-4 w-4 text-[#8c6b14]" />
                      <h4 className="font-serif text-base font-bold text-[#0f291e]">
                        Stewards&apos; Incident Log
                      </h4>
                    </div>
                    {simulation.stewardAlerts.length === 0 ? (
                      <p className="text-xs text-[#4f5752]">
                        Clean trip reported by patrol judges. You may still trigger a manual review if desired.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {simulation.stewardAlerts.map((alert, i) => (
                          <li key={i} className="rounded-lg bg-[#f5ebd0] p-2.5 text-xs border border-[#c59b27]">
                            <p className="font-mono font-bold text-[#8c6b14]">
                              {alert.furlong}f · {alert.horseName}
                            </p>
                            <p className="text-[#1c201e] mt-0.5">{alert.reason}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Field Entries Card (Jockey / Trainer / Morning-Line Odds) */}
            <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-[#e0d8c8] bg-[#fffcf7] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#c59b27]" />
                  <h3 className="font-serif text-lg font-bold text-[#0f291e]">
                    Field Entries &amp; Morning-Line Odds
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-[#707873]">
                  {morningLineAssessments.length} Starters · Informational Handicapping Line
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#ede8dc] font-mono text-[10px] uppercase text-[#4f5752]">
                    <tr>
                      <th className="py-2.5 px-4">PP</th>
                      <th className="py-2.5 px-3">Horse / Pedigree</th>
                      <th className="py-2.5 px-3">Style / Form</th>
                      <th className="py-2.5 px-3">Jockey / Driver</th>
                      <th className="py-2.5 px-3">Trainer</th>
                      <th className="py-2.5 px-3 text-right">Wt</th>
                      <th className="py-2.5 px-4 text-right">M/L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8c8]">
                    {morningLineAssessments.map((item) => {
                      const horse = horsesById.get(item.entry.horseId);
                      const rider = humansById.get(item.entry.jockeyOrDriverId);
                      const trainer = horse ? humansById.get(horse.trainerId) : undefined;
                      const ppColor =
                        SADDLECLOTH_COLORS[(item.entry.postPosition - 1) % SADDLECLOTH_COLORS.length];
                      return (
                        <tr key={item.entry.horseId} className="hover:bg-[#fffcf7]">
                          <td className="py-2.5 px-4">
                            <span
                              className="inline-flex h-6 w-6 items-center justify-center rounded font-mono text-xs font-bold text-white"
                              style={{ backgroundColor: ppColor }}
                            >
                              {item.entry.postPosition}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-serif font-bold text-[#0f291e]">
                              {horse?.name ?? item.entry.horseId}
                            </p>
                            <p className="text-[11px] text-[#707873]">
                              {horse ? `${horse.sire} × ${horse.dam}` : '—'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs text-[#4f5752]">
                            <p>{horse?.runningStyle ?? '—'}</p>
                            <p className="text-[#8c6b14]">{horse?.formString ?? '—'}</p>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#1c201e]">
                            {rider?.name ?? item.entry.jockeyOrDriverId}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#4f5752]">
                            {trainer?.name ?? '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-xs text-[#4f5752]">
                            {item.entry.carriedWeightLbs} lbs
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-sm font-bold text-[#0f291e]">
                            {item.entry.morningLineLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Interactive Stewards' Booth Modal */}
      {stewardsOpen && inquirySummary && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Stewards' Booth Inquiry Review"
        >
          <div className="w-full max-w-xl rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden">
            <div className="bg-[#0f291e] px-6 py-4 border-b border-[#c59b27] flex items-center justify-between text-[#f8f5ee]">
              <div className="flex items-center gap-2.5">
                <Gavel className="h-5 w-5 text-[#c59b27]" />
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                    {inquirySummary.isManual ? 'Manual Stretch Review' : 'Official Stewards’ Inquiry'}
                  </p>
                  <h3 className="font-serif text-xl font-bold">Stewards&apos; Booth Hearing</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStewardsOpen(false)}
                className="rounded-lg border border-[#f8f5ee]/25 px-3 py-1 font-mono text-xs hover:bg-[#1a4331]"
              >
                Close
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-xl border border-[#8b2635]/40 bg-[#f7e4e7] p-4 text-sm space-y-1.5">
                <p className="font-mono text-xs font-bold text-[#8b2635] uppercase">
                  Infraction Report
                </p>
                <p className="text-[#1c201e] font-medium">{inquirySummary.reason}</p>
                <p className="text-xs text-[#4f5752]">
                  Subject Runner: <strong>{inquirySummary.offendingHorseName}</strong> (Rider:{' '}
                  <strong>{inquirySummary.actorName}</strong>) · Affected:{' '}
                  <strong>{inquirySummary.affectedHorseName}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                    Monetary Fine (USD)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={2500}
                    value={customFine}
                    onChange={(e) => setCustomFine(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#d5ccba] bg-[#fffcf7] px-3 py-2 font-mono text-sm text-[#0f291e]"
                  />
                </label>
                <label className="block">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                    Rider Suspension (Weeks)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={customSuspensionWeeks}
                    onChange={(e) => setCustomSuspensionWeeks(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-[#d5ccba] bg-[#fffcf7] px-3 py-2 font-mono text-sm text-[#0f291e]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                  Official Ruling Notes
                </span>
                <input
                  type="text"
                  value={rulingNotes}
                  onChange={(e) => setRulingNotes(e.target.value)}
                  placeholder="Optional justification recorded in the Turf Wire..."
                  className="mt-1 w-full rounded-lg border border-[#d5ccba] bg-[#fffcf7] px-3 py-2 text-sm text-[#0f291e]"
                />
              </label>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleStewardsRuling('UPHELD_DQ')}
                  className="w-full rounded-xl bg-[#8b2635] px-4 py-3 text-sm font-bold text-white hover:bg-[#a32e3f] transition-colors"
                >
                  Disqualify &amp; Place Behind Offended Horse (+4 Trust, Revise Purse)
                </button>
                <button
                  type="button"
                  onClick={() => handleStewardsRuling('FINED_ONLY')}
                  className="w-full rounded-xl bg-[#0f291e] px-4 py-3 text-sm font-bold text-[#f8f5ee] hover:bg-[#1a4331] transition-colors"
                >
                  Fine / Suspend Jockey Only (+2 Trust, Order Stands)
                </button>
                <button
                  type="button"
                  onClick={() => handleStewardsRuling('DISMISSED')}
                  className="w-full rounded-xl border-2 border-[#1e6f4e] bg-transparent px-4 py-2.5 text-sm font-bold text-[#1e6f4e] hover:bg-[#e4f0e9] transition-colors"
                >
                  No Change (Disallowed · Result Stands)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RaceDayView;
