package com.example.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.domain.CommissionerNotice
import com.example.domain.Discipline
import com.example.domain.GameState
import com.example.domain.GoingCondition
import com.example.domain.InquiryStatus
import com.example.domain.Race
import com.example.domain.RaceSimulationEngine
import com.example.domain.RaceStatus
import com.example.domain.SaveStorageManager
import com.example.domain.SlotInfo
import com.example.domain.WeatherType
import com.example.domain.WorldSeed
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

enum class NavTab(val route: String, val label: String) {
    DESK("desk", "Stewards"),
    RACE_CARD("card", "Race Card"),
    REGISTRY("registry", "Registry"),
    COURSES("courses", "Courses"),
    LEDGER("ledger", "Ledger")
}

data class RaceReplayState(
    val race: Race,
    val tickIndex: Int = 0,
    val isPlaying: Boolean = true,
    val speedMultiplier: Int = 1,
    val showTelemetryTable: Boolean = false
)

class GameViewModel(application: Application) : AndroidViewModel(application) {

    private val storage = SaveStorageManager(application.applicationContext)

    private val _gameState = MutableStateFlow(
        storage.loadFromSlot(1) ?: WorldSeed.createNewGame().also { storage.saveToSlot(1, it) }
    )
    val gameState: StateFlow<GameState> = _gameState.asStateFlow()

    private val _slots = MutableStateFlow(storage.listSlots())
    val slots: StateFlow<List<SlotInfo>> = _slots.asStateFlow()

    private val _activeTab = MutableStateFlow(NavTab.DESK)
    val activeTab: StateFlow<NavTab> = _activeTab.asStateFlow()

    private val _replayState = MutableStateFlow<RaceReplayState?>(null)
    val replayState: StateFlow<RaceReplayState?> = _replayState.asStateFlow()

    private val _selectedHorseId = MutableStateFlow<String?>(null)
    val selectedHorseId: StateFlow<String?> = _selectedHorseId.asStateFlow()

    private val _selectedInquiryId = MutableStateFlow<String?>(null)
    val selectedInquiryId: StateFlow<String?> = _selectedInquiryId.asStateFlow()

    private val _selectedDisciplineFilter = MutableStateFlow<Discipline?>(null)
    val selectedDisciplineFilter: StateFlow<Discipline?> = _selectedDisciplineFilter.asStateFlow()

    private val _statusMessage = MutableStateFlow<String?>(null)
    val statusMessage: StateFlow<String?> = _statusMessage.asStateFlow()

    private var replayJob: Job? = null

    fun selectTab(tab: NavTab) {
        _activeTab.value = tab
    }

    fun setDisciplineFilter(discipline: Discipline?) {
        _selectedDisciplineFilter.value = discipline
    }

    fun openHorseDetail(horseId: String?) {
        _selectedHorseId.value = horseId
    }

    fun openInquiryDetail(inquiryId: String?) {
        _selectedInquiryId.value = inquiryId
    }

    fun clearStatusMessage() {
        _statusMessage.value = null
    }

    private fun postToast(msg: String) {
        _statusMessage.value = msg
    }

    fun runRace(raceId: String) {
        val state = _gameState.value
        val race = state.raceCard.firstOrNull { it.id == raceId } ?: return
        if (race.status == RaceStatus.COMPLETED) {
            // Re-open summary view (re-simulate ticks if lost on JSON reload)
            val course = state.courses.firstOrNull { it.id == race.courseId } ?: state.courses.first()
            val displayRace = if (race.result?.ticks.isNullOrEmpty()) {
                val rebuilt = RaceSimulationEngine.simulateRace(
                    race = race.copy(status = RaceStatus.SCHEDULED, result = null),
                    course = course,
                    horsesMap = state.horses.associateBy { it.id },
                    jockeysMap = state.jockeys.associateBy { it.id },
                    trainersMap = state.trainers.associateBy { it.id },
                    seed = state.rngSeed + race.cardNumber * 31L
                )
                race.copy(result = race.result?.copy(ticks = rebuilt.result.ticks))
            } else race
            openReplay(displayRace, autoPlay = false, jumpToEnd = true)
            return
        }

        val course = state.courses.firstOrNull { it.id == race.courseId } ?: state.courses.first()
        if (!course.licenseActive) {
            postToast("${course.name} license is suspended. Reinstate it in Courses before running.")
            return
        }

        val simOutput = RaceSimulationEngine.simulateRace(
            race = race,
            course = course,
            horsesMap = state.horses.associateBy { it.id },
            jockeysMap = state.jockeys.associateBy { it.id },
            trainersMap = state.trainers.associateBy { it.id },
            seed = state.rngSeed + state.day * 997L + state.totalRacesRun * 37L
        )
        val completedRace = race.copy(status = RaceStatus.COMPLETED, result = simOutput.result)
        val finishByHorse = simOutput.result.finalOrder.associateBy { it.horseId }
        val heavyPenalty = if (race.going == GoingCondition.HEAVY || race.going == GoingCondition.MUDDY) 5 else 2

        val updatedHorses = state.horses.map { h ->
            val fin = finishByHorse[h.id] ?: return@map h
            val newSoundness = (h.soundness - heavyPenalty - (fin.errorsCount * 4) - if (fin.unseated) 8 else 0).coerceIn(25, 100)
            val newFatigue = (h.fatigue + (if (race.distanceFurlongs >= 12) 24 else 16)).coerceIn(0, 100)
            val newForm = when (fin.placedPosition) {
                1 -> (h.formScore + 4).coerceAtMost(99)
                2, 3 -> (h.formScore + 2).coerceAtMost(99)
                else -> (h.formScore - 1).coerceAtLeast(45)
            }
            h.copy(
                starts = h.starts + 1,
                wins = h.wins + if (fin.placedPosition == 1 && !fin.unseated) 1 else 0,
                places = h.places + if (fin.placedPosition == 2 && !fin.unseated) 1 else 0,
                shows = h.shows + if (fin.placedPosition == 3 && !fin.unseated) 1 else 0,
                careerEarnings = h.careerEarnings + fin.purseEarned,
                soundness = newSoundness,
                fatigue = newFatigue,
                formScore = newForm,
                recentPositions = (h.recentPositions + fin.placedPosition).takeLast(6)
            )
        }

        val jockeyFinishes = simOutput.result.finalOrder.groupBy { it.jockeyId }
        val updatedJockeys = state.jockeys.map { j ->
            val list = jockeyFinishes[j.id] ?: return@map j
            val winsAdded = list.count { it.placedPosition == 1 && !it.unseated }
            j.copy(starts = j.starts + list.size, wins = j.wins + winsAdded)
        }

        val trainerById = state.trainers.associateBy { it.id }
        val trainerStarts = mutableMapOf<String, Int>()
        val trainerWins = mutableMapOf<String, Int>()
        simOutput.result.finalOrder.forEach { fin ->
            val horse = state.horses.firstOrNull { it.id == fin.horseId } ?: return@forEach
            val tid = horse.trainerId
            trainerStarts[tid] = (trainerStarts[tid] ?: 0) + 1
            if (fin.placedPosition == 1 && !fin.unseated) {
                trainerWins[tid] = (trainerWins[tid] ?: 0) + 1
            }
        }
        val updatedTrainers = state.trainers.map { t ->
            t.copy(
                starts = t.starts + (trainerStarts[t.id] ?: 0),
                wins = t.wins + (trainerWins[t.id] ?: 0)
            )
        }

        val newInquiries = simOutput.createdInquiry?.let { listOf(it) + state.inquiries } ?: state.inquiries
        val newNotices = buildList {
            if (simOutput.createdInquiry != null) {
                add(
                    CommissionerNotice(
                        id = "ntc_inq_${completedRace.id}",
                        day = state.day,
                        title = "Stewards' Inquiry Called",
                        body = "${completedRace.name}: ${simOutput.createdInquiry.reason.displayName} involving ${simOutput.createdInquiry.offendingHorseName}.",
                        severity = 3
                    )
                )
            }
            if (simOutput.result.isPhotoFinish) {
                add(
                    CommissionerNotice(
                        id = "ntc_photo_${completedRace.id}",
                        day = state.day,
                        title = "Photo Finish Recorded",
                        body = "${completedRace.name} decided by ${String.format("%.1f", simOutput.result.photoMarginInches)} inches at ${course.name}.",
                        severity = 2
                    )
                )
            }
            addAll(state.notices)
        }.take(25)

        val newCard = state.raceCard.map { if (it.id == completedRace.id) completedRace else it }
        val gateCommission = ((race.purseAmount * 0.22) * (state.fanAttendanceIndex / 75.0)).toLong()
        val updatedState = state.copy(
            treasury = state.treasury + gateCommission - (race.purseAmount * 0.12).toLong(),
            seasonPursesPaid = state.seasonPursesPaid + race.purseAmount,
            totalRacesRun = state.totalRacesRun + 1,
            reputation = (state.reputation + if (simOutput.result.isPhotoFinish) 1 else 0).coerceIn(10, 100),
            horses = updatedHorses,
            jockeys = updatedJockeys,
            trainers = updatedTrainers,
            raceCard = newCard,
            completedRaces = (listOf(completedRace) + state.completedRaces).take(40),
            inquiries = newInquiries,
            notices = newNotices
        )

        _gameState.value = storage.saveToSlot(1, updatedState)
        _slots.value = storage.listSlots()
        openReplay(completedRace, autoPlay = true, jumpToEnd = false)
    }

    fun runAllRemainingRaces() {
        val scheduled = _gameState.value.raceCard.filter { it.status == RaceStatus.SCHEDULED }
        if (scheduled.isEmpty()) {
            postToast("All races on Day ${_gameState.value.day}'s card are already official.")
            return
        }
        scheduled.forEach { r ->
            runRaceSilently(r.id)
        }
        _slots.value = storage.listSlots()
        val pendingCount = _gameState.value.inquiries.count { it.status == InquiryStatus.PENDING }
        postToast("Completed ${scheduled.size} races." + if (pendingCount > 0) " $pendingCount inquiry awaiting ruling." else "")
    }

    private fun runRaceSilently(raceId: String) {
        val state = _gameState.value
        val race = state.raceCard.firstOrNull { it.id == raceId } ?: return
        val course = state.courses.firstOrNull { it.id == race.courseId } ?: state.courses.first()
        if (!course.licenseActive || race.status == RaceStatus.COMPLETED) return

        val simOutput = RaceSimulationEngine.simulateRace(
            race = race,
            course = course,
            horsesMap = state.horses.associateBy { it.id },
            jockeysMap = state.jockeys.associateBy { it.id },
            trainersMap = state.trainers.associateBy { it.id },
            seed = state.rngSeed + state.day * 997L + state.totalRacesRun * 37L
        )
        val completedRace = race.copy(status = RaceStatus.COMPLETED, result = simOutput.result)
        val finishByHorse = simOutput.result.finalOrder.associateBy { it.horseId }
        val heavyPenalty = if (race.going == GoingCondition.HEAVY || race.going == GoingCondition.MUDDY) 5 else 2

        val updatedHorses = state.horses.map { h ->
            val fin = finishByHorse[h.id] ?: return@map h
            h.copy(
                starts = h.starts + 1,
                wins = h.wins + if (fin.placedPosition == 1 && !fin.unseated) 1 else 0,
                places = h.places + if (fin.placedPosition == 2 && !fin.unseated) 1 else 0,
                shows = h.shows + if (fin.placedPosition == 3 && !fin.unseated) 1 else 0,
                careerEarnings = h.careerEarnings + fin.purseEarned,
                soundness = (h.soundness - heavyPenalty - fin.errorsCount * 4).coerceIn(25, 100),
                fatigue = (h.fatigue + 16).coerceIn(0, 100),
                formScore = when (fin.placedPosition) {
                    1 -> (h.formScore + 4).coerceAtMost(99)
                    2, 3 -> (h.formScore + 2).coerceAtMost(99)
                    else -> (h.formScore - 1).coerceAtLeast(45)
                },
                recentPositions = (h.recentPositions + fin.placedPosition).takeLast(6)
            )
        }
        val newInquiries = simOutput.createdInquiry?.let { listOf(it) + state.inquiries } ?: state.inquiries
        val updatedState = state.copy(
            treasury = state.treasury + ((race.purseAmount * 0.14).toLong()),
            seasonPursesPaid = state.seasonPursesPaid + race.purseAmount,
            totalRacesRun = state.totalRacesRun + 1,
            horses = updatedHorses,
            raceCard = state.raceCard.map { if (it.id == completedRace.id) completedRace else it },
            completedRaces = (listOf(completedRace) + state.completedRaces).take(40),
            inquiries = newInquiries
        )
        _gameState.value = storage.saveToSlot(1, updatedState)
    }

    fun openReplay(race: Race, autoPlay: Boolean = true, jumpToEnd: Boolean = false) {
        replayJob?.cancel()
        val maxTick = max(0, (race.result?.ticks?.size ?: 1) - 1)
        val initialTick = if (jumpToEnd) maxTick else 0
        _replayState.value = RaceReplayState(
            race = race,
            tickIndex = initialTick,
            isPlaying = autoPlay && !jumpToEnd && maxTick > 0,
            speedMultiplier = 1
        )
        if (autoPlay && !jumpToEnd && maxTick > 0) startReplayTicker()
    }

    fun closeReplay() {
        replayJob?.cancel()
        _replayState.value = null
    }

    fun toggleReplayPlayPause() {
        val current = _replayState.value ?: return
        val maxTick = max(0, (current.race.result?.ticks?.size ?: 1) - 1)
        val restarting = !current.isPlaying && current.tickIndex >= maxTick
        val next = current.copy(
            tickIndex = if (restarting) 0 else current.tickIndex,
            isPlaying = !current.isPlaying
        )
        _replayState.value = next
        if (next.isPlaying) startReplayTicker() else replayJob?.cancel()
    }

    fun cycleReplaySpeed() {
        val current = _replayState.value ?: return
        val nextSpeed = when (current.speedMultiplier) {
            1 -> 2
            2 -> 4
            else -> 1
        }
        _replayState.value = current.copy(speedMultiplier = nextSpeed)
    }

    fun scrubReplayTick(tickIndex: Int) {
        val current = _replayState.value ?: return
        val maxTick = max(0, (current.race.result?.ticks?.size ?: 1) - 1)
        _replayState.value = current.copy(tickIndex = tickIndex.coerceIn(0, maxTick), isPlaying = false)
        replayJob?.cancel()
    }

    fun jumpReplayToEnd() {
        val current = _replayState.value ?: return
        val maxTick = max(0, (current.race.result?.ticks?.size ?: 1) - 1)
        replayJob?.cancel()
        _replayState.value = current.copy(tickIndex = maxTick, isPlaying = false)
    }

    private fun startReplayTicker() {
        replayJob?.cancel()
        replayJob = viewModelScope.launch {
            while (true) {
                val st = _replayState.value ?: break
                if (!st.isPlaying) break
                val ticks = st.race.result?.ticks ?: break
                if (st.tickIndex >= ticks.lastIndex) {
                    _replayState.value = st.copy(isPlaying = false)
                    break
                }
                val delayMs = (420L / st.speedMultiplier).coerceAtLeast(90L)
                delay(delayMs)
                val latest = _replayState.value ?: break
                if (latest.isPlaying) {
                    _replayState.value = latest.copy(
                        tickIndex = min(latest.tickIndex + 1, ticks.lastIndex)
                    )
                }
            }
        }
    }

    fun resolveInquiry(
        inquiryId: String,
        decision: InquiryStatus,
        fineAmount: Long,
        suspensionDays: Int,
        notes: String
    ) {
        val state = _gameState.value
        val inq = state.inquiries.firstOrNull { it.id == inquiryId } ?: return
        if (inq.status != InquiryStatus.PENDING) return

        val resolvedInq = inq.copy(
            status = decision,
            fineAmount = fineAmount,
            suspensionDays = suspensionDays,
            rulingNotes = notes.ifBlank { decision.displayName },
            resolvedDay = state.day
        )

        var updatedCard = state.raceCard
        var updatedCompleted = state.completedRaces

        if (decision == InquiryStatus.UPHELD_DQ) {
            fun applyDq(race: Race): Race {
                if (race.id != inq.raceId) return race
                val res = race.result ?: return race
                val mutable = res.finalOrder.toMutableList()
                val offIdx = mutable.indexOfFirst { it.horseId == inq.offendingHorseId }
                val vicIdx = mutable.indexOfFirst { it.horseId == inq.affectedHorseId }
                if (offIdx >= 0 && vicIdx >= 0 && offIdx < vicIdx) {
                    val offender = mutable.removeAt(offIdx).copy(dqApplied = true, note = "DQ'd by Stewards")
                    mutable.add(vicIdx, offender)
                    val shares = listOf(0.55, 0.20, 0.12, 0.07, 0.04, 0.02)
                    val reordered = mutable.mapIndexed { idx, f ->
                        f.copy(
                            placedPosition = idx + 1,
                            purseEarned = if (f.unseated) 0L else (race.purseAmount * (shares.getOrNull(idx) ?: 0.0)).toLong()
                        )
                    }
                    return race.copy(result = res.copy(finalOrder = reordered))
                }
                val flagged = res.finalOrder.map {
                    if (it.horseId == inq.offendingHorseId) it.copy(dqApplied = true, note = "Stewards penalty") else it
                }
                return race.copy(result = res.copy(finalOrder = flagged))
            }
            updatedCard = updatedCard.map(::applyDq)
            updatedCompleted = updatedCompleted.map(::applyDq)
        }

        val updatedJockeys = state.jockeys.map { j ->
            if (j.id == inq.offendingJockeyId) {
                j.copy(
                    suspendedDays = j.suspendedDays + suspensionDays,
                    integrityRating = (j.integrityRating - if (decision == InquiryStatus.UPHELD_DQ) 4 else 1).coerceIn(40, 99)
                )
            } else j
        }

        val integrityDelta = when (decision) {
            InquiryStatus.UPHELD_DQ -> 4
            InquiryStatus.FINED_ONLY -> 2
            InquiryStatus.DISMISSED -> -1
            InquiryStatus.PENDING -> 0
        }
        val repDelta = when (decision) {
            InquiryStatus.UPHELD_DQ -> 2
            InquiryStatus.FINED_ONLY -> 1
            else -> 0
        }

        val notice = CommissionerNotice(
            id = "ntc_ruled_${inq.id}",
            day = state.day,
            title = "Ruling: ${decision.displayName}",
            body = "${inq.offendingHorseName} (${inq.raceName}) — Fine: $${fineAmount}, Rider suspension: ${suspensionDays}d.",
            severity = 1
        )

        val updatedState = state.copy(
            treasury = state.treasury + fineAmount,
            integrityIndex = (state.integrityIndex + integrityDelta).coerceIn(10, 100),
            reputation = (state.reputation + repDelta).coerceIn(10, 100),
            jockeys = updatedJockeys,
            raceCard = updatedCard,
            completedRaces = updatedCompleted,
            inquiries = state.inquiries.map { if (it.id == inquiryId) resolvedInq else it },
            notices = (listOf(notice) + state.notices).take(25),
            totalInquiriesResolved = state.totalInquiriesResolved + 1
        )
        _gameState.value = storage.saveToSlot(1, updatedState)
        _slots.value = storage.listSlots()
        _selectedInquiryId.value = null
        postToast("Stewards' ruling recorded: ${decision.displayName}")
    }

    fun inspectAndMaintainCourse(courseId: String, action: String) {
        val state = _gameState.value
        val course = state.courses.firstOrNull { it.id == courseId } ?: return
        val cost = when (action) {
            "drainage" -> 95_000L
            "safety" -> 75_000L
            "water" -> 22_000L
            else -> 0L
        }
        if (cost > 0L && state.treasury < cost) {
            postToast("Insufficient treasury funds for this directive.")
            return
        }

        val updatedCourse = when (action) {
            "drainage" -> course.copy(drainageRating = (course.drainageRating + 6).coerceAtMost(99))
            "safety" -> course.copy(safetyScore = (course.safetyScore + 7).coerceAtMost(99))
            "water" -> {
                val nextGoing = when (course.currentGoing) {
                    GoingCondition.HEAVY -> GoingCondition.SOFT
                    GoingCondition.MUDDY -> GoingCondition.GOOD_TO_SOFT
                    GoingCondition.SOFT -> GoingCondition.GOOD_TO_SOFT
                    GoingCondition.GOOD_TO_SOFT -> GoingCondition.GOOD
                    GoingCondition.FIRM -> GoingCondition.GOOD
                    GoingCondition.GOOD -> GoingCondition.FIRM
                }
                course.copy(currentGoing = nextGoing)
            }
            "license" -> course.copy(licenseActive = !course.licenseActive)
            else -> course
        }

        val updatedCard = if (action == "water") {
            state.raceCard.map { r ->
                if (r.courseId == courseId && r.status == RaceStatus.SCHEDULED) r.copy(going = updatedCourse.currentGoing) else r
            }
        } else state.raceCard

        val updatedState = state.copy(
            treasury = state.treasury - cost,
            integrityIndex = (state.integrityIndex + if (action == "safety") 2 else 0).coerceIn(10, 100),
            courses = state.courses.map { if (it.id == courseId) updatedCourse else it },
            raceCard = updatedCard
        )
        _gameState.value = storage.saveToSlot(1, updatedState)
        postToast(
            when (action) {
                "drainage" -> "${course.name} drainage upgraded to ${updatedCourse.drainageRating}."
                "safety" -> "${course.name} rail & safety audited (${updatedCourse.safetyScore}/100)."
                "water" -> "${course.name} going conditioned to ${updatedCourse.currentGoing.displayName}."
                "license" -> if (updatedCourse.licenseActive) "${course.name} license reinstated." else "${course.name} license suspended."
                else -> "Updated."
            }
        )
    }

    fun vetClearHorse(horseId: String) {
        val state = _gameState.value
        val horse = state.horses.firstOrNull { it.id == horseId } ?: return
        val fee = 8_500L
        if (state.treasury < fee) {
            postToast("Insufficient treasury for veterinary recovery stipend.")
            return
        }
        val updated = state.horses.map {
            if (it.id == horseId) it.copy(
                soundness = (it.soundness + 12).coerceAtMost(100),
                fatigue = (it.fatigue - 28).coerceAtLeast(0)
            ) else it
        }
        _gameState.value = storage.saveToSlot(1, state.copy(treasury = state.treasury - fee, horses = updated))
        postToast("${horse.name} cleared veterinary inspection (+12 Soundness).")
    }

    fun advanceRaceDay() {
        val state = _gameState.value
        val pendingInquiries = state.inquiries.count { it.status == InquiryStatus.PENDING }
        if (pendingInquiries > 0) {
            postToast("Resolve $pendingInquiries pending Stewards' Inquiry before advancing.")
            _activeTab.value = NavTab.DESK
            return
        }

        val newDay = state.day + 1
        val newSeason = if (newDay % 30 == 1) state.season + 1 else state.season
        val rng = Random(state.rngSeed + newDay * 101L)

        // Update weather & going dynamically based on course drainage
        val updatedCourses = state.courses.map { c ->
            val weather = WeatherType.entries[rng.nextInt(WeatherType.entries.size)]
            val going = when (weather) {
                WeatherType.HEAVY_RAIN -> if (c.surface.name == "DIRT") GoingCondition.MUDDY else GoingCondition.HEAVY
                WeatherType.LIGHT_RAIN -> if (c.drainageRating >= 86) GoingCondition.GOOD_TO_SOFT else GoingCondition.SOFT
                WeatherType.MORNING_MIST -> GoingCondition.GOOD_TO_SOFT
                WeatherType.OVERCAST -> GoingCondition.GOOD
                WeatherType.CLEAR -> if (rng.nextDouble() < 0.45) GoingCondition.FIRM else GoingCondition.GOOD
            }
            c.copy(weather = weather, currentGoing = going)
        }

        val maintTotal = updatedCourses.sumOf { it.maintenanceCostPerDay }
        val dailyRevenue = (165_000L * (state.fanAttendanceIndex / 75.0)).toLong()
        val updatedHorses = state.horses.map { h ->
            h.copy(
                fatigue = (h.fatigue - 18).coerceAtLeast(0),
                soundness = (h.soundness + 3).coerceAtMost(100),
                suspendedDays = (h.suspendedDays - 1).coerceAtLeast(0)
            )
        }
        val updatedJockeys = state.jockeys.map { j ->
            j.copy(suspendedDays = (j.suspendedDays - 1).coerceAtLeast(0))
        }

        val newCard = WorldSeed.generateRaceCard(
            day = newDay,
            courses = updatedCourses,
            horses = updatedHorses,
            jockeys = updatedJockeys,
            rng = rng
        )

        val dayNotice = CommissionerNotice(
            id = "ntc_day_$newDay",
            day = newDay,
            title = "Race Day $newDay Published",
            body = "6 new multi-discipline races posted. Maintenance: $${maintTotal / 1000}k · Gate revenue: $${dailyRevenue / 1000}k.",
            severity = 1
        )

        val updatedState = state.copy(
            season = newSeason,
            day = newDay,
            treasury = state.treasury + dailyRevenue - maintTotal,
            fanAttendanceIndex = (state.fanAttendanceIndex + rng.nextInt(-2, 4)).coerceIn(45, 100),
            courses = updatedCourses,
            horses = updatedHorses,
            jockeys = updatedJockeys,
            raceCard = newCard,
            notices = (listOf(dayNotice) + state.notices).take(25)
        )
        _gameState.value = storage.saveToSlot(1, updatedState)
        _slots.value = storage.listSlots()
        postToast("Advanced to Season $newSeason · Day $newDay.")
    }

    fun saveToSlot(slot: Int, customName: String?) {
        val updated = storage.saveToSlot(slot, _gameState.value, customName)
        _gameState.value = updated
        _slots.value = storage.listSlots()
        postToast("Saved \"${updated.saveName}\" to Slot $slot.")
    }

    fun loadFromSlot(slot: Int) {
        val loaded = storage.loadFromSlot(slot)
        if (loaded != null) {
            _gameState.value = loaded
            _replayState.value = null
            _selectedInquiryId.value = null
            _selectedHorseId.value = null
            postToast("Loaded \"${loaded.saveName}\" from Slot $slot.")
        } else {
            postToast("Slot $slot is empty.")
        }
    }

    fun deleteSlot(slot: Int) {
        storage.deleteSlot(slot)
        _slots.value = storage.listSlots()
        postToast("Cleared Save Slot $slot.")
    }

    fun newCharter(commissionerName: String, saveName: String) {
        val fresh = WorldSeed.createNewGame(
            commissionerName = commissionerName.ifBlank { "A. Holloway, Esq." },
            saveName = saveName.ifBlank { "New Charter" },
            seed = System.currentTimeMillis()
        )
        _gameState.value = storage.saveToSlot(1, fresh)
        _slots.value = storage.listSlots()
        _activeTab.value = NavTab.DESK
        postToast("Commissioned new charter: ${fresh.saveName}.")
    }

    fun exportCurrentJson(): String = storage.exportJson(_gameState.value)

    fun importJson(raw: String) {
        val result = storage.importJson(raw)
        result.onSuccess { imported ->
            _gameState.value = storage.saveToSlot(1, imported)
            _slots.value = storage.listSlots()
            postToast("Imported \"${imported.saveName}\" (Day ${imported.day}).")
        }.onFailure { err ->
            postToast("Import failed: ${err.message ?: "Invalid JSON format"}")
        }
    }
}
