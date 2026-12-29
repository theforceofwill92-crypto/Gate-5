/**
 * Turf & Track Commissioner — Searchable Equine, Personnel & Racecourse Registry
 * Heritage Turf Club tabs for Horses (with pedigree, radar chart, stat bars, form,
 * soundness, career earnings, Hall of Fame), Jockeys/Drivers & Trainers, and Racecourses.
 */

import React, { useMemo, useState } from 'react';
import {
  Award,
  CloudRain,
  HeartPulse,
  MapPin,
  Search,
  Star,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  getTrackCatalogEntryById,
  getTrackDistancePresets,
} from '../data/globalTrackCatalog';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  APTITUDE_SURFACE_LABELS,
  DISTANCE_BAND_LABELS,
  deriveDeterministicAptitudes,
  formatPresetChipLabel,
  formatRaceDistanceLabel,
  type AptitudeGrade,
} from '../types/aptitudesAndTracks';
import type { Discipline, Horse, HumanActor } from '../types/racing';
import { StudBookMatingPlanner } from './StudBookMatingPlanner';

type RegistryTab = 'HORSES' | 'PERSONNEL' | 'RACECOURSES' | 'MATING_PLANNER';

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  FLAT_TURF: 'Flat · Turf',
  FLAT_DIRT: 'Flat · Dirt',
  STEEPLECHASE: 'Steeplechase',
  HARNESS: 'Harness',
  QUARTER_HORSE: 'Quarter Sprint',
};

/** Compact inline SVG 6-axis hexagon radar chart for horse ratings (1–100). */
const HorseRadarChart: React.FC<{ horse: Horse }> = ({ horse }) => {
  const axes = [
    { label: 'SPD', value: horse.stats.speed },
    { label: 'STA', value: horse.stats.stamina },
    { label: 'ACC', value: horse.stats.acceleration },
    { label: horse.discipline === 'STEEPLECHASE' ? 'JMP' : 'GAT', value: horse.stats.jumpingOrGait },
    { label: 'HRT', value: horse.stats.heart },
    { label: 'SND', value: horse.stats.soundness },
  ];
  const cx = 64;
  const cy = 62;
  const maxR = 44;

  const polyPoints = axes
    .map((a, idx) => {
      const angle = -Math.PI / 2 + (idx * Math.PI * 2) / axes.length;
      const r = (Math.max(10, Math.min(100, a.value)) / 100) * maxR;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');

  const outerPoints = axes
    .map((_, idx) => {
      const angle = -Math.PI / 2 + (idx * Math.PI * 2) / axes.length;
      return `${(cx + Math.cos(angle) * maxR).toFixed(1)},${(cy + Math.sin(angle) * maxR).toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 128 126" className="w-28 h-28 shrink-0" aria-label={`${horse.name} stat radar`}>
      <polygon points={outerPoints} fill="#253036" stroke="#36454e" strokeWidth="1" />
      <polygon points={polyPoints} fill="rgba(197, 155, 39, 0.35)" stroke="#c59b27" strokeWidth="2" />
      {axes.map((a, idx) => {
        const angle = -Math.PI / 2 + (idx * Math.PI * 2) / axes.length;
        const lx = cx + Math.cos(angle) * (maxR + 13);
        const ly = cy + Math.sin(angle) * (maxR + 13);
        return (
          <text
            key={a.label}
            x={lx}
            y={ly + 3}
            fill="#9aa7b0"
            fontSize="8.5"
            fontFamily="monospace"
            textAnchor="middle"
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
};

const StatBar: React.FC<{ label: string; value: number; barColor: string }> = ({
  label,
  value,
  barColor,
}) => (
  <div className="flex items-center gap-2 text-[11px]">
    <span className="w-10 font-mono text-[#707873]">{label}</span>
    <div className="flex-1 h-2 rounded-full bg-[#e0d8c8] overflow-hidden">
      <div
        className="h-full rounded-full"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: barColor }}
      />
    </div>
    <span className="w-7 text-right font-mono font-bold text-[#0f291e]">{value}</span>
  </div>
);

function getAptitudeBadgeClasses(grade: AptitudeGrade): string {
  switch (grade) {
    case 'S':
      return 'bg-[#c59b27] text-[#0f291e] border border-[#ddb74b] font-extrabold';
    case 'A':
      return 'bg-[#1e6f4e] text-[#f8f5ee] border border-[#2f8c66] font-bold';
    case 'B':
    case 'C':
      return 'bg-[#e6e0d2] text-[#28343b] border border-[#b9b09f] font-bold';
    case 'D':
    case 'E':
    case 'F':
    case 'G':
    default:
      return 'bg-[#f1dfda] text-[#7a342a] border border-[#cca396] font-semibold';
  }
}

const AptitudeCell: React.FC<{ label: string; grade: AptitudeGrade }> = ({ label, grade }) => (
  <div className="flex items-center justify-between gap-1 rounded-md border border-[#e0d8c8] bg-[#fffcf7] px-2 py-1">
    <span className="font-mono text-[9.5px] uppercase tracking-tight text-[#5e6560] truncate">
      {label}
    </span>
    <span
      className={`inline-flex h-4 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] leading-none ${getAptitudeBadgeClasses(
        grade
      )}`}
    >
      {grade}
    </span>
  </div>
);

const HorseAptitudeGrid: React.FC<{ horse: Horse }> = ({ horse }) => {
  const aptitudes =
    horse.aptitudes ??
    deriveDeterministicAptitudes({
      id: horse.id,
      discipline: horse.discipline,
      preferredSurface: horse.preferredSurface,
      optimalDistanceFurlongs: horse.optimalDistanceFurlongs,
      runningStyle: horse.runningStyle,
      stats: horse.stats,
    });

  return (
    <div
      className="rounded-xl border border-[#d5ccba] bg-[#f4efe3] p-2.5 space-y-2"
      aria-label={`${horse.name} letter-grade aptitude matrix`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
          Aptitude Matrix (S–G)
        </span>
        <span className="font-mono text-[10px] text-[#4f5752]">
          Opt: <strong className="text-[#0f291e]">{formatRaceDistanceLabel(horse.optimalDistanceFurlongs, horse.discipline)}</strong>
        </span>
      </div>

      {/* Surface Row */}
      <div className="grid grid-cols-3 gap-1.5">
        {(['TURF', 'DIRT', 'SYNTHETIC'] as const).map((surf) => (
          <AptitudeCell
            key={surf}
            label={APTITUDE_SURFACE_LABELS[surf]}
            grade={aptitudes.surfaceGrades[surf]}
          />
        ))}
      </div>

      {/* Distance Band Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(['SPRINT', 'MILE', 'INTERMEDIATE', 'LONG'] as const).map((band) => (
          <AptitudeCell
            key={band}
            label={DISTANCE_BAND_LABELS[band]}
            grade={aptitudes.distanceGrades[band]}
          />
        ))}
      </div>

      {/* Running Style Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(
          [
            ['FRONT_RUNNER', 'Front'],
            ['STALKER', 'Stalk'],
            ['CLOSER', 'Close'],
            ['DEEP_CLOSER', 'Deep'],
          ] as const
        ).map(([styleKey, label]) => (
          <AptitudeCell
            key={styleKey}
            label={label}
            grade={aptitudes.styleGrades[styleKey]}
          />
        ))}
      </div>

      {/* Discipline Row */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
        {(
          [
            ['FLAT_TURF', 'Turf'],
            ['FLAT_DIRT', 'Dirt'],
            ['STEEPLECHASE', 'Jump'],
            ['HARNESS', 'Harn'],
            ['QUARTER_HORSE', 'QH'],
          ] as const
        ).map(([discKey, label]) => (
          <AptitudeCell
            key={discKey}
            label={label}
            grade={aptitudes.disciplineGrades[discKey]}
          />
        ))}
      </div>
    </div>
  );
};

export const RegistryView: React.FC = () => {
  const {
    horses,
    humans,
    racecourses,
    hallOfFame,
    adjustTrackMaintenanceBudget,
    inductIntoHallOfFame,
  } = useCommissioner();

  const [tab, setTab] = useState<RegistryTab>('HORSES');
  const [query, setQuery] = useState<string>('');
  const [disciplineFilter, setDisciplineFilter] = useState<'ALL' | Discipline>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | HumanActor['role']>('ALL');

  const trainersById = useMemo(
    () => new Map(humans.filter((h) => h.role === 'TRAINER').map((t) => [t.id, t])),
    [humans]
  );

  const inductedSet = useMemo(() => new Set(hallOfFame.map((e) => e.horseId)), [hallOfFame]);

  const filteredHorses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return horses
      .filter((h) => disciplineFilter === 'ALL' || h.discipline === disciplineFilter)
      .filter(
        (h) =>
          !q ||
          h.name.toLowerCase().includes(q) ||
          h.sire.toLowerCase().includes(q) ||
          h.dam.toLowerCase().includes(q) ||
          h.ownerName.toLowerCase().includes(q)
      )
      .sort((a, b) => b.earnings - a.earnings);
  }, [horses, disciplineFilter, query]);

  const filteredHumans = useMemo(() => {
    const q = query.trim().toLowerCase();
    return humans
      .filter((a) => roleFilter === 'ALL' || a.role === roleFilter)
      .filter((a) => disciplineFilter === 'ALL' || a.disciplineSpecialty === disciplineFilter)
      .filter((a) => !q || a.name.toLowerCase().includes(q))
      .sort((a, b) => b.skill - a.skill);
  }, [humans, roleFilter, disciplineFilter, query]);

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return racecourses
      .filter((c) => disciplineFilter === 'ALL' || c.discipline === disciplineFilter)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q))
      .sort((a, b) => b.prestige - a.prestige);
  }, [racecourses, disciplineFilter, query]);

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
              Official Turf Club Stud Book &amp; Licensing Ledger
            </p>
            <h1 className="font-serif text-2xl font-bold">Registry Directory</h1>
          </div>

          <div className="inline-flex rounded-xl border border-[#c59b27]/50 bg-[#091b13] p-1">
            {(
              [
                ['HORSES', `Horses (${horses.length})`],
                ['MATING_PLANNER', 'Stud Book Planner'],
                ['PERSONNEL', `Riders & Trainers (${humans.length})`],
                ['RACECOURSES', `Courses (${racecourses.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setQuery('');
                }}
                className={`rounded-lg px-3.5 py-2 font-mono text-[11px] font-bold transition-colors ${
                  tab === key
                    ? 'bg-[#c59b27] text-[#0f291e]'
                    : 'text-[#f8f5ee]/80 hover:text-[#f8f5ee]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Search & Filters */}
        {tab !== 'MATING_PLANNER' && (
          <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#8c6b14] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'HORSES'
                  ? 'Search horse name, sire, dam, or syndicate...'
                  : tab === 'PERSONNEL'
                    ? 'Search jockey, driver, or trainer...'
                    : 'Search racecourse name or country...'
              }
              className="w-full rounded-xl border border-[#d5ccba] bg-[#fffcf7] pl-9 pr-4 py-2 text-sm text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'FLAT_DIRT', 'FLAT_TURF', 'STEEPLECHASE', 'HARNESS', 'QUARTER_HORSE'] as const).map(
              (disc) => (
                <button
                  key={disc}
                  type="button"
                  onClick={() => setDisciplineFilter(disc)}
                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    disciplineFilter === disc
                      ? 'bg-[#0f291e] text-[#ddb74b]'
                      : 'bg-[#ede8dc] text-[#4f5752]'
                  }`}
                >
                  {disc === 'ALL' ? 'ALL' : disc.replace('FLAT_', '').replace('QUARTER_HORSE', 'QTR')}
                </button>
              )
            )}
          </div>

          {tab === 'PERSONNEL' && (
            <div className="flex gap-1.5">
              {(['ALL', 'JOCKEY', 'DRIVER', 'TRAINER'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`rounded-lg px-2.5 py-1.5 font-mono text-[10px] font-bold ${
                    roleFilter === role
                      ? 'bg-[#c59b27] text-[#0f291e]'
                      : 'bg-[#ede8dc] text-[#4f5752]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          )}
        </section>
        )}

        {/* TAB 0: STUD BOOK MATING PLANNER */}
        {tab === 'MATING_PLANNER' && <StudBookMatingPlanner />}

        {/* TAB 1: HORSES */}
        {tab === 'HORSES' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredHorses.map((horse) => {
              const trainer = trainersById.get(horse.trainerId);
              const isInducted = inductedSet.has(horse.id);
              const soundnessBadge =
                horse.stats.soundness >= 85
                  ? { label: 'SOUND', cls: 'bg-[#e4f0e9] text-[#1e6f4e]' }
                  : horse.stats.soundness >= 70
                    ? { label: 'MONITOR', cls: 'bg-[#f5ebd0] text-[#8c6b14]' }
                    : { label: 'LOW', cls: 'bg-[#f7e4e7] text-[#8b2635]' };

              return (
                <article
                  key={horse.id}
                  className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-serif text-xl font-bold text-[#0f291e]">{horse.name}</h3>
                        <span className="font-mono text-[10px] font-bold rounded bg-[#0f291e] text-[#ddb74b] px-2 py-0.5">
                          {DISCIPLINE_LABEL[horse.discipline]}
                        </span>
                        <span className={`font-mono text-[10px] font-bold rounded px-2 py-0.5 ${soundnessBadge.cls}`}>
                          {soundnessBadge.label} {horse.stats.soundness}
                        </span>
                        {isInducted && (
                          <span className="font-mono text-[10px] font-bold rounded bg-[#c59b27] text-[#0f291e] px-2 py-0.5 inline-flex items-center gap-1">
                            <Award className="h-3 w-3" /> HOF
                          </span>
                        )}
                        {horse.nickRating && (
                          <span
                            className={`font-mono text-[10px] font-bold rounded border px-2 py-0.5 ${
                              horse.nickRating === 'GOLD_NICK'
                                ? 'bg-[#c59b27] text-[#0f291e] border-[#ddb74b]'
                                : horse.nickRating === 'SOLID_CROSS'
                                  ? 'bg-[#e4f0e9] text-[#1e6f4e] border-[#1e6f4e]/40'
                                  : 'bg-[#ede8dc] text-[#5e5a50] border-[#cfc6b0]'
                            }`}
                          >
                            {horse.nickRating === 'GOLD_NICK'
                              ? 'GOLD NICK'
                              : horse.nickRating === 'SOLID_CROSS'
                                ? 'SOLID CROSS'
                                : 'OUTCROSS'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4f5752] mt-0.5">
                        {horse.age}yo {horse.sex} · {horse.sire} × {horse.dam}
                      </p>
                      {horse.inheritanceSummary && (
                        <p className="font-mono text-[10px] text-[#8c6b14] mt-0.5">
                          Inherited: {horse.inheritanceSummary}
                        </p>
                      )}
                      <p className="text-[11px] text-[#707873]">
                        Owner: {horse.ownerName} · Trainer: {trainer?.name ?? '—'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-[10px] uppercase text-[#707873]">Earnings</p>
                      <p className="font-mono text-sm font-bold text-[#1e6f4e]">
                        {formatUsdCompact(horse.earnings)}
                      </p>
                      {horse.studFee > 0 && (
                        <p className="font-mono text-[10px] text-[#8c6b14]">
                          Stud {formatUsdCompact(horse.studFee)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Radar + Stat Bars */}
                  <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl bg-[#fffcf7] border border-[#e0d8c8] p-3">
                    <div className="rounded-lg bg-[#1b2328] p-1">
                      <HorseRadarChart horse={horse} />
                    </div>
                    <div className="w-full space-y-1.5">
                      <StatBar label="SPD" value={horse.stats.speed} barColor="#0f291e" />
                      <StatBar label="STA" value={horse.stats.stamina} barColor="#1e6f4e" />
                      <StatBar label="ACC" value={horse.stats.acceleration} barColor="#274c77" />
                      <StatBar label={horse.discipline === 'STEEPLECHASE' ? 'JMP' : 'GAT'} value={horse.stats.jumpingOrGait} barColor="#8c6b14" />
                      <StatBar label="HRT" value={horse.stats.heart} barColor="#c59b27" />
                      <StatBar label="SND" value={horse.stats.soundness} barColor={horse.stats.soundness < 70 ? '#8b2635' : '#1e6f4e'} />
                    </div>
                  </div>

                  {/* Letter-Grade Aptitude Matrix (S–G) */}
                  <HorseAptitudeGrid horse={horse} />

                  {/* Record Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-xs">
                    <div className="flex items-center gap-3 text-[#4f5752]">
                      <span>
                        Form: <strong className="text-[#8c6b14]">{horse.formString}</strong>
                      </span>
                      <span>
                        Record:{' '}
                        <strong className="text-[#0f291e]">
                          {horse.careerStarts}: {horse.wins}-{horse.places}-{horse.shows}
                        </strong>
                      </span>
                      <span>{horse.runningStyle}</span>
                    </div>
                    {!isInducted && horse.wins >= 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          inductIntoHallOfFame(
                            horse.id,
                            `Honored for ${horse.wins} career victories and ${formatUsd(horse.earnings)} in earnings.`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2.5 py-1 text-[10px] font-bold text-[#0f291e] hover:bg-[#eddcae]"
                      >
                        <Award className="h-3 w-3 text-[#8c6b14]" />
                        Induct HOF
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* TAB 2: JOCKEYS / DRIVERS & TRAINERS */}
        {tab === 'PERSONNEL' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredHumans.map((actor) => (
              <article
                key={actor.id}
                className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                        actor.role === 'TRAINER'
                          ? 'bg-[#0f291e] text-[#ddb74b]'
                          : actor.role === 'DRIVER'
                            ? 'bg-[#e7eaf2] text-[#2e3a59]'
                            : 'bg-[#f5ebd0] text-[#8c6b14]'
                      }`}
                    >
                      {actor.role}
                    </span>
                    <h3 className="font-serif text-lg font-bold text-[#0f291e] mt-1.5">
                      {actor.name}
                    </h3>
                    <p className="text-xs text-[#707873]">
                      Specialty: {DISCIPLINE_LABEL[actor.disciplineSpecialty]}
                    </p>
                  </div>
                  <UserCheck className="h-5 w-5 text-[#1e6f4e] shrink-0" />
                </div>

                <StatBar label="SKL" value={actor.skill} barColor="#c59b27" />

                <div className="pt-2 border-t border-[#e0d8c8] flex items-center justify-between font-mono text-xs">
                  <span className="text-[#4f5752]">
                    Career Wins: <strong className="text-[#0f291e]">{actor.wins}</strong>
                  </span>
                  {actor.suspensionWeeks > 0 ? (
                    <span className="rounded bg-[#f7e4e7] text-[#8b2635] px-2 py-0.5 text-[10px] font-bold">
                      SUSP {actor.suspensionWeeks} WK
                    </span>
                  ) : (
                    <span className="rounded bg-[#e4f0e9] text-[#1e6f4e] px-2 py-0.5 text-[10px] font-bold">
                      ACTIVE
                    </span>
                  )}
                </div>
              </article>
            ))}
          </section>
        )}

        {/* TAB 3: RACECOURSES */}
        {tab === 'RACECOURSES' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredCourses.map((course) => {
              const catalogMeta = getTrackCatalogEntryById(course.id);
              const presets = getTrackDistancePresets(course);
              return (
                <article
                  key={course.id}
                  className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span className="font-mono text-[10px] font-bold rounded bg-[#0f291e] text-[#ddb74b] px-2 py-0.5">
                          {DISCIPLINE_LABEL[course.discipline]}
                        </span>
                        <span className="font-mono text-[10px] font-bold rounded bg-[#ede8dc] text-[#4f5752] px-2 py-0.5 inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />{' '}
                          {catalogMeta ? `${catalogMeta.city}, ${course.country}` : course.country}
                        </span>
                        {catalogMeta && (
                          <span className="font-mono text-[9.5px] font-bold rounded bg-[#f5ebd0] text-[#8c6b14] border border-[#c59b27]/40 px-2 py-0.5">
                            {catalogMeta.direction}
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[#0f291e]">{course.name}</h3>
                      <p className="text-xs text-[#4f5752] inline-flex items-center gap-1.5 mt-0.5 flex-wrap">
                        <span>{course.surface}</span>
                        <span>·</span>
                        <span>{course.homeRegion.replace(/_/g, ' ')}</span>
                        <span>·</span>
                        <CloudRain className="h-3 w-3 text-[#8c6b14]" />
                        <span>
                          {course.weatherForecast} ({course.currentGoing})
                        </span>
                      </p>
                      {catalogMeta && (
                        <p className="text-[11px] text-[#6d746f] mt-1">{catalogMeta.geometryNote}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < course.prestige
                              ? 'text-[#c59b27] fill-[#c59b27]'
                              : 'text-[#d5ccba]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Authentic Distance Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mr-1">
                      Distances:
                    </span>
                    {presets.map((dist) => (
                      <span
                        key={dist}
                        className="rounded-md border border-[#d5ccba] bg-[#fffcf7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f291e]"
                      >
                        {formatPresetChipLabel(dist, course.discipline)}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#1b2328] p-3 font-mono text-xs text-[#e6ebf0]">
                    <div>
                      <p className="text-[10px] text-[#9aa7b0] uppercase">Annual Purse Pool</p>
                      <p className="text-sm font-bold text-[#ddb74b]">
                        {formatUsdCompact(course.pursePool)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#9aa7b0] uppercase">Maintenance Budget</p>
                      <p className="text-sm font-bold text-[#7ad9a8]">
                        {formatUsdCompact(course.maintenanceBudget)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1 text-xs text-[#4f5752]">
                      <HeartPulse className="h-3.5 w-3.5 text-[#1e6f4e]" /> Adjust footing budget:
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          adjustTrackMaintenanceBudget(course.id, course.maintenanceBudget - 150_000)
                        }
                        className="rounded-lg border border-[#d5ccba] bg-[#ede8dc] px-3 py-1.5 font-mono text-[11px] font-bold text-[#4f5752] hover:bg-[#e0d8c8]"
                      >
                        -$150k
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          adjustTrackMaintenanceBudget(course.id, course.maintenanceBudget + 200_000)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                      >
                        <Wrench className="h-3 w-3" /> +$200k
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
};

export default RegistryView;
