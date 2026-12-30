/**
 * Turf & Track Commissioner — 48-Week Editable Seasonal Calendar, Presets & Track Prep
 * Heritage Turf Club aesthetic (#0f291e hunter green, #f8f5ee parchment, #c59b27 gold):
 *   - Switchable Week Grid & Chronological Slate views across all 48 weeks
 *   - Multi-axis filters: Discipline, TravelRegion, Racecourse, Grade
 *   - Inline Edit Fixture drawer & Add Custom Fixture builder for unrun future races
 *   - Load Calendar Preset drawer (REPLACE_UNRUN_FUTURE_WEEKS preview + confirm)
 *   - Simulate Entire Season button + SimulateSeasonModal digest
 *   - Pre-race Watering & Harrowing track conditioning controls
 */

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CloudRain,
  Crown,
  Droplets,
  FastForward,
  Flag,
  Globe,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Shovel,
  Shuffle,
  Trash2,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  CALENDAR_PRESET_TEMPLATES,
  type CalendarPresetId,
} from '../data/calendarPresets';
import { getTrackDistancePresets } from '../data/globalTrackCatalog';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  formatPresetChipLabel,
  formatRaceDistanceLabel,
} from '../types/aptitudesAndTracks';
import type { TravelRegion } from '../types/expansion';
import type {
  Discipline,
  GoingCondition,
  RaceGrade,
  ScheduledRace,
} from '../types/racing';
import { LicenseOrAddTrackModal } from './LicenseOrAddTrackModal';
import { SimulateSeasonModal } from './SimulateSeasonModal';

export interface CalendarViewProps {
  onSelectRace?: (raceId: string) => void;
  onNavigateToInboxTarget?: (targetViewTab: string, targetEntityId?: string | null) => void;
}

type CalendarDisplayMode = 'WEEK_GRID' | 'CHRONOLOGICAL_SLATE';

const DISCIPLINE_FILTERS: { id: 'ALL' | Discipline; label: string }[] = [
  { id: 'ALL', label: 'All Disciplines' },
  { id: 'FLAT_DIRT', label: 'Flat Dirt' },
  { id: 'FLAT_TURF', label: 'Flat Turf' },
  { id: 'STEEPLECHASE', label: 'Steeplechase' },
  { id: 'HARNESS', label: 'Harness' },
  { id: 'QUARTER_HORSE', label: 'Quarter Horse' },
];

const REGION_FILTERS: { id: 'ALL' | TravelRegion; label: string }[] = [
  { id: 'ALL', label: 'All Regions' },
  { id: 'NORTH_AMERICA', label: 'North America' },
  { id: 'EUROPE', label: 'Europe' },
  { id: 'JAPAN', label: 'Japan' },
  { id: 'AUSTRALIA', label: 'Australia' },
  { id: 'MIDDLE_EAST', label: 'Middle East' },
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

const REGION_SHORT: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'NA',
  EUROPE: 'EU',
  JAPAN: 'JP',
  AUSTRALIA: 'AU',
  MIDDLE_EAST: 'ME',
};

interface FixtureEditDraft {
  raceId: string;
  name: string;
  week: number;
  racecourseId: string;
  distanceFurlongs: number;
  grade: RaceGrade;
  purse: number;
  isTripleCrownLeg: boolean;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  onSelectRace,
  onNavigateToInboxTarget,
}) => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    schedule,
    racecourses,
    postTimeSlots,
    activeCalendarPresetId,
    adjustTrackMaintenanceBudget,
    updateScheduledFixture,
    addCustomFixture,
    removeScheduledFixture,
    applySeasonalCalendarPreset,
    shuffleSeasonRotation,
    guestHostFeeSplitRate,
    simulateNextCrownRace,
    simulateFullSeason,
    pushNewsItem,
  } = useCommissioner();

  const [displayMode, setDisplayMode] = useState<CalendarDisplayMode>('WEEK_GRID');
  const [disciplineFilter, setDisciplineFilter] = useState<'ALL' | Discipline>('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | TravelRegion>('ALL');
  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [gradeFilter, setGradeFilter] = useState<'ALL' | RaceGrade>('ALL');
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Drawers & Modals
  const [editDraft, setEditDraft] = useState<FixtureEditDraft | null>(null);
  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [showPresetDrawer, setShowPresetDrawer] = useState(false);
  const [selectedPresetPreview, setSelectedPresetPreview] =
    useState<CalendarPresetId>(activeCalendarPresetId);
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [licenseModalTarget, setLicenseModalTarget] = useState<'HEADER' | 'EDIT' | 'NEW' | null>(null);

  // Custom fixture builder state
  const [newName, setNewName] = useState('Commissioner Invitational Cup');
  const [newDiscipline, setNewDiscipline] = useState<Discipline>('FLAT_TURF');
  const [newWeek, setNewWeek] = useState<number>(Math.min(48, Math.max(1, currentWeek + 1)));
  const [newGrade, setNewGrade] = useState<RaceGrade>('G2');
  const [newCourseId, setNewCourseId] = useState<string>(
    racecourses.find((c) => c.discipline === 'FLAT_TURF' && c.isLicensed)?.id ??
      racecourses.find((c) => c.isLicensed)?.id ??
      racecourses[0]?.id ??
      ''
  );
  const [newDistance, setNewDistance] = useState<number>(10);
  const [newPurse, setNewPurse] = useState<number>(750_000);
  const [newTcLeg, setNewTcLeg] = useState(false);

  const courseById = useMemo(
    () => new Map(racecourses.map((c) => [c.id, c])),
    [racecourses]
  );

  const slotByRaceId = useMemo(
    () => new Map(postTimeSlots.map((s) => [s.raceId, s])),
    [postTimeSlots]
  );

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const filteredRaces = useMemo<ScheduledRace[]>(() => {
    return schedule
      .filter((r) => disciplineFilter === 'ALL' || r.discipline === disciplineFilter)
      .filter((r) => gradeFilter === 'ALL' || r.grade === gradeFilter)
      .filter((r) => courseFilter === 'ALL' || r.racecourseId === courseFilter)
      .filter((r) => {
        if (regionFilter === 'ALL') return true;
        return courseById.get(r.racecourseId)?.homeRegion === regionFilter;
      })
      .filter((r) => selectedWeek === null || r.week === selectedWeek)
      .sort((a, b) => a.week - b.week || b.purse - a.purse);
  }, [schedule, disciplineFilter, gradeFilter, courseFilter, regionFilter, selectedWeek, courseById]);

  const racesByWeek = useMemo(() => {
    const map = new Map<number, ScheduledRace[]>();
    for (let w = 1; w <= 48; w++) map.set(w, []);
    for (const r of schedule) {
      if (disciplineFilter !== 'ALL' && r.discipline !== disciplineFilter) continue;
      if (gradeFilter !== 'ALL' && r.grade !== gradeFilter) continue;
      if (courseFilter !== 'ALL' && r.racecourseId !== courseFilter) continue;
      if (regionFilter !== 'ALL' && courseById.get(r.racecourseId)?.homeRegion !== regionFilter) {
        continue;
      }
      map.get(r.week)?.push(r);
    }
    return map;
  }, [schedule, disciplineFilter, gradeFilter, courseFilter, regionFilter, courseById]);

  const unrunFutureCount = useMemo(
    () => schedule.filter((r) => r.week >= currentWeek && r.results.length === 0).length,
    [schedule, currentWeek]
  );

  const preservedCount = schedule.length - unrunFutureCount;

  const openEditDrawer = (race: ScheduledRace) => {
    setEditDraft({
      raceId: race.id,
      name: race.name,
      week: race.week,
      racecourseId: race.racecourseId,
      distanceFurlongs: race.distanceFurlongs,
      grade: race.grade,
      purse: race.purse,
      isTripleCrownLeg: race.isTripleCrownLeg,
    });
  };

  const handleSaveEdit = () => {
    if (!editDraft) return;
    const res = updateScheduledFixture(editDraft.raceId, {
      name: editDraft.name,
      week: editDraft.week,
      racecourseId: editDraft.racecourseId,
      distanceFurlongs: editDraft.distanceFurlongs,
      grade: editDraft.grade,
      purse: editDraft.purse,
      isTripleCrownLeg: editDraft.isTripleCrownLeg,
    });
    if (!res.ok) {
      flash(res.error ?? 'Could not update fixture.', 'err');
      return;
    }
    setEditDraft(null);
    flash('Fixture updated and broadcast post-time clashes recalculated.');
  };

  const handleRemoveFixture = (raceId: string, raceName: string) => {
    const res = removeScheduledFixture(raceId);
    if (!res.ok) {
      flash(res.error ?? 'Could not remove fixture.', 'err');
      return;
    }
    if (editDraft?.raceId === raceId) setEditDraft(null);
    flash(`Removed "${raceName}" and rebuilt broadcast slots.`);
  };

  const handleCreateCustomFixture = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCustomFixture({
      week: newWeek,
      name: newName,
      grade: newGrade,
      discipline: newDiscipline,
      racecourseId: newCourseId,
      distanceFurlongs: newDistance,
      purse: newPurse,
      isTripleCrownLeg: newTcLeg,
    });
    if (!res.ok) {
      flash(res.error ?? 'Could not create fixture.', 'err');
      return;
    }
    setShowAddDrawer(false);
    flash(`Added "${newName}" to Week ${newWeek}.`);
  };

  const handleApplyPreset = (presetId: CalendarPresetId) => {
    const res = applySeasonalCalendarPreset(presetId);
    setShowPresetDrawer(false);
    setSelectedWeek(null);
    flash(
      `Preset applied: preserved ${res.preservedCount} past/completed race(s), replaced ${res.replacedCount} unrun fixture(s) with ${res.addedCount} new fixtures.`
    );
  };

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
    flash(`${courseName} updated with ${prepLabel} (${formatUsdCompact(nextBudget)}/yr).`);
  };

  const editTargetRace = editDraft
    ? schedule.find((r) => r.id === editDraft.raceId) ?? null
    : null;
  const splitPct = Math.round(guestHostFeeSplitRate * 100);
  const editCompatibleCourses = editTargetRace
    ? racecourses.filter((c) => c.discipline === editTargetRace.discipline)
    : [];
  const editUnlicensedCount = editCompatibleCourses.filter((c) => !c.isLicensed).length;
  const editSelectedCourse = editDraft ? courseById.get(editDraft.racecourseId) : undefined;
  const editDistancePresets = editSelectedCourse
    ? getTrackDistancePresets(editSelectedCourse)
    : [];

  const newCompatibleCourses = racecourses.filter((c) => c.discipline === newDiscipline);
  const newUnlicensedCount = newCompatibleCourses.filter((c) => !c.isLicensed).length;
  const newSelectedCourse = courseById.get(newCourseId);
  const newDistancePresets = newSelectedCourse
    ? getTrackDistancePresets(newSelectedCourse)
    : [];

  const renderFixtureCard = (race: ScheduledRace) => {
    const course = courseById.get(race.racecourseId);
    const slot = slotByRaceId.get(race.id);
    const isDone = race.results.length > 0;
    const isPast = race.week < currentWeek;
    const isEditable = !isDone && !isPast;
    const targetGoing = course?.currentGoing ?? 'GOOD';
    const prepUrgent = race.grade === 'G1' && isEditable;
    const isEditing = editDraft?.raceId === race.id;

    return (
      <div
        key={race.id}
        className={`rounded-2xl border bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between ${
          prepUrgent
            ? 'border-[#c59b27] ring-1 ring-[#c59b27]/40'
            : isEditing
              ? 'border-[#0f291e] ring-2 ring-[#c59b27]'
              : 'border-[#d5ccba]'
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
              {course && (
                <span className="rounded bg-[#e5edf5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#274c77]">
                  {REGION_SHORT[course.homeRegion]}
                </span>
              )}
              {race.isTripleCrownLeg && (
                <span className="rounded border border-[#c59b27] bg-[#f5ebd0] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8c6b14]">
                  TRIPLE CROWN
                </span>
              )}
              {slot && slot.overlapClashCount > 0 && (
                <span className="rounded bg-[#f7e4e7] border border-[#8b2635]/40 px-2 py-0.5 font-mono text-[10px] font-bold text-[#8b2635]">
                  {slot.overlapClashCount} CLASH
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
                <span className="font-mono font-semibold text-[#0f291e]">
                  {formatRaceDistanceLabel(race.distanceFurlongs, race.discipline)}
                </span>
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

        {/* Inline Edit Fixture Drawer */}
        {isEditing && editDraft && (
          <div className="mt-4 rounded-xl border-2 border-[#c59b27] bg-[#fffcf7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#0f291e] flex items-center gap-1.5">
                <Pencil className="h-3.5 w-3.5 text-[#c59b27]" />
                Edit Upcoming Fixture
              </p>
              <button
                type="button"
                onClick={() => setEditDraft(null)}
                className="text-[#707873] hover:text-[#0f291e]"
                aria-label="Close editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="block sm:col-span-2">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Fixture Name</span>
                <input
                  type="text"
                  value={editDraft.name}
                  onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1.5 font-serif text-sm text-[#0f291e]"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">
                  Week ({currentWeek}–48)
                </span>
                <input
                  type="number"
                  min={currentWeek}
                  max={48}
                  value={editDraft.week}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      week: Math.max(currentWeek, Math.min(48, Number(e.target.value) || currentWeek)),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0f291e]"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Grade</span>
                <select
                  value={editDraft.grade}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, grade: e.target.value as RaceGrade })
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0f291e]"
                >
                  {(['G1', 'G2', 'G3', 'LISTED', 'MAIDEN'] as RaceGrade[]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="font-mono text-[10px] uppercase text-[#707873]">
                  Compatible Racecourse
                </span>
                <select
                  value={editDraft.racecourseId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const nextCourse = courseById.get(nextId);
                    const presets = nextCourse ? getTrackDistancePresets(nextCourse) : [];
                    const nextDist = presets.includes(editDraft.distanceFurlongs)
                      ? editDraft.distanceFurlongs
                      : presets[0] ?? editDraft.distanceFurlongs;
                    setEditDraft({
                      ...editDraft,
                      racecourseId: nextId,
                      distanceFurlongs: nextDist,
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0f291e]"
                >
                  {editCompatibleCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({REGION_SHORT[c.homeRegion]} · {c.surface}
                      {c.isLicensed ? ' · Licensed' : ` · Guest ${splitPct}%`})
                    </option>
                  ))}
                </select>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] text-[#8c6b14]">
                    {editUnlicensedCount > 0
                      ? `${editUnlicensedCount} guest venue(s) eligible (${splitPct}% split).`
                      : 'All compatible venues licensed.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLicenseModalTarget('EDIT')}
                    className="inline-flex items-center gap-1 rounded border border-[#c59b27] bg-[#0f291e] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#ddb74b] hover:bg-[#1a4331] transition"
                  >
                    <Plus className="h-3 w-3" />
                    License / Add Track
                  </button>
                </div>
              </label>

              <div className="sm:col-span-2">
                <span className="font-mono text-[10px] uppercase text-[#707873] block mb-1">
                  Authentic Distance Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {editDistancePresets.map((d) => {
                    const active = Math.abs(editDraft.distanceFurlongs - d) < 0.01;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setEditDraft({ ...editDraft, distanceFurlongs: d })}
                        className={`rounded-md border px-2 py-1 font-mono text-[10px] font-bold transition ${
                          active
                            ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                            : 'bg-[#efeadd] text-[#4f5752] border-[#d5ccba] hover:border-[#c59b27]'
                        }`}
                      >
                        {formatPresetChipLabel(d, race.discipline)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Purse (USD)</span>
                <input
                  type="number"
                  min={50_000}
                  step={50_000}
                  value={editDraft.purse}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      purse: Math.max(50_000, Number(e.target.value) || 50_000),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-[#0f291e]"
                />
              </label>

              <label className="flex items-center gap-2 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editDraft.isTripleCrownLeg}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, isTripleCrownLeg: e.target.checked })
                  }
                  className="rounded border-[#c9bfa7] accent-[#0f291e]"
                />
                <span className="font-mono text-[11px] font-bold text-[#8c6b14]">
                  Triple Crown Leg
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#e0d8c8]">
              <button
                type="button"
                onClick={() => handleRemoveFixture(race.id, race.name)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#8b2635]/50 px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#8b2635] hover:bg-[#f7e4e7]"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditDraft(null)}
                  className="rounded-lg border border-[#c9bfa7] px-3 py-1.5 font-mono text-[10px] font-bold text-[#4f5752]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="rounded-lg bg-[#0f291e] border border-[#c59b27] px-3 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
                >
                  Save Fixture
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Track Watering / Harrowing Prep + Actions */}
        {course && (
          <div className="mt-4 pt-3 border-t border-[#e0d8c8] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#4f5752] inline-flex items-center gap-1">
                <Wrench className="h-3.5 w-3.5 text-[#8c6b14]" />
                Track Budget:{' '}
                <strong className="text-[#0f291e]">
                  {formatUsdCompact(course.maintenanceBudget)}/yr
                </strong>
              </span>
              {isDone ? (
                <span className="text-[#1e6f4e] font-bold inline-flex items-center gap-1">
                  <Trophy className="h-3 w-3" /> OFFICIAL
                </span>
              ) : isPast ? (
                <span className="text-[#707873] font-bold">PAST WEEK</span>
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
              {isEditable && (
                <button
                  type="button"
                  onClick={() => openEditDrawer(race)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#ead8a8]"
                >
                  <Pencil className="h-3 w-3" />
                  Edit Fixture
                </button>
              )}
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
  };

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-14">
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Calendar className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Season {seasonYear} · Editable 48-Week Fixture Calendar
              </p>
              <h1 className="font-serif text-2xl font-bold tracking-tight">
                Stakes Schedule, Presets &amp; Track Prep
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="rounded-lg bg-[#1b2328] border border-[#36454e] px-3 py-1.5 text-[#ddb74b]">
              Week {currentWeek} / 48
            </span>
            <span className="rounded-lg bg-[#1b2328] border border-[#36454e] px-3 py-1.5 text-[#7ad9a8]">
              Treasury {formatUsdCompact(treasury)}
            </span>
            <button
              type="button"
              onClick={() => {
                const res = shuffleSeasonRotation();
                flash(
                  `Shuffled ${res.reassignedCount} upcoming week(s) across ${res.rotationReport.uniqueVenueCount} unique venues (${res.rotationReport.guestHostCount} guest-host).`
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27]/70 bg-[#091b13] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331] transition"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle Rotation
            </button>
            <button
              type="button"
              onClick={() => setLicenseModalTarget('HEADER')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#f8f5ee]/40 bg-[#091b13] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#f8f5ee] hover:border-[#c59b27] transition"
            >
              <Globe className="h-3.5 w-3.5 text-[#ddb74b]" />
              License Track
            </button>
            <button
              type="button"
              onClick={() => setShowPresetDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27] bg-[#1a4331] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#c59b27] hover:text-[#0f291e] transition"
            >
              <Layers className="h-3.5 w-3.5" />
              Load Preset
            </button>
            <button
              type="button"
              onClick={() => setShowAddDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#f8f5ee]/40 bg-[#091b13] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#f8f5ee] hover:border-[#c59b27] transition"
            >
              <Plus className="h-3.5 w-3.5 text-[#ddb74b]" />
              Add Fixture
            </button>
            <button
              type="button"
              onClick={() => {
                const res = simulateNextCrownRace('STOP_ON_CRITICAL_BLOCKER');
                if (res.noUpcomingCrownFound) {
                  flash('No remaining Triple Crown or G1 race after current week.');
                } else if (res.stoppedEarly) {
                  flash(`Crown fast-sim paused at Week ${res.stoppedAtWeek}: ${res.blockerReason ?? 'Steward blocker.'}`, 'err');
                } else {
                  flash(`Jumped ${res.weeksAdvanced} week(s) to ${res.targetRace?.name ?? 'next Crown card'}.`);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27] bg-[#1a4331] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#f8f5ee] hover:bg-[#245940] transition"
            >
              <Crown className="h-3.5 w-3.5 text-[#ddb74b]" />
              Next Crown
            </button>
            <button
              type="button"
              onClick={() => setSimModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b27] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[#0f291e] hover:bg-[#ddb74b] transition shadow"
            >
              <FastForward className="h-3.5 w-3.5" />
              Simulate Entire Season
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {feedback && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
              feedback.kind === 'err'
                ? 'border-[#8b2635] bg-[#f7e4e7] text-[#8b2635]'
                : 'border-[#1e6f4e] bg-[#e4f0e9] text-[#0f291e]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Load Calendar Preset Drawer */}
        {showPresetDrawer && (
          <section className="rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] p-5 shadow-md space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
                  Safe Merge Mode: REPLACE_UNRUN_FUTURE_WEEKS
                </p>
                <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                  Load Seasonal Calendar Preset
                </h2>
                <p className="text-xs text-[#4f5752] mt-0.5">
                  Preserves <strong>{preservedCount}</strong> past/completed fixture(s) intact and
                  replaces <strong>{unrunFutureCount}</strong> upcoming unrun race(s), rebuilding
                  post-time slots &amp; prep trails automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPresetDrawer(false)}
                className="text-[#707873] hover:text-[#0f291e]"
                aria-label="Close preset drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CALENDAR_PRESET_TEMPLATES.map((preset) => {
                const isSelected = selectedPresetPreview === preset.id;
                const isCurrent = activeCalendarPresetId === preset.id;
                const upcomingInPreset = preset.fixtures.filter((f) => f.week >= currentWeek).length;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetPreview(preset.id)}
                    className={`text-left rounded-xl border-2 p-4 transition space-y-2 ${
                      isSelected
                        ? 'border-[#c59b27] bg-[#f5ebd0]/50'
                        : 'border-[#d5ccba] bg-white hover:border-[#c59b27]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-serif font-bold text-base text-[#0f291e] flex items-center gap-2">
                          {preset.title}
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 rounded bg-[#0f291e] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#ddb74b]">
                              <CheckCircle2 className="h-2.5 w-2.5" /> Active
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#4f5752] mt-0.5">{preset.subtitle}</p>
                      </div>
                      <span className="rounded bg-[#ede8dc] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8c6b14] shrink-0">
                        {preset.badge}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                      {(Object.entries(preset.disciplineBreakdown) as [Discipline, number][]).map(
                        ([disc, count]) => (
                          <span
                            key={disc}
                            className="rounded bg-[#1b2328] text-[#ddb74b] px-2 py-0.5"
                          >
                            {DISCIPLINE_SHORT[disc]} {count}
                          </span>
                        )
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#707873] pt-1 border-t border-[#e8e0cf]">
                      <span className="inline-flex items-center gap-1 flex-wrap">
                        <Globe className="h-3 w-3 text-[#8c6b14]" />
                        {(Object.entries(preset.regionMix) as [TravelRegion, number][])
                          .map(([reg, cnt]) => `${REGION_SHORT[reg]}:${cnt}`)
                          .join(' · ')}
                      </span>
                      <span className="font-bold text-[#0f291e]">
                        Swap {unrunFutureCount} → {upcomingInPreset} future
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#d5ccba]">
              <button
                type="button"
                onClick={() => setShowPresetDrawer(false)}
                className="rounded-lg border border-[#c9bfa7] px-3.5 py-2 font-mono text-xs font-bold text-[#4f5752]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(selectedPresetPreview)}
                className="rounded-lg bg-[#0f291e] border border-[#c59b27] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331]"
              >
                Confirm &amp; Apply Preset
              </button>
            </div>
          </section>
        )}

        {/* Add Custom Fixture Drawer */}
        {showAddDrawer && (
          <form
            onSubmit={handleCreateCustomFixture}
            className="rounded-2xl border-2 border-[#0f291e] bg-[#f8f5ee] p-5 shadow-md space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-[#0f291e] flex items-center gap-2">
                <Plus className="h-5 w-5 text-[#c59b27]" />
                Schedule Custom Fixture
              </h2>
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                className="text-[#707873] hover:text-[#0f291e]"
                aria-label="Close add fixture drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="block sm:col-span-2">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Fixture Name</span>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-serif text-sm text-[#0f291e]"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">
                  Week ({currentWeek}–48)
                </span>
                <input
                  type="number"
                  min={currentWeek}
                  max={48}
                  value={newWeek}
                  onChange={(e) =>
                    setNewWeek(Math.max(currentWeek, Math.min(48, Number(e.target.value) || currentWeek)))
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-mono text-xs text-[#0f291e]"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Grade</span>
                <select
                  value={newGrade}
                  onChange={(e) => setNewGrade(e.target.value as RaceGrade)}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-mono text-xs text-[#0f291e]"
                >
                  {(['G1', 'G2', 'G3', 'LISTED', 'MAIDEN'] as RaceGrade[]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Discipline</span>
                <select
                  value={newDiscipline}
                  onChange={(e) => {
                    const disc = e.target.value as Discipline;
                    setNewDiscipline(disc);
                    const match =
                      racecourses.find((c) => c.discipline === disc && c.isLicensed) ??
                      racecourses.find((c) => c.discipline === disc);
                    if (match) {
                      setNewCourseId(match.id);
                      const presets = getTrackDistancePresets(match);
                      if (presets[0]) setNewDistance(presets[0]);
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-mono text-xs text-[#0f291e]"
                >
                  {DISCIPLINE_FILTERS.filter((d) => d.id !== 'ALL').map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="font-mono text-[10px] uppercase text-[#707873]">
                  Licensed Racecourse
                </span>
                <select
                  value={newCourseId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setNewCourseId(nextId);
                    const nextCourse = courseById.get(nextId);
                    const presets = nextCourse ? getTrackDistancePresets(nextCourse) : [];
                    if (presets[0]) setNewDistance(presets[0]);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-mono text-xs text-[#0f291e]"
                >
                  {newCompatibleCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({REGION_SHORT[c.homeRegion]} · {c.surface}
                      {c.isLicensed ? ' · Licensed' : ` · Guest ${splitPct}%`})
                    </option>
                  ))}
                </select>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] text-[#8c6b14]">
                    {newUnlicensedCount > 0
                      ? `${newUnlicensedCount} guest venue(s) available (${splitPct}% split).`
                      : 'All compatible venues licensed.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLicenseModalTarget('NEW')}
                    className="inline-flex items-center gap-1 rounded border border-[#c59b27] bg-[#0f291e] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[#ddb74b] hover:bg-[#1a4331] transition"
                  >
                    <Plus className="h-3 w-3" />
                    License / Add Track
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase text-[#707873]">Purse (USD)</span>
                <input
                  type="number"
                  min={50_000}
                  step={50_000}
                  value={newPurse}
                  onChange={(e) => setNewPurse(Math.max(50_000, Number(e.target.value) || 250_000))}
                  className="mt-1 w-full rounded-lg border border-[#c9bfa7] bg-white px-3 py-1.5 font-mono text-xs tabular-nums text-[#0f291e]"
                />
              </label>

              <div className="sm:col-span-3">
                <span className="font-mono text-[10px] uppercase text-[#707873] block mb-1">
                  Track Distance Preset
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {newDistancePresets.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setNewDistance(d)}
                      className={`rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                        Math.abs(newDistance - d) < 0.01
                          ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                          : 'bg-[#efeadd] text-[#4f5752] border-[#d5ccba]'
                      }`}
                    >
                      {formatPresetChipLabel(d, newDiscipline)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTcLeg}
                  onChange={(e) => setNewTcLeg(e.target.checked)}
                  className="rounded accent-[#0f291e]"
                />
                <span className="font-mono text-[11px] font-bold text-[#8c6b14]">
                  Triple Crown Leg
                </span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#d5ccba]">
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                className="rounded-lg border border-[#c9bfa7] px-3.5 py-2 font-mono text-xs font-bold text-[#4f5752]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0f291e] border border-[#c59b27] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331]"
              >
                Add to Calendar
              </button>
            </div>
          </form>
        )}

        {/* Filters & View Mode Switcher */}
        <section className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mr-1">
                Discipline:
              </span>
              {DISCIPLINE_FILTERS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDisciplineFilter(opt.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    disciplineFilter === opt.id
                      ? 'bg-[#0f291e] text-[#ddb74b]'
                      : 'bg-[#ede8dc] text-[#4f5752] hover:bg-[#e0d8c8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-[#ede8dc] p-1 rounded-lg border border-[#d5ccba]">
              <button
                type="button"
                onClick={() => setDisplayMode('WEEK_GRID')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                  displayMode === 'WEEK_GRID'
                    ? 'bg-[#0f291e] text-[#ddb74b]'
                    : 'text-[#4f5752] hover:text-[#0f291e]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Week Grid
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('CHRONOLOGICAL_SLATE')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                  displayMode === 'CHRONOLOGICAL_SLATE'
                    ? 'bg-[#0f291e] text-[#ddb74b]'
                    : 'text-[#4f5752] hover:text-[#0f291e]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Slate
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mr-1">
              Grade:
            </span>
            {GRADE_FILTERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition-colors ${
                  gradeFilter === g
                    ? 'bg-[#c59b27] text-[#0f291e]'
                    : 'bg-[#ede8dc] text-[#4f5752] hover:bg-[#e0d8c8]'
                }`}
              >
                {g}
              </button>
            ))}

            <select
              aria-label="Filter by region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value as 'ALL' | TravelRegion)}
              className="rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1 font-mono text-xs text-[#0f291e]"
            >
              {REGION_FILTERS.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by racecourse"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="rounded-lg border border-[#c9bfa7] bg-white px-2.5 py-1 font-mono text-xs text-[#0f291e] max-w-[240px]"
            >
              <option value="ALL">All Racecourses ({racecourses.length})</option>
              {racecourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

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
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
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

        {/* Detailed Fixtures: Week Grid or Chronological Slate */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#0f291e]">
              {selectedWeek !== null
                ? `Week ${selectedWeek} Fixtures (${filteredRaces.length})`
                : `${filteredRaces.length} Scheduled Fixtures`}
            </h2>
          </div>

          {filteredRaces.length === 0 ? (
            <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-10 text-center">
              <Flag className="h-8 w-8 text-[#c59b27] mx-auto mb-2" />
              <p className="font-serif text-lg text-[#0f291e]">No fixtures match this filter</p>
              <p className="text-xs text-[#707873] mt-1">
                Try clearing filters, loading a preset, or scheduling a custom fixture.
              </p>
            </div>
          ) : displayMode === 'WEEK_GRID' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredRaces.map(renderFixtureCard)}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0f291e] text-[#ddb74b] font-mono text-[10px] uppercase tracking-wider">
                      <th className="px-3 py-2.5">Week</th>
                      <th className="px-3 py-2.5">Fixture</th>
                      <th className="px-3 py-2.5">Grade / Disc.</th>
                      <th className="px-3 py-2.5">Venue</th>
                      <th className="px-3 py-2.5">Distance</th>
                      <th className="px-3 py-2.5 text-right">Purse</th>
                      <th className="px-3 py-2.5">Clash</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e0d8c8]">
                    {filteredRaces.map((race) => {
                      const course = courseById.get(race.racecourseId);
                      const slot = slotByRaceId.get(race.id);
                      const isDone = race.results.length > 0;
                      const isEditable = !isDone && race.week >= currentWeek;
                      return (
                        <tr key={race.id} className="hover:bg-[#f2ecdd] transition">
                          <td className="px-3 py-2.5 font-mono font-bold text-[#0f291e]">
                            W{race.week}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-serif font-bold text-sm text-[#0f291e]">
                              {race.name}
                            </p>
                            {race.isTripleCrownLeg && (
                              <span className="font-mono text-[9px] font-bold uppercase text-[#8c6b14]">
                                Triple Crown Leg
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold mr-1 ${GRADE_BADGE_STYLE[race.grade]}`}
                            >
                              {race.grade}
                            </span>
                            <span className="font-mono text-[10px] text-[#4f5752]">
                              {DISCIPLINE_SHORT[race.discipline]}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-[#4f5752]">
                            {course?.name ?? 'Sanctioned Track'}
                            {course && (
                              <span className="ml-1 font-mono text-[10px] text-[#707873]">
                                ({REGION_SHORT[course.homeRegion]})
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[#0f291e] whitespace-nowrap">
                            {formatRaceDistanceLabel(race.distanceFurlongs, race.discipline)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-[#8c6b14] tabular-nums">
                            {formatUsdCompact(race.purse)}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[10px]">
                            {slot && slot.overlapClashCount > 0 ? (
                              <span className="text-[#8b2635] font-bold">
                                {slot.overlapClashCount} clash
                              </span>
                            ) : (
                              <span className="text-[#1e6f4e]">Clear</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                            {isEditable && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDisplayMode('WEEK_GRID');
                                  setSelectedWeek(race.week);
                                  openEditDrawer(race);
                                }}
                                className="rounded border border-[#c59b27] bg-[#f5ebd0] px-2 py-1 font-mono text-[10px] font-bold text-[#0f291e]"
                              >
                                Edit
                              </button>
                            )}
                            {onSelectRace && (
                              <button
                                type="button"
                                onClick={() => onSelectRace(race.id)}
                                className="rounded bg-[#c59b27] px-2.5 py-1 font-mono text-[10px] font-bold text-[#0f291e]"
                              >
                                {isDone ? 'Chart' : 'Race'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>

      <SimulateSeasonModal
        open={simModalOpen}
        seasonYear={seasonYear}
        currentWeek={currentWeek}
        onClose={() => setSimModalOpen(false)}
        onRunSimulation={simulateFullSeason}
        onJumpToView={onNavigateToInboxTarget}
      />

      {licenseModalTarget !== null && (
        <LicenseOrAddTrackModal
          open
          defaultDiscipline={
            licenseModalTarget === 'EDIT' && editTargetRace
              ? editTargetRace.discipline
              : licenseModalTarget === 'NEW'
                ? newDiscipline
                : 'ALL'
          }
          onClose={() => setLicenseModalTarget(null)}
          onCourseReady={(course, action) => {
            const presets = getTrackDistancePresets(course);
            if (licenseModalTarget === 'EDIT' && editDraft && (!editTargetRace || course.discipline === editTargetRace.discipline)) {
              setEditDraft({
                ...editDraft,
                racecourseId: course.id,
                distanceFurlongs: presets[0] ?? editDraft.distanceFurlongs,
              });
            } else if (licenseModalTarget === 'NEW') {
              setNewDiscipline(course.discipline);
              setNewCourseId(course.id);
              if (presets[0]) setNewDistance(presets[0]);
            }
            flash(
              `${course.name} ${action === 'LICENSED' ? 'licensed' : 'registered'} and immediately available in fixture pickers.`
            );
          }}
        />
      )}
    </div>
  );
};

export default CalendarView;
