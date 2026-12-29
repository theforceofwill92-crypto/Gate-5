/**
 * Turf & Track Commissioner — Stewards' Film Room & Regional Weather Front Types
 * Strict TypeScript schemas covering head-on replay frames, protest hearings,
 * precedent ruling logs, multi-week regional weather fronts, and surface switches.
 */

import type { TravelRegion } from './expansion';
import type { SurfaceType } from './racing';

export type IncidentCategory =
  | 'LATE_DRIFT_OUT'
  | 'RAIL_CROWDING'
  | 'IMPEDED_MOMENTUM'
  | 'WHIP_VIOLATION'
  | 'HARNESS_PYLON_VIOLATION';

export type ProtestRuling =
  | 'OPEN'
  | 'STANDS'
  | 'DISQUALIFIED_AND_PLACED'
  | 'FINE_ONLY';

export type ConsistencyFlag = 'ALIGNED' | 'REVERSES_PRECEDENT' | null;

export interface ReplayFrame {
  furlongMark: number;
  /** Lateral position relative to straightaway axis (-3 = inner rail, +3 = outer path). */
  lateralLaneOffset: number;
  involvedHorseIds: string[];
  /** Physical bump/contact intensity (0–100). */
  contactSeverity: number;
  stewardNote: string;
}

export interface ProtestHearingCase {
  id: string;
  raceId: string;
  week: number;
  category: IncidentCategory;
  appellantHorseId: string;
  respondentHorseId: string;
  respondentActorId: string;
  marginAtWireLengths: number;
  frames: ReplayFrame[];
  jockeyTestimony: string;
  priorMatchingPrecedentId: string | null;
  ruling: ProtestRuling;
  consistencyFlag: ConsistencyFlag;
}

export interface PrecedentRulingEntry {
  id: string;
  seasonYear: number;
  category: IncidentCategory;
  marginThresholdLengths: number;
  ruling: Exclude<ProtestRuling, 'OPEN'>;
  citationLabel: string;
}

export type WeatherFrontIntensity =
  | 'PASSING_SHOWER'
  | 'HEAVY_FRONT'
  | 'CYCLONE_DELUGE';

export interface RegionalWeatherFront {
  id: string;
  name: string;
  region: TravelRegion;
  startWeek: number;
  durationWeeks: number;
  intensity: WeatherFrontIntensity;
  rainfallInches: number;
  windGustMph: number;
  affectedRacecourseIds: string[];
}

export interface SurfaceSwitchOrder {
  id: string;
  raceId: string;
  week: number;
  racecourseId: string;
  originalSurface: SurfaceType;
  switchedSurface: SurfaceType;
  reason: string;
  scratchedTurfSpecialistsCount: number;
  handleRetentionPct: number;
}
