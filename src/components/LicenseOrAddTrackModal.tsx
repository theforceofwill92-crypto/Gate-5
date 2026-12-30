/**
 * Turf & Track Commissioner — License / Register Custom Track Modal
 * Reusable inline modal shared by CalendarView and RegistryView so the
 * Commissioner can license any of the 48 catalog venues or register a brand-new
 * custom racecourse from Week 1 with zero gatekeeping.
 */

import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Globe2,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd } from '../engine/economyEngine';
import type { TravelRegion } from '../types/expansion';
import type {
  Discipline,
  Racecourse,
  SurfaceType,
} from '../types/racing';

const DISCIPLINE_OPTIONS: { value: Discipline; label: string; defaultDistances: string }[] = [
  { value: 'FLAT_TURF', label: 'Flat Turf', defaultDistances: '6, 8, 10, 12, 14' },
  { value: 'FLAT_DIRT', label: 'Flat Dirt', defaultDistances: '6, 7, 8, 9, 10, 12' },
  { value: 'STEEPLECHASE', label: 'Steeplechase', defaultDistances: '16, 20, 24' },
  { value: 'HARNESS', label: 'Harness', defaultDistances: '8, 10, 12' },
  { value: 'QUARTER_HORSE', label: 'Quarter Horse', defaultDistances: '1.5, 1.82, 2, 2.25' },
];

const REGION_OPTIONS: { value: TravelRegion; label: string }[] = [
  { value: 'NORTH_AMERICA', label: 'North America' },
  { value: 'EUROPE', label: 'Europe' },
  { value: 'JAPAN', label: 'Japan' },
  { value: 'AUSTRALIA', label: 'Australia' },
  { value: 'MIDDLE_EAST', label: 'Middle East' },
];

const SURFACE_OPTIONS: { value: SurfaceType; label: string }[] = [
  { value: 'TURF', label: 'Turf' },
  { value: 'DIRT', label: 'Dirt' },
  { value: 'SYNTHETIC', label: 'Synthetic' },
];

export interface LicenseOrAddTrackModalProps {
  open: boolean;
  onClose: () => void;
  defaultDiscipline?: Discipline | 'ALL';
  defaultTab?: 'CATALOG' | 'CUSTOM';
  onCourseReady?: (course: Racecourse, action: 'LICENSED' | 'CREATED') => void;
}

export const LicenseOrAddTrackModal: React.FC<LicenseOrAddTrackModalProps> = ({
  open,
  onClose,
  defaultDiscipline = 'ALL',
  defaultTab = 'CATALOG',
  onCourseReady,
}) => {
  const {
    racecourses,
    treasury,
    guestHostFeeSplitRate,
    licenseCourse,
    registerCustomRacecourse,
  } = useCommissioner();

  const [tab, setTab] = useState<'CATALOG' | 'CUSTOM'>(defaultTab);
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<Discipline | 'ALL'>(defaultDiscipline);
  const [regionFilter, setRegionFilter] = useState<TravelRegion | 'ALL'>('ALL');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Custom track form state
  const [customName, setCustomName] = useState('');
  const [customCountry, setCustomCountry] = useState('USA');
  const [customRegion, setCustomRegion] = useState<TravelRegion>('NORTH_AMERICA');
  const [customDiscipline, setCustomDiscipline] = useState<Discipline>(
    defaultDiscipline === 'ALL' ? 'FLAT_TURF' : defaultDiscipline
  );
  const [customSurface, setCustomSurface] = useState<SurfaceType>(
    defaultDiscipline === 'FLAT_DIRT' || defaultDiscipline === 'QUARTER_HORSE'
      ? 'DIRT'
      : defaultDiscipline === 'HARNESS'
        ? 'SYNTHETIC'
        : 'TURF'
  );
  const [customPrestige, setCustomPrestige] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [customDistancesText, setCustomDistancesText] = useState(() => {
    const matched = DISCIPLINE_OPTIONS.find(
      (d) => d.value === (defaultDiscipline === 'ALL' ? 'FLAT_TURF' : defaultDiscipline)
    );
    return matched?.defaultDistances ?? '6, 8, 10, 12';
  });
  const [licenseImmediately, setLicenseImmediately] = useState(false);

  const unlicensedCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return racecourses
      .filter((c) => !c.isLicensed)
      .filter((c) => disciplineFilter === 'ALL' || c.discipline === disciplineFilter)
      .filter((c) => regionFilter === 'ALL' || c.homeRegion === regionFilter)
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q) ||
          c.discipline.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.prestige - a.prestige || a.licenseFeeUsd - b.licenseFeeUsd || a.name.localeCompare(b.name));
  }, [racecourses, search, disciplineFilter, regionFilter]);

  const licensedCount = useMemo(
    () => racecourses.filter((c) => c.isLicensed).length,
    [racecourses]
  );

  const estimatedCustomFee = 200_000 + customPrestige * 130_000;
  const splitPct = Math.round(guestHostFeeSplitRate * 100);

  if (!open) return null;

  const handleLicenseCatalogCourse = (course: Racecourse) => {
    const res = licenseCourse(course.id);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error ?? 'Could not license course.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Licensed ${course.name}. Full 100% revenue share, match races, maintenance & capital upgrades are now active.`,
    });
    if (res.course && onCourseReady) {
      onCourseReady(res.course, 'LICENSED');
    }
  };

  const handleDisciplineChange = (next: Discipline) => {
    setCustomDiscipline(next);
    const spec = DISCIPLINE_OPTIONS.find((d) => d.value === next);
    if (spec) {
      setCustomDistancesText(spec.defaultDistances);
    }
    if (next === 'FLAT_DIRT' || next === 'QUARTER_HORSE') {
      setCustomSurface('DIRT');
    } else if (next === 'FLAT_TURF' || next === 'STEEPLECHASE') {
      setCustomSurface('TURF');
    }
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDistances = customDistancesText
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    const res = registerCustomRacecourse({
      name: customName,
      country: customCountry,
      homeRegion: customRegion,
      discipline: customDiscipline,
      surface: customSurface,
      distancePresetsFurlongs: parsedDistances,
      prestige: customPrestige,
      licenseImmediately,
    });

    if (!res.ok || !res.course) {
      setFeedback({ type: 'error', text: res.error ?? 'Unable to register custom racecourse.' });
      return;
    }

    setFeedback({
      type: 'ok',
      text: licenseImmediately
        ? `Chartered & licensed ${res.course.name}! Selected across calendar & registry dropdowns.`
        : `Registered ${res.course.name} as an available Guest Venue (${splitPct}% split). License anytime for full retention.`,
    });
    setCustomName('');
    if (onCourseReady) {
      onCourseReady(res.course, 'CREATED');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="License or Add Racecourse"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] text-[#0f291e] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#c59b27]/40 bg-[#0f291e] px-5 py-4 text-[#f8f5ee]">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
              <Globe2 className="h-3.5 w-3.5" />
              Global Venue Chartering · Unlocked Week 1
            </div>
            <h2 className="mt-1 font-serif text-xl font-bold tracking-tight">
              License World Track or Charter Custom Venue
            </h2>
            <p className="mt-0.5 text-xs text-[#f8f5ee]/75">
              {licensedCount} of {racecourses.length} catalog venues licensed · Treasury:{' '}
              <span className="font-mono font-semibold text-[#7ad9a8]">{formatUsd(treasury)}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track licensing modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#c59b27]/40 bg-[#1a4331] text-[#f8f5ee] hover:bg-[#245940] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex items-center gap-2 border-b border-[#e0d8c8] bg-[#ede8dc] px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              setTab('CATALOG');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'CATALOG'
                ? 'bg-[#0f291e] text-[#f8f5ee] shadow-sm'
                : 'border border-[#c9bfa9] bg-[#f8f5ee] text-[#0f291e] hover:bg-[#e5decb]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#c59b27]" />
            Catalog Licenses ({racecourses.length - licensedCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('CUSTOM');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              tab === 'CUSTOM'
                ? 'bg-[#0f291e] text-[#f8f5ee] shadow-sm'
                : 'border border-[#c9bfa9] bg-[#f8f5ee] text-[#0f291e] hover:bg-[#e5decb]'
            }`}
          >
            <Plus className="h-3.5 w-3.5 text-[#c59b27]" />
            Register Custom Venue
          </button>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`mx-5 mt-3 flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
              feedback.type === 'ok'
                ? 'border-[#1d6f42]/40 bg-[#e6f3ec] text-[#0f291e]'
                : 'border-[#8e2922]/40 bg-[#fae8e7] text-[#6d1f19]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'ok' && <CheckCircle2 className="h-4 w-4 text-[#1d6f42] shrink-0" />}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-[11px] font-bold underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {tab === 'CATALOG' ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#c59b27]/40 bg-[#f3ead1]/60 px-3.5 py-2 text-[11px] text-[#0f291e]">
                All 48 world tracks can already host weekly calendar fixtures as{' '}
                <strong>Guest Venues ({splitPct}% fee split)</strong>. Licensing unlocks{' '}
                <strong>100% track revenue retention</strong>, match-race booking, soil maintenance,
                and capital upgrades.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5b665f]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search venue or country..."
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white pl-8 pr-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  />
                </div>
                <select
                  value={disciplineFilter}
                  onChange={(e) => setDisciplineFilter(e.target.value as Discipline | 'ALL')}
                  className="rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                >
                  <option value="ALL">All Disciplines</option>
                  {DISCIPLINE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as TravelRegion | 'ALL')}
                  className="rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                >
                  <option value="ALL">All Regions</option>
                  {REGION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {unlicensedCourses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#c9bfa9] bg-white/70 p-6 text-center text-xs text-[#4f5752]">
                  {racecourses.every((c) => c.isLicensed)
                    ? 'Every racecourse in the catalog is licensed! Register a custom venue in the next tab.'
                    : 'No unlicensed venues match your current search filters.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {unlicensedCourses.map((course) => {
                    const affordable = treasury >= course.licenseFeeUsd;
                    return (
                      <div
                        key={course.id}
                        className="flex flex-col justify-between rounded-xl border border-[#d6cdbc] bg-white p-3.5 shadow-sm"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-serif text-sm font-bold text-[#0f291e]">
                                {course.name}
                              </h3>
                              <p className="font-mono text-[10px] text-[#5b665f]">
                                {course.country} · {course.homeRegion.replace('_', ' ')} ·{' '}
                                {course.discipline.replace('_', ' ')}
                              </p>
                            </div>
                            <span className="rounded bg-[#ede8dc] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#8c6b14]">
                              {'★'.repeat(course.prestige)}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px] text-[#4f5752]">
                            <span className="rounded border border-[#e0d8c8] px-1.5 py-0.5">
                              {course.surface}
                            </span>
                            <span className="rounded border border-[#e0d8c8] px-1.5 py-0.5">
                              Annual: {formatUsd(course.annualAffiliationFeeUsd)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ede8dc] pt-2.5">
                          <span className="font-mono text-xs font-bold text-[#0f291e]">
                            {formatUsd(course.licenseFeeUsd)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleLicenseCatalogCourse(course)}
                            disabled={!affordable}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                              affordable
                                ? 'bg-[#0f291e] text-[#f8f5ee] hover:bg-[#1a4331]'
                                : 'cursor-not-allowed bg-[#e0d8c8] text-[#6d736e]'
                            }`}
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[#c59b27]" />
                            {affordable ? 'License Venue' : 'Insufficient Funds'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleCreateCustom} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Venue Name
                  </span>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Emerald Downs Park"
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Country Code
                  </span>
                  <input
                    type="text"
                    maxLength={12}
                    value={customCountry}
                    onChange={(e) => setCustomCountry(e.target.value)}
                    placeholder="USA"
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs uppercase text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Region
                  </span>
                  <select
                    value={customRegion}
                    onChange={(e) => setCustomRegion(e.target.value as TravelRegion)}
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  >
                    {REGION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Discipline
                  </span>
                  <select
                    value={customDiscipline}
                    onChange={(e) => handleDisciplineChange(e.target.value as Discipline)}
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  >
                    {DISCIPLINE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Surface
                  </span>
                  <select
                    value={customSurface}
                    onChange={(e) => setCustomSurface(e.target.value as SurfaceType)}
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  >
                    {SURFACE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Distance Presets (furlongs, comma-separated)
                  </span>
                  <input
                    type="text"
                    value={customDistancesText}
                    onChange={(e) => setCustomDistancesText(e.target.value)}
                    placeholder="6, 8, 10, 12"
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 font-mono text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#4f5752] mb-1">
                    Venue Prestige Tier
                  </span>
                  <select
                    value={customPrestige}
                    onChange={(e) => setCustomPrestige(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                    className="w-full rounded-lg border border-[#c9bfa9] bg-white px-3 py-2 text-xs text-[#0f291e] focus:border-[#0f291e] focus:outline-none"
                  >
                    <option value={1}>★ Regional (Charter {formatUsd(330_000)})</option>
                    <option value={2}>★★ Circuit (Charter {formatUsd(460_000)})</option>
                    <option value={3}>★★★ National (Charter {formatUsd(590_000)})</option>
                    <option value={4}>★★★★ Premier (Charter {formatUsd(720_000)})</option>
                    <option value={5}>★★★★★ Flagship (Charter {formatUsd(850_000)})</option>
                  </select>
                </label>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#d6cdbc] bg-white p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={licenseImmediately}
                  onChange={(e) => setLicenseImmediately(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0f291e]"
                />
                <div className="text-xs">
                  <p className="font-bold text-[#0f291e]">
                    License Immediately ({formatUsd(estimatedCustomFee)})
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#4f5752]">
                    Leave unchecked to add this custom track immediately at{' '}
                    <strong>$0</strong> as an available Guest Venue ({splitPct}% fee split), then
                    upgrade to full license anytime.
                  </p>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e0d8c8]">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#c9bfa9] bg-white px-4 py-2 text-xs font-semibold text-[#0f291e] hover:bg-[#ede8dc]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b27] px-4 py-2 text-xs font-bold text-[#0f291e] hover:bg-[#ddb74b] shadow-sm transition-colors"
                >
                  <Building2 className="h-3.5 w-3.5" />
                  {licenseImmediately ? 'Charter & License Track' : 'Add Custom Guest Track'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default LicenseOrAddTrackModal;
