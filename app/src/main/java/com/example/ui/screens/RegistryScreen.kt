package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.domain.Discipline
import com.example.domain.GameState
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoingPill
import com.example.ui.components.GoldRule
import com.example.ui.components.ParchmentCard
import com.example.ui.components.StatusDotPill
import com.example.ui.components.formatCompactCurrency
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.IvoryCard
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.VellumBorder

@Composable
fun RegistryScreen(
    state: GameState,
    selectedDiscipline: Discipline?,
    onSelectDiscipline: (Discipline?) -> Unit,
    onOpenHorse: (String) -> Unit
) {
    var activeSegment by remember { mutableIntStateOf(0) }
    var searchQuery by remember { mutableStateOf("") }
    val segments = listOf("Horses", "Riders", "Trainers", "Syndicates")

    val ownersById = state.owners.associateBy { it.id }
    val trainersById = state.trainers.associateBy { it.id }

    val filteredHorses = remember(state.horses, selectedDiscipline, searchQuery) {
        state.horses.filter { h ->
            (selectedDiscipline == null || h.discipline == selectedDiscipline) &&
                (searchQuery.isBlank() || h.name.contains(searchQuery, ignoreCase = true) ||
                    h.bloodline.sire.contains(searchQuery, ignoreCase = true))
        }.sortedByDescending { it.overallRating }
    }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 680.dp),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Segmented Entity Strip
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(HunterGreen)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    segments.forEachIndexed { idx, label ->
                        val selected = activeSegment == idx
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .minimumInteractiveComponentSize()
                                .clip(RoundedCornerShape(9.dp))
                                .background(if (selected) BurnishedGold else Color.Transparent)
                                .clickable { activeSegment = idx }
                                .padding(vertical = 10.dp)
                                .testTag("registry_tab_${label.lowercase()}"),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (selected) HunterGreen else Parchment.copy(alpha = 0.85f),
                                maxLines = 1
                            )
                        }
                    }
                }
            }

            if (activeSegment == 0) {
                // Search & Discipline filter
                item {
                    OutlinedTextField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = { Text("Search horse or sire bloodline…", style = MaterialTheme.typography.bodyMedium) },
                        leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = AntiqueBrass) },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = HunterGreen,
                            unfocusedBorderColor = VellumBorder,
                            focusedContainerColor = IvoryCard,
                            unfocusedContainerColor = IvoryCard
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("horse_search_input")
                    )
                }

                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        FilterChip(
                            selected = selectedDiscipline == null,
                            onClick = { onSelectDiscipline(null) },
                            label = { Text("All (${state.horses.size})") },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = HunterGreen,
                                selectedLabelColor = GoldHighlight
                            )
                        )
                        Discipline.entries.forEach { disc ->
                            FilterChip(
                                selected = selectedDiscipline == disc,
                                onClick = { onSelectDiscipline(if (selectedDiscipline == disc) null else disc) },
                                label = { Text(disc.shortCode) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = HunterGreen,
                                    selectedLabelColor = GoldHighlight
                                )
                            )
                        }
                    }
                }

                items(filteredHorses, key = { it.id }) { horse ->
                    val owner = ownersById[horse.ownerId]
                    val trainer = trainersById[horse.trainerId]
                    ParchmentCard(
                        onClick = { onOpenHorse(horse.id) },
                        modifier = Modifier.testTag("horse_card_${horse.id}")
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(Color(horse.silkColorHex))
                                    .border(1.2.dp, BurnishedGold, RoundedCornerShape(9.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = horse.overallRating.toString(),
                                    style = MonoTelemetryMedium.copy(fontWeight = FontWeight.Bold),
                                    color = Parchment
                                )
                            }
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${horse.name} (${horse.age}${horse.sex})",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = HunterGreen,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = horse.bloodline.pedigreeLine,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            DisciplinePill(discipline = horse.discipline, compact = true)
                        }
                        GoldRule(modifier = Modifier.padding(vertical = 8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                GoingPill(going = horse.preferredGoing)
                                Text(
                                    text = "${horse.runningStyle.shortCode} · Form ${horse.formString}",
                                    style = MonoTelemetrySmall,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                            }
                            Text(
                                text = formatCompactCurrency(horse.careerEarnings),
                                style = MonoTelemetryMedium,
                                color = AntiqueBrass
                            )
                        }
                        Spacer(Modifier.height(4.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "${trainer?.stableName ?: "—"} · ${owner?.emblemCode ?: ""}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = "SND ${horse.soundness}%",
                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                color = if (horse.soundness < 70) CrimsonFlag else EmeraldClear
                            )
                        }
                    }
                }
            }

            if (activeSegment == 1) {
                items(state.jockeys, key = { it.id }) { jky ->
                    ParchmentCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = HunterGreen,
                                    border = BorderStroke(1.dp, BurnishedGold),
                                    modifier = Modifier.size(38.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Text(
                                            text = jky.initials,
                                            style = MonoTelemetryMedium,
                                            color = GoldHighlight
                                        )
                                    }
                                }
                                Spacer(Modifier.width(10.dp))
                                Column {
                                    Text(
                                        text = jky.name,
                                        style = MaterialTheme.typography.titleLarge,
                                        color = HunterGreen
                                    )
                                    Text(
                                        text = if (jky.isDriver) "Licensed Harness Driver" else "Licensed Flat / Jump Jockey",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            if (jky.suspendedDays > 0) {
                                StatusDotPill(
                                    label = "SUSP ${jky.suspendedDays}d",
                                    color = CrimsonFlag,
                                    background = CrimsonSoft
                                )
                            } else {
                                StatusDotPill(
                                    label = "ACTIVE",
                                    color = EmeraldClear,
                                    background = Color(0xFFE3EFE8)
                                )
                            }
                        }
                        GoldRule(modifier = Modifier.padding(vertical = 8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("SKL ${jky.skill}", style = MonoTelemetrySmall, color = HunterGreen)
                            Text("PAC ${jky.paceJudgment}", style = MonoTelemetrySmall, color = HunterGreen)
                            Text("FIN ${jky.finishStrength}", style = MonoTelemetrySmall, color = HunterGreen)
                            Text("INT ${jky.integrityRating}", style = MonoTelemetrySmall, color = AntiqueBrass)
                            Text(
                                text = "${String.format("%.1f", jky.winRatePct)}% W",
                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                color = EmeraldClear
                            )
                        }
                    }
                }
            }

            if (activeSegment == 2) {
                items(state.trainers, key = { it.id }) { trn ->
                    ParchmentCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = trn.name,
                                    style = MaterialTheme.typography.titleLarge,
                                    color = HunterGreen
                                )
                                Text(
                                    text = trn.stableName,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            DisciplinePill(discipline = trn.specialty, compact = true)
                        }
                        GoldRule(modifier = Modifier.padding(vertical = 8.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("CND ${trn.conditioning}", style = MonoTelemetrySmall, color = HunterGreen)
                            Text("TAC ${trn.tactics}", style = MonoTelemetrySmall, color = HunterGreen)
                            Text("INT ${trn.integrityRating}", style = MonoTelemetrySmall, color = AntiqueBrass)
                            Text("${trn.wins}-${trn.starts}", style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold), color = EmeraldClear)
                        }
                    }
                }
            }

            if (activeSegment == 3) {
                items(state.owners, key = { it.id }) { own ->
                    val count = state.horses.count { it.ownerId == own.id }
                    ParchmentCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(9.dp))
                                    .background(Color(own.primaryColorHex))
                                    .border(1.2.dp, BurnishedGold, RoundedCornerShape(9.dp)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = own.emblemCode,
                                    style = MonoTelemetryMedium,
                                    color = Parchment
                                )
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = own.name,
                                    style = MaterialTheme.typography.titleLarge,
                                    color = HunterGreen
                                )
                                Text(
                                    text = "$count registered horses · Prestige ${own.prestige}/100",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Text(
                                text = formatCompactCurrency(own.treasury),
                                style = MonoTelemetryMedium,
                                color = AntiqueBrass
                            )
                        }
                    }
                }
            }
        }
    }
}
