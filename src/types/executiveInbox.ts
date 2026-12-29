/**
 * Turf & Track Commissioner — Guided Executive Inbox & KPI Trend Schemas
 * Pure TypeScript definitions for cross-module triage queues, advance blockers,
 * inline quick actions, and rolling weekly executive KPI history snapshots.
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
