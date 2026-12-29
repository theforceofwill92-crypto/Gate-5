/**
 * Turf & Track Commissioner — Track Maintenance & Course Licensing Schemas
 * Pure TypeScript definitions for scheduled/completed footing operations,
 * movable turf/inner rail offsets, and international racecourse licensing.
 */

export type MaintenanceTaskType =
  | 'SOIL_AERATION'
  | 'RAIL_ADJUSTMENT'
  | 'WEATHER_REMEDIATION';

export type RailSettingOffsetFt = 0 | 9 | 18 | 27 | 36;

export type TrackMaintenanceStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface TrackMaintenanceEntry {
  id: string;
  racecourseId: string;
  seasonYear: number;
  /** Target racing week in the season calendar (1–48). */
  scheduledWeek: number;
  /** Week in which the work was actually executed, or null if not completed. */
  completedWeek: number | null;
  taskType: MaintenanceTaskType;
  /** Movable rail offset in feet when taskType is RAIL_ADJUSTMENT; null otherwise. */
  railOffsetFt: RailSettingOffsetFt | null;
  costUsd: number;
  compactionDelta: number;
  moistureDelta: number;
  penetrometerDelta: number;
  welfareSafetyBonus: number;
  status: TrackMaintenanceStatus;
  stewardNotes: string;
}

export const MAINTENANCE_TASK_TYPES: readonly MaintenanceTaskType[] = [
  'SOIL_AERATION',
  'RAIL_ADJUSTMENT',
  'WEATHER_REMEDIATION',
] as const;

export const RAIL_SETTING_OFFSETS_FT: readonly RailSettingOffsetFt[] = [
  0,
  9,
  18,
  27,
  36,
] as const;

export const MAINTENANCE_TASK_LABELS: Record<MaintenanceTaskType, string> = {
  SOIL_AERATION: 'Soil Aeration',
  RAIL_ADJUSTMENT: 'Rail Adjustment',
  WEATHER_REMEDIATION: 'Weather Remediation',
};

export const MAINTENANCE_TASK_SHORT: Record<MaintenanceTaskType, string> = {
  SOIL_AERATION: 'AERATION',
  RAIL_ADJUSTMENT: 'RAIL MOVE',
  WEATHER_REMEDIATION: 'REMEDIATION',
};

export function isValidRailOffsetFt(value: unknown): value is RailSettingOffsetFt {
  return (
    value === 0 || value === 9 || value === 18 || value === 27 || value === 36
  );
}

export function normalizeRailOffsetFt(value: unknown): RailSettingOffsetFt {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  if (value >= 31.5) return 36;
  if (value >= 22.5) return 27;
  if (value >= 13.5) return 18;
  if (value >= 4.5) return 9;
  return 0;
}

export function formatRailSettingLabel(offsetFt: RailSettingOffsetFt): string {
  return offsetFt === 0 ? 'Rail True (0 ft)' : `Rail +${offsetFt} ft`;
}
