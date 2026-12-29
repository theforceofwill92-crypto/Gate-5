/**
 * Turf & Track Commissioner — On-Track Hospitality, Sponsorship & Anti-Doping Lab Types
 * Strict TypeScript schemas covering tiered venue attendance, marquee race sponsorships,
 * equine biological passports, and chain-of-custody A/B split-sample testing.
 */

export type HospitalityTier =
  | 'GENERAL_ADMISSION'
  | 'GRANDSTAND_RESERVED'
  | 'TURF_CLUB_DINING'
  | 'OWNERS_PRIVATE_SUITES';

export interface VenueHospitalityProfile {
  racecourseId: string;
  totalCapacity: number;
  tierCapacities: Record<HospitalityTier, number>;
  avgTicketPriceUsd: Record<HospitalityTier, number>;
  /** Venue hospitality modernization level (1–5). */
  hospitalityUpgradeLevel: number;
  lastAttendance: number;
  lastGateRevenueUsd: number;
}

export type SponsorSector =
  | 'LUXURY_TIMEPIECE'
  | 'THOROUGHBRED_INSURANCE'
  | 'BOURBON_DISTILLERY'
  | 'PRIVATE_AVIATION'
  | 'AGRI_SCIENCE';

export type SponsorDealStatus =
  | 'ACTIVE'
  | 'BONUS_EARNED'
  | 'BREACHED_MORALITY_CLAUSE';

export interface MarqueeSponsorDeal {
  id: string;
  brandName: string;
  sector: SponsorSector;
  sponsoredRaceId: string;
  titleFeeUsd: number;
  minAttendanceTarget: number;
  minIntegrityScore: number;
  activationBonusUsd: number;
  status: SponsorDealStatus;
}

export type PassportRiskBand = 'NORMAL' | 'ELEVATED_WATCH' | 'FLAGGED';

export interface BiologicalPassport {
  horseId: string;
  baselineHematocritPct: number;
  baselineCortisolIndex: number;
  lastOutOfCompWeek: number | null;
  /** Standard deviations above/below baseline longitudinal marker. */
  anomalyZScore: number;
  riskBand: PassportRiskBand;
}

export type SampleCollectionType =
  | 'OUT_OF_COMPETITION_BARN'
  | 'POST_RACE_TEST_BARN'
  | 'HAIR_FOLLICLE_ARCHIVE';

export type ASampleResult =
  | 'NEGATIVE'
  | 'ATYPICAL_FINDING'
  | 'ADVERSE_ANALYTICAL';

export type BSampleStatus =
  | 'NOT_REQUESTED'
  | 'PENDING_SPLIT'
  | 'CONFIRMED_POSITIVE'
  | 'CLEARED_NEGATIVE';

export interface AntiDopingSample {
  id: string;
  horseId: string;
  trainerId: string;
  week: number;
  collectionType: SampleCollectionType;
  chainOfCustodyCode: string;
  aSampleResult: ASampleResult;
  bSampleStatus: BSampleStatus;
  detectedSubstanceClass: string | null;
  provisionalSuspensionActive: boolean;
}
