/**
 * Turf & Track Commissioner — Core Racing Domain Types
 * Strict TypeScript interfaces covering multi-discipline racing,
 * equine registries, human licensees, racecourses, and graded stakes calendars.
 */

import type { HorseAptitudes } from './aptitudesAndTracks';
import type { SurfaceTelemetry, TravelRegion } from './expansion';
import type { RailSettingOffsetFt } from './trackMaintenanceAndLicensing';

export type Discipline =
  | 'FLAT_TURF'
  | 'FLAT_DIRT'
  | 'STEEPLECHASE'
  | 'HARNESS'
  | 'QUARTER_HORSE';

export type GoingCondition =
  | 'FIRM'
  | 'GOOD'
  | 'SOFT'
  | 'HEAVY'
  | 'FAST'
  | 'MUDDY'
  | 'SLOPPY';

export type RunningStyle =
  | 'FRONT_RUNNER'
  | 'STALKER'
  | 'CLOSER'
  | 'DEEP_CLOSER';

export type HorseSex = 'COLT' | 'FILLY' | 'MARE' | 'GELDING' | 'STALLION';

export type SurfaceType = 'TURF' | 'DIRT' | 'SYNTHETIC' | 'LIMESTONE';

export type ActorRole = 'JOCKEY' | 'DRIVER' | 'TRAINER';

export type RaceGrade = 'G1' | 'G2' | 'G3' | 'LISTED' | 'MAIDEN';

export type WeatherCondition =
  | 'CLEAR'
  | 'PARTLY_CLOUDY'
  | 'OVERCAST'
  | 'LIGHT_RAIN'
  | 'HEAVY_RAIN'
  | 'MIST';

export type InquiryStatus =
  | 'NONE'
  | 'PENDING'
  | 'UPHELD_DQ'
  | 'DISMISSED'
  | 'FINED_ONLY';

/**
 * Core equine attribute profile.
 * All values are normalized on an integer scale from 1 to 100.
 */
export interface HorseStats {
  /** Top sustained velocity rating (1–100). */
  speed: number;
  /** Aerobic endurance and late-race energy retention (1–100). */
  stamina: number;
  /** Early gate burst and turn-of-foot responsiveness (1–100). */
  acceleration: number;
  /** Fence-clearing accuracy for steeplechase, or stride-locking reliability for harness (1–100). */
  jumpingOrGait: number;
  /** Competitive grit when pressured or fatigued in the final furlong (1–100). */
  heart: number;
  /** Musculoskeletal health and injury resistance (1–100). */
  soundness: number;
}

export interface Horse {
  id: string;
  name: string;
  /** Age in years (2–10). */
  age: number;
  sex: HorseSex;
  sire: string;
  dam: string;
  discipline: Discipline;
  preferredSurface: SurfaceType;
  preferredGoing: GoingCondition;
  /** Optimal race distance measured in furlongs (e.g., 2 for quarter horse, 24 for steeplechase). */
  optimalDistanceFurlongs: number;
  runningStyle: RunningStyle;
  stats: HorseStats;
  /** Last 5 finish positions formatted as hyphenated string (e.g., "1-3-2-1-4"). */
  formString: string;
  careerStarts: number;
  wins: number;
  places: number;
  shows: number;
  /** Career purse earnings in whole USD. */
  earnings: number;
  trainerId: string;
  ownerName: string;
  isRetired: boolean;
  /** Annual stud service fee in USD (0 for geldings, fillies, or active runners without a stud book entry). */
  studFee: number;
  /** Region of primary registration / quarantine origin. */
  homeRegion: TravelRegion;
  /** Current physical region where the horse is stabled. */
  currentRegion: TravelRegion;
  /** Optional fractional-ownership syndicate faction controlling the horse. */
  syndicateId?: string;
  /** Letter-grade aptitude matrix (S–G) across surfaces, distance bands, running styles, and disciplines. */
  aptitudes?: HorseAptitudes;
  /** Pedigree cross synergy badge assigned at birth or auction cataloging. */
  nickRating?: 'GOLD_NICK' | 'SOLID_CROSS' | 'OUTCROSS';
  /** Compact human-readable inheritance readout (e.g., "Turf S · Intermediate A · Stalker A"). */
  inheritanceSummary?: string;
}

export interface HumanActor {
  id: string;
  name: string;
  role: ActorRole;
  /** Overall riding, driving, or conditioning proficiency (1–100). */
  skill: number;
  disciplineSpecialty: Discipline;
  wins: number;
  /** Active disciplinary suspension duration remaining in calendar weeks. */
  suspensionWeeks: number;
}

export interface Racecourse {
  id: string;
  name: string;
  /** ISO 3166-1 alpha-3 country code or readable nation label. */
  country: string;
  discipline: Discipline;
  surface: SurfaceType;
  weatherForecast: WeatherCondition;
  currentGoing: GoingCondition;
  /** Venue prestige rating from 1 (regional) to 5 (flagship international). */
  prestige: 1 | 2 | 3 | 4 | 5;
  /** Annual sanctioned purse pool allocated to the venue in USD. */
  pursePool: number;
  /** Operating track surface and rail maintenance budget in USD. */
  maintenanceBudget: number;
  /** Geographic quarantine region where the racecourse resides. */
  homeRegion: TravelRegion;
  /** Whether this venue currently holds an active league sanctioning license. */
  isLicensed: boolean;
  /** One-time sanctioning fee required to license an affiliated international venue. */
  licenseFeeUsd: number;
  /** Annual league affiliation and integrity-monitoring fee in USD. */
  annualAffiliationFeeUsd: number;
  /** Current temporary turf/inner rail position offset in feet (0, 9, 18, 27, or 36). */
  activeRailOffsetFt: RailSettingOffsetFt;
  /** Authentic race distance presets in furlongs for this venue's geometry. */
  distancePresetsFurlongs: number[];
  /** Live physical cushion, moisture, penetrometer, and compaction telemetry. */
  telemetry: SurfaceTelemetry;
}

export interface RaceEntry {
  postPosition: number;
  horseId: string;
  jockeyOrDriverId: string;
  carriedWeightLbs: number;
  /** Informational morning-line handicapping rating expressed as decimal odds. */
  morningLineDecimal: number;
  /** Human-readable fractional label (e.g., "5-2", "EVS", "8-1"). */
  morningLineLabel: string;
}

export interface RaceFinishResult {
  horseId: string;
  jockeyOrDriverId: string;
  postPosition: number;
  finishPosition: number;
  placedPosition: number;
  timeSeconds: number;
  marginLengths: number;
  splitSeconds: number[];
  purseEarned: number;
  dqApplied: boolean;
  note: string;
}

export interface ScheduledRace {
  id: string;
  /** Calendar week index in the racing season (1–48). */
  week: number;
  name: string;
  grade: RaceGrade;
  discipline: Discipline;
  racecourseId: string;
  distanceFurlongs: number;
  /** Total purse distributed among official finishers in USD. */
  purse: number;
  isTripleCrownLeg: boolean;
  entries: RaceEntry[];
  results: RaceFinishResult[];
  inquiryTriggered: boolean;
}

export interface StewardsInquiryRecord {
  id: string;
  raceId: string;
  week: number;
  offendingHorseId: string;
  affectedHorseId: string;
  offendingActorId: string;
  reason: string;
  status: InquiryStatus;
  fineAmountUsd: number;
  suspensionWeeks: number;
  rulingNotes: string;
}

export interface StarterRosterSnapshot {
  horses: Horse[];
  jockeysAndDrivers: HumanActor[];
  trainers: HumanActor[];
  racecourses: Racecourse[];
  calendar: ScheduledRace[];
}
