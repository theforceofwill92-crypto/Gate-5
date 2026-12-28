/**
 * Turf & Track Commissioner — Apprentice Academy & Track Capital Works Engine
 * Pure TypeScript logic driving:
 *   1. Initial academy cohorts, seasonal graduate minting, automatic bug-allowance
 *      step-downs (10 lb -> 7 lb -> 5 lb -> Graduated Journeyman at 40 wins),
 *      veteran mentor skill growth, and restricted-race bug exclusions (G1 / Triple Crown).
 *   2. Racecourse capital upgrade specs, staged weekly construction draws,
 *      completion transitions, permanent telemetry/injury/maintenance modifiers,
 *      and evening floodlight slot unlocks to reduce daytime G1 clashes.
 */

import type {
  ApprenticeProfile,
  BugAllowanceTier,
  CapitalProjectStatus,
  CapitalProjectType,
  TrackCapitalProject,
} from '../types/academyAndCapital';
import type { TravelRegion } from '../types/expansion';
import type { PostTimeSlot } from '../types/integrityAndMedia';
import type {
  Discipline,
  HumanActor,
  Racecourse,
  RaceFinishResult,
  ScheduledRace,
} from '../types/racing';

export interface CapitalProjectSpec {
  projectType: CapitalProjectType;
  label: string;
  shortLabel: string;
  description: string;
  totalCostUsd: number;
  durationWeeks: number;
  maintenanceDeltaPct: number;
  injuryRiskDeltaPct: number;
  nightSlotUnlocked: boolean;
  welfareBonusOnComplete: number;
}

export interface CourseCapitalModifiers {
  hasSyntheticStrip: boolean;
  hasSubDrainage: boolean;
  hasFloodlights: boolean;
  hasSafetyRail: boolean;
  maintenanceMultiplier: number;
  injuryRiskMultiplier: number;
  nightSlotUnlocked: boolean;
}

export const BUG_TIER_LABELS: Record<BugAllowanceTier, string> = {
  TEN_LB_BUG: '10 lb Bug',
  SEVEN_LB_BUG: '7 lb Bug',
  FIVE_LB_BUG: '5 lb Bug',
  GRADUATED_JOURNEYMAN: 'Journeyman',
};

export const CAPITAL_STATUS_LABELS: Record<CapitalProjectStatus, string> = {
  PLANNED: 'Planned',
  UNDER_CONSTRUCTION: 'Under Construction',
  COMPLETED: 'Completed',
};

export const CAPITAL_PROJECT_SPECS: Record<CapitalProjectType, CapitalProjectSpec> = {
  SYNTHETIC_ALL_WEATHER_STRIP: {
    projectType: 'SYNTHETIC_ALL_WEATHER_STRIP',
    label: 'Synthetic All-Weather Strip',
    shortLabel: 'Synthetic Strip',
    description:
      'Stabilizes cushion depth and eliminates SLOPPY storm cancellations across all-weather fixtures.',
    totalCostUsd: 4_800_000,
    durationWeeks: 10,
    maintenanceDeltaPct: -0.14,
    injuryRiskDeltaPct: -0.18,
    nightSlotUnlocked: false,
    welfareBonusOnComplete: 2,
  },
  TURF_SUB_DRAINAGE: {
    projectType: 'TURF_SUB_DRAINAGE',
    label: 'Turf Sub-Drainage Matrix',
    shortLabel: 'Sub-Drainage',
    description:
      'Perforated rootzone drainage clamps extreme penetrometer spikes during heavy rain.',
    totalCostUsd: 2_600_000,
    durationWeeks: 7,
    maintenanceDeltaPct: -0.06,
    injuryRiskDeltaPct: -0.12,
    nightSlotUnlocked: false,
    welfareBonusOnComplete: 1,
  },
  FLOODLIGHT_NIGHT_RACING: {
    projectType: 'FLOODLIGHT_NIGHT_RACING',
    label: 'Floodlight Night-Racing Array',
    shortLabel: 'Floodlights',
    description:
      'Unlocks evening broadcast post-time slots (18:45–21:30) that eliminate daytime G1 clashes.',
    totalCostUsd: 3_400_000,
    durationWeeks: 8,
    maintenanceDeltaPct: 0.08,
    injuryRiskDeltaPct: 0,
    nightSlotUnlocked: true,
    welfareBonusOnComplete: 0,
  },
  SAFETY_RAIL_UPGRADE: {
    projectType: 'SAFETY_RAIL_UPGRADE',
    label: 'Flexible Safety Rail Upgrade',
    shortLabel: 'Safety Rail',
    description:
      'Shock-absorbing inner rails reduce mid-race injury scare risk and raise equine welfare.',
    totalCostUsd: 1_900_000,
    durationWeeks: 5,
    maintenanceDeltaPct: 0.03,
    injuryRiskDeltaPct: -0.35,
    nightSlotUnlocked: false,
    welfareBonusOnComplete: 3,
  },
};

const GRADUATE_FIRST_NAMES = [
  'Rowan', 'Tessa', 'Kieran', 'Sora', 'Dante', 'Maren',
  'Callum', 'Nadia', 'Bram', 'Haruka', 'Gideon', 'Paloma',
];

const GRADUATE_LAST_NAMES = [
  'Mercer', 'Sato', 'Delgado', 'Gallagher', 'Vance', 'Okoye',
  'Whitaker', 'Rios', 'Haddad', 'Lin', 'Boyle', 'Cardenas',
];

const ACADEMY_DISCIPLINES: Discipline[] = [
  'FLAT_TURF',
  'FLAT_DIRT',
  'STEEPLECHASE',
  'HARNESS',
  'QUARTER_HORSE',
];

const ACADEMY_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Derives bug-allowance tier and active weight claim (lbs) from career wins. */
export function resolveBugTierFromWins(careerWins: number): {
  bugTier: BugAllowanceTier;
  weightAllowanceLbs: 10 | 7 | 5 | 0;
} {
  const wins = Math.max(0, Math.floor(careerWins));
  if (wins >= 40) return { bugTier: 'GRADUATED_JOURNEYMAN', weightAllowanceLbs: 0 };
  if (wins >= 20) return { bugTier: 'FIVE_LB_BUG', weightAllowanceLbs: 5 };
  if (wins >= 5) return { bugTier: 'SEVEN_LB_BUG', weightAllowanceLbs: 7 };
  return { bugTier: 'TEN_LB_BUG', weightAllowanceLbs: 10 };
}

/** Seeds the opening Apprentice Academy class and creates matching HumanActor licensees. */
export function createStarterApprentices(
  existingHumans: HumanActor[],
  seasonYear: number
): { apprentices: ApprenticeProfile[]; addedActors: HumanActor[] } {
  const starterSpecs: Array<{
    id: string;
    actorId: string;
    name: string;
    discipline: Discipline;
    region: TravelRegion;
    wins: number;
    skill: number;
    points: number;
  }> = [
    {
      id: 'app_01',
      actorId: 'jck_app_01',
      name: 'Rowan Mercer',
      discipline: 'FLAT_TURF',
      region: 'EUROPE',
      wins: 3,
      skill: 70,
      points: 38,
    },
    {
      id: 'app_02',
      actorId: 'jck_app_02',
      name: 'Tessa Delgado',
      discipline: 'FLAT_DIRT',
      region: 'NORTH_AMERICA',
      wins: 11,
      skill: 74,
      points: 96,
    },
    {
      id: 'app_03',
      actorId: 'jck_app_03',
      name: 'Sora Sato',
      discipline: 'FLAT_TURF',
      region: 'JAPAN',
      wins: 24,
      skill: 78,
      points: 164,
    },
    {
      id: 'app_04',
      actorId: 'drv_app_04',
      name: 'Callum Boyle',
      discipline: 'HARNESS',
      region: 'AUSTRALIA',
      wins: 7,
      skill: 72,
      points: 62,
    },
    {
      id: 'app_05',
      actorId: 'jck_app_05',
      name: 'Nadia Haddad',
      discipline: 'STEEPLECHASE',
      region: 'EUROPE',
      wins: 2,
      skill: 68,
      points: 26,
    },
    {
      id: 'app_06',
      actorId: 'jck_app_06',
      name: 'Dante Rios',
      discipline: 'QUARTER_HORSE',
      region: 'NORTH_AMERICA',
      wins: 16,
      skill: 75,
      points: 121,
    },
  ];

  const existingIds = new Set(existingHumans.map((h) => h.id));
  const mentors = existingHumans.filter((h) => (h.role === 'JOCKEY' || h.role === 'DRIVER') && h.skill >= 78);
  const addedActors: HumanActor[] = [];
  const apprentices: ApprenticeProfile[] = [];

  for (const spec of starterSpecs) {
    const role = spec.discipline === 'HARNESS' ? 'DRIVER' : 'JOCKEY';
    if (!existingIds.has(spec.actorId)) {
      addedActors.push({
        id: spec.actorId,
        name: spec.name,
        role,
        skill: spec.skill,
        disciplineSpecialty: spec.discipline,
        wins: spec.wins,
        suspensionWeeks: 0,
      });
    }
    const tier = resolveBugTierFromWins(spec.wins);
    const defaultMentor =
      mentors.find((m) => m.disciplineSpecialty === spec.discipline && m.role === role) ??
      mentors.find((m) => m.role === role) ??
      null;
    apprentices.push({
      id: spec.id,
      actorId: spec.actorId,
      disciplineSpecialty: spec.discipline,
      homeRegion: spec.region,
      academyCohortYear: spec.wins >= 20 ? seasonYear - 1 : seasonYear,
      careerWins: spec.wins,
      bugTier: tier.bugTier,
      weightAllowanceLbs: tier.weightAllowanceLbs,
      mentorActorId: defaultMentor?.id ?? null,
      rookiePoints: spec.points,
      graduatedSeasonYear: tier.bugTier === 'GRADUATED_JOURNEYMAN' ? seasonYear : null,
    });
  }

  return { apprentices, addedActors };
}

/** Mints a new cohort of academy apprentices at end-of-season rollover. */
export function mintSeasonalAcademyGraduates(params: {
  seasonYear: number;
  existingApprentices: ApprenticeProfile[];
  existingHumans: HumanActor[];
  count?: number;
}): { newApprentices: ApprenticeProfile[]; newActors: HumanActor[] } {
  const { seasonYear, existingApprentices, existingHumans, count = 2 } = params;
  const usedNames = new Set(existingHumans.map((h) => h.name));
  const usedActorIds = new Set(existingHumans.map((h) => h.id));
  const mentors = existingHumans.filter((h) => (h.role === 'JOCKEY' || h.role === 'DRIVER') && h.skill >= 80);

  const newApprentices: ApprenticeProfile[] = [];
  const newActors: HumanActor[] = [];

  for (let i = 0; i < count; i++) {
    const idxSeed = seasonYear * 7 + existingApprentices.length * 3 + i * 5;
    let name = `${GRADUATE_FIRST_NAMES[idxSeed % GRADUATE_FIRST_NAMES.length]} ${GRADUATE_LAST_NAMES[(idxSeed * 3 + 1) % GRADUATE_LAST_NAMES.length]}`;
    let guard = 0;
    while (usedNames.has(name) && guard < 12) {
      name = `${GRADUATE_FIRST_NAMES[(idxSeed + guard) % GRADUATE_FIRST_NAMES.length]} ${GRADUATE_LAST_NAMES[(idxSeed + guard * 2) % GRADUATE_LAST_NAMES.length]}`;
      guard += 1;
    }
    if (usedNames.has(name)) name = `${name} Jr.`;
    usedNames.add(name);

    const discipline = ACADEMY_DISCIPLINES[(idxSeed + i) % ACADEMY_DISCIPLINES.length];
    const region = ACADEMY_REGIONS[(idxSeed + i * 2) % ACADEMY_REGIONS.length];
    const role = discipline === 'HARNESS' ? 'DRIVER' : 'JOCKEY';
    let actorId = `${role === 'DRIVER' ? 'drv' : 'jck'}_app_${seasonYear}_${i + 1}`;
    while (usedActorIds.has(actorId)) {
      actorId = `${actorId}_x`;
    }
    usedActorIds.add(actorId);

    const mentor =
      mentors.find((m) => m.disciplineSpecialty === discipline && m.role === role) ?? null;

    newActors.push({
      id: actorId,
      name,
      role,
      skill: 67 + (idxSeed % 8),
      disciplineSpecialty: discipline,
      wins: 0,
      suspensionWeeks: 0,
    });
    newApprentices.push({
      id: `app_${seasonYear}_${existingApprentices.length + i + 1}`,
      actorId,
      disciplineSpecialty: discipline,
      homeRegion: region,
      academyCohortYear: seasonYear,
      careerWins: 0,
      bugTier: 'TEN_LB_BUG',
      weightAllowanceLbs: 10,
      mentorActorId: mentor?.id ?? null,
      rookiePoints: 0,
      graduatedSeasonYear: null,
    });
  }

  return { newApprentices, newActors };
}

/** Assigns or clears a veteran mentor on an apprentice profile. */
export function assignApprenticeMentor(
  apprentices: ApprenticeProfile[],
  apprenticeId: string,
  mentorActorId: string | null
): ApprenticeProfile[] {
  return apprentices.map((app) =>
    app.id === apprenticeId ? { ...app, mentorActorId } : app
  );
}

/**
 * Returns active bug-allowance weight claim (lbs) for a race entry.
 * Apprentices may NOT claim bug allowances in G1 or Triple Crown leg events.
 */
export function computeApprenticeBugAllowanceForRace(params: {
  race: ScheduledRace;
  actorId: string;
  apprentices?: ApprenticeProfile[];
}): number {
  const { race, actorId, apprentices } = params;
  if (!apprentices || apprentices.length === 0) return 0;
  if (race.grade === 'G1' || race.isTripleCrownLeg) return 0;
  const profile = apprentices.find((a) => a.actorId === actorId);
  if (!profile || profile.bugTier === 'GRADUATED_JOURNEYMAN') return 0;
  return profile.weightAllowanceLbs;
}

/** Updates apprentice wins, rookie points, bug-tier step-downs, and mentor skill growth post-race. */
export function applyApprenticeRaceUpdates(params: {
  results: RaceFinishResult[];
  apprentices: ApprenticeProfile[];
  humans: HumanActor[];
  seasonYear: number;
}): {
  apprentices: ApprenticeProfile[];
  humans: HumanActor[];
  milestones: string[];
} {
  const { results, apprentices, humans, seasonYear } = params;
  if (apprentices.length === 0 || results.length === 0) {
    return { apprentices, humans, milestones: [] };
  }

  const byActor = new Map<string, RaceFinishResult>();
  for (const res of results) {
    byActor.set(res.jockeyOrDriverId, res);
  }
  const humansById = new Map(humans.map((h) => [h.id, h]));
  const skillBoostByActor = new Map<string, number>();
  const milestones: string[] = [];

  const nextApprentices = apprentices.map((app) => {
    const res = byActor.get(app.actorId);
    if (!res) return app;
    const winDelta = res.placedPosition === 1 ? 1 : 0;
    const pointsDelta =
      res.placedPosition === 1 ? 10 : res.placedPosition === 2 ? 5 : res.placedPosition === 3 ? 2 : 0;
    const nextWins = app.careerWins + winDelta;
    const nextTier = resolveBugTierFromWins(nextWins);
    const graduatedNow =
      app.bugTier !== 'GRADUATED_JOURNEYMAN' &&
      nextTier.bugTier === 'GRADUATED_JOURNEYMAN';

    const actorName = humansById.get(app.actorId)?.name ?? app.actorId;
    if (graduatedNow) {
      milestones.push(`${actorName} reached 40 career wins and graduated to full Journeyman status.`);
    } else if (nextTier.bugTier !== app.bugTier) {
      milestones.push(`${actorName} stepped down to the ${BUG_TIER_LABELS[nextTier.bugTier]} (${nextTier.weightAllowanceLbs} lb claim).`);
    }

    // Small skill growth bonus when riding actively under a veteran mentor.
    if (app.mentorActorId && humansById.has(app.mentorActorId)) {
      const bonus = res.placedPosition <= 3 ? 0.5 : 0.2;
      skillBoostByActor.set(app.actorId, (skillBoostByActor.get(app.actorId) ?? 0) + bonus);
    }

    return {
      ...app,
      careerWins: nextWins,
      bugTier: nextTier.bugTier,
      weightAllowanceLbs: nextTier.weightAllowanceLbs,
      rookiePoints: app.rookiePoints + pointsDelta,
      graduatedSeasonYear: graduatedNow ? seasonYear : app.graduatedSeasonYear,
    };
  });

  const nextHumans =
    skillBoostByActor.size === 0
      ? humans
      : humans.map((actor) => {
          const boost = skillBoostByActor.get(actor.id);
          if (!boost) return actor;
          return {
            ...actor,
            skill: Math.min(96, round1(actor.skill + boost)),
          };
        });

  return { apprentices: nextApprentices, humans: nextHumans, milestones };
}

/** Aggregates permanent modifiers from completed capital projects for a racecourse. */
export function getCourseCapitalModifiers(
  racecourseId: string,
  capitalProjects?: TrackCapitalProject[]
): CourseCapitalModifiers {
  const completed = (capitalProjects ?? []).filter(
    (p) => p.racecourseId === racecourseId && p.status === 'COMPLETED'
  );
  const hasSyntheticStrip = completed.some((p) => p.projectType === 'SYNTHETIC_ALL_WEATHER_STRIP');
  const hasSubDrainage = completed.some((p) => p.projectType === 'TURF_SUB_DRAINAGE');
  const hasFloodlights = completed.some(
    (p) => p.projectType === 'FLOODLIGHT_NIGHT_RACING' || p.nightSlotUnlocked
  );
  const hasSafetyRail = completed.some((p) => p.projectType === 'SAFETY_RAIL_UPGRADE');
  const maintDelta = completed.reduce((sum, p) => sum + p.maintenanceDeltaPct, 0);
  const injuryDelta = completed.reduce((sum, p) => sum + p.injuryRiskDeltaPct, 0);

  return {
    hasSyntheticStrip,
    hasSubDrainage,
    hasFloodlights,
    hasSafetyRail,
    maintenanceMultiplier: clamp(1 + maintDelta, 0.72, 1.35),
    injuryRiskMultiplier: clamp(1 + injuryDelta, 0.45, 1.15),
    nightSlotUnlocked: hasFloodlights,
  };
}

/** Starts a new TrackCapitalProject for a racecourse. */
export function createCapitalProject(params: {
  racecourseId: string;
  projectType: CapitalProjectType;
  currentWeek: number;
  seasonYear: number;
  status?: CapitalProjectStatus;
}): TrackCapitalProject {
  const { racecourseId, projectType, currentWeek, seasonYear, status = 'UNDER_CONSTRUCTION' } = params;
  const spec = CAPITAL_PROJECT_SPECS[projectType];
  const initialPayment = status === 'UNDER_CONSTRUCTION' ? Math.round(spec.totalCostUsd * 0.12) : 0;
  return {
    id: `cap_${racecourseId}_${projectType.toLowerCase()}_${seasonYear}_w${currentWeek}`,
    racecourseId,
    projectType,
    totalCostUsd: spec.totalCostUsd,
    paidUsd: initialPayment,
    startWeek: currentWeek,
    completionWeek: currentWeek + spec.durationWeeks,
    status,
    maintenanceDeltaPct: spec.maintenanceDeltaPct,
    injuryRiskDeltaPct: spec.injuryRiskDeltaPct,
    nightSlotUnlocked: spec.nightSlotUnlocked,
  };
}

/** Calculates total staged weekly capital construction draw across active projects. */
export function computeWeeklyCapitalDrawUsd(capitalProjects?: TrackCapitalProject[]): number {
  if (!capitalProjects || capitalProjects.length === 0) return 0;
  return capitalProjects
    .filter((p) => p.status === 'UNDER_CONSTRUCTION')
    .reduce((sum, p) => {
      const remaining = Math.max(0, p.totalCostUsd - p.paidUsd);
      if (remaining === 0) return sum;
      const span = Math.max(1, p.completionWeek - p.startWeek);
      const installment = Math.min(remaining, Math.round(p.totalCostUsd / span));
      return sum + installment;
    }, 0);
}

/** Advances active TrackCapitalProjects by one week and applies completion perks. */
export function processCapitalProjectsWeeklyTick(params: {
  capitalProjects: TrackCapitalProject[];
  racecourses: Racecourse[];
  postTimeSlots: PostTimeSlot[];
  schedule: ScheduledRace[];
  currentWeek: number;
}): {
  capitalProjects: TrackCapitalProject[];
  racecourses: Racecourse[];
  postTimeSlots: PostTimeSlot[];
  welfareDelta: number;
  completedHeadlines: string[];
} {
  const { capitalProjects, racecourses, postTimeSlots, schedule, currentWeek } = params;
  const completedHeadlines: string[] = [];
  const completedThisTick: TrackCapitalProject[] = [];
  const courseById = new Map(racecourses.map((c) => [c.id, c]));

  const nextProjects = capitalProjects.map((proj) => {
    if (proj.status !== 'UNDER_CONSTRUCTION') return proj;
    const span = Math.max(1, proj.completionWeek - proj.startWeek);
    const installment = Math.round(proj.totalCostUsd / span);
    const nextPaid = Math.min(proj.totalCostUsd, proj.paidUsd + installment);
    const finished = nextPaid >= proj.totalCostUsd || currentWeek >= proj.completionWeek;
    if (!finished) {
      return { ...proj, paidUsd: nextPaid };
    }
    const doneProj: TrackCapitalProject = {
      ...proj,
      paidUsd: proj.totalCostUsd,
      status: 'COMPLETED',
    };
    completedThisTick.push(doneProj);
    const courseName = courseById.get(proj.racecourseId)?.name ?? proj.racecourseId;
    completedHeadlines.push(
      `${CAPITAL_PROJECT_SPECS[proj.projectType].label} completed at ${courseName}`
    );
    return doneProj;
  });

  if (completedThisTick.length === 0) {
    return {
      capitalProjects: nextProjects,
      racecourses,
      postTimeSlots,
      welfareDelta: 0,
      completedHeadlines,
    };
  }

  let welfareDelta = 0;
  const syntheticIds = new Set<string>();
  const floodlightIds = new Set<string>();
  for (const proj of completedThisTick) {
    welfareDelta += CAPITAL_PROJECT_SPECS[proj.projectType].welfareBonusOnComplete;
    if (proj.projectType === 'SYNTHETIC_ALL_WEATHER_STRIP') syntheticIds.add(proj.racecourseId);
    if (proj.projectType === 'FLOODLIGHT_NIGHT_RACING') floodlightIds.add(proj.racecourseId);
  }

  const nextRacecourses =
    syntheticIds.size === 0
      ? racecourses
      : racecourses.map((c) =>
          syntheticIds.has(c.id)
            ? {
                ...c,
                surface: 'SYNTHETIC' as const,
                currentGoing: c.currentGoing === 'SLOPPY' || c.currentGoing === 'HEAVY' ? 'GOOD' : c.currentGoing,
                telemetry: {
                  ...c.telemetry,
                  cushionDepthInches: clamp(c.telemetry.cushionDepthInches, 3.2, 3.6),
                  moisturePercent: Math.min(18, c.telemetry.moisturePercent),
                  penetrometerReading: Math.min(3.8, c.telemetry.penetrometerReading),
                },
              }
            : c
        );

  // Move clashing daytime races at newly floodlit venues into evening broadcast windows (19:15–21:00).
  const raceCourseMap = new Map(schedule.map((r) => [r.id, r.racecourseId]));
  const nextPostTimeSlots =
    floodlightIds.size === 0
      ? postTimeSlots
      : postTimeSlots.map((slot, idx) => {
          const courseId = raceCourseMap.get(slot.raceId);
          if (!courseId || !floodlightIds.has(courseId) || slot.overlapClashCount === 0) {
            return slot;
          }
          const nightMinute = 1155 + (idx % 4) * 30;
          return {
            ...slot,
            postTimeMinuteOfDay: nightMinute,
            overlapClashCount: Math.max(0, slot.overlapClashCount - 1),
            ratingMultiplier: Math.min(1.28, Math.round((slot.ratingMultiplier + 0.08) * 100) / 100),
          };
        });

  return {
    capitalProjects: nextProjects,
    racecourses: nextRacecourses,
    postTimeSlots: nextPostTimeSlots,
    welfareDelta,
    completedHeadlines,
  };
}
