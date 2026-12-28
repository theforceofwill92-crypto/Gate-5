/**
 * Turf & Track Commissioner — 48-Week Seasonal Calendar & Pre-Race Track Prep
 * Heritage Turf Club aesthetic allowing filtering by discipline & grade and
 * allocating targeted watering/harrowing budgets ahead of major G1 fixtures.
 */

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CloudRain,
  Droplets,
  Flag,
  Shovel,
  Trophy,
  Wrench,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import type { Discipline, GoingCondition, RaceGrade, ScheduledRace } from '../types/racing';

export interface CalendarViewProps {
  onSelectRace?: (raceId: string) => void;
}

const DISCIPLINE_FILTERS: { id: 'ALL' | Discipline; label: string }[] = [
  { id: 'ALL', label: 'All Disciplines' },
  { id: 'FLAT_DIRT', label: 'Flat Dirt' },
  { id: 'FLAT_TURF', label: 'Flat Turf' },
  { id: 'STEEPLECHASE', label: 'Steeplechase' },
  { id: 'HARNESS', label: 'Harness' },
  { id: 'QUARTER_HORSE', label: 'Quarter Horse' },
];

const GRADE_FILTERS: ('ALL' | RaceGrade)[] = ['ALL', 'G1', 'G2', 'G3', 'LISTED', 'MAIDEN'];

const GRADE_BADGE_STYLE: Record<RaceGrade, string> = {
  G1: 'bg-[#c59b27] text-[#0f291e]',
  G2: 'bg-[#0f291e] text-[#ddb74b]',
  G3: 'bg-[#1a4331] text-[#f8f5ee]',
  LISTED: 'bg-[#ede8dc] text-[#8c6b14]',
  MAIDEN: 'bg-[#e5edf5] text-[#274c77]',
};

const GOING_STYLE: Record<GoingCondition, string> = {
  FAST: 'bg-[#e4f0e9] text-[#1e6f4e]',
  FIRM: 'bg-[#e4f0e9] text-[#1e6f4e]',
  GOOD: 'bg-[#f5ebd0] text-[#8c6b14]',
  SOFT: 'bg-[#f2e6da] text-[#7d5332]',
  HEAVY: 'bg-[#f7e4e7] text-[#8b2635]',
  MUDDY: 'bg-[#f7e4e7] text-[#8b2635]',
  SLOPPY: 'bg-[#f7e4e7] text-[#8b2635]',
};

const DISCIPLINE_SHORT: Record<Discipline, string> = {
  FLAT_DIRT: 'DIRT',
  FLAT_TURF: 'TURF',
  STEEPLECHASE: 'STPL',
  HARNESS: 'HRNS',
  QUARTER_HORSE: 'QTR',
};

export const CalendarView: React.FC<CalendarViewProps> = ({ onSelectRace }) => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    schedule,
    racecourses,
    adjustTrackMaintenanceBudget,
    pushNewsItem,
  } = useCommissioner();

  const [disciplineFilter, setDisciplineFilter] = useState<'ALL' | Discipline>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | RaceGrade>('ALL');
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const courseById = useMemo(
    () => new Map(racecourses.map((c) => [c.id, c])),
    [racecourses]
  );

  const filteredRaces = useMemo<ScheduledRace[]>(() => {
    return schedule
      .filter((r) => disciplineFilter === 'ALL' || r.discipline === disciplineFilter)
      .filter((r) => gradeFilter === 'ALL' || r.grade === gradeFilter)
      .filter((r) => selectedWeek === null || r.week === selectedWeek)
      .sort((a, b) => a.week - b.week);
  }, [schedule, disciplineFilter, gradeFilter, selectedWeek]);

  // Index fixtures per week for the 48-week strip.
  const racesByWeek = useMemo(() => {
    const map = new Map<number, ScheduledRace[]>();
    for (let w = 1; w <= 48; w++) map.set(w, []);
    for (const r of schedule) {
      if (disciplineFilter !== 'ALL' && r.discipline !== disciplineFilter) continue;
      if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) continue;
      map.get(r.week)?.push(r);
    }
    return map;
  }, [schedule, disciplineFilter, gradeFilter]);

  const handleTrackPrep = (
    courseId: string,
    courseName: string,
    currentBudget: number,
    delta: number,
    prepLabel: string
  ) => {
    const nextBudget = Math.max(250_000, currentBudget + delta);
    adjustTrackMaintenanceBudget(courseId, nextBudget);
    pushNewsItem({
      category: 'WELFARE',
      headline: `${courseName}: ${prepLabel}`,
      body: `Allocated ${delta >= 0 ? '+' : ''}${formatUsdCompact(delta)} toward surface conditioning (${formatUsd(nextBudget)} annual).`,
    });
    setFeedback(`${courseName} updated with ${prepLabel} (${formatUsdCompact(nextBudget)}/yr).`);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Calendar className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · 48-Week Fixture Calendar
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Stakes Schedule &amp; Track Prep
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="rounded-lg bg-[#1b2328] border border-[#36454e] px-3 py-1.5 text-[#ddb74b]">
              Week {currentWeek} / 48
            </span>
            <span className="rounded-lg bg-[#1b2328] border border-[#36454e] px-3 py-1.5 text-[#7ad9a8]">
              Treasury {formatUsdCompact(treasury)}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {feedback && (
          <div className="rounded-xl border border-[#1e6f4e] bg-[#e4f0e9] px-4 py-2.5 text-sm font-medium text-[#0f291e]">
            {feedback}
          </div>
        )}

        {/* Filters */}
        <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mr-1">
              Discipline:
            </span>
            {DISCIPLINE_FILTERS.map((opt) => {
              const active = disciplineFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDisciplineFilter(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0f291e] text-[#ddb74b]'
                      : 'bg-[#ede8dc] text-[#4f5752] hover:bg-[#e0d8c8]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mr-1">
              Grade:
            </span>
            {GRADE_FILTERS.map((g) => {
              const active = gradeFilter === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeFilter(g)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#c59b27] text-[#0f291e]'
                      : 'bg-[#ede8dc] text-[#4f5752] hover:bg-[#e0d8c8]'
                  }`}
                >
                  {g}
                </button>
              );
            })}
            {selectedWeek !== null && (
              <button
                type="button"
                onClick={() => setSelectedWeek(null)}
                className="ml-auto rounded-lg border border-[#8b2635] px-3 py-1 font-mono text-[11px] font-bold text-[#8b2635] hover:bg-[#f7e4e7]"
              >
                Clear Week {selectedWeek} Filter
              </button>
            )}
          </div>
        </section>

        {/* 48-Week Compact Season Strip */}
        <section className="rounded-2xl border border-[#36454e] bg-[#1b2328] p-4 shadow-md">
          <div className="flex items-center justify-between mb-3">
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#ddb74b]">
              48-Week Season Matrix (Click Any Week to Focus)
            </p>
            <div className="flex items-center gap-3 font-mono text-[10px] text-[#9aa7b0]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#c59b27]" /> G1
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#1e6f4e]" /> G2/G3
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm border border-[#f8f5ee]" /> Current
              </span>
            </div>
          </div>

          <div className="grid grid-cols-8 sm:grid-cols-12 md:grid-cols-16 gap-1.5">
            {Array.from({ length: 48 }, (_, i) => i + 1).map((week) => {
              const weekFixtures = racesByWeek.get(week) ?? [];
              const hasG1 = weekFixtures.some((r) => r.grade === 'G1');
              const hasOther = weekFixtures.length > 0 && !hasG1;
              const isCurrent = week === currentWeek;
              const isSelected = week === selectedWeek;
              return (
                <button
                  key={week}
                  type="button"
                  onClick={() => setSelectedWeek((prev) => (prev === week ? null : week))}
                  className={`rounded-md py-1.5 px-1 text-center font-mono text-[11px] transition-all ${
                    isSelected
                      ? 'bg-[#f8f5ee] text-[#0f291e] font-bold ring-2 ring-[#c59b27]'
                      : hasG1
                        ? 'bg-[#c59b27] text-[#0f291e] font-bold hover:bg-[#ddb74b]'
                        : hasOther
                          ? 'bg-[#1e6f4e] text-[#f8f5ee] hover:bg-[#24825c]'
                          : 'bg-[#253036] text-[#9aa7b0]/70 hover:bg-[#314048]'
                  } ${isCurrent ? 'ring-2 ring-[#f8f5ee]' : ''}`}
                  title={
                    weekFixtures.length > 0
                      ? `Week ${week}: ${weekFixtures.map((r) => r.name).join(', ')}`
                      : `Week ${week}: Off-week / Conditioning`
                  }
                >
                  {week}
                </button>
              );
            })}
          </div>
        </section>

        {/* Detailed Fixtures & Track Watering / Harrowing Controls */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#0f291e]">
              {selectedWeek !== null
                ? `Week ${selectedWeek} Fixtures`
                : `${filteredRaces.length} Scheduled Fixtures`}
            </h2>
          </div>

          {filteredRaces.length === 0 ? (
            <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-10 text-center">
              <Flag className="h-8 w-8 text-[#c59b27] mx-auto mb-2" />
              <p className="font-serif text-lg text-[#0f291e]">No fixtures match this filter</p>
              <p className="text-xs text-[#707873] mt-1">
                Try clearing the week filter or selecting another grade or discipline.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredRaces.map((race) => {
                const course = courseById.get(race.racecourseId);
                const isDone = race.results.length > 0;
                const isPast = race.week < currentWeek;
                const targetGoing = course?.currentGoing ?? 'GOOD';
                const prepUrgent = race.grade === 'G1' && !isDone && !isPast;
                return (
                  <div
                    key={race.id}
                    className={`rounded-2xl border bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between ${
                      prepUrgent ? 'border-[#c59b27] ring-1 ring-[#c59b27]/40' : 'border-[#d5ccba]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="rounded bg-[#1b2328] px-2 py-0.5 font-mono text-[10px] font-bold text-[#ddb74b]">
                            WK {race.week}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${GRADE_BADGE_STYLE[race.grade]}`}
                          >
                            {race.grade}
                          </span>
                          <span className="rounded bg-[#ede8dc] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0f291e]">
                            {DISCIPLINE_SHORT[race.discipline]}
                          </span>
                          {race.isTripleCrownLeg && (
                            <span className="rounded border border-[#c59b27] bg-[#f5ebd0] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8c6b14]">
                              TRIPLE CROWN
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${GOING_STYLE[targetGoing]}`}
                        >
                          {targetGoing}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-serif text-lg font-bold text-[#0f291e] leading-snug">
                            {race.name}
                          </h3>
                          <p className="text-xs text-[#4f5752] mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{course?.name ?? 'Sanctioned Track'}</span>
                            <span>·</span>
                            <span>{race.distanceFurlongs}f</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <CloudRain className="h-3 w-3 text-[#8c6b14]" />
                              {course?.weatherForecast ?? 'CLEAR'}
                            </span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-[10px] uppercase text-[#707873]">Purse</p>
                          <p className="font-mono text-sm font-bold text-[#8c6b14]">
                            {formatUsdCompact(race.purse)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Track Watering / Harrowing Prep Controls */}
                    {course && (
                      <div className="mt-4 pt-3 border-t border-[#e0d8c8] space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-[#4f5752] inline-flex items-center gap-1">
                            <Wrench className="h-3.5 w-3.5 text-[#8c6b14]" />
                            Track Budget: <strong className="text-[#0f291e]">{formatUsdCompact(course.maintenanceBudget)}/yr</strong>
                          </span>
                          {isDone ? (
                            <span className="text-[#1e6f4e] font-bold inline-flex items-center gap-1">
                              <Trophy className="h-3 w-3" /> OFFICIAL
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleTrackPrep(
                                course.id,
                                course.name,
                                course.maintenanceBudget,
                                100_000,
                                'Watering & Rolling'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#274c77] bg-[#e5edf5] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#274c77] hover:bg-[#d7e4f2]"
                          >
                            <Droplets className="h-3 w-3" />
                            Water +$100k
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleTrackPrep(
                                course.id,
                                course.name,
                                course.maintenanceBudget,
                                250_000,
                                'Deep Harrowing & Drainage'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#0f291e] bg-[#0f291e] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                          >
                            <Shovel className="h-3 w-3" />
                            Harrow +$250k
                          </button>
                          {onSelectRace && (
                            <button
                              type="button"
                              onClick={() => onSelectRace(race.id)}
                              className="ml-auto rounded-lg bg-[#c59b27] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#ddb74b]"
                            >
                              {isDone ? 'View Chart' : 'Go to Race'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default CalendarView;
