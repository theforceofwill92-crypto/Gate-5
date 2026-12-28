package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.filled.AddCircleOutline
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Save
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Upload
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.domain.GameState
import com.example.domain.SlotInfo
import com.example.ui.components.DarkSlatePanel
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoldRule
import com.example.ui.components.ParchmentCard
import com.example.ui.components.SectionMasthead
import com.example.ui.components.SlateTelemetryChip
import com.example.ui.components.formatCompactCurrency
import com.example.ui.components.formatCurrency
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.SlateMuted
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun LedgerVaultScreen(
    state: GameState,
    slots: List<SlotInfo>,
    onSaveSlot: (Int, String?) -> Unit,
    onLoadSlot: (Int) -> Unit,
    onDeleteSlot: (Int) -> Unit,
    onExportJson: () -> Unit,
    onShareJson: () -> Unit,
    onImportJson: () -> Unit,
    onNewCharter: (commissioner: String, saveName: String) -> Unit,
    onOpenCompletedRace: (String) -> Unit
) {
    var saveDialogSlot by remember { mutableStateOf<Int?>(null) }
    var saveNameInput by remember { mutableStateOf(state.saveName) }
    var showNewCharterDialog by remember { mutableStateOf(false) }
    var newCommInput by remember { mutableStateOf(state.commissionerName) }
    var newCharterInput by remember { mutableStateOf("Autumn Charter") }
    val timeFmt = remember { SimpleDateFormat("MMM d, HH:mm", Locale.US) }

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
                    Text(
                        text = "COMMISSIONER LEDGER · SEASON ${state.season}",
                        style = MonoTelemetryMedium,
                        color = GoldHighlight
                    )
                    Text(
                        text = "${state.commissionerName} · Local-only persistence",
                        style = MonoTelemetrySmall,
                        color = SlateMuted
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SlateTelemetryChip("Treasury", formatCompactCurrency(state.treasury), GoldHighlight, Modifier.weight(1f))
                        SlateTelemetryChip("Purses Paid", formatCompactCurrency(state.seasonPursesPaid), Color(0xFF7AD9A8), Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SlateTelemetryChip("Races Run", state.totalRacesRun.toString(), modifier = Modifier.weight(1f))
                        SlateTelemetryChip("Rulings", state.totalInquiriesResolved.toString(), modifier = Modifier.weight(1f))
                        SlateTelemetryChip("Integrity", "${state.integrityIndex}%", modifier = Modifier.weight(1f))
                    }
                }
            }

            // JSON Export / Import Portability
            item {
                SectionMasthead(
                    title = "JSON Portability",
                    subtitle = "Export, share, or restore full charter snapshots offline"
                )
            }
            item {
                ParchmentCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = onExportJson,
                            colors = ButtonDefaults.buttonColors(containerColor = HunterGreen, contentColor = Parchment),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("export_json_button")
                        ) {
                            Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(16.dp), tint = GoldHighlight)
                            Spacer(Modifier.width(5.dp))
                            Text("Export", style = MaterialTheme.typography.labelLarge, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = onShareJson,
                            border = BorderStroke(1.dp, BurnishedGold),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("share_json_button")
                        ) {
                            Icon(Icons.Filled.Share, contentDescription = null, modifier = Modifier.size(16.dp), tint = AntiqueBrass)
                            Spacer(Modifier.width(5.dp))
                            Text("Share", style = MaterialTheme.typography.labelLarge, color = AntiqueBrass, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = onImportJson,
                            border = BorderStroke(1.dp, HunterGreen),
                            shape = RoundedCornerShape(10.dp),
                            contentPadding = PaddingValues(horizontal = 10.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("import_json_button")
                        ) {
                            Icon(Icons.Filled.Upload, contentDescription = null, modifier = Modifier.size(16.dp), tint = HunterGreen)
                            Spacer(Modifier.width(5.dp))
                            Text("Import", style = MaterialTheme.typography.labelLarge, color = HunterGreen, maxLines = 1)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = { showNewCharterDialog = true },
                        border = BorderStroke(1.dp, CrimsonFlag.copy(alpha = 0.6f)),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("new_charter_button")
                    ) {
                        Icon(Icons.Filled.AddCircleOutline, contentDescription = null, tint = CrimsonFlag, modifier = Modifier.size(17.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Found New Commissioner Charter", style = MaterialTheme.typography.labelLarge, color = CrimsonFlag)
                    }
                }
            }

            // Multi-slot Save Manager
            item {
                SectionMasthead(
                    title = "Multi-Slot Save Vault",
                    subtitle = "3 persistent local JSON slots"
                )
            }
            items(slots, key = { it.slotNumber }) { slot ->
                ParchmentCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Slot ${slot.slotNumber} · ${if (slot.exists) slot.saveName else "Empty"}",
                                style = MaterialTheme.typography.titleLarge,
                                color = HunterGreen
                            )
                            if (slot.exists) {
                                Text(
                                    text = "S${slot.season} D${slot.day} · ${formatCurrency(slot.treasury)} · ${slot.totalRacesRun} races",
                                    style = MonoTelemetrySmall,
                                    color = AntiqueBrass
                                )
                                Text(
                                    text = "Saved ${timeFmt.format(Date(slot.savedAtMillis))}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            } else {
                                Text(
                                    text = "No snapshot stored in this slot",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        if (slot.exists) {
                            IconButton(
                                onClick = { onDeleteSlot(slot.slotNumber) },
                                modifier = Modifier.testTag("delete_slot_${slot.slotNumber}")
                            ) {
                                Icon(Icons.Filled.Delete, contentDescription = "Clear slot ${slot.slotNumber}", tint = CrimsonFlag)
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = {
                                saveNameInput = if (slot.exists) slot.saveName else state.saveName
                                saveDialogSlot = slot.slotNumber
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = HunterGreen, contentColor = Parchment),
                            shape = RoundedCornerShape(9.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("save_slot_${slot.slotNumber}")
                        ) {
                            Icon(Icons.Filled.Save, contentDescription = null, modifier = Modifier.size(16.dp), tint = GoldHighlight)
                            Spacer(Modifier.width(6.dp))
                            Text("Save Here", style = MaterialTheme.typography.labelLarge)
                        }
                        OutlinedButton(
                            onClick = { onLoadSlot(slot.slotNumber) },
                            enabled = slot.exists,
                            border = BorderStroke(1.dp, if (slot.exists) BurnishedGold else MaterialTheme.colorScheme.outlineVariant),
                            shape = RoundedCornerShape(9.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("load_slot_${slot.slotNumber}")
                        ) {
                            Text(
                                text = "Load Slot",
                                style = MaterialTheme.typography.labelLarge,
                                color = if (slot.exists) AntiqueBrass else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            // Completed Races Archive
            if (state.completedRaces.isNotEmpty()) {
                item {
                    SectionMasthead(
                        title = "Recent Race Archive",
                        subtitle = "${state.completedRaces.size} official results logged"
                    )
                }
                items(state.completedRaces.take(8), key = { it.id }) { race ->
                    val winner = race.result?.finalOrder?.firstOrNull { it.placedPosition == 1 }
                    ParchmentCard(onClick = { onOpenCompletedRace(race.id) }) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Day ${race.scheduledDay} · ${race.name}",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = HunterGreen
                                )
                                Text(
                                    text = "Winner: ${winner?.horseName ?: "—"} · ${formatCompactCurrency(race.purseAmount)}",
                                    style = MonoTelemetrySmall,
                                    color = EmeraldClear
                                )
                            }
                            DisciplinePill(discipline = race.discipline, compact = true)
                        }
                    }
                }
            }
        }
    }

    if (saveDialogSlot != null) {
        val targetSlot = saveDialogSlot!!
        AlertDialog(
            onDismissRequest = { saveDialogSlot = null },
            title = { Text("Save to Slot $targetSlot", style = MaterialTheme.typography.headlineMedium, color = HunterGreen) },
            text = {
                OutlinedTextField(
                    value = saveNameInput,
                    onValueChange = { saveNameInput = it },
                    label = { Text("Snapshot Label") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        onSaveSlot(targetSlot, saveNameInput.trim())
                        saveDialogSlot = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = HunterGreen)
                ) { Text("Save JSON") }
            },
            dismissButton = {
                TextButton(onClick = { saveDialogSlot = null }) { Text("Cancel") }
            }
        )
    }

    if (showNewCharterDialog) {
        AlertDialog(
            onDismissRequest = { showNewCharterDialog = false },
            title = { Text("New Racing Charter", style = MaterialTheme.typography.headlineMedium, color = HunterGreen) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = newCommInput,
                        onValueChange = { newCommInput = it },
                        label = { Text("Commissioner Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = newCharterInput,
                        onValueChange = { newCharterInput = it },
                        label = { Text("Charter / Save Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onNewCharter(newCommInput.trim(), newCharterInput.trim())
                        showNewCharterDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = HunterGreen)
                ) { Text("Create Charter") }
            },
            dismissButton = {
                TextButton(onClick = { showNewCharterDialog = false }) { Text("Cancel") }
            }
        )
    }
}
