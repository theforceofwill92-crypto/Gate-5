/**
 * Turf & Track Commissioner — One-Click Seasonal Fixture Preset Templates
 * Four authentic 48-week calendars built strictly on GLOBAL_TRACK_CATALOG venues
 * and each track's real distancePresetsFurlongs, plus a safe merge utility that
 * replaces only unrun upcoming weeks while preserving history and foreign keys.
 */

import { getTrackCatalogEntryById } from './globalTrackCatalog';
import { createStarterPostTimeSlots } from '../engine/integrityMediaEngine';
import { recomputePrepStandings } from '../engine/prepRetainerEngine';
import type { TravelRegion } from '../types/expansion';
import type { BroadcastPartner, PostTimeSlot } from '../types/integrityAndMedia';
import type { PrepStandingRow, PrepTrailSeries } from '../types/prepAndRetainers';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  RaceEntry,
  RaceGrade,
  ScheduledRace,
} from '../types/racing';

export type CalendarPresetId =
  | 'US_CLASSIC_DIRT_AND_SPRINTS'
  | 'JAPAN_TURF_AND_NAR_DIRT'
  | 'UK_IRELAND_FLAT_AND_JUMPS'
  | 'GLOBAL_FIVE_DISCIPLINE_CIRCUIT';

export const DEFAULT_CALENDAR_PRESET_ID: CalendarPresetId = 'GLOBAL_FIVE_DISCIPLINE_CIRCUIT';

export interface PresetFixtureBlueprint {
  week: number;
  slug: string;
  name: string;
  grade: RaceGrade;
  discipline: Discipline;
  racecourseId: string;
  distanceFurlongs: number;
  purse: number;
  isTripleCrownLeg?: boolean;
}

export interface CalendarPresetTemplate {
  id: CalendarPresetId;
  title: string;
  subtitle: string;
  badge: string;
  regionMix: Partial<Record<TravelRegion, number>>;
  disciplineBreakdown: Partial<Record<Discipline, number>>;
  fixtures: PresetFixtureBlueprint[];
}

function snapToTrackDistance(racecourseId: string, preferred: number): number {
  const entry = getTrackCatalogEntryById(racecourseId);
  const presets = entry ? entry.distancePresetsFurlongs : [];
  if (presets.length === 0) return preferred;
  if (presets.includes(preferred)) return preferred;
  let nearest = presets[0];
  let bestDelta = Math.abs(nearest - preferred);
  for (let i = 1; i < presets.length; i++) {
    const delta = Math.abs(presets[i] - preferred);
    if (delta < bestDelta) {
      nearest = presets[i];
      bestDelta = delta;
    }
  }
  return nearest;
}

function buildPresetMeta(
  id: CalendarPresetId,
  title: string,
  subtitle: string,
  badge: string,
  rawFixtures: PresetFixtureBlueprint[]
): CalendarPresetTemplate {
  const fixtures = rawFixtures
    .map((f) => ({
      ...f,
      week: Math.max(1, Math.min(48, Math.round(f.week))),
      distanceFurlongs: snapToTrackDistance(f.racecourseId, f.distanceFurlongs),
      isTripleCrownLeg: Boolean(f.isTripleCrownLeg),
    }))
    .sort((a, b) => a.week - b.week);

  const regionMix: Partial<Record<TravelRegion, number>> = {};
  const disciplineBreakdown: Partial<Record<Discipline, number>> = {};

  for (const fx of fixtures) {
    const entry = getTrackCatalogEntryById(fx.racecourseId);
    const region: TravelRegion = entry?.homeRegion ?? 'NORTH_AMERICA';
    regionMix[region] = (regionMix[region] ?? 0) + 1;
    disciplineBreakdown[fx.discipline] = (disciplineBreakdown[fx.discipline] ?? 0) + 1;
  }

  return {
    id,
    title,
    subtitle,
    badge,
    regionMix,
    disciplineBreakdown,
    fixtures,
  };
}

const US_CLASSIC_FIXTURES: PresetFixtureBlueprint[] = [
  { week: 2, slug: 'us_gulf_opener', name: 'Winter Dirt Opener Stakes', grade: 'G3', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 8, purse: 300_000 },
  { week: 4, slug: 'us_qh_winter_dash', name: 'Los Alamitos Winter Dash', grade: 'G2', discipline: 'QUARTER_HORSE', racecourseId: 'crs_los_alamitos_sprint', distanceFurlongs: 1.75, purse: 220_000 },
  { week: 6, slug: 'us_meadow_inv', name: 'Meadowlands Winter Mile Trot', grade: 'G3', discipline: 'HARNESS', racecourseId: 'crs_meadowlands_mile', distanceFurlongs: 8, purse: 240_000 },
  { week: 8, slug: 'us_bluegrass_trial', name: 'Bluegrass Dirt Trial', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 8.5, purse: 450_000 },
  { week: 10, slug: 'us_remington_330', name: 'Sooner State 330 Yard Dash', grade: 'G3', discipline: 'QUARTER_HORSE', racecourseId: 'crs_remington_park', distanceFurlongs: 1.5, purse: 200_000 },
  { week: 12, slug: 'us_spiral_prep', name: 'Spring Derby Qualifier', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 9, purse: 750_000 },
  { week: 14, slug: 'us_belmont_prep', name: 'Metropolitan Prep Stakes', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 8, purse: 600_000 },
  { week: 16, slug: 'us_qh_derby_trials', name: 'Ruidoso 350 Yard Trials', grade: 'LISTED', discipline: 'QUARTER_HORSE', racecourseId: 'crs_ruidoso_chute', distanceFurlongs: 1.59, purse: 160_000 },
  { week: 18, slug: 'us_tc_dirt_1', name: 'Louisville Classic Derby', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 10, purse: 5_000_000, isTripleCrownLeg: true },
  { week: 20, slug: 'us_tc_dirt_2', name: 'Elmont Heritage Stakes', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 9.5, purse: 2_000_000, isTripleCrownLeg: true },
  { week: 22, slug: 'us_qh_spring_fut', name: 'Ruidoso Spring 400 Championship', grade: 'G1', discipline: 'QUARTER_HORSE', racecourseId: 'crs_ruidoso_chute', distanceFurlongs: 1.75, purse: 1_100_000 },
  { week: 23, slug: 'us_tc_dirt_3', name: 'Belmont Marathon Crown', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 12, purse: 2_500_000, isTripleCrownLeg: true },
  { week: 25, slug: 'us_saratoga_opener', name: 'Saratoga Opening Sprint', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_saratoga_dirt', distanceFurlongs: 6, purse: 450_000 },
  { week: 27, slug: 'us_harness_mile_g1', name: 'Meadowlands Pace Mile', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_meadowlands_mile', distanceFurlongs: 8, purse: 1_000_000 },
  { week: 29, slug: 'us_spa_stakes', name: 'Adirondack Dirt Mile', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_saratoga_dirt', distanceFurlongs: 8, purse: 550_000 },
  { week: 31, slug: 'us_saratoga_travers', name: 'Midsummer Saratoga Cup', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_saratoga_dirt', distanceFurlongs: 10, purse: 1_750_000 },
  { week: 33, slug: 'us_qh_440_classic', name: 'Ruidoso All-Star 440 Classic', grade: 'G1', discipline: 'QUARTER_HORSE', racecourseId: 'crs_ruidoso_chute', distanceFurlongs: 2.0, purse: 3_000_000 },
  { week: 35, slug: 'us_belmont_turf_inv', name: 'Transatlantic Turf Invitational', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 10, purse: 1_500_000 },
  { week: 37, slug: 'us_saratoga_sprint_g1', name: 'Spa Forego Sprint', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_saratoga_dirt', distanceFurlongs: 7, purse: 900_000 },
  { week: 39, slug: 'us_belmont_gold_cup', name: 'Empire Gold Cup', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 10, purse: 1_600_000 },
  { week: 41, slug: 'us_remington_440', name: 'Remington Champion 440', grade: 'G2', discipline: 'QUARTER_HORSE', racecourseId: 'crs_remington_park', distanceFurlongs: 2.0, purse: 500_000 },
  { week: 43, slug: 'us_meadowlands_cup', name: 'Breeders Crown Mile Trot', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_meadowlands_mile', distanceFurlongs: 8, purse: 1_200_000 },
  { week: 45, slug: 'us_bc_sprint', name: 'Autumn Championship Sprint', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 6, purse: 2_000_000 },
  { week: 46, slug: 'us_bc_classic', name: 'Autumn Championship Classic', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 10, purse: 6_000_000 },
  { week: 47, slug: 'us_los_al_champ', name: 'Los Alamitos Champion of Champions', grade: 'G1', discipline: 'QUARTER_HORSE', racecourseId: 'crs_los_alamitos_sprint', distanceFurlongs: 2.0, purse: 1_000_000 },
  { week: 48, slug: 'us_finale_maiden', name: 'Winter Juvenile Maiden', grade: 'MAIDEN', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 7, purse: 120_000 },
];

const JAPAN_TURF_NAR_FIXTURES: PresetFixtureBlueprint[] = [
  { week: 2, slug: 'jp_winter_mile', name: 'Fuchu New Year Mile', grade: 'G3', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 8, purse: 420_000 },
  { week: 4, slug: 'jp_ohi_winter_twilight', name: 'Ohi Winter Twilight Dirt', grade: 'G3', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 9, purse: 380_000 },
  { week: 6, slug: 'jp_fuchu_sprint', name: 'Tokyo February Dirt Mile', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 8, purse: 1_800_000 },
  { week: 8, slug: 'jp_turf_colt_trial', name: 'Spring Turf Classic Trial', grade: 'G2', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 9, purse: 650_000 },
  { week: 10, slug: 'jp_meydan_prep', name: 'Dubai World Cup Prep', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_meydan_dirt', distanceFurlongs: 9.5, purse: 850_000 },
  { week: 12, slug: 'jp_nar_diolite', name: 'Ohi Night Dirt Cup', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 10, purse: 750_000 },
  { week: 14, slug: 'jp_turf_7f', name: 'Sakura Turf 7F Stakes', grade: 'G3', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 7, purse: 480_000 },
  { week: 16, slug: 'jp_tc_turf_1', name: 'Satsuki Classic 2000m', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 10, purse: 2_800_000, isTripleCrownLeg: true },
  { week: 18, slug: 'jp_ohi_sprint_twilight', name: 'Tokyo City Sprint 6F', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 6, purse: 550_000 },
  { week: 20, slug: 'jp_tc_turf_2', name: 'Tokyo Yushun Turf Derby', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 12, purse: 4_500_000, isTripleCrownLeg: true },
  { week: 22, slug: 'jp_yasuda_mile', name: 'Fuchu Grand Turf Mile', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 8, purse: 2_500_000 },
  { week: 24, slug: 'jp_teio_sho', name: 'Ohi Teio Sho Dirt 2000m', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 10, purse: 2_100_000 },
  { week: 26, slug: 'jp_tc_turf_3', name: 'Stayer Crown 15.5F (International Leg)', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_longchamp_terrace', distanceFurlongs: 15.5, purse: 3_000_000, isTripleCrownLeg: true },
  { week: 28, slug: 'jp_nar_dirt_7f', name: 'Ohi Summer Dirt 7F', grade: 'LISTED', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 7, purse: 260_000 },
  { week: 30, slug: 'jp_vincennes_guest', name: 'Pacific-Europe Trot Challenge', grade: 'G2', discipline: 'HARNESS', racecourseId: 'crs_vincennes_oval', distanceFurlongs: 10.5, purse: 600_000 },
  { week: 32, slug: 'jp_flemington_exchange', name: 'Southern Cross Turf Mile', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_flemington_turf', distanceFurlongs: 8, purse: 1_900_000 },
  { week: 34, slug: 'jp_tokyo_prep_9f', name: 'Mainichi Autumn Trial', grade: 'G2', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 9, purse: 720_000 },
  { week: 36, slug: 'jp_ohi_dirt_marathon', name: 'Tokyo City Dirt Marathon', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 12, purse: 820_000 },
  { week: 38, slug: 'jp_tenno_sho', name: 'Tenno Sho Autumn 2000m', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 10, purse: 3_400_000 },
  { week: 40, slug: 'jp_jbc_classic', name: 'NAR Evening Dirt Classic', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 10, purse: 2_300_000 },
  { week: 42, slug: 'jp_mile_champ', name: 'Autumn Turf Mile Championship', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 8, purse: 2_600_000 },
  { week: 44, slug: 'jp_tokyo_cup', name: 'Japan International Cup', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 12, purse: 6_500_000 },
  { week: 46, slug: 'jp_tokyo_daishoten', name: 'Ohi Grand Finale 2000m', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 10, purse: 2_400_000 },
  { week: 48, slug: 'jp_juvenile_turf', name: 'Fuchu Two-Year-Old Maiden', grade: 'MAIDEN', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 8, purse: 180_000 },
];

const UK_IRELAND_FLAT_JUMPS_FIXTURES: PresetFixtureBlueprint[] = [
  { week: 2, slug: 'uk_winter_hurdle', name: 'Cheltenham January Trials Chase', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_cheltenham_bowl', distanceFurlongs: 20, purse: 450_000 },
  { week: 4, slug: 'uk_punchestown_stay', name: 'Punchestown Winter Stay Chase', grade: 'G3', discipline: 'STEEPLECHASE', racecourseId: 'crs_punchestown_chase', distanceFurlongs: 24, purse: 320_000 },
  { week: 7, slug: 'uk_chelt_gold_cup', name: 'Cheltenham Cotswold Gold Cup', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_cheltenham_bowl', distanceFurlongs: 26, purse: 1_400_000 },
  { week: 9, slug: 'uk_chelt_champ_chase', name: 'Queen Mother Two-Mile Chase', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_cheltenham_bowl', distanceFurlongs: 16, purse: 1_000_000 },
  { week: 11, slug: 'uk_aintree_grand_nat', name: 'Aintree Grand National', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_aintree_vale', distanceFurlongs: 34, purse: 2_200_000 },
  { week: 13, slug: 'uk_punchestown_fest', name: 'Punchestown Festival Gold Chase', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_punchestown_chase', distanceFurlongs: 25, purse: 900_000 },
  { week: 15, slug: 'uk_ascot_turf_opener', name: 'Royal Heath Spring Trial', grade: 'G3', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 8, purse: 350_000 },
  { week: 17, slug: 'uk_tc_turf_1', name: 'Classic Turf Guineas Mile', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 8, purse: 1_600_000, isTripleCrownLeg: true },
  { week: 19, slug: 'uk_auteuil_french_chase', name: 'Grand Steeple-Chase de Paris', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_auteuil_park', distanceFurlongs: 30, purse: 1_300_000 },
  { week: 21, slug: 'uk_tc_turf_2', name: 'Blue Riband Turf Derby', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 12, purse: 2_800_000, isTripleCrownLeg: true },
  { week: 23, slug: 'uk_royal_ascot_sprint', name: 'Royal Ascot 5F Sprint', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 5, purse: 1_100_000 },
  { week: 24, slug: 'uk_royal_ascot_gold', name: 'Royal Ascot Gold Cup 2m4f', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 20, purse: 1_500_000 },
  { week: 25, slug: 'uk_royal_ascot_6f', name: 'Jubilee Diamond Sprint 6F', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 6, purse: 1_200_000 },
  { week: 28, slug: 'uk_ascot_king_george', name: 'Midsummer Diamond Stakes', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 12, purse: 2_400_000 },
  { week: 31, slug: 'uk_longchamp_prep', name: 'ParisLongchamp Summer Trial', grade: 'G2', discipline: 'FLAT_TURF', racecourseId: 'crs_longchamp_terrace', distanceFurlongs: 12, purse: 650_000 },
  { week: 34, slug: 'uk_tc_turf_3', name: 'Ascot Stayers Leger 2M', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 16, purse: 1_800_000, isTripleCrownLeg: true },
  { week: 37, slug: 'uk_longchamp_arc', name: 'Autumn Grand Prix de France', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_longchamp_terrace', distanceFurlongs: 12, purse: 5_200_000 },
  { week: 39, slug: 'uk_ascot_champions_10f', name: 'British Champions Turf Stakes', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 10, purse: 2_100_000 },
  { week: 41, slug: 'uk_auteuil_autumn_hurdle', name: 'Auteuil Autumn 22F Hurdle', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_auteuil_park', distanceFurlongs: 22, purse: 520_000 },
  { week: 43, slug: 'uk_aintree_staying_chase', name: 'Aintree Old Roan Chase', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_aintree_vale', distanceFurlongs: 24, purse: 560_000 },
  { week: 45, slug: 'uk_chelt_november_gold', name: 'Cheltenham November Gold', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_cheltenham_bowl', distanceFurlongs: 20, purse: 600_000 },
  { week: 47, slug: 'uk_punchestown_xmas', name: 'Irish Winter Grand Hurdle', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_punchestown_chase', distanceFurlongs: 16, purse: 820_000 },
  { week: 48, slug: 'uk_ascot_novice_maiden', name: 'Winter Heath Maiden', grade: 'MAIDEN', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 8, purse: 110_000 },
];

const GLOBAL_FIVE_DISCIPLINE_FIXTURES: PresetFixtureBlueprint[] = [
  { week: 1, slug: 'gl_meydan_turf_open', name: 'Meydan Carnival Turf Opener', grade: 'G3', discipline: 'FLAT_TURF', racecourseId: 'crs_meydan_turf', distanceFurlongs: 9, purse: 400_000 },
  { week: 3, slug: 'gl_meydan_dirt_round', name: 'Arabian Dirt Mile Trial', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_meydan_dirt', distanceFurlongs: 8, purse: 650_000 },
  { week: 5, slug: 'gl_vincennes_winter', name: 'Vincennes Winter Grand Trot', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_vincennes_oval', distanceFurlongs: 13.5, purse: 1_200_000 },
  { week: 7, slug: 'gl_los_al_350', name: 'Pacific 350 Yard Dash', grade: 'G2', discipline: 'QUARTER_HORSE', racecourseId: 'crs_los_alamitos_sprint', distanceFurlongs: 1.75, purse: 350_000 },
  { week: 9, slug: 'gl_chelt_gold', name: 'Cheltenham Cotswold Gold Cup', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_cheltenham_bowl', distanceFurlongs: 26, purse: 1_500_000 },
  { week: 11, slug: 'gl_meydan_world_cup', name: 'Dubai World Dirt Classic', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_meydan_dirt', distanceFurlongs: 10, purse: 5_500_000 },
  { week: 12, slug: 'gl_aintree_nat', name: 'Aintree Grand National', grade: 'G1', discipline: 'STEEPLECHASE', racecourseId: 'crs_aintree_vale', distanceFurlongs: 34, purse: 2_200_000 },
  { week: 14, slug: 'gl_menangle_miracle', name: 'Menangle Miracle Mile Pace', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_menangle_park', distanceFurlongs: 8, purse: 1_000_000 },
  { week: 16, slug: 'gl_tc_turf_1', name: 'Spring Turf Classic Mile', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 8, purse: 1_800_000, isTripleCrownLeg: true },
  { week: 18, slug: 'gl_tc_dirt_1', name: 'Louisville Classic Derby', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 10, purse: 5_000_000, isTripleCrownLeg: true },
  { week: 19, slug: 'gl_solvalla_elit', name: 'Solvalla Elitloppet Heat', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_solvalla_oval', distanceFurlongs: 8, purse: 1_300_000 },
  { week: 20, slug: 'gl_tc_dirt_2', name: 'Elmont Heritage Stakes', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 9.5, purse: 2_000_000, isTripleCrownLeg: true },
  { week: 22, slug: 'gl_tc_turf_2', name: 'Tokyo Yushun Turf Derby', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 12, purse: 3_500_000, isTripleCrownLeg: true },
  { week: 23, slug: 'gl_tc_dirt_3', name: 'Belmont Marathon Crown', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_belmont_sweeps', distanceFurlongs: 12, purse: 2_500_000, isTripleCrownLeg: true },
  { week: 25, slug: 'gl_punchestown_chase', name: 'Punchestown Summer Chase', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_punchestown_chase', distanceFurlongs: 24, purse: 600_000 },
  { week: 27, slug: 'gl_meadowlands_pace', name: 'Meadowlands Pace Mile', grade: 'G1', discipline: 'HARNESS', racecourseId: 'crs_meadowlands_mile', distanceFurlongs: 8, purse: 1_100_000 },
  { week: 29, slug: 'gl_saratoga_travers', name: 'Saratoga Midsummer Cup', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_saratoga_dirt', distanceFurlongs: 10, purse: 1_750_000 },
  { week: 31, slug: 'gl_ruidoso_440', name: 'Ruidoso All-American 440', grade: 'G1', discipline: 'QUARTER_HORSE', racecourseId: 'crs_ruidoso_chute', distanceFurlongs: 2.0, purse: 3_000_000 },
  { week: 33, slug: 'gl_tc_turf_3', name: 'Ascot Stayers Crown 2M', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_ascot_heath', distanceFurlongs: 16, purse: 2_200_000, isTripleCrownLeg: true },
  { week: 35, slug: 'gl_ohi_twilight_g2', name: 'Ohi Night Dirt Cup', grade: 'G2', discipline: 'FLAT_DIRT', racecourseId: 'crs_ohi_keiba', distanceFurlongs: 10, purse: 850_000 },
  { week: 37, slug: 'gl_longchamp_arc', name: 'ParisLongchamp Autumn Prix', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_longchamp_terrace', distanceFurlongs: 12, purse: 5_000_000 },
  { week: 39, slug: 'gl_auteuil_grand', name: 'Auteuil Autumn Grand Chase', grade: 'G2', discipline: 'STEEPLECHASE', racecourseId: 'crs_auteuil_park', distanceFurlongs: 26, purse: 750_000 },
  { week: 41, slug: 'gl_remington_440', name: 'Remington Champion 440', grade: 'G2', discipline: 'QUARTER_HORSE', racecourseId: 'crs_remington_park', distanceFurlongs: 2.2, purse: 650_000 },
  { week: 43, slug: 'gl_flemington_cup', name: 'Flemington Southern Cup 2M', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_flemington_turf', distanceFurlongs: 16, purse: 4_800_000 },
  { week: 44, slug: 'gl_hipodromo_350', name: 'Americas Sprint Championship', grade: 'G3', discipline: 'QUARTER_HORSE', racecourseId: 'crs_hipodromo_americas', distanceFurlongs: 1.5, purse: 280_000 },
  { week: 45, slug: 'gl_japan_cup', name: 'Tokyo International Turf Cup', grade: 'G1', discipline: 'FLAT_TURF', racecourseId: 'crs_tokyo_turf', distanceFurlongs: 12, purse: 6_200_000 },
  { week: 46, slug: 'gl_world_cup_classic', name: 'World Cup Dirt Championship', grade: 'G1', discipline: 'FLAT_DIRT', racecourseId: 'crs_churchill_oval', distanceFurlongs: 10, purse: 6_000_000 },
  { week: 48, slug: 'gl_finale_maiden', name: 'Global Juvenile Maiden', grade: 'MAIDEN', discipline: 'FLAT_TURF', racecourseId: 'crs_meydan_turf', distanceFurlongs: 8, purse: 160_000 },
];

export const CALENDAR_PRESET_TEMPLATES: readonly CalendarPresetTemplate[] = [
  buildPresetMeta(
    'US_CLASSIC_DIRT_AND_SPRINTS',
    'US Classic Dirt & Sprints',
    'Spring Triple Crown dirt classics, Saratoga summer stakes, Ruidoso yard dashes, and Meadowlands mile harness.',
    'North America',
    US_CLASSIC_FIXTURES
  ),
  buildPresetMeta(
    'JAPAN_TURF_AND_NAR_DIRT',
    'Japan Turf & NAR Dirt',
    'Tokyo Racecourse turf Triple Crown and championships paired with Ohi twilight dirt stakes and global exchanges.',
    'Japan',
    JAPAN_TURF_NAR_FIXTURES
  ),
  buildPresetMeta(
    'UK_IRELAND_FLAT_AND_JUMPS',
    'UK & Ireland Flat & Jumps',
    'Royal Ascot turf festivals and staying classics anchored by Cheltenham, Aintree, and Punchestown chases.',
    'Europe',
    UK_IRELAND_FLAT_JUMPS_FIXTURES
  ),
  buildPresetMeta(
    'GLOBAL_FIVE_DISCIPLINE_CIRCUIT',
    'Global Five-Discipline Circuit',
    'Balanced world tour rotating all 5 disciplines across North America, Europe, Japan, Australia, and Middle East.',
    'Global Tour',
    GLOBAL_FIVE_DISCIPLINE_FIXTURES
  ),
];

export function getCalendarPresetById(id?: string): CalendarPresetTemplate {
  return (
    CALENDAR_PRESET_TEMPLATES.find((p) => p.id === id) ??
    CALENDAR_PRESET_TEMPLATES[CALENDAR_PRESET_TEMPLATES.length - 1]
  );
}

/**
 * Generates clean race entries for a freshly scheduled or replaced fixture
 * using active horses and licensed riders/drivers matching the discipline.
 */
export function buildAutoEntriesForFixture(params: {
  discipline: Discipline;
  horses: Horse[];
  humans: HumanActor[];
  maxFieldSize?: number;
  seed?: number;
}): RaceEntry[] {
  const { discipline, horses, humans, maxFieldSize = 8, seed = 17 } = params;
  const matchedHorses = horses.filter((h) => !h.isRetired && h.discipline === discipline);
  const pool = matchedHorses.length >= 4 ? matchedHorses : horses.filter((h) => !h.isRetired);
  if (pool.length === 0) return [];

  const requiredRole = discipline === 'HARNESS' ? 'DRIVER' : 'JOCKEY';
  const matchedActors = humans.filter((a) => a.role === requiredRole && a.suspensionWeeks === 0);
  const fallbackActors = humans.filter((a) => a.role === requiredRole);
  const actorPool =
    matchedActors.length > 0
      ? matchedActors
      : fallbackActors.length > 0
        ? fallbackActors
        : humans.filter((a) => a.role !== 'TRAINER');

  const count = Math.min(maxFieldSize, pool.length);
  const offset = Math.abs(seed) % pool.length;
  const entries: RaceEntry[] = [];
  for (let i = 0; i < count; i++) {
    const horse = pool[(offset + i) % pool.length];
    const actor = actorPool[(offset + i) % Math.max(1, actorPool.length)];
    entries.push({
      postPosition: i + 1,
      horseId: horse.id,
      jockeyOrDriverId: actor?.id ?? 'jck_01',
      carriedWeightLbs: discipline === 'STEEPLECHASE' ? 148 : discipline === 'HARNESS' ? 155 : 122,
      morningLineDecimal: Math.round((2.6 + i * 1.15) * 10) / 10,
      morningLineLabel: i === 0 ? '2-1' : `${Math.round(2 + i * 1.2)}-1`,
    });
  }
  return entries;
}

/**
 * Rebuilds postTimeSlots for a modified schedule while preserving existing valid
 * partner/slot assignments and recalculating overlapClashCount & ratingMultiplier.
 */
export function recalculatePostTimeSlots(
  schedule: ScheduledRace[],
  existingSlots: PostTimeSlot[],
  racecourses: Racecourse[],
  broadcastPartners: BroadcastPartner[]
): PostTimeSlot[] {
  const baseline = createStarterPostTimeSlots(schedule, racecourses, broadcastPartners);
  const existingByRace = new Map(existingSlots.map((s) => [s.raceId, s]));
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const racesById = new Map(schedule.map((r) => [r.id, r]));

  const merged: PostTimeSlot[] = baseline.map((fresh) => {
    const prev = existingByRace.get(fresh.raceId);
    if (!prev) return fresh;
    return {
      ...prev,
      week: fresh.week,
    };
  });

  return merged.map((slot) => {
    const race = racesById.get(slot.raceId);
    const isMarquee = Boolean(race && (race.grade === 'G1' || race.isTripleCrownLeg));
    const myRegion = race ? coursesById.get(race.racecourseId)?.homeRegion : undefined;

    let overlapCount = 0;
    let crossRegionBoost = 0;
    for (const other of merged) {
      if (other.raceId === slot.raceId || other.week !== slot.week) continue;
      const otherRace = racesById.get(other.raceId);
      const otherIsMarquee = Boolean(
        otherRace && (otherRace.grade === 'G1' || otherRace.isTripleCrownLeg)
      );
      const diff = Math.abs(other.postTimeMinuteOfDay - slot.postTimeMinuteOfDay);
      if (diff <= 45 && (isMarquee || otherIsMarquee)) {
        overlapCount += 1;
      } else if (
        diff >= 90 &&
        otherRace &&
        coursesById.get(otherRace.racecourseId)?.homeRegion !== myRegion
      ) {
        crossRegionBoost += 0.04;
      }
    }

    const primeWindowBonus =
      slot.postTimeMinuteOfDay >= 780 && slot.postTimeMinuteOfDay <= 1110 ? 0.08 : -0.05;
    const penalty = overlapCount * 0.14;
    const ratingMultiplier = Math.max(
      0.68,
      Math.min(1.28, Math.round((1.0 + primeWindowBonus + Math.min(0.12, crossRegionBoost) - penalty) * 100) / 100)
    );

    return {
      ...slot,
      overlapClashCount: overlapCount,
      ratingMultiplier,
    };
  });
}

export interface ApplyCalendarPresetResult {
  presetId: CalendarPresetId;
  schedule: ScheduledRace[];
  postTimeSlots: PostTimeSlot[];
  prepSeries: PrepTrailSeries[];
  prepStandings: PrepStandingRow[];
  preservedCount: number;
  replacedCount: number;
  addedCount: number;
}

/**
 * Safely applies a seasonal calendar preset in REPLACE_UNRUN_FUTURE_WEEKS mode:
 * completed or past races (week < currentWeek or results.length > 0) stay untouched,
 * while unrun future fixtures are replaced cleanly and foreign keys rebuilt.
 */
export function applyCalendarPreset(params: {
  presetId: CalendarPresetId;
  mode: 'REPLACE_UNRUN_FUTURE_WEEKS';
  seasonYear: number;
  currentWeek: number;
  schedule: ScheduledRace[];
  racecourses: Racecourse[];
  horses: Horse[];
  humans: HumanActor[];
  postTimeSlots: PostTimeSlot[];
  broadcastPartners: BroadcastPartner[];
  prepSeries: PrepTrailSeries[];
}): ApplyCalendarPresetResult {
  const {
    presetId,
    seasonYear,
    currentWeek,
    schedule,
    racecourses,
    horses,
    humans,
    postTimeSlots,
    broadcastPartners,
    prepSeries,
  } = params;

  const preset = getCalendarPresetById(presetId);
  const availableCourseIds = new Set(racecourses.map((c) => c.id));
  const fallbackCourseId = racecourses[0]?.id ?? 'crs_churchill_oval';

  const preservedRaces = schedule.filter((r) => r.week < currentWeek || r.results.length > 0);
  const replacedCount = schedule.length - preservedRaces.length;

  const newRaces: ScheduledRace[] = preset.fixtures
    .filter((fx) => fx.week >= currentWeek)
    .map((fx, idx) => {
      const courseId = availableCourseIds.has(fx.racecourseId)
        ? fx.racecourseId
        : racecourses.find((c) => c.discipline === fx.discipline)?.id ?? fallbackCourseId;
      return {
        id: `race_y${seasonYear}_w${fx.week}_${fx.slug}_${idx + 1}`,
        week: fx.week,
        name: fx.name,
        grade: fx.grade,
        discipline: fx.discipline,
        racecourseId: courseId,
        distanceFurlongs: snapToTrackDistance(courseId, fx.distanceFurlongs),
        purse: fx.purse,
        isTripleCrownLeg: Boolean(fx.isTripleCrownLeg),
        entries: buildAutoEntriesForFixture({
          discipline: fx.discipline,
          horses,
          humans,
          maxFieldSize: fx.grade === 'G1' ? 10 : 8,
          seed: seasonYear * 37 + fx.week * 13 + idx,
        }),
        results: [],
        inquiryTriggered: false,
      };
    });

  const mergedSchedule = [...preservedRaces, ...newRaces].sort(
    (a, b) => a.week - b.week || b.purse - a.purse
  );
  const validRaceIds = new Set(mergedSchedule.map((r) => r.id));

  // Keep prepSeries valid with zero orphaned race IDs.
  const updatedPrepSeries: PrepTrailSeries[] = prepSeries.map((series) => {
    const validTarget = validRaceIds.has(series.targetChampionshipRaceId)
      ? series.targetChampionshipRaceId
      : mergedSchedule.find((r) => r.discipline === series.discipline && r.grade === 'G1')?.id ??
        mergedSchedule.find((r) => r.discipline === series.discipline)?.id ??
        mergedSchedule[0]?.id ??
        series.targetChampionshipRaceId;

    const validPreps = series.prepRaceIds.filter((id) => validRaceIds.has(id));
    if (validPreps.length === 0) {
      const targetRace = mergedSchedule.find((r) => r.id === validTarget);
      const fallbackPreps = mergedSchedule
        .filter(
          (r) =>
            r.discipline === series.discipline &&
            r.id !== validTarget &&
            (!targetRace || r.week < targetRace.week)
        )
        .slice(-3)
        .map((r) => r.id);
      return {
        ...series,
        targetChampionshipRaceId: validTarget,
        prepRaceIds: fallbackPreps,
      };
    }

    return {
      ...series,
      targetChampionshipRaceId: validTarget,
      prepRaceIds: validPreps,
    };
  });

  const updatedPostTimeSlots = recalculatePostTimeSlots(
    mergedSchedule,
    postTimeSlots,
    racecourses,
    broadcastPartners
  );

  const updatedPrepStandings = recomputePrepStandings(
    updatedPrepSeries,
    mergedSchedule,
    horses,
    racecourses
  );

  return {
    presetId: preset.id,
    schedule: mergedSchedule,
    postTimeSlots: updatedPostTimeSlots,
    prepSeries: updatedPrepSeries,
    prepStandings: updatedPrepStandings,
    preservedCount: preservedRaces.length,
    replacedCount,
    addedCount: newRaces.length,
  };
}
