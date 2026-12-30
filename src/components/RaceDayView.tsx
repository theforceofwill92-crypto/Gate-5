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
  type RaceSimulationEvent,
  type RaceSimulationOutput,
  type RunnerTickSnapshot,
  type SimulationEventKind,
} from '../engine/raceSimulator';
import {
  playFurlongHoofPulse,
  playPhotoFinishChime,
  playStartingGateClang,
  playStewardGavel,
} from '../engine/soundEngine';
import { LiveOvalTrackSvg } from './LiveOvalTrackSvg';
import {
  computeAptitudeRaceScaling,
  deriveDeterministicAptitudes,
  formatRaceDistanceLabel,
  type AptitudeGrade,
} from '../types/aptitudesAndTracks';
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

const TICKER_EXIT_BUFFER_MS = 220;

interface TickerHeadlineItem {
  key: string;
  raceId: string;
  tickIndex: number;
  eventType: string;
  badgeLabel: string;
  headlineText: string;
  subLabel: string;
  severity: 'NORMAL' | 'HIGHLIGHT' | 'CRITICAL';
  isHighlight: boolean;
}

interface RecentTickerCalloutItem {
  key: string;
  tickIndex: number;
  eventType: SimulationEventKind;
  furlong: number;
  severity: RaceSimulationEvent['severity'];
  description: string;
  isCurrentTick: boolean;
  isHighlight: boolean;
}

const HIGHLIGHT_EVENT_KINDS: ReadonlySet<SimulationEventKind> = new Set([
  'PHOTO_FINISH',
  'INTERFERENCE_DRIFT',
  'FALL_UNSEATED',
  'INJURY_SCARE',
  'GAIT_BREAK',
  'JUMP_STUMBLE',
  'CLOSING_KICK',
]);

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

function aptitudeChipCls(grade: AptitudeGrade): string {
  if (grade === 'S') return 'bg-[#c59b27] text-[#0f291e]';
  if (grade === 'A') return 'bg-[#1e6f4e] text-[#f8f5ee]';
  if (grade === 'B' || grade === 'C') return 'bg-[#ede8dc] text-[#0f291e]';
  return 'bg-[#f2e2e0] text-[#7a3931]';
}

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
    precedentLog,
    licenseRequests,
    dopingSamples,
    laborGuilds,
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
  const [isInstantRender, setIsInstantRender] = useState<boolean>(false);
  const [flashKind, setFlashKind] = useState<'PHOTO' | 'INQUIRY' | null>(null);
  const [outgoingHeadline, setOutgoingHeadline] = useState<TickerHeadlineItem | null>(null);
  const committedRaceRef = useRef<string | null>(null);
  const previousHeadlineRef = useRef<TickerHeadlineItem | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  // Stewards' Booth modal / panel state
  const [stewardsOpen, setStewardsOpen] = useState<boolean>(false);
  const [manualReviewActive, setManualReviewActive] = useState<boolean>(false);
  const [rulingNotes, setRulingNotes] = useState<string>('');
  const [customFine, setCustomFine] = useState<number>(15_000);
  const [customSuspensionWeeks, setCustomSuspensionWeeks] = useState<number>(2);
  const [appliedRulingBanner, setAppliedRulingBanner] = useState<string | null>(null);

  const clearTickerTimers = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  }, []);

  // Ensure all buffered exit and alert flash timers are cleared on unmount.
  useEffect(() => {
    return () => {
      clearTickerTimers();
    };
  }, [clearTickerTimers]);

  // Reset local replay and ticker buffers when switching races.
  useEffect(() => {
    clearTickerTimers();
    setSimulation(null);
    setTickIndex(0);
    setIsPlaying(false);
    setIsInstantRender(false);
    setFlashKind(null);
    setOutgoingHeadline(null);
    previousHeadlineRef.current = null;
    setStewardsOpen(false);
    setManualReviewActive(false);
    setAppliedRulingBanner(null);
    setRulingNotes('');
    committedRaceRef.current = null;
  }, [selectedRace?.id, clearTickerTimers]);

  // Trigger visual + haptic + audio flash briefly on Photo Finish / Inquiry.
  const triggerAlertFlash = useCallback((kind: 'PHOTO' | 'INQUIRY') => {
    setFlashKind(kind);
    if (kind === 'PHOTO') {
      playPhotoFinishChime();
    } else {
      playStewardGavel();
    }
    safeVibrate(kind === 'INQUIRY' ? [80, 50, 120] : [60, 40, 60]);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setFlashKind(null);
      flashTimerRef.current = null;
    }, 1600);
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
        sim.oddsDriftAlerts,
        sim.protestCase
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
        precedentLog,
        licenseRequests,
        dopingSamples,
        laborGuilds,
        shipments,
      });
      clearTickerTimers();
      setOutgoingHeadline(null);
      previousHeadlineRef.current = null;
      setSimulation(output);
      setAppliedRulingBanner(null);
      setManualReviewActive(false);

      if (instant) {
        const lastIdx = Math.max(0, output.ticks.length - 1);
        setIsInstantRender(true);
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
        setIsInstantRender(false);
        playStartingGateClang();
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
      precedentLog,
      licenseRequests,
      dopingSamples,
      laborGuilds,
      shipments,
      clearTickerTimers,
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

    const currentTick = simulation.ticks[tickIndex];
    const paceIntensity =
      currentTick?.paceHeat === 'HOT'
        ? 0.95
        : currentTick?.paceHeat === 'HONEST'
          ? 0.65
          : 0.42;
    playFurlongHoofPulse(paceIntensity);

    const stepMs = speed === 2 ? 260 : 540;
    const timer = window.setTimeout(() => {
      setTickIndex((prev) => Math.min(lastIdx, prev + 1));
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, tickIndex, simulation, speed, commitIfNeeded, triggerAlertFlash]);

  // Spacebar toggles play/pause on Race Day; Esc closes Stewards' Review modal.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (e.key === 'Escape' && stewardsOpen) {
        setStewardsOpen(false);
        setManualReviewActive(false);
        return;
      }
      if (e.code === 'Space' && !isTyping && simulation) {
        e.preventDefault();
        const lastIdx = Math.max(0, simulation.ticks.length - 1);
        if (tickIndex >= lastIdx) {
          setIsInstantRender(false);
          playStartingGateClang();
          setTickIndex(0);
          setIsPlaying(true);
        } else {
          setIsInstantRender(false);
          setIsPlaying((p) => !p);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [simulation, tickIndex, stewardsOpen]);

  const activeTick = simulation?.ticks[Math.min(tickIndex, simulation.ticks.length - 1)] ?? null;
  const previousTick =
    simulation && tickIndex > 0 ? simulation.ticks[Math.min(tickIndex - 1, simulation.ticks.length - 1)] ?? null : null;
  const isFinished = Boolean(
    simulation && tickIndex >= Math.max(0, simulation.ticks.length - 1)
  );

  // Derive the active live race ticker headline with a stable key per race, tick, and event type.
  const currentHeadline = useMemo<TickerHeadlineItem | null>(() => {
    if (!selectedRace || !simulation || !activeTick) return null;
    const raceId = selectedRace.id;
    const safeTickIdx = activeTick.tickIndex;
    const markerLabel =
      selectedRace.discipline === 'QUARTER_HORSE'
        ? `${Math.round(activeTick.furlongMarker * 220)} yd`
        : `${activeTick.furlongMarker.toFixed(1)}f`;
    const subLabel = `${markerLabel} · ${formatClock(activeTick.leaderElapsedSeconds)} · ${activeTick.paceHeat} PACE`;

    const leader = activeTick.runners.find((r) => r.rank === 1) ?? activeTick.runners[0] ?? null;
    const runnerUp = activeTick.runners.find((r) => r.rank === 2) ?? null;
    const prevLeader = previousTick
      ? previousTick.runners.find((r) => r.rank === 1) ?? previousTick.runners[0] ?? null
      : null;
    const leadChanged = Boolean(leader && prevLeader && leader.horseId !== prevLeader.horseId);

    if (isFinished && simulation.inquiryTriggered) {
      return {
        key: `${raceId}-${safeTickIdx}-STEWARDS_INQUIRY`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: 'STEWARDS_INQUIRY',
        badgeLabel: "STEWARDS' INQUIRY",
        headlineText: `Inquiry lodged at the wire — ${leader?.horseName ?? 'Leader'} under review (${simulation.winningMarginLabel}).`,
        subLabel,
        severity: 'CRITICAL',
        isHighlight: true,
      };
    }

    if (isFinished && simulation.isPhotoFinish) {
      return {
        key: `${raceId}-${safeTickIdx}-PHOTO_FINISH`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: 'PHOTO_FINISH',
        badgeLabel: 'PHOTO FINISH',
        headlineText: `Camera called! ${leader?.horseName ?? 'Leader'} noses ${runnerUp?.horseName ?? 'challenger'} by ${simulation.winningMarginLabel}.`,
        subLabel,
        severity: 'HIGHLIGHT',
        isHighlight: true,
      };
    }

    const criticalEvent = activeTick.events.find((ev) => ev.severity === 'CRITICAL');
    if (criticalEvent) {
      return {
        key: `${raceId}-${safeTickIdx}-${criticalEvent.kind}`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: criticalEvent.kind,
        badgeLabel: criticalEvent.kind.replace(/_/g, ' '),
        headlineText: criticalEvent.description,
        subLabel,
        severity: 'CRITICAL',
        isHighlight: true,
      };
    }

    const firstEvent = activeTick.events[0];
    if (firstEvent && (HIGHLIGHT_EVENT_KINDS.has(firstEvent.kind) || !leadChanged)) {
      const isHighlighted = HIGHLIGHT_EVENT_KINDS.has(firstEvent.kind);
      return {
        key: `${raceId}-${safeTickIdx}-${firstEvent.kind}`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: firstEvent.kind,
        badgeLabel: firstEvent.kind.replace(/_/g, ' '),
        headlineText: firstEvent.description,
        subLabel,
        severity: isHighlighted ? 'HIGHLIGHT' : 'NORMAL',
        isHighlight: isHighlighted,
      };
    }

    if (leadChanged && leader) {
      return {
        key: `${raceId}-${safeTickIdx}-LEAD_CHANGE`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: 'LEAD_CHANGE',
        badgeLabel: 'LEAD CHANGE',
        headlineText: `${leader.horseName} overtakes ${prevLeader?.horseName ?? 'the pace'} to take command!`,
        subLabel,
        severity: 'HIGHLIGHT',
        isHighlight: true,
      };
    }

    if (isFinished && leader) {
      return {
        key: `${raceId}-${safeTickIdx}-OFFICIAL_FINISH`,
        raceId,
        tickIndex: safeTickIdx,
        eventType: 'OFFICIAL_FINISH',
        badgeLabel: 'FINISH',
        headlineText: `${leader.horseName} hits the wire first by ${simulation.winningMarginLabel}.`,
        subLabel,
        severity: 'HIGHLIGHT',
        isHighlight: true,
      };
    }

    return {
      key: `${raceId}-${safeTickIdx}-FURLONG_CALL`,
      raceId,
      tickIndex: safeTickIdx,
      eventType: 'FURLONG_CALL',
      badgeLabel: `${markerLabel.toUpperCase()} CALL`,
      headlineText: leader
        ? `${leader.horseName} leads${runnerUp ? ` ahead of ${runnerUp.horseName}` : ''} on a ${activeTick.paceHeat.toLowerCase()} pace.`
        : 'Field breaking cleanly down the course.',
      subLabel,
      severity: 'NORMAL',
      isHighlight: false,
    };
  }, [selectedRace, simulation, activeTick, previousTick, isFinished]);

  // Buffer superseded ticker headlines for 220ms so exit transitions complete smoothly.
  useEffect(() => {
    if (!currentHeadline) {
      previousHeadlineRef.current = null;
      setOutgoingHeadline(null);
      return;
    }

    const prev = previousHeadlineRef.current;
    if (prev && prev.key !== currentHeadline.key) {
      if (isInstantRender) {
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current);
          exitTimerRef.current = null;
        }
        setOutgoingHeadline(null);
      } else {
        setOutgoingHeadline(prev);
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current);
        }
        exitTimerRef.current = window.setTimeout(() => {
          setOutgoingHeadline(null);
          exitTimerRef.current = null;
        }, TICKER_EXIT_BUFFER_MS);
      }
    }

    previousHeadlineRef.current = currentHeadline;
  }, [currentHeadline, isInstantRender]);

  // Build stable-keyed recent furlong callouts (up to 4 most recent events up to current tick).
  const recentTickerCallouts = useMemo<RecentTickerCalloutItem[]>(() => {
    if (!selectedRace || !simulation) return [];
    const raceId = selectedRace.id;
    const collected: RecentTickerCalloutItem[] = [];
    const maxTick = Math.min(tickIndex, simulation.ticks.length - 1);

    for (let t = maxTick; t >= 0 && collected.length < 4; t -= 1) {
      const tick = simulation.ticks[t];
      if (!tick || tick.events.length === 0) continue;
      const seenKinds = new Map<SimulationEventKind, number>();
      for (const ev of tick.events) {
        const count = seenKinds.get(ev.kind) ?? 0;
        seenKinds.set(ev.kind, count + 1);
        const keySuffix = count === 0 ? ev.kind : `${ev.kind}-${count}`;
        collected.push({
          key: `${raceId}-${tick.tickIndex}-${keySuffix}`,
          tickIndex: tick.tickIndex,
          eventType: ev.kind,
          furlong: ev.furlong,
          severity: ev.severity,
          description: ev.description,
          isCurrentTick: t === maxTick,
          isHighlight:
            ev.severity === 'CRITICAL' || HIGHLIGHT_EVENT_KINDS.has(ev.kind),
        });
        if (collected.length >= 4) break;
      }
    }

    return collected;
  }, [selectedRace, simulation, tickIndex]);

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
    playStewardGavel();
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
                    {r.results.length > 0
                      ? 'OFFICIAL'
                      : formatRaceDistanceLabel(r.distanceFurlongs, r.discipline)}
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
                      {formatRaceDistanceLabel(selectedRace.distanceFurlongs, selectedRace.discipline)}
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
                          setIsInstantRender(false);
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
                            clearTickerTimers();
                            setOutgoingHeadline(null);
                            setIsInstantRender(true);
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
                      <span
                        className={`inline-flex items-center gap-1 rounded bg-[#c59b27] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f291e] ${
                          isInstantRender ? 'race-ticker-static' : 'race-ticker-enter race-ticker-highlight'
                        }`}
                      >
                        <Camera className="h-3 w-3" />
                        PHOTO · {simulation.winningMarginLabel.toUpperCase()}
                      </span>
                    )}
                    {isFinished && simulation?.inquiryTriggered && (
                      <span
                        className={`inline-flex items-center gap-1 rounded bg-[#8b2635] px-2 py-0.5 font-mono text-[10px] font-bold text-white border border-[#c59b27]/80 ${
                          isInstantRender ? 'race-ticker-static' : 'race-ticker-enter race-ticker-highlight'
                        }`}
                      >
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
                    <p className="text-[10px] text-[#9aa7b0] uppercase">
                      {selectedRace.discipline === 'QUARTER_HORSE' ? 'Yards' : 'Progress'}
                    </p>
                    <p className="text-xl font-bold text-[#ddb74b]">
                      {selectedRace.discipline === 'QUARTER_HORSE'
                        ? `${Math.round((activeTick?.furlongMarker ?? 0) * 220)} / ${Math.round(selectedRace.distanceFurlongs * 220)} yd`
                        : `${(activeTick?.furlongMarker ?? 0).toFixed(1)} / ${formatRaceDistanceLabel(selectedRace.distanceFurlongs, selectedRace.discipline)}`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Upgraded Live SVG Track Surface (Silks, Pace Heat, Telemetry Bar) */}
              <LiveOvalTrackSvg
                race={selectedRace}
                course={selectedCourse}
                runners={
                  activeTick?.runners ??
                  selectedRace.entries.map((e, i): RunnerTickSnapshot => ({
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
                  }))
                }
                paceHeat={activeTick?.paceHeat ?? 'SLOW'}
                trackColor={trackColor}
                isPhotoFinish={Boolean(simulation?.isPhotoFinish)}
                isFinished={isFinished}
                winningMarginLabel={simulation?.winningMarginLabel}
                jockeyNameByHorseId={
                  new Map(
                    selectedRace.entries.map((e) => [
                      e.horseId,
                      humansById.get(e.jockeyOrDriverId)?.name ?? 'Licensed Rider',
                    ])
                  )
                }
              />

              {/* Scrubber, Live Ticker Headline & Recent Furlong Callouts */}
              {simulation && (
                <div
                  className={`mt-4 space-y-3 ${
                    speed === 2 ? 'race-ticker-speed-2x' : 'race-ticker-speed-1x'
                  }`}
                >
                  {/* Animated Live Race Ticker Headline (outgoing exit buffer + keyed enter) */}
                  {currentHeadline && (
                    <div
                      className={`relative overflow-hidden rounded-xl border min-h-[60px] bg-[#0f291e] px-4 py-3 ${
                        currentHeadline.severity === 'CRITICAL'
                          ? 'border-[#c59b27]'
                          : currentHeadline.isHighlight
                            ? 'border-[#c59b27]/80'
                            : 'border-[#36454e]'
                      } ${
                        !isInstantRender && currentHeadline.isHighlight
                          ? 'race-ticker-highlight'
                          : ''
                      }`}
                      aria-live="polite"
                    >
                      {!isInstantRender &&
                        outgoingHeadline &&
                        outgoingHeadline.key !== currentHeadline.key && (
                          <div
                            key={`exit-${outgoingHeadline.key}`}
                            aria-hidden="true"
                            className="race-ticker-exit absolute inset-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                                  outgoingHeadline.severity === 'CRITICAL'
                                    ? 'bg-[#8b2635] text-[#f8f5ee]'
                                    : outgoingHeadline.isHighlight
                                      ? 'bg-[#c59b27] text-[#0f291e]'
                                      : 'bg-[#253036] text-[#ddb74b]'
                                }`}
                              >
                                {outgoingHeadline.badgeLabel}
                              </span>
                              <p className="truncate font-mono text-xs sm:text-sm font-medium text-[#f8f5ee]">
                                {outgoingHeadline.headlineText}
                              </p>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-[#c8d0d6]">
                              {outgoingHeadline.subLabel}
                            </span>
                          </div>
                        )}

                      <div
                        key={currentHeadline.key}
                        className={`relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 ${
                          isInstantRender ? 'race-ticker-static' : 'race-ticker-enter'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider ${
                              currentHeadline.severity === 'CRITICAL'
                                ? 'bg-[#8b2635] text-[#f8f5ee]'
                                : currentHeadline.isHighlight
                                  ? 'bg-[#c59b27] text-[#0f291e]'
                                  : 'bg-[#253036] text-[#ddb74b]'
                            }`}
                          >
                            {currentHeadline.badgeLabel}
                          </span>
                          <p className="truncate font-mono text-xs sm:text-sm font-semibold text-[#f8f5ee]">
                            {currentHeadline.headlineText}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[#ddb74b]">
                          {currentHeadline.subLabel}
                        </span>
                      </div>
                    </div>
                  )}

                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, simulation.ticks.length - 1)}
                    value={tickIndex}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setIsInstantRender(true);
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

                  {/* Keyed Recent Furlong Callout Feed */}
                  {recentTickerCallouts.length > 0 && (
                    <div className="rounded-lg border border-[#c59b27]/40 bg-[#253036] px-3.5 py-2.5 space-y-1.5">
                      {recentTickerCallouts.map((callout) => (
                        <div
                          key={callout.key}
                          className={`rounded-md border px-2.5 py-1.5 font-mono text-xs text-[#f8f5ee] ${
                            callout.severity === 'CRITICAL'
                              ? 'border-[#c59b27]/80 bg-[#0f291e]/90'
                              : callout.isCurrentTick
                                ? 'border-[#c59b27]/50 bg-[#0f291e]/70'
                                : 'border-transparent bg-transparent opacity-80'
                          } ${
                            isInstantRender
                              ? 'race-ticker-static'
                              : callout.isCurrentTick
                                ? `race-ticker-enter ${callout.isHighlight ? 'race-ticker-highlight' : ''}`
                                : ''
                          }`}
                        >
                          <span
                            className={
                              callout.severity === 'CRITICAL'
                                ? 'text-[#f28b97] font-bold'
                                : 'text-[#ddb74b] font-bold'
                            }
                          >
                            [{callout.furlong}f {callout.eventType}]
                          </span>{' '}
                          {callout.description}
                        </div>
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
                      <th className="py-2.5 px-3">Aptitude Fit (S–G)</th>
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
                      const apt = horse
                        ? horse.aptitudes ??
                          deriveDeterministicAptitudes({
                            id: horse.id,
                            discipline: horse.discipline,
                            preferredSurface: horse.preferredSurface,
                            optimalDistanceFurlongs: horse.optimalDistanceFurlongs,
                            runningStyle: horse.runningStyle,
                            stats: horse.stats,
                          })
                        : null;
                      const fit =
                        apt && horse && selectedCourse
                          ? computeAptitudeRaceScaling(apt, {
                              surface: selectedCourse.surface,
                              distanceFurlongs: selectedRace.distanceFurlongs,
                              runningStyle: horse.runningStyle,
                              discipline: selectedRace.discipline,
                            })
                          : null;
                      const fitPct = fit
                        ? Math.round(
                            ((fit.surfaceMult +
                              fit.distanceMult +
                              fit.styleMult +
                              fit.disciplineMult) /
                              4) *
                              100
                          )
                        : null;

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
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-serif font-bold text-[#0f291e]">
                                {horse?.name ?? item.entry.horseId}
                              </p>
                              {horse?.nickRating === 'GOLD_NICK' && (
                                <span className="rounded bg-[#c59b27] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0f291e]">
                                  GOLD NICK
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#707873]">
                              {horse ? `${horse.sire} × ${horse.dam}` : '—'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            {fit && fitPct !== null ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1 font-mono text-[9px] font-bold">
                                  <span
                                    className={`rounded px-1.5 py-0.5 ${aptitudeChipCls(fit.surfaceGrade)}`}
                                    title="Surface Aptitude"
                                  >
                                    SRF {fit.surfaceGrade}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 ${aptitudeChipCls(fit.distanceGrade)}`}
                                    title="Distance Band Aptitude"
                                  >
                                    DST {fit.distanceGrade}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 ${aptitudeChipCls(fit.styleGrade)}`}
                                    title="Running Style Aptitude"
                                  >
                                    STY {fit.styleGrade}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 ${aptitudeChipCls(fit.disciplineGrade)}`}
                                    title="Discipline Aptitude"
                                  >
                                    DSC {fit.disciplineGrade}
                                  </span>
                                </div>
                                <p
                                  className={`font-mono text-[10px] font-bold ${
                                    fitPct >= 98
                                      ? 'text-[#1e6f4e]'
                                      : fitPct >= 88
                                        ? 'text-[#8c6b14]'
                                        : 'text-[#8b2635]'
                                  }`}
                                >
                                  {fitPct}% Fit ({fit.speedMultiplier.toFixed(2)}× Spd)
                                </p>
                              </div>
                            ) : (
                              <span className="font-mono text-xs text-[#707873]">—</span>
                            )}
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
