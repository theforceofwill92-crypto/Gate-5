/**
 * Turf & Track Commissioner — Guided Weekly Action Inbox
 * Aggregates pending executive rulings, hearings, alerts, press sessions,
 * summit votes, and featured race-day cards into a prioritized checklist with
 * direct one-click jumps to each owning screen.
 */

import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Flag,
  FlaskConical,
  Gavel,
  Globe,
  Mic,
  Scale,
  Trophy,
  Video,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';

export interface InboxNavigationTarget {
  routeId:
    | 'RACE_DAY'
    | 'FILM_WEATHER'
    | 'MEDIA_INTEGRITY'
    | 'HOSPITALITY_LAB'
    | 'LABOR_BOOKIES'
    | 'RECIPROCITY_POOLS'
    | 'SUMMIT_PRESS'
    | 'WORLD_CUP_NAMING';
  raceId?: string;
}

export interface WeeklyActionInboxProps {
  onNavigate: (target: InboxNavigationTarget) => void;
}

type InboxPriority = 'CRITICAL' | 'ACTION' | 'OPTIONAL';

interface InboxItem {
  id: string;
  priority: InboxPriority;
  category: string;
  title: string;
  detail: string;
  ctaLabel: string;
  target: InboxNavigationTarget;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIORITY_BADGE: Record<InboxPriority, string> = {
  CRITICAL: 'bg-[#8b2635] text-white',
  ACTION: 'bg-[#c59b27] text-[#0f291e]',
  OPTIONAL: 'bg-[#ede8dc] text-[#4f5752]',
};

export const WeeklyActionInbox: React.FC<WeeklyActionInboxProps> = ({ onNavigate }) => {
  const {
    currentWeek,
    activeDisciplines,
    schedule,
    inquiries,
    protestCases,
    oddsAlerts,
    integrityCases,
    dopingSamples,
    laborGuilds,
    licenseRequests,
    pressSessions,
    summitResolutions,
    namingBids,
  } = useCommissioner();

  const items = useMemo<InboxItem[]>(() => {
    const list: InboxItem[] = [];

    const pendingInquiries = inquiries.filter((i) => i.status === 'PENDING');
    if (pendingInquiries.length > 0) {
      list.push({
        id: 'inbox_inquiries',
        priority: 'CRITICAL',
        category: 'Stewards',
        title: `${pendingInquiries.length} Pending Race Inquiry${pendingInquiries.length > 1 ? 'ies' : ''}`,
        detail: 'Issue official finish order, fines, or suspensions before closing the week.',
        ctaLabel: 'Open Stand',
        target: { routeId: 'RACE_DAY', raceId: pendingInquiries[0].raceId },
        icon: Gavel,
      });
    }

    const activeStoppages = laborGuilds.filter((g) => g.status === 'ACTIVE_STOPPAGE');
    const strikeNotices = laborGuilds.filter((g) => g.status === 'STRIKE_NOTICE');
    if (activeStoppages.length > 0) {
      list.push({
        id: 'inbox_labor_stop',
        priority: 'CRITICAL',
        category: 'Labor',
        title: `${activeStoppages.length} Active Backstretch Stoppage${activeStoppages.length > 1 ? 's' : ''}`,
        detail: 'Bargain wage index or dormitory upgrades to restore track operations.',
        ctaLabel: 'Bargain',
        target: { routeId: 'LABOR_BOOKIES' },
        icon: Briefcase,
      });
    } else if (strikeNotices.length > 0) {
      list.push({
        id: 'inbox_labor_notice',
        priority: 'ACTION',
        category: 'Labor',
        title: `${strikeNotices.length} Guild Strike Notice${strikeNotices.length > 1 ? 's' : ''}`,
        detail: 'Prevent a work stoppage by engaging the bargaining desk.',
        ctaLabel: 'Review',
        target: { routeId: 'LABOR_BOOKIES' },
        icon: Briefcase,
      });
    }

    const pendingSplits = dopingSamples.filter(
      (s) =>
        s.aSampleResult === 'ADVERSE_ANALYTICAL' &&
        (s.bSampleStatus === 'NOT_REQUESTED' || s.bSampleStatus === 'PENDING_SPLIT')
    );
    if (pendingSplits.length > 0) {
      list.push({
        id: 'inbox_doping',
        priority: 'CRITICAL',
        category: 'Lab',
        title: `${pendingSplits.length} Adverse A-Sample${pendingSplits.length > 1 ? 's' : ''} Pending Split-B`,
        detail: 'Order split-B forensic confirmation to uphold clean-sport protocols.',
        ctaLabel: 'Open Lab',
        target: { routeId: 'HOSPITALITY_LAB' },
        icon: FlaskConical,
      });
    }

    const openProtests = protestCases.filter((p) => p.ruling === 'OPEN');
    if (openProtests.length > 0) {
      list.push({
        id: 'inbox_protests',
        priority: 'ACTION',
        category: 'Film Room',
        title: `${openProtests.length} Open Replay Protest${openProtests.length > 1 ? 's' : ''}`,
        detail: 'Inspect lateral lane replay frames and enter a precedent-aware ruling.',
        ctaLabel: 'Watch Film',
        target: { routeId: 'FILM_WEATHER' },
        icon: Video,
      });
    }

    const openCriticalAlerts = oddsAlerts.filter(
      (a) => a.status === 'OPEN' && a.severity === 'CRITICAL'
    );
    const activeCases = integrityCases.filter((c) => c.status === 'INVESTIGATING');
    if (openCriticalAlerts.length > 0 || activeCases.length > 0) {
      list.push({
        id: 'inbox_integrity',
        priority: openCriticalAlerts.length > 0 ? 'CRITICAL' : 'ACTION',
        category: 'Integrity',
        title:
          openCriticalAlerts.length > 0
            ? `${openCriticalAlerts.length} Critical Odds-Drift Alert${openCriticalAlerts.length > 1 ? 's' : ''}`
            : `${activeCases.length} Active Integrity Investigation${activeCases.length > 1 ? 's' : ''}`,
        detail: 'Review betting steam anomalies and issue disciplinary or clearance rulings.',
        ctaLabel: 'Inspect',
        target: { routeId: 'MEDIA_INTEGRITY' },
        icon: Scale,
      });
    }

    const pendingPress = pressSessions.filter((p) => p.status === 'PENDING');
    if (pendingPress.length > 0) {
      list.push({
        id: 'inbox_press',
        priority: 'ACTION',
        category: 'Press Room',
        title: `${pendingPress.length} Press Conference${pendingPress.length > 1 ? 's' : ''} Waiting`,
        detail: 'Shape public trust and board confidence with your official media response.',
        ctaLabel: 'Respond',
        target: { routeId: 'SUMMIT_PRESS' },
        icon: Mic,
      });
    }

    const floorResolutions = summitResolutions.filter(
      (r) => r.status === 'ON_FLOOR' || r.status === 'DRAFT'
    );
    if (floorResolutions.length > 0) {
      list.push({
        id: 'inbox_summit',
        priority: 'OPTIONAL',
        category: 'Summit',
        title: `${floorResolutions.length} Global Summit Bill${floorResolutions.length > 1 ? 's' : ''} Open`,
        detail: 'Lobby regional delegates or call a supermajority vote on the floor.',
        ctaLabel: 'Floor Vote',
        target: { routeId: 'SUMMIT_PRESS' },
        icon: Globe,
      });
    }

    const pendingPermits = licenseRequests.filter((r) => r.status === 'PENDING');
    if (pendingPermits.length > 0) {
      list.push({
        id: 'inbox_permits',
        priority: 'OPTIONAL',
        category: 'Reciprocity',
        title: `${pendingPermits.length} Cross-Border Permit Request${pendingPermits.length > 1 ? 's' : ''}`,
        detail: 'Approve, stay, or deny visiting riders/drivers under treaty enforcement.',
        ctaLabel: 'Decide',
        target: { routeId: 'RECIPROCITY_POOLS' },
        icon: Globe,
      });
    }

    const openBids = namingBids.filter((b) => b.status === 'OPEN');
    if (openBids.length > 0) {
      list.push({
        id: 'inbox_naming',
        priority: 'OPTIONAL',
        category: 'Commercial',
        title: `${openBids.length} Naming-Rights Bid${openBids.length > 1 ? 's' : ''} Open`,
        detail: 'Weigh multi-season sponsorship fees against heritage trust sensitivity.',
        ctaLabel: 'View Bids',
        target: { routeId: 'WORLD_CUP_NAMING' },
        icon: Trophy,
      });
    }

    const activeSet = new Set(activeDisciplines);
    const weekFeature = schedule
      .filter((r) => r.week === currentWeek && activeSet.has(r.discipline) && r.results.length === 0)
      .sort((a, b) => (a.grade === 'G1' ? -1 : b.grade === 'G1' ? 1 : b.purse - a.purse))[0];

    if (weekFeature) {
      list.push({
        id: 'inbox_feature_race',
        priority: 'ACTION',
        category: `Week ${currentWeek}`,
        title: `Run Feature: ${weekFeature.name}`,
        detail: `${weekFeature.grade} · ${weekFeature.distanceFurlongs}f · ${weekFeature.entries.length} entries on live stand.`,
        ctaLabel: 'Launch',
        target: { routeId: 'RACE_DAY', raceId: weekFeature.id },
        icon: Flag,
      });
    }

    const rank: Record<InboxPriority, number> = { CRITICAL: 0, ACTION: 1, OPTIONAL: 2 };
    return list.sort((a, b) => rank[a.priority] - rank[b.priority]);
  }, [
    currentWeek,
    activeDisciplines,
    schedule,
    inquiries,
    protestCases,
    oddsAlerts,
    integrityCases,
    dopingSamples,
    laborGuilds,
    licenseRequests,
    pressSessions,
    summitResolutions,
    namingBids,
  ]);

  const criticalCount = items.filter((i) => i.priority === 'CRITICAL').length;

  return (
    <section
      aria-label="Guided Weekly Action Inbox"
      className="rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] shadow-sm overflow-hidden"
    >
      <div className="bg-[#0f291e] px-5 py-3.5 border-b border-[#c59b27]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[#f8f5ee]">
        <div className="flex items-center gap-2.5">
          <ClipboardList className="h-5 w-5 text-[#c59b27] shrink-0" />
          <div>
            <h2 className="font-serif text-lg font-bold leading-tight">
              Weekly Action Inbox
            </h2>
            <p className="font-mono text-[10px] text-[#ddb74b] uppercase tracking-wider">
              Week {currentWeek} Guided Workflow · {items.length} Item{items.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {criticalCount > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#8b2635] px-2.5 py-1 font-mono text-[10px] font-bold text-white">
              <AlertTriangle className="h-3 w-3" />
              {criticalCount} Urgent
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1a4331] border border-[#7ad9a8]/40 px-2.5 py-1 font-mono text-[10px] font-bold text-[#7ad9a8]">
              <CheckCircle2 className="h-3 w-3" />
              Clear to Advance
            </span>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="px-5 py-6 flex items-center justify-center gap-2.5 text-[#1e6f4e]">
          <CheckCircle2 className="h-5 w-5" />
          <p className="font-serif font-bold text-base">
            All weekly dockets cleared — ready to advance to Race Day.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px md:bg-[#e0d8c8]">
          {items.slice(0, 6).map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="bg-[#fffcf7] px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#f5f0e5] transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`mt-0.5 rounded-lg p-2 shrink-0 ${
                      item.priority === 'CRITICAL'
                        ? 'bg-[#f7e4e7] text-[#8b2635]'
                        : item.priority === 'ACTION'
                          ? 'bg-[#f5ebd0] text-[#8c6b14]'
                          : 'bg-[#ede8dc] text-[#0f291e]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase ${PRIORITY_BADGE[item.priority]}`}
                      >
                        {item.priority}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#707873]">
                        {item.category}
                      </span>
                    </div>
                    <p className="font-serif text-sm font-bold text-[#0f291e] truncate mt-0.5">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#4f5752] leading-snug line-clamp-1">
                      {item.detail}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0f291e] px-2.5 py-2 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331] shrink-0 whitespace-nowrap transition-colors"
                >
                  {item.ctaLabel}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default WeeklyActionInbox;
