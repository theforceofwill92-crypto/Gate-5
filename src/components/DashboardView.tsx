/**
 * Turf & Track Commissioner — Executive Dashboard View
 * Heritage Turf Club aesthetic: deep hunter green (#0f291e), ivory parchment (#f8f5ee),
 * burnished gold (#c59b27), dark slate data surfaces (#1b2328), monospace telemetry.
 */

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Coins,
  Crown,
  FastForward,
  Flag,
  Gavel,
  Globe,
  HeartPulse,
  Play,
  Radio,
  Shield,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import {
  calculateWeeklyFinancialReport,
  formatUsd,
  formatUsdCompact,
} from '../engine/economyEngine';
import { buildGuidedInboxSummary } from '../engine/executiveInboxEngine';
import { findNextCrownRace } from '../engine/seasonSimEngine';
import type { GuidedInboxItem, InboxNavigationTarget } from '../types/executiveInbox';
import type { Discipline, RaceGrade, ScheduledRace } from '../types/racing';
import type { ScenarioId } from '../types/scenarios';
import { ExecutiveTrendCharts } from './ExecutiveTrendCharts';
import { GuidedActionInbox } from './GuidedActionInbox';
import { ScenarioChallengeCard } from './ScenarioChallengeCard';
import { SimulateSeasonModal } from './SimulateSeasonModal';

export interface DashboardViewProps {
  governingBodyName?: string;
  scenarioId?: ScenarioId;
  onNavigateToRace?: (raceId: string) => void;
  onNavigateRoute?: (target: InboxNavigationTarget) => void;
  onNavigateToInboxTarget?: (targetViewTab: string, targetEntityId?: string | null) => void;
  onOpenInquiries?: () => void;
  onOpenCourses?: () => void;
  onOpenCalendar?: () => void;
  onOpenLicenseTrack?: () => void;
  onChangeScenario?: () => void;
}

const DISCIPLINE_LABEL: Record<Discipline, string> = {
  FLAT_TURF: 'Flat · Turf',
  FLAT_DIRT: 'Flat · Dirt',
  STEEPLECHASE: 'Steeplechase',
  HARNESS: 'Harness',
  QUARTER_HORSE: 'Quarter Sprint',
};

const GRADE_STYLE: Record<RaceGrade, string> = {
  G1: 'bg-[#c59b27] text-[#0f291e]',
  G2: 'bg-[#0f291e] text-[#ddb74b]',
  G3: 'bg-[#1a4331] text-[#f8f5ee]',
  LISTED: 'bg-[#ede8dc] text-[#8c6b14]',
  MAIDEN: 'bg-[#e5edf5] text-[#274c77]',
};

const GOING_BADGE_STYLE: Record<string, string> = {
  FAST: 'bg-[#e4f0e9] text-[#1e6f4e]',
  FIRM: 'bg-[#e4f0e9] text-[#1e6f4e]',
  GOOD: 'bg-[#f5ebd0] text-[#8c6b14]',
  SOFT: 'bg-[#f2e6da] text-[#7d5332]',
  HEAVY: 'bg-[#f7e4e7] text-[#8b2635]',
  MUDDY: 'bg-[#f7e4e7] text-[#8b2635]',
  SLOPPY: 'bg-[#f7e4e7] text-[#8b2635]',
};

function buildSparklinePoints(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  if (values.length === 1) return `0,${height / 2} ${width},${height / 2}`;
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = Math.max(1, maxVal - minVal);
  const padY = 6;
  const usableH = height - padY * 2;
  return values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * width;
      const y = padY + usableH - ((v - minVal) / range) * usableH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  governingBodyName = 'International Turf & Track Authority',
  scenarioId = 'SANDBOX_STEWARD',
  onNavigateToRace,
  onNavigateRoute,
  onNavigateToInboxTarget,
  onOpenInquiries,
  onOpenCourses,
  onOpenCalendar,
  onOpenLicenseTrack,
  onChangeScenario,
}) => {
  const {
    seasonYear,
    currentWeek,
    treasury,
    publicTrust,
    horseWelfareRating,
    activeDisciplines,
    horses,
    humans,
    racecourses,
    schedule,
    vetRecords,
    protestCases,
    dopingSamples,
    integrityCases,
    oddsAlerts,
    weatherFronts,
    laborGuilds,
    licenseRequests,
    postTimeSlots,
    pressSessions,
    renewalTalks,
    summitResolutions,
    activeCrisis,
    newsFeed,
    inquiries,
    lastFinancialReport,
    financialHistory,
    executiveHistory,
    deferredInboxIdsByWeek,
    takeoutRateOverride,
    advanceWeek,
    resolveCrisis,
    ruleOnVetInspection,
    orderSplitBSample,
    shiftRacePostTime,
    decideLicenseRequest,
    clearOddsAlert,
    autoDeferNonCriticalInboxItems,
    restoreDeferredInboxItems,
    simulateNextCrownRace,
    simulateFullSeason,
  } = useCommissioner();

  const [highlightedInboxId, setHighlightedInboxId] = useState<string | null>(null);
  const [simModalOpen, setSimModalOpen] = useState(false);

  const nextCrownTarget = useMemo(
    () => findNextCrownRace(schedule, currentWeek, racecourses),
    [schedule, currentWeek, racecourses]
  );

  const inboxSummary = useMemo(
    () =>
      buildGuidedInboxSummary({
        seasonYear,
        currentWeek,
        horses,
        racecourses,
        schedule,
        vetRecords,
        protestCases,
        dopingSamples,
        integrityCases,
        oddsAlerts,
        weatherFronts,
        laborGuilds,
        licenseRequests,
        postTimeSlots,
        pressSessions,
        renewalTalks,
        summitResolutions,
        deferredInboxIdsByWeek,
      }),
    [
      seasonYear,
      currentWeek,
      horses,
      racecourses,
      schedule,
      vetRecords,
      protestCases,
      dopingSamples,
      integrityCases,
      oddsAlerts,
      weatherFronts,
      laborGuilds,
      licenseRequests,
      postTimeSlots,
      pressSessions,
      renewalTalks,
      summitResolutions,
      deferredInboxIdsByWeek,
    ]
  );

  const guidedInboxItems = inboxSummary.activeItems;

  const criticalBlockers = useMemo(
    () =>
      guidedInboxItems.filter(
        (item) => item.isAdvanceBlocker || item.severity === 'CRITICAL_BLOCKER'
      ),
    [guidedInboxItems]
  );

  const handleInboxJumpToDesk = (targetViewTab: string, targetEntityId: string | null) => {
    if (onNavigateToInboxTarget) {
      onNavigateToInboxTarget(targetViewTab, targetEntityId);
      return;
    }
    if (targetViewTab === 'RACE_DAY' && targetEntityId && onNavigateToRace) {
      onNavigateToRace(targetEntityId);
      return;
    }
    if (onNavigateRoute) {
      onNavigateRoute({
        routeId: targetViewTab as InboxNavigationTarget['routeId'],
        raceId: targetViewTab === 'RACE_DAY' ? targetEntityId ?? undefined : undefined,
      });
    }
  };

  const handleInboxQuickAction = (item: GuidedInboxItem) => {
    if (!item.quickActionKind || !item.targetEntityId) return;
    switch (item.quickActionKind) {
      case 'UPHOLD_VET_SCRATCH':
        ruleOnVetInspection(item.targetEntityId, 'UPHOLD_SCRATCH');
        break;
      case 'ORDER_SPLIT_B_SAMPLE':
        orderSplitBSample(item.targetEntityId);
        break;
      case 'SHIFT_CLASHING_POST_TIME':
        shiftRacePostTime(item.targetEntityId, 30);
        break;
      case 'APPROVE_GUEST_PERMIT':
        decideLicenseRequest(item.targetEntityId, 'APPROVE');
        break;
      case 'DISMISS_LOW_ALERT':
        clearOddsAlert(item.targetEntityId);
        break;
    }
    if (highlightedInboxId === item.id) {
      setHighlightedInboxId(null);
    }
  };

  const handleFocusTopBlocker = () => {
    const top = criticalBlockers[0];
    if (top) {
      setHighlightedInboxId(top.id);
    }
  };

  const handleForceAdvance = () => {
    setHighlightedInboxId(null);
    advanceWeek();
  };

  const courseById = useMemo(
    () => new Map(racecourses.map((c) => [c.id, c])),
    [racecourses]
  );

  // Preview current week's projected handle before advancing.
  const currentWeekPreview = useMemo(() => {
    const weekRaces = schedule.filter((r) => r.week === currentWeek);
    return calculateWeeklyFinancialReport({
      seasonYear,
      week: currentWeek,
      weekRaces,
      racecourses,
      horses,
      humans,
      activeDisciplines,
      publicTrust,
      horseWelfareRating,
      customBaseTakeoutRate: takeoutRateOverride,
    });
  }, [
    schedule,
    currentWeek,
    seasonYear,
    racecourses,
    horses,
    humans,
    activeDisciplines,
    publicTrust,
    horseWelfareRating,
    takeoutRateOverride,
  ]);

  // Handle trend points (oldest -> newest) for SVG sparkline.
  const handleTrend = useMemo(() => {
    const historyHandles = [...financialHistory]
      .reverse()
      .slice(-7)
      .map((r) => r.totalHandle);
    const points = [...historyHandles, currentWeekPreview.totalHandle];
    // Provide clean baseline context on Week 1 so chart never renders empty.
    if (points.length < 3) {
      return [
        Math.round(currentWeekPreview.totalHandle * 0.72 + 1_200_000),
        Math.round(currentWeekPreview.totalHandle * 0.88 + 900_000),
        ...points,
      ];
    }
    return points;
  }, [financialHistory, currentWeekPreview.totalHandle]);

  const sparklinePoints = useMemo(() => buildSparklinePoints(handleTrend, 220, 56), [handleTrend]);

  const upcomingMarqueeRaces = useMemo<ScheduledRace[]>(() => {
    const activeSet = new Set(activeDisciplines);
    return schedule
      .filter((r) => activeSet.has(r.discipline) && r.week >= currentWeek && r.results.length === 0)
      .sort((a, b) => a.week - b.week || (a.grade === 'G1' ? -1 : 1))
      .slice(0, 6);
  }, [schedule, activeDisciplines, currentWeek]);

  const avgTrackSafety = useMemo(() => {
    if (racecourses.length === 0) return 0;
    const avgBudget =
      racecourses.reduce((sum, c) => sum + c.maintenanceBudget, 0) / racecourses.length;
    const budgetScore = Math.min(100, Math.round((avgBudget / 2_100_000) * 100));
    return Math.round(horseWelfareRating * 0.65 + budgetScore * 0.35);
  }, [racecourses, horseWelfareRating]);

  const pendingInquiries = useMemo(
    () => inquiries.filter((i) => i.status === 'PENDING'),
    [inquiries]
  );

  const tickerText = useMemo(() => {
    const headlines = newsFeed.slice(0, 6).map((n) => `WK ${n.week} · ${n.headline.toUpperCase()}`);
    if (headlines.length === 0) return 'TURF WIRE ACTIVE · ALL COURSES CLEAR FOR RACING';
    return headlines.join('   ◆   ');
  }, [newsFeed]);

  const latestCashflow = lastFinancialReport?.netCashflow ?? currentWeekPreview.netCashflow;
  const cashflowPositive = latestCashflow >= 0;

  return (
    <div className="min-h-screen bg-[#ede8dc] text-[#1c201e] pb-12">
      {/* Inline keyframes for smooth Turf Wire scrolling ticker */}
      <style>{`
        @keyframes ttcMarquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .ttc-ticker-track {
          display: flex;
          width: max-content;
          animation: ttcMarquee 32s linear infinite;
        }
        .ttc-ticker-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* Top Hunter Green Executive Header */}
      <header className="bg-[#0f291e] text-[#f8f5ee] border-b-2 border-[#c59b27]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0">
              <Shield className="h-6 w-6 text-[#c59b27]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#ddb74b]">
                  Season {seasonYear} · Week {currentWeek} of 48
                </span>
                <span className="rounded-full bg-[#1a4331] border border-[#c59b27]/40 px-2 py-0.5 font-mono text-[10px] text-[#7ad9a8]">
                  {activeDisciplines.length} Disciplines Active
                </span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                {governingBodyName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {pendingInquiries.length > 0 && (
              <button
                type="button"
                onClick={onOpenInquiries}
                className="inline-flex items-center gap-2 rounded-xl border border-[#8b2635] bg-[#8b2635]/90 px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-white hover:bg-[#a32e3f] transition-colors"
              >
                <Gavel className="h-4 w-4" />
                {pendingInquiries.length} Pending Inquiry
              </button>
            )}
            {criticalBlockers.length > 0 ? (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleFocusTopBlocker}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-[#c85a6a] bg-[#8b2635] px-4 py-2.5 text-xs font-bold text-[#f8f5ee] hover:bg-[#a32e3f] active:scale-[0.99] transition-all shadow-lg"
                >
                  <AlertOctagon className="h-4 w-4 text-[#f8f5ee]" />
                  Advance Blocked ({criticalBlockers.length} Critical)
                </button>
                <button
                  type="button"
                  onClick={handleForceAdvance}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#c59b27] bg-[#1a4331] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#c59b27] hover:text-[#0f291e] transition-colors"
                >
                  Advance Anyway (Auto-Defer)
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleForceAdvance}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#c59b27] px-5 py-3 text-sm font-bold text-[#0f291e] hover:bg-[#ddb74b] active:scale-[0.99] transition-all shadow-lg"
                >
                  <Play className="h-4 w-4 fill-[#0f291e]" />
                  Advance to Race Day
                </button>
                <button
                  type="button"
                  onClick={() => setSimModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#c59b27] bg-[#1a4331] px-4 py-3 text-xs font-mono font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#c59b27] hover:text-[#0f291e] transition-colors shadow"
                >
                  <FastForward className="h-4 w-4" />
                  Simulate Entire Season
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Scrolling Turf Wire News Ticker */}
        <div className="bg-[#1b2328] border-t border-[#36454e] overflow-hidden">
          <div className="max-w-7xl mx-auto flex items-center">
            <div className="shrink-0 z-10 flex items-center gap-1.5 bg-[#c59b27] text-[#0f291e] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest">
              <Radio className="h-3.5 w-3.5" />
              Turf Wire
            </div>
            <div className="overflow-hidden flex-1 py-1.5">
              <div className="ttc-ticker-track font-mono text-xs text-[#e6ebf0]">
                <span className="px-6">{tickerText}</span>
                <span className="px-6" aria-hidden="true">
                  {tickerText}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6">
        {/* Unlocked From Week 1 Quick-Action Bar */}
        <section
          aria-label="Season Quick Actions"
          className="rounded-2xl border border-[#c59b27]/50 bg-[#0f291e] px-4 py-3 text-[#f8f5ee] shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                <span>Unlocked From Week 1</span>
                <span className="text-[#f8f5ee]/35">·</span>
                <span className="text-[#7ad9a8]">{racecourses.length} World Tracks</span>
              </div>
              <p className="text-xs text-[#f8f5ee]/80 mt-0.5 truncate">
                {nextCrownTarget
                  ? `Next Crown Target: ${nextCrownTarget.name} (W${nextCrownTarget.week} · ${nextCrownTarget.racecourseName})`
                  : 'All remaining Triple Crown & G1 cards complete for this season.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onOpenCalendar) {
                    onOpenCalendar();
                  } else if (onNavigateRoute) {
                    onNavigateRoute({ routeId: 'CALENDAR' });
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#f8f5ee]/30 bg-[#1a4331] px-3 py-2 font-mono text-[11px] font-bold text-[#f8f5ee] hover:border-[#c59b27] transition-colors"
              >
                <Calendar className="h-3.5 w-3.5 text-[#ddb74b]" />
                Edit Calendar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onOpenLicenseTrack) {
                    onOpenLicenseTrack();
                  } else if (onOpenCourses) {
                    onOpenCourses();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#f8f5ee]/30 bg-[#1a4331] px-3 py-2 font-mono text-[11px] font-bold text-[#f8f5ee] hover:border-[#c59b27] transition-colors"
              >
                <Globe className="h-3.5 w-3.5 text-[#ddb74b]" />
                License New Track
              </button>
              <button
                type="button"
                onClick={() => simulateNextCrownRace('STOP_ON_CRITICAL_BLOCKER')}
                disabled={!nextCrownTarget}
                title={
                  nextCrownTarget
                    ? `Simulate up to morning of ${nextCrownTarget.name} (Week ${nextCrownTarget.week})`
                    : 'No upcoming Crown or G1 races left this season'
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-[11px] font-bold transition-colors ${
                  nextCrownTarget
                    ? 'border-[#c59b27] bg-[#1a4331] text-[#ddb74b] hover:bg-[#c59b27] hover:text-[#0f291e]'
                    : 'cursor-not-allowed border-[#f8f5ee]/15 bg-[#091b13] text-[#f8f5ee]/40'
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                Sim to Next Crown Race
              </button>
              <button
                type="button"
                onClick={() => setSimModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b27] px-3.5 py-2 font-mono text-[11px] font-bold text-[#0f291e] hover:bg-[#ddb74b] transition-colors shadow"
              >
                <FastForward className="h-3.5 w-3.5" />
                Sim Entire Season
              </button>
            </div>
          </div>
        </section>

        {/* Active Crisis Banner */}
        {activeCrisis && (
          <section className="rounded-2xl border-2 border-[#8b2635] bg-[#f7e4e7] p-5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-6 w-6 text-[#8b2635] shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#8b2635] text-white">
                      {activeCrisis.severity} · {activeCrisis.category}
                    </span>
                    <span className="font-mono text-xs text-[#8b2635]">
                      Triggered Week {activeCrisis.weekTriggered}
                    </span>
                  </div>
                  <h2 className="font-serif text-xl font-bold text-[#0f291e] mt-1">
                    {activeCrisis.title}
                  </h2>
                  <p className="text-sm text-[#4f5752] mt-0.5 max-w-2xl">
                    {activeCrisis.description}
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                {activeCrisis.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => resolveCrisis(choice.id)}
                    className="rounded-xl border border-[#0f291e] bg-[#0f291e] px-4 py-2.5 text-left text-xs text-[#f8f5ee] hover:bg-[#1a4331] transition-colors"
                  >
                    <p className="font-bold">{choice.label}</p>
                    <p className="font-mono text-[10px] text-[#ddb74b] mt-0.5">
                      {choice.treasuryDelta >= 0 ? '+' : ''}
                      {formatUsdCompact(choice.treasuryDelta)} · Trust {choice.publicTrustDelta >= 0 ? '+' : ''}
                      {choice.publicTrustDelta} · Welfare {choice.welfareDelta >= 0 ? '+' : ''}
                      {choice.welfareDelta}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Executive KPI Trio */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Treasury Balance */}
          <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                  League Treasury
                </span>
                <div className="h-8 w-8 rounded-lg bg-[#0f291e] flex items-center justify-center">
                  <Coins className="h-4 w-4 text-[#c59b27]" />
                </div>
              </div>
              <p className="font-mono text-3xl font-bold text-[#0f291e] mt-3 tracking-tight">
                {formatUsd(treasury)}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#e0d8c8] flex items-center justify-between">
              <span className="text-xs text-[#4f5752]">
                {lastFinancialReport ? `Wk ${lastFinancialReport.week} Net` : `Wk ${currentWeek} Est.`}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono text-xs font-bold ${
                  cashflowPositive ? 'text-[#1e6f4e]' : 'text-[#8b2635]'
                }`}
              >
                {cashflowPositive ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {cashflowPositive ? '+' : ''}
                {formatUsdCompact(latestCashflow)}
              </span>
            </div>
          </div>

          {/* Card 2: Pari-Mutuel Handle Trend */}
          <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-5 shadow-md flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#ddb74b]">
                  Pari-Mutuel Handle
                </span>
                <p className="font-mono text-2xl font-bold text-[#f8f5ee] mt-2">
                  {formatUsdCompact(currentWeekPreview.totalHandle)}
                </p>
                <p className="font-mono text-[11px] text-[#9aa7b0] mt-0.5">
                  Takeout {(currentWeekPreview.effectiveTakeoutRate * 100).toFixed(1)}% · TV{' '}
                  {formatUsdCompact(currentWeekPreview.simulcastRevenue)}
                </p>
              </div>
              <TrendingUp className="h-5 w-5 text-[#c59b27] shrink-0" />
            </div>

            <div className="mt-3 pt-2 border-t border-[#36454e]">
              <svg
                viewBox="0 0 220 56"
                className="w-full h-14 overflow-visible"
                role="img"
                aria-label="Weekly pari-mutuel handle trend sparkline"
              >
                <polyline
                  fill="none"
                  stroke="#c59b27"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={sparklinePoints}
                />
                {handleTrend.map((val, idx) => {
                  const minV = Math.min(...handleTrend);
                  const maxV = Math.max(...handleTrend);
                  const range = Math.max(1, maxV - minV);
                  const cx =
                    handleTrend.length > 1 ? (idx / (handleTrend.length - 1)) * 220 : 110;
                  const cy = 6 + 44 - ((val - minV) / range) * 44;
                  const isLatest = idx === handleTrend.length - 1;
                  return (
                    <circle
                      key={`${idx}-${val}`}
                      cx={cx}
                      cy={cy}
                      r={isLatest ? 4 : 2.5}
                      fill={isLatest ? '#7ad9a8' : '#ddb74b'}
                    />
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Card 3: Horse Welfare & Track Safety Meter */}
          <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                  Welfare &amp; Track Safety
                </span>
                <div className="h-8 w-8 rounded-lg bg-[#1e6f4e] flex items-center justify-center">
                  <HeartPulse className="h-4 w-4 text-[#f8f5ee]" />
                </div>
              </div>
              <div className="flex items-baseline justify-between mt-3">
                <p className="font-mono text-3xl font-bold text-[#0f291e]">{avgTrackSafety}%</p>
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                    avgTrackSafety >= 80
                      ? 'bg-[#e4f0e9] text-[#1e6f4e]'
                      : avgTrackSafety >= 60
                        ? 'bg-[#f5ebd0] text-[#8c6b14]'
                        : 'bg-[#f7e4e7] text-[#8b2635]'
                  }`}
                >
                  {avgTrackSafety >= 80 ? 'EXEMPLARY' : avgTrackSafety >= 60 ? 'WATCH' : 'AT RISK'}
                </span>
              </div>

              <div className="mt-3 h-3 w-full rounded-full bg-[#e0d8c8] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${avgTrackSafety}%`,
                    background:
                      avgTrackSafety >= 80
                        ? '#1e6f4e'
                        : avgTrackSafety >= 60
                          ? '#c59b27'
                          : '#8b2635',
                  }}
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#e0d8c8] flex items-center justify-between text-xs">
              <span className="font-mono text-[#4f5752]">
                Welfare <strong className="text-[#0f291e]">{horseWelfareRating}</strong> · Trust{' '}
                <strong className="text-[#0f291e]">{publicTrust}</strong>
              </span>
              {onOpenCourses && (
                <button
                  type="button"
                  onClick={onOpenCourses}
                  className="font-mono text-[11px] font-bold text-[#0f291e] underline decoration-[#c59b27] underline-offset-2 hover:text-[#1e6f4e]"
                >
                  Inspect Venues
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Guided Weekly Action Inbox */}
        <GuidedActionInbox
          seasonYear={seasonYear}
          currentWeek={currentWeek}
          items={guidedInboxItems}
          deferredCountThisWeek={inboxSummary.deferredCountThisWeek}
          highlightedItemId={highlightedInboxId}
          onJumpToDesk={handleInboxJumpToDesk}
          onQuickAction={handleInboxQuickAction}
          onAutoDeferNonCritical={autoDeferNonCriticalInboxItems}
          onRestoreDeferred={restoreDeferredInboxItems}
          onAdvanceWeek={handleForceAdvance}
        />

        {/* Active Commissioner Scenario Objectives */}
        <ScenarioChallengeCard
          scenarioId={scenarioId}
          onChangeScenario={onChangeScenario}
        />

        {/* Multi-Series Recharts Executive Telemetry Grid */}
        <ExecutiveTrendCharts
          history={executiveHistory}
          currentSeasonYear={seasonYear}
        />

        {/* Main Two-Column Executive Split */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upcoming Marquee Races (2/3 width) */}
          <div className="lg:col-span-2 rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e0d8c8] bg-[#fffcf7]">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-[#c59b27]" />
                <div>
                  <h2 className="font-serif text-xl font-bold text-[#0f291e]">
                    Upcoming Marquee Fixtures
                  </h2>
                  <p className="text-xs text-[#707873]">
                    Graded stakes scheduled across your sanctioned disciplines
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-[#8c6b14]">
                {upcomingMarqueeRaces.length} Listed
              </span>
            </div>

            {upcomingMarqueeRaces.length === 0 ? (
              <div className="p-8 text-center text-[#707873]">
                <Flag className="h-8 w-8 mx-auto mb-2 text-[#c59b27]" />
                <p className="font-serif text-lg text-[#0f291e]">Season Card Complete</p>
                <p className="text-xs mt-1">Advance the week to roll over into the next racing season.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#e0d8c8]">
                {upcomingMarqueeRaces.map((race) => {
                  const course = courseById.get(race.racecourseId);
                  const going = course?.currentGoing ?? 'GOOD';
                  return (
                    <div
                      key={race.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[#fffcf7] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-bold text-[#0f291e] bg-[#ede8dc] px-2 py-0.5 rounded inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-[#8c6b14]" />
                            WK {race.week}
                          </span>
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${GRADE_STYLE[race.grade]}`}
                          >
                            {race.grade}
                          </span>
                          {race.isTripleCrownLeg && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#f5ebd0] text-[#8c6b14] border border-[#c59b27]">
                              TRIPLE CROWN
                            </span>
                          )}
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                              GOING_BADGE_STYLE[going] ?? 'bg-[#ede8dc] text-[#4f5752]'
                            }`}
                          >
                            {going}
                          </span>
                        </div>
                        <h3 className="font-serif text-base font-bold text-[#0f291e] mt-1 truncate">
                          {race.name}
                        </h3>
                        <p className="text-xs text-[#4f5752]">
                          {course?.name ?? 'Sanctioned Venue'} · {DISCIPLINE_LABEL[race.discipline]} ·{' '}
                          {race.distanceFurlongs}f · {race.entries.length} entries
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-[#707873]">
                            Purse
                          </p>
                          <p className="font-mono text-sm font-bold text-[#8c6b14]">
                            {formatUsdCompact(race.purse)}
                          </p>
                        </div>
                        {onNavigateToRace && (
                          <button
                            type="button"
                            onClick={() => onNavigateToRace(race.id)}
                            className="rounded-lg border border-[#0f291e] bg-[#0f291e] px-3 py-2 font-mono text-[11px] font-bold text-[#f8f5ee] hover:bg-[#1a4331] transition-colors"
                          >
                            Inspect
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Recent Turf Wire Dispatches */}
          <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] shadow-md overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-[#36454e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#c59b27]" />
                <h2 className="font-serif text-lg font-bold text-[#f8f5ee]">Recent Dispatches</h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#9aa7b0]">
                {newsFeed.length} Logged
              </span>
            </div>
            <div className="divide-y divide-[#36454e] overflow-y-auto max-h-[380px]">
              {newsFeed.slice(0, 6).map((item) => (
                <article key={item.id} className="px-5 py-3.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#ddb74b]">
                      {item.category}
                    </span>
                    <span className="font-mono text-[10px] text-[#9aa7b0]">
                      S{item.seasonYear} · W{item.week}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#f8f5ee] leading-snug">
                    {item.headline}
                  </h3>
                  <p className="text-xs text-[#9aa7b0] mt-1 leading-relaxed">{item.body}</p>
                </article>
              ))}
            </div>
          </div>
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
    </div>
  );
};

export default DashboardView;
