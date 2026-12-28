/**
 * Turf & Track Commissioner — Apprentice Academy & Track Capital Works View
 * Heritage Turf Club & Stewards' Stand workspace featuring:
 *   1. Apprentice Academy: Rookie leaderboard with monospace win totals,
 *      bug-tier badges, active weight claims (disabled in G1 / Triple Crown),
 *      veteran mentor assignment dropdowns, and graduation log.
 *   2. Track Capital Works: Per-racecourse upgrade cards with staged cost
 *      progress bars, completion timelines, synthetic/drainage/floodlight/rail
 *      funding controls, and welfare/clash impact previews.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Droplets,
  GraduationCap,
  Hammer,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  BUG_TIER_LABELS,
  CAPITAL_PROJECT_SPECS,
  CAPITAL_STATUS_LABELS,
  computeWeeklyCapitalDrawUsd,
  getCourseCapitalModifiers,
} from '../engine/academyCapitalEngine';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import type {
  BugAllowanceTier,
  CapitalProjectType,
} from '../types/academyAndCapital';
import type { TravelRegion } from '../types/expansion';
import type { Discipline } from '../types/racing';

type AcademyTab = 'ACADEMY' | 'CAPITAL';

const PROJECT_TYPES: CapitalProjectType[] = [
  'SYNTHETIC_ALL_WEATHER_STRIP',
  'TURF_SUB_DRAINAGE',
  'FLOODLIGHT_NIGHT_RACING',
  'SAFETY_RAIL_UPGRADE',
];

const BUG_BADGE_STYLE: Record<BugAllowanceTier, string> = {
  TEN_LB_BUG: 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]',
  SEVEN_LB_BUG: 'bg-[#f5ebd0] text-[#5e460d] border-[#c59b27]/70',
  FIVE_LB_BUG: 'bg-[#e9ecea] text-[#1f3b2e] border-[#8aa396]',
  GRADUATED_JOURNEYMAN: 'bg-emerald-900 text-emerald-50 border-emerald-600',
};

const PROJECT_ICONS: Record<CapitalProjectType, React.ComponentType<{ className?: string }>> = {
  SYNTHETIC_ALL_WEATHER_STRIP: Sparkles,
  TURF_SUB_DRAINAGE: Droplets,
  FLOODLIGHT_NIGHT_RACING: Lightbulb,
  SAFETY_RAIL_UPGRADE: ShieldCheck,
};

function getNextMilestoneWins(wins: number): { target: number; label: string } {
  if (wins < 5) return { target: 5, label: '7 lb Bug' };
  if (wins < 20) return { target: 20, label: '5 lb Bug' };
  if (wins < 40) return { target: 40, label: 'Journeyman' };
  return { target: 40, label: 'Graduated' };
}

export const AcademyAndCapitalView: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    humans,
    racecourses,
    postTimeSlots,
    apprentices,
    capitalProjects,
    setApprenticeMentor,
    fundCapitalProject,
    mintAcademyClassNow,
  } = useCommissioner();

  const [activeTab, setActiveTab] = useState<AcademyTab>('ACADEMY');
  const [discFilter, setDiscFilter] = useState<'ALL' | Discipline>('ALL');
  const [regionFilter, setRegionFilter] = useState<'ALL' | TravelRegion>('ALL');
  const [focusProjectType, setFocusProjectType] = useState<'ALL' | CapitalProjectType>('ALL');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const humansById = useMemo(() => new Map(humans.map((h) => [h.id, h])), [humans]);

  const eligibleMentors = useMemo(
    () =>
      humans
        .filter((h) => (h.role === 'JOCKEY' || h.role === 'DRIVER') && h.skill >= 78)
        .sort((a, b) => b.skill - a.skill),
    [humans]
  );

  const apprenticeActorIds = useMemo(
    () => new Set(apprentices.map((a) => a.actorId)),
    [apprentices]
  );

  const filteredApprentices = useMemo(() => {
    return [...apprentices]
      .filter((a) => (discFilter === 'ALL' ? true : a.disciplineSpecialty === discFilter))
      .filter((a) => (regionFilter === 'ALL' ? true : a.homeRegion === regionFilter))
      .sort((a, b) => b.rookiePoints - a.rookiePoints || b.careerWins - a.careerWins);
  }, [apprentices, discFilter, regionFilter]);

  const academyMetrics = useMemo(() => {
    const activeBugs = apprentices.filter((a) => a.bugTier !== 'GRADUATED_JOURNEYMAN').length;
    const graduated = apprentices.filter((a) => a.bugTier === 'GRADUATED_JOURNEYMAN').length;
    const totalWins = apprentices.reduce((sum, a) => sum + a.careerWins, 0);
    const mentored = apprentices.filter((a) => Boolean(a.mentorActorId)).length;
    return { activeBugs, graduated, totalWins, mentored };
  }, [apprentices]);

  const capitalMetrics = useMemo(() => {
    const active = capitalProjects.filter((p) => p.status === 'UNDER_CONSTRUCTION').length;
    const completed = capitalProjects.filter((p) => p.status === 'COMPLETED').length;
    const weeklyDraw = computeWeeklyCapitalDrawUsd(capitalProjects);
    const floodlitVenues = racecourses.filter(
      (c) => getCourseCapitalModifiers(c.id, capitalProjects).nightSlotUnlocked
    ).length;
    const activeClashes = postTimeSlots.filter((s) => s.overlapClashCount > 0).length;
    return { active, completed, weeklyDraw, floodlitVenues, activeClashes };
  }, [capitalProjects, postTimeSlots, racecourses]);

  const graduationLog = useMemo(() => {
    return [...apprentices]
      .filter((a) => a.bugTier === 'GRADUATED_JOURNEYMAN' || a.careerWins >= 20)
      .sort((a, b) => b.careerWins - a.careerWins);
  }, [apprentices]);

  const showNotice = (kind: 'ok' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 3200);
  };

  return (
    <div className="min-h-screen bg-[#f8f5ee] text-[#1a221e] pb-16">
      {/* Header Banner */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddb74b]">
              Licensing School &amp; Civil Engineering Desk · Season {seasonYear} Wk {currentWeek}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 flex items-center gap-2.5">
              <GraduationCap className="h-6 w-6 text-[#c59b27]" />
              Academy &amp; Track Capital Works
            </h1>
            <p className="text-xs sm:text-sm text-[#f8f5ee]/75 mt-1 max-w-2xl">
              Develop apprentice jockeys and drivers through automatic bug-allowance step-downs
              and fund long-horizon racecourse drainage, synthetic, lighting, and safety upgrades.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-[#091b13] p-1.5 rounded-xl border border-[#c59b27]/40">
            <button
              type="button"
              onClick={() => setActiveTab('ACADEMY')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'ACADEMY'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              Apprentice Academy
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('CAPITAL')}
              className={`px-4 py-2 rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition flex items-center gap-1.5 ${
                activeTab === 'CAPITAL'
                  ? 'bg-[#c59b27] text-[#0f291e]'
                  : 'text-[#f8f5ee]/75 hover:text-[#f8f5ee]'
              }`}
            >
              <Hammer className="h-3.5 w-3.5" />
              Track Capital Works
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {notice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-mono flex items-center gap-2 ${
              notice.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-300 text-rose-900'
            }`}
          >
            {notice.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        {activeTab === 'ACADEMY' ? (
          <>
            {/* Academy Telemetry KPIs */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Active Bug Riders
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {academyMetrics.activeBugs}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  No bug claim in G1 / TC legs
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Graduated Journeymen
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300 mt-1">
                  {academyMetrics.graduated}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Milestone: 40 career wins
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Total Cohort Wins
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#f8f5ee] mt-1">
                  {academyMetrics.totalWins}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Across {apprentices.length} enrolled licensees
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                  Active Mentorships
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {academyMetrics.mentored} / {apprentices.length}
                </p>
                <p className="font-mono text-[11px] text-[#f8f5ee]/70 mt-0.5">
                  Bonus post-race skill growth
                </p>
              </div>
            </section>

            {/* Filters & Cohort Action */}
            <section className="rounded-xl border border-[#d6ccb4] bg-[#fdfbf6] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter apprentices by discipline"
                  value={discFilter}
                  onChange={(e) => setDiscFilter(e.target.value as 'ALL' | Discipline)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Disciplines</option>
                  <option value="FLAT_TURF">Flat Turf</option>
                  <option value="FLAT_DIRT">Flat Dirt</option>
                  <option value="STEEPLECHASE">Steeplechase</option>
                  <option value="HARNESS">Harness</option>
                  <option value="QUARTER_HORSE">Quarter Horse</option>
                </select>
                <select
                  aria-label="Filter apprentices by region"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value as 'ALL' | TravelRegion)}
                  className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-3 py-1.5 text-xs font-mono text-[#1a221e]"
                >
                  <option value="ALL">All Regions</option>
                  <option value="NORTH_AMERICA">North America</option>
                  <option value="EUROPE">Europe</option>
                  <option value="JAPAN">Japan</option>
                  <option value="AUSTRALIA">Australia</option>
                  <option value="MIDDLE_EAST">Middle East</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  mintAcademyClassNow(2);
                  showNotice('ok', 'Licensed 2 fresh academy apprentices with 10 lb bug claims.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] text-[#ddb74b] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition"
              >
                <UserPlus className="h-3.5 w-3.5" />
                License Intake (+2)
              </button>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Rookie Leaderboard */}
              <section className="lg:col-span-8 rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] shadow-sm overflow-hidden">
                <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/60 flex items-center justify-between">
                  <h2 className="font-serif text-base font-bold">
                    Rookie Leaderboard ({filteredApprentices.length})
                  </h2>
                  <span className="font-mono text-[10px] text-[#ddb74b]">
                    10 lb (&lt;5) · 7 lb (5–19) · 5 lb (20–39) · 0 lb (40+)
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#f1ecdf] border-b border-[#d6ccb4] font-mono text-[10px] uppercase tracking-wider text-[#524c3e]">
                        <th className="px-3 py-2.5">Apprentice</th>
                        <th className="px-3 py-2.5">Bug Tier</th>
                        <th className="px-3 py-2.5 text-right">Claim</th>
                        <th className="px-3 py-2.5 text-right">Wins / Pts</th>
                        <th className="px-3 py-2.5">Veteran Mentor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6dfd0] text-xs">
                      {filteredApprentices.map((app) => {
                        const actor = humansById.get(app.actorId);
                        const milestone = getNextMilestoneWins(app.careerWins);
                        const pct = Math.min(100, Math.round((app.careerWins / milestone.target) * 100));
                        const mentorCandidates = eligibleMentors.filter(
                          (m) => m.id !== app.actorId && !apprenticeActorIds.has(m.id)
                        );
                        return (
                          <tr key={app.id} className="hover:bg-[#f7f2e6] transition">
                            <td className="px-3 py-2.5">
                              <p className="font-serif font-bold text-sm text-[#0f291e]">
                                {actor?.name ?? app.actorId}
                              </p>
                              <p className="font-mono text-[10px] text-[#6d6657]">
                                {actor?.role ?? 'JOCKEY'} · Skill {actor?.skill ?? 70} · Cohort {app.academyCohortYear}
                              </p>
                              <p className="font-mono text-[10px] text-[#7a7364]">
                                {app.disciplineSpecialty.replace('_', ' ')} · {app.homeRegion.replace('_', ' ')}
                              </p>
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold whitespace-nowrap ${BUG_BADGE_STYLE[app.bugTier]}`}
                              >
                                {BUG_TIER_LABELS[app.bugTier]}
                              </span>
                              <div className="mt-1.5 w-24">
                                <div className="h-1.5 rounded-full bg-[#e2dac7] overflow-hidden">
                                  <div
                                    className="h-full bg-[#0f291e]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <p className="font-mono text-[9px] text-[#6d6657] mt-0.5">
                                  {app.bugTier === 'GRADUATED_JOURNEYMAN'
                                    ? 'Graduated'
                                    : `${app.careerWins}/${milestone.target} → ${milestone.label}`}
                                </p>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-[#0f291e]">
                              {app.weightAllowanceLbs > 0 ? `-${app.weightAllowanceLbs} lbs` : '0 lbs'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              <p className="font-bold text-[#0f291e]">{app.careerWins} W</p>
                              <p className="text-[10px] text-[#5e460d]">{app.rookiePoints} pts</p>
                            </td>
                            <td className="px-3 py-2.5">
                              <select
                                aria-label={`Assign mentor for ${actor?.name ?? app.actorId}`}
                                value={app.mentorActorId ?? ''}
                                onChange={(e) => {
                                  const nextMentor = e.target.value || null;
                                  setApprenticeMentor(app.id, nextMentor);
                                  showNotice(
                                    'ok',
                                    nextMentor
                                      ? `Paired ${actor?.name ?? app.actorId} with ${humansById.get(nextMentor)?.name ?? nextMentor}.`
                                      : `Cleared mentor assignment for ${actor?.name ?? app.actorId}.`
                                  );
                                }}
                                className="rounded-lg border border-[#c9bfa7] bg-[#f8f5ee] px-2 py-1 text-[11px] font-mono text-[#1a221e] max-w-[180px]"
                              >
                                <option value="">Unassigned</option>
                                {mentorCandidates.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name} (Sk {m.skill})
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Graduation Log */}
              <aside className="lg:col-span-4 rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] overflow-hidden shadow-md">
                <div className="px-4 py-3 border-b border-[#36454e] flex items-center justify-between">
                  <h3 className="font-serif text-sm font-bold text-[#f8f5ee] flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-[#ddb74b]" />
                    Graduation &amp; Senior Watch
                  </h3>
                  <span className="font-mono text-[10px] text-[#9aa7b0]">
                    {graduationLog.length} rider(s)
                  </span>
                </div>
                <div className="p-4 space-y-2.5 max-h-[420px] overflow-y-auto">
                  {graduationLog.length === 0 ? (
                    <p className="text-xs font-mono text-[#9aa7b0]">
                      No apprentices have reached 20 wins yet. Active winners advance from 10 lb
                      to 7 lb, 5 lb, and full Journeyman status at 40 wins.
                    </p>
                  ) : (
                    graduationLog.map((app) => {
                      const actor = humansById.get(app.actorId);
                      const isGrad = app.bugTier === 'GRADUATED_JOURNEYMAN';
                      return (
                        <div
                          key={app.id}
                          className="rounded-xl border border-[#36454e] bg-[#12181c] p-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-serif text-sm font-bold text-[#f8f5ee]">
                              {actor?.name ?? app.actorId}
                            </p>
                            <p className="font-mono text-[10px] text-[#9aa7b0]">
                              {isGrad
                                ? `Graduated Season ${app.graduatedSeasonYear ?? seasonYear}`
                                : `${40 - app.careerWins} win(s) to Journeyman`}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-bold tabular-nums text-[#ddb74b]">
                            {app.careerWins} W
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>
            </div>
          </>
        ) : (
          /* ===================== TRACK CAPITAL WORKS TAB ===================== */
          <>
            {/* Capital Telemetry Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Under Construction
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {capitalMetrics.active}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Staged weekly treasury draws
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Completed Upgrades
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-emerald-300 mt-1">
                  {capitalMetrics.completed}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Permanent course modifiers live
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27]/40 bg-[#1b2328] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                  Weekly Works Draw
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#f8f5ee] mt-1">
                  {formatUsdCompact(capitalMetrics.weeklyDraw)}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Treasury: {formatUsdCompact(treasury)}
                </p>
              </div>
              <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] p-4 shadow-sm">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                  Floodlit Night Venues
                </p>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#ddb74b] mt-1">
                  {capitalMetrics.floodlitVenues} / {racecourses.length}
                </p>
                <p className="font-mono text-[11px] text-[#f8f5ee]/70 mt-0.5">
                  {capitalMetrics.activeClashes} active post-time clash(es)
                </p>
              </div>
            </section>

            {/* Upgrade Filter / Impact Preview Pills */}
            <section className="rounded-xl border border-[#d6ccb4] bg-[#fdfbf6] p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFocusProjectType('ALL')}
                  className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                    focusProjectType === 'ALL'
                      ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                      : 'bg-[#f8f5ee] text-[#4c4637] border-[#c9bfa7]'
                  }`}
                >
                  All Upgrades
                </button>
                {PROJECT_TYPES.map((pt) => {
                  const spec = CAPITAL_PROJECT_SPECS[pt];
                  const Icon = PROJECT_ICONS[pt];
                  const active = focusProjectType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => setFocusProjectType(pt)}
                      className={`rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                        active
                          ? 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                          : 'bg-[#f8f5ee] text-[#4c4637] border-[#c9bfa7] hover:border-[#0f291e]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {spec.shortLabel}
                    </button>
                  );
                })}
              </div>

              {focusProjectType !== 'ALL' && (
                <div className="rounded-xl border border-[#c59b27]/40 bg-[#f5ebd0]/50 px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <p className="font-serif font-bold text-sm text-[#0f291e]">
                      {CAPITAL_PROJECT_SPECS[focusProjectType].label}
                    </p>
                    <p className="text-[#4c4637]">
                      {CAPITAL_PROJECT_SPECS[focusProjectType].description}
                    </p>
                  </div>
                  <div className="font-mono text-[11px] shrink-0 text-[#0f291e] space-x-3">
                    <span>
                      Cost: <strong>{formatUsdCompact(CAPITAL_PROJECT_SPECS[focusProjectType].totalCostUsd)}</strong>
                    </span>
                    <span>
                      Build: <strong>{CAPITAL_PROJECT_SPECS[focusProjectType].durationWeeks} wk</strong>
                    </span>
                    <span>
                      Injury:{' '}
                      <strong>
                        {Math.round(CAPITAL_PROJECT_SPECS[focusProjectType].injuryRiskDeltaPct * 100)}%
                      </strong>
                    </span>
                    <span>
                      Maint:{' '}
                      <strong>
                        {CAPITAL_PROJECT_SPECS[focusProjectType].maintenanceDeltaPct >= 0 ? '+' : ''}
                        {Math.round(CAPITAL_PROJECT_SPECS[focusProjectType].maintenanceDeltaPct * 100)}%
                      </strong>
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Per-Racecourse Upgrade Cards */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {racecourses.map((course) => {
                const courseProjects = capitalProjects.filter((p) => p.racecourseId === course.id);
                const mods = getCourseCapitalModifiers(course.id, capitalProjects);
                const shownTypes =
                  focusProjectType === 'ALL' ? PROJECT_TYPES : [focusProjectType];

                return (
                  <article
                    key={course.id}
                    className="rounded-2xl border border-[#d6ccb4] bg-[#fdfbf6] overflow-hidden shadow-sm flex flex-col"
                  >
                    <div className="px-4 py-3 bg-[#0f291e] text-[#f8f5ee] border-b border-[#c59b27]/50 flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-base font-bold">{course.name}</h3>
                        <p className="font-mono text-[10px] text-[#ddb74b]">
                          {course.surface} · Going {course.currentGoing} · Pen{' '}
                          {course.telemetry.penetrometerReading.toFixed(1)} · Cushion{' '}
                          {course.telemetry.cushionDepthInches.toFixed(1)}&quot;
                        </p>
                      </div>
                      <div className="text-right font-mono text-[10px] text-[#f8f5ee]/80">
                        <p>Maint ×{mods.maintenanceMultiplier.toFixed(2)}</p>
                        <p>Injury ×{mods.injuryRiskMultiplier.toFixed(2)}</p>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5 flex-1">
                      {shownTypes.map((pt) => {
                        const spec = CAPITAL_PROJECT_SPECS[pt];
                        const Icon = PROJECT_ICONS[pt];
                        const existing = courseProjects.find((p) => p.projectType === pt);
                        const progressPct = existing
                          ? Math.min(100, Math.round((existing.paidUsd / existing.totalCostUsd) * 100))
                          : 0;
                        const mobilizationUsd = Math.round(spec.totalCostUsd * 0.12);

                        return (
                          <div
                            key={pt}
                            className="rounded-xl border border-[#d6ccb4] bg-[#f8f5ee] p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <Icon className="h-4 w-4 text-[#0f291e] shrink-0 mt-0.5" />
                                <div className="min-w-0">
                                  <p className="font-serif text-xs font-bold text-[#0f291e]">
                                    {spec.label}
                                  </p>
                                  <p className="font-mono text-[10px] text-[#6d6657]">
                                    {formatUsdCompact(spec.totalCostUsd)} · {spec.durationWeeks} wk ·
                                    Maint {spec.maintenanceDeltaPct >= 0 ? '+' : ''}
                                    {Math.round(spec.maintenanceDeltaPct * 100)}% · Injury{' '}
                                    {Math.round(spec.injuryRiskDeltaPct * 100)}%
                                    {spec.nightSlotUnlocked ? ' · Night Slots' : ''}
                                  </p>
                                </div>
                              </div>

                              {existing ? (
                                <span
                                  className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                                    existing.status === 'COMPLETED'
                                      ? 'bg-emerald-900 text-emerald-50 border-emerald-600'
                                      : 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]'
                                  }`}
                                >
                                  {CAPITAL_STATUS_LABELS[existing.status]}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = fundCapitalProject(course.id, pt);
                                    if (res.ok) {
                                      showNotice(
                                        'ok',
                                        `Funded ${spec.shortLabel} at ${course.name} (mobilization ${formatUsd(mobilizationUsd)}).`
                                      );
                                    } else {
                                      showNotice('error', res.error ?? 'Could not fund project.');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] hover:bg-[#194030] border border-[#c59b27] text-[#ddb74b] px-2.5 py-1 font-mono text-[10px] font-bold shrink-0 transition"
                                >
                                  <Wrench className="h-3 w-3" />
                                  Fund ({formatUsdCompact(mobilizationUsd)})
                                </button>
                              )}
                            </div>

                            {existing && (
                              <div>
                                <div className="h-2 rounded-full bg-[#e2dac7] overflow-hidden">
                                  <div
                                    className={`h-full transition-all duration-300 ${
                                      existing.status === 'COMPLETED'
                                        ? 'bg-emerald-600'
                                        : 'bg-[#c59b27]'
                                    }`}
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between font-mono text-[10px] text-[#5e5a50] mt-1">
                                  <span>
                                    Paid {formatUsd(existing.paidUsd)} / {formatUsd(existing.totalCostUsd)} ({progressPct}%)
                                  </span>
                                  <span>
                                    {existing.status === 'COMPLETED'
                                      ? 'Active'
                                      : `Due Wk ${existing.completionWeek}`}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default AcademyAndCapitalView;
