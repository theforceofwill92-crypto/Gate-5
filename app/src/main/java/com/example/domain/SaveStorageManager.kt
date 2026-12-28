package com.example.domain

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class SaveStorageManager(private val context: Context) {

    private val savesDir: File
        get() = File(context.filesDir, "saves").also { if (!it.exists()) it.mkdirs() }

    private fun slotFile(slot: Int): File = File(savesDir, "slot_${slot.coerceIn(1, 3)}.json")

    fun listSlots(): List<SlotInfo> = (1..3).map { slot ->
        val file = slotFile(slot)
        if (!file.exists()) {
            SlotInfo(slotNumber = slot, exists = false)
        } else {
            runCatching {
                val json = JSONObject(file.readText())
                SlotInfo(
                    slotNumber = slot,
                    exists = true,
                    saveName = json.optString("saveName", "Charter $slot"),
                    season = json.optInt("season", 1),
                    day = json.optInt("day", 1),
                    treasury = json.optLong("treasury", 0L),
                    integrityIndex = json.optInt("integrityIndex", 80),
                    totalRacesRun = json.optInt("totalRacesRun", 0),
                    savedAtMillis = json.optLong("savedAtMillis", file.lastModified())
                )
            }.getOrElse {
                SlotInfo(slotNumber = slot, exists = false)
            }
        }
    }

    fun saveToSlot(slot: Int, state: GameState, customName: String? = null): GameState {
        val updated = state.copy(
            saveName = customName?.takeIf { it.isNotBlank() } ?: state.saveName,
            savedAtMillis = System.currentTimeMillis()
        )
        slotFile(slot).writeText(encode(updated))
        return updated
    }

    fun loadFromSlot(slot: Int): GameState? {
        val file = slotFile(slot)
        if (!file.exists()) return null
        return runCatching { decode(file.readText()) }.getOrNull()
    }

    fun deleteSlot(slot: Int) {
        slotFile(slot).takeIf { it.exists() }?.delete()
    }

    fun exportJson(state: GameState): String = encode(state.copy(savedAtMillis = System.currentTimeMillis()))

    fun importJson(raw: String): Result<GameState> = runCatching { decode(raw) }

    private fun encode(s: GameState): String {
        val root = JSONObject()
        root.put("version", s.version)
        root.put("saveName", s.saveName)
        root.put("savedAtMillis", s.savedAtMillis)
        root.put("season", s.season)
        root.put("day", s.day)
        root.put("commissionerName", s.commissionerName)
        root.put("treasury", s.treasury)
        root.put("integrityIndex", s.integrityIndex)
        root.put("reputation", s.reputation)
        root.put("fanAttendanceIndex", s.fanAttendanceIndex)
        root.put("activeCourseId", s.activeCourseId)
        root.put("seasonPursesPaid", s.seasonPursesPaid)
        root.put("totalRacesRun", s.totalRacesRun)
        root.put("totalInquiriesResolved", s.totalInquiriesResolved)
        root.put("rngSeed", s.rngSeed)

        root.put("horses", JSONArray().apply { s.horses.forEach { put(encodeHorse(it)) } })
        root.put("jockeys", JSONArray().apply { s.jockeys.forEach { put(encodeJockey(it)) } })
        root.put("trainers", JSONArray().apply { s.trainers.forEach { put(encodeTrainer(it)) } })
        root.put("owners", JSONArray().apply { s.owners.forEach { put(encodeOwner(it)) } })
        root.put("courses", JSONArray().apply { s.courses.forEach { put(encodeCourse(it)) } })
        root.put("raceCard", JSONArray().apply { s.raceCard.forEach { put(encodeRace(it, includeTicks = false)) } })
        root.put("completedRaces", JSONArray().apply {
            s.completedRaces.takeLast(30).forEach { put(encodeRace(it, includeTicks = false)) }
        })
        root.put("inquiries", JSONArray().apply { s.inquiries.forEach { put(encodeInquiry(it)) } })
        root.put("notices", JSONArray().apply { s.notices.takeLast(25).forEach { put(encodeNotice(it)) } })
        return root.toString(2)
    }

    private fun decode(raw: String): GameState {
        val r = JSONObject(raw)
        return GameState(
            version = r.optInt("version", 1),
            saveName = r.optString("saveName", "Imported Charter"),
            savedAtMillis = r.optLong("savedAtMillis", System.currentTimeMillis()),
            season = r.getInt("season"),
            day = r.getInt("day"),
            commissionerName = r.optString("commissionerName", "A. Holloway, Esq."),
            treasury = r.getLong("treasury"),
            integrityIndex = r.getInt("integrityIndex"),
            reputation = r.getInt("reputation"),
            fanAttendanceIndex = r.optInt("fanAttendanceIndex", 75),
            activeCourseId = r.optString("activeCourseId", "crs_ascot"),
            horses = r.getJSONArray("horses").mapObj(::decodeHorse),
            jockeys = r.getJSONArray("jockeys").mapObj(::decodeJockey),
            trainers = r.getJSONArray("trainers").mapObj(::decodeTrainer),
            owners = r.getJSONArray("owners").mapObj(::decodeOwner),
            courses = r.getJSONArray("courses").mapObj(::decodeCourse),
            raceCard = r.getJSONArray("raceCard").mapObj(::decodeRace),
            completedRaces = r.optJSONArray("completedRaces")?.mapObj(::decodeRace) ?: emptyList(),
            inquiries = r.optJSONArray("inquiries")?.mapObj(::decodeInquiry) ?: emptyList(),
            notices = r.optJSONArray("notices")?.mapObj(::decodeNotice) ?: emptyList(),
            seasonPursesPaid = r.optLong("seasonPursesPaid", 0L),
            totalRacesRun = r.optInt("totalRacesRun", 0),
            totalInquiriesResolved = r.optInt("totalInquiriesResolved", 0),
            rngSeed = r.optLong("rngSeed", 20261221L)
        )
    }

    private fun encodeHorse(h: Horse) = JSONObject().apply {
        put("id", h.id); put("name", h.name); put("age", h.age); put("sex", h.sex)
        put("coatColor", h.coatColor); put("discipline", h.discipline.name)
        put("preferredSurface", h.preferredSurface.name); put("preferredGoing", h.preferredGoing.name)
        put("runningStyle", h.runningStyle.name); put("speed", h.speed); put("stamina", h.stamina)
        put("acceleration", h.acceleration); put("jumping", h.jumping); put("gait", h.gait)
        put("courage", h.courage); put("soundness", h.soundness); put("formScore", h.formScore)
        put("weightLbs", h.weightLbs)
        put("bloodline", JSONObject().apply {
            put("sire", h.bloodline.sire); put("dam", h.bloodline.dam)
            put("damsire", h.bloodline.damsire); put("dosageIndex", h.bloodline.dosageIndex)
        })
        put("trainerId", h.trainerId); put("ownerId", h.ownerId)
        put("starts", h.starts); put("wins", h.wins); put("places", h.places); put("shows", h.shows)
        put("careerEarnings", h.careerEarnings); put("silkColorHex", h.silkColorHex)
        put("fatigue", h.fatigue); put("suspendedDays", h.suspendedDays)
        put("recentPositions", JSONArray(h.recentPositions))
    }

    private fun decodeHorse(o: JSONObject): Horse {
        val b = o.getJSONObject("bloodline")
        val rp = o.optJSONArray("recentPositions")
        val recent = if (rp == null) emptyList() else List(rp.length()) { rp.getInt(it) }
        return Horse(
            id = o.getString("id"), name = o.getString("name"), age = o.getInt("age"),
            sex = o.getString("sex"), coatColor = o.getString("coatColor"),
            discipline = Discipline.valueOf(o.getString("discipline")),
            preferredSurface = SurfaceType.valueOf(o.getString("preferredSurface")),
            preferredGoing = GoingCondition.valueOf(o.getString("preferredGoing")),
            runningStyle = RunningStyle.valueOf(o.getString("runningStyle")),
            speed = o.getInt("speed"), stamina = o.getInt("stamina"),
            acceleration = o.getInt("acceleration"), jumping = o.getInt("jumping"),
            gait = o.getInt("gait"), courage = o.getInt("courage"),
            soundness = o.getInt("soundness"), formScore = o.getInt("formScore"),
            weightLbs = o.getInt("weightLbs"),
            bloodline = Bloodline(b.getString("sire"), b.getString("dam"), b.getString("damsire"), b.getDouble("dosageIndex")),
            trainerId = o.getString("trainerId"), ownerId = o.getString("ownerId"),
            starts = o.getInt("starts"), wins = o.getInt("wins"), places = o.getInt("places"),
            shows = o.getInt("shows"), careerEarnings = o.getLong("careerEarnings"),
            silkColorHex = o.getLong("silkColorHex"), fatigue = o.optInt("fatigue", 0),
            suspendedDays = o.optInt("suspendedDays", 0), recentPositions = recent
        )
    }

    private fun encodeJockey(j: Jockey) = JSONObject().apply {
        put("id", j.id); put("name", j.name); put("initials", j.initials)
        put("isDriver", j.isDriver); put("skill", j.skill); put("paceJudgment", j.paceJudgment)
        put("finishStrength", j.finishStrength); put("integrityRating", j.integrityRating)
        put("wins", j.wins); put("starts", j.starts); put("suspendedDays", j.suspendedDays)
    }

    private fun decodeJockey(o: JSONObject) = Jockey(
        id = o.getString("id"), name = o.getString("name"), initials = o.getString("initials"),
        isDriver = o.getBoolean("isDriver"), skill = o.getInt("skill"),
        paceJudgment = o.getInt("paceJudgment"), finishStrength = o.getInt("finishStrength"),
        integrityRating = o.getInt("integrityRating"), wins = o.getInt("wins"),
        starts = o.getInt("starts"), suspendedDays = o.optInt("suspendedDays", 0)
    )

    private fun encodeTrainer(t: Trainer) = JSONObject().apply {
        put("id", t.id); put("name", t.name); put("stableName", t.stableName)
        put("specialty", t.specialty.name); put("conditioning", t.conditioning)
        put("tactics", t.tactics); put("integrityRating", t.integrityRating)
        put("wins", t.wins); put("starts", t.starts); put("finesTotal", t.finesTotal)
    }

    private fun decodeTrainer(o: JSONObject) = Trainer(
        id = o.getString("id"), name = o.getString("name"), stableName = o.getString("stableName"),
        specialty = Discipline.valueOf(o.getString("specialty")),
        conditioning = o.getInt("conditioning"), tactics = o.getInt("tactics"),
        integrityRating = o.getInt("integrityRating"), wins = o.getInt("wins"),
        starts = o.getInt("starts"), finesTotal = o.optLong("finesTotal", 0L)
    )

    private fun encodeOwner(w: OwnerSyndicate) = JSONObject().apply {
        put("id", w.id); put("name", w.name); put("emblemCode", w.emblemCode)
        put("primaryColorHex", w.primaryColorHex); put("prestige", w.prestige); put("treasury", w.treasury)
    }

    private fun decodeOwner(o: JSONObject) = OwnerSyndicate(
        id = o.getString("id"), name = o.getString("name"), emblemCode = o.getString("emblemCode"),
        primaryColorHex = o.getLong("primaryColorHex"), prestige = o.getInt("prestige"),
        treasury = o.getLong("treasury")
    )

    private fun encodeCourse(c: Racecourse) = JSONObject().apply {
        put("id", c.id); put("name", c.name); put("location", c.location)
        put("geometry", c.geometry.name); put("surface", c.surface.name)
        put("lengthFurlongs", c.lengthFurlongs); put("railBias", c.railBias)
        put("purseTier", c.purseTier.name); put("currentGoing", c.currentGoing.name)
        put("weather", c.weather.name); put("drainageRating", c.drainageRating)
        put("safetyScore", c.safetyScore); put("maintenanceCostPerDay", c.maintenanceCostPerDay)
        put("licenseActive", c.licenseActive); put("trackRecordSeconds", c.trackRecordSeconds)
    }

    private fun decodeCourse(o: JSONObject) = Racecourse(
        id = o.getString("id"), name = o.getString("name"), location = o.getString("location"),
        geometry = TrackGeometry.valueOf(o.getString("geometry")),
        surface = SurfaceType.valueOf(o.getString("surface")),
        lengthFurlongs = o.getDouble("lengthFurlongs"), railBias = o.getDouble("railBias"),
        purseTier = PurseTier.valueOf(o.getString("purseTier")),
        currentGoing = GoingCondition.valueOf(o.getString("currentGoing")),
        weather = WeatherType.valueOf(o.getString("weather")),
        drainageRating = o.getInt("drainageRating"), safetyScore = o.getInt("safetyScore"),
        maintenanceCostPerDay = o.getLong("maintenanceCostPerDay"),
        licenseActive = o.getBoolean("licenseActive"), trackRecordSeconds = o.getDouble("trackRecordSeconds")
    )

    private fun encodeRace(race: Race, includeTicks: Boolean) = JSONObject().apply {
        put("id", race.id); put("cardNumber", race.cardNumber); put("name", race.name)
        put("courseId", race.courseId); put("discipline", race.discipline.name)
        put("distanceFurlongs", race.distanceFurlongs); put("purseTier", race.purseTier.name)
        put("purseAmount", race.purseAmount); put("going", race.going.name)
        put("scheduledDay", race.scheduledDay); put("status", race.status.name)
        put("entries", JSONArray().apply {
            race.entries.forEach { e ->
                put(JSONObject().apply {
                    put("horseId", e.horseId); put("jockeyId", e.jockeyId)
                    put("postPosition", e.postPosition); put("morningLineDecimal", e.morningLineDecimal)
                    put("fractionalOddsLabel", e.fractionalOddsLabel); put("carriedWeightLbs", e.carriedWeightLbs)
                })
            }
        })
        race.result?.let { res ->
            put("result", JSONObject().apply {
                put("raceId", res.raceId); put("finishedAtMillis", res.finishedAtMillis)
                put("isPhotoFinish", res.isPhotoFinish); put("photoMarginInches", res.photoMarginInches)
                put("totalTimeSeconds", res.totalTimeSeconds)
                put("fractionalMarkers", JSONArray(res.fractionalMarkers))
                put("fractionalTimes", JSONArray(res.fractionalTimes))
                put("hasStewardsInquiry", res.hasStewardsInquiry)
                put("inquiryId", res.inquiryId ?: JSONObject.NULL)
                put("finalOrder", JSONArray().apply {
                    res.finalOrder.forEach { f ->
                        put(JSONObject().apply {
                            put("horseId", f.horseId); put("horseName", f.horseName)
                            put("jockeyId", f.jockeyId); put("jockeyName", f.jockeyName)
                            put("postPosition", f.postPosition); put("finishPosition", f.finishPosition)
                            put("placedPosition", f.placedPosition); put("timeSeconds", f.timeSeconds)
                            put("marginLengths", f.marginLengths)
                            put("splitSeconds", JSONArray(f.splitSeconds))
                            put("morningLineLabel", f.morningLineLabel); put("silkColorHex", f.silkColorHex)
                            put("peakSpeedMph", f.peakSpeedMph); put("groundLossFeet", f.groundLossFeet)
                            put("errorsCount", f.errorsCount); put("dqApplied", f.dqApplied)
                            put("unseated", f.unseated); put("purseEarned", f.purseEarned); put("note", f.note)
                        })
                    }
                })
                put("events", JSONArray().apply {
                    res.events.forEach { ev ->
                        put(JSONObject().apply {
                            put("furlong", ev.furlong); put("horseId", ev.horseId)
                            put("horseName", ev.horseName); put("kind", ev.kind.name)
                            put("description", ev.description); put("severity", ev.severity)
                        })
                    }
                })
                if (!includeTicks) put("ticks", JSONArray())
            })
        }
    }

    private fun decodeRace(o: JSONObject): Race {
        val entries = o.getJSONArray("entries").mapObj { e ->
            RaceEntry(
                horseId = e.getString("horseId"), jockeyId = e.getString("jockeyId"),
                postPosition = e.getInt("postPosition"),
                morningLineDecimal = e.getDouble("morningLineDecimal"),
                fractionalOddsLabel = e.getString("fractionalOddsLabel"),
                carriedWeightLbs = e.getInt("carriedWeightLbs")
            )
        }
        val resObj = o.optJSONObject("result")
        val result = resObj?.let { ro ->
            val markers = ro.optJSONArray("fractionalMarkers")?.let { a -> List(a.length()) { a.getString(it) } } ?: emptyList()
            val times = ro.optJSONArray("fractionalTimes")?.let { a -> List(a.length()) { a.getDouble(it) } } ?: emptyList()
            val order = ro.getJSONArray("finalOrder").mapObj { f ->
                val splits = f.optJSONArray("splitSeconds")?.let { a -> List(a.length()) { a.getDouble(it) } } ?: emptyList()
                RunnerFinish(
                    horseId = f.getString("horseId"), horseName = f.getString("horseName"),
                    jockeyId = f.getString("jockeyId"), jockeyName = f.getString("jockeyName"),
                    postPosition = f.getInt("postPosition"), finishPosition = f.getInt("finishPosition"),
                    placedPosition = f.getInt("placedPosition"), timeSeconds = f.getDouble("timeSeconds"),
                    marginLengths = f.getDouble("marginLengths"), splitSeconds = splits,
                    morningLineLabel = f.getString("morningLineLabel"), silkColorHex = f.getLong("silkColorHex"),
                    peakSpeedMph = f.getDouble("peakSpeedMph"), groundLossFeet = f.getDouble("groundLossFeet"),
                    errorsCount = f.getInt("errorsCount"), dqApplied = f.getBoolean("dqApplied"),
                    unseated = f.optBoolean("unseated", false), purseEarned = f.getLong("purseEarned"),
                    note = f.optString("note", "")
                )
            }
            val events = ro.optJSONArray("events")?.mapObj { ev ->
                RaceEvent(
                    furlong = ev.getDouble("furlong"), horseId = ev.getString("horseId"),
                    horseName = ev.getString("horseName"), kind = RaceEventKind.valueOf(ev.getString("kind")),
                    description = ev.getString("description"), severity = ev.getInt("severity")
                )
            } ?: emptyList()
            RaceResult(
                raceId = ro.getString("raceId"), finishedAtMillis = ro.getLong("finishedAtMillis"),
                isPhotoFinish = ro.getBoolean("isPhotoFinish"), photoMarginInches = ro.getDouble("photoMarginInches"),
                totalTimeSeconds = ro.getDouble("totalTimeSeconds"), fractionalMarkers = markers,
                fractionalTimes = times, finalOrder = order, events = events, ticks = emptyList(),
                hasStewardsInquiry = ro.getBoolean("hasStewardsInquiry"),
                inquiryId = if (ro.isNull("inquiryId")) null else ro.optString("inquiryId")
            )
        }
        return Race(
            id = o.getString("id"), cardNumber = o.getInt("cardNumber"), name = o.getString("name"),
            courseId = o.getString("courseId"), discipline = Discipline.valueOf(o.getString("discipline")),
            distanceFurlongs = o.getDouble("distanceFurlongs"), purseTier = PurseTier.valueOf(o.getString("purseTier")),
            purseAmount = o.getLong("purseAmount"), going = GoingCondition.valueOf(o.getString("going")),
            scheduledDay = o.getInt("scheduledDay"), entries = entries,
            status = RaceStatus.valueOf(o.getString("status")), result = result
        )
    }

    private fun encodeInquiry(inq: StewardsInquiry) = JSONObject().apply {
        put("id", inq.id); put("raceId", inq.raceId); put("raceName", inq.raceName)
        put("courseName", inq.courseName); put("day", inq.day); put("reason", inq.reason.name)
        put("offendingHorseId", inq.offendingHorseId); put("offendingHorseName", inq.offendingHorseName)
        put("affectedHorseId", inq.affectedHorseId); put("affectedHorseName", inq.affectedHorseName)
        put("offendingJockeyId", inq.offendingJockeyId); put("offendingJockeyName", inq.offendingJockeyName)
        put("summary", inq.summary); put("evidenceLines", JSONArray(inq.evidenceLines))
        put("recommendedAction", inq.recommendedAction); put("status", inq.status.name)
        put("rulingNotes", inq.rulingNotes); put("fineAmount", inq.fineAmount)
        put("suspensionDays", inq.suspensionDays); put("resolvedDay", inq.resolvedDay ?: JSONObject.NULL)
    }

    private fun decodeInquiry(o: JSONObject): StewardsInquiry {
        val evArr = o.optJSONArray("evidenceLines")
        val ev = if (evArr == null) emptyList() else List(evArr.length()) { evArr.getString(it) }
        return StewardsInquiry(
            id = o.getString("id"), raceId = o.getString("raceId"), raceName = o.getString("raceName"),
            courseName = o.getString("courseName"), day = o.getInt("day"),
            reason = InquiryReason.valueOf(o.getString("reason")),
            offendingHorseId = o.getString("offendingHorseId"), offendingHorseName = o.getString("offendingHorseName"),
            affectedHorseId = o.getString("affectedHorseId"), affectedHorseName = o.getString("affectedHorseName"),
            offendingJockeyId = o.getString("offendingJockeyId"), offendingJockeyName = o.getString("offendingJockeyName"),
            summary = o.getString("summary"), evidenceLines = ev,
            recommendedAction = o.getString("recommendedAction"),
            status = InquiryStatus.valueOf(o.getString("status")),
            rulingNotes = o.optString("rulingNotes", ""), fineAmount = o.optLong("fineAmount", 0L),
            suspensionDays = o.optInt("suspensionDays", 0),
            resolvedDay = if (o.isNull("resolvedDay")) null else o.optInt("resolvedDay")
        )
    }

    private fun encodeNotice(n: CommissionerNotice) = JSONObject().apply {
        put("id", n.id); put("day", n.day); put("title", n.title)
        put("body", n.body); put("severity", n.severity)
    }

    private fun decodeNotice(o: JSONObject) = CommissionerNotice(
        id = o.getString("id"), day = o.getInt("day"), title = o.getString("title"),
        body = o.getString("body"), severity = o.getInt("severity")
    )

    private inline fun <T> JSONArray.mapObj(block: (JSONObject) -> T): List<T> =
        List(length()) { idx -> block(getJSONObject(idx)) }
}
