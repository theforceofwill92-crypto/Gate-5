package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Replay
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.domain.GameState
import com.example.domain.RaceSimulationEngine
import com.example.domain.RaceStatus
import com.example.ui.components.DarkSlatePanel
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoingPill
import com.example.ui.components.GoldRule
import com.example.ui.components.ParchmentCard
import com.example.ui.components.SilkClothBadge
import com.example.ui.components.StatusDotPill
import com.example.ui.components.formatCurrency
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.GoldSoft
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.SlateMuted
import com.example.ui.theme.SlateText

@Composable
fun RaceCardScreen(
    state: GameState,
    onRunRace: (String) -> Unit,
    onRunAllRemaining: () -> Unit,
    onOpenHorse: (String) -> Unit
) {
    val horsesById = state.horses.associateBy { it.id }
    val coursesById = state.courses.associateBy { it.id }
    val jockeysById = state.jockeys.associateBy { it.id }
    val scheduledRemaining = state.raceCard.count { it.status == RaceStatus.SCHEDULED }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 680.dp),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                DarkSlatePanel {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "OFFICIAL RACE CARD · DAY ${state.day}",
                                style = MonoTelemetryMedium,
                                color = GoldHighlight
                            )
                            Text(
                                text = "${state.raceCard.size} sanctioned races · Informational M/L odds telemetry",
                                style = MonoTelemetrySmall,
                                color = SlateMuted
                            )
                        }
                        if (scheduledRemaining > 0) {
                            Button(
                                onClick = onRunAllRemaining,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = BurnishedGold,
                                    contentColor = HunterGreen
                                ),
                                shape = RoundedCornerShape(8.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("run_all_races_button")
                            ) {
                                Text(
                                    text = "Sim All ($scheduledRemaining)",
                                    style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold)
                                )
                            }
                        }
                    }
                }
            }

            items(state.raceCard, key = { it.id }) { race ->
                val course = coursesById[race.courseId]
                val isDone = race.status == RaceStatus.COMPLETED
                ParchmentCard(
                    borderColor = when {
                        race.result?.hasStewardsInquiry == true -> CrimsonFlag.copy(alpha = 0.65f)
                        isDone -> EmeraldClear.copy(alpha = 0.45f)
                        else -> MaterialTheme.colorScheme.outline
                    }
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(HunterGreen)
                                    .padding(horizontal = 7.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "RACE ${race.cardNumber}",
                                    style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                    color = GoldHighlight
                                )
                            }
                            DisciplinePill(discipline = race.discipline, compact = true)
                            GoingPill(going = race.going)
                        }
                        Text(
                            text = race.purseTier.badge,
                            style = MonoTelemetryMedium,
                            color = AntiqueBrass
                        )
                    }

                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = race.name,
                        style = MaterialTheme.typography.headlineMedium,
                        color = HunterGreen
                    )
                    Text(
                        text = "${course?.name ?: "—"} · ${race.distanceFurlongs} Furlongs · Purse ${formatCurrency(race.purseAmount)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    if (isDone && race.result != null) {
                        Spacer(Modifier.height(8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            StatusDotPill(
                                label = "OFFICIAL · ${RaceSimulationEngine.formatRaceClock(race.result.totalTimeSeconds)}",
                                color = EmeraldClear,
                                background = Color(0xFFE3EFE8)
                            )
                            if (race.result.isPhotoFinish) {
                                StatusDotPill(
                                    label = "PHOTO ${String.format("%.1f", race.result.photoMarginInches)}\"",
                                    color = AntiqueBrass,
                                    background = GoldSoft
                                )
                            }
                            if (race.result.hasStewardsInquiry) {
                                StatusDotPill(
                                    label = "INQUIRY",
                                    color = CrimsonFlag,
                                    background = CrimsonSoft
                                )
                            }
                        }
                    }

                    GoldRule(modifier = Modifier.padding(vertical = 8.dp))

                    // Field preview rows (top 3 if done, or top 4 M/L entries)
                    val previewEntries = if (isDone && race.result != null) {
                        race.result.finalOrder.sortedBy { it.placedPosition }.take(3).map { fin ->
                            Triple(fin.postPosition, fin.horseName, fin.horseId) to
                                ("#${fin.placedPosition} · ${if (fin.placedPosition == 1) "WON" else "+${fin.marginLengths}L"}" to fin.silkColorHex)
                        }
                    } else {
                        race.entries.take(4).map { entry ->
                            val horse = horsesById[entry.horseId]
                            val jky = jockeysById[entry.jockeyId]
                            Triple(entry.postPosition, "${horse?.name ?: "—"} (${jky?.initials ?: ""})", entry.horseId) to
                                ("M/L ${entry.fractionalOddsLabel}" to (horse?.silkColorHex ?: 0xFF1A4331L))
                        }
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        previewEntries.forEach { (left, right) ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    SilkClothBadge(postPosition = left.first, colorHex = right.second, size = 24.dp)
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = left.second,
                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Text(
                                    text = right.first,
                                    style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                    color = if (isDone) HunterGreen else AntiqueBrass
                                )
                            }
                        }
                        if (race.entries.size > previewEntries.size) {
                            Text(
                                text = "+ ${race.entries.size - previewEntries.size} more runner(s) in official chart",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }

                    Spacer(Modifier.height(10.dp))
                    if (isDone) {
                        OutlinedButton(
                            onClick = { onRunRace(race.id) },
                            border = BorderStroke(1.2.dp, HunterGreen),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("replay_race_${race.id}")
                        ) {
                            Icon(
                                Icons.Filled.Replay,
                                contentDescription = null,
                                tint = HunterGreen,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "Inspect Replay, Splits & Photo Chart",
                                style = MaterialTheme.typography.labelLarge,
                                color = HunterGreen
                            )
                        }
                    } else {
                        Button(
                            onClick = { onRunRace(race.id) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = HunterGreen,
                                contentColor = Parchment
                            ),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("start_race_${race.id}")
                        ) {
                            Icon(
                                Icons.Filled.PlayArrow,
                                contentDescription = null,
                                tint = GoldHighlight,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "Dispatch Field & Simulate",
                                style = MaterialTheme.typography.labelLarge
                            )
                        }
                    }
                }
            }
        }
    }
}
