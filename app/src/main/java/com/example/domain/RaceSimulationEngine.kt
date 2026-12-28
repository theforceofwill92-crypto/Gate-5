package com.example.domain

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.random.Random

object RaceSimulationEngine {

    private const val FURLONG_FEET = 660.0
    private const val LENGTH_FEET = 8.5

    fun buildMorningLineEntries(
        horses: List<Horse>,
        jockeys: List<Jockey>,
        going: GoingCondition,
        surface: SurfaceType
    ): List<RaceEntry> {
        if (horses.isEmpty()) return emptyList()
        val powerScores = horses.mapIndexed { idx, horse ->
            val jky = jockeys[idx % max(1, jockeys.size)]
            val goingBonus = if (horse.preferredGoing == going) 4.0 else -1.5
            val surfaceBonus = if (horse.preferredSurface == surface) 3.0 else -3.0
            val score = horse.overallRating * 0.72 +
                horse.formScore * 0.14 +
                jky.skill * 0.14 +
                goingBonus + surfaceBonus -
                (horse.fatigue * 0.25)
            max(20.0, score)
        }
        val expWeights = powerScores.map { kotlin.math.exp((it - powerScores.average()) / 5.2) }
        val sumWeights = expWeights.sum().coerceAtLeast(1e-6)

        return horses.mapIndexed { idx, horse ->
            val jky = jockeys[idx % max(1, jockeys.size)]
            val prob = (expWeights[idx] / sumWeights).coerceIn(0.03, 0.65)
            val decimalOdds = (0.82 / prob).coerceIn(1.3, 38.0)
            val rounded = (decimalOdds * 10.0).roundToInt() / 10.0
            RaceEntry(
                horseId = horse.id,
                jockeyId = jky.id,
                postPosition = idx + 1,
                morningLineDecimal = rounded,
                fractionalOddsLabel = decimalToFractional(rounded),
                carriedWeightLbs = horse.weightLbs
            )
        }
    }

    private fun decimalToFractional(dec: Double): String {
        val profit = dec - 1.0
        return when {
            profit < 0.7 -> "1-2"
            profit < 0.95 -> "4-5"
            profit < 1.2 -> "EVS"
            profit < 1.6 -> "6-5"
            profit < 2.2 -> "2-1"
            profit < 2.7 -> "5-2"
            profit < 3.4 -> "3-1"
            profit < 4.5 -> "4-1"
            profit < 6.0 -> "5-1"
            profit < 7.5 -> "6-1"
            profit < 9.5 -> "8-1"
            profit < 11.5 -> "10-1"
            profit < 14.5 -> "12-1"
            profit < 18.0 -> "16-1"
            profit < 24.0 -> "20-1"
            else -> "25-1"
        }
    }

    private data class SimRunner(
        val entry: RaceEntry,
        val horse: Horse,
        val jockey: Jockey,
        val trainer: Trainer,
        var distanceFeet: Double = 0.0,
        var lane: Int = 1,
        var energy: Double = 100.0,
        var speedFps: Double = 0.0,
        var groundLossFeet: Double = 0.0,
        var finished: Boolean = false,
        var finishTimeSeconds: Double = 0.0,
        var unseated: Boolean = false,
        var stumbleTimer: Int = 0,
        var gaitBreakTimer: Int = 0,
        var blockedTimer: Int = 0,
        var peakSpeedFps: Double = 0.0,
        var errorsCount: Int = 0,
        var interferenceAgainstId: String? = null,
        var splitByFurlong: MutableMap<Int, Double> = mutableMapOf(),
        var lastEventNote: String = ""
    )

    data class SimulationOutput(
        val result: RaceResult,
        val createdInquiry: StewardsInquiry?
    )

    fun simulateRace(
        race: Race,
        course: Racecourse,
        horsesMap: Map<String, Horse>,
        jockeysMap: Map<String, Jockey>,
        trainersMap: Map<String, Trainer>,
        seed: Long
    ): SimulationOutput {
        val rng = Random(seed + race.id.hashCode().toLong())
        val totalFeet = race.distanceFurlongs * FURLONG_FEET
        val going = race.going
        val discipline = race.discipline

        val runners = race.entries.mapNotNull { entry ->
            val horse = horsesMap[entry.horseId] ?: return@mapNotNull null
            val jockey = jockeysMap[entry.jockeyId] ?: return@mapNotNull null
            val trainer = trainersMap[horse.trainerId] ?: trainersMap.values.firstOrNull() ?: return@mapNotNull null
            SimRunner(
                entry = entry,
                horse = horse,
                jockey = jockey,
                trainer = trainer,
                lane = entry.postPosition.coerceIn(1, 5)
            )
        }

        val baseFps = when (discipline) {
            Discipline.QUARTER_HORSE -> 67.5
            Discipline.FLAT_DIRT -> 55.2
            Discipline.FLAT_TURF -> 54.4
            Discipline.HURDLE -> 49.0
            Discipline.STEEPLECHASE -> 46.2
            Discipline.HARNESS_PACE -> 48.2
            Discipline.HARNESS_TROT -> 45.8
        }

        // Quarter-second simulation ticks with snapshots captured every 0.5 furlong or every 8 ticks
        val dt = 0.25
        var elapsed = 0.0
        var tickIdx = 0
        var nextSnapshotFurlong = 0.5
        val jumpFurlongs = if (discipline.isJump) {
            val step = if (discipline == Discipline.STEEPLECHASE) 2.5 else 2.0
            generateSequence(step) { it + step }.takeWhile { it < race.distanceFurlongs - 0.8 }.toSet()
        } else emptySet()
        val jumpedAlready = mutableSetOf<Double>()

        val allEvents = mutableListOf<RaceEvent>()
        val tickSnapshots = mutableListOf<FurlongTick>()
        var interferenceIncident: Triple<SimRunner, SimRunner, InquiryReason>? = null

        val maxTime = when {
            discipline.isSprint -> 40.0
            discipline.isJump -> 420.0
            else -> 240.0
        }

        // Initial snapshot at the gate
        tickSnapshots.add(
            FurlongTick(
                tickIndex = 0,
                elapsedSeconds = 0.0,
                leaderFurlong = 0.0,
                positions = runners.map { it.toTickState() },
                events = emptyList()
            )
        )

        while (elapsed < maxTime && runners.any { !it.finished && !it.unseated }) {
            elapsed += dt
            tickIdx++
            val tickEvents = mutableListOf<RaceEvent>()
            val leaderFeet = runners.maxOfOrNull { it.distanceFeet } ?: 0.0
            val progressFrac = (leaderFeet / totalFeet).coerceIn(0.0, 1.0)
            val isTurn = course.geometry != TrackGeometry.STRAIGHT_CHUTE &&
                ((progressFrac in 0.22..0.46) || (progressFrac in 0.62..0.82))

            // Determine current pace leader pressure
            val sortedActive = runners.filter { !it.finished && !it.unseated }
                .sortedByDescending { it.distanceFeet }
            val leaderPacePressure = sortedActive.take(2).count { it.horse.runningStyle == RunningStyle.FRONT_RUNNER }

            for (r in sortedActive) {
                val h = r.horse
                val j = r.jockey
                val t = r.trainer
                val myProgress = (r.distanceFeet / totalFeet).coerceIn(0.0, 1.0)
                val myFurlong = r.distanceFeet / FURLONG_FEET

                // Preferred surface & going multipliers
                val surfaceMult = if (h.preferredSurface == course.surface) 1.015 else 0.968
                val goingPrefMult = if (h.preferredGoing == going) 1.018 else 0.988
                val soundnessMult = 0.88 + (h.soundness / 100.0) * 0.12
                val fatigueMult = 1.0 - (h.fatigue * 0.002)

                // Style-based phase curve
                val styleCurve = when (h.runningStyle) {
                    RunningStyle.FRONT_RUNNER -> when {
                        myProgress < 0.25 -> 1.045
                        myProgress < 0.65 -> 1.005
                        else -> if (leaderPacePressure >= 2) 0.955 else 0.978
                    }
                    RunningStyle.PRESSER -> when {
                        myProgress < 0.25 -> 1.02
                        myProgress < 0.72 -> 1.01
                        else -> 0.992
                    }
                    RunningStyle.STALKER -> when {
                        myProgress < 0.35 -> 0.988
                        myProgress < 0.75 -> 1.008
                        else -> 1.022
                    }
                    RunningStyle.CLOSER -> when {
                        myProgress < 0.48 -> 0.968
                        myProgress < 0.78 -> 1.015
                        else -> if (leaderPacePressure >= 2) 1.062 else 1.042
                    }
                }

                // Target velocity
                val abilityNorm = (h.speed * 0.60 + h.acceleration * 0.15 + j.skill * 0.15 + t.conditioning * 0.10) / 88.0
                var targetFps = baseFps *
                    (0.84 + abilityNorm * 0.175) *
                    going.speedFactor *
                    surfaceMult *
                    goingPrefMult *
                    soundnessMult *
                    fatigueMult *
                    styleCurve

                // Rail bias advantage for inside lanes
                if (r.lane == 1) targetFps *= (1.0 + course.railBias * 0.04)

                // Stamina / energy drain
                val paceCost = when (h.runningStyle) {
                    RunningStyle.FRONT_RUNNER -> 1.12
                    RunningStyle.PRESSER -> 1.03
                    RunningStyle.STALKER -> 0.96
                    RunningStyle.CLOSER -> 0.90
                }
                val staminaMitigation = 1.0 - ((h.stamina - 65) * 0.0065)
                val baseDrain = (100.0 / (race.distanceFurlongs * (if (discipline.isSprint) 16.0 else 12.2))) *
                    dt * going.staminaDrainFactor * paceCost * staminaMitigation.coerceIn(0.68, 1.32)
                r.energy = (r.energy - baseDrain).coerceAtLeast(6.0)

                if (r.energy < 22.0) {
                    val grit = 0.88 + (h.courage / 100.0) * 0.10
                    targetFps *= grit
                } else if (myProgress > 0.80 && r.energy > 35.0) {
                    targetFps *= (1.01 + j.finishStrength * 0.0004)
                }

                // Lane drift & ground loss on turns
                if (isTurn && r.lane > 1) {
                    val extraPerTick = (r.lane - 1) * 0.42 * course.geometry.turnFactor * dt
                    r.groundLossFeet += extraPerTick
                    targetFps -= (r.lane - 1) * 0.35
                }

                // Check traffic / blocking
                r.blockedTimer = max(0, r.blockedTimer - 1)
                val aheadSameLane = sortedActive.firstOrNull {
                    it.horse.id != r.horse.id &&
                        it.lane == r.lane &&
                        (it.distanceFeet - r.distanceFeet) in 6.0..18.0
                }
                if (aheadSameLane != null && targetFps > aheadSameLane.speedFps + 1.2) {
                    if (rng.nextDouble() < 0.08 * (1.0 - j.paceJudgment / 150.0)) {
                        r.blockedTimer = 5
                        targetFps *= 0.88
                        r.lastEventNote = "Checked in traffic"
                        if (rng.nextDouble() < 0.25) {
                            val evt = RaceEvent(
                                furlong = round1(myFurlong),
                                horseId = h.id,
                                horseName = h.name,
                                kind = RaceEventKind.TRAFFIC_BLOCK,
                                description = "${h.name} steadied behind ${aheadSameLane.horse.name} on the rail.",
                                severity = 2
                            )
                            tickEvents.add(evt)
                            allEvents.add(evt)
                        }
                    } else if (r.lane < 5) {
                        r.lane++
                    }
                } else if (!isTurn && r.lane > 1 && rng.nextDouble() < 0.04) {
                    val innerClear = sortedActive.none {
                        it.horse.id != r.horse.id && it.lane == r.lane - 1 && abs(it.distanceFeet - r.distanceFeet) < 12.0
                    }
                    if (innerClear) r.lane--
                }

                // Jump checks (Steeplechase & Hurdle)
                if (discipline.isJump) {
                    val fenceDue = jumpFurlongs.firstOrNull { abs(myFurlong - it) < 0.08 && !jumpedAlready.contains(it) }
                    if (fenceDue != null && r.stumbleTimer == 0) {
                        jumpedAlready.add(fenceDue)
                        val jumpRisk = (1.0 - (h.jumping / 105.0)) * going.errorRiskFactor * 0.22
                        val roll = rng.nextDouble()
                        if (roll < jumpRisk * 0.16 && h.soundness < 88) {
                            r.unseated = true
                            r.errorsCount++
                            r.lastEventNote = "Unseated at fence ${round1(fenceDue)}f"
                            val evt = RaceEvent(
                                furlong = round1(fenceDue),
                                horseId = h.id,
                                horseName = h.name,
                                kind = RaceEventKind.FALL_UNSEATED,
                                description = "${h.name} made a mistake at the ${round1(fenceDue)}f fence and unseated ${j.name}.",
                                severity = 3
                            )
                            tickEvents.add(evt)
                            allEvents.add(evt)
                            continue
                        } else if (roll < jumpRisk) {
                            r.stumbleTimer = 8
                            r.errorsCount++
                            r.energy = (r.energy - 5.5).coerceAtLeast(8.0)
                            r.lastEventNote = "Pecked on landing"
                            val evt = RaceEvent(
                                furlong = round1(fenceDue),
                                horseId = h.id,
                                horseName = h.name,
                                kind = RaceEventKind.JUMP_STUMBLE,
                                description = "${h.name} clipped the birch fence at ${round1(fenceDue)}f and lost momentum.",
                                severity = 2
                            )
                            tickEvents.add(evt)
                            allEvents.add(evt)
                        }
                    }
                }

                // Harness gait-break check
                if (discipline.isHarness && r.gaitBreakTimer == 0 && myProgress in 0.18..0.92) {
                    val breakChance = ((1.0 - h.gait / 108.0) * 0.012 * going.errorRiskFactor)
                    if (rng.nextDouble() < breakChance) {
                        r.gaitBreakTimer = 7
                        r.errorsCount++
                        r.lastEventNote = "Broke stride"
                        val evt = RaceEvent(
                            furlong = round1(myFurlong),
                            horseId = h.id,
                            horseName = h.name,
                            kind = RaceEventKind.GAIT_BREAK,
                            description = "${h.name} briefly broke stride at ${round1(myFurlong)}f and was taken back to reset.",
                            severity = 2
                        )
                        tickEvents.add(evt)
                        allEvents.add(evt)
                        if (interferenceIncident == null && myProgress > 0.65 && rng.nextDouble() < 0.45) {
                            val rival = sortedActive.firstOrNull { it.horse.id != h.id }
                            if (rival != null) {
                                interferenceIncident = Triple(r, rival, InquiryReason.GAIT_BREAK_GAIN)
                            }
                        }
                    }
                }

                // Drift / Stewards interference incident check in final stretch
                if (interferenceIncident == null && myProgress in 0.72..0.96 && r.energy < 40.0 && rng.nextDouble() < 0.0045) {
                    val adjacent = sortedActive.firstOrNull {
                        it.horse.id != r.horse.id &&
                            abs(it.lane - r.lane) <= 1 &&
                            abs(it.distanceFeet - r.distanceFeet) < 16.0
                    }
                    if (adjacent != null) {
                        val reason = if (rng.nextDouble() < 0.6) InquiryReason.EXCESSIVE_DRIFT else InquiryReason.INTERFERENCE_CHECK
                        interferenceIncident = Triple(r, adjacent, reason)
                        r.interferenceAgainstId = adjacent.horse.id
                        adjacent.blockedTimer = 6
                        val evt = RaceEvent(
                            furlong = round1(myFurlong),
                            horseId = h.id,
                            horseName = h.name,
                            kind = RaceEventKind.DRIFT_INTERFERENCE,
                            description = "${h.name} drifted sharply and bumped ${adjacent.horse.name} inside the final furlong.",
                            severity = 3
                        )
                        tickEvents.add(evt)
                        allEvents.add(evt)
                    }
                }

                if (r.stumbleTimer > 0) {
                    r.stumbleTimer--
                    targetFps *= 0.74
                }
                if (r.gaitBreakTimer > 0) {
                    r.gaitBreakTimer--
                    targetFps *= 0.78
                }

                // Controlled randomness (micro stride variance)
                val variance = rng.nextDouble(-0.9, 0.9)
                val newSpeed = (r.speedFps * 0.65 + (targetFps + variance) * 0.35).coerceAtLeast(18.0)
                r.speedFps = newSpeed
                if (newSpeed > r.peakSpeedFps) r.peakSpeedFps = newSpeed

                val prevFeet = r.distanceFeet
                r.distanceFeet += newSpeed * dt

                // Record furlong splits
                val prevFul = (prevFeet / FURLONG_FEET).toInt()
                val curFul = (r.distanceFeet / FURLONG_FEET).toInt()
                if (curFul > prevFul && curFul <= race.distanceFurlongs.toInt()) {
                    r.splitByFurlong[curFul] = round2(elapsed)
                }

                // Check finish line
                if (r.distanceFeet >= totalFeet && !r.finished) {
                    val overshoot = r.distanceFeet - totalFeet
                    val exactFinish = elapsed - (overshoot / newSpeed).coerceIn(0.0, dt)
                    r.distanceFeet = totalFeet
                    r.finished = true
                    r.finishTimeSeconds = exactFinish
                }
            }

            val currentLeaderFul = (runners.maxOfOrNull { it.distanceFeet } ?: 0.0) / FURLONG_FEET
            if (currentLeaderFul >= nextSnapshotFurlong || runners.all { it.finished || it.unseated }) {
                tickSnapshots.add(
                    FurlongTick(
                        tickIndex = tickSnapshots.size,
                        elapsedSeconds = round2(elapsed),
                        leaderFurlong = round1(currentLeaderFul.coerceAtMost(race.distanceFurlongs)),
                        positions = runners.map { it.toTickState() },
                        events = tickEvents
                    )
                )
                nextSnapshotFurlong += if (discipline.isSprint) 0.25 else 0.5
            }
        }

        // Order finishers
        val finishedOrdered = runners.filter { it.finished }.sortedBy { it.finishTimeSeconds }
        val unseatedList = runners.filter { it.unseated }
        val allOrdered = finishedOrdered + unseatedList

        val winnerTime = finishedOrdered.firstOrNull()?.finishTimeSeconds ?: 60.0
        val secondTime = finishedOrdered.getOrNull(1)?.finishTimeSeconds ?: (winnerTime + 1.0)
        val winGapFeet = (secondTime - winnerTime) * (finishedOrdered.getOrNull(1)?.speedFps ?: baseFps)
        val winGapLengths = winGapFeet / LENGTH_FEET
        val isPhotoFinish = finishedOrdered.size >= 2 && winGapLengths <= 0.22
        val photoMarginInches = if (isPhotoFinish) (winGapFeet * 12.0).coerceAtLeast(0.4) else 0.0

        if (isPhotoFinish && finishedOrdered.size >= 2) {
            allEvents.add(
                RaceEvent(
                    furlong = race.distanceFurlongs,
                    horseId = finishedOrdered[0].horse.id,
                    horseName = finishedOrdered[0].horse.name,
                    kind = RaceEventKind.PHOTO_FINISH,
                    description = "Photo Finish! ${finishedOrdered[0].horse.name} and ${finishedOrdered[1].horse.name} separated by ${String.format("%.1f", photoMarginInches)} in.",
                    severity = 3
                )
            )
        }

        // Standard purse distribution: 55% / 20% / 12% / 7% / 4% / 2%
        val purseShares = listOf(0.55, 0.20, 0.12, 0.07, 0.04, 0.02)

        val finalFinishes = allOrdered.mapIndexed { idx, r ->
            val pos = idx + 1
            val marginLengths = if (r.unseated || idx == 0) 0.0 else {
                round2(((r.finishTimeSeconds - winnerTime) * r.speedFps) / LENGTH_FEET)
            }
            val splitList = (1..race.distanceFurlongs.toInt()).mapNotNull { r.splitByFurlong[it] }
            val purseEarned = if (r.unseated) 0L else ((race.purseAmount * (purseShares.getOrNull(idx) ?: 0.0)).toLong())
            RunnerFinish(
                horseId = r.horse.id,
                horseName = r.horse.name,
                jockeyId = r.jockey.id,
                jockeyName = r.jockey.name,
                postPosition = r.entry.postPosition,
                finishPosition = pos,
                placedPosition = pos,
                timeSeconds = if (r.unseated) 0.0 else round2(r.finishTimeSeconds),
                marginLengths = marginLengths,
                splitSeconds = splitList,
                morningLineLabel = r.entry.fractionalOddsLabel,
                silkColorHex = r.horse.silkColorHex,
                peakSpeedMph = round1(r.peakSpeedFps * 0.681818),
                groundLossFeet = round1(r.groundLossFeet),
                errorsCount = r.errorsCount,
                dqApplied = false,
                unseated = r.unseated,
                purseEarned = purseEarned,
                note = r.lastEventNote
            )
        }

        // Build fractional marker labels from winner
        val winnerSplits = finishedOrdered.firstOrNull()?.splitByFurlong ?: emptyMap()
        val fractionalMarkers = winnerSplits.keys.sorted().map { "${it}f" }
        val fractionalTimes = winnerSplits.keys.sorted().map { winnerSplits[it] ?: 0.0 }

        // Optional Stewards Inquiry
        val inquiry = interferenceIncident?.let { (offender, victim, reason) ->
            val offPos = finalFinishes.firstOrNull { it.horseId == offender.horse.id }?.finishPosition ?: 0
            val vicPos = finalFinishes.firstOrNull { it.horseId == victim.horse.id }?.finishPosition ?: 0
            val inqId = "inq_${race.id}"
            StewardsInquiry(
                id = inqId,
                raceId = race.id,
                raceName = race.name,
                courseName = course.name,
                day = race.scheduledDay,
                reason = reason,
                offendingHorseId = offender.horse.id,
                offendingHorseName = offender.horse.name,
                affectedHorseId = victim.horse.id,
                affectedHorseName = victim.horse.name,
                offendingJockeyId = offender.jockey.id,
                offendingJockeyName = offender.jockey.name,
                summary = when (reason) {
                    InquiryReason.GAIT_BREAK_GAIN -> "${offender.horse.name} broke stride in the stretch while contesting ${victim.horse.name}. Review whether ground was gained before regaining gait."
                    InquiryReason.INTERFERENCE_CHECK -> "Head-on camera shows ${offender.horse.name} crossing into the lane of ${victim.horse.name}, causing a noticeable check."
                    else -> "${offender.horse.name} (finished #$offPos) drifted outward in the final furlong, impeding ${victim.horse.name} (#$vicPos)."
                },
                evidenceLines = listOf(
                    "Finish order: ${offender.horse.name} placed #$offPos, ${victim.horse.name} placed #$vicPos",
                    "Track condition at post: ${going.displayName} (${course.surface.displayName})",
                    "Rider integrity score: ${offender.jockey.integrityRating}/100 · Prior errors: ${offender.errorsCount}",
                    if (isPhotoFinish) "Margin impacted potential Photo Finish (${round1(photoMarginInches)} in)." else "Estimated margin delta: ${round1(abs(offPos - vicPos) * 0.75 + 0.5)} lengths."
                ),
                recommendedAction = if (offPos < vicPos && abs(offPos - vicPos) <= 2) {
                    "Consider Upholding Objection & placing ${offender.horse.name} behind ${victim.horse.name}."
                } else {
                    "Fine rider for careless drifting; finish order likely stands."
                }
            )
        }

        val result = RaceResult(
            raceId = race.id,
            finishedAtMillis = System.currentTimeMillis(),
            isPhotoFinish = isPhotoFinish,
            photoMarginInches = round1(photoMarginInches),
            totalTimeSeconds = round2(winnerTime),
            fractionalMarkers = fractionalMarkers,
            fractionalTimes = fractionalTimes,
            finalOrder = finalFinishes,
            events = allEvents,
            ticks = tickSnapshots,
            hasStewardsInquiry = inquiry != null,
            inquiryId = inquiry?.id
        )

        return SimulationOutput(result = result, createdInquiry = inquiry)
    }

    private fun SimRunner.toTickState(): RunnerTickState = RunnerTickState(
        horseId = horse.id,
        horseName = horse.name,
        postPosition = entry.postPosition,
        silkColorHex = horse.silkColorHex,
        distanceFurlongs = round2(distanceFeet / FURLONG_FEET),
        lane = lane,
        speedFps = round1(speedFps),
        energyLeft = round1(energy),
        isStumbled = stumbleTimer > 0,
        isBreakingGait = gaitBreakTimer > 0,
        isBlocked = blockedTimer > 0,
        isUnseated = unseated,
        groundLossFeet = round1(groundLossFeet)
    )

    private fun round1(v: Double): Double = (v * 10.0).roundToInt() / 10.0
    private fun round2(v: Double): Double = (v * 100.0).roundToInt() / 100.0

    fun formatRaceClock(seconds: Double): String {
        if (seconds <= 0.0) return "—"
        val mins = (seconds / 60.0).toInt()
        val secs = seconds - (mins * 60.0)
        return if (mins > 0) String.format("%d:%05.2f", mins, secs) else String.format("%.2fs", secs)
    }
}
