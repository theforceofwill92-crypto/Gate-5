/**
 * Turf & Track Commissioner — Live SVG Oval & Straightaway Track Visualizer
 * Features authentic color-blocked jockey silks badges, pace-heat perimeter aura,
 * leader spotlight ring, steeplechase obstacles, harness sulkies, photo-finish
 * laser wire, furlong poles, and interactive runner telemetry selection.
 */

import React, { useMemo, useState } from 'react';
import { Activity, Camera, Flame, Gauge, Zap } from 'lucide-react';
import type { FurlongTickSnapshot, RunnerTickSnapshot } from '../engine/raceSimulator';
import { formatRaceDistanceLabel } from '../types/aptitudesAndTracks';
import type { Discipline, Racecourse, ScheduledRace } from '../types/racing';

export type PaceHeatLevel = FurlongTickSnapshot['paceHeat'];

export interface LiveOvalTrackSvgProps {
  race: ScheduledRace;
  course: Racecourse;
  runners: RunnerTickSnapshot[];
  paceHeat: PaceHeatLevel;
  trackColor: string;
  isPhotoFinish: boolean;
  isFinished: boolean;
  winningMarginLabel?: string;
  jockeyNameByHorseId?: Map<string, string>;
}

interface SilkStyle {
  primary: string;
  secondary: string;
  pattern: 'SASH' | 'QUARTERED' | 'CHEVRON' | 'HALVED' | 'HOOPS';
}

const SILK_STYLES: SilkStyle[] = [
  { primary: '#8b2635', secondary: '#f8f5ee', pattern: 'SASH' },
  { primary: '#1f4e78', secondary: '#ddb74b', pattern: 'QUARTERED' },
  { primary: '#c59b27', secondary: '#0f291e', pattern: 'CHEVRON' },
  { primary: '#1e6f4e', secondary: '#f8f5ee', pattern: 'HALVED' },
  { primary: '#4a3560', secondary: '#ddb74b', pattern: 'HOOPS' },
  { primary: '#b45309', secondary: '#fffcf7', pattern: 'SASH' },
  { primary: '#1b2328', secondary: '#c59b27', pattern: 'QUARTERED' },
  { primary: '#2d6a78', secondary: '#f8f5ee', pattern: 'CHEVRON' },
  { primary: '#7f1d1d', secondary: '#ddb74b', pattern: 'HOOPS' },
  { primary: '#3d5a3c', secondary: '#e8e1d1', pattern: 'HALVED' },
  { primary: '#334155', secondary: '#7ad9a8', pattern: 'SASH' },
  { primary: '#6b3e26', secondary: '#ddb74b', pattern: 'QUARTERED' },
];

const PACE_HEAT_THEME: Record<
  PaceHeatLevel,
  { ring: string; glow: string; badgeBg: string; badgeText: string; meterPct: number; label: string }
> = {
  SLOW: {
    ring: '#3d9970',
    glow: 'rgba(61, 153, 112, 0.22)',
    badgeBg: 'bg-[#173e2d]',
    badgeText: 'text-[#7ad9a8]',
    meterPct: 32,
    label: 'TACTICAL / SLOW',
  },
  HONEST: {
    ring: '#c59b27',
    glow: 'rgba(197, 155, 39, 0.26)',
    badgeBg: 'bg-[#3d3111]',
    badgeText: 'text-[#ddb74b]',
    meterPct: 64,
    label: 'HONEST / STEADY',
  },
  HOT: {
    ring: '#d64545',
    glow: 'rgba(214, 69, 69, 0.34)',
    badgeBg: 'bg-[#4a181e]',
    badgeText: 'text-[#f8a5a5]',
    meterPct: 95,
    label: 'BLISTERING / HOT',
  },
};

function getOvalCoord(progress: number, lane: number): { x: number; y: number; tangentDeg: number } {
  const clampedLane = Math.min(5, Math.max(1, lane));
  const rx = 204 + clampedLane * 11;
  const ry = 70 + clampedLane * 8;
  const angle = -Math.PI / 2 - progress * Math.PI * 2;
  const x = 320 + rx * Math.cos(angle);
  const y = 144 + ry * Math.sin(angle);
  // Approximate counter-clockwise tangent for harness sulky orientation.
  const dx = rx * Math.sin(angle);
  const dy = -ry * Math.cos(angle);
  const tangentDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, tangentDeg };
}

function getDisciplineNote(discipline: Discipline): string {
  switch (discipline) {
    case 'STEEPLECHASE':
      return 'Brush fences & water jump along turf course';
    case 'HARNESS':
      return 'Inner passing pylons · sulky tangent alignment';
    case 'QUARTER_HORSE':
      return 'Straightaway chute · yard markers & laser finish';
    case 'FLAT_TURF':
      return 'Turf course rail · going-adjusted splits';
    default:
      return 'Dirt oval · cushion-rated footing';
  }
}

export const LiveOvalTrackSvg: React.FC<LiveOvalTrackSvgProps> = ({
  race,
  course,
  runners,
  paceHeat,
  trackColor,
  isPhotoFinish,
  isFinished,
  winningMarginLabel,
  jockeyNameByHorseId,
}) => {
  const [selectedHorseId, setSelectedHorseId] = useState<string | null>(null);
  const isStraight = race.discipline === 'QUARTER_HORSE';
  const isHarness = race.discipline === 'HARNESS';
  const isSteeple = race.discipline === 'STEEPLECHASE';
  const heat = PACE_HEAT_THEME[paceHeat];

  const sortedRunners = useMemo(
    () => [...runners].sort((a, b) => a.rank - b.rank),
    [runners]
  );

  const leader = sortedRunners[0] ?? null;
  const focusedRunner =
    sortedRunners.find((r) => r.horseId === selectedHorseId) ?? leader;

  const avgSpeedFps = useMemo(() => {
    const active = runners.filter((r) => r.speedFps > 0);
    if (active.length === 0) return 0;
    return active.reduce((sum, r) => sum + r.speedFps, 0) / active.length;
  }, [runners]);

  const fieldSpreadLengths = useMemo(() => {
    if (sortedRunners.length < 2) return 0;
    const maxD = sortedRunners[0].distanceFurlongs;
    const minD = sortedRunners[sortedRunners.length - 1].distanceFurlongs;
    // 1 furlong = 660 ft; ~8.25 ft per length => 80 lengths per furlong
    return Math.max(0, Math.round((maxD - minD) * 80 * 10) / 10);
  }, [sortedRunners]);

  return (
    <div className="space-y-2.5">
      {/* SVG Track Stage */}
      <div
        className="rounded-xl overflow-hidden border transition-colors duration-300"
        style={{
          borderColor: heat.ring,
          boxShadow: `0 0 22px ${heat.glow}`,
          background: '#091b13',
        }}
      >
        <svg
          viewBox="0 0 640 288"
          className="w-full h-auto block select-none"
          role="img"
          aria-label={`Live ${isStraight ? 'straightaway' : 'oval'} racecourse showing silks, positions, and ${paceHeat} pace heat`}
        >
          <defs>
            {SILK_STYLES.map((silk, idx) => (
              <clipPath key={`silk-clip-${idx}`} id={`ttc-silk-clip-${idx}`}>
                <circle cx="0" cy="0" r="11" />
              </clipPath>
            ))}
            <radialGradient id="ttc-infield-grad" cx="50%" cy="45%" r="60%">
              <stop offset="0%" stopColor="#1e4d38" />
              <stop offset="100%" stopColor="#0f291e" />
            </radialGradient>
            <linearGradient id="ttc-heat-aura" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={heat.ring} stopOpacity="0.1" />
              <stop offset="50%" stopColor={heat.ring} stopOpacity="0.48" />
              <stop offset="100%" stopColor={heat.ring} stopOpacity="0.1" />
            </linearGradient>
          </defs>

          {/* Background apron */}
          <rect x="0" y="0" width="640" height="288" fill="#091b13" />

          {isStraight ? (
            <>
              {/* Pace Heat Glow Frame */}
              <rect
                x="28"
                y="34"
                width="584"
                height="214"
                rx="16"
                fill="none"
                stroke={heat.ring}
                strokeWidth={paceHeat === 'HOT' ? '4.5' : '2.5'}
                strokeOpacity={paceHeat === 'HOT' ? '0.85' : '0.45'}
              />
              {/* Straightaway Chute Surface */}
              <rect
                x="36"
                y="42"
                width="568"
                height="198"
                rx="12"
                fill={trackColor}
                stroke="#c59b27"
                strokeWidth="2.5"
              />
              {/* Starting Gate Stalls */}
              <rect
                x="48"
                y="44"
                width="16"
                height="194"
                rx="2"
                fill="#1b2328"
                stroke="#f8f5ee"
                strokeWidth="1.5"
              />
              <text
                x="56"
                y="26"
                fill="#ddb74b"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
              >
                GATE
              </text>

              {/* Lane guides */}
              {[1, 2, 3, 4, 5].map((ln) => (
                <line
                  key={ln}
                  x1="64"
                  y1={42 + ln * (198 / 6)}
                  x2="604"
                  y2={42 + ln * (198 / 6)}
                  stroke="rgba(248,245,238,0.18)"
                  strokeDasharray="6 6"
                />
              ))}

              {/* Quarter-Horse Yard Markers (authentic straight chute) */}
              {[0.25, 0.5, 0.75].map((frac) => {
                const x = 64 + frac * 508;
                const totalYards = Math.round(race.distanceFurlongs * 220);
                const ydLabel = `${Math.round(frac * totalYards)} yd`;
                return (
                  <g key={frac}>
                    <line
                      x1={x}
                      y1="42"
                      x2={x}
                      y2="240"
                      stroke="rgba(248,245,238,0.3)"
                      strokeDasharray="4 4"
                    />
                    <rect
                      x={x - 20}
                      y="13"
                      width="40"
                      height="16"
                      rx="4"
                      fill="#1b2328"
                      stroke="rgba(197,155,39,0.45)"
                      strokeWidth="0.75"
                    />
                    <text
                      x={x}
                      y="24"
                      fill="#ddb74b"
                      fontSize="9"
                      fontFamily="monospace"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      {ydLabel}
                    </text>
                  </g>
                );
              })}
              <text
                x="320"
                y="268"
                fill="#9aa7b0"
                fontSize="9.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {course.name} · {formatRaceDistanceLabel(race.distanceFurlongs, race.discipline)}
              </text>

              {/* Finish Wire + Photo-Finish Laser Beam */}
              <line
                x1="572"
                y1="36"
                x2="572"
                y2="246"
                stroke={isFinished && isPhotoFinish ? '#f8a5a5' : '#c59b27'}
                strokeWidth={isFinished && isPhotoFinish ? '4.5' : '3.5'}
              />
              {isFinished && isPhotoFinish && (
                <line
                  x1="572"
                  y1="36"
                  x2="572"
                  y2="246"
                  stroke="#f8f5ee"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}
              <text
                x="572"
                y="268"
                fill="#ddb74b"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
              >
                FINISH
              </text>

              {/* Straightaway Runners with Silks */}
              {runners.map((runner, idx) => {
                const progress = Math.min(1, runner.distanceFurlongs / Math.max(0.5, race.distanceFurlongs));
                const x = 64 + progress * 508;
                const rowH = 190 / Math.max(1, runners.length);
                const y = 46 + rowH * (idx + 0.5);
                const silkIdx = Math.abs(runner.postPosition - 1) % SILK_STYLES.length;
                const silk = SILK_STYLES[silkIdx];
                const isLeader = leader?.horseId === runner.horseId;
                const isSelected = focusedRunner?.horseId === runner.horseId;
                const hazardStroke =
                  runner.status === 'UNSEATED'
                    ? '#d64545'
                    : runner.status !== 'RUNNING' && runner.status !== 'FINISHED'
                      ? '#f5c469'
                      : isLeader
                        ? '#ddb74b'
                        : '#f8f5ee';

                return (
                  <g
                    key={runner.horseId}
                    onClick={() => setSelectedHorseId(runner.horseId)}
                    style={{
                      transform: `translate(${x}px, ${y}px)`,
                      transition: 'transform 0.42s linear',
                      cursor: 'pointer',
                    }}
                  >
                    {isSelected && (
                      <circle r="15.5" fill="none" stroke="#ddb74b" strokeWidth="1.5" strokeDasharray="3 2" />
                    )}
                    {isLeader && (
                      <circle r="14" fill="none" stroke={heat.ring} strokeWidth="2" opacity="0.7" />
                    )}
                    <g clipPath={`url(#ttc-silk-clip-${silkIdx})`}>
                      <circle cx="0" cy="0" r="11" fill={silk.primary} />
                      {silk.pattern === 'SASH' && (
                        <rect x="-15" y="-3.5" width="30" height="7" fill={silk.secondary} transform="rotate(-35)" />
                      )}
                      {silk.pattern === 'QUARTERED' && (
                        <>
                          <rect x="-11" y="-11" width="11" height="11" fill={silk.secondary} />
                          <rect x="0" y="0" width="11" height="11" fill={silk.secondary} />
                        </>
                      )}
                      {silk.pattern === 'CHEVRON' && (
                        <polygon points="-12,4 0,-8 12,4 12,11 -12,11" fill={silk.secondary} />
                      )}
                      {silk.pattern === 'HALVED' && (
                        <rect x="0" y="-11" width="11" height="22" fill={silk.secondary} />
                      )}
                      {silk.pattern === 'HOOPS' && (
                        <>
                          <rect x="-11" y="-5" width="22" height="3.5" fill={silk.secondary} />
                          <rect x="-11" y="2" width="22" height="3.5" fill={silk.secondary} />
                        </>
                      )}
                    </g>
                    <circle r="11" fill="none" stroke={hazardStroke} strokeWidth={isLeader ? '2.6' : '2'} />
                    <circle r="6.5" fill="rgba(9,27,19,0.78)" />
                    <text
                      y="3.5"
                      fill="#f8f5ee"
                      fontSize="9"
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
              {/* Pace-Heat Perimeter Aura */}
              <ellipse
                cx="320"
                cy="144"
                rx="271"
                ry="120"
                fill="none"
                stroke={heat.ring}
                strokeWidth={paceHeat === 'HOT' ? '5' : '2.5'}
                strokeOpacity={paceHeat === 'HOT' ? '0.85' : '0.42'}
              />
              {/* Outer Oval Racing Band */}
              <ellipse
                cx="320"
                cy="144"
                rx="263"
                ry="113"
                fill={trackColor}
                stroke="#c59b27"
                strokeWidth="2.5"
              />
              {/* Surface lane guide rings */}
              <ellipse
                cx="320"
                cy="144"
                rx="241"
                ry="95"
                fill="none"
                stroke="rgba(248,245,238,0.16)"
                strokeDasharray="6 7"
              />
              <ellipse
                cx="320"
                cy="144"
                rx="219"
                ry="79"
                fill="none"
                stroke="rgba(248,245,238,0.16)"
                strokeDasharray="6 7"
              />

              {/* Inner Turf Infield */}
              <ellipse
                cx="320"
                cy="144"
                rx="196"
                ry="62"
                fill="url(#ttc-infield-grad)"
                stroke="#f8f5ee"
                strokeWidth="2"
              />
              <ellipse
                cx="320"
                cy="144"
                rx="188"
                ry="54"
                fill="none"
                stroke="#c59b27"
                strokeWidth="1"
                strokeOpacity="0.45"
                strokeDasharray="4 4"
              />

              {/* Center Course Plaque */}
              <text
                x="320"
                y="132"
                fill="#ddb74b"
                fontSize="13.5"
                fontFamily="serif"
                fontWeight="bold"
                textAnchor="middle"
              >
                {course.name}
              </text>
              <text
                x="320"
                y="148"
                fill="#e6ebf0"
                fontSize="9"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {course.surface} · {course.currentGoing} · {formatRaceDistanceLabel(race.distanceFurlongs, race.discipline)}
              </text>
              <rect x="260" y="158" width="120" height="5" rx="2.5" fill="#1b2328" />
              <rect
                x="260"
                y="158"
                width={(120 * heat.meterPct) / 100}
                height="5"
                rx="2.5"
                fill={heat.ring}
              />
              <text
                x="320"
                y="175"
                fill={heat.ring}
                fontSize="8.5"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
              >
                PACE HEAT: {heat.label}
              </text>

              {/* Quarter / Half / Three-Quarter Furlong Poles */}
              {[
                { frac: 0.25, label: '¼' },
                { frac: 0.5, label: '½' },
                { frac: 0.75, label: '¾' },
              ].map((pole) => {
                const outer = getOvalCoord(pole.frac, 5);
                const inner = getOvalCoord(pole.frac, 1);
                return (
                  <g key={pole.label}>
                    <line
                      x1={inner.x}
                      y1={inner.y}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="rgba(248,245,238,0.22)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={outer.x}
                      y={outer.y + (pole.frac === 0.5 ? 16 : -6)}
                      fill="#9aa7b0"
                      fontSize="9"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {pole.label}
                    </text>
                  </g>
                );
              })}

              {/* Harness Inner Passing Pylons */}
              {isHarness &&
                Array.from({ length: 16 }, (_, idx) => idx / 16).map((frac) => {
                  const pylon = getOvalCoord(frac, 1);
                  return (
                    <circle
                      key={`pylon-${frac}`}
                      cx={pylon.x}
                      cy={pylon.y}
                      r="2.6"
                      fill="#ff922b"
                      stroke="#1b2328"
                      strokeWidth="0.7"
                    />
                  );
                })}

              {/* Steeplechase Brush Fences + Water Jump */}
              {isSteeple && (
                <>
                  {[0.18, 0.42, 0.68, 0.87].map((frac) => {
                    const p1 = getOvalCoord(frac, 1);
                    const p2 = getOvalCoord(frac, 5);
                    return (
                      <g key={frac}>
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke="#2d1c0c"
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke="#7a5128"
                          strokeWidth="4.5"
                          strokeLinecap="round"
                        />
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke="#3f6a3c"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                      </g>
                    );
                  })}
                  {(() => {
                    const w1 = getOvalCoord(0.56, 1);
                    const w2 = getOvalCoord(0.56, 4.6);
                    return (
                      <g>
                        <line
                          x1={w1.x}
                          y1={w1.y}
                          x2={w2.x}
                          y2={w2.y}
                          stroke="#38bdf8"
                          strokeWidth="6.5"
                          strokeOpacity="0.72"
                          strokeLinecap="round"
                        />
                        <line
                          x1={w1.x}
                          y1={w1.y}
                          x2={w2.x}
                          y2={w2.y}
                          stroke="#e0f2fe"
                          strokeWidth="1.5"
                          strokeDasharray="3 3"
                        />
                      </g>
                    );
                  })()}
                </>
              )}

              {/* Finish Wire + Photo-Finish Beam */}
              <line
                x1="320"
                y1="26"
                x2="320"
                y2="86"
                stroke={isFinished && isPhotoFinish ? '#f8a5a5' : '#c59b27'}
                strokeWidth={isFinished && isPhotoFinish ? '5' : '3.5'}
              />
              {isFinished && isPhotoFinish && (
                <line
                  x1="320"
                  y1="26"
                  x2="320"
                  y2="86"
                  stroke="#f8f5ee"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}
              <text
                x="320"
                y="18"
                fill="#ddb74b"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="bold"
                textAnchor="middle"
              >
                {isFinished && isPhotoFinish && winningMarginLabel
                  ? `PHOTO · ${winningMarginLabel.toUpperCase()}`
                  : 'FINISH / START WIRE'}
              </text>

              {/* Oval Runners with Silks Patterns & Optional Harness Sulkies */}
              {runners.map((runner) => {
                const progress = Math.min(1, runner.distanceFurlongs / Math.max(0.5, race.distanceFurlongs));
                const pt = getOvalCoord(progress, runner.lane);
                const silkIdx = Math.abs(runner.postPosition - 1) % SILK_STYLES.length;
                const silk = SILK_STYLES[silkIdx];
                const isLeader = leader?.horseId === runner.horseId;
                const isSelected = focusedRunner?.horseId === runner.horseId;
                const hazardStroke =
                  runner.status === 'UNSEATED'
                    ? '#d64545'
                    : runner.status !== 'RUNNING' && runner.status !== 'FINISHED'
                      ? '#f5c469'
                      : isLeader
                        ? '#ddb74b'
                        : '#f8f5ee';

                return (
                  <g
                    key={runner.horseId}
                    onClick={() => setSelectedHorseId(runner.horseId)}
                    style={{
                      transform: `translate(${pt.x}px, ${pt.y}px)`,
                      transition: 'transform 0.42s linear',
                      cursor: 'pointer',
                    }}
                  >
                    {isHarness && (
                      <g transform={`rotate(${pt.tangentDeg})`}>
                        <line x1="-18" y1="-5" x2="-6" y2="-4" stroke="#ddb74b" strokeWidth="1.5" />
                        <line x1="-18" y1="5" x2="-6" y2="4" stroke="#ddb74b" strokeWidth="1.5" />
                        <rect x="-20" y="-7" width="3" height="14" rx="1" fill="#1b2328" stroke="#c59b27" strokeWidth="1" />
                      </g>
                    )}

                    {isSelected && (
                      <circle r="15.5" fill="none" stroke="#ddb74b" strokeWidth="1.5" strokeDasharray="3 2" />
                    )}
                    {isLeader && (
                      <circle r="13.5" fill="none" stroke={heat.ring} strokeWidth="2" opacity="0.78" />
                    )}

                    <g clipPath={`url(#ttc-silk-clip-${silkIdx})`}>
                      <circle cx="0" cy="0" r="11" fill={silk.primary} />
                      {silk.pattern === 'SASH' && (
                        <rect x="-15" y="-3.5" width="30" height="7" fill={silk.secondary} transform="rotate(-35)" />
                      )}
                      {silk.pattern === 'QUARTERED' && (
                        <>
                          <rect x="-11" y="-11" width="11" height="11" fill={silk.secondary} />
                          <rect x="0" y="0" width="11" height="11" fill={silk.secondary} />
                        </>
                      )}
                      {silk.pattern === 'CHEVRON' && (
                        <polygon points="-12,4 0,-8 12,4 12,11 -12,11" fill={silk.secondary} />
                      )}
                      {silk.pattern === 'HALVED' && (
                        <rect x="0" y="-11" width="11" height="22" fill={silk.secondary} />
                      )}
                      {silk.pattern === 'HOOPS' && (
                        <>
                          <rect x="-11" y="-5" width="22" height="3.5" fill={silk.secondary} />
                          <rect x="-11" y="2" width="22" height="3.5" fill={silk.secondary} />
                        </>
                      )}
                    </g>

                    <circle r="11" fill="none" stroke={hazardStroke} strokeWidth={isLeader ? '2.5' : '1.9'} />
                    <circle r="6.5" fill="rgba(9,27,19,0.78)" />
                    <text
                      y="3.5"
                      fill="#f8f5ee"
                      fontSize="9"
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

      {/* Interactive Telemetry Strip Below Track */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono text-[11px]">
        <div className="md:col-span-2 rounded-lg border border-[#36454e] bg-[#0f291e] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          {focusedRunner ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#c59b27] text-[#0f291e] px-1.5 py-0.5 text-[10px] font-bold shrink-0">
                  #{focusedRunner.postPosition} · P{focusedRunner.rank}
                </span>
                <span className="font-serif text-sm font-bold text-[#f8f5ee] truncate">
                  {focusedRunner.horseName}
                </span>
                {jockeyNameByHorseId?.get(focusedRunner.horseId) && (
                  <span className="text-[10px] text-[#ddb74b] truncate hidden sm:inline">
                    ({jockeyNameByHorseId.get(focusedRunner.horseId)})
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-[10px] text-[#e6ebf0] shrink-0 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Gauge className="h-3 w-3 text-[#c59b27]" />
                  {focusedRunner.speedFps.toFixed(1)} ft/s
                </span>
                <span className="inline-flex items-center gap-1">
                  <Zap className="h-3 w-3 text-[#7ad9a8]" />
                  {Math.round(focusedRunner.energyPct)}%
                </span>
                <span className="text-[#9aa7b0]">Ln {focusedRunner.lane}</span>
              </div>
            </>
          ) : (
            <span className="text-[#9aa7b0]">Click any runner silk marker to inspect split telemetry.</span>
          )}
        </div>

        <div className="rounded-lg border border-[#36454e] bg-[#142026] px-3 py-2 flex items-center justify-between gap-2 text-[10px] text-[#e6ebf0] tabular-nums">
          <span className="inline-flex items-center gap-1">
            {paceHeat === 'HOT' ? (
              <Flame className="h-3.5 w-3.5 text-[#f8a5a5]" />
            ) : (
              <Activity className="h-3.5 w-3.5 text-[#c59b27]" />
            )}
            <span>Avg {avgSpeedFps > 0 ? avgSpeedFps.toFixed(1) : '—'} fps</span>
          </span>
          <span className="text-[#9aa7b0]">Spread {fieldSpreadLengths.toFixed(1)}L</span>
          {isFinished && isPhotoFinish && (
            <Camera className="h-3.5 w-3.5 text-[#ddb74b]" />
          )}
        </div>
      </div>

      {/* Quick Silk Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="font-mono text-[10px] text-[#9aa7b0]">
          {getDisciplineNote(race.discipline)} · Click a silk badge to lock telemetry
        </p>
        <div className="flex items-center gap-1.5 flex-wrap">
          {sortedRunners.slice(0, 6).map((r) => {
            const silk = SILK_STYLES[Math.abs(r.postPosition - 1) % SILK_STYLES.length];
            const active = focusedRunner?.horseId === r.horseId;
            return (
              <button
                key={r.horseId}
                type="button"
                onClick={() => setSelectedHorseId(r.horseId)}
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] border transition-colors ${
                  active
                    ? 'border-[#c59b27] bg-[#0f291e] text-[#ddb74b]'
                    : 'border-[#36454e] bg-[#142026] text-[#9aa7b0] hover:text-[#f8f5ee]'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-[#f8f5ee]/50 shrink-0"
                  style={{ background: silk.primary }}
                />
                <span>{r.postPosition}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default LiveOvalTrackSvg;
