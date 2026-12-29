/**
 * Turf & Track Commissioner — International Operations, Syndicate Politics & Vet Lab Engine
 * Pure TypeScript domain module powering quarantine airlift logistics, fractional-ownership
 * syndicate governance, physical track surface telemetry, and pre-race veterinary inspections.
 */

import { getCourseCapitalModifiers } from './academyCapitalEngine';
import { getWeatherFrontTelemetryDelta } from './filmRoomWeatherEngine';
import {
  processScheduledMaintenanceForWeek,
  type MaintenanceWeeklyTickResult,
} from './trackMaintenanceEngine';
import type { TrackCapitalProject } from '../types/academyAndCapital';
import type { RegionalWeatherFront } from '../types/filmRoomAndWeather';
import type { TrackMaintenanceEntry } from '../types/trackMaintenanceAndLicensing';
import type {
  OperationsWeeklySummary,
  ProtocolTierSpec,
  QuarantineShipment,
  ShipmentProtocolTier,
  ShipmentStatus,
  SurfaceTelemetry,
  SyndicateActionOutcome,
  SyndicateActionType,
  SyndicateAgenda,
  SyndicateFaction,
  TrackLabAdjustment,
  TravelRegion,
  VetInspectionRecord,
  VetInspectionStatus,
  VetRulingOutcome,
  VetRulingType,
} from '../types/expansion';
import type {
  GoingCondition,
  Horse,
  Racecourse,
  ScheduledRace,
  SurfaceType,
  WeatherCondition,
} from '../types/racing';

export const TRAVEL_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

export const REGION_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

export const REGION_SHORT: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'NA',
  EUROPE: 'EU',
  JAPAN: 'JPN',
  AUSTRALIA: 'AUS',
  MIDDLE_EAST: 'ME',
};

export const AGENDA_LABELS: Record<SyndicateAgenda, string> = {
  PURSE_INFLATION: 'Purse Inflation',
  DEREGULATE_MEDICATION: 'Medication Deregulation',
  GLOBAL_EXCHANGE: 'Global Exchange',
  WELFARE_FIRST: 'Welfare First',
};

export const PROTOCOL_TIER_SPECS: Record<ShipmentProtocolTier, ProtocolTierSpec> = {
  STANDARD: {
    tier: 'STANDARD',
    label: 'Standard Cargo Stall',
    description: 'Scheduled freight carrier with full regional quarantine layover.',
    treasuryCostUsd: 0,
    syndicateCopayUsd: 0,
    fatigueMultiplier: 1.0,
    quarantineDaysReduction: 0,
    holdRiskPct: 28,
    transitWeeksSaved: 0,
  },
  BIOSECURE_EXPRESS: {
    tier: 'BIOSECURE_EXPRESS',
    label: 'Biosecure Express',
    description: 'HEPA-filtered airlift pallet with pre-cleared lab panel and shorter hold.',
    treasuryCostUsd: 145_000,
    syndicateCopayUsd: 75_000,
    fatigueMultiplier: 0.62,
    quarantineDaysReduction: 5,
    holdRiskPct: 11,
    transitWeeksSaved: 1,
  },
  CHARTER_POD: {
    tier: 'CHARTER_POD',
    label: 'Charter Climate Pod',
    description: 'Dedicated climate-controlled widebody pod with onboard equine vet escort.',
    treasuryCostUsd: 320_000,
    syndicateCopayUsd: 165_000,
    fatigueMultiplier: 0.32,
    quarantineDaysReduction: 9,
    holdRiskPct: 3,
    transitWeeksSaved: 1,
  },
};

export interface TransitRouteSpec {
  transitWeeks: number;
  quarantineDays: number;
  baseFatigue: number;
}

const ROUTE_TABLE: Record<string, TransitRouteSpec> = {
  'NORTH_AMERICA:EUROPE': { transitWeeks: 2, quarantineDays: 7, baseFatigue: 44 },
  'NORTH_AMERICA:JAPAN': { transitWeeks: 3, quarantineDays: 14, baseFatigue: 68 },
  'NORTH_AMERICA:AUSTRALIA': { transitWeeks: 3, quarantineDays: 14, baseFatigue: 74 },
  'NORTH_AMERICA:MIDDLE_EAST': { transitWeeks: 2, quarantineDays: 10, baseFatigue: 58 },
  'EUROPE:JAPAN': { transitWeeks: 2, quarantineDays: 12, baseFatigue: 60 },
  'EUROPE:AUSTRALIA': { transitWeeks: 3, quarantineDays: 14, baseFatigue: 72 },
  'EUROPE:MIDDLE_EAST': { transitWeeks: 1, quarantineDays: 6, baseFatigue: 34 },
  'JAPAN:AUSTRALIA': { transitWeeks: 2, quarantineDays: 12, baseFatigue: 50 },
  'JAPAN:MIDDLE_EAST': { transitWeeks: 2, quarantineDays: 10, baseFatigue: 54 },
  'AUSTRALIA:MIDDLE_EAST': { transitWeeks: 3, quarantineDays: 14, baseFatigue: 66 },
};

function deterministicRoll(seed: number): number {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function getRouteSpec(origin: TravelRegion, destination: TravelRegion): TransitRouteSpec {
  if (origin === destination) {
    return { transitWeeks: 0, quarantineDays: 0, baseFatigue: 0 };
  }
  const key = `${origin}:${destination}`;
  const reverse = `${destination}:${origin}`;
  return ROUTE_TABLE[key] ?? ROUTE_TABLE[reverse] ?? { transitWeeks: 2, quarantineDays: 10, baseFatigue: 52 };
}

export interface TransitEstimate {
  origin: TravelRegion;
  destination: TravelRegion;
  protocolTier: ShipmentProtocolTier;
  transitWeeks: number;
  quarantineDays: number;
  shippingFatigue: number;
  holdRiskPct: number;
  treasuryCostUsd: number;
  syndicateCopayUsd: number;
}

export function computeTransitEstimate(
  origin: TravelRegion,
  destination: TravelRegion,
  protocolTier: ShipmentProtocolTier
): TransitEstimate {
  const base = getRouteSpec(origin, destination);
  const spec = PROTOCOL_TIER_SPECS[protocolTier];
  if (origin === destination) {
    return {
      origin,
      destination,
      protocolTier,
      transitWeeks: 0,
      quarantineDays: 0,
      shippingFatigue: 0,
      holdRiskPct: 0,
      treasuryCostUsd: 0,
      syndicateCopayUsd: 0,
    };
  }
  return {
    origin,
    destination,
    protocolTier,
    transitWeeks: Math.max(1, base.transitWeeks - spec.transitWeeksSaved),
    quarantineDays: Math.max(2, base.quarantineDays - spec.quarantineDaysReduction),
    shippingFatigue: Math.round(clamp(base.baseFatigue * spec.fatigueMultiplier, 8, 95)),
    holdRiskPct: spec.holdRiskPct,
    treasuryCostUsd: spec.treasuryCostUsd,
    syndicateCopayUsd: spec.syndicateCopayUsd,
  };
}

export function createQuarantineShipment(
  horse: Horse,
  targetRace: ScheduledRace,
  destination: TravelRegion,
  departureWeek: number,
  protocolTier: ShipmentProtocolTier = 'STANDARD'
): QuarantineShipment {
  const estimate = computeTransitEstimate(horse.currentRegion, destination, protocolTier);
  return {
    id: `shp_${horse.id}_w${departureWeek}_${Math.floor(Math.random() * 900 + 100)}`,
    horseId: horse.id,
    origin: horse.currentRegion,
    destination,
    targetRaceId: targetRace.id,
    departureWeek,
    arrivalWeek: Math.min(48, departureWeek + estimate.transitWeeks),
    quarantineDays: estimate.quarantineDays,
    protocolTier,
    shippingFatigue: estimate.shippingFatigue,
    status: horse.currentRegion === destination ? 'CLEARED' : 'IN_TRANSIT',
  };
}

export interface ProtocolUpgradeResult {
  shipment: QuarantineShipment;
  treasuryDelta: number;
  syndicateSatisfactionDelta: number;
  note: string;
}

export function upgradeShipmentProtocol(
  shipment: QuarantineShipment,
  nextTier: ShipmentProtocolTier,
  useSyndicateCopay: boolean
): ProtocolUpgradeResult {
  const order: ShipmentProtocolTier[] = ['STANDARD', 'BIOSECURE_EXPRESS', 'CHARTER_POD'];
  const currentIdx = order.indexOf(shipment.protocolTier);
  const nextIdx = order.indexOf(nextTier);
  if (nextIdx <= currentIdx) {
    return {
      shipment,
      treasuryDelta: 0,
      syndicateSatisfactionDelta: 0,
      note: 'Protocol tier already equals or exceeds requested upgrade.',
    };
  }

  const prevSpec = PROTOCOL_TIER_SPECS[shipment.protocolTier];
  const nextSpec = PROTOCOL_TIER_SPECS[nextTier];
  const fullDiff = Math.max(0, nextSpec.treasuryCostUsd - prevSpec.treasuryCostUsd);
  const copaySavings = useSyndicateCopay
    ? Math.max(0, nextSpec.syndicateCopayUsd - prevSpec.syndicateCopayUsd)
    : 0;
  const treasuryCost = Math.max(0, fullDiff - copaySavings);

  const fatigueRatio = nextSpec.fatigueMultiplier / Math.max(0.1, prevSpec.fatigueMultiplier);
  const newFatigue = Math.max(5, Math.round(shipment.shippingFatigue * fatigueRatio));
  const quarantineReduction = Math.max(
    0,
    nextSpec.quarantineDaysReduction - prevSpec.quarantineDaysReduction
  );
  const nextQuarantine = Math.max(1, shipment.quarantineDays - quarantineReduction);
  const clearedByUpgrade = shipment.status === 'HELD' && nextTier === 'CHARTER_POD';

  const updated: QuarantineShipment = {
    ...shipment,
    protocolTier: nextTier,
    shippingFatigue: newFatigue,
    quarantineDays: nextQuarantine,
    arrivalWeek: Math.max(
      shipment.departureWeek + 1,
      shipment.arrivalWeek - (nextSpec.transitWeeksSaved - prevSpec.transitWeeksSaved)
    ),
    status: clearedByUpgrade ? 'QUARANTINE' : shipment.status,
  };

  return {
    shipment: updated,
    treasuryDelta: -treasuryCost,
    syndicateSatisfactionDelta: useSyndicateCopay ? 1 : 4,
    note: clearedByUpgrade
      ? `Upgraded to ${nextSpec.label}; biosecurity hold lifted into expedited quarantine.`
      : `Upgraded to ${nextSpec.label}. Fatigue trimmed to ${newFatigue}%, quarantine ${nextQuarantine}d.`,
  };
}

/** Builds a lookup map of leftover shipping fatigue for race simulation penalties. */
export function getEffectiveShippingFatigueMap(
  shipments: QuarantineShipment[]
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const shp of shipments) {
    if (shp.shippingFatigue <= 0) continue;
    const prev = map[shp.horseId] ?? 0;
    if (shp.shippingFatigue > prev) {
      map[shp.horseId] = shp.shippingFatigue;
    }
  }
  return map;
}

/** Seeds the 5 major fractional-ownership syndicates with competing agendas. */
export function createStarterSyndicates(): SyndicateFaction[] {
  return [
    {
      id: 'syn_harrington',
      name: 'Harrington Sovereign Equity',
      votingPower: 24,
      satisfaction: 74,
      fractionalSharesCount: 42_000,
      flagshipHorseIds: ['hrs_turf_01', 'hrs_dirt_03', 'hrs_stpl_04'],
      agenda: 'PURSE_INFLATION',
      activeDemand: 'Raise G1 Classic purse floors by 8% before mid-season.',
      breakawayRisk: 18,
    },
    {
      id: 'syn_bluegrass',
      name: 'Bluegrass Fractional Alliance',
      votingPower: 22,
      satisfaction: 61,
      fractionalSharesCount: 38_500,
      flagshipHorseIds: ['hrs_dirt_01', 'hrs_dirt_04', 'hrs_qtr_03'],
      agenda: 'DEREGULATE_MEDICATION',
      activeDemand: 'Loosen race-day therapeutic threshold windows on Dirt ovals.',
      breakawayRisk: 34,
    },
    {
      id: 'syn_global_turf',
      name: 'Pacific-Crescent Global Bloodstock',
      votingPower: 20,
      satisfaction: 70,
      fractionalSharesCount: 31_200,
      flagshipHorseIds: ['hrs_turf_03', 'hrs_dirt_02', 'hrs_hrn_03'],
      agenda: 'GLOBAL_EXCHANGE',
      activeDemand: 'Co-fund Biosecure Express airlift corridors from Japan & Australia.',
      breakawayRisk: 22,
    },
    {
      id: 'syn_welfare_trust',
      name: 'St. James Heritage Welfare Trust',
      votingPower: 19,
      satisfaction: 82,
      fractionalSharesCount: 27_800,
      flagshipHorseIds: ['hrs_turf_02', 'hrs_stpl_01', 'hrs_turf_07'],
      agenda: 'WELFARE_FIRST',
      activeDemand: 'Enforce strict compaction ceilings & zero-waiver vet scratches.',
      breakawayRisk: 11,
    },
    {
      id: 'syn_meridian_speed',
      name: 'Meridian Speed & Harness Guild',
      votingPower: 15,
      satisfaction: 68,
      fractionalSharesCount: 19_400,
      flagshipHorseIds: ['hrs_hrn_01', 'hrs_qtr_01', 'hrs_qtr_04'],
      agenda: 'PURSE_INFLATION',
      activeDemand: 'Guarantee simulcast revenue parity for Harness and Quarter Sprint cards.',
      breakawayRisk: 26,
    },
  ];
}

export function createStarterShipments(
  horses: Horse[],
  schedule: ScheduledRace[],
  currentWeek: number
): QuarantineShipment[] {
  const guineas = schedule.find((r) => r.id === 'race_w16_tc_turf_1') ?? schedule[0];
  const derby = schedule.find((r) => r.id === 'race_w18_tc_dirt_1') ?? schedule[1] ?? schedule[0];
  const arc = schedule.find((r) => r.id === 'race_w39_longchamp_arc') ?? schedule[0];

  const byId = new Map(horses.map((h) => [h.id, h]));
  const seeded: QuarantineShipment[] = [];

  if (byId.has('hrs_turf_03') && guineas) {
    seeded.push({
      id: 'shp_seed_alderney',
      horseId: 'hrs_turf_03',
      origin: 'AUSTRALIA',
      destination: 'EUROPE',
      targetRaceId: guineas.id,
      departureWeek: currentWeek,
      arrivalWeek: Math.min(48, currentWeek + 3),
      quarantineDays: 14,
      protocolTier: 'STANDARD',
      shippingFatigue: 68,
      status: 'IN_TRANSIT',
    });
  }
  if (byId.has('hrs_turf_05') && arc) {
    seeded.push({
      id: 'shp_seed_vellum',
      horseId: 'hrs_turf_05',
      origin: 'JAPAN',
      destination: 'EUROPE',
      targetRaceId: arc.id,
      departureWeek: currentWeek,
      arrivalWeek: Math.min(48, currentWeek + 1),
      quarantineDays: 7,
      protocolTier: 'BIOSECURE_EXPRESS',
      shippingFatigue: 38,
      status: 'QUARANTINE',
    });
  }
  if (byId.has('hrs_dirt_06') && derby) {
    seeded.push({
      id: 'shp_seed_paddock',
      horseId: 'hrs_dirt_06',
      origin: 'MIDDLE_EAST',
      destination: 'NORTH_AMERICA',
      targetRaceId: derby.id,
      departureWeek: currentWeek,
      arrivalWeek: Math.min(48, currentWeek + 2),
      quarantineDays: 10,
      protocolTier: 'STANDARD',
      shippingFatigue: 54,
      status: 'IN_TRANSIT',
    });
  }

  return seeded;
}

/**
 * Maps physical surface telemetry (penetrometer, moisture, cushion depth) directly
 * to an official GoingCondition for Turf or Dirt/Synthetic/Limestone surfaces.
 */
export function mapTelemetryToGoing(
  surface: SurfaceType,
  telemetry: SurfaceTelemetry
): GoingCondition {
  const { penetrometerReading, moisturePercent, cushionDepthInches } = telemetry;

  if (surface === 'TURF') {
    const score = penetrometerReading * 0.72 + (moisturePercent / 10) * 0.5;
    if (score < 2.85) return 'FIRM';
    if (score < 3.95) return 'GOOD';
    if (score < 5.05) return 'SOFT';
    return 'HEAVY';
  }

  // DIRT, SYNTHETIC, LIMESTONE
  if (moisturePercent >= 27 || penetrometerReading >= 4.9) return 'SLOPPY';
  if (moisturePercent >= 20 || (moisturePercent >= 18 && cushionDepthInches >= 3.8)) return 'MUDDY';
  if (moisturePercent >= 14.5 || cushionDepthInches >= 4.0) return 'GOOD';
  return 'FAST';
}

export function adjustRacecourseTelemetry(
  course: Racecourse,
  patch: Partial<
    Pick<
      SurfaceTelemetry,
      'cushionDepthInches' | 'moisturePercent' | 'penetrometerReading' | 'compactionIndex'
    >
  >,
  week: number
): Racecourse {
  const nextTelemetry: SurfaceTelemetry = {
    ...course.telemetry,
    racecourseId: course.id,
    cushionDepthInches: round1(clamp(patch.cushionDepthInches ?? course.telemetry.cushionDepthInches, 2.0, 5.0)),
    moisturePercent: round1(clamp(patch.moisturePercent ?? course.telemetry.moisturePercent, 5, 35)),
    penetrometerReading: round1(clamp(patch.penetrometerReading ?? course.telemetry.penetrometerReading, 2.0, 6.0)),
    compactionIndex: Math.round(clamp(patch.compactionIndex ?? course.telemetry.compactionIndex, 15, 100)),
    lastInspectedWeek: week,
  };

  return {
    ...course,
    telemetry: nextTelemetry,
    currentGoing: mapTelemetryToGoing(course.surface, nextTelemetry),
  };
}

export interface TrackLabPresetOutcome {
  racecourse: Racecourse;
  treasuryDelta: number;
  welfareDelta: number;
  note: string;
}

export function applyTrackLabPreset(
  course: Racecourse,
  action: TrackLabAdjustment,
  week: number
): TrackLabPresetOutcome {
  const t = course.telemetry;
  switch (action) {
    case 'HARROW_DEEP': {
      const updated = adjustRacecourseTelemetry(
        course,
        {
          cushionDepthInches: t.cushionDepthInches + 0.3,
          compactionIndex: t.compactionIndex - 10,
          moisturePercent: t.moisturePercent - 1,
        },
        week
      );
      return {
        racecourse: updated,
        treasuryDelta: -55_000,
        welfareDelta: 2,
        note: `Deep harrowed ${course.name}. Compaction down to ${updated.telemetry.compactionIndex}; going ${updated.currentGoing}.`,
      };
    }
    case 'WATER_SURFACE': {
      const updated = adjustRacecourseTelemetry(
        course,
        {
          moisturePercent: t.moisturePercent + 5,
          penetrometerReading: t.penetrometerReading + 0.4,
          compactionIndex: t.compactionIndex - 5,
        },
        week
      );
      return {
        racecourse: updated,
        treasuryDelta: -30_000,
        welfareDelta: 1,
        note: `Irrigated ${course.name}. Moisture now ${updated.telemetry.moisturePercent}%; going ${updated.currentGoing}.`,
      };
    }
    case 'AERATE_TURF': {
      const updated = adjustRacecourseTelemetry(
        course,
        {
          moisturePercent: t.moisturePercent - 4,
          penetrometerReading: t.penetrometerReading - 0.5,
          compactionIndex: t.compactionIndex - 7,
        },
        week
      );
      return {
        racecourse: updated,
        treasuryDelta: -48_000,
        welfareDelta: 2,
        note: `Aerated rootzone at ${course.name}. Penetrometer ${updated.telemetry.penetrometerReading}; going ${updated.currentGoing}.`,
      };
    }
    case 'COMPACT_ROLL': {
      const updated = adjustRacecourseTelemetry(
        course,
        {
          cushionDepthInches: t.cushionDepthInches - 0.25,
          penetrometerReading: t.penetrometerReading - 0.4,
          compactionIndex: t.compactionIndex + 9,
        },
        week
      );
      return {
        racecourse: updated,
        treasuryDelta: -20_000,
        welfareDelta: -1,
        note: `Rolled and firmed ${course.name}. Compaction rose to ${updated.telemetry.compactionIndex}; going ${updated.currentGoing}.`,
      };
    }
  }
}

export function applyWeatherDriftToTelemetry(
  course: Racecourse,
  weather: WeatherCondition,
  week: number,
  capitalProjects?: TrackCapitalProject[],
  weatherFronts?: RegionalWeatherFront[]
): Racecourse {
  const mods = getCourseCapitalModifiers(course.id, capitalProjects);
  const frontDelta = getWeatherFrontTelemetryDelta({
    course,
    week,
    weatherFronts,
    capitalProjects,
  });
  let moistureShift = 0;
  let penShift = 0;
  let compShift = 0;
  switch (weather) {
    case 'HEAVY_RAIN':
      moistureShift = 7;
      penShift = 0.7;
      compShift = -5;
      break;
    case 'LIGHT_RAIN':
      moistureShift = 3.5;
      penShift = 0.35;
      compShift = -2;
      break;
    case 'MIST':
    case 'OVERCAST':
      moistureShift = 0.5;
      penShift = 0.05;
      compShift = 1;
      break;
    case 'CLEAR':
      moistureShift = -3;
      penShift = -0.35;
      compShift = 4;
      break;
    case 'PARTLY_CLOUDY':
    default:
      moistureShift = -1;
      penShift = -0.1;
      compShift = 2;
      break;
  }

  // Turf sub-drainage damps upward penetrometer spikes during wet weather.
  if (mods.hasSubDrainage && penShift > 0) {
    penShift *= 0.45;
    moistureShift *= 0.6;
  }

  let nextMoisture = course.telemetry.moisturePercent + moistureShift + frontDelta.moistureAdd;
  let nextPen = course.telemetry.penetrometerReading + penShift + frontDelta.penetrometerAdd;
  let nextCushion = course.telemetry.cushionDepthInches;

  if (mods.hasSubDrainage) {
    nextPen = Math.min(4.35, nextPen);
  }

  // Synthetic all-weather strip stabilizes cushion depth and prevents SLOPPY washouts.
  if (mods.hasSyntheticStrip || course.surface === 'SYNTHETIC') {
    nextCushion = clamp(nextCushion, 3.2, 3.6);
    nextMoisture = Math.min(20, nextMoisture);
    nextPen = Math.min(3.9, nextPen);
  }

  return adjustRacecourseTelemetry(
    course,
    {
      cushionDepthInches: nextCushion,
      moisturePercent: nextMoisture,
      penetrometerReading: nextPen,
      compactionIndex: course.telemetry.compactionIndex + compShift,
    },
    week
  );
}

/** Commissioner Boardroom Actions against a Syndicate Faction. */
export function applySyndicateAction(
  syndicate: SyndicateFaction,
  action: SyndicateActionType
): SyndicateActionOutcome {
  switch (action) {
    case 'GRANT_PURSE_REBATE': {
      const next: SyndicateFaction = {
        ...syndicate,
        satisfaction: Math.round(clamp(syndicate.satisfaction + 14, 0, 100)),
        breakawayRisk: Math.round(clamp(syndicate.breakawayRisk - 16, 0, 100)),
        activeDemand: syndicate.satisfaction + 14 >= 75 ? null : syndicate.activeDemand,
      };
      return {
        syndicate: next,
        treasuryDelta: -325_000,
        publicTrustDelta: -1,
        welfareDelta: 0,
        headline: `Purse Rebate Issued to ${syndicate.name}`,
        note: 'Allocated $325k rebate from league reserves; satisfaction +14, breakaway risk -16.',
      };
    }
    case 'ISSUE_CHARTER_SEAT': {
      const next: SyndicateFaction = {
        ...syndicate,
        votingPower: Math.round(clamp(syndicate.votingPower + 5, 1, 100)),
        satisfaction: Math.round(clamp(syndicate.satisfaction + 11, 0, 100)),
        breakawayRisk: Math.round(clamp(syndicate.breakawayRisk - 12, 0, 100)),
        activeDemand: null,
      };
      return {
        syndicate: next,
        treasuryDelta: -45_000,
        publicTrustDelta: -2,
        welfareDelta: syndicate.agenda === 'WELFARE_FIRST' ? 3 : -1,
        headline: `Charter Seat Granted to ${syndicate.name}`,
        note: 'Expanded governance voting power (+5) to secure long-term coalition stability.',
      };
    }
    case 'ENFORCE_REGULATORY_FREEZE': {
      const next: SyndicateFaction = {
        ...syndicate,
        satisfaction: Math.round(clamp(syndicate.satisfaction - 12, 0, 100)),
        breakawayRisk: Math.round(clamp(syndicate.breakawayRisk + 14, 0, 100)),
        activeDemand: 'Protest filed over Commissioner regulatory freeze; demanding emergency hearing.',
      };
      return {
        syndicate: next,
        treasuryDelta: 0,
        publicTrustDelta: 5,
        welfareDelta: 4,
        headline: `Regulatory Freeze Enforced on ${syndicate.name}`,
        note: 'Reaffirmed stewards sovereignty (+5 Trust, +4 Welfare) at the cost of boardroom friction.',
      };
    }
  }
}

/** Runs pre-race veterinary biometric exams for graded stakes races on the target week. */
export function runPreRaceVetExamsForWeek(
  week: number,
  schedule: ScheduledRace[],
  racecourses: Racecourse[],
  horses: Horse[],
  shipments: QuarantineShipment[],
  existingRecords: VetInspectionRecord[],
  seed: number
): VetInspectionRecord[] {
  const gradedRaces = schedule.filter(
    (r) =>
      r.week === week &&
      r.results.length === 0 &&
      (r.grade === 'G1' || r.grade === 'G2' || r.grade === 'G3')
  );
  if (gradedRaces.length === 0) return existingRecords;

  const horsesById = new Map(horses.map((h) => [h.id, h]));
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const fatigueMap = getEffectiveShippingFatigueMap(shipments);
  const existingKeySet = new Set(existingRecords.map((v) => `${v.raceId}:${v.horseId}`));
  const generated: VetInspectionRecord[] = [];

  for (const race of gradedRaces) {
    const course = coursesById.get(race.racecourseId);
    const compaction = course?.telemetry.compactionIndex ?? 45;
    const highCompactionPenalty = compaction >= 62 ? (compaction - 55) * 0.85 : 0;

    for (let i = 0; i < race.entries.length; i++) {
      const entry = race.entries[i];
      const key = `${race.id}:${entry.horseId}`;
      if (existingKeySet.has(key)) continue;

      const horse = horsesById.get(entry.horseId);
      if (!horse) continue;

      const fatigue = fatigueMap[horse.id] ?? 0;
      const roll = deterministicRoll(seed + week * 97 + i * 29 + horse.name.length * 13);
      const lowSoundnessRisk = Math.max(0, 90 - horse.stats.soundness) * 1.45;
      const strideAsymmetry = Math.round(
        clamp(14 + lowSoundnessRisk + fatigue * 0.28 + highCompactionPenalty + (roll - 0.35) * 26, 6, 98)
      );
      const heartRecoveryBpm = Math.round(
        clamp(46 + fatigue * 0.42 + (100 - horse.stats.stamina) * 0.3 + roll * 18, 42, 118)
      );
      const fetlockHeatFlag =
        strideAsymmetry >= 60 || (compaction >= 65 && horse.stats.soundness < 88 && roll > 0.45);

      let status: VetInspectionStatus = 'CLEARED';
      if (strideAsymmetry >= 68 || (fetlockHeatFlag && heartRecoveryBpm >= 84) || horse.stats.soundness < 72) {
        status = 'MANDATORY_SCRATCH';
      } else if (strideAsymmetry >= 44 || fetlockHeatFlag || fatigue >= 45 || compaction >= 68) {
        status = 'WATCHLIST';
      }

      generated.push({
        id: `vet_${race.id}_${horse.id}`,
        horseId: horse.id,
        raceId: race.id,
        week,
        strideAsymmetry,
        heartRecoveryBpm,
        fetlockHeatFlag,
        status,
        appealFiled: status === 'MANDATORY_SCRATCH' && roll > 0.4,
      });
    }
  }

  return [...generated, ...existingRecords].slice(0, 120);
}

export function createStarterVetRecords(
  schedule: ScheduledRace[],
  racecourses: Racecourse[],
  horses: Horse[],
  shipments: QuarantineShipment[]
): VetInspectionRecord[] {
  const firstGraded = [...schedule]
    .filter((r) => r.grade === 'G1' || r.grade === 'G2' || r.grade === 'G3')
    .sort((a, b) => a.week - b.week)[0];
  if (!firstGraded) return [];

  const records = runPreRaceVetExamsForWeek(
    firstGraded.week,
    schedule,
    racecourses,
    horses,
    shipments,
    [],
    2026
  );

  // Guarantee at least one visible Watchlist & Mandatory Scratch case on opening desk for immediate review.
  if (records.length >= 2 && !records.some((r) => r.status === 'MANDATORY_SCRATCH')) {
    records[0] = {
      ...records[0],
      strideAsymmetry: 72,
      heartRecoveryBpm: 88,
      fetlockHeatFlag: true,
      status: 'MANDATORY_SCRATCH',
      appealFiled: true,
    };
    records[1] = {
      ...records[1],
      strideAsymmetry: 49,
      heartRecoveryBpm: 71,
      status: 'WATCHLIST',
    };
  }
  return records;
}

export function resolveVetInspection(
  record: VetInspectionRecord,
  ruling: VetRulingType,
  race: ScheduledRace | undefined,
  horse: Horse | undefined,
  seed: number
): VetRulingOutcome {
  const estHandleRefund = race ? Math.round(race.purse * 0.14) : 120_000;
  const horseName = horse?.name ?? record.horseId;

  if (ruling === 'UPHOLD_SCRATCH') {
    return {
      record: { ...record, status: 'MANDATORY_SCRATCH', appealFiled: false },
      treasuryDelta: -Math.round(estHandleRefund * 0.15),
      publicTrustDelta: 3,
      welfareDelta: 5,
      syndicateSatisfactionDelta: -9,
      handleRefundUsd: estHandleRefund,
      headline: `Vet Scratch Upheld: ${horseName}`,
      note: `Mandatory scratch enforced. Projected handle refund ${Math.round(estHandleRefund / 1000)}k; welfare +5.`,
      waiverRiskActive: false,
    };
  }

  if (ruling === 'INDEPENDENT_REEXAM') {
    const roll = deterministicRoll(seed + record.week * 53 + record.strideAsymmetry * 7);
    const cleared = record.strideAsymmetry < 66 && (!record.fetlockHeatFlag || roll > 0.42);
    const nextStatus: VetInspectionStatus = cleared ? 'CLEARED' : 'WATCHLIST';
    return {
      record: { ...record, status: nextStatus, appealFiled: false },
      treasuryDelta: -65_000,
      publicTrustDelta: 2,
      welfareDelta: 2,
      syndicateSatisfactionDelta: cleared ? 6 : -2,
      handleRefundUsd: 0,
      headline: cleared
        ? `Re-Exam Cleared: ${horseName}`
        : `Re-Exam Placed ${horseName} on Watchlist`,
      note: cleared
        ? 'Independent panel confirmed transient soreness only; horse cleared to start ($65k fee).'
        : 'Second opinion advised close post-parade monitoring ($65k diagnostic fee).',
      waiverRiskActive: false,
    };
  }

  // OVERRIDE_WAIVER
  return {
    record: { ...record, status: 'WATCHLIST', appealFiled: false },
    treasuryDelta: 0,
    publicTrustDelta: -6,
    welfareDelta: -7,
    syndicateSatisfactionDelta: 8,
    handleRefundUsd: 0,
    headline: `Waiver Issued: ${horseName} Starts Under Risk`,
    note: 'Commissioner overrode vet hold to preserve handle. Public trust (-6) & welfare (-7) impacted.',
    waiverRiskActive: true,
  };
}

function buildSyndicateDemand(
  faction: SyndicateFaction,
  pendingScratches: number,
  heldShipments: number,
  avgCompaction: number
): string | null {
  if (faction.satisfaction >= 78 && pendingScratches === 0 && heldShipments === 0) {
    return null;
  }
  switch (faction.agenda) {
    case 'PURSE_INFLATION':
      return 'Lobbying for increased G1 purse guarantees and owner fee rebates.';
    case 'DEREGULATE_MEDICATION':
      return pendingScratches > 0
        ? `Objecting to ${pendingScratches} active mandatory vet scratch(es) on graded cards.`
        : 'Seeking relaxed post-race therapeutic thresholds across dirt venues.';
    case 'GLOBAL_EXCHANGE':
      return heldShipments > 0
        ? `Demanding immediate biosecurity clearance for ${heldShipments} delayed shipment(s).`
        : 'Requesting subsidized Charter Pod corridors for overseas stakes raiders.';
    case 'WELFARE_FIRST':
      return avgCompaction >= 56
        ? `Warning that average track compaction (${Math.round(avgCompaction)}) exceeds safe limits.`
        : 'Urging stricter independent veterinary reviews on high-fatigue runners.';
  }
}

/**
 * Advances all international shipments, syndicate politics, and weekly pre-race
 * veterinary inspection queues by one racing week.
 */
export function processOperationsWeeklyTick(params: {
  seasonYear: number;
  nextWeek: number;
  shipments: QuarantineShipment[];
  syndicates: SyndicateFaction[];
  vetRecords: VetInspectionRecord[];
  horses: Horse[];
  racecourses: Racecourse[];
  schedule: ScheduledRace[];
  publicTrust: number;
  horseWelfareRating: number;
  recentNetCashflow: number;
  maintenanceLog?: TrackMaintenanceEntry[];
  maintenanceDueSeasonYear?: number;
  maintenanceDueWeek?: number;
}): OperationsWeeklySummary & { maintenanceTick?: MaintenanceWeeklyTickResult } {
  const {
    seasonYear,
    nextWeek,
    shipments,
    syndicates,
    vetRecords,
    horses,
    racecourses,
    schedule,
    horseWelfareRating,
    recentNetCashflow,
    maintenanceLog,
    maintenanceDueSeasonYear,
    maintenanceDueWeek,
  } = params;

  const maintenanceTick = Array.isArray(maintenanceLog)
    ? processScheduledMaintenanceForWeek({
        seasonYear: maintenanceDueSeasonYear ?? seasonYear,
        week: maintenanceDueWeek ?? nextWeek,
        racecourses,
        maintenanceLog,
      })
    : undefined;
  const effectiveRacecourses = maintenanceTick ? maintenanceTick.racecourses : racecourses;

  const newsEntries: OperationsWeeklySummary['newsEntries'] = maintenanceTick
    ? [...maintenanceTick.newsEntries]
    : [];
  const horsesUpdatedRegions: { horseId: string; region: TravelRegion }[] = [];
  const horsesById = new Map(horses.map((h) => [h.id, h]));
  let trustDelta = 0;
  let welfareDelta = maintenanceTick ? maintenanceTick.welfareDelta : 0;

  // 1. Advance Quarantine Shipments
  const updatedShipments: QuarantineShipment[] = shipments.map((shp) => {
    const horseName = horsesById.get(shp.horseId)?.name ?? shp.horseId;
    if (shp.status === 'CLEARED') {
      const recoveredFatigue = Math.max(0, shp.shippingFatigue - 12);
      return { ...shp, shippingFatigue: recoveredFatigue };
    }

    if (shp.status === 'HELD') {
      const releaseRoll = deterministicRoll(seasonYear * 313 + nextWeek * 41 + shp.quarantineDays);
      if (releaseRoll > 0.55 || shp.quarantineDays <= 2) {
        newsEntries.push({
          category: 'RACING',
          headline: `Biosecurity Hold Lifted: ${horseName}`,
          body: `Released from ${REGION_LABELS[shp.destination]} isolation into final clearance.`,
        });
        return {
          ...shp,
          status: 'QUARANTINE' as ShipmentStatus,
          quarantineDays: Math.max(1, shp.quarantineDays - 3),
          shippingFatigue: Math.max(5, shp.shippingFatigue - 4),
        };
      }
      return { ...shp, quarantineDays: Math.max(1, shp.quarantineDays - 1) };
    }

    if (shp.status === 'IN_TRANSIT' && nextWeek >= shp.arrivalWeek) {
      const spec = PROTOCOL_TIER_SPECS[shp.protocolTier];
      const holdRoll = deterministicRoll(seasonYear * 617 + nextWeek * 73 + shp.shippingFatigue) * 100;
      const isHeld = holdRoll < spec.holdRiskPct;
      horsesUpdatedRegions.push({ horseId: shp.horseId, region: shp.destination });

      if (isHeld) {
        newsEntries.push({
          category: 'STEWARDS',
          headline: `Quarantine Hold: ${horseName}`,
          body: `Flagged during ${REGION_LABELS[shp.destination]} arrival screening. Upgrade to Charter Pod to expedite.`,
        });
        return {
          ...shp,
          status: 'HELD' as ShipmentStatus,
          quarantineDays: shp.quarantineDays + 4,
          shippingFatigue: Math.min(98, shp.shippingFatigue + 8),
        };
      }

      newsEntries.push({
        category: 'RACING',
        headline: `Shipment Landed: ${horseName}`,
        body: `Arrived in ${REGION_LABELS[shp.destination]}; beginning ${shp.quarantineDays}-day biosecurity quarantine.`,
      });
      return {
        ...shp,
        status: 'QUARANTINE' as ShipmentStatus,
        shippingFatigue: Math.max(8, shp.shippingFatigue - 6),
      };
    }

    if (shp.status === 'QUARANTINE') {
      const nextDays = Math.max(0, shp.quarantineDays - 7);
      if (nextDays === 0) {
        horsesUpdatedRegions.push({ horseId: shp.horseId, region: shp.destination });
        newsEntries.push({
          category: 'RACING',
          headline: `Biosecurity Cleared: ${horseName}`,
          body: `Cleared to race in ${REGION_LABELS[shp.destination]} (fatigue ${Math.max(4, shp.shippingFatigue - 10)}%).`,
        });
        return {
          ...shp,
          quarantineDays: 0,
          status: 'CLEARED' as ShipmentStatus,
          shippingFatigue: Math.max(4, shp.shippingFatigue - 10),
        };
      }
      return {
        ...shp,
        quarantineDays: nextDays,
        shippingFatigue: Math.max(6, shp.shippingFatigue - 7),
      };
    }

    return shp;
  }).filter((shp) => !(shp.status === 'CLEARED' && shp.shippingFatigue === 0));

  // 2. Run Pre-Race Vet Exams for upcoming graded fixtures (this week & next week).
  let nextVetRecords = runPreRaceVetExamsForWeek(
    nextWeek,
    schedule,
    effectiveRacecourses,
    horses,
    updatedShipments,
    vetRecords,
    seasonYear * 101 + nextWeek
  );
  if (nextWeek < 48) {
    nextVetRecords = runPreRaceVetExamsForWeek(
      nextWeek + 1,
      schedule,
      effectiveRacecourses,
      horses,
      updatedShipments,
      nextVetRecords,
      seasonYear * 101 + nextWeek + 1
    );
  }

  const newScratches = nextVetRecords.filter(
    (v) => v.week === nextWeek && v.status === 'MANDATORY_SCRATCH'
  ).length;
  if (newScratches > 0) {
    newsEntries.push({
      category: 'WELFARE',
      headline: `${newScratches} Pre-Race Vet Scratch Flag(s)`,
      body: `Review the Track & Vet Lab queue ahead of Week ${nextWeek} graded stakes.`,
    });
  }

  // 3. Advance Syndicate Politics & Breakaway Risk
  const heldCount = updatedShipments.filter((s) => s.status === 'HELD').length;
  const activeCorridors = updatedShipments.filter((s) => s.status === 'CLEARED' || s.status === 'IN_TRANSIT').length;
  const licensedForCompaction = effectiveRacecourses.filter((c) => c.isLicensed !== false);
  const compactionPool = licensedForCompaction.length > 0 ? licensedForCompaction : effectiveRacecourses;
  const avgCompaction =
    compactionPool.reduce((sum, c) => sum + c.telemetry.compactionIndex, 0) /
    Math.max(1, compactionPool.length);

  const updatedSyndicates: SyndicateFaction[] = syndicates.map((syn) => {
    let satDelta = 0;
    if (syn.agenda === 'PURSE_INFLATION') {
      satDelta += recentNetCashflow >= 120_000 ? 2 : recentNetCashflow < 0 ? -3 : -1;
    } else if (syn.agenda === 'DEREGULATE_MEDICATION') {
      satDelta += newScratches > 0 ? -4 : horseWelfareRating > 88 ? -2 : 1;
    } else if (syn.agenda === 'GLOBAL_EXCHANGE') {
      satDelta += activeCorridors > 0 && heldCount === 0 ? 3 : heldCount > 0 ? -4 : -1;
    } else if (syn.agenda === 'WELFARE_FIRST') {
      satDelta += horseWelfareRating >= 82 && avgCompaction < 58 ? 3 : -4;
    }

    const nextSatisfaction = Math.round(clamp(syn.satisfaction + satDelta, 0, 100));
    const riskDrift = nextSatisfaction < 45 ? 5 : nextSatisfaction < 65 ? 1 : -3;
    const nextRisk = Math.round(clamp(syn.breakawayRisk + riskDrift, 0, 100));

    if (nextRisk >= 75 && syn.breakawayRisk < 75) {
      trustDelta -= 3;
      newsEntries.push({
        category: 'CRISIS',
        headline: `Breakaway Warning: ${syn.name}`,
        body: `${syn.name} (${syn.votingPower} votes) threatens a rival unsanctioned circuit.`,
      });
    }

    return {
      ...syn,
      satisfaction: nextSatisfaction,
      breakawayRisk: nextRisk,
      activeDemand: buildSyndicateDemand(
        { ...syn, satisfaction: nextSatisfaction },
        newScratches,
        heldCount,
        avgCompaction
      ),
    };
  });

  if (avgCompaction >= 68) {
    welfareDelta -= 1;
  }

  return {
    shipments: updatedShipments,
    horsesUpdatedRegions,
    syndicates: updatedSyndicates,
    vetRecords: nextVetRecords,
    trustDelta,
    welfareDelta,
    newsEntries,
    ...(maintenanceTick ? { maintenanceTick } : {}),
  };
}
