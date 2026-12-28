package com.example.domain

import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.random.Random

object WorldSeed {

    private val silkPalette = listOf(
        0xFFA62639L, 0xFF1D4E89L, 0xFF1F6F4EL, 0xFFD4A017L, 0xFF6A2E5CL,
        0xFF1E6E78L, 0xFF9C4A22L, 0xFF1E2D4AL, 0xFF4B5563L, 0xFF6B1D2AL
    )

    fun createNewGame(
        commissionerName: String = "A. Holloway, Esq.",
        saveName: String = "Season Charter I",
        seed: Long = 20261221L
    ): GameState {
        val rng = Random(seed)

        val courses = listOf(
            Racecourse(
                id = "crs_ascot",
                name = "Royal Ascot Park",
                location = "Berkshire Downs",
                geometry = TrackGeometry.OVAL_RIGHT,
                surface = SurfaceType.TURF,
                lengthFurlongs = 12.0,
                railBias = 0.08,
                purseTier = PurseTier.GROUP_1,
                currentGoing = GoingCondition.GOOD,
                weather = WeatherType.CLEAR,
                drainageRating = 89,
                safetyScore = 94,
                maintenanceCostPerDay = 38_000L,
                licenseActive = true,
                trackRecordSeconds = 114.2
            ),
            Racecourse(
                id = "crs_churchill",
                name = "Churchill Ridge",
                location = "Louisville Basin",
                geometry = TrackGeometry.OVAL_LEFT,
                surface = SurfaceType.DIRT,
                lengthFurlongs = 10.0,
                railBias = 0.12,
                purseTier = PurseTier.GROUP_1,
                currentGoing = GoingCondition.FIRM,
                weather = WeatherType.OVERCAST,
                drainageRating = 84,
                safetyScore = 91,
                maintenanceCostPerDay = 34_000L,
                licenseActive = true,
                trackRecordSeconds = 118.6
            ),
            Racecourse(
                id = "crs_aintree",
                name = "Aintree Vale",
                location = "Mersey Meadows",
                geometry = TrackGeometry.FIGURE_EIGHT_JUMPS,
                surface = SurfaceType.TURF,
                lengthFurlongs = 20.0,
                railBias = 0.04,
                purseTier = PurseTier.GROUP_2,
                currentGoing = GoingCondition.GOOD_TO_SOFT,
                weather = WeatherType.MORNING_MIST,
                drainageRating = 78,
                safetyScore = 88,
                maintenanceCostPerDay = 29_500L,
                licenseActive = true,
                trackRecordSeconds = 264.8
            ),
            Racecourse(
                id = "crs_meadowlands",
                name = "Meadowlands Basin",
                location = "Hackensack Oval",
                geometry = TrackGeometry.OVAL_LEFT,
                surface = SurfaceType.LIMESTONE_OVAL,
                lengthFurlongs = 8.0,
                railBias = 0.14,
                purseTier = PurseTier.GROUP_3,
                currentGoing = GoingCondition.GOOD,
                weather = WeatherType.CLEAR,
                drainageRating = 91,
                safetyScore = 93,
                maintenanceCostPerDay = 24_000L,
                licenseActive = true,
                trackRecordSeconds = 108.4
            ),
            Racecourse(
                id = "crs_ruidoso",
                name = "Ruidoso Straight",
                location = "High Plains Mesa",
                geometry = TrackGeometry.STRAIGHT_CHUTE,
                surface = SurfaceType.DIRT,
                lengthFurlongs = 2.0,
                railBias = 0.02,
                purseTier = PurseTier.LISTED,
                currentGoing = GoingCondition.FIRM,
                weather = WeatherType.CLEAR,
                drainageRating = 86,
                safetyScore = 90,
                maintenanceCostPerDay = 18_000L,
                licenseActive = true,
                trackRecordSeconds = 19.6
            ),
            Racecourse(
                id = "crs_newmarket",
                name = "Newmarket Heath",
                location = "Suffolk Ridge",
                geometry = TrackGeometry.OVAL_RIGHT,
                surface = SurfaceType.TURF,
                lengthFurlongs = 10.0,
                railBias = 0.05,
                purseTier = PurseTier.GROUP_2,
                currentGoing = GoingCondition.SOFT,
                weather = WeatherType.LIGHT_RAIN,
                drainageRating = 82,
                safetyScore = 92,
                maintenanceCostPerDay = 27_000L,
                licenseActive = true,
                trackRecordSeconds = 95.8
            )
        )

        val owners = listOf(
            OwnerSyndicate("own_harrington", "Harrington Bloodstock", "HB", 0xFFA62639L, 92, 6_800_000L),
            OwnerSyndicate("own_vandenberg", "Vandenberg Turf Trust", "VT", 0xFF1D4E89L, 88, 5_400_000L),
            OwnerSyndicate("own_kilkenny", "Kilkenny Racing Club", "KR", 0xFF1F6F4EL, 85, 3_900_000L),
            OwnerSyndicate("own_stjames", "St. James Thoroughbreds", "SJ", 0xFFD4A017L, 90, 7_200_000L),
            OwnerSyndicate("own_bluegrass", "Bluegrass Legacy", "BL", 0xFF6A2E5CL, 83, 4_100_000L),
            OwnerSyndicate("own_ashford", "Ashford Manor Stables", "AM", 0xFF1E6E78L, 79, 2_800_000L),
            OwnerSyndicate("own_calderwood", "Calderwood Harness Co.", "CH", 0xFF9C4A22L, 81, 3_200_000L),
            OwnerSyndicate("own_highplains", "High Plains Quarter", "HP", 0xFF1E2D4AL, 77, 2_450_000L)
        )

        val trainers = listOf(
            Trainer("trn_1", "Sir Nigel Pembroke", "Pembroke Yard", Discipline.FLAT_TURF, 92, 90, 94, 48, 210),
            Trainer("trn_2", "Eleanor Whitmore", "Whitmore Downs", Discipline.FLAT_TURF, 88, 86, 91, 36, 178),
            Trainer("trn_3", "Marcus Vance", "Bluegrass Barn 4", Discipline.FLAT_DIRT, 90, 89, 82, 52, 240, 12_500L),
            Trainer("trn_4", "Clara O'Sullivan", "Emerald Oaks", Discipline.STEEPLECHASE, 89, 84, 93, 29, 140),
            Trainer("trn_5", "Gareth Llewellyn", "Brecon Chase", Discipline.HURDLE, 85, 86, 89, 24, 132),
            Trainer("trn_6", "Henrik Lindholm", "Pinehurst Sulky", Discipline.HARNESS_TROT, 88, 91, 90, 41, 185),
            Trainer("trn_7", "Derrick Callahan", "Redwood Pacing", Discipline.HARNESS_PACE, 86, 84, 86, 33, 162, 4_000L),
            Trainer("trn_8", "Sofia Montoya", "Mesa Sprint Barn", Discipline.QUARTER_HORSE, 87, 88, 88, 38, 170),
            Trainer("trn_9", "Julian Sterling", "Sterling Lodge", Discipline.FLAT_DIRT, 81, 80, 79, 19, 120, 7_500L),
            Trainer("trn_10", "Beatrice Mercer", "Cotswold Turf", Discipline.FLAT_TURF, 84, 83, 95, 22, 114)
        )

        val jockeys = listOf(
            Jockey("jky_1", "Arthur Pendelton", "AP", false, 92, 91, 93, 95, 64, 290),
            Jockey("jky_2", "Liam Gallagher", "LG", false, 89, 87, 90, 86, 51, 260),
            Jockey("jky_3", "Camille Laurent", "CL", false, 91, 93, 88, 94, 58, 255),
            Jockey("jky_4", "Devon Brooks", "DB", false, 86, 84, 89, 82, 42, 235),
            Jockey("jky_5", "Rory McAllister", "RM", false, 88, 85, 87, 91, 35, 190),
            Jockey("jky_6", "Fiona Walsh", "FW", false, 84, 88, 83, 93, 29, 175),
            Jockey("jky_7", "Mateo Alvarez", "MA", false, 87, 86, 91, 84, 49, 240),
            Jockey("jky_8", "Owen Pritchard", "OP", false, 83, 81, 85, 89, 26, 168),
            Jockey("jky_9", "Haruto Sato", "HS", false, 90, 89, 88, 96, 44, 198),
            Jockey("jky_10", "Trevor Vance", "TV", false, 82, 79, 86, 76, 31, 210),
            Jockey("jky_11", "Soren Halvorsen", "SH", true, 90, 92, 87, 93, 53, 230),
            Jockey("jky_12", "Grant Miller", "GM", true, 86, 85, 88, 87, 39, 195),
            Jockey("jky_13", "Elena Kovacs", "EK", true, 88, 89, 86, 91, 41, 188),
            Jockey("jky_14", "Caleb Mercer", "CM", true, 84, 82, 85, 85, 28, 172)
        )

        val horses = buildInitialHorses(owners, trainers, rng)
        val initialCard = generateRaceCard(day = 1, courses = courses, horses = horses, jockeys = jockeys, rng = rng)

        val openingNotices = listOf(
            CommissionerNotice(
                id = "ntc_open_1",
                day = 1,
                title = "Spring Charter Convenes",
                body = "All six licensed racecourses passed winter drainage & rail inspections. 42 horses registered across Flat, National Hunt, Harness, and Quarter Sprint divisions.",
                severity = 1
            ),
            CommissionerNotice(
                id = "ntc_open_2",
                day = 1,
                title = "Going Advisory — Newmarket Heath",
                body = "Light overnight rain softened the turf at Newmarket Heath (Soft). Monitor jump & turf endurance metrics during heavy-track cards.",
                severity = 2
            )
        )

        return GameState(
            saveName = saveName,
            season = 1,
            day = 1,
            commissionerName = commissionerName,
            treasury = 4_250_000L,
            integrityIndex = 88,
            reputation = 74,
            fanAttendanceIndex = 79,
            activeCourseId = courses.first().id,
            horses = horses,
            jockeys = jockeys,
            trainers = trainers,
            owners = owners,
            courses = courses,
            raceCard = initialCard,
            completedRaces = emptyList(),
            inquiries = emptyList(),
            notices = openingNotices,
            rngSeed = seed
        )
    }

    private fun buildInitialHorses(
        owners: List<OwnerSyndicate>,
        trainers: List<Trainer>,
        rng: Random
    ): List<Horse> {
        data class SeedSpec(
            val name: String,
            val discipline: Discipline,
            val sire: String,
            val dam: String,
            val damsire: String,
            val style: RunningStyle,
            val going: GoingCondition,
            val coat: String
        )

        val specs = listOf(
            // Flat Turf (8)
            SeedSpec("Sovereign Mist", Discipline.FLAT_TURF, "Galileo Crest", "Silver Ribbon", "Danehill Moor", RunningStyle.STALKER, GoingCondition.GOOD, "Bay"),
            SeedSpec("Kensington Bell", Discipline.FLAT_TURF, "Frankel Star", "Ivory Lantern", "Sadler Vale", RunningStyle.CLOSER, GoingCondition.GOOD_TO_SOFT, "Chestnut"),
            SeedSpec("Alderney Crown", Discipline.FLAT_TURF, "Dubawi Gold", "Thistle Song", "Sea the Dawn", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Dark Bay"),
            SeedSpec("Hawthorn Duke", Discipline.FLAT_TURF, "Camelot Bay", "Emerald Vow", "Montjeu Gate", RunningStyle.PRESSER, GoingCondition.SOFT, "Bay"),
            SeedSpec("Vellum Rose", Discipline.FLAT_TURF, "Lope de Vega", "Parchment Grace", "Pivotal Oak", RunningStyle.STALKER, GoingCondition.GOOD, "Grey"),
            SeedSpec("Meridian Chase", Discipline.FLAT_TURF, "Kingman Reef", "North Compass", "Invincible", RunningStyle.CLOSER, GoingCondition.FIRM, "Black"),
            SeedSpec("Windsor Anthem", Discipline.FLAT_TURF, "Wootton Harp", "Golden Abbey", "Shamardal", RunningStyle.PRESSER, GoingCondition.GOOD_TO_SOFT, "Chestnut"),
            SeedSpec("Cotswold Flare", Discipline.FLAT_TURF, "New Bay", "Meadow Lark", "Teofilo", RunningStyle.FRONT_RUNNER, GoingCondition.GOOD, "Bay"),

            // Flat Dirt (8)
            SeedSpec("Bourbon Legacy", Discipline.FLAT_DIRT, "Curlin Ridge", "Bluegrass Belle", "A.P. Indy", RunningStyle.STALKER, GoingCondition.FIRM, "Chestnut"),
            SeedSpec("Iron Ledger", Discipline.FLAT_DIRT, "Tapit Forge", "Cinder Lace", "Unbridled", RunningStyle.CLOSER, GoingCondition.MUDDY, "Grey"),
            SeedSpec("Brass Verdict", Discipline.FLAT_DIRT, "Quality Road", "Gilded Charter", "Smart Strike", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Bay"),
            SeedSpec("Red Clay Baron", Discipline.FLAT_DIRT, "Into Mischief", "Kentucky Dusk", "Distorted", RunningStyle.PRESSER, GoingCondition.MUDDY, "Dark Bay"),
            SeedSpec("Appalachian Fury", Discipline.FLAT_DIRT, "Gun Runner", "Hollow Creek", "Giant's Cause", RunningStyle.PRESSER, GoingCondition.GOOD, "Chestnut"),
            SeedSpec("Paddock Watch", Discipline.FLAT_DIRT, "Medaglia d'Oro", "Harbor Silence", "Storm Cat", RunningStyle.CLOSER, GoingCondition.GOOD_TO_SOFT, "Black"),
            SeedSpec("Monarch Rail", Discipline.FLAT_DIRT, "Constitution", "Copper Crown", "Ghostzapper", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Bay"),
            SeedSpec("Lexington Oath", Discipline.FLAT_DIRT, "Justify Run", "Velvet Bridle", "Bernardini", RunningStyle.STALKER, GoingCondition.GOOD, "Bay"),

            // Steeplechase (6)
            SeedSpec("Mersey Titan", Discipline.STEEPLECHASE, "Yeats Beacon", "Heather Moor", "Presenting", RunningStyle.PRESSER, GoingCondition.SOFT, "Bay"),
            SeedSpec("Kilkenny Birch", Discipline.STEEPLECHASE, "Flemensfirth", "Peat Ember", "King's Theatre", RunningStyle.STALKER, GoingCondition.HEAVY, "Dark Bay"),
            SeedSpec("Gaelic Banner", Discipline.STEEPLECHASE, "Walk in the Park", "Clover Drift", "Milan", RunningStyle.FRONT_RUNNER, GoingCondition.GOOD_TO_SOFT, "Chestnut"),
            SeedSpec("Cairn Watchman", Discipline.STEEPLECHASE, "Shantou Ridge", "Mist & Briar", "Oscar", RunningStyle.CLOSER, GoingCondition.HEAVY, "Grey"),
            SeedSpec("Brecon Sentinel", Discipline.STEEPLECHASE, "Stowaway Gold", "Quarry Wren", "Kayf Tara", RunningStyle.STALKER, GoingCondition.SOFT, "Bay"),
            SeedSpec("Wexford Shield", Discipline.STEEPLECHASE, "Getaway Moss", "Liffey Mist", "Old Vic", RunningStyle.PRESSER, GoingCondition.GOOD, "Black"),

            // Hurdle (6)
            SeedSpec("Cheltenham Piper", Discipline.HURDLE, "Camelot Vale", "Tweed Whistle", "Poliglote", RunningStyle.CLOSER, GoingCondition.GOOD_TO_SOFT, "Bay"),
            SeedSpec("Brampton Lark", Discipline.HURDLE, "Doctor Dino", "Silver Sedge", "Network", RunningStyle.FRONT_RUNNER, GoingCondition.SOFT, "Chestnut"),
            SeedSpec("Lantern Brush", Discipline.HURDLE, "Saint des Saints", "Amber Willow", "Kapgarde", RunningStyle.PRESSER, GoingCondition.GOOD, "Dark Bay"),
            SeedSpec("Alder Hurdle", Discipline.HURDLE, "No Risk At All", "Bramble Song", "Turgeon", RunningStyle.STALKER, GoingCondition.SOFT, "Bay"),
            SeedSpec("Oakhurst Leap", Discipline.HURDLE, "Blue Bresil", "Fern Hollow", "Robin des Champs", RunningStyle.CLOSER, GoingCondition.HEAVY, "Grey"),
            SeedSpec("Tudor Flight", Discipline.HURDLE, "Nathaniel", "Crown Thistle", "Galileo Crest", RunningStyle.PRESSER, GoingCondition.GOOD, "Bay"),

            // Harness Trot (5)
            SeedSpec("Nordic Tempo", Discipline.HARNESS_TROT, "Muscle Hill", "Fjord Waltz", "Andover Hall", RunningStyle.FRONT_RUNNER, GoingCondition.GOOD, "Bay"),
            SeedSpec("Sulky Regent", Discipline.HARNESS_TROT, "Walner Crest", "Limestone Star", "Cantab Hall", RunningStyle.PRESSER, GoingCondition.FIRM, "Dark Bay"),
            SeedSpec("Meadowlands Oak", Discipline.HARNESS_TROT, "Father Patrick", "Evening Bell", "Ready Cash", RunningStyle.STALKER, GoingCondition.GOOD, "Black"),
            SeedSpec("Valkyrie Glide", Discipline.HARNESS_TROT, "Chapter Seven", "Pine Breeze", "Donato Hanover", RunningStyle.CLOSER, GoingCondition.GOOD_TO_SOFT, "Chestnut"),
            SeedSpec("Baltic Cadence", Discipline.HARNESS_TROT, "Maharajah", "Amber Stride", "Love You", RunningStyle.STALKER, GoingCondition.GOOD, "Bay"),

            // Harness Pace (5)
            SeedSpec("Lantern Pacer", Discipline.HARNESS_PACE, "Captaintreacherous", "Night Oval", "Somebeach", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Bay"),
            SeedSpec("Hackensack Jet", Discipline.HARNESS_PACE, "Bettor's Delight", "Copper Wheel", "Western Ideal", RunningStyle.CLOSER, GoingCondition.GOOD, "Dark Bay"),
            SeedSpec("Brass Harness", Discipline.HARNESS_PACE, "Sweet Lou", "Twilight Rail", "Art Major", RunningStyle.PRESSER, GoingCondition.GOOD, "Chestnut"),
            SeedSpec("Timber Velocity", Discipline.HARNESS_PACE, "Downbytheseaside", "Dusk Ribbon", "Mach Three", RunningStyle.STALKER, GoingCondition.GOOD_TO_SOFT, "Bay"),
            SeedSpec("Clockwork Stride", Discipline.HARNESS_PACE, "Tall Dark Stranger", "Velvet Dust", "Rocknroll", RunningStyle.CLOSER, GoingCondition.FIRM, "Black"),

            // Quarter Horse (6)
            SeedSpec("Mesa Lightning", Discipline.QUARTER_HORSE, "Corona Cartel", "Dust Devil", "First Down Dash", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Sorrel"),
            SeedSpec("Chute Arrow", Discipline.QUARTER_HORSE, "Favorite Cartel", "Desert Spark", "Valiant Hero", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Bay"),
            SeedSpec("Canyon Flash", Discipline.QUARTER_HORSE, "Apollitical Jess", "Red Rock Gold", "Pyc Paint Your Wagon", RunningStyle.PRESSER, GoingCondition.GOOD, "Chestnut"),
            SeedSpec("Sunburst Dash", Discipline.QUARTER_HORSE, "Good Reason SA", "Silver Sage", "Tres Seis", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Buckskin"),
            SeedSpec("Rio Bolt", Discipline.QUARTER_HORSE, "Tempting Dash", "Copper Spur", "Mr Jess Perry", RunningStyle.PRESSER, GoingCondition.MUDDY, "Dark Bay"),
            SeedSpec("Prairie Trigger", Discipline.QUARTER_HORSE, "Freighttrain B", "Brazos Mist", "One Famous Eagle", RunningStyle.FRONT_RUNNER, GoingCondition.FIRM, "Sorrel")
        )

        return specs.mapIndexed { idx, spec ->
            val owner = owners[idx % owners.size]
            val trainer = trainers.firstOrNull { it.specialty == spec.discipline }
                ?: trainers[idx % trainers.size]
            val baseSpeed = when (spec.discipline) {
                Discipline.QUARTER_HORSE -> rng.nextInt(82, 95)
                Discipline.FLAT_TURF, Discipline.FLAT_DIRT -> rng.nextInt(76, 94)
                Discipline.HARNESS_PACE, Discipline.HARNESS_TROT -> rng.nextInt(73, 89)
                else -> rng.nextInt(70, 86)
            }
            val stamina = when {
                spec.discipline.isJump -> rng.nextInt(80, 95)
                spec.discipline.isSprint -> rng.nextInt(52, 68)
                spec.discipline.isHarness -> rng.nextInt(76, 91)
                else -> rng.nextInt(72, 92)
            }
            val jumping = if (spec.discipline.isJump) rng.nextInt(76, 94) else rng.nextInt(30, 55)
            val gait = if (spec.discipline.isHarness) rng.nextInt(76, 95) else rng.nextInt(55, 72)
            val starts = rng.nextInt(4, 18)
            val wins = rng.nextInt(0, max(1, starts / 2))
            val places = rng.nextInt(0, max(1, (starts - wins) / 2))
            val shows = rng.nextInt(0, max(1, (starts - wins - places) / 2))
            val earnings = (wins * rng.nextLong(22_000, 95_000)) + (places * rng.nextLong(8_000, 26_000)) + (shows * 5_000L)
            val recent = List(4) { rng.nextInt(1, 8) }

            Horse(
                id = "hrs_${idx + 1}",
                name = spec.name,
                age = rng.nextInt(3, 8),
                sex = listOf("C", "F", "G", "H", "M")[rng.nextInt(5)],
                coatColor = spec.coat,
                discipline = spec.discipline,
                preferredSurface = spec.discipline.defaultSurface,
                preferredGoing = spec.going,
                runningStyle = spec.style,
                speed = baseSpeed,
                stamina = stamina,
                acceleration = rng.nextInt(70, 93),
                jumping = jumping,
                gait = gait,
                courage = rng.nextInt(68, 94),
                soundness = rng.nextInt(80, 98),
                formScore = rng.nextInt(68, 94),
                weightLbs = when {
                    spec.discipline.isJump -> rng.nextInt(148, 164)
                    spec.discipline.isHarness -> 118
                    spec.discipline.isSprint -> rng.nextInt(120, 126)
                    else -> rng.nextInt(118, 128)
                },
                bloodline = Bloodline(
                    sire = spec.sire,
                    dam = spec.dam,
                    damsire = spec.damsire,
                    dosageIndex = ((rng.nextDouble(0.8, 3.8)) * 100.0).roundToInt() / 100.0
                ),
                trainerId = trainer.id,
                ownerId = owner.id,
                starts = starts,
                wins = wins,
                places = places,
                shows = shows,
                careerEarnings = earnings,
                silkColorHex = owner.primaryColorHex.takeIf { it != 0L } ?: silkPalette[idx % silkPalette.size],
                fatigue = rng.nextInt(0, 12),
                recentPositions = recent
            )
        }
    }

    fun generateRaceCard(
        day: Int,
        courses: List<Racecourse>,
        horses: List<Horse>,
        jockeys: List<Jockey>,
        rng: Random
    ): List<Race> {
        data class CardTemplate(
            val title: String,
            val discipline: Discipline,
            val courseId: String,
            val distanceFurlongs: Double,
            val tier: PurseTier,
            val fieldSize: Int
        )

        val templates = listOf(
            CardTemplate(
                title = if (day % 3 == 0) "The Sovereign Turf Cup" else "The Pavilion Stakes",
                discipline = Discipline.FLAT_TURF,
                courseId = if (day % 2 == 1) "crs_ascot" else "crs_newmarket",
                distanceFurlongs = listOf(8.0, 10.0, 12.0)[(day + 0) % 3],
                tier = if (day % 3 == 0) PurseTier.GROUP_1 else PurseTier.GROUP_3,
                fieldSize = 8
            ),
            CardTemplate(
                title = if (day % 2 == 0) "Louisville Ridge Classic" else "Bluegrass Dirt Handicap",
                discipline = Discipline.FLAT_DIRT,
                courseId = "crs_churchill",
                distanceFurlongs = listOf(6.0, 8.0, 9.0, 10.0)[day % 4],
                tier = if (day % 4 == 0) PurseTier.GROUP_1 else PurseTier.GROUP_2,
                fieldSize = 8
            ),
            CardTemplate(
                title = "Mersey Birch Steeplechase",
                discipline = Discipline.STEEPLECHASE,
                courseId = "crs_aintree",
                distanceFurlongs = listOf(16.0, 20.0)[day % 2],
                tier = if (day % 3 == 0) PurseTier.GROUP_2 else PurseTier.GROUP_3,
                fieldSize = 6
            ),
            CardTemplate(
                title = "Cotswold Novice Hurdle",
                discipline = Discipline.HURDLE,
                courseId = "crs_aintree",
                distanceFurlongs = 16.0,
                tier = PurseTier.ALLOWANCE,
                fieldSize = 6
            ),
            CardTemplate(
                title = if (day % 2 == 1) "Hackensack Invitational Trot" else "Limestone Oval Pace",
                discipline = if (day % 2 == 1) Discipline.HARNESS_TROT else Discipline.HARNESS_PACE,
                courseId = "crs_meadowlands",
                distanceFurlongs = 8.0,
                tier = PurseTier.LISTED,
                fieldSize = 5
            ),
            CardTemplate(
                title = "High Plains Quarter Dash",
                discipline = Discipline.QUARTER_HORSE,
                courseId = "crs_ruidoso",
                distanceFurlongs = 2.0,
                tier = if (day % 2 == 0) PurseTier.LISTED else PurseTier.ALLOWANCE,
                fieldSize = 6
            )
        )

        val courseMap = courses.associateBy { it.id }

        return templates.mapIndexed { index, tmpl ->
            val course = courseMap[tmpl.courseId] ?: courses.first()
            val eligibleHorses = horses
                .filter { it.discipline == tmpl.discipline && it.suspendedDays == 0 && it.soundness >= 45 }
                .shuffled(rng)
                .take(tmpl.fieldSize)
            val eligibleJockeys = jockeys
                .filter { it.isDriver == tmpl.discipline.isHarness && it.suspendedDays == 0 }
                .shuffled(rng)

            val entries = RaceSimulationEngine.buildMorningLineEntries(
                horses = eligibleHorses,
                jockeys = eligibleJockeys,
                going = course.currentGoing,
                surface = course.surface
            )

            val purse = rng.nextInt(tmpl.tier.minPurse, tmpl.tier.maxPurse + 1)
                .let { ((it / 5000) * 5000).toLong() }

            Race(
                id = "race_d${day}_${index + 1}",
                cardNumber = index + 1,
                name = tmpl.title,
                courseId = course.id,
                discipline = tmpl.discipline,
                distanceFurlongs = tmpl.distanceFurlongs,
                purseTier = tmpl.tier,
                purseAmount = purse,
                going = course.currentGoing,
                scheduledDay = day,
                entries = entries,
                status = RaceStatus.SCHEDULED
            )
        }
    }
}
