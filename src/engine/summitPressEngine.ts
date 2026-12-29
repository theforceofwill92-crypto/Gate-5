/**
 * Turf & Track Commissioner — Global Stewards' Summit & Press Conference Engine
 * Pure TypeScript logic driving:
 *   1. Annual Global Stewards' Summit featuring 5 regional delegate blocs
 *      weighted by graded-race volume and active ReciprocityTreaty ties.
 *   2. Summit resolution drafting, regional exemptions, travel/lab subsidies,
 *      and supermajority floor votes aligned with RulebookPolicy categories.
 *   3. Contextual PressConferenceSession generation for anti-doping positives,
 *      precedent reversals, labor stoppages, track records, and contested votes.
 */

import type { TravelRegion } from '../types/expansion';
import type { PolicyCategory, PolicyStrictness } from '../types/governanceAudit';
import type { Racecourse, ScheduledRace } from '../types/racing';
import type { ReciprocityTreaty } from '../types/reciprocityAndExotics';
import type {
  DelegateStance,
  DelegateVote,
  PressConferenceSession,
  PressQuestionTopic,
  PressResponseTone,
  SummitResolution,
  SummitResolutionCategory,
} from '../types/summitAndPress';

export const SUMMIT_REGIONS: TravelRegion[] = [
  'NORTH_AMERICA',
  'EUROPE',
  'JAPAN',
  'AUSTRALIA',
  'MIDDLE_EAST',
];

export const SUMMIT_REGION_LABELS: Record<TravelRegion, string> = {
  NORTH_AMERICA: 'North America',
  EUROPE: 'Europe',
  JAPAN: 'Japan',
  AUSTRALIA: 'Australia',
  MIDDLE_EAST: 'Middle East',
};

export const RESOLUTION_CATEGORY_LABELS: Record<SummitResolutionCategory, string> = {
  UNIFIED_WHIP_STANDARD: 'Unified Whip Standard',
  ZERO_RACE_DAY_MEDICATION: 'Zero Race-Day Medication',
  GLOBAL_BLACKOUT_CALENDAR: 'Global Blackout Calendar',
  HARMONIZED_ANTI_DOPING_BAN: 'Harmonized Anti-Doping Ban',
};

export const RESOLUTION_TO_POLICY_CATEGORY: Record<SummitResolutionCategory, PolicyCategory> = {
  UNIFIED_WHIP_STANDARD: 'WHIP_AND_CROP',
  ZERO_RACE_DAY_MEDICATION: 'MEDICATION',
  GLOBAL_BLACKOUT_CALENDAR: 'QUARANTINE',
  HARMONIZED_ANTI_DOPING_BAN: 'VET_SCRATCH',
};

export const PRESS_TOPIC_LABELS: Record<PressQuestionTopic, string> = {
  ANTI_DOPING_OR_INTEGRITY: 'Anti-Doping & Integrity',
  TRACK_RECORD_OR_TRIPLE_CROWN: 'Records & Triple Crown',
  LABOR_DISPUTE: 'Backstretch Labor',
  WEATHER_OR_SCRATCH: 'Weather & Scratches',
  SUMMIT_POLICY: 'Summit Policy',
};

export const PRESS_TONE_LABELS: Record<PressResponseTone, string> = {
  TRANSPARENT: 'Transparent',
  DEFENSIVE: 'Defensive',
  REFORMIST: 'Reformist',
  COMMERCIAL: 'Commercial',
};

export const SUBSIDY_COST_USD = 420_000;
export const EXEMPTION_COST_USD = 180_000;

const REGION_CONCERNS: Record<SummitResolutionCategory, Record<TravelRegion, string>> = {
  UNIFIED_WHIP_STANDARD: {
    NORTH_AMERICA: 'Wants phased rollout across regional dirt ovals before DQ penalties apply.',
    EUROPE: 'Pushes strict cushioned-crop strike cap aligned with major turf championships.',
    JAPAN: 'Seeks clear calibration for sprint fixtures and apprentice rider allowances.',
    AUSTRALIA: 'Favors mandatory steward video review before revoking winning purses.',
    MIDDLE_EAST: 'Requests consistent enforcement across visiting international jockey cohorts.',
  },
  ZERO_RACE_DAY_MEDICATION: {
    NORTH_AMERICA: 'Concerns over withdrawal windows for legacy therapeutic bleeders.',
    EUROPE: 'Demands immediate zero-tolerance alignment with heritage flat racing codes.',
    JAPAN: 'Supports strict baseline with centralized pre-race testing labs.',
    AUSTRALIA: 'Advocates uniform penalty tariffs for repeat trainer violations.',
    MIDDLE_EAST: 'Pushes strict quarantine-linked blood clearance for fly-in runners.',
  },
  GLOBAL_BLACKOUT_CALENDAR: {
    NORTH_AMERICA: 'Wants protected domestic championship slots free from overseas clashes.',
    EUROPE: 'Pushes synchronized summer carnival spacing to aid travel recovery.',
    JAPAN: 'Seeks reduced turnaround strain for autumn international Cup contenders.',
    AUSTRALIA: 'Flags spring carnival broadcast overlap with Northern Hemisphere finals.',
    MIDDLE_EAST: 'Requests protected winter turf festival corridor for global fields.',
  },
  HARMONIZED_ANTI_DOPING_BAN: {
    NORTH_AMERICA: 'Requests federal-equivalent funding share for split-B lab turnaround.',
    EUROPE: 'Demands immediate reciprocal recognition of provisional suspensions.',
    JAPAN: 'Supports strict biological passport thresholds across all graded stakes.',
    AUSTRALIA: 'Wants rapid tribunal appeals so innocent owners avoid lost entries.',
    MIDDLE_EAST: 'Favors universal out-of-competition barn raid accreditation.',
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Computes 1–3 voting weight per region from graded-race volume and active treaty ties. */
export function computeRegionalVotingWeights(
  schedule: ScheduledRace[],
  racecourses: Racecourse[],
  treaties: ReciprocityTreaty[]
): Record<TravelRegion, number> {
  const courseRegion = new Map(racecourses.map((c) => [c.id, c.homeRegion]));
  const gradedCounts: Record<TravelRegion, number> = {
    NORTH_AMERICA: 0,
    EUROPE: 0,
    JAPAN: 0,
    AUSTRALIA: 0,
    MIDDLE_EAST: 0,
  };
  for (const race of schedule) {
    if (race.grade === 'G1' || race.grade === 'G2' || race.grade === 'G3') {
      const reg = courseRegion.get(race.racecourseId);
      if (reg) gradedCounts[reg] += 1;
    }
  }
  const treatyScores: Record<TravelRegion, number> = {
    NORTH_AMERICA: 0,
    EUROPE: 0,
    JAPAN: 0,
    AUSTRALIA: 0,
    MIDDLE_EAST: 0,
  };
  for (const treaty of treaties) {
    const pts = treaty.status === 'FULL_RECIPROCITY' ? 2 : treaty.status === 'PROVISIONAL' ? 1 : 0;
    treatyScores[treaty.originRegion] += pts;
    treatyScores[treaty.hostRegion] += pts;
  }

  const weights: Record<TravelRegion, number> = {
    NORTH_AMERICA: 2,
    EUROPE: 2,
    JAPAN: 2,
    AUSTRALIA: 2,
    MIDDLE_EAST: 1,
  };
  for (const region of SUMMIT_REGIONS) {
    const composite = gradedCounts[region] + treatyScores[region];
    weights[region] = composite >= 8 ? 3 : composite >= 4 ? 2 : 1;
  }
  return weights;
}

function initialStanceForRegion(
  category: SummitResolutionCategory,
  region: TravelRegion,
  treaties: ReciprocityTreaty[]
): DelegateStance {
  const activeTreatyCount = treaties.filter(
    (t) =>
      (t.originRegion === region || t.hostRegion === region) &&
      t.status === 'FULL_RECIPROCITY'
  ).length;

  if (category === 'UNIFIED_WHIP_STANDARD') {
    if (region === 'EUROPE' || region === 'JAPAN') return 'SUPPORT';
    if (region === 'NORTH_AMERICA') return 'OPPOSE';
    return activeTreatyCount >= 2 ? 'SUPPORT' : 'UNDECIDED';
  }
  if (category === 'ZERO_RACE_DAY_MEDICATION') {
    if (region === 'EUROPE' || region === 'JAPAN' || region === 'AUSTRALIA') return 'SUPPORT';
    if (region === 'NORTH_AMERICA') return 'OPPOSE';
    return 'UNDECIDED';
  }
  if (category === 'GLOBAL_BLACKOUT_CALENDAR') {
    if (region === 'MIDDLE_EAST' || region === 'EUROPE') return 'SUPPORT';
    if (region === 'AUSTRALIA') return 'OPPOSE';
    return 'UNDECIDED';
  }
  if (region === 'EUROPE' || region === 'JAPAN') return 'SUPPORT';
  if (region === 'NORTH_AMERICA') return activeTreatyCount >= 3 ? 'UNDECIDED' : 'OPPOSE';
  return 'UNDECIDED';
}

/** Convene an annual slate of 4 draft SummitResolution bills aligned with RulebookPolicy categories. */
export function conveneAnnualSummitResolutions(params: {
  seasonYear: number;
  schedule: ScheduledRace[];
  racecourses: Racecourse[];
  treaties: ReciprocityTreaty[];
}): SummitResolution[] {
  const { seasonYear, schedule, racecourses, treaties } = params;
  const weights = computeRegionalVotingWeights(schedule, racecourses, treaties);

  const specs: {
    category: SummitResolutionCategory;
    title: string;
    targetStrictness: PolicyStrictness;
    supermajorityRequiredPct: 60 | 67;
  }[] = [
    {
      category: 'UNIFIED_WHIP_STANDARD',
      title: `S${seasonYear} Unified Cushioned-Crop & Strike Limit Accord`,
      targetStrictness: 'STRICT',
      supermajorityRequiredPct: 60,
    },
    {
      category: 'ZERO_RACE_DAY_MEDICATION',
      title: `S${seasonYear} Zero Race-Day Therapeutic Medication Protocol`,
      targetStrictness: 'STRICT',
      supermajorityRequiredPct: 67,
    },
    {
      category: 'GLOBAL_BLACKOUT_CALENDAR',
      title: `S${seasonYear} Global Championship Blackout Calendar Treaty`,
      targetStrictness: 'STANDARD',
      supermajorityRequiredPct: 60,
    },
    {
      category: 'HARMONIZED_ANTI_DOPING_BAN',
      title: `S${seasonYear} Harmonized Anti-Doping Mutual Ban Compact`,
      targetStrictness: 'STRICT',
      supermajorityRequiredPct: 67,
    },
  ];

  return specs.map((spec) => {
    const delegateVotes: DelegateVote[] = SUMMIT_REGIONS.map((region) => ({
      region,
      votingWeight: weights[region],
      stance: initialStanceForRegion(spec.category, region, treaties),
      keyConcern: REGION_CONCERNS[spec.category][region],
    }));

    return {
      id: `sum_${seasonYear}_${spec.category.toLowerCase()}`,
      seasonYear,
      category: spec.category,
      title: spec.title,
      targetStrictness: spec.targetStrictness,
      delegateVotes,
      supermajorityRequiredPct: spec.supermajorityRequiredPct,
      status: 'ON_FLOOR',
    };
  });
}

/** Computes weighted vote tallies & supermajority pass threshold for a resolution. */
export function computeSummitVoteTally(resolution: SummitResolution): {
  supportWeight: number;
  undecidedWeight: number;
  opposeWeight: number;
  totalWeight: number;
  supportPct: number;
  meetsThreshold: boolean;
} {
  let supportWeight = 0;
  let undecidedWeight = 0;
  let opposeWeight = 0;

  for (const vote of resolution.delegateVotes) {
    if (vote.stance === 'SUPPORT') supportWeight += vote.votingWeight;
    else if (vote.stance === 'UNDECIDED') undecidedWeight += vote.votingWeight;
    else opposeWeight += vote.votingWeight;
  }

  const totalWeight = Math.max(1, supportWeight + undecidedWeight + opposeWeight);
  const supportPct = Math.round((supportWeight / totalWeight) * 100);
  return {
    supportWeight,
    undecidedWeight,
    opposeWeight,
    totalWeight,
    supportPct,
    meetsThreshold: supportPct >= resolution.supermajorityRequiredPct,
  };
}

/**
 * Grants a targeted regional exemption (concedes minor opposition, flips OPPOSE -> UNDECIDED
 * or UNDECIDED -> SUPPORT at lower treasury cost but slight public-trust trade-off).
 */
export function grantRegionalExemption(
  resolution: SummitResolution,
  region: TravelRegion
): {
  updatedResolution: SummitResolution;
  costUsd: number;
  trustDelta: number;
  headline: string;
  body: string;
} {
  const updatedVotes = resolution.delegateVotes.map((vote) => {
    if (vote.region !== region) return vote;
    const nextStance: DelegateStance =
      vote.stance === 'OPPOSE' ? 'UNDECIDED' : 'SUPPORT';
    return {
      ...vote,
      stance: nextStance,
      keyConcern: `Granted seasonal transitional exemption by the Commissioner.`,
    };
  });
  return {
    updatedResolution: { ...resolution, delegateVotes: updatedVotes },
    costUsd: EXEMPTION_COST_USD,
    trustDelta: -1,
    headline: `Summit Exemption Granted (${SUMMIT_REGION_LABELS[region]})`,
    body: `Transitional carve-out eased resistance on "${resolution.title}" (180k administrative reserve).`,
  };
}

/**
 * Commits travel/lab modernization subsidy from treasury to flip an UNDECIDED or OPPOSE bloc
 * directly to SUPPORT.
 */
export function commitSummitSubsidy(
  resolution: SummitResolution,
  region: TravelRegion
): {
  updatedResolution: SummitResolution;
  costUsd: number;
  trustDelta: number;
  headline: string;
  body: string;
} {
  const updatedVotes = resolution.delegateVotes.map((vote) => {
    if (vote.region !== region) return vote;
    return {
      ...vote,
      stance: 'SUPPORT' as DelegateStance,
      keyConcern: `Committed travel/lab modernization subsidy; bloc pledged SUPPORT.`,
    };
  });
  return {
    updatedResolution: { ...resolution, delegateVotes: updatedVotes },
    costUsd: SUBSIDY_COST_USD,
    trustDelta: 1,
    headline: `Summit Lab & Travel Subsidy Approved (${SUMMIT_REGION_LABELS[region]})`,
    body: `Modernization grant flipped ${SUMMIT_REGION_LABELS[region]} behind "${resolution.title}".`,
  };
}

/** Executes the formal floor vote on a SummitResolution. */
export function callSummitFloorVote(resolution: SummitResolution): {
  updatedResolution: SummitResolution;
  ratified: boolean;
  supportPct: number;
  policyCategory: PolicyCategory;
  trustDelta: number;
  welfareDelta: number;
  headline: string;
  body: string;
} {
  const tally = computeSummitVoteTally(resolution);
  const ratified = tally.meetsThreshold;
  const policyCategory = RESOLUTION_TO_POLICY_CATEGORY[resolution.category];

  return {
    updatedResolution: {
      ...resolution,
      status: ratified ? 'RATIFIED' : 'DEFEATED',
    },
    ratified,
    supportPct: tally.supportPct,
    policyCategory,
    trustDelta: ratified ? 4 : -2,
    welfareDelta: ratified && resolution.targetStrictness === 'STRICT' ? 3 : 0,
    headline: ratified
      ? `TREATY RATIFIED (${tally.supportPct}%): ${RESOLUTION_CATEGORY_LABELS[resolution.category]}`
      : `Summit Bill Defeated (${tally.supportPct}%): ${RESOLUTION_CATEGORY_LABELS[resolution.category]}`,
    body: ratified
      ? `Supermajority (${resolution.supermajorityRequiredPct}% req.) reached. RulebookPolicy ${policyCategory} harmonized to ${resolution.targetStrictness}.`
      : `Fell short of ${resolution.supermajorityRequiredPct}% supermajority (${tally.supportWeight}/${tally.totalWeight} weighted votes).`,
  };
}

/** Computes integrity pillar bonus for auditAndReportEngine.ts based on ratified treaties. */
export function computeSummitIntegrityBonus(resolutions?: SummitResolution[]): number {
  if (!resolutions || resolutions.length === 0) return 0;
  const ratified = resolutions.filter((r) => r.status === 'RATIFIED').length;
  return clamp(ratified * 2, 0, 8);
}

/** Creates a contextual PressConferenceSession tied to live league events. */
export function createPressConferenceSession(params: {
  id: string;
  seasonYear: number;
  week: number;
  topic: PressQuestionTopic;
  headline: string;
  outletName: string;
  reporterName: string;
  promptQuestion: string;
}): PressConferenceSession {
  const { id, seasonYear, week, topic, headline, outletName, reporterName, promptQuestion } =
    params;

  const optionBank: Record<PressQuestionTopic, PressConferenceSession['options']> = {
    ANTI_DOPING_OR_INTEGRITY: [
      {
        id: `${id}_opt_trans`,
        label: 'Publish full lab timeline',
        tone: 'TRANSPARENT',
        quotePreview: 'We are releasing every chain-of-custody timestamp today. Clean sport cannot hide behind closed doors.',
        publicTrustDelta: 4,
        horseWelfareDelta: 2,
        syndicateSatisfactionDelta: -2,
        boardConfidenceDelta: 3,
      },
      {
        id: `${id}_opt_def`,
        label: 'Remind press of due process',
        tone: 'DEFENSIVE',
        quotePreview: 'One adverse analytical report does not indict an entire backstretch. We respect pending appeals.',
        publicTrustDelta: -2,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 3,
        boardConfidenceDelta: -1,
      },
      {
        id: `${id}_opt_ref`,
        label: 'Promise expanded out-of-comp raids',
        tone: 'REFORMIST',
        quotePreview: 'Effective immediately, we are doubling unannounced barn sweeps and tightening passport triggers.',
        publicTrustDelta: 5,
        horseWelfareDelta: 3,
        syndicateSatisfactionDelta: -4,
        boardConfidenceDelta: 2,
      },
      {
        id: `${id}_opt_comm`,
        label: 'Stress retail wagering confidence',
        tone: 'COMMERCIAL',
        quotePreview: 'Our integrity feed worked exactly as sponsors and bettors expect—catching anomalies before payout drift.',
        publicTrustDelta: 1,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 2,
        boardConfidenceDelta: 2,
      },
    ],
    TRACK_RECORD_OR_TRIPLE_CROWN: [
      {
        id: `${id}_opt_trans`,
        label: 'Credit track crew & timing data',
        tone: 'TRANSPARENT',
        quotePreview: 'Telemetry confirms the surface played fair and true. Credit belongs to the superintendents and horse.',
        publicTrustDelta: 2,
        horseWelfareDelta: 1,
        syndicateSatisfactionDelta: 1,
        boardConfidenceDelta: 2,
      },
      {
        id: `${id}_opt_def`,
        label: 'Dismiss "fast-track" speculation',
        tone: 'DEFENSIVE',
        quotePreview: 'Every great champion faces surface skepticism. The stopwatch and vet clearance both stand on merit.',
        publicTrustDelta: -1,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 2,
        boardConfidenceDelta: 0,
      },
      {
        id: `${id}_opt_ref`,
        label: 'Pair acclaim with welfare review',
        tone: 'REFORMIST',
        quotePreview: 'Historic speed demands historic care—we are logging full recovery biometrics after this performance.',
        publicTrustDelta: 3,
        horseWelfareDelta: 3,
        syndicateSatisfactionDelta: -1,
        boardConfidenceDelta: 2,
      },
      {
        id: `${id}_opt_comm`,
        label: 'Promote global broadcast showcase',
        tone: 'COMMERCIAL',
        quotePreview: 'Moments like this sell out grandstands worldwide and remind international syndicates why they invest here.',
        publicTrustDelta: 2,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 4,
        boardConfidenceDelta: 3,
      },
    ],
    LABOR_DISPUTE: [
      {
        id: `${id}_opt_trans`,
        label: 'Open dormitory audit books',
        tone: 'TRANSPARENT',
        quotePreview: 'I will walk every backstretch dormitory with the press this week and publish the remediation schedule.',
        publicTrustDelta: 3,
        horseWelfareDelta: 2,
        syndicateSatisfactionDelta: -2,
        boardConfidenceDelta: 1,
      },
      {
        id: `${id}_opt_def`,
        label: 'Defend current wage budgets',
        tone: 'DEFENSIVE',
        quotePreview: 'Tracks operate on tight margins; sudden double-digit mandates jeopardize regional cards and purses.',
        publicTrustDelta: -3,
        horseWelfareDelta: -1,
        syndicateSatisfactionDelta: 3,
        boardConfidenceDelta: -2,
      },
      {
        id: `${id}_opt_ref`,
        label: 'Commit to binding CBA reform',
        tone: 'REFORMIST',
        quotePreview: 'The people caring for our equine athletes deserve safe housing and modern health parity—negotiations start now.',
        publicTrustDelta: 4,
        horseWelfareDelta: 3,
        syndicateSatisfactionDelta: -3,
        boardConfidenceDelta: 2,
      },
      {
        id: `${id}_opt_comm`,
        label: 'Reassure simulcast partners',
        tone: 'COMMERCIAL',
        quotePreview: 'Contingency gate crews are briefed so flagship Grade 1 post times remain protected for global viewers.',
        publicTrustDelta: 0,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 2,
        boardConfidenceDelta: 2,
      },
    ],
    WEATHER_OR_SCRATCH: [
      {
        id: `${id}_opt_trans`,
        label: 'Explain stewards precedent shift',
        tone: 'TRANSPARENT',
        quotePreview: 'Here is why this ruling diverged from earlier precedent—unique contact geometry forced a fresh look.',
        publicTrustDelta: 3,
        horseWelfareDelta: 1,
        syndicateSatisfactionDelta: -1,
        boardConfidenceDelta: 1,
      },
      {
        id: `${id}_opt_def`,
        label: 'Back stewards autonomy firmly',
        tone: 'DEFENSIVE',
        quotePreview: 'Judgment calls happen in seconds; second-guessing our booth from outside the stand weakens authority.',
        publicTrustDelta: -2,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 2,
        boardConfidenceDelta: 0,
      },
      {
        id: `${id}_opt_ref`,
        label: 'Propose codified film-room rule',
        tone: 'REFORMIST',
        quotePreview: 'We will codify clear lane-crowding thresholds ahead of next season so every rider knows the exact standard.',
        publicTrustDelta: 4,
        horseWelfareDelta: 2,
        syndicateSatisfactionDelta: 0,
        boardConfidenceDelta: 3,
      },
      {
        id: `${id}_opt_comm`,
        label: 'Focus on betting-pool certainty',
        tone: 'COMMERCIAL',
        quotePreview: 'Consistent official calls keep retail bettors coming back to exotic pools week after week.',
        publicTrustDelta: 1,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 2,
        boardConfidenceDelta: 2,
      },
    ],
    SUMMIT_POLICY: [
      {
        id: `${id}_opt_trans`,
        label: 'Release regional vote breakdown',
        tone: 'TRANSPARENT',
        quotePreview: 'Every regional bloc put its concerns on the table. Fans and horsemen deserve to see how consensus is forged.',
        publicTrustDelta: 3,
        horseWelfareDelta: 1,
        syndicateSatisfactionDelta: 0,
        boardConfidenceDelta: 2,
      },
      {
        id: `${id}_opt_def`,
        label: 'Defend sovereign exemptions',
        tone: 'DEFENSIVE',
        quotePreview: 'Global harmonization cannot erase local heritage overnight—phased exemptions protect active racecourses.',
        publicTrustDelta: -1,
        horseWelfareDelta: -1,
        syndicateSatisfactionDelta: 3,
        boardConfidenceDelta: 0,
      },
      {
        id: `${id}_opt_ref`,
        label: 'Champion universal strict code',
        tone: 'REFORMIST',
        quotePreview: 'Horses fly across oceans every month. One strict, unmistakable welfare rulebook is the only sustainable future.',
        publicTrustDelta: 5,
        horseWelfareDelta: 3,
        syndicateSatisfactionDelta: -3,
        boardConfidenceDelta: 3,
      },
      {
        id: `${id}_opt_comm`,
        label: 'Pitch global handle upside',
        tone: 'COMMERCIAL',
        quotePreview: 'Harmonized rules unlock cross-border commingled pools and stronger broadcast rights packages globally.',
        publicTrustDelta: 1,
        horseWelfareDelta: 0,
        syndicateSatisfactionDelta: 3,
        boardConfidenceDelta: 3,
      },
    ],
  };

  return {
    id,
    week,
    seasonYear,
    headline,
    topic,
    outletName,
    reporterName,
    promptQuestion,
    options: optionBank[topic],
    chosenOptionId: null,
    status: 'PENDING',
  };
}

/** Seeds an opening-season press briefing so the Press Conference Room is immediately playable. */
export function createStarterPressSessions(seasonYear: number): PressConferenceSession[] {
  return [
    createPressConferenceSession({
      id: `press_boot_${seasonYear}_w1`,
      seasonYear,
      week: 1,
      topic: 'SUMMIT_POLICY',
      headline: `Global Stewards Convene Ahead of Season ${seasonYear}`,
      outletName: 'International Turf Chronicle',
      reporterName: 'Claire Haverford',
      promptQuestion: `Commissioner, four harmonization resolutions are on the floor this season. Are you prepared to push strict medication and whip standards even if major racing blocs threaten to walk away?`,
    }),
  ];
}
