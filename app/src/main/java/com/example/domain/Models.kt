package com.example.domain

enum class Discipline(
    val displayName: String,
    val shortCode: String,
    val defaultSurface: SurfaceType,
    val isJump: Boolean = false,
    val isHarness: Boolean = false,
    val isSprint: Boolean = false
) {
    FLAT_TURF("Flat · Turf", "FLT-T", SurfaceType.TURF),
    FLAT_DIRT("Flat · Dirt", "FLT-D", SurfaceType.DIRT),
    STEEPLECHASE("Steeplechase", "STPL", SurfaceType.TURF, isJump = true),
    HURDLE("Hurdle", "HRDL", SurfaceType.TURF, isJump = true),
    HARNESS_TROT("Harness · Trot", "HRN-T", SurfaceType.LIMESTONE_OVAL, isHarness = true),
    HARNESS_PACE("Harness · Pace", "HRN-P", SurfaceType.LIMESTONE_OVAL, isHarness = true),
    QUARTER_HORSE("Quarter Sprint", "QTR-S", SurfaceType.DIRT, isSprint = true);

    val categoryLabel: String
        get() = when (this) {
            FLAT_TURF, FLAT_DIRT -> "Flat"
            STEEPLECHASE, HURDLE -> "National Hunt"
            HARNESS_TROT, HARNESS_PACE -> "Harness"
            QUARTER_HORSE -> "Quarter Horse"
        }
}

enum class SurfaceType(val displayName: String) {
    TURF("Turf"),
    DIRT("Dirt"),
    LIMESTONE_OVAL("Limestone")
}

enum class GoingCondition(
    val displayName: String,
    val shortLabel: String,
    val speedFactor: Double,
    val staminaDrainFactor: Double,
    val errorRiskFactor: Double
) {
    FIRM("Firm / Fast", "FIRM", 1.03, 0.96, 0.85),
    GOOD("Good", "GOOD", 1.00, 1.00, 1.00),
    GOOD_TO_SOFT("Good to Soft", "G-SFT", 0.975, 1.05, 1.12),
    SOFT("Soft", "SOFT", 0.945, 1.12, 1.28),
    HEAVY("Heavy", "HEAVY", 0.905, 1.22, 1.48),
    MUDDY("Muddy / Sloppy", "MUDDY", 0.915, 1.20, 1.42)
}

enum class RunningStyle(val displayName: String, val shortCode: String) {
    FRONT_RUNNER("Front Runner", "FR"),
    PRESSER("Presser", "PR"),
    STALKER("Stalker", "ST"),
    CLOSER("Closer", "CL")
}

enum class TrackGeometry(val displayName: String, val turnFactor: Double) {
    OVAL_LEFT("Left Oval", 1.0),
    OVAL_RIGHT("Right Oval", 1.02),
    STRAIGHT_CHUTE("Straight Chute", 0.0),
    FIGURE_EIGHT_JUMPS("Figure-8 Jumps", 1.25)
}

enum class PurseTier(val displayName: String, val badge: String, val minPurse: Int, val maxPurse: Int) {
    MAIDEN("Maiden", "MDN", 18_000, 32_000),
    ALLOWANCE("Allowance", "ALW", 40_000, 72_000),
    LISTED("Listed Stakes", "LST", 85_000, 140_000),
    GROUP_3("Group III", "G3", 175_000, 260_000),
    GROUP_2("Group II", "G2", 320_000, 480_000),
    GROUP_1("Group I", "G1", 650_000, 1_200_000)
}

enum class WeatherType(val displayName: String) {
    CLEAR("Clear Skies"),
    OVERCAST("Overcast"),
    LIGHT_RAIN("Light Rain"),
    HEAVY_RAIN("Heavy Rain"),
    MORNING_MIST("Morning Mist")
}

enum class InquiryStatus(val displayName: String) {
    PENDING("Pending Review"),
    UPHELD_DQ("Objection Upheld · DQ"),
    DISMISSED("Dismissed · Result Stands"),
    FINED_ONLY("Penalty Fine · Order Stands")
}

enum class InquiryReason(val displayName: String) {
    INTERFERENCE_CHECK("Interference & Check"),
    CROSSING_RAIL("Illegal Crossing"),
    WHIP_USE_REVIEW("Crop Limit Breach"),
    EXCESSIVE_DRIFT("Late Drift / Bumping"),
    GAIT_BREAK_GAIN("Gait-Break Advantage"),
    FALSE_START_PROTEST("Start Obstruction")
}

enum class RaceStatus {
    SCHEDULED,
    COMPLETED
}

enum class RaceEventKind {
    PACE_SURGE,
    TRAFFIC_BLOCK,
    GROUND_LOSS,
    JUMP_CLEAN,
    JUMP_STUMBLE,
    FALL_UNSEATED,
    GAIT_BREAK,
    DRIFT_INTERFERENCE,
    PHOTO_FINISH,
    STRONG_FINISH
}

data class Bloodline(
    val sire: String,
    val dam: String,
    val damsire: String,
    val dosageIndex: Double
) {
    val pedigreeLine: String get() = "$sire × $dam ($damsire)"
}

data class Horse(
    val id: String,
    val name: String,
    val age: Int,
    val sex: String, // C, F, G, H, M
    val coatColor: String,
    val discipline: Discipline,
    val preferredSurface: SurfaceType,
    val preferredGoing: GoingCondition,
    val runningStyle: RunningStyle,
    val speed: Int,
    val stamina: Int,
    val acceleration: Int,
    val jumping: Int,
    val gait: Int,
    val courage: Int,
    val soundness: Int,
    val formScore: Int,
    val weightLbs: Int,
    val bloodline: Bloodline,
    val trainerId: String,
    val ownerId: String,
    val starts: Int,
    val wins: Int,
    val places: Int,
    val shows: Int,
    val careerEarnings: Long,
    val silkColorHex: Long,
    val fatigue: Int = 0,
    val suspendedDays: Int = 0,
    val recentPositions: List<Int> = emptyList()
) {
    val overallRating: Int
        get() = when {
            discipline.isJump -> ((speed * 0.25) + (stamina * 0.28) + (jumping * 0.30) + (courage * 0.17)).toInt()
            discipline.isHarness -> ((speed * 0.30) + (stamina * 0.25) + (gait * 0.30) + (courage * 0.15)).toInt()
            discipline.isSprint -> ((speed * 0.45) + (acceleration * 0.35) + (courage * 0.20)).toInt()
            else -> ((speed * 0.36) + (stamina * 0.30) + (acceleration * 0.18) + (courage * 0.16)).toInt()
        }

    val formString: String
        get() = if (recentPositions.isEmpty()) "—" else recentPositions.takeLast(5).joinToString("-")
}

data class Jockey(
    val id: String,
    val name: String,
    val initials: String,
    val isDriver: Boolean,
    val skill: Int,
    val paceJudgment: Int,
    val finishStrength: Int,
    val integrityRating: Int,
    val wins: Int,
    val starts: Int,
    val suspendedDays: Int = 0
) {
    val winRatePct: Double get() = if (starts == 0) 0.0 else (wins * 100.0) / starts
}

data class Trainer(
    val id: String,
    val name: String,
    val stableName: String,
    val specialty: Discipline,
    val conditioning: Int,
    val tactics: Int,
    val integrityRating: Int,
    val wins: Int,
    val starts: Int,
    val finesTotal: Long = 0
)

data class OwnerSyndicate(
    val id: String,
    val name: String,
    val emblemCode: String,
    val primaryColorHex: Long,
    val prestige: Int,
    val treasury: Long
)

data class Racecourse(
    val id: String,
    val name: String,
    val location: String,
    val geometry: TrackGeometry,
    val surface: SurfaceType,
    val lengthFurlongs: Double,
    val railBias: Double, // positive favors inside rail
    val purseTier: PurseTier,
    val currentGoing: GoingCondition,
    val weather: WeatherType,
    val drainageRating: Int,
    val safetyScore: Int,
    val maintenanceCostPerDay: Long,
    val licenseActive: Boolean,
    val trackRecordSeconds: Double
)

data class RaceEntry(
    val horseId: String,
    val jockeyId: String,
    val postPosition: Int,
    val morningLineDecimal: Double,
    val fractionalOddsLabel: String,
    val carriedWeightLbs: Int
)

data class RaceEvent(
    val furlong: Double,
    val horseId: String,
    val horseName: String,
    val kind: RaceEventKind,
    val description: String,
    val severity: Int // 1 info, 2 caution, 3 critical
)

data class RunnerTickState(
    val horseId: String,
    val horseName: String,
    val postPosition: Int,
    val silkColorHex: Long,
    val distanceFurlongs: Double,
    val lane: Int, // 1..5
    val speedFps: Double,
    val energyLeft: Double, // 0..100
    val isStumbled: Boolean,
    val isBreakingGait: Boolean,
    val isBlocked: Boolean,
    val isUnseated: Boolean,
    val groundLossFeet: Double
)

data class FurlongTick(
    val tickIndex: Int,
    val elapsedSeconds: Double,
    val leaderFurlong: Double,
    val positions: List<RunnerTickState>,
    val events: List<RaceEvent>
)

data class RunnerFinish(
    val horseId: String,
    val horseName: String,
    val jockeyId: String,
    val jockeyName: String,
    val postPosition: Int,
    val finishPosition: Int,
    val placedPosition: Int, // changes if DQ'd by Stewards
    val timeSeconds: Double,
    val marginLengths: Double,
    val splitSeconds: List<Double>,
    val morningLineLabel: String,
    val silkColorHex: Long,
    val peakSpeedMph: Double,
    val groundLossFeet: Double,
    val errorsCount: Int,
    val dqApplied: Boolean,
    val unseated: Boolean,
    val purseEarned: Long,
    val note: String
)

data class RaceResult(
    val raceId: String,
    val finishedAtMillis: Long,
    val isPhotoFinish: Boolean,
    val photoMarginInches: Double,
    val totalTimeSeconds: Double,
    val fractionalMarkers: List<String>,
    val fractionalTimes: List<Double>,
    val finalOrder: List<RunnerFinish>,
    val events: List<RaceEvent>,
    val ticks: List<FurlongTick>,
    val hasStewardsInquiry: Boolean,
    val inquiryId: String?
)

data class Race(
    val id: String,
    val cardNumber: Int,
    val name: String,
    val courseId: String,
    val discipline: Discipline,
    val distanceFurlongs: Double,
    val purseTier: PurseTier,
    val purseAmount: Long,
    val going: GoingCondition,
    val scheduledDay: Int,
    val entries: List<RaceEntry>,
    val status: RaceStatus = RaceStatus.SCHEDULED,
    val result: RaceResult? = null
)

data class StewardsInquiry(
    val id: String,
    val raceId: String,
    val raceName: String,
    val courseName: String,
    val day: Int,
    val reason: InquiryReason,
    val offendingHorseId: String,
    val offendingHorseName: String,
    val affectedHorseId: String,
    val affectedHorseName: String,
    val offendingJockeyId: String,
    val offendingJockeyName: String,
    val summary: String,
    val evidenceLines: List<String>,
    val recommendedAction: String,
    val status: InquiryStatus = InquiryStatus.PENDING,
    val rulingNotes: String = "",
    val fineAmount: Long = 0,
    val suspensionDays: Int = 0,
    val resolvedDay: Int? = null
)

data class CommissionerNotice(
    val id: String,
    val day: Int,
    val title: String,
    val body: String,
    val severity: Int // 1 info, 2 alert, 3 critical
)

data class GameState(
    val version: Int = 1,
    val saveName: String = "Season Charter I",
    val savedAtMillis: Long = System.currentTimeMillis(),
    val season: Int = 1,
    val day: Int = 1,
    val commissionerName: String = "A. Holloway, Esq.",
    val treasury: Long = 4_250_000L,
    val integrityIndex: Int = 88,
    val reputation: Int = 74,
    val fanAttendanceIndex: Int = 79,
    val activeCourseId: String = "crs_ascot",
    val horses: List<Horse>,
    val jockeys: List<Jockey>,
    val trainers: List<Trainer>,
    val owners: List<OwnerSyndicate>,
    val courses: List<Racecourse>,
    val raceCard: List<Race>,
    val completedRaces: List<Race>,
    val inquiries: List<StewardsInquiry>,
    val notices: List<CommissionerNotice>,
    val seasonPursesPaid: Long = 0L,
    val totalRacesRun: Int = 0,
    val totalInquiriesResolved: Int = 0,
    val rngSeed: Long = 20261221L
)

data class SlotInfo(
    val slotNumber: Int,
    val exists: Boolean,
    val saveName: String = "Empty Slot",
    val season: Int = 0,
    val day: Int = 0,
    val treasury: Long = 0L,
    val integrityIndex: Int = 0,
    val totalRacesRun: Int = 0,
    val savedAtMillis: Long = 0L
)
