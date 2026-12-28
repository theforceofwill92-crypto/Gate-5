package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.SkipNext
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.domain.RaceSimulationEngine
import com.example.ui.RaceReplayState
import com.example.ui.components.DarkSlatePanel
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoingPill
import com.example.ui.components.ParchmentCard
import com.example.ui.components.SilkClothBadge
import com.example.ui.components.StatusDotPill
import com.example.ui.components.formatCurrency
import com.example.ui.theme.AgedVellum
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.DarkSlate
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.GoldSoft
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.HunterGreenDeep
import com.example.ui.theme.MonoTelemetryLarge
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateMuted
import com.example.ui.theme.SlateSurface
import com.example.ui.theme.SlateText
import com.example.ui.theme.TurfGreen
import kotlin.math.max

@Composable
fun RaceReplayOverlay(
    replay: RaceReplayState,
    courseName: String,
    onClose: () -> Unit,
    onTogglePlayPause: () -> Unit,
    onCycleSpeed: () -> Unit,
    onScrub: (Int) -> Unit,
    onJumpToEnd: () -> Unit,
    onOpenInquiry: (String) -> Unit
) {
    BackHandler { onClose() }

    val race = replay.race
    val result = race.result ?: return
    val ticks = result.ticks
    val safeTickIdx = replay.tickIndex.coerceIn(0, max(0, ticks.lastIndex))
    val currentTick = ticks.getOrNull(safeTickIdx)
    val isFinished = ticks.isEmpty() || safeTickIdx >= ticks.lastIndex

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = AgedVellum
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Hunter Green Stewards Top Bar
            Surface(
                color = HunterGreen,
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 8.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(
                        onClick = onClose,
                        modifier = Modifier.testTag("close_replay_button")
                    ) {
                        Icon(
                            Icons.Filled.Close,
                            contentDescription = stringResource(R.string.cd_close),
                            tint = Parchment
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = race.name,
                            style = MaterialTheme.typography.titleLarge,
                            color = Parchment,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "$courseName · ${race.distanceFurlongs}f · ${formatCurrency(race.purseAmount)}",
                            style = MonoTelemetrySmall,
                            color = GoldHighlight
                        )
                    }
                    DisciplinePill(discipline = race.discipline, compact = true)
                    Spacer(Modifier.width(8.dp))
                }
            }

            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .widthIn(max = 680.dp),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // Live Tick Telemetry Console & Canvas Track Visualizer
                    item {
                        DarkSlatePanel {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(
                                        text = if (isFinished) "FINAL CLOCK" else "LIVE TELEMETRY",
                                        style = MonoTelemetrySmall,
                                        color = GoldHighlight
                                    )
                                    Text(
                                        text = RaceSimulationEngine.formatRaceClock(
                                            currentTick?.elapsedSeconds ?: result.totalTimeSeconds
                                        ),
                                        style = MonoTelemetryLarge.copy(fontSize = 24.sp),
                                        color = SlateText
                                    )
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(
                                        text = "LEADER FURLONG",
                                        style = MonoTelemetrySmall,
                                        color = SlateMuted
                                    )
                                    Text(
                                        text = "${currentTick?.leaderFurlong ?: race.distanceFurlongs} / ${race.distanceFurlongs}f",
                                        style = MonoTelemetryMedium,
                                        color = Color(0xFF7AD9A8)
                                    )
                                }
                            }

                            Spacer(Modifier.height(10.dp))

                            // Track Strip Canvas Visualization
                            val runnersState = currentTick?.positions
                                ?.sortedByDescending { it.distanceFurlongs }
                                ?: emptyList()

                            if (runnersState.isNotEmpty()) {
                                val trackBg = when {
                                    race.discipline.isHarness -> Color(0xFF5D5344)
                                    race.discipline.defaultSurface.name == "DIRT" -> Color(0xFF5C402C)
                                    else -> TurfGreen
                                }
                                Canvas(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height((runnersState.size * 26 + 24).coerceAtLeast(130).dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(trackBg)
                                        .border(1.dp, BurnishedGold.copy(alpha = 0.6f), RoundedCornerShape(10.dp))
                                ) {
                                    val padLeft = 14.dp.toPx()
                                    val padRight = 24.dp.toPx()
                                    val usableW = (size.width - padLeft - padRight).coerceAtLeast(1f)
                                    val rowH = (size.height - 16.dp.toPx()) / runnersState.size.coerceAtLeast(1)

                                    // Furlong gridlines
                                    val fCount = race.distanceFurlongs.toInt().coerceAtLeast(2)
                                    for (f in 1 until fCount) {
                                        val x = padLeft + (f.toFloat() / race.distanceFurlongs.toFloat()) * usableW
                                        drawLine(
                                            color = Color.White.copy(alpha = 0.22f),
                                            start = Offset(x, 0f),
                                            end = Offset(x, size.height),
                                            strokeWidth = 1.dp.toPx(),
                                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 6f), 0f)
                                        )
                                    }

                                    // Finish wire
                                    val finishX = padLeft + usableW
                                    drawLine(
                                        color = BurnishedGold,
                                        start = Offset(finishX, 0f),
                                        end = Offset(finishX, size.height),
                                        strokeWidth = 3.dp.toPx()
                                    )

                                    // Runners
                                    runnersState.forEachIndexed { idx, rn ->
                                        val y = 8.dp.toPx() + idx * rowH + rowH / 2f
                                        drawLine(
                                            color = Color.White.copy(alpha = 0.14f),
                                            start = Offset(padLeft, y),
                                            end = Offset(finishX, y),
                                            strokeWidth = 1.dp.toPx()
                                        )
                                        val frac = (rn.distanceFurlongs / race.distanceFurlongs).toFloat().coerceIn(0f, 1f)
                                        val rx = padLeft + frac * usableW
                                        val markerColor = when {
                                            rn.isUnseated -> CrimsonFlag
                                            rn.isStumbled || rn.isBreakingGait -> Color(0xFFF5C469)
                                            else -> Color(rn.silkColorHex)
                                        }
                                        drawCircle(
                                            color = Color.White,
                                            radius = 9.dp.toPx(),
                                            center = Offset(rx, y)
                                        )
                                        drawCircle(
                                            color = markerColor,
                                            radius = 7.dp.toPx(),
                                            center = Offset(rx, y)
                                        )
                                    }
                                }

                                Spacer(Modifier.height(8.dp))
                                // Live order tags
                                runnersState.take(4).forEachIndexed { idx, rn ->
                                    val alert = when {
                                        rn.isUnseated -> "UNSEATED"
                                        rn.isStumbled -> "STUMBLE"
                                        rn.isBreakingGait -> "OFF-GAIT"
                                        rn.isBlocked -> "BLOCKED"
                                        else -> "${rn.energyLeft.toInt()}% ENR"
                                    }
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 2.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = "${idx + 1}.",
                                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                                color = GoldHighlight,
                                                modifier = Modifier.width(20.dp)
                                            )
                                            Text(
                                                text = rn.horseName,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = SlateText,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        Text(
                                            text = "L${rn.lane} · ${rn.groundLossFeet}ft loss · $alert",
                                            style = MonoTelemetrySmall,
                                            color = if (rn.isStumbled || rn.isBreakingGait || rn.isUnseated) Color(0xFFF5C469) else SlateMuted
                                        )
                                    }
                                }
                            }

                            // Playback Controls
                            if (ticks.size > 1) {
                                Spacer(Modifier.height(6.dp))
                                Slider(
                                    value = safeTickIdx.toFloat(),
                                    onValueChange = { onScrub(it.toInt()) },
                                    valueRange = 0f..ticks.lastIndex.toFloat(),
                                    colors = SliderDefaults.colors(
                                        thumbColor = GoldHighlight,
                                        activeTrackColor = BurnishedGold,
                                        inactiveTrackColor = SlateBorder
                                    )
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Button(
                                        onClick = onTogglePlayPause,
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = BurnishedGold,
                                            contentColor = HunterGreenDeep
                                        ),
                                        shape = RoundedCornerShape(8.dp),
                                        modifier = Modifier
                                            .weight(1f)
                                            .height(48.dp)
                                            .testTag("replay_play_pause_button")
                                    ) {
                                        Icon(
                                            if (replay.isPlaying) Icons.Filled.Pause else Icons.Filled.PlayArrow,
                                            contentDescription = null,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(Modifier.width(4.dp))
                                        Text(
                                            text = if (replay.isPlaying) "Pause" else if (isFinished) "Replay" else "Play",
                                            style = MaterialTheme.typography.labelLarge
                                        )
                                    }
                                    OutlinedButton(
                                        onClick = onCycleSpeed,
                                        border = BorderStroke(1.dp, GoldHighlight),
                                        shape = RoundedCornerShape(8.dp),
                                        modifier = Modifier.height(48.dp)
                                    ) {
                                        Text("${replay.speedMultiplier}x", style = MonoTelemetryMedium, color = GoldHighlight)
                                    }
                                    OutlinedButton(
                                        onClick = onJumpToEnd,
                                        border = BorderStroke(1.dp, SlateBorder),
                                        shape = RoundedCornerShape(8.dp),
                                        modifier = Modifier.height(48.dp)
                                    ) {
                                        Icon(Icons.Filled.SkipNext, contentDescription = "Finish", tint = SlateText)
                                    }
                                }
                            }
                        }
                    }

                    // Photo Finish / Stewards Alert Callouts
                    if (isFinished && (result.isPhotoFinish || result.hasStewardsInquiry)) {
                        item {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (result.isPhotoFinish) {
                                    ParchmentCard(
                                        borderColor = BurnishedGold,
                                        backgroundColor = GoldSoft
                                    ) {
                                        Text(
                                            text = "PHOTO FINISH VERIFIED",
                                            style = MonoTelemetryMedium,
                                            color = HunterGreenDeep
                                        )
                                        Text(
                                            text = "${result.finalOrder.firstOrNull()?.horseName ?: "—"} prevailed by ${String.format("%.1f", result.photoMarginInches)} inches over ${result.finalOrder.getOrNull(1)?.horseName ?: "—"}.",
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = HunterGreen
                                        )
                                    }
                                }
                                if (result.hasStewardsInquiry && result.inquiryId != null) {
                                    ParchmentCard(
                                        borderColor = CrimsonFlag,
                                        backgroundColor = CrimsonSoft
                                    ) {
                                        Row(
                                            modifier = Modifier.fillMaxWidth(),
                                            horizontalArrangement = Arrangement.SpaceBetween,
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    text = "STEWARDS' INQUIRY POSTED",
                                                    style = MonoTelemetryMedium,
                                                    color = CrimsonFlag
                                                )
                                                Text(
                                                    text = "Review objection camera & deliver ruling.",
                                                    style = MaterialTheme.typography.bodySmall,
                                                    color = HunterGreenDeep
                                                )
                                            }
                                            Button(
                                                onClick = { onOpenInquiry(result.inquiryId) },
                                                colors = ButtonDefaults.buttonColors(containerColor = CrimsonFlag),
                                                shape = RoundedCornerShape(8.dp),
                                                modifier = Modifier
                                                    .height(48.dp)
                                                    .testTag("replay_open_inquiry_button")
                                            ) {
                                                Icon(Icons.Filled.Gavel, contentDescription = null, modifier = Modifier.size(16.dp))
                                                Spacer(Modifier.width(5.dp))
                                                Text("Rule", style = MaterialTheme.typography.labelLarge)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Fractional Pace Split Strip
                    if (result.fractionalMarkers.isNotEmpty()) {
                        item {
                            DarkSlatePanel {
                                Text(
                                    text = "FRACTIONAL PACE SPLITS (LEADER)",
                                    style = MonoTelemetrySmall,
                                    color = GoldHighlight
                                )
                                Spacer(Modifier.height(6.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    result.fractionalMarkers.take(6).forEachIndexed { i, marker ->
                                        val time = result.fractionalTimes.getOrNull(i) ?: 0.0
                                        Column(
                                            modifier = Modifier
                                                .weight(1f)
                                                .clip(RoundedCornerShape(6.dp))
                                                .background(SlateSurface)
                                                .padding(vertical = 6.dp, horizontal = 4.dp),
                                            horizontalAlignment = Alignment.CenterHorizontally
                                        ) {
                                            Text(marker, style = MonoTelemetrySmall, color = SlateMuted)
                                            Text(
                                                RaceSimulationEngine.formatRaceClock(time),
                                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                                color = SlateText,
                                                maxLines = 1
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Official Placement & Telemetry Result Table
                    if (isFinished) {
                        item {
                            DarkSlatePanel {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "OFFICIAL CHART & TELEMETRY",
                                        style = MonoTelemetryMedium,
                                        color = GoldHighlight
                                    )
                                    GoingPill(going = race.going)
                                }
                                Spacer(Modifier.height(8.dp))
                                result.finalOrder.sortedBy { it.placedPosition }.forEachIndexed { idx, fin ->
                                    if (idx > 0) {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .height(1.dp)
                                                .background(SlateBorder)
                                        )
                                    }
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 8.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Text(
                                            text = "#${fin.placedPosition}",
                                            style = MonoTelemetryMedium,
                                            color = if (fin.placedPosition == 1) GoldHighlight else SlateText,
                                            modifier = Modifier.width(30.dp)
                                        )
                                        SilkClothBadge(postPosition = fin.postPosition, colorHex = fin.silkColorHex, size = 26.dp)
                                        Spacer(Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(verticalAlignment = Alignment.CenterVertically) {
                                                Text(
                                                    text = fin.horseName,
                                                    style = MaterialTheme.typography.titleSmall,
                                                    color = SlateText,
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                                if (fin.dqApplied) {
                                                    Spacer(Modifier.width(5.dp))
                                                    Text(
                                                        text = "DQ",
                                                        style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                                        color = Color(0xFFF28B97)
                                                    )
                                                }
                                            }
                                            Text(
                                                text = "${fin.jockeyName} · M/L ${fin.morningLineLabel} · ${fin.peakSpeedMph} mph · +${fin.groundLossFeet}ft",
                                                style = MonoTelemetrySmall,
                                                color = SlateMuted,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        Column(horizontalAlignment = Alignment.End) {
                                            Text(
                                                text = if (fin.unseated) "DNF" else if (fin.placedPosition == 1) RaceSimulationEngine.formatRaceClock(fin.timeSeconds) else "+${fin.marginLengths}L",
                                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                                color = if (fin.unseated) Color(0xFFF28B97) else Color(0xFF7AD9A8)
                                            )
                                            Text(
                                                text = formatCurrency(fin.purseEarned),
                                                style = MonoTelemetrySmall,
                                                color = GoldHighlight
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Incident Log
                    if (result.events.isNotEmpty()) {
                        item {
                            ParchmentCard {
                                Text(
                                    text = "Running Commentary & Incident Log",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = HunterGreen
                                )
                                Spacer(Modifier.height(6.dp))
                                result.events.forEach { ev ->
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(vertical = 4.dp),
                                        verticalAlignment = Alignment.Top
                                    ) {
                                        Text(
                                            text = "${ev.furlong}f",
                                            style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                            color = if (ev.severity >= 3) CrimsonFlag else HunterGreen,
                                            modifier = Modifier.width(38.dp)
                                        )
                                        Text(
                                            text = ev.description,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
