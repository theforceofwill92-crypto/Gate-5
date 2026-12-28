/**
 * Turf & Track Commissioner — Media Contract Renewals & Historical Ledger Engine
 * Pure TypeScript logic for off-season broadcast negotiations driven by integrity
 * penalties and Triple Crown rating multipliers, plus Triple Crown sweep recording
 * and venue/surface/distance track-record verification.
 */

import type { TravelRegion } from '../types/expansion';
import type {
  BroadcastPartner,
  IntegrityCase,
  PostTimeSlot,
  WageringCapRule,
} from '../types/integrityAndMedia';
import type {
  Discipline,
  Horse,
  HumanActor,
  Racecourse,
  ScheduledRace,
  SurfaceType,
} from '../types/racing';
import type {
  MediaRenewalTalk,
  RenewalConcession,
  RenewalCounterInput,
  TrackRecordCheckResult,
  TrackRecordEntry,
  TripleCrownLedgerEntry,
} from '../types/renewalsAndRecords';

export const CONCESSION_LABELS: Record<RenewalConcession, string> = {
  NONE: 'No Special Concession',
  STRICT_CAW_CUTOFF: 'Strict CAW Cutoff (≥ 5m)',
  ZERO_G1_CLASHES: 'Zero G1 Post-Time Clashes',
  EXCLUSIVE_TRIPLE_CROWN_WINDOW: 'Exclusive Triple Crown Window',
};

const CHALLENGER_BID_NAMES = [
  'Atlas Open Sports Net',
  'Northstar Turf Streaming',
  'Continental Racing Exchange',
  'Commonwealth Digital Feed',
];

const BASE_RECORD_SEC_PER_FURLONG: Record<Discipline, number> = {
  QUARTER_HORSE: 9.65,
  FLAT_DIRT: 11.72,
  FLAT_TURF: 11.88,
  STEEPLECHASE: 14.05,
  HARNESS: 13.42,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatRecordTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = seconds - mins * 60;
  return mins > 0
    ? `${mins}:${secs.toFixed(2).padStart(5, '0')}`
    : `${secs.toFixed(2)}s`;
}

export function trackRecordKey(
  racecourseId: string,
  discipline: Discipline,
  surface: SurfaceType,
  distanceFurlongs: number
): string {
  return `${racecourseId}::${discipline}::${surface}::${distanceFurlongs}`;
}

/** Seeds historical baseline track records across every unique starter fixture spec. */
export function createStarterTrackRecords(
  racecourses: Racecourse[],
  schedule: ScheduledRace[]
): TrackRecordEntry[] {
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const records: TrackRecordEntry[] = [];

  const historicNames = [
    'Regal Sovereign',
    'Monarch Echo',
    'Iron Meridian',
    'Kensington Gale',
    'Bluegrass Comet',
    'Thistle Crown',
    'Limestone Express',
    'High Plains Bolt',
    'Alderney Pride',
    'Cotswold Legend',
  ];

  let idx = 0;
  for (const race of schedule) {
    const course = coursesById.get(race.racecourseId);
    if (!course) continue;
    const key = trackRecordKey(course.id, race.discipline, course.surface, race.distanceFurlongs);
    if (seen.has(key)) continue;
    seen.add(key);

    // Calibrate baseline records so strong runners in ideal going have a fair chance to break them.
    const baselineSec = round2(
      BASE_RECORD_SEC_PER_FURLONG[race.discipline] * race.distanceFurlongs * (0.985 + (idx % 4) * 0.008)
    );
    records.push({
      id: `rec_${course.id}_${race.discipline}_${String(race.distanceFurlongs).replace('.', '_')}`,
      racecourseId: course.id,
      racecourseName: course.name,
      discipline: race.discipline,
      surface: course.surface,
      distanceFurlongs: race.distanceFurlongs,
      goingAtRecord: course.surface === 'TURF' ? 'FIRM' : 'FAST',
      timeSeconds: baselineSec,
      formattedTime: formatRecordTime(baselineSec),
      horseName: historicNames[idx % historicNames.length],
      seasonYear: 2019 + (idx % 6),
      raceName: race.name,
    });
    idx += 1;
  }

  return records;
}

/** Seeds historic Triple Crown winners so the archive opens with heritage prestige. */
export function createStarterTripleCrownLedger(): TripleCrownLedgerEntry[] {
  return [
    {
      id: 'tc_hist_2022_dirt',
      seasonYear: 2022,
      discipline: 'FLAT_DIRT',
      region: 'NORTH_AMERICA',
      horseId: 'hist_dirt_2022',
      horseName: 'Bourbon Sovereign',
      jockeyOrDriverName: 'Mateo Alvarez',
      trainerName: 'Marcus Vance',
      legRaceIds: ['race_w18_tc_dirt_1', 'race_w20_tc_dirt_2', 'race_w23_tc_dirt_3'],
      avgMarginLengths: 2.35,
      peakRatingMultiplier: 1.24,
    },
    {
      id: 'tc_hist_2024_turf',
      seasonYear: 2024,
      discipline: 'FLAT_TURF',
      region: 'EUROPE',
      horseId: 'hist_turf_2024',
      horseName: 'Emerald Charter',
      jockeyOrDriverName: 'Arthur Pendelton',
      trainerName: 'Sir Nigel Pembroke',
      legRaceIds: ['race_w16_tc_turf_1', 'race_w25_tc_turf_2', 'race_w37_tc_turf_3'],
      avgMarginLengths: 1.48,
      peakRatingMultiplier: 1.19,
    },
    {
      id: 'tc_hist_2021_turf_jp',
      seasonYear: 2021,
      discipline: 'FLAT_TURF',
      region: 'JAPAN',
      horseId: 'hist_turf_2021',
      horseName: 'Sakura Meridian',
      jockeyOrDriverName: 'Haruto Sato',
      trainerName: 'Eleanor Whitmore',
      legRaceIds: ['race_w16_tc_turf_1', 'race_w25_tc_turf_2', 'race_w37_tc_turf_3'],
      avgMarginLengths: 1.92,
      peakRatingMultiplier: 1.22,
    },
  ];
}

/**
 * Generates off-season MediaRenewalTalk proposals for broadcast partners, pricing
 * proposed rights fees from IntegrityCase count and Triple Crown rating multipliers.
 */
export function generateOffSeasonRenewalTalks(params: {
  seasonYear: number;
  broadcastPartners: BroadcastPartner[];
  integrityCases: IntegrityCase[];
  postTimeSlots: PostTimeSlot[];
  schedule: ScheduledRace[];
}): MediaRenewalTalk[] {
  const { seasonYear, broadcastPartners, integrityCases, postTimeSlots, schedule } = params;

  const flaggedCases = integrityCases.filter(
    (c) => c.status === 'SANCTIONED' || c.status === 'INVESTIGATING'
  ).length;
  const integrityPenaltyPct = round2(clamp(flaggedCases * 4.5, 0, 28));

  const tcRaceIds = new Set(schedule.filter((r) => r.isTripleCrownLeg).map((r) => r.id));
  const tcSlots = postTimeSlots.filter((s) => tcRaceIds.has(s.raceId));
  const avgTcRating =
    tcSlots.length > 0
      ? tcSlots.reduce((sum, s) => sum + s.ratingMultiplier, 0) / tcSlots.length
      : 1.05;
  const tripleCrownRatingBonusPct = round2(clamp((avgTcRating - 0.96) * 65, -14, 28));

  const netMultiplier = clamp(
    1 + (tripleCrownRatingBonusPct - integrityPenaltyPct) / 100,
    0.68,
    1.35
  );

  return broadcastPartners.map((partner, idx) => {
    const requiredConcession: RenewalConcession =
      partner.tier === 'FREE_TO_AIR_NETWORK'
        ? 'EXCLUSIVE_TRIPLE_CROWN_WINDOW'
        : partner.tier === 'DEDICATED_RACING_CABLE'
          ? 'ZERO_G1_CLASHES'
          : idx % 2 === 0
            ? 'STRICT_CAW_CUTOFF'
            : 'NONE';

    const proposedAnnualRightsFee = Math.round(
      (partner.annualRightsFee * netMultiplier) / 50_000
    ) * 50_000;
    const shareShift = (tripleCrownRatingBonusPct - integrityPenaltyPct) * 0.0012;
    const proposedSimulcastShare = round2(clamp(partner.simulcastShare + shareShift, 0.08, 0.58));

    return {
      id: `ren_${partner.id}_s${seasonYear}`,
      partnerId: partner.id,
      seasonYear,
      contractYears: partner.tier === 'FREE_TO_AIR_NETWORK' ? 4 : 3,
      proposedAnnualRightsFee,
      proposedSimulcastShare,
      integrityPenaltyPct,
      tripleCrownRatingBonusPct,
      requiredConcession,
      roundsRemaining: 3,
      status: 'PENDING',
    };
  });
}

function applyConcessionToSystem(params: {
  concession: RenewalConcession;
  partnerId: string;
  partners: BroadcastPartner[];
  wageringCaps: WageringCapRule[];
}): {
  partners: BroadcastPartner[];
  wageringCaps: WageringCapRule[];
  note: string;
} {
  const { concession, partnerId, partners, wageringCaps } = params;

  if (concession === 'STRICT_CAW_CUTOFF') {
    return {
      partners,
      wageringCaps: wageringCaps.map((cap) => ({
        ...cap,
        computerAssistedWageringCutoffMinutes: Math.max(
          5,
          cap.computerAssistedWageringCutoffMinutes
        ),
      })),
      note: 'Locked CAW cutoff floor at ≥ 5 minutes pre-post across all pools.',
    };
  }

  if (concession === 'EXCLUSIVE_TRIPLE_CROWN_WINDOW') {
    return {
      partners: partners.map((p) =>
        p.id === partnerId && !p.exclusivityClauses.includes('Exclusive Triple Crown Window')
          ? { ...p, exclusivityClauses: [...p.exclusivityClauses, 'Exclusive Triple Crown Window'] }
          : p
      ),
      wageringCaps,
      note: 'Added Exclusive Triple Crown Window clause to partner contract.',
    };
  }

  if (concession === 'ZERO_G1_CLASHES') {
    return {
      partners: partners.map((p) =>
        p.id === partnerId && !p.exclusivityClauses.includes('Protected Zero-Clash G1 Slot')
          ? { ...p, exclusivityClauses: [...p.exclusivityClauses, 'Protected Zero-Clash G1 Slot'] }
          : p
      ),
      wageringCaps,
      note: 'Added Protected Zero-Clash G1 Slot guarantee.',
    };
  }

  return { partners, wageringCaps, note: 'No extra regulatory concession required.' };
}

export interface RenewalOutcome {
  talk: MediaRenewalTalk;
  partners: BroadcastPartner[];
  wageringCaps: WageringCapRule[];
  treasuryDelta: number;
  publicTrustDelta: number;
  headline: string;
  note: string;
}

/** Accepts the active MediaRenewalTalk terms and locks in any required concession. */
export function acceptRenewalTerms(params: {
  talk: MediaRenewalTalk;
  partners: BroadcastPartner[];
  wageringCaps: WageringCapRule[];
}): RenewalOutcome {
  const { talk, partners, wageringCaps } = params;
  const concessionApplied = applyConcessionToSystem({
    concession: talk.requiredConcession,
    partnerId: talk.partnerId,
    partners,
    wageringCaps,
  });

  const nextPartners = concessionApplied.partners.map((p) =>
    p.id === talk.partnerId
      ? {
          ...p,
          annualRightsFee: talk.proposedAnnualRightsFee,
          simulcastShare: talk.proposedSimulcastShare,
          satisfaction: Math.round(clamp(p.satisfaction + 12, 0, 100)),
        }
      : p
  );
  const partnerName = partners.find((p) => p.id === talk.partnerId)?.name ?? talk.partnerId;
  const signingBonus = Math.round(talk.proposedAnnualRightsFee * 0.04);

  return {
    talk: { ...talk, status: 'SIGNED' },
    partners: nextPartners,
    wageringCaps: concessionApplied.wageringCaps,
    treasuryDelta: signingBonus,
    publicTrustDelta: talk.requiredConcession === 'STRICT_CAW_CUTOFF' ? 3 : 1,
    headline: `Media Renewal Signed: ${partnerName}`,
    note: `${talk.contractYears}-yr deal locked. Signing bonus +$${Math.round(signingBonus / 1000)}k. ${concessionApplied.note}`,
  };
}

/** Evaluates a Commissioner counter-offer adjusting fee, contract years, or concession. */
export function submitRenewalCounterOffer(params: {
  talk: MediaRenewalTalk;
  counter: RenewalCounterInput;
  partners: BroadcastPartner[];
  wageringCaps: WageringCapRule[];
}): RenewalOutcome {
  const { talk, counter, partners, wageringCaps } = params;
  const partnerName = partners.find((p) => p.id === talk.partnerId)?.name ?? talk.partnerId;
  const nextRounds = Math.max(0, talk.roundsRemaining - 1);
  const feeRatio = counter.proposedAnnualRightsFee / Math.max(1, talk.proposedAnnualRightsFee);
  const concessionSatisfied = talk.requiredConcession === 'NONE' || counter.concedeRequirement;

  // Accept if fee increase is modest (<= 12% with concession, or <= 5% without) and years are sane.
  const maxAcceptableRatio = concessionSatisfied ? 1.12 : 1.05;
  if (feeRatio <= maxAcceptableRatio && counter.contractYears >= 1 && counter.contractYears <= 5) {
    const applied = applyConcessionToSystem({
      concession: counter.concedeRequirement ? talk.requiredConcession : 'NONE',
      partnerId: talk.partnerId,
      partners,
      wageringCaps,
    });
    const nextPartners = applied.partners.map((p) =>
      p.id === talk.partnerId
        ? {
            ...p,
            annualRightsFee: Math.round(counter.proposedAnnualRightsFee),
            simulcastShare: talk.proposedSimulcastShare,
            satisfaction: Math.round(clamp(p.satisfaction + (concessionSatisfied ? 7 : 2), 0, 100)),
          }
        : p
    );
    return {
      talk: {
        ...talk,
        proposedAnnualRightsFee: Math.round(counter.proposedAnnualRightsFee),
        contractYears: counter.contractYears,
        roundsRemaining: nextRounds,
        status: 'SIGNED',
      },
      partners: nextPartners,
      wageringCaps: applied.wageringCaps,
      treasuryDelta: Math.round(counter.proposedAnnualRightsFee * 0.025),
      publicTrustDelta: counter.concedeRequirement && talk.requiredConcession === 'STRICT_CAW_CUTOFF' ? 3 : 0,
      headline: `Counter-Offer Accepted: ${partnerName}`,
      note: `Settled ${counter.contractYears}-yr term. ${applied.note}`,
    };
  }

  // Out of rounds -> partner walks away and leaves slot open for challenger bid.
  if (nextRounds === 0) {
    return releasePartnerToOpenMarket(talk, partners, wageringCaps, talk.seasonYear);
  }

  const midpoint = Math.round(
    ((talk.proposedAnnualRightsFee + counter.proposedAnnualRightsFee) / 2) / 50_000
  ) * 50_000;
  return {
    talk: {
      ...talk,
      proposedAnnualRightsFee: midpoint,
      contractYears: clamp(Math.round(counter.contractYears), 1, 5),
      roundsRemaining: nextRounds,
      status: 'COUNTERED',
    },
    partners: partners.map((p) =>
      p.id === talk.partnerId ? { ...p, satisfaction: Math.round(clamp(p.satisfaction - 5, 0, 100)) } : p
    ),
    wageringCaps,
    treasuryDelta: 0,
    publicTrustDelta: 0,
    headline: `${partnerName} Countered Back`,
    note: `Revised offer to $${(midpoint / 1_000_000).toFixed(2)}M/yr (${nextRounds} round(s) remaining).`,
  };
}

/** Releases a partner to open market, replacing the slot with a lower-fee challenger bid. */
export function releasePartnerToOpenMarket(
  talk: MediaRenewalTalk,
  partners: BroadcastPartner[],
  wageringCaps: WageringCapRule[],
  seasonYear: number
): RenewalOutcome {
  const idx = partners.findIndex((p) => p.id === talk.partnerId);
  const oldPartner = idx >= 0 ? partners[idx] : undefined;
  const challengerName = CHALLENGER_BID_NAMES[(seasonYear + Math.max(0, idx)) % CHALLENGER_BID_NAMES.length];
  const challengerFee = Math.round(((oldPartner?.annualRightsFee ?? talk.proposedAnnualRightsFee) * 0.74) / 50_000) * 50_000;

  const nextPartners = partners.map((p) => {
    if (p.id !== talk.partnerId) return p;
    return {
      ...p,
      name: challengerName,
      annualRightsFee: challengerFee,
      simulcastShare: round2(clamp(p.simulcastShare - 0.03, 0.1, 0.45)),
      audienceReach: Math.round(clamp(p.audienceReach - 9, 45, 95)),
      exclusivityClauses: ['Challenger Non-Exclusive Rights'],
      satisfaction: 68,
    };
  });

  return {
    talk: { ...talk, status: 'WALKED_AWAY', roundsRemaining: 0, proposedAnnualRightsFee: challengerFee },
    partners: nextPartners,
    wageringCaps,
    treasuryDelta: 0,
    publicTrustDelta: -2,
    headline: `Negotiations Collapsed — ${challengerName} Entered`,
    note: `${oldPartner?.name ?? talk.partnerId} walked away; replaced with lower-fee challenger bid ($${(challengerFee / 1_000_000).toFixed(2)}M/yr).`,
  };
}

/** Checks whether a race's final elapsed clock breaks an existing venue/surface/distance record. */
export function checkAndUpdateTrackRecord(params: {
  race: ScheduledRace;
  racecourse: Racecourse;
  winnerHorseName: string;
  timeSeconds: number;
  seasonYear: number;
  existingRecords: TrackRecordEntry[];
}): TrackRecordCheckResult {
  const { race, racecourse, winnerHorseName, timeSeconds, seasonYear, existingRecords } = params;
  if (!Number.isFinite(timeSeconds) || timeSeconds <= 0) {
    return { broken: false, newRecord: null, previousRecord: null, records: existingRecords };
  }

  const key = trackRecordKey(
    racecourse.id,
    race.discipline,
    racecourse.surface,
    race.distanceFurlongs
  );
  const existingIdx = existingRecords.findIndex(
    (r) => trackRecordKey(r.racecourseId, r.discipline, r.surface, r.distanceFurlongs) === key
  );
  const previousRecord = existingIdx >= 0 ? existingRecords[existingIdx] : null;

  if (previousRecord && timeSeconds >= previousRecord.timeSeconds) {
    return { broken: false, newRecord: null, previousRecord, records: existingRecords };
  }

  const newRecord: TrackRecordEntry = {
    id: `rec_${racecourse.id}_${race.discipline}_${String(race.distanceFurlongs).replace('.', '_')}_${seasonYear}`,
    racecourseId: racecourse.id,
    racecourseName: racecourse.name,
    discipline: race.discipline,
    surface: racecourse.surface,
    distanceFurlongs: race.distanceFurlongs,
    goingAtRecord: racecourse.currentGoing,
    timeSeconds: round2(timeSeconds),
    formattedTime: formatRecordTime(timeSeconds),
    horseName: winnerHorseName,
    seasonYear,
    raceName: race.name,
  };

  const nextRecords = [...existingRecords];
  if (existingIdx >= 0) {
    nextRecords[existingIdx] = newRecord;
  } else {
    nextRecords.unshift(newRecord);
  }

  return {
    broken: true,
    newRecord,
    previousRecord,
    records: nextRecords,
  };
}

/** Builds a TripleCrownLedgerEntry for a completed discipline Triple Crown sweep. */
export function buildTripleCrownLedgerEntry(params: {
  seasonYear: number;
  discipline: Discipline;
  horseId: string;
  horses: Horse[];
  humans: HumanActor[];
  schedule: ScheduledRace[];
  racecourses: Racecourse[];
  postTimeSlots?: PostTimeSlot[];
}): TripleCrownLedgerEntry | null {
  const { seasonYear, discipline, horseId, horses, humans, schedule, racecourses, postTimeSlots = [] } = params;
  const legs = schedule.filter((r) => r.isTripleCrownLeg && r.discipline === discipline);
  if (legs.length < 3) return null;

  const horse = horses.find((h) => h.id === horseId);
  if (!horse) return null;
  const trainer = humans.find((h) => h.id === horse.trainerId);
  const coursesById = new Map(racecourses.map((c) => [c.id, c]));
  const slotsByRace = new Map(postTimeSlots.map((s) => [s.raceId, s]));

  let marginSum = 0;
  let peakRating = 1.0;
  let lastWinnerActorId = '';
  for (const leg of legs) {
    const winRes = leg.results.find((r) => r.placedPosition === 1);
    const secondRes = leg.results.find((r) => r.placedPosition === 2);
    if (winRes) lastWinnerActorId = winRes.jockeyOrDriverId;
    marginSum += secondRes?.marginLengths ?? 1.0;
    const mult = slotsByRace.get(leg.id)?.ratingMultiplier ?? 1.0;
    if (mult > peakRating) peakRating = mult;
  }

  const jockey = humans.find((h) => h.id === lastWinnerActorId);
  const region: TravelRegion =
    coursesById.get(legs[0].racecourseId)?.homeRegion ?? horse.homeRegion;

  return {
    id: `tc_${seasonYear}_${discipline}_${horseId}`,
    seasonYear,
    discipline,
    region,
    horseId,
    horseName: horse.name,
    jockeyOrDriverName: jockey?.name ?? 'Unknown Rider',
    trainerName: trainer?.name ?? 'Unknown Trainer',
    legRaceIds: legs.map((l) => l.id),
    avgMarginLengths: round2(marginSum / Math.max(1, legs.length)),
    peakRatingMultiplier: round2(peakRating),
  };
}
