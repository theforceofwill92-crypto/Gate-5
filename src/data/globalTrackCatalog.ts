/**
 * Turf & Track Commissioner — International Racecourse Catalog (48 Venues)
 * 48 authentic global venues (22 foundational + 26 expanded world tracks) spanning
 * all 5 disciplines and all 5 TravelRegions (NORTH_AMERICA, EUROPE, JAPAN,
 * AUSTRALIA, MIDDLE_EAST) with real-world distance presets in furlongs.
 *
 * Preserves all original starter racecourse IDs for full save compatibility.
 */

import {
  EXPANDED_WORLD_TRACKS,
  type ExpandedWorldTrackEntry,
} from './expandedWorldTracks';
import type { GlobalTrackCatalogEntry } from '../types/aptitudesAndTracks';
import type { SurfaceTelemetry } from '../types/expansion';
import type { GoingCondition, Racecourse } from '../types/racing';

/** Original starter circuit venues that begin every new charter already licensed. */
export const STARTER_LICENSED_COURSE_IDS: ReadonlySet<string> = new Set([
  'crs_ascot_heath',
  'crs_longchamp_terrace',
  'crs_churchill_oval',
  'crs_belmont_sweeps',
  'crs_aintree_vale',
  'crs_cheltenham_bowl',
  'crs_meadowlands_mile',
  'crs_vincennes_oval',
  'crs_ruidoso_chute',
  'crs_los_alamitos_sprint',
]);

export function isStarterLicensedCourse(courseId: string): boolean {
  return STARTER_LICENSED_COURSE_IDS.has(courseId);
}

export function computeDefaultLicenseFeeUsd(prestige: number): number {
  if (prestige >= 5) return 1_250_000;
  if (prestige === 4) return 850_000;
  if (prestige === 3) return 550_000;
  if (prestige === 2) return 350_000;
  return 200_000;
}

export function computeDefaultAnnualAffiliationFeeUsd(prestige: number): number {
  if (prestige >= 5) return 240_000;
  if (prestige === 4) return 165_000;
  if (prestige === 3) return 110_000;
  if (prestige === 2) return 75_000;
  return 50_000;
}

export const CORE_TRACK_CATALOG: GlobalTrackCatalogEntry[] = [
  // ── FLAT_TURF (5 venues) ────────────────────────────────────────────────────
  {
    id: 'crs_ascot_heath',
    name: 'Royal Ascot Heath',
    city: 'Ascot',
    country: 'GBR',
    homeRegion: 'EUROPE',
    discipline: 'FLAT_TURF',
    surface: 'TURF',
    defaultGoing: 'GOOD',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 22_000_000,
    maintenanceBudget: 2_900_000,
    distancePresetsFurlongs: [5, 6, 8, 10, 12, 16, 20],
    direction: 'RIGHT',
    geometryNote: 'Stiff galloping triangular turf circuit with 1-mile straight course.',
  },
  {
    id: 'crs_tokyo_turf',
    name: 'Tokyo Racecourse',
    city: 'Fuchu, Tokyo',
    country: 'JPN',
    homeRegion: 'JAPAN',
    discipline: 'FLAT_TURF',
    surface: 'TURF',
    defaultGoing: 'FIRM',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 28_500_000,
    maintenanceBudget: 3_400_000,
    distancePresetsFurlongs: [7, 8, 9, 10, 12],
    direction: 'LEFT',
    geometryNote: 'Sweeping 2,083m left-handed turf oval with a 525m uphill stretch.',
  },
  {
    id: 'crs_flemington_turf',
    name: 'Flemington Racecourse',
    city: 'Melbourne',
    country: 'AUS',
    homeRegion: 'AUSTRALIA',
    discipline: 'FLAT_TURF',
    surface: 'TURF',
    defaultGoing: 'GOOD',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 5,
    pursePool: 21_400_000,
    maintenanceBudget: 2_650_000,
    distancePresetsFurlongs: [5, 6, 8, 10, 12, 16],
    direction: 'LEFT',
    geometryNote: 'Iconic pear-shaped turf course featuring the famed Straight Six.',
  },
  {
    id: 'crs_longchamp_terrace',
    name: 'ParisLongchamp',
    city: 'Paris',
    country: 'FRA',
    homeRegion: 'EUROPE',
    discipline: 'FLAT_TURF',
    surface: 'TURF',
    defaultGoing: 'SOFT',
    defaultWeather: 'LIGHT_RAIN',
    prestige: 5,
    pursePool: 19_200_000,
    maintenanceBudget: 2_550_000,
    distancePresetsFurlongs: [5, 7, 8, 10, 12, 15.5],
    direction: 'RIGHT',
    geometryNote: 'Undulating Bois de Boulogne turf with signature false straight & uphill climb.',
  },
  {
    id: 'crs_meydan_turf',
    name: 'Meydan Turf Course',
    city: 'Dubai',
    country: 'UAE',
    homeRegion: 'MIDDLE_EAST',
    discipline: 'FLAT_TURF',
    surface: 'TURF',
    defaultGoing: 'GOOD',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 24_000_000,
    maintenanceBudget: 3_100_000,
    distancePresetsFurlongs: [6, 8, 9, 12, 16],
    direction: 'LEFT',
    geometryNote: 'Expansive 2,400m floodlit irrigated Bermuda grass turf oval.',
  },

  // ── FLAT_DIRT (5 venues) ────────────────────────────────────────────────────
  {
    id: 'crs_churchill_oval',
    name: 'Churchill Downs Oval',
    city: 'Louisville, KY',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'FLAT_DIRT',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 5,
    pursePool: 18_500_000,
    maintenanceBudget: 2_400_000,
    distancePresetsFurlongs: [6, 7, 8, 8.5, 9, 10],
    direction: 'LEFT',
    geometryNote: 'Classic 1-mile sandy-loam oval with long 1,234ft homestretch.',
  },
  {
    id: 'crs_belmont_sweeps',
    name: 'Belmont Sweep Park',
    city: 'Elmont, NY',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'FLAT_DIRT',
    surface: 'DIRT',
    defaultGoing: 'GOOD',
    defaultWeather: 'OVERCAST',
    prestige: 5,
    pursePool: 16_000_000,
    maintenanceBudget: 2_250_000,
    distancePresetsFurlongs: [6, 7, 8, 9.5, 10, 12],
    direction: 'LEFT',
    geometryNote: 'Big Sandy 1.5-mile sweeping dirt oval renowned for classic stamina tests.',
  },
  {
    id: 'crs_saratoga_dirt',
    name: 'Saratoga Race Course',
    city: 'Saratoga Springs, NY',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'FLAT_DIRT',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 17_600_000,
    maintenanceBudget: 2_300_000,
    distancePresetsFurlongs: [5.5, 6, 7, 8, 9, 10],
    direction: 'LEFT',
    geometryNote: 'Historic 1 1/8-mile dirt oval nicknamed the Graveyard of Champions.',
  },
  {
    id: 'crs_ohi_keiba',
    name: 'Ohi / Tokyo City Keiba',
    city: 'Shinagawa, Tokyo',
    country: 'JPN',
    homeRegion: 'JAPAN',
    discipline: 'FLAT_DIRT',
    surface: 'DIRT',
    defaultGoing: 'GOOD',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 4,
    pursePool: 15_200_000,
    maintenanceBudget: 2_050_000,
    distancePresetsFurlongs: [6, 7, 8, 9, 10, 12],
    direction: 'RIGHT',
    geometryNote: 'Premier Japanese right-handed night-racing sand-dirt oval (Twinkle Race).',
  },
  {
    id: 'crs_meydan_dirt',
    name: 'Meydan Dirt Track',
    city: 'Dubai',
    country: 'UAE',
    homeRegion: 'MIDDLE_EAST',
    discipline: 'FLAT_DIRT',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 26_500_000,
    maintenanceBudget: 3_200_000,
    distancePresetsFurlongs: [6, 7, 8, 9.5, 10],
    direction: 'LEFT',
    geometryNote: 'Fast 1,750m American-style dirt circuit hosting Dubai World Cup night.',
  },

  // ── STEEPLECHASE (4 venues) ─────────────────────────────────────────────────
  {
    id: 'crs_aintree_vale',
    name: 'Aintree Grand Course',
    city: 'Liverpool',
    country: 'GBR',
    homeRegion: 'EUROPE',
    discipline: 'STEEPLECHASE',
    surface: 'TURF',
    defaultGoing: 'SOFT',
    defaultWeather: 'MIST',
    prestige: 5,
    pursePool: 9_800_000,
    maintenanceBudget: 1_950_000,
    distancePresetsFurlongs: [16, 20, 24, 28, 34],
    direction: 'LEFT',
    geometryNote: '2m 2f triangular spruce-fence circuit hosting the iconic 4m 2f National.',
  },
  {
    id: 'crs_cheltenham_bowl',
    name: 'Cheltenham Cotswold Bowl',
    city: 'Cheltenham',
    country: 'GBR',
    homeRegion: 'EUROPE',
    discipline: 'STEEPLECHASE',
    surface: 'TURF',
    defaultGoing: 'HEAVY',
    defaultWeather: 'OVERCAST',
    prestige: 5,
    pursePool: 12_600_000,
    maintenanceBudget: 2_100_000,
    distancePresetsFurlongs: [16, 20, 24, 26],
    direction: 'LEFT',
    geometryNote: 'Old & New undulating turf courses finishing up the punishing Cotswold hill.',
  },
  {
    id: 'crs_punchestown_chase',
    name: 'Punchestown Racecourse',
    city: 'Naas, Kildare',
    country: 'IRL',
    homeRegion: 'EUROPE',
    discipline: 'STEEPLECHASE',
    surface: 'TURF',
    defaultGoing: 'SOFT',
    defaultWeather: 'LIGHT_RAIN',
    prestige: 4,
    pursePool: 8_400_000,
    maintenanceBudget: 1_650_000,
    distancePresetsFurlongs: [16, 20, 24, 25],
    direction: 'RIGHT',
    geometryNote: 'Sweeping right-handed Irish National Hunt venue famed for bold banks & fences.',
  },
  {
    id: 'crs_auteuil_park',
    name: 'Auteuil Steeplechase Park',
    city: 'Paris',
    country: 'FRA',
    homeRegion: 'EUROPE',
    discipline: 'STEEPLECHASE',
    surface: 'TURF',
    defaultGoing: 'SOFT',
    defaultWeather: 'OVERCAST',
    prestige: 5,
    pursePool: 10_200_000,
    maintenanceBudget: 1_900_000,
    distancePresetsFurlongs: [15, 18, 22, 26, 30],
    direction: 'LEFT',
    geometryNote: 'French jumping cathedral with brush hurdles, open ditch & Rail Ditch and Fence.',
  },

  // ── HARNESS (4 venues) ──────────────────────────────────────────────────────
  {
    id: 'crs_meadowlands_mile',
    name: 'The Meadowlands',
    city: 'East Rutherford, NJ',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'HARNESS',
    surface: 'LIMESTONE',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 11_200_000,
    maintenanceBudget: 1_750_000,
    distancePresetsFurlongs: [8],
    direction: 'LEFT',
    geometryNote: 'Fast 1-mile crushed-limestone oval engineered for world-record pacing miles.',
  },
  {
    id: 'crs_vincennes_oval',
    name: 'Vincennes Grande Piste',
    city: 'Paris',
    country: 'FRA',
    homeRegion: 'EUROPE',
    discipline: 'HARNESS',
    surface: 'DIRT',
    defaultGoing: 'GOOD',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 5,
    pursePool: 12_900_000,
    maintenanceBudget: 1_850_000,
    distancePresetsFurlongs: [10.5, 12, 13.5],
    direction: 'LEFT',
    geometryNote: 'Iconic 1,975m black cinder/pozzolan trotting track with a demanding uphill pull.',
  },
  {
    id: 'crs_solvalla_oval',
    name: 'Solvalla Travbana',
    city: 'Stockholm',
    country: 'SWE',
    homeRegion: 'EUROPE',
    discipline: 'HARNESS',
    surface: 'LIMESTONE',
    defaultGoing: 'FAST',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 5,
    pursePool: 10_400_000,
    maintenanceBudget: 1_700_000,
    distancePresetsFurlongs: [8, 10.5, 13],
    direction: 'LEFT',
    geometryNote: 'Premier Nordic 1,000m banked limestone trotting track hosting Elitloppet.',
  },
  {
    id: 'crs_menangle_park',
    name: 'Tabcorp Park Menangle',
    city: 'Sydney',
    country: 'AUS',
    homeRegion: 'AUSTRALIA',
    discipline: 'HARNESS',
    surface: 'LIMESTONE',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 4,
    pursePool: 7_800_000,
    maintenanceBudget: 1_450_000,
    distancePresetsFurlongs: [8, 10, 12],
    direction: 'LEFT',
    geometryNote: 'Ultra-fast 1,400m Southern Hemisphere harness oval with wide sweeping bends.',
  },

  // ── QUARTER_HORSE (4 venues) ────────────────────────────────────────────────
  {
    id: 'crs_ruidoso_chute',
    name: 'Ruidoso Downs',
    city: 'Ruidoso Downs, NM',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'QUARTER_HORSE',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 8_400_000,
    maintenanceBudget: 1_200_000,
    distancePresetsFurlongs: [1.5, 1.59, 1.75, 2.0],
    direction: 'STRAIGHT',
    geometryNote: 'High-altitude mountain straightaway (330, 350, 385, and 440 yard chutes).',
  },
  {
    id: 'crs_los_alamitos_sprint',
    name: 'Los Alamitos Race Course',
    city: 'Cypress, CA',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'QUARTER_HORSE',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 5,
    pursePool: 7_200_000,
    maintenanceBudget: 1_100_000,
    distancePresetsFurlongs: [1.5, 1.75, 2.0],
    direction: 'STRAIGHT',
    geometryNote: 'Coastal evening straightaway famed for the Champion of Champions (440 yd).',
  },
  {
    id: 'crs_remington_park',
    name: 'Remington Park',
    city: 'Oklahoma City, OK',
    country: 'USA',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'QUARTER_HORSE',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'PARTLY_CLOUDY',
    prestige: 4,
    pursePool: 6_600_000,
    maintenanceBudget: 1_050_000,
    distancePresetsFurlongs: [1.5, 1.75, 2.0, 2.2],
    direction: 'STRAIGHT',
    geometryNote: 'Fast Plains straightaway accommodating extended 2.2f Quarter Horse dashes.',
  },
  {
    id: 'crs_hipodromo_americas',
    name: 'Hipódromo de las Américas',
    city: 'Mexico City',
    country: 'MEX',
    homeRegion: 'NORTH_AMERICA',
    discipline: 'QUARTER_HORSE',
    surface: 'DIRT',
    defaultGoing: 'FAST',
    defaultWeather: 'CLEAR',
    prestige: 4,
    pursePool: 5_900_000,
    maintenanceBudget: 980_000,
    distancePresetsFurlongs: [1.5, 1.75, 2.0],
    direction: 'STRAIGHT',
    geometryNote: 'Elevated 7,350ft sprint straight producing lightning-quick final fractions.',
  },
];

export const GLOBAL_TRACK_CATALOG: GlobalTrackCatalogEntry[] = [
  ...CORE_TRACK_CATALOG,
  ...EXPANDED_WORLD_TRACKS,
];

export const GLOBAL_TRACK_CATALOG_COUNT = GLOBAL_TRACK_CATALOG.length;

function isExpandedWorldTrackEntry(
  entry: GlobalTrackCatalogEntry
): entry is ExpandedWorldTrackEntry {
  return (
    'licenseFeeUsd' in entry &&
    typeof (entry as ExpandedWorldTrackEntry).licenseFeeUsd === 'number' &&
    'annualAffiliationFeeUsd' in entry &&
    typeof (entry as ExpandedWorldTrackEntry).annualAffiliationFeeUsd === 'number'
  );
}

export function getCatalogLicenseFeeUsd(entry: GlobalTrackCatalogEntry): number {
  if (isExpandedWorldTrackEntry(entry)) {
    return entry.licenseFeeUsd;
  }
  return computeDefaultLicenseFeeUsd(entry.prestige);
}

export function getCatalogAnnualAffiliationFeeUsd(entry: GlobalTrackCatalogEntry): number {
  if (isExpandedWorldTrackEntry(entry)) {
    return entry.annualAffiliationFeeUsd;
  }
  return computeDefaultAnnualAffiliationFeeUsd(entry.prestige);
}

const CATALOG_BY_ID = new Map<string, GlobalTrackCatalogEntry>(
  GLOBAL_TRACK_CATALOG.map((entry) => [entry.id, entry])
);

function buildCatalogTelemetry(
  racecourseId: string,
  going: GoingCondition,
  lastInspectedWeek = 1
): SurfaceTelemetry {
  switch (going) {
    case 'HEAVY':
      return {
        racecourseId,
        cushionDepthInches: 3.9,
        moisturePercent: 31,
        penetrometerReading: 5.3,
        compactionIndex: 33,
        lastInspectedWeek,
      };
    case 'SLOPPY':
      return {
        racecourseId,
        cushionDepthInches: 3.0,
        moisturePercent: 30,
        penetrometerReading: 5.1,
        compactionIndex: 39,
        lastInspectedWeek,
      };
    case 'MUDDY':
      return {
        racecourseId,
        cushionDepthInches: 3.4,
        moisturePercent: 26,
        penetrometerReading: 4.5,
        compactionIndex: 41,
        lastInspectedWeek,
      };
    case 'SOFT':
      return {
        racecourseId,
        cushionDepthInches: 3.6,
        moisturePercent: 24,
        penetrometerReading: 4.4,
        compactionIndex: 38,
        lastInspectedWeek,
      };
    case 'FIRM':
      return {
        racecourseId,
        cushionDepthInches: 2.9,
        moisturePercent: 10,
        penetrometerReading: 2.4,
        compactionIndex: 62,
        lastInspectedWeek,
      };
    case 'FAST':
      return {
        racecourseId,
        cushionDepthInches: 3.2,
        moisturePercent: 11,
        penetrometerReading: 2.7,
        compactionIndex: 52,
        lastInspectedWeek,
      };
    case 'GOOD':
    default:
      return {
        racecourseId,
        cushionDepthInches: 3.5,
        moisturePercent: 17,
        penetrometerReading: 3.4,
        compactionIndex: 44,
        lastInspectedWeek,
      };
  }
}

export function buildRacecourseFromCatalogEntry(
  entry: GlobalTrackCatalogEntry,
  lastInspectedWeek = 1,
  isLicensedOverride?: boolean
): Racecourse {
  return {
    id: entry.id,
    name: entry.name,
    country: entry.country,
    discipline: entry.discipline,
    surface: entry.surface,
    weatherForecast: entry.defaultWeather,
    currentGoing: entry.defaultGoing,
    prestige: entry.prestige,
    pursePool: entry.pursePool,
    maintenanceBudget: entry.maintenanceBudget,
    homeRegion: entry.homeRegion,
    isLicensed:
      typeof isLicensedOverride === 'boolean'
        ? isLicensedOverride
        : isStarterLicensedCourse(entry.id),
    licenseFeeUsd: getCatalogLicenseFeeUsd(entry),
    annualAffiliationFeeUsd: getCatalogAnnualAffiliationFeeUsd(entry),
    activeRailOffsetFt: 0,
    distancePresetsFurlongs: [...entry.distancePresetsFurlongs],
    telemetry: buildCatalogTelemetry(entry.id, entry.defaultGoing, lastInspectedWeek),
  };
}

export function buildGlobalRacecourseList(lastInspectedWeek = 1): Racecourse[] {
  return GLOBAL_TRACK_CATALOG.map((entry) =>
    buildRacecourseFromCatalogEntry(entry, lastInspectedWeek)
  );
}

export function getTrackCatalogEntryById(
  id: string
): GlobalTrackCatalogEntry | undefined {
  return CATALOG_BY_ID.get(id);
}

export function getTrackDistancePresets(
  course: Pick<Racecourse, 'id' | 'discipline' | 'distancePresetsFurlongs'>
): number[] {
  if (
    Array.isArray(course.distancePresetsFurlongs) &&
    course.distancePresetsFurlongs.length > 0
  ) {
    return course.distancePresetsFurlongs;
  }
  const catalog = CATALOG_BY_ID.get(course.id);
  if (catalog) {
    return catalog.distancePresetsFurlongs;
  }
  switch (course.discipline) {
    case 'QUARTER_HORSE':
      return [1.5, 1.75, 2.0];
    case 'STEEPLECHASE':
      return [16, 20, 24, 26];
    case 'HARNESS':
      return [8, 10.5];
    case 'FLAT_DIRT':
      return [6, 7, 8, 9, 10];
    case 'FLAT_TURF':
    default:
      return [6, 8, 10, 12];
  }
}
