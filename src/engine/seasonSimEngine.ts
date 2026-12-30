/**
 * Turf & Track Commissioner — Simulate Entire Season Engine
 * Runs synchronously in bounded weekly batches from currentWeek through Week 48
 * plus end-of-season rollover into seasonYear + 1. Reuses core race simulation,
 * economy, prep points, World Cup standings, breeding, aftercare, auctions,
 * executive telemetry snapshots, and SeasonReportCard grading.
 */

import { generateSeasonReportCard } from './auditAndReportEngine';
import { processEndOfSeason, type EndOfSeasonReport } from './breedingAndAging';
import { calculateWeeklyFinancialReport, type WeeklyFinancialReport } from './economyEngine';
import {
  appendExecutiveSnapshot,
  buildGuidedInboxSummary,
  formatExecutiveWeekLabel,
  isCriticalBlockerItem,
} from './executiveInboxEngine';
import { recomputePrepStandings } from './prepRetainerEngine';
import { simulateRace } from './raceSimulator';
import { processScheduledMaintenanceForWeek } from './trackMaintenanceEngine';
import {
  applyWorldCupPointAwards,
  computeWorldCupAwardsForRace,
} from './worldCupNamingEngine';
import type { CommissionerState, HallOfFameEntry } from '../context/CommissionerContext';
import type {
  AftercareEndowmentState,
  AftercarePlacement,
  SanctuaryFacility,
} from '../types/aftercareAndAlmanac';
import type { AuctionLot } from '../types/auctionAndPromoter';
import type { GuidedInboxItem, WeeklyExecutiveSnapshot } from '../types/executiveInbox';
import type { VetInspectionRecord } from '../types/expansion';
import type { ProtestHearingCase, RegionalWeatherFront } from '../types/filmRoomAndWeather';
import type { SeasonReportCard } from '../types/governanceAudit';
import type { AntiDopingSample } from '../types/hospitalityAndAntiDoping';
import type { OddsDriftAlert } from '../types/integrityAndMedia';
import type { LaborGuildState } from '../types/laborAndFixedOdds';
import type { PrepStandingRow } from '../types/prepAndRetainers';
import type {
  Horse,
  Racecourse,
  ScheduledRace,
} from '../types/racing';
import type {
  MediaRenewalTalk,
  TrackRecordEntry,
  TripleCrownLedgerEntry,
} from '../types/renewalsAndRecords';
import type { TrackMaintenanceEntry } from '../types/trackMaintenanceAndLicensing';
import type { RegionalCupStanding } from '../types/worldCupAndNaming';

export type SeasonSimMode = 'STOP_ON_CRITICAL_BLOCKER' | 'AUTO_RULE_AND_FINISH';

export interface SeasonSimOptions {
  mode: SeasonSimMode;
  maxWeeks?: number;
}

export interface SimNewTrackRecordSummary {
  raceId: string;
  raceName: string;
  racecourseId: string;
  racecourseName: string;
  horseName: string;
  discipline: ScheduledRace['discipline'];
  distanceFurlongs: number;
  timeSeconds: number;
}

export interface SeasonSimStatePatch {
  seasonYear: number;
  currentWeek: number;
  treasury: number;
  publicTrust: number;
  horseWelfareRating: number;
  horses: Horse[];
  racecourses: Racecourse[];
  schedule: ScheduledRace[];
  financialHistory: WeeklyFinancialReport[];
  lastFinancialReport: WeeklyFinancialReport | null;
  executiveHistory: WeeklyExecutiveSnapshot[];
  prepStandings: PrepStandingRow[];
  worldCupStandings: RegionalCupStanding[];
  trackRecords: TrackRecordEntry[];
  tripleCrownLedger: TripleCrownLedgerEntry[];
  seasonReports: SeasonReportCard[];
  hallOfFame: HallOfFameEntry[];
  auctionLots: AuctionLot[];
  aftercarePlacements: AftercarePlacement[];
  sanctuaries: SanctuaryFacility[];
  aftercareEndowment: AftercareEndowmentState;
  renewalTalks: MediaRenewalTalk[];
  vetRecords: VetInspectionRecord[];
  oddsAlerts: OddsDriftAlert[];
  protestCases: ProtestHearingCase[];
  dopingSamples: AntiDopingSample[];
  laborGuilds: LaborGuildState[];
  weatherFronts: RegionalWeatherFront[];
}

export interface SeasonSimResult {
  mode: SeasonSimMode;
  simulatedSeasonYear: number;
  completedFullSeason: boolean;
  stoppedEarly: boolean;
  stoppedAtWeek: number;
  weeksSimulated: number;
  blockerReason: string | null;
  blockerItem: GuidedInboxItem | null;
  autoRulingsAppliedCount: number;
  racesRun: number;
  netTreasuryDeltaUsd: number;
  totalHandleUsd: number;
  newTrackRecords: SimNewTrackRecordSummary[];
  tripleCrownWinners: { horseId: string; horseName: string; circuit: 'DIRT' | 'TURF' }[];
  worldCupChampion: RegionalCupStanding | null;
  seasonReportCard: SeasonReportCard | null;
  endOfSeasonReport: EndOfSeasonReport | null;
  updatedPatch: SeasonSimStatePatch;
}

export interface CrownJumpTarget {
  raceId: string;
  name: string;
  week: number;
  racecourseId: string;
  racecourseName: string;
  grade: ScheduledRace['grade'];
  discipline: ScheduledRace['discipline'];
  distanceFurlongs: number;
  purse: number;
  isTripleCrownLeg: boolean;
  isFallbackG1: boolean;
}

export interface CrownJumpWinnerDigest {
  raceId: string;
  raceName: string;
  week: number;
  racecourseName: string;
  winnerHorseName: string;
  grade: ScheduledRace['grade'];
}

export interface CrownJumpResult {
  mode: SeasonSimMode;
  simulatedSeasonYear: number;
  targetRace: CrownJumpTarget | null;
  noUpcomingCrownFound: boolean;
  stoppedEarly: boolean;
  stoppedAtWeek: number;
  weeksAdvanced: number;
  blockerReason: string | null;
  blockerItem: GuidedInboxItem | null;
  autoRulingsAppliedCount: number;
  racesRun: number;
  tracksVisited: string[];
  winners: CrownJumpWinnerDigest[];
  netTreasuryDeltaUsd: number;
  totalHandleUsd: number;
  newTrackRecords: SimNewTrackRecordSummary[];
  maintenanceCompletedCount: number;
  updatedPatch: SeasonSimStatePatch & { maintenanceLog: TrackMaintenanceEntry[] };
}

/**
 * Finds the next upcoming Triple Crown leg strictly after currentWeek
 * (falling back to the next G1 championship race if all Triple Crown legs
 * later in the current year have finished).
 */
export function findNextCrownRace(
  schedule: ScheduledRace[],
  currentWeek: number,
  racecourses: Racecourse[]
): CrownJumpTarget | null {
  const courseMap = new Map(racecourses.map((c) => [c.id, c]));
  const futureUnrun = schedule
    .filter((r) => r.results.length === 0 && r.week > currentWeek)
    .sort((a, b) => a.week - b.week || b.purse - a.purse);

  const nextTripleCrown = futureUnrun.find((r) => r.isTripleCrownLeg);
  const chosen = nextTripleCrown ?? futureUnrun.find((r) => r.grade === 'G1') ?? null;
  if (!chosen) return null;

  const course = courseMap.get(chosen.racecourseId);
  return {
    raceId: chosen.id,
    name: chosen.name,
    week: chosen.week,
    racecourseId: chosen.racecourseId,
    racecourseName: course?.name ?? chosen.racecourseId,
    grade: chosen.grade,
    discipline: chosen.discipline,
    distanceFurlongs: chosen.distanceFurlongs,
    purse: chosen.purse,
    isTripleCrownLeg: chosen.isTripleCrownLeg,
    isFallbackG1: !chosen.isTripleCrownLeg,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function applyConservativeAutoRulings(params: {
  vetRecords: VetInspectionRecord[];
  oddsAlerts: OddsDriftAlert[];
  protestCases: ProtestHearingCase[];
  dopingSamples: AntiDopingSample[];
  laborGuilds: LaborGuildState[];
  racecourses: Racecourse[];
}): {
  appliedCount: number;
  vetRecords: VetInspectionRecord[];
  oddsAlerts: OddsDriftAlert[];
  protestCases: ProtestHearingCase[];
  dopingSamples: AntiDopingSample[];
  laborGuilds: LaborGuildState[];
  racecourses: Racecourse[];
} {
  let appliedCount = 0;

  const vetRecords = params.vetRecords.map((rec) => {
    if (rec.status === 'MANDATORY_SCRATCH' && rec.appealFiled) {
      appliedCount += 1;
      return { ...rec, appealFiled: false };
    }
    return rec;
  });

  const oddsAlerts = params.oddsAlerts.map((alert) => {
    if (alert.status === 'OPEN' && alert.severity === 'CRITICAL') {
      appliedCount += 1;
      return { ...alert, status: 'CLEARED' as const };
    }
    return alert;
  });

  const protestCases = params.protestCases.map((pc) => {
    if (pc.ruling === 'OPEN') {
      appliedCount += 1;
      return { ...pc, ruling: 'STANDS' as const, consistencyFlag: 'ALIGNED' as const };
    }
    return pc;
  });

  const dopingSamples = params.dopingSamples.map((s) => {
    if (s.aSampleResult === 'ADVERSE_ANALYTICAL' && s.bSampleStatus === 'PENDING_SPLIT') {
      appliedCount += 1;
      return { ...s, bSampleStatus: 'CONFIRMED_POSITIVE' as const, provisionalSuspensionActive: true };
    }
    if (s.aSampleResult === 'ADVERSE_ANALYTICAL' && s.bSampleStatus === 'NOT_REQUESTED') {
      appliedCount += 1;
      return { ...s, bSampleStatus: 'CLEARED_NEGATIVE' as const, provisionalSuspensionActive: false };
    }
    return s;
  });

  const laborGuilds = params.laborGuilds.map((g) => {
    if (g.status === 'ACTIVE_STOPPAGE' || g.status === 'STRIKE_NOTICE') {
      appliedCount += 1;
      return {
        ...g,
        status: 'HARMONY' as const,
        strikeRiskPct: Math.min(20, g.strikeRiskPct),
        morale: Math.max(68, g.morale),
      };
    }
    return g;
  });

  const racecourses = params.racecourses.map((c) => {
    if (c.telemetry.penetrometerReading >= 4.6) {
      appliedCount += 1;
      return {
        ...c,
        currentGoing: 'GOOD' as const,
        telemetry: {
          ...c.telemetry,
          penetrometerReading: 3.6,
          moisturePercent: Math.min(24, c.telemetry.moisturePercent),
        },
      };
    }
    return c;
  });

  return {
    appliedCount,
    vetRecords,
    oddsAlerts,
    protestCases,
    dopingSamples,
    laborGuilds,
    racecourses,
  };
}

function advanceWeatherFrontsOneWeek(
  fronts: RegionalWeatherFront[],
  racecourses: Racecourse[],
  currentWeek: number
): { weatherFronts: RegionalWeatherFront[]; racecourses: Racecourse[] } {
  const nextCourses = racecourses.map((course) => {
    const activeFront = fronts.find(
      (f) =>
        currentWeek >= f.startWeek &&
        currentWeek < f.startWeek + f.durationWeeks &&
        (f.affectedRacecourseIds.includes(course.id) || f.region === course.homeRegion)
    );
    if (!activeFront) {
      return course;
    }
    const moistureBump =
      activeFront.intensity === 'CYCLONE_DELUGE'
        ? 4
        : activeFront.intensity === 'HEAVY_FRONT'
          ? 2
          : 1;
    const nextMoisture = clamp(course.telemetry.moisturePercent + moistureBump, 8, 35);
    const nextGoing =
      activeFront.intensity === 'CYCLONE_DELUGE'
        ? course.surface === 'TURF'
          ? 'HEAVY'
          : 'SLOPPY'
        : activeFront.intensity === 'HEAVY_FRONT'
          ? course.surface === 'TURF'
            ? 'SOFT'
            : 'MUDDY'
          : course.currentGoing;
    return {
      ...course,
      currentGoing: nextGoing,
      telemetry: {
        ...course.telemetry,
        moisturePercent: nextMoisture,
        penetrometerReading:
          course.surface === 'TURF'
            ? clamp(Math.round((course.telemetry.penetrometerReading + 0.1) * 10) / 10, 2.0, 5.2)
            : course.telemetry.penetrometerReading,
      },
    };
  });

  return { weatherFronts: fronts, racecourses: nextCourses };
}

function updateHorseFromRaceResult(
  horse: Horse,
  placedPosition: number,
  purseEarned: number
): Horse {
  const cleanTokens = horse.formString
    .split('-')
    .filter((tok) => tok && tok !== '0');
  const nextFormTokens = [String(placedPosition), ...cleanTokens].slice(0, 5);
  while (nextFormTokens.length < 5) nextFormTokens.push('0');
  return {
    ...horse,
    careerStarts: horse.careerStarts + 1,
    wins: horse.wins + (placedPosition === 1 ? 1 : 0),
    places: horse.places + (placedPosition === 2 ? 1 : 0),
    shows: horse.shows + (placedPosition === 3 ? 1 : 0),
    earnings: horse.earnings + Math.max(0, Math.round(purseEarned)),
    formString: nextFormTokens.join('-'),
  };
}

/**
 * Simulates the remaining weeks of the active season synchronously from
 * state.currentWeek through Week 48 + end-of-season rollover into seasonYear + 1.
 */
export function simulateRemainingSeason(
  state: CommissionerState,
  options: SeasonSimOptions
): SeasonSimResult {
  const mode = options.mode;
  const maxWeeks = Math.max(1, Math.min(48, options.maxWeeks ?? 48));
  const startTreasury = state.treasury;
  const simulatedSeasonYear = state.seasonYear;

  let currentWeek = Math.max(1, Math.min(48, state.currentWeek));
  let treasury = state.treasury;
  let publicTrust = state.publicTrust;
  let horseWelfareRating = state.horseWelfareRating;
  let horses = state.horses.map((h) => ({ ...h, stats: { ...h.stats } }));
  let racecourses = state.racecourses.map((c) => ({ ...c, telemetry: { ...c.telemetry } }));
  let schedule = state.schedule.map((r) => ({ ...r, results: [...r.results] }));
  let financialHistory = [...state.financialHistory];
  let lastFinancialReport: WeeklyFinancialReport | null = state.lastFinancialReport;
  let executiveHistory = [...state.executiveHistory];
  let worldCupStandings = state.worldCupStandings.map((s) => ({
    ...s,
    divisionPoints: { ...s.divisionPoints },
  }));
  let trackRecords = [...state.trackRecords];
  let vetRecords = [...state.vetRecords];
  let oddsAlerts = [...state.oddsAlerts];
  let protestCases = [...state.protestCases];
  let dopingSamples = [...state.dopingSamples];
  let laborGuilds = [...state.laborGuilds];
  let weatherFronts = [...state.weatherFronts];

  let racesRun = 0;
  let totalHandleUsd = 0;
  let weeksSimulated = 0;
  let autoRulingsAppliedCount = 0;
  const newTrackRecords: SimNewTrackRecordSummary[] = [];

  let stoppedEarly = false;
  let blockerReason: string | null = null;
  let blockerItem: GuidedInboxItem | null = null;

  for (let iter = 0; iter < maxWeeks && currentWeek <= 48; iter++) {
    // 1. Check active weekly inbox for critical blockers.
    const inboxSummary = buildGuidedInboxSummary({
      seasonYear: simulatedSeasonYear,
      currentWeek,
      horses,
      racecourses,
      schedule,
      vetRecords,
      protestCases,
      dopingSamples,
      integrityCases: state.integrityCases,
      oddsAlerts,
      weatherFronts,
      laborGuilds,
      licenseRequests: state.licenseRequests,
      postTimeSlots: state.postTimeSlots,
      pressSessions: state.pressSessions,
      renewalTalks: state.renewalTalks,
      summitResolutions: state.summitResolutions,
      deferredInboxIdsByWeek: state.deferredInboxIdsByWeek,
    });

    const criticalBlockers = inboxSummary.activeItems.filter(isCriticalBlockerItem);
    if (criticalBlockers.length > 0) {
      if (mode === 'STOP_ON_CRITICAL_BLOCKER') {
        stoppedEarly = true;
        blockerItem = criticalBlockers[0];
        blockerReason = `${criticalBlockers[0].title}: ${criticalBlockers[0].summary}`;
        break;
      }
      const ruled = applyConservativeAutoRulings({
        vetRecords,
        oddsAlerts,
        protestCases,
        dopingSamples,
        laborGuilds,
        racecourses,
      });
      autoRulingsAppliedCount += ruled.appliedCount;
      vetRecords = ruled.vetRecords;
      oddsAlerts = ruled.oddsAlerts;
      protestCases = ruled.protestCases;
      dopingSamples = ruled.dopingSamples;
      laborGuilds = ruled.laborGuilds;
      racecourses = ruled.racecourses;
    }

    // 2. Simulate all unrun races scheduled for this week.
    const courseMap = new Map(racecourses.map((c) => [c.id, c]));
    const weekRaces = schedule.filter((r) => r.week === currentWeek);
    const updatedWeekRaces: ScheduledRace[] = [];

    for (const race of weekRaces) {
      if (race.results.length > 0 || race.entries.length === 0) {
        updatedWeekRaces.push(race);
        continue;
      }
      const course = courseMap.get(race.racecourseId) ?? racecourses[0];
      if (!course) {
        updatedWeekRaces.push(race);
        continue;
      }

      // Apply active surface switch order if present for this race or course & week.
      const activeSwitch = state.surfaceSwitches.find(
        (sw) =>
          sw.raceId === race.id ||
          (sw.racecourseId === course.id && sw.week === currentWeek)
      );
      const effectiveCourse: Racecourse = activeSwitch
        ? { ...course, surface: activeSwitch.switchedSurface }
        : course;

      const simOut = simulateRace({
        race,
        racecourse: effectiveCourse,
        horses,
        humans: state.humans,
        seasonYear: simulatedSeasonYear,
        waiverHorseIds: state.waiverHorseIds,
        vetRecords,
        wageringCaps: state.wageringCaps,
        trackRecords,
        prepSeries: state.prepSeries,
        apprentices: state.apprentices,
        capitalProjects: state.capitalProjects,
        precedentLog: state.precedentLog,
        licenseRequests: state.licenseRequests,
        dopingSamples,
        laborGuilds,
        shipments: state.shipments,
      });

      racesRun += 1;
      const updatedRace: ScheduledRace = {
        ...race,
        results: simOut.results,
        inquiryTriggered: simOut.inquiryTriggered,
      };
      updatedWeekRaces.push(updatedRace);

      // Persist results back into schedule immediately.
      const idx = schedule.findIndex((sr) => sr.id === race.id);
      if (idx >= 0) {
        schedule[idx] = updatedRace;
      }

      // Update horse stats/earnings/form.
      const resultByHorse = new Map(simOut.results.map((res) => [res.horseId, res]));
      horses = horses.map((h) => {
        const res = resultByHorse.get(h.id);
        return res ? updateHorseFromRaceResult(h, res.placedPosition, res.purseEarned) : h;
      });

      // Track record update.
      if (simOut.trackRecordResult?.broken) {
        const winnerResult = simOut.results.find((r) => r.placedPosition === 1);
        const winnerHorse = horses.find((h) => h.id === winnerResult?.horseId);
        const newEntry = simOut.trackRecordResult.newRecord;
        if (newEntry) {
          trackRecords = [
            newEntry,
            ...trackRecords.filter(
              (tr) =>
                !(
                  tr.racecourseId === newEntry.racecourseId &&
                  tr.discipline === newEntry.discipline &&
                  tr.surface === newEntry.surface &&
                  Math.abs(tr.distanceFurlongs - newEntry.distanceFurlongs) < 0.05
                )
            ),
          ];
        }
        newTrackRecords.push({
          raceId: race.id,
          raceName: race.name,
          racecourseId: effectiveCourse.id,
          racecourseName: effectiveCourse.name,
          horseName: winnerHorse?.name ?? 'Champion Runner',
          discipline: race.discipline,
          distanceFurlongs: race.distanceFurlongs,
          timeSeconds: simOut.totalTimeSeconds,
        });
      }

      // World Cup standings points.
      const wcAwards =
        simOut.worldCupAwards.length > 0
          ? simOut.worldCupAwards
          : computeWorldCupAwardsForRace({
              race: updatedRace,
              racecourse: effectiveCourse,
              results: simOut.results,
              horses,
              shipments: state.shipments,
            });
      worldCupStandings = applyWorldCupPointAwards(worldCupStandings, wcAwards);
    }

    // 3. Weekly economy report.
    const report = calculateWeeklyFinancialReport({
      seasonYear: simulatedSeasonYear,
      week: currentWeek,
      weekRaces: updatedWeekRaces,
      racecourses,
      horses,
      humans: state.humans,
      activeDisciplines: state.activeDisciplines,
      publicTrust,
      horseWelfareRating,
      customBaseTakeoutRate: state.takeoutRateOverride,
      wageringCaps: state.wageringCaps,
      broadcastPartners: state.broadcastPartners,
      postTimeSlots: state.postTimeSlots,
      rulebookPolicies: state.rulebookPolicies,
      capitalProjects: state.capitalProjects,
      aftercareEndowment: state.aftercareEndowment,
      exoticPools: state.exoticPools,
      venueHospitality: state.venueHospitality,
      marqueeSponsors: state.marqueeSponsors,
      weatherFronts,
      fixedOddsOperators: state.fixedOddsOperators,
      namingAssets: state.namingAssets,
    });

    treasury = Math.round(treasury + report.netCashflow);
    totalHandleUsd += Math.round(report.totalHandle);
    lastFinancialReport = report;
    financialHistory = [report, ...financialHistory].slice(0, 96);

    // Subtle trust/welfare drift reflecting clean governance.
    publicTrust = clamp(publicTrust + (racesRun > 0 ? 0.08 : 0), 15, 100);
    horseWelfareRating = clamp(horseWelfareRating + 0.05, 15, 100);

    // 4. Append weekly executive snapshot for KPI trend charts.
    const snapshot: WeeklyExecutiveSnapshot = {
      seasonYear: simulatedSeasonYear,
      week: currentWeek,
      label: formatExecutiveWeekLabel(simulatedSeasonYear, currentWeek),
      treasuryUsd: treasury,
      pariMutuelHandleUsd: Math.round(report.totalHandle),
      fixedOddsTurnoverUsd:
        report.toteBookieSnapshot?.fixedOddsTurnoverUsd ?? Math.round(report.totalHandle * 0.2),
      publicTrust: Math.round(publicTrust),
      horseWelfareRating: Math.round(horseWelfareRating),
      boardConfidence: clamp(
        Math.round((publicTrust + horseWelfareRating) / 2 + state.boardConfidenceOffset),
        0,
        100
      ),
    };
    executiveHistory = appendExecutiveSnapshot(executiveHistory, snapshot);

    // 5. Advance weather fronts slightly.
    const weatherStep = advanceWeatherFrontsOneWeek(weatherFronts, racecourses, currentWeek);
    weatherFronts = weatherStep.weatherFronts;
    racecourses = weatherStep.racecourses;

    weeksSimulated += 1;
    currentWeek += 1;
  }

  // Recompute prep standings once after all simulated races.
  const prepStandings = recomputePrepStandings(
    state.prepSeries,
    schedule,
    horses,
    racecourses
  );

  // If stopped early on a critical blocker, persist progress at that exact week.
  if (stoppedEarly) {
    return {
      mode,
      simulatedSeasonYear,
      completedFullSeason: false,
      stoppedEarly: true,
      stoppedAtWeek: currentWeek,
      weeksSimulated,
      blockerReason,
      blockerItem,
      autoRulingsAppliedCount,
      racesRun,
      netTreasuryDeltaUsd: treasury - startTreasury,
      totalHandleUsd,
      newTrackRecords,
      tripleCrownWinners: [],
      worldCupChampion: worldCupStandings[0] ?? null,
      seasonReportCard: null,
      endOfSeasonReport: null,
      updatedPatch: {
        seasonYear: simulatedSeasonYear,
        currentWeek,
        treasury,
        publicTrust: Math.round(publicTrust),
        horseWelfareRating: Math.round(horseWelfareRating),
        horses,
        racecourses,
        schedule,
        financialHistory,
        lastFinancialReport,
        executiveHistory,
        prepStandings,
        worldCupStandings,
        trackRecords,
        tripleCrownLedger: state.tripleCrownLedger,
        seasonReports: state.seasonReports,
        hallOfFame: state.hallOfFame,
        auctionLots: state.auctionLots,
        aftercarePlacements: state.aftercarePlacements,
        sanctuaries: state.sanctuaries,
        aftercareEndowment: state.aftercareEndowment,
        renewalTalks: state.renewalTalks,
        vetRecords,
        oddsAlerts,
        protestCases,
        dopingSamples,
        laborGuilds,
        weatherFronts,
      },
    };
  }

  // Full season finished through Week 48 -> End-of-season rollover into seasonYear + 1.
  const endReport = processEndOfSeason({
    seasonYear: simulatedSeasonYear,
    horses,
    humans: state.humans,
    schedule,
    existingHallOfFame: state.hallOfFame,
    activeDisciplines: state.activeDisciplines,
    seed: simulatedSeasonYear * 997 + racesRun * 13,
    broadcastPartners: state.broadcastPartners,
    integrityCases: state.integrityCases,
    postTimeSlots: state.postTimeSlots,
    racecourses,
    tripleCrownLedger: state.tripleCrownLedger,
    vetRecords,
    sanctuaries: state.sanctuaries,
    aftercareEndowment: state.aftercareEndowment,
    existingAftercarePlacements: state.aftercarePlacements,
  });

  const nextTripleCrownLedger = [
    ...endReport.newTripleCrownEntries,
    ...state.tripleCrownLedger,
  ];

  const reportCard = generateSeasonReportCard({
    seasonYear: simulatedSeasonYear,
    publicTrust: Math.round(publicTrust),
    horseWelfareRating: Math.round(horseWelfareRating),
    integrityCases: state.integrityCases,
    oddsAlerts,
    vetRecords,
    financialHistory,
    broadcastPartners: state.broadcastPartners,
    postTimeSlots: state.postTimeSlots,
    trackRecords,
    tripleCrownLedger: nextTripleCrownLedger,
    syndicates: state.syndicates,
    rulebookPolicies: state.rulebookPolicies,
    priorReportCard: state.seasonReports[0] ?? null,
    aftercarePlacements: endReport.aftercarePlacements,
    sanctuaries: endReport.updatedSanctuaries,
    reciprocityTreaties: state.reciprocityTreaties,
    licenseRequests: state.licenseRequests,
    fixedOddsOperators: state.fixedOddsOperators,
    summitResolutions: state.summitResolutions,
    pressBoardConfidenceDelta: state.boardConfidenceOffset,
  });

  const worldCupChampion =
    [...worldCupStandings].sort((a, b) => a.cupRank - b.cupRank || b.totalPoints - a.totalPoints)[0] ??
    null;

  // Reset schedule results cleanly for the newly rolled seasonYear + 1.
  const rolledSchedule: ScheduledRace[] = schedule.map((r) => ({
    ...r,
    results: [],
    inquiryTriggered: false,
  }));

  const nextSeasonReports = [
    reportCard,
    ...state.seasonReports.filter((rc) => rc.seasonYear !== simulatedSeasonYear),
  ];

  const nextHallOfFame = [...endReport.newInductions, ...state.hallOfFame];
  const nextAuctionLots = [...endReport.auctionCatalog, ...state.auctionLots].slice(0, 64);
  const nextRenewalTalks =
    endReport.renewalTalks.length > 0 ? endReport.renewalTalks : state.renewalTalks;

  const updatedPatch: SeasonSimStatePatch = {
    seasonYear: endReport.newSeasonYear,
    currentWeek: 1,
    treasury,
    publicTrust: Math.round(publicTrust),
    horseWelfareRating: Math.round(horseWelfareRating),
    horses: endReport.horses,
    racecourses,
    schedule: rolledSchedule,
    financialHistory,
    lastFinancialReport,
    executiveHistory,
    prepStandings,
    worldCupStandings,
    trackRecords,
    tripleCrownLedger: nextTripleCrownLedger,
    seasonReports: nextSeasonReports,
    hallOfFame: nextHallOfFame,
    auctionLots: nextAuctionLots,
    aftercarePlacements: endReport.aftercarePlacements,
    sanctuaries: endReport.updatedSanctuaries,
    aftercareEndowment: endReport.updatedAftercareEndowment,
    renewalTalks: nextRenewalTalks,
    vetRecords,
    oddsAlerts,
    protestCases,
    dopingSamples,
    laborGuilds,
    weatherFronts,
  };

  return {
    mode,
    simulatedSeasonYear,
    completedFullSeason: true,
    stoppedEarly: false,
    stoppedAtWeek: 48,
    weeksSimulated,
    blockerReason: null,
    blockerItem: null,
    autoRulingsAppliedCount,
    racesRun,
    netTreasuryDeltaUsd: treasury - startTreasury,
    totalHandleUsd,
    newTrackRecords,
    tripleCrownWinners: endReport.tripleCrownWinners,
    worldCupChampion,
    seasonReportCard: reportCard,
    endOfSeasonReport: endReport,
    updatedPatch,
  };
}

/**
 * Simulates week-by-week from state.currentWeek up to the morning of the next
 * upcoming Triple Crown leg (or G1 championship fallback) strictly after the
 * current week, stopping cleanly before that target card runs so the Commissioner
 * can inspect the field, odds, track telemetry, and watch the race live.
 */
export function simulateToNextCrownRace(
  state: CommissionerState,
  options: SeasonSimOptions
): CrownJumpResult {
  const mode = options.mode;
  const startTreasury = state.treasury;
  const simulatedSeasonYear = state.seasonYear;
  const startWeek = Math.max(1, Math.min(48, state.currentWeek));

  const targetRace = findNextCrownRace(state.schedule, startWeek, state.racecourses);

  let currentWeek = startWeek;
  let treasury = state.treasury;
  let publicTrust = state.publicTrust;
  let horseWelfareRating = state.horseWelfareRating;
  let horses = state.horses.map((h) => ({ ...h, stats: { ...h.stats } }));
  let racecourses = state.racecourses.map((c) => ({ ...c, telemetry: { ...c.telemetry } }));
  let schedule = state.schedule.map((r) => ({ ...r, results: [...r.results] }));
  let maintenanceLog = [...(state.maintenanceLog ?? [])];
  let financialHistory = [...state.financialHistory];
  let lastFinancialReport: WeeklyFinancialReport | null = state.lastFinancialReport;
  let executiveHistory = [...state.executiveHistory];
  let worldCupStandings = state.worldCupStandings.map((s) => ({
    ...s,
    divisionPoints: { ...s.divisionPoints },
  }));
  let trackRecords = [...state.trackRecords];
  let vetRecords = [...state.vetRecords];
  let oddsAlerts = [...state.oddsAlerts];
  let protestCases = [...state.protestCases];
  let dopingSamples = [...state.dopingSamples];
  let laborGuilds = [...state.laborGuilds];
  let weatherFronts = [...state.weatherFronts];

  if (!targetRace) {
    const prepStandings = recomputePrepStandings(
      state.prepSeries,
      schedule,
      horses,
      racecourses
    );
    return {
      mode,
      simulatedSeasonYear,
      targetRace: null,
      noUpcomingCrownFound: true,
      stoppedEarly: false,
      stoppedAtWeek: currentWeek,
      weeksAdvanced: 0,
      blockerReason: null,
      blockerItem: null,
      autoRulingsAppliedCount: 0,
      racesRun: 0,
      tracksVisited: [],
      winners: [],
      netTreasuryDeltaUsd: 0,
      totalHandleUsd: 0,
      newTrackRecords: [],
      maintenanceCompletedCount: 0,
      updatedPatch: {
        seasonYear: simulatedSeasonYear,
        currentWeek,
        treasury,
        publicTrust: Math.round(publicTrust),
        horseWelfareRating: Math.round(horseWelfareRating),
        horses,
        racecourses,
        schedule,
        maintenanceLog,
        financialHistory,
        lastFinancialReport,
        executiveHistory,
        prepStandings,
        worldCupStandings,
        trackRecords,
        tripleCrownLedger: state.tripleCrownLedger,
        seasonReports: state.seasonReports,
        hallOfFame: state.hallOfFame,
        auctionLots: state.auctionLots,
        aftercarePlacements: state.aftercarePlacements,
        sanctuaries: state.sanctuaries,
        aftercareEndowment: state.aftercareEndowment,
        renewalTalks: state.renewalTalks,
        vetRecords,
        oddsAlerts,
        protestCases,
        dopingSamples,
        laborGuilds,
        weatherFronts,
      },
    };
  }

  let racesRun = 0;
  let totalHandleUsd = 0;
  let weeksAdvanced = 0;
  let autoRulingsAppliedCount = 0;
  let maintenanceCompletedCount = 0;
  const visitedSet = new Set<string>();
  const winners: CrownJumpWinnerDigest[] = [];
  const newTrackRecords: SimNewTrackRecordSummary[] = [];

  let stoppedEarly = false;
  let blockerReason: string | null = null;
  let blockerItem: GuidedInboxItem | null = null;

  const stopBeforeWeek = targetRace.week;
  const maxAllowed = Math.max(1, Math.min(48, options.maxWeeks ?? 48));

  for (let iter = 0; iter < maxAllowed && currentWeek < stopBeforeWeek && currentWeek <= 48; iter++) {
    // 1. Check active weekly inbox for critical blockers.
    const inboxSummary = buildGuidedInboxSummary({
      seasonYear: simulatedSeasonYear,
      currentWeek,
      horses,
      racecourses,
      schedule,
      vetRecords,
      protestCases,
      dopingSamples,
      integrityCases: state.integrityCases,
      oddsAlerts,
      weatherFronts,
      laborGuilds,
      licenseRequests: state.licenseRequests,
      postTimeSlots: state.postTimeSlots,
      pressSessions: state.pressSessions,
      renewalTalks: state.renewalTalks,
      summitResolutions: state.summitResolutions,
      deferredInboxIdsByWeek: state.deferredInboxIdsByWeek,
    });

    const criticalBlockers = inboxSummary.activeItems.filter(isCriticalBlockerItem);
    if (criticalBlockers.length > 0) {
      if (mode === 'STOP_ON_CRITICAL_BLOCKER') {
        stoppedEarly = true;
        blockerItem = criticalBlockers[0];
        blockerReason = `${criticalBlockers[0].title}: ${criticalBlockers[0].summary}`;
        break;
      }
      const ruled = applyConservativeAutoRulings({
        vetRecords,
        oddsAlerts,
        protestCases,
        dopingSamples,
        laborGuilds,
        racecourses,
      });
      autoRulingsAppliedCount += ruled.appliedCount;
      vetRecords = ruled.vetRecords;
      oddsAlerts = ruled.oddsAlerts;
      protestCases = ruled.protestCases;
      dopingSamples = ruled.dopingSamples;
      laborGuilds = ruled.laborGuilds;
      racecourses = ruled.racecourses;
    }

    // 2. Process due scheduled track maintenance tasks for the current week.
    const maintTick = processScheduledMaintenanceForWeek({
      seasonYear: simulatedSeasonYear,
      week: currentWeek,
      racecourses,
      maintenanceLog,
    });
    if (maintTick.executedEntries.length > 0) {
      racecourses = maintTick.racecourses;
      maintenanceLog = maintTick.maintenanceLog;
      treasury = Math.round(treasury - maintTick.totalCostUsd);
      horseWelfareRating = clamp(horseWelfareRating + maintTick.welfareDelta * 0.4, 15, 100);
      maintenanceCompletedCount += maintTick.executedEntries.length;
    }

    // 3. Simulate all unrun races scheduled for this week.
    const courseMap = new Map(racecourses.map((c) => [c.id, c]));
    const weekRaces = schedule.filter((r) => r.week === currentWeek);
    const updatedWeekRaces: ScheduledRace[] = [];

    for (const race of weekRaces) {
      if (race.results.length > 0 || race.entries.length === 0) {
        updatedWeekRaces.push(race);
        continue;
      }
      const course = courseMap.get(race.racecourseId) ?? racecourses[0];
      if (!course) {
        updatedWeekRaces.push(race);
        continue;
      }

      const activeSwitch = state.surfaceSwitches.find(
        (sw) =>
          sw.raceId === race.id ||
          (sw.racecourseId === course.id && sw.week === currentWeek)
      );
      const effectiveCourse: Racecourse = activeSwitch
        ? { ...course, surface: activeSwitch.switchedSurface }
        : course;

      const simOut = simulateRace({
        race,
        racecourse: effectiveCourse,
        horses,
        humans: state.humans,
        seasonYear: simulatedSeasonYear,
        waiverHorseIds: state.waiverHorseIds,
        vetRecords,
        wageringCaps: state.wageringCaps,
        trackRecords,
        prepSeries: state.prepSeries,
        apprentices: state.apprentices,
        capitalProjects: state.capitalProjects,
        precedentLog: state.precedentLog,
        licenseRequests: state.licenseRequests,
        dopingSamples,
        laborGuilds,
        shipments: state.shipments,
      });

      racesRun += 1;
      visitedSet.add(effectiveCourse.name);

      const updatedRace: ScheduledRace = {
        ...race,
        results: simOut.results,
        inquiryTriggered: simOut.inquiryTriggered,
      };
      updatedWeekRaces.push(updatedRace);

      const idx = schedule.findIndex((sr) => sr.id === race.id);
      if (idx >= 0) {
        schedule[idx] = updatedRace;
      }

      const resultByHorse = new Map(simOut.results.map((res) => [res.horseId, res]));
      horses = horses.map((h) => {
        const res = resultByHorse.get(h.id);
        return res ? updateHorseFromRaceResult(h, res.placedPosition, res.purseEarned) : h;
      });

      const winnerResult = simOut.results.find((r) => r.placedPosition === 1);
      const winnerHorse = horses.find((h) => h.id === winnerResult?.horseId);
      winners.push({
        raceId: race.id,
        raceName: race.name,
        week: currentWeek,
        racecourseName: effectiveCourse.name,
        winnerHorseName: winnerHorse?.name ?? 'Champion Runner',
        grade: race.grade,
      });

      if (simOut.trackRecordResult?.broken) {
        const newEntry = simOut.trackRecordResult.newRecord;
        if (newEntry) {
          trackRecords = [
            newEntry,
            ...trackRecords.filter(
              (tr) =>
                !(
                  tr.racecourseId === newEntry.racecourseId &&
                  tr.discipline === newEntry.discipline &&
                  tr.surface === newEntry.surface &&
                  Math.abs(tr.distanceFurlongs - newEntry.distanceFurlongs) < 0.05
                )
            ),
          ];
        }
        newTrackRecords.push({
          raceId: race.id,
          raceName: race.name,
          racecourseId: effectiveCourse.id,
          racecourseName: effectiveCourse.name,
          horseName: winnerHorse?.name ?? 'Champion Runner',
          discipline: race.discipline,
          distanceFurlongs: race.distanceFurlongs,
          timeSeconds: simOut.totalTimeSeconds,
        });
      }

      const wcAwards =
        simOut.worldCupAwards.length > 0
          ? simOut.worldCupAwards
          : computeWorldCupAwardsForRace({
              race: updatedRace,
              racecourse: effectiveCourse,
              results: simOut.results,
              horses,
              shipments: state.shipments,
            });
      worldCupStandings = applyWorldCupPointAwards(worldCupStandings, wcAwards);
    }

    // 4. Weekly economy report.
    const report = calculateWeeklyFinancialReport({
      seasonYear: simulatedSeasonYear,
      week: currentWeek,
      weekRaces: updatedWeekRaces,
      racecourses,
      horses,
      humans: state.humans,
      activeDisciplines: state.activeDisciplines,
      publicTrust,
      horseWelfareRating,
      customBaseTakeoutRate: state.takeoutRateOverride,
      wageringCaps: state.wageringCaps,
      broadcastPartners: state.broadcastPartners,
      postTimeSlots: state.postTimeSlots,
      rulebookPolicies: state.rulebookPolicies,
      capitalProjects: state.capitalProjects,
      aftercareEndowment: state.aftercareEndowment,
      exoticPools: state.exoticPools,
      venueHospitality: state.venueHospitality,
      marqueeSponsors: state.marqueeSponsors,
      weatherFronts,
      fixedOddsOperators: state.fixedOddsOperators,
      namingAssets: state.namingAssets,
    });

    treasury = Math.round(treasury + report.netCashflow);
    totalHandleUsd += Math.round(report.totalHandle);
    lastFinancialReport = report;
    financialHistory = [report, ...financialHistory].slice(0, 96);

    publicTrust = clamp(publicTrust + (weekRaces.length > 0 ? 0.08 : 0), 15, 100);
    horseWelfareRating = clamp(horseWelfareRating + 0.05, 15, 100);

    const snapshot: WeeklyExecutiveSnapshot = {
      seasonYear: simulatedSeasonYear,
      week: currentWeek,
      label: formatExecutiveWeekLabel(simulatedSeasonYear, currentWeek),
      treasuryUsd: treasury,
      pariMutuelHandleUsd: Math.round(report.totalHandle),
      fixedOddsTurnoverUsd:
        report.toteBookieSnapshot?.fixedOddsTurnoverUsd ?? Math.round(report.totalHandle * 0.2),
      publicTrust: Math.round(publicTrust),
      horseWelfareRating: Math.round(horseWelfareRating),
      boardConfidence: clamp(
        Math.round((publicTrust + horseWelfareRating) / 2 + state.boardConfidenceOffset),
        0,
        100
      ),
    };
    executiveHistory = appendExecutiveSnapshot(executiveHistory, snapshot);

    const weatherStep = advanceWeatherFrontsOneWeek(weatherFronts, racecourses, currentWeek);
    weatherFronts = weatherStep.weatherFronts;
    racecourses = weatherStep.racecourses;

    weeksAdvanced += 1;
    currentWeek += 1;
  }

  const prepStandings = recomputePrepStandings(
    state.prepSeries,
    schedule,
    horses,
    racecourses
  );

  return {
    mode,
    simulatedSeasonYear,
    targetRace,
    noUpcomingCrownFound: false,
    stoppedEarly,
    stoppedAtWeek: currentWeek,
    weeksAdvanced,
    blockerReason,
    blockerItem,
    autoRulingsAppliedCount,
    racesRun,
    tracksVisited: [...visitedSet],
    winners,
    netTreasuryDeltaUsd: treasury - startTreasury,
    totalHandleUsd,
    newTrackRecords,
    maintenanceCompletedCount,
    updatedPatch: {
      seasonYear: simulatedSeasonYear,
      currentWeek,
      treasury,
      publicTrust: Math.round(publicTrust),
      horseWelfareRating: Math.round(horseWelfareRating),
      horses,
      racecourses,
      schedule,
      maintenanceLog,
      financialHistory,
      lastFinancialReport,
      executiveHistory,
      prepStandings,
      worldCupStandings,
      trackRecords,
      tripleCrownLedger: state.tripleCrownLedger,
      seasonReports: state.seasonReports,
      hallOfFame: state.hallOfFame,
      auctionLots: state.auctionLots,
      aftercarePlacements: state.aftercarePlacements,
      sanctuaries: state.sanctuaries,
      aftercareEndowment: state.aftercareEndowment,
      renewalTalks: state.renewalTalks,
      vetRecords,
      oddsAlerts,
      protestCases,
      dopingSamples,
      laborGuilds,
      weatherFronts,
    },
  };
}
