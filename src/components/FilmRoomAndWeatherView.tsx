/**
 * Turf & Track Commissioner — Stewards' Film Room & Regional Weather Radar View
 * Two-tab Heritage Turf Club & Stewards' Stand workspace:
 *   1. Stewards' Film Room — inline SVG head-on lane diagram with frame scrubber,
 *      jockey testimony card, matched precedent citation badge, and ruling controls.
 *   2. Weather & Surface Radar — 5-region storm tracker, rainfall/penetrometer
 *      telemetry impact preview, Off-the-Turf switches, and 1-week card postponements.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CloudRain,
  Droplets,
  Film,
  Gavel,
  RefreshCw,
  Scale,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { getCourseCapitalModifiers } from '../engine/academyCapitalEngine';
import {
  findMatchingPrecedent,
  getWeatherFrontTelemetryDelta,
  INCIDENT_CATEGORY_LABELS,
  isTurfUnsafeForRacing,
  PROTEST_RULING_LABELS,
  WEATHER_INTENSITY_LABELS,
} from '../engine/filmRoomWeatherEngine';
import { playStewardGavel } from '../engine/soundEngine';
import type { ProtestRuling, WeatherFrontIntensity } from '../types/filmRoomAndWeather';
import type { TravelRegion } from '../types/expansion';

type FilmWeatherTab = 'FILM_ROOM' | 'WEATHER_RADAR';

const REGION_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

const INTENSITY_BADGE_STYLE: Record<WeatherFrontIntensity, string> = {
  PASSING_SHOWER: 'border-[#4b7c96] bg-[#172f3b] text-[#9ecbe0]',
  HEAVY_FRONT: 'border-[#c59b27] bg-[#362b0f] text-[#f0ce6e]',
  CYCLONE_DELUGE: 'border-[#b33949] bg-[#3b151a] text-[#f2a2ac]',
};

export const FilmRoomAndWeatherView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    horses,
    humans,
    racecourses,
    schedule,
    protestCases,
    precedentLog,
    weatherFronts,
    surfaceSwitches,
    capitalProjects,
    ruleOnProtestHearing,
    issueSurfaceSwitch,
    postponeRaceOneWeek,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<FilmWeatherTab>('FILM_ROOM');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    protestCases[0]?.id ?? null
  );
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const horsesById = useMemo(() => new Map(horses.map((h) => [h.id, h])), [horses]);
  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);
  const coursesById = useMemo(() => new Map(racecourses.map((c) => [c.id, c])), [racecourses]);
  const racesById = useMemo(() => new Map(schedule.map((r) => [r.id, r])), [schedule]);

  const activeCase = useMemo(() => {
    if (selectedCaseId) {
      const hit = protestCases.find((p) => p.id === selectedCaseId);
      if (hit) return hit;
    }
    return protestCases[0] ?? null;
  }, [protestCases, selectedCaseId]);

  const clampedFrameIdx = activeCase
    ? Math.min(Math.max(0, frameIndex), Math.max(0, activeCase.frames.length - 1))
    : 0;
  const activeFrame = activeCase?.frames[clampedFrameIdx] ?? null;

  const matchedPrecedent = useMemo(() => {
    if (!activeCase) return null;
    if (activeCase.priorMatchingPrecedentId) {
      return (
        precedentLog.find((p) => p.id === activeCase.priorMatchingPrecedentId) ??
        findMatchingPrecedent(
          activeCase.category,
          activeCase.marginAtWireLengths,
          precedentLog
        )
      );
    }
    return findMatchingPrecedent(
      activeCase.category,
      activeCase.marginAtWireLengths,
      precedentLog
    );
  }, [activeCase, precedentLog]);

  const openCount = protestCases.filter((p) => p.ruling === 'OPEN').length;
  const activeStormsCount = weatherFronts.filter(
    (f) => currentWeek >= f.startWeek && currentWeek < f.startWeek + f.durationWeeks
  ).length;
  const unsafeTurfCourses = racecourses.filter((c) => isTurfUnsafeForRacing(c));

  const upcomingTurfRaces = useMemo(() => {
    return schedule
      .filter((r) => {
        if (r.results.length > 0 || r.week < currentWeek) return false;
        const c = coursesById.get(r.racecourseId);
        return c?.surface === 'TURF';
      })
      .sort((a, b) => a.week - b.week)
      .slice(0, 10);
  }, [schedule, currentWeek, coursesById]);

  const notify = (message: string) => {
    setActionToast(message);
    window.setTimeout(() => setActionToast(null), 3200);
  };

  const handleRule = (ruling: Exclude<ProtestRuling, 'OPEN'>) => {
    if (!activeCase || activeCase.ruling !== 'OPEN') return;
    ruleOnProtestHearing(activeCase.id, ruling);
    playStewardGavel();
    notify(`Ruling recorded: ${PROTEST_RULING_LABELS[ruling]}.`);
  };

  const handleSwitchSurface = (raceId: string, target: 'DIRT' | 'SYNTHETIC') => {
    issueSurfaceSwitch(raceId, target);
    notify(`Issued Off-the-Turf relocation order to ${target}.`);
  };

  const handlePostpone = (raceId: string) => {
    postponeRaceOneWeek(raceId);
    notify('Fixture postponed by 1 week for safety review.');
  };

  // SVG head-on lane mapping: lateralLaneOffset -3 (rail, x=70) to +3 (outer, x=390)
  const laneToX = (offset: number): number => 230 + Math.max(-3, Math.min(3, offset)) * 52;
  const respondentX = activeFrame ? laneToX(activeFrame.lateralLaneOffset) : 230;
  const appellantOffset = activeFrame
    ? activeFrame.lateralLaneOffset >= 0
      ? Math.max(-2.6, activeFrame.lateralLaneOffset - 0.9)
      : Math.min(2.6, activeFrame.lateralLaneOffset + 0.9)
    : -0.9;
  const appellantX = laneToX(appellantOffset);
  const contactHigh = (activeFrame?.contactSeverity ?? 0) >= 60;

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1c201e]">
      {/* Heritage Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27] px-4 sm:px-8 py-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#ddb74b]">
              Stewards&apos; Stand · Telemetry &amp; Weather Authority · S{seasonYear} W{currentWeek}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold mt-1">
              Film Room &amp; Weather Radar
            </h1>
            <p className="text-sm text-[#f8f5ee]/80 mt-1 max-w-2xl">
              Review head-on replay frames against historical commission precedents and manage
              multi-week regional storm fronts with Off-the-Turf relocations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 font-mono text-xs tabular-nums">
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Open Protests</p>
              <p className="font-bold text-lg text-[#f8f5ee]">{openCount}</p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Precedents</p>
              <p className="font-bold text-lg text-[#f8f5ee]">{precedentLog.length}</p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Active Fronts</p>
              <p className="font-bold text-lg text-[#f8f5ee]">{activeStormsCount}</p>
            </div>
            <div className="rounded-xl border border-[#c59b27]/50 bg-[#091b13] px-3.5 py-2">
              <p className="text-[10px] text-[#ddb74b] uppercase">Turf Alerts</p>
              <p className={`font-bold text-lg ${unsafeTurfCourses.length > 0 ? 'text-[#f2a2ac]' : 'text-[#89d6a5]'}`}>
                {unsafeTurfCourses.length}
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="max-w-7xl mx-auto mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('FILM_ROOM')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'FILM_ROOM'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <Film className="h-4 w-4" />
            Stewards&apos; Film Room ({protestCases.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('WEATHER_RADAR')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 font-mono text-xs font-bold transition-colors ${
              activeTab === 'WEATHER_RADAR'
                ? 'bg-[#c59b27] text-[#0f291e]'
                : 'bg-[#1a4331] text-[#f8f5ee] hover:bg-[#225640]'
            }`}
          >
            <CloudRain className="h-4 w-4" />
            Weather &amp; Surface Radar ({weatherFronts.length})
          </button>
        </div>
      </header>

      {actionToast && (
        <div className="max-w-7xl mx-auto px-4 sm:px-8 mt-4">
          <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b]">
            {actionToast}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {activeTab === 'FILM_ROOM' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Case Queue */}
            <aside className="lg:col-span-4 space-y-3">
              <div className="rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-serif text-lg font-bold text-[#0f291e]">Hearing Docket</h2>
                  <span className="font-mono text-[10px] uppercase text-[#6a726c]">
                    {openCount} Open
                  </span>
                </div>
                {protestCases.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#c9bfa8] bg-[#f8f5ee] p-5 text-center space-y-1.5">
                    <Scale className="h-6 w-6 mx-auto text-[#8c6b14]" />
                    <p className="font-serif font-bold text-sm text-[#0f291e]">
                      No Protest Hearings Filed
                    </p>
                    <p className="text-xs text-[#4f5752]">
                      Run races on Race Day. Close photo finishes and stretch interference
                      automatically generate 5–6 frame head-on film cases here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                    {protestCases.map((pc) => {
                      const race = racesById.get(pc.raceId);
                      const isActive = activeCase?.id === pc.id;
                      return (
                        <button
                          key={pc.id}
                          type="button"
                          onClick={() => {
                            setSelectedCaseId(pc.id);
                            setFrameIndex(0);
                          }}
                          className={`w-full text-left rounded-xl border p-3 transition-colors ${
                            isActive
                              ? 'border-[#c59b27] bg-[#f5ebd0]/60'
                              : 'border-[#e0d8c8] bg-[#f8f5ee] hover:bg-[#efe9dc]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                              W{pc.week} · {INCIDENT_CATEGORY_LABELS[pc.category]}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold ${
                                pc.ruling === 'OPEN'
                                  ? 'bg-[#8b2635] text-[#f8f5ee]'
                                  : 'bg-[#0f291e] text-[#ddb74b]'
                              }`}
                            >
                              {pc.ruling === 'OPEN' ? 'OPEN' : PROTEST_RULING_LABELS[pc.ruling]}
                            </span>
                          </div>
                          <p className="font-serif text-sm font-bold text-[#0f291e] mt-1">
                            {race?.name ?? pc.raceId}
                          </p>
                          <p className="font-mono text-[11px] text-[#4f5752] tabular-nums">
                            Margin: {pc.marginAtWireLengths.toFixed(2)}L · {pc.frames.length} frames
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Commission Precedent Ledger */}
              <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-4 shadow-md">
                <h3 className="font-serif text-base font-bold text-[#f8f5ee] flex items-center gap-2 mb-3">
                  <ShieldCheck className="h-4 w-4 text-[#c59b27]" />
                  Precedent Log ({precedentLog.length})
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {precedentLog.slice(0, 8).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-[#36454e] bg-[#141a1e] p-2.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono">
                        <span className="text-[#ddb74b] font-bold">
                          {INCIDENT_CATEGORY_LABELS[entry.category]}
                        </span>
                        <span className="text-[#9aa7b0] tabular-nums">
                          {entry.seasonYear} · &le;{entry.marginThresholdLengths.toFixed(2)}L
                        </span>
                      </div>
                      <p className="text-[#d6dde2] mt-1">{entry.citationLabel}</p>
                      <p className="font-mono text-[10px] text-[#89d6a5] mt-0.5">
                        {PROTEST_RULING_LABELS[entry.ruling]}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* Head-On Replay Viewer & Ruling Desk */}
            <section className="lg:col-span-8 space-y-4">
              {activeCase && activeFrame ? (
                <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-lg">
                  <div className="bg-[#0f291e] px-5 py-4 border-b border-[#c59b27]/60 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                        Head-On Replay Camera · {INCIDENT_CATEGORY_LABELS[activeCase.category]}
                      </p>
                      <h2 className="font-serif text-xl font-bold text-[#f8f5ee]">
                        {racesById.get(activeCase.raceId)?.name ?? activeCase.raceId}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                      <span className="rounded-full border border-[#c59b27] bg-[#091b13] px-3 py-1 text-[#ddb74b] font-bold">
                        Wire Margin: {activeCase.marginAtWireLengths.toFixed(2)}L
                      </span>
                      {activeCase.consistencyFlag && (
                        <span
                          className={`rounded-full px-3 py-1 font-bold ${
                            activeCase.consistencyFlag === 'ALIGNED'
                              ? 'bg-[#1a4331] text-[#89d6a5]'
                              : 'bg-[#8b2635] text-[#f8f5ee]'
                          }`}
                        >
                          {activeCase.consistencyFlag === 'ALIGNED'
                            ? 'PRECEDENT ALIGNED'
                            : 'REVERSES PRECEDENT'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline SVG Head-On Lane Diagram */}
                  <div className="p-5 space-y-4">
                    <div className="rounded-xl border border-[#36454e] bg-[#11171b] p-3">
                      <svg
                        viewBox="0 0 460 190"
                        className="w-full h-48 sm:h-56"
                        role="img"
                        aria-label="Head-on lateral lane replay diagram"
                      >
                        {/* Track lane background */}
                        <rect x="30" y="20" width="400" height="140" rx="8" fill="#182b22" stroke="#3c5447" strokeWidth="1.5" />
                        {/* Rail lines (-3 to +3) */}
                        {[-3, -2, -1, 0, 1, 2, 3].map((lane) => {
                          const x = laneToX(lane);
                          return (
                            <g key={lane}>
                              <line
                                x1={x}
                                y1="20"
                                x2={x}
                                y2="160"
                                stroke={lane === 0 ? '#c59b27' : lane === -3 ? '#f8f5ee' : '#355243'}
                                strokeWidth={lane === -3 ? 2.5 : 1}
                                strokeDasharray={lane === 0 ? '4 4' : undefined}
                                opacity={lane === -3 ? 0.9 : 0.65}
                              />
                              <text
                                x={x}
                                y="177"
                                textAnchor="middle"
                                fill="#9aa7b0"
                                fontSize="10"
                                fontFamily="monospace"
                              >
                                {lane === -3 ? 'RAIL' : lane === 3 ? 'OUT+3' : lane > 0 ? `+${lane}` : String(lane)}
                              </text>
                            </g>
                          );
                        })}
                        {/* Contact proximity halo */}
                        {contactHigh && (
                          <circle
                            cx={(respondentX + appellantX) / 2}
                            cy="92"
                            r="36"
                            fill="#b33949"
                            opacity="0.28"
                          />
                        )}
                        {/* Lateral drift arrow */}
                        <line
                          x1={230}
                          y1="50"
                          x2={respondentX}
                          y2="82"
                          stroke="#ddb74b"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                        {/* Appellant Marker */}
                        <g transform={`translate(${appellantX}, 98)`}>
                          <circle r="15" fill="#2c6f8e" stroke="#f8f5ee" strokeWidth="2" />
                          <text
                            y="4"
                            textAnchor="middle"
                            fill="#f8f5ee"
                            fontSize="9"
                            fontWeight="bold"
                            fontFamily="monospace"
                          >
                            APP
                          </text>
                        </g>
                        {/* Respondent Marker */}
                        <g transform={`translate(${respondentX}, 82)`}>
                          <circle
                            r="16"
                            fill={contactHigh ? '#b33949' : '#c59b27'}
                            stroke="#0f291e"
                            strokeWidth="2"
                          />
                          <text
                            y="4"
                            textAnchor="middle"
                            fill="#0f291e"
                            fontSize="9"
                            fontWeight="bold"
                            fontFamily="monospace"
                          >
                            RES
                          </text>
                        </g>
                        {/* Telemetry HUD overlay */}
                        <text x="42" y="38" fill="#ddb74b" fontSize="10" fontFamily="monospace" fontWeight="bold">
                          FURLONG {activeFrame.furlongMark.toFixed(1)}
                        </text>
                        <text x="418" y="38" textAnchor="end" fill={contactHigh ? '#f2a2ac' : '#89d6a5'} fontSize="10" fontFamily="monospace" fontWeight="bold">
                          CONTACT {activeFrame.contactSeverity}/100
                        </text>
                      </svg>
                    </div>

                    {/* Frame Scrubber */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                        <span className="text-[#ddb74b]">
                          Frame {clampedFrameIdx + 1} / {activeCase.frames.length}
                        </span>
                        <span className="text-[#9aa7b0]">
                          Lateral Path Offset: {activeFrame.lateralLaneOffset >= 0 ? '+' : ''}
                          {activeFrame.lateralLaneOffset.toFixed(1)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, activeCase.frames.length - 1)}
                        value={clampedFrameIdx}
                        onChange={(e) => setFrameIndex(Number(e.target.value))}
                        aria-label="Replay frame scrubber"
                        className="w-full accent-[#c59b27] cursor-pointer"
                      />
                      <p className="rounded-lg border border-[#36454e] bg-[#141a1e] px-3.5 py-2.5 text-sm text-[#e6ebf0]">
                        {activeFrame.stewardNote}
                      </p>
                    </div>

                    {/* Parties & Testimony */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#d5ccba] bg-[#f8f5ee] text-[#1c201e] p-4">
                        <p className="font-mono text-[10px] font-bold uppercase text-[#8c6b14]">
                          Jockey / Driver Testimony
                        </p>
                        <p className="font-serif text-sm italic mt-1.5 text-[#0f291e]">
                          {activeCase.jockeyTestimony}
                        </p>
                        <div className="mt-3 pt-2 border-t border-[#e0d8c8] font-mono text-[11px] space-y-0.5 text-[#4f5752]">
                          <p>
                            Respondent:{' '}
                            <span className="font-bold text-[#0f291e]">
                              {horsesById.get(activeCase.respondentHorseId)?.name ?? activeCase.respondentHorseId}
                            </span>{' '}
                            ({humansById.get(activeCase.respondentActorId)?.name ?? 'Rider'})
                          </p>
                          <p>
                            Appellant:{' '}
                            <span className="font-bold text-[#0f291e]">
                              {horsesById.get(activeCase.appellantHorseId)?.name ?? activeCase.appellantHorseId}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#c59b27]/60 bg-[#26200f] text-[#f8f5ee] p-4">
                        <p className="font-mono text-[10px] font-bold uppercase text-[#ddb74b]">
                          Matched Precedent Citation
                        </p>
                        {matchedPrecedent ? (
                          <div className="mt-1.5 space-y-1.5">
                            <p className="font-serif text-sm font-bold text-[#f8f5ee]">
                              {matchedPrecedent.citationLabel}
                            </p>
                            <p className="font-mono text-[11px] text-[#ddb74b] tabular-nums">
                              Benchmark Ruling: {PROTEST_RULING_LABELS[matchedPrecedent.ruling]} (
                              &le;{matchedPrecedent.marginThresholdLengths.toFixed(2)}L)
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-[#d6dde2] mt-1.5">
                            No direct prior ruling in this category — your verdict establishes new
                            commission precedent.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Ruling Action Buttons */}
                    <div className="pt-2 border-t border-[#36454e] flex flex-wrap items-center justify-between gap-3">
                      <div className="font-mono text-xs text-[#9aa7b0]">
                        Current Verdict:{' '}
                        <span className="font-bold text-[#ddb74b]">
                          {PROTEST_RULING_LABELS[activeCase.ruling]}
                        </span>
                      </div>
                      {activeCase.ruling === 'OPEN' ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleRule('STANDS')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#5f8d72] bg-[#1a4331] px-4 py-2 font-mono text-xs font-bold text-[#f8f5ee] hover:bg-[#245a42]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Result Stands
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRule('FINE_ONLY')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#c59b27] bg-[#362b0f] px-4 py-2 font-mono text-xs font-bold text-[#f0ce6e] hover:bg-[#4b3b15]"
                          >
                            <Gavel className="h-3.5 w-3.5" />
                            Fine Only ($12.5k)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRule('DISQUALIFIED_AND_PLACED')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#8b2635] px-4 py-2 font-mono text-xs font-bold text-[#f8f5ee] hover:bg-[#a32e3f]"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            DQ &amp; Place Behind
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-[#89d6a5] font-bold">
                          Verdict logged to permanent precedent record.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-10 text-center space-y-2">
                  <Film className="h-10 w-10 mx-auto text-[#c59b27]" />
                  <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                    Film Room Ready for Race Day
                  </h2>
                  <p className="text-sm text-[#4f5752] max-w-md mx-auto">
                    When a close photo finish or interference incident triggers on Race Day, its
                    head-on lane frames and jockey testimony will load here for review.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'WEATHER_RADAR' && (
          <div className="space-y-6">
            {/* 5-Region Storm Tracker */}
            <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
              {weatherFronts.map((front) => {
                const isActiveNow =
                  currentWeek >= front.startWeek &&
                  currentWeek < front.startWeek + front.durationWeeks;
                const endWeek = front.startWeek + front.durationWeeks - 1;
                return (
                  <div
                    key={front.id}
                    className={`rounded-2xl border p-4 shadow-sm flex flex-col justify-between ${
                      isActiveNow
                        ? 'border-[#b33949] bg-[#1b2328] text-[#f8f5ee]'
                        : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase text-[#c59b27]">
                          {REGION_LABELS[front.region]}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${INTENSITY_BADGE_STYLE[front.intensity]}`}
                        >
                          {WEATHER_INTENSITY_LABELS[front.intensity]}
                        </span>
                      </div>
                      <h3 className="font-serif text-base font-bold mt-2">{front.name}</h3>
                      <p className={`font-mono text-[11px] mt-1 tabular-nums ${isActiveNow ? 'text-[#f2a2ac]' : 'text-[#4f5752]'}`}>
                        {isActiveNow ? 'ACTIVE NOW · ' : 'Forecast: '}W{front.startWeek}–W{endWeek} ({front.durationWeeks} wk)
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-current/15 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <Droplets className="h-3.5 w-3.5 text-[#5ea1c4]" />
                        <span>{front.rainfallInches.toFixed(1)} in</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Wind className="h-3.5 w-3.5 text-[#ddb74b]" />
                        <span>{front.windGustMph} mph</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Per-Course Telemetry Impact Preview */}
            <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
              <div className="px-5 py-4 border-b border-[#36454e] flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">
                  Course Moisture &amp; Penetrometer Impact Preview (W{currentWeek})
                </h2>
                <span className="font-mono text-[10px] uppercase text-[#ddb74b]">
                  Capital drainage &amp; synthetic strips dampen rainfall pushes
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs tabular-nums">
                  <thead className="bg-[#141a1e] text-[#9aa7b0] uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Racecourse</th>
                      <th className="px-4 py-2.5">Region</th>
                      <th className="px-4 py-2.5">Surface</th>
                      <th className="px-4 py-2.5">Going / Pen</th>
                      <th className="px-4 py-2.5">Moisture</th>
                      <th className="px-4 py-2.5">Storm Delta</th>
                      <th className="px-4 py-2.5">Protection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#36454e]">
                    {racecourses.map((course) => {
                      const delta = getWeatherFrontTelemetryDelta({
                        course,
                        week: currentWeek,
                        weatherFronts,
                        capitalProjects,
                      });
                      const mods = getCourseCapitalModifiers(course.id, capitalProjects);
                      const unsafe = isTurfUnsafeForRacing(course);
                      return (
                        <tr key={course.id} className={unsafe ? 'bg-[#3b151a]/45' : ''}>
                          <td className="px-4 py-2.5 font-serif text-sm font-bold text-[#f8f5ee]">
                            {course.name}
                          </td>
                          <td className="px-4 py-2.5 text-[#9aa7b0]">
                            {REGION_LABELS[course.homeRegion]}
                          </td>
                          <td className="px-4 py-2.5">{course.surface}</td>
                          <td className="px-4 py-2.5">
                            {course.currentGoing} ({course.telemetry.penetrometerReading.toFixed(1)})
                          </td>
                          <td className="px-4 py-2.5">
                            {course.telemetry.moisturePercent.toFixed(1)}%
                          </td>
                          <td className="px-4 py-2.5">
                            {delta.activeFront ? (
                              <span className="text-[#f2a2ac] font-bold">
                                +{delta.moistureAdd.toFixed(1)}% / +{delta.penetrometerAdd.toFixed(2)} pen
                              </span>
                            ) : (
                              <span className="text-[#89d6a5]">Dry</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {mods.hasSyntheticStrip || course.surface === 'SYNTHETIC' ? (
                              <span className="text-[#9ecbe0]">Synthetic (75% damp)</span>
                            ) : mods.hasSubDrainage ? (
                              <span className="text-[#ddb74b]">Sub-Drainage (45% damp)</span>
                            ) : (
                              <span className="text-[#9aa7b0]">Standard</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Off-the-Turf & Postponement Action Board */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-5 shadow-sm">
                <h2 className="font-serif text-lg font-bold text-[#0f291e] mb-3">
                  Upcoming Turf Fixtures — Switch or Postpone
                </h2>
                {upcomingTurfRaces.length === 0 ? (
                  <p className="text-xs text-[#4f5752]">
                    No upcoming unrun turf fixtures remain in the current schedule.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingTurfRaces.map((race) => {
                      const course = coursesById.get(race.racecourseId);
                      const unsafe = course ? isTurfUnsafeForRacing(course) : false;
                      return (
                        <div
                          key={race.id}
                          className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                            unsafe
                              ? 'border-[#b33949] bg-[#f7e4e7]/65'
                              : 'border-[#e0d8c8] bg-[#f8f5ee]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 font-mono text-[10px] font-bold">
                              <span className="text-[#8c6b14]">W{race.week} · {race.grade}</span>
                              {unsafe && (
                                <span className="rounded-full bg-[#8b2635] px-2 py-0.5 text-[#f8f5ee]">
                                  UNSAFE TURF
                                </span>
                              )}
                            </div>
                            <p className="font-serif text-sm font-bold text-[#0f291e]">
                              {race.name}
                            </p>
                            <p className="font-mono text-[11px] text-[#4f5752]">
                              {course?.name ?? race.racecourseId} ·{' '}
                              {course?.telemetry.penetrometerReading.toFixed(1) ?? '—'} pen ·{' '}
                              {course?.telemetry.moisturePercent.toFixed(1) ?? '—'}% moisture
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSwitchSurface(race.id, 'DIRT')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Off-Turf: Dirt
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSwitchSurface(race.id, 'SYNTHETIC')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#4b7c96] bg-[#e9f2f7] px-3 py-1.5 font-mono text-[10px] font-bold text-[#1e4a63] hover:bg-[#d7e8f2]"
                            >
                              Synthetic
                            </button>
                            <button
                              type="button"
                              disabled={race.week >= 48}
                              onClick={() => handlePostpone(race.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] disabled:opacity-40"
                            >
                              <CalendarClock className="h-3 w-3" />
                              +1 Wk
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Surface Switch Audit Log */}
              <div className="lg:col-span-5 rounded-2xl border border-[#d5ccba] bg-[#fffcf7] p-5 shadow-sm">
                <h2 className="font-serif text-lg font-bold text-[#0f291e] mb-3">
                  Surface Switch Ledger ({surfaceSwitches.length})
                </h2>
                {surfaceSwitches.length === 0 ? (
                  <p className="text-xs text-[#4f5752]">
                    No Off-the-Turf relocation orders issued this season.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {surfaceSwitches.map((sw) => (
                      <div
                        key={sw.id}
                        className="rounded-xl border border-[#e0d8c8] bg-[#f8f5ee] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#8c6b14]">
                          <span>W{sw.week} · {coursesById.get(sw.racecourseId)?.name ?? sw.racecourseId}</span>
                          <span>
                            {sw.originalSurface} → {sw.switchedSurface}
                          </span>
                        </div>
                        <p className="font-serif font-bold text-[#0f291e]">
                          {racesById.get(sw.raceId)?.name ?? sw.raceId}
                        </p>
                        <p className="text-[#4f5752]">{sw.reason}</p>
                        <p className="font-mono text-[10px] text-[#0f291e] tabular-nums">
                          {sw.scratchedTurfSpecialistsCount} scratched · Est. handle retention{' '}
                          {sw.handleRetentionPct}%
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

export default FilmRoomAndWeatherView;
