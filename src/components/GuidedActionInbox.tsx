/**
 * Turf & Track Commissioner — Guided Weekly Action Inbox
 * Executive Desk triage queue surfacing CRITICAL_BLOCKER, HIGH_PRIORITY, and
 * ROUTINE_REVIEW items across Integrity, Welfare/Vet, Weather/Surface, Labor,
 * Media/Economy, and Governance with:
 *   - Domain filter pills (All, Integrity, Welfare, Economy & Media)
 *   - Dedicated Blockers Only quick toggle chip (preserving prior domain filter)
 *   - Auto-Defer All Non-Critical action bar control + Restore Deferred (N) chip
 *   - Resolution progress tracking, Jump-to-Desk routing, and safe inline quick actions
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  CloudRain,
  Coins,
  FastForward,
  Gavel,
  HeartPulse,
  Inbox,
  Scale,
  ShieldAlert,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import {
  isCriticalBlockerItem,
  isDeferrableNonCriticalItem,
} from '../engine/executiveInboxEngine';
import type {
  GuidedInboxItem,
  InboxDomain,
  InboxSeverity,
} from '../types/executiveInbox';

export type InboxDomainFilterKey =
  | 'ALL'
  | 'INTEGRITY'
  | 'WELFARE'
  | 'ECONOMY_MEDIA';

export interface GuidedActionInboxProps {
  seasonYear: number;
  currentWeek: number;
  items: GuidedInboxItem[];
  deferredCountThisWeek?: number;
  highlightedItemId?: string | null;
  onJumpToDesk: (targetViewTab: string, targetEntityId: string | null) => void;
  onQuickAction: (item: GuidedInboxItem) => void;
  onAutoDeferNonCritical?: () => number;
  onRestoreDeferred?: () => number;
  onAdvanceWeek?: () => void;
}

const DOMAIN_FILTER_PILLS: { key: InboxDomainFilterKey; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'INTEGRITY', label: 'Integrity' },
  { key: 'WELFARE', label: 'Welfare' },
  { key: 'ECONOMY_MEDIA', label: 'Economy & Media' },
];

const SEVERITY_BADGE: Record<
  InboxSeverity,
  { label: string; className: string; borderClass: string }
> = {
  CRITICAL_BLOCKER: {
    label: 'Critical Blocker',
    className: 'bg-[#8b2635] text-[#f8f5ee] border border-[#a83848]',
    borderClass: 'border-l-4 border-l-[#8b2635]',
  },
  HIGH_PRIORITY: {
    label: 'High Priority',
    className: 'bg-[#c59b27]/20 text-[#8c6b14] border border-[#c59b27]/60',
    borderClass: 'border-l-4 border-l-[#c59b27]',
  },
  ROUTINE_REVIEW: {
    label: 'Routine Review',
    className: 'bg-[#e4f0e9] text-[#1e6f4e] border border-[#1e6f4e]/35',
    borderClass: 'border-l-4 border-l-[#1e6f4e]',
  },
};

const DOMAIN_META: Record<
  InboxDomain,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  INTEGRITY: { label: 'Integrity', icon: ShieldAlert },
  WELFARE_VET: { label: 'Welfare & Vet', icon: HeartPulse },
  WEATHER_SURFACE: { label: 'Weather & Turf', icon: CloudRain },
  LABOR: { label: 'Labor Guilds', icon: Users },
  MEDIA_ECONOMY: { label: 'Media & Economy', icon: Coins },
  GOVERNANCE: { label: 'Governance', icon: Scale },
};

function matchesDomainFilter(
  item: GuidedInboxItem,
  filter: InboxDomainFilterKey
): boolean {
  switch (filter) {
    case 'ALL':
      return true;
    case 'INTEGRITY':
      return item.domain === 'INTEGRITY';
    case 'WELFARE':
      return item.domain === 'WELFARE_VET' || item.domain === 'WEATHER_SURFACE';
    case 'ECONOMY_MEDIA':
      return (
        item.domain === 'MEDIA_ECONOMY' ||
        item.domain === 'LABOR' ||
        item.domain === 'GOVERNANCE'
      );
  }
}

export const GuidedActionInbox: React.FC<GuidedActionInboxProps> = ({
  seasonYear,
  currentWeek,
  items,
  deferredCountThisWeek = 0,
  highlightedItemId = null,
  onJumpToDesk,
  onQuickAction,
  onAutoDeferNonCritical,
  onRestoreDeferred,
  onAdvanceWeek,
}) => {
  const [activeDomainFilter, setActiveDomainFilter] =
    useState<InboxDomainFilterKey>('ALL');
  const [blockersOnly, setBlockersOnly] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const weekKey = `${seasonYear}-W${currentWeek}`;
  const combinedQueueCount = items.length + deferredCountThisWeek;
  const baselineRef = useRef<{ weekKey: string; totalCount: number }>({
    weekKey,
    totalCount: combinedQueueCount,
  });

  if (baselineRef.current.weekKey !== weekKey) {
    baselineRef.current = { weekKey, totalCount: combinedQueueCount };
  } else if (combinedQueueCount > baselineRef.current.totalCount) {
    baselineRef.current.totalCount = combinedQueueCount;
  }

  useEffect(() => {
    setStatusMessage(null);
    setBlockersOnly(false);
  }, [weekKey]);

  useEffect(() => {
    if (!highlightedItemId) return;
    setBlockersOnly(false);
    setActiveDomainFilter('ALL');
    const el = document.getElementById(`inbox-item-${highlightedItemId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedItemId]);

  const totalWeeklyCount = Math.max(
    baselineRef.current.totalCount,
    combinedQueueCount
  );
  const clearedCount = Math.max(0, totalWeeklyCount - items.length);
  const progressPct =
    totalWeeklyCount > 0
      ? Math.min(100, Math.round((clearedCount / totalWeeklyCount) * 100))
      : 100;

  const blockerCount = useMemo(
    () => items.filter(isCriticalBlockerItem).length,
    [items]
  );

  const deferrableNonCriticalCount = useMemo(
    () => items.filter(isDeferrableNonCriticalItem).length,
    [items]
  );

  const domainCounts = useMemo<Record<InboxDomainFilterKey, number>>(
    () => ({
      ALL: items.length,
      INTEGRITY: items.filter((i) => matchesDomainFilter(i, 'INTEGRITY')).length,
      WELFARE: items.filter((i) => matchesDomainFilter(i, 'WELFARE')).length,
      ECONOMY_MEDIA: items.filter((i) =>
        matchesDomainFilter(i, 'ECONOMY_MEDIA')
      ).length,
    }),
    [items]
  );

  const filteredItems = useMemo(() => {
    if (blockersOnly) {
      return items.filter(isCriticalBlockerItem);
    }
    return items.filter((item) => matchesDomainFilter(item, activeDomainFilter));
  }, [items, blockersOnly, activeDomainFilter]);

  const handleDomainPillClick = (key: InboxDomainFilterKey) => {
    setActiveDomainFilter(key);
    if (blockersOnly) {
      setBlockersOnly(false);
    }
  };

  const handleToggleBlockersOnly = () => {
    setBlockersOnly((prev) => !prev);
  };

  const handleQuickClick = (item: GuidedInboxItem) => {
    setStatusMessage(`Action logged for ${item.title}.`);
    onQuickAction(item);
  };

  const handleAutoDeferClick = () => {
    if (!onAutoDeferNonCritical || deferrableNonCriticalCount === 0) return;
    const count = onAutoDeferNonCritical();
    if (count > 0) {
      setStatusMessage(
        `Auto-deferred ${count} non-critical item${count === 1 ? '' : 's'} for Week ${currentWeek}. Critical blockers remain active.`
      );
    }
  };

  const handleRestoreClick = () => {
    if (!onRestoreDeferred || deferredCountThisWeek === 0) return;
    const count = onRestoreDeferred();
    if (count > 0) {
      setStatusMessage(
        `Restored ${count} deferred item${count === 1 ? '' : 's'} back into Week ${currentWeek} review.`
      );
    }
  };

  return (
    <section
      id="guided-action-inbox"
      className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] shadow-sm overflow-hidden"
      aria-label="Guided Weekly Action Inbox"
    >
      {/* Header Bar */}
      <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#1a4331] border border-[#c59b27] flex items-center justify-center shrink-0">
              <Inbox className="h-5 w-5 text-[#c59b27]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-serif text-xl font-bold tracking-tight">
                  Guided Weekly Action Inbox
                </h2>
                {blockerCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#8b2635] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                    <AlertOctagon className="h-3 w-3" />
                    {blockerCount} Blocker{blockerCount === 1 ? '' : 's'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1e6f4e] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#f8f5ee]">
                    <CheckCircle2 className="h-3 w-3" />
                    Clear to Advance
                  </span>
                )}
              </div>
              <p className="text-xs text-[#d6cec0] mt-0.5">
                Cross-desk regulatory docket for Season {seasonYear}, Week{' '}
                {currentWeek} — ordered by severity and advance impact.
              </p>
            </div>
          </div>

          {/* Progress Counter */}
          <div className="min-w-[220px] rounded-xl border border-[#2d5743] bg-[#163628] px-4 py-2.5">
            <div className="flex items-center justify-between gap-3 font-mono text-[11px]">
              <span className="text-[#ddb74b] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                <ClipboardList className="h-3.5 w-3.5" />
                Progress
              </span>
              <span className="text-[#f8f5ee] font-bold tabular-nums">
                {clearedCount} of {totalWeeklyCount} cleared
              </span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-[#0a1d15] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  background: blockerCount > 0 ? '#c59b27' : '#7ad9a8',
                }}
              />
            </div>
            <p className="mt-1 font-mono text-[10px] text-[#9ec7b2] tabular-nums">
              {totalWeeklyCount === 0
                ? 'No pending docket items this week'
                : deferredCountThisWeek > 0
                  ? `${clearedCount} of ${totalWeeklyCount} cleared (${deferredCountThisWeek} deferred)`
                  : `${clearedCount} of ${totalWeeklyCount} resolved this week`}
            </p>
          </div>
        </div>

        {/* Filter Pills + Blockers Only Quick Toggle + Action Bar */}
        <div className="mt-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* Domain Filter Pills + Dedicated Blockers Only Chip */}
          <div className="flex flex-wrap items-center gap-2">
            {DOMAIN_FILTER_PILLS.map((pill) => {
              const isActive = !blockersOnly && activeDomainFilter === pill.key;
              const isSavedPriorFilter =
                blockersOnly && activeDomainFilter === pill.key;
              const count = domainCounts[pill.key];
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => handleDomainPillClick(pill.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors min-h-[36px] ${
                    isActive
                      ? 'bg-[#c59b27] text-[#0f291e]'
                      : isSavedPriorFilter
                        ? 'bg-[#1a4331] text-[#ddb74b] border border-[#c59b27]/50 hover:bg-[#23543d]'
                        : 'bg-[#1a4331] text-[#d6cec0] border border-[#2f5d47] hover:bg-[#23543d] hover:text-[#f8f5ee]'
                  }`}
                >
                  {pill.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      isActive
                        ? 'bg-[#0f291e] text-[#ddb74b]'
                        : 'bg-[#0f291e]/70 text-[#f8f5ee]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {/* Dedicated Blockers Only Quick Toggle Chip */}
            <button
              type="button"
              onClick={handleToggleBlockersOnly}
              aria-pressed={blockersOnly}
              title={
                blockersOnly
                  ? `Showing blockers only — click to restore ${DOMAIN_FILTER_PILLS.find((p) => p.key === activeDomainFilter)?.label ?? 'All'}`
                  : 'Filter immediately to critical advance blockers'
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-all min-h-[36px] border ${
                blockersOnly
                  ? 'bg-[#8b2635] text-[#f8f5ee] border-[#c59b27] ring-2 ring-[#ddb74b] shadow-md'
                  : blockerCount > 0
                    ? 'bg-[#5c1d28] text-[#f8f5ee] border-[#c59b27]/70 hover:bg-[#782332]'
                    : 'bg-[#163628] text-[#9ec7b2] border-[#2f5d47] hover:border-[#c59b27]/60'
              }`}
            >
              <AlertOctagon className="h-3.5 w-3.5 text-[#ddb74b]" />
              <span>Blockers Only ({blockerCount})</span>
            </button>
          </div>

          {/* Deferral Controls in Action Bar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onRestoreDeferred && deferredCountThisWeek > 0 && (
              <button
                type="button"
                onClick={handleRestoreClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27] bg-[#163628] px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1e4a36] transition-colors min-h-[36px]"
              >
                <ArchiveRestore className="h-3.5 w-3.5" />
                Restore Deferred ({deferredCountThisWeek})
              </button>
            )}

            {onAutoDeferNonCritical && (
              <button
                type="button"
                onClick={handleAutoDeferClick}
                disabled={deferrableNonCriticalCount === 0}
                title="Defer all routine review and non-blocking priority items for this week without touching critical blockers"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-all min-h-[36px] ${
                  deferrableNonCriticalCount > 0
                    ? 'bg-[#c59b27] text-[#0f291e] hover:bg-[#ddb74b] active:scale-[0.98] shadow-sm'
                    : 'bg-[#1a3327] text-[#789284] border border-[#2d4c3c] cursor-not-allowed'
                }`}
              >
                <FastForward className="h-3.5 w-3.5" />
                Auto-Defer All Non-Critical
                {deferrableNonCriticalCount > 0 && (
                  <span className="rounded bg-[#0f291e] px-1.5 py-0.5 text-[10px] text-[#ddb74b] tabular-nums">
                    {deferrableNonCriticalCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Feedback Toast */}
      {statusMessage && (
        <div className="px-5 py-2.5 bg-[#e4f0e9] border-b border-[#b9d9c8] flex items-center justify-between gap-2 text-xs text-[#0f291e]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-[#1e6f4e] shrink-0" />
            {statusMessage}
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="font-mono text-[10px] font-bold uppercase text-[#1e6f4e] hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Queue Body */}
      <div className="p-4 sm:p-5">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#c59b27]/60 bg-[#fffcf7] px-6 py-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-[#1e6f4e] mx-auto mb-2" />
            <h3 className="font-serif text-lg font-bold text-[#0f291e]">
              Executive Docket Cleared
            </h3>
            <p className="text-xs text-[#4f5752] mt-1 max-w-md mx-auto">
              {deferredCountThisWeek > 0
                ? `All active items for Week ${currentWeek} are cleared. ${deferredCountThisWeek} non-critical item${deferredCountThisWeek === 1 ? '' : 's'} remain safely deferred without altering regulatory records.`
                : `All regulatory scratches, protests, lab samples, labor notices, broadcast clashes, and governance permits have been addressed for Week ${currentWeek}.`}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">
              {onRestoreDeferred && deferredCountThisWeek > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreClick}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#c59b27] bg-[#f8f5ee] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0f291e] hover:bg-[#ede8dc] transition-colors"
                >
                  <ArchiveRestore className="h-4 w-4 text-[#8c6b14]" />
                  Restore Deferred ({deferredCountThisWeek})
                </button>
              )}
              {onAdvanceWeek && (
                <button
                  type="button"
                  onClick={onAdvanceWeek}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f291e] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331] transition-colors"
                >
                  Advance to Race Day
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] px-6 py-7 text-center">
            {blockersOnly ? (
              <>
                <CheckCircle2 className="h-8 w-8 text-[#1e6f4e] mx-auto mb-2" />
                <p className="font-serif text-base font-bold text-[#0f291e]">
                  No Critical Blockers Remaining
                </p>
                <p className="text-xs text-[#707873] mt-1">
                  {items.length} non-blocking item{items.length === 1 ? '' : 's'} remain in the Week {currentWeek} docket.
                </p>
                <button
                  type="button"
                  onClick={() => setBlockersOnly(false)}
                  className="mt-3 rounded-lg border border-[#0f291e] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase text-[#0f291e] hover:bg-[#ede8dc]"
                >
                  Exit Blockers Only
                </button>
              </>
            ) : (
              <>
                <Gavel className="h-8 w-8 text-[#c59b27] mx-auto mb-2" />
                <p className="font-serif text-base font-bold text-[#0f291e]">
                  No items match this filter
                </p>
                <p className="text-xs text-[#707873] mt-1">
                  {items.length} item{items.length === 1 ? '' : 's'} remain in other domains.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveDomainFilter('ALL')}
                  className="mt-3 rounded-lg border border-[#0f291e] px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase text-[#0f291e] hover:bg-[#ede8dc]"
                >
                  Show All Items
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {filteredItems.map((item) => {
              const sev = SEVERITY_BADGE[item.severity];
              const domain = DOMAIN_META[item.domain];
              const DomainIcon = domain.icon;
              const isHighlighted = highlightedItemId === item.id;
              const canQuickAct = Boolean(
                item.quickActionKind && item.quickActionLabel && item.targetEntityId
              );

              return (
                <article
                  key={item.id}
                  id={`inbox-item-${item.id}`}
                  className={`rounded-xl border bg-[#fffcf7] p-4 shadow-sm transition-all flex flex-col justify-between gap-3 ${sev.borderClass} ${
                    isHighlighted
                      ? 'border-[#8b2635] ring-2 ring-[#c59b27] bg-[#fff8e8]'
                      : 'border-[#d5ccba] hover:border-[#c59b27]'
                  }`}
                >
                  <div>
                    {/* Badges row */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${sev.className}`}
                        >
                          {item.severity === 'CRITICAL_BLOCKER' && (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {sev.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-[#ede8dc] border border-[#d5ccba] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f291e]">
                          <DomainIcon className="h-3 w-3 text-[#8c6b14]" />
                          {domain.label}
                        </span>
                      </div>
                      {item.isAdvanceBlocker && (
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8b2635]">
                          Blocks Advance
                        </span>
                      )}
                    </div>

                    {/* Title & Summary */}
                    <h3 className="font-serif text-base font-bold text-[#0f291e] mt-2 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#3b423e] mt-1 leading-relaxed">
                      {item.summary}
                    </p>

                    {/* Impact Preview */}
                    <div className="mt-2.5 rounded-lg bg-[#ede8dc]/75 border border-[#e0d8c8] px-3 py-2">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#8c6b14] font-bold">
                        Impact Preview
                      </p>
                      <p className="text-[11px] text-[#353d38] mt-0.5 leading-snug">
                        {item.impactPreview}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-2 flex-wrap pt-2 border-t border-[#e8e1d3]">
                    {canQuickAct && (
                      <button
                        type="button"
                        onClick={() => handleQuickClick(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#c59b27] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0f291e] hover:bg-[#ddb74b] active:scale-[0.98] transition-all"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        {item.quickActionLabel}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToDesk(item.targetViewTab, item.targetEntityId)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#0f291e] bg-[#0f291e] px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#f8f5ee] hover:bg-[#1a4331] transition-colors"
                    >
                      Jump to Desk
                      <ArrowRight className="h-3.5 w-3.5 text-[#ddb74b]" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default GuidedActionInbox;
