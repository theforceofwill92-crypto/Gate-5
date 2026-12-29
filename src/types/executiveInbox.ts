/**
 * Turf & Track Commissioner — Guided Executive Inbox & KPI Trend Schemas
 * Pure TypeScript definitions for cross-module triage queues, advance blockers,
 * deferred-item tracking keyed by `${seasonYear}-W${week}`, inline quick actions,
 * and rolling weekly executive KPI history snapshots.
 */

export type InboxSeverity =
  | 'CRITICAL_BLOCKER'
  | 'HIGH_PRIORITY'
  | 'ROUTINE_REVIEW';

export type InboxDomain =
  | 'INTEGRITY'
  | 'WELFARE_VET'
  | 'WEATHER_SURFACE'
  | 'LABOR'
  | 'MEDIA_ECONOMY'
  | 'GOVERNANCE';

export type InboxQuickActionKind =
  | 'UPHOLD_VET_SCRATCH'
  | 'ORDER_SPLIT_B_SAMPLE'
  | 'SHIFT_CLASHING_POST_TIME'
  | 'APPROVE_GUEST_PERMIT'
  | 'DISMISS_LOW_ALERT';

export interface GuidedInboxItem {
  id: string;
  severity: InboxSeverity;
  domain: InboxDomain;
  title: string;
  summary: string;
  impactPreview: string;
  targetViewTab: string;
  targetEntityId: string | null;
  isAdvanceBlocker: boolean;
  quickActionLabel: string | null;
  quickActionKind: InboxQuickActionKind | null;
}

/**
 * Map of `${seasonYear}-W${week}` -> array of deferred GuidedInboxItem IDs.
 * Allows commissioners to clear non-critical items for the active week without
 * mutating underlying regulatory records or losing audit history on reload.
 */
export type DeferredInboxIdsByWeek = Record<string, string[]>;

export interface GuidedInboxSummary {
  /** Active (non-deferred) inbox items sorted by severity and blocker status. */
  activeItems: GuidedInboxItem[];
  /** Full un-filtered inbox items before weekly deferral exclusion. */
  allItems: GuidedInboxItem[];
  /** Deferred item IDs belonging strictly to the current week key. */
  deferredIdsThisWeek: string[];
  /** Count of currently-existing inbox items deferred for this week. */
  deferredCountThisWeek: number;
  /** Count of active items that block advancing to Race Day. */
  blockerCount: number;
  /** Count of active items eligible for non-critical auto-deferral. */
  deferrableNonCriticalCount: number;
  /** Count of active ROUTINE_REVIEW items eligible for deferral. */
  routineReviewDeferrableCount: number;
}

export interface WeeklyExecutiveSnapshot {
  seasonYear: number;
  week: number;
  label: string;
  treasuryUsd: number;
  pariMutuelHandleUsd: number;
  fixedOddsTurnoverUsd: number;
  publicTrust: number;
  horseWelfareRating: number;
  boardConfidence: number;
}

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
