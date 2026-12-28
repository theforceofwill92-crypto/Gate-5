package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.R
import com.example.domain.Horse
import com.example.domain.InquiryStatus
import com.example.domain.OwnerSyndicate
import com.example.domain.StewardsInquiry
import com.example.domain.Trainer
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoingPill
import com.example.ui.components.GoldRule
import com.example.ui.components.StatBarRow
import com.example.ui.components.formatCurrency
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CobaltInfo
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.DirtClay
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.HarnessIndigo
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.HunterGreenDeep
import com.example.ui.theme.IvoryCard
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.TurfGreen

@Composable
fun HorseDetailDialog(
    horse: Horse,
    trainer: Trainer?,
    owner: OwnerSyndicate?,
    onDismiss: () -> Unit,
    onVetCheck: (String) -> Unit
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 24.dp),
            shape = RoundedCornerShape(18.dp),
            color = IvoryCard,
            border = BorderStroke(1.5.dp, BurnishedGold)
        ) {
            Column(
                modifier = Modifier
                    .verticalScroll(rememberScrollState())
                    .padding(16.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(Color(horse.silkColorHex))
                                .border(1.5.dp, BurnishedGold, RoundedCornerShape(10.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = horse.overallRating.toString(),
                                style = MonoTelemetryMedium.copy(fontWeight = FontWeight.Bold),
                                color = Parchment
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text(
                                text = horse.name,
                                style = MaterialTheme.typography.headlineMedium,
                                color = HunterGreen
                            )
                            Text(
                                text = "${horse.age}yo ${horse.sex} · ${horse.coatColor} · ${horse.weightLbs} lbs",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Filled.Close, contentDescription = stringResource(R.string.cd_close), tint = HunterGreen)
                    }
                }

                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    DisciplinePill(horse.discipline)
                    GoingPill(horse.preferredGoing)
                }

                GoldRule(modifier = Modifier.padding(vertical = 10.dp))

                Text("PEDIGREE & BLOODLINE", style = MonoTelemetrySmall, color = AntiqueBrass)
                Text(
                    text = horse.bloodline.pedigreeLine,
                    style = MaterialTheme.typography.titleMedium,
                    color = HunterGreen
                )
                Text(
                    text = "Dosage Index: ${horse.bloodline.dosageIndex} · Style: ${horse.runningStyle.displayName}",
                    style = MonoTelemetrySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Spacer(Modifier.height(8.dp))
                Text(
                    text = "Trainer: ${trainer?.name ?: "—"} (${trainer?.stableName ?: ""})\nSyndicate: ${owner?.name ?: "—"}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurface
                )

                GoldRule(modifier = Modifier.padding(vertical = 10.dp))

                Text("PERFORMANCE & SOUNDNESS RATINGS", style = MonoTelemetrySmall, color = AntiqueBrass)
                Spacer(Modifier.height(4.dp))
                StatBarRow("Speed", horse.speed, HunterGreen)
                StatBarRow("Stamina", horse.stamina, TurfGreen)
                StatBarRow("Accel.", horse.acceleration, CobaltInfo)
                StatBarRow("Jumping", horse.jumping, DirtClay)
                StatBarRow("Gait", horse.gait, HarnessIndigo)
                StatBarRow("Courage", horse.courage, AntiqueBrass)
                StatBarRow("Soundness", horse.soundness, if (horse.soundness < 70) CrimsonFlag else EmeraldClear)
                StatBarRow("Form", horse.formScore, BurnishedGold)

                GoldRule(modifier = Modifier.padding(vertical = 10.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("CAREER RECORD", style = MonoTelemetrySmall, color = AntiqueBrass)
                        Text(
                            text = "${horse.starts} ST · ${horse.wins}-${horse.places}-${horse.shows}",
                            style = MonoTelemetryMedium,
                            color = HunterGreen
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("CAREER EARNINGS", style = MonoTelemetrySmall, color = AntiqueBrass)
                        Text(
                            text = formatCurrency(horse.careerEarnings),
                            style = MonoTelemetryMedium,
                            color = EmeraldClear
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = { onVetCheck(horse.id) },
                    colors = ButtonDefaults.buttonColors(containerColor = HunterGreen, contentColor = Parchment),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                        .testTag("vet_check_horse_button")
                ) {
                    Icon(Icons.Filled.MedicalServices, contentDescription = null, modifier = Modifier.size(18.dp), tint = GoldHighlight)
                    Spacer(Modifier.width(6.dp))
                    Text("Vet Inspection & Rest ($8,500)", style = MaterialTheme.typography.labelLarge)
                }
            }
        }
    }
}

@Composable
fun InquiryReviewDialog(
    inquiry: StewardsInquiry,
    onDismiss: () -> Unit,
    onRule: (decision: InquiryStatus, fine: Long, suspensionDays: Int, notes: String) -> Unit
) {
    var notes by remember { mutableStateOf("") }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 20.dp),
            shape = RoundedCornerShape(18.dp),
            color = IvoryCard,
            border = BorderStroke(1.5.dp, CrimsonFlag)
        ) {
            Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(132.dp)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.img_stewards_stand),
                        contentDescription = stringResource(R.string.cd_stewards_banner),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(HunterGreenDeep.copy(alpha = 0.25f), HunterGreenDeep.copy(alpha = 0.9f))
                                )
                            )
                    )
                    IconButton(
                        onClick = onDismiss,
                        modifier = Modifier.align(Alignment.TopEnd)
                    ) {
                        Icon(Icons.Filled.Close, contentDescription = stringResource(R.string.cd_close), tint = Parchment)
                    }
                    Column(
                        modifier = Modifier
                            .align(Alignment.BottomStart)
                            .padding(14.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Gavel, contentDescription = null, tint = GoldHighlight, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "STEWARDS' STAND INQUIRY",
                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                color = GoldHighlight
                            )
                        }
                        Text(
                            text = inquiry.reason.displayName,
                            style = MaterialTheme.typography.headlineMedium,
                            color = Parchment
                        )
                    }
                }

                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${inquiry.raceName} · ${inquiry.courseName} (Day ${inquiry.day})",
                        style = MonoTelemetrySmall,
                        color = AntiqueBrass
                    )
                    Text(
                        text = inquiry.summary,
                        style = MaterialTheme.typography.bodyMedium,
                        color = HunterGreenDeep
                    )

                    GoldRule()
                    Text("HEAD-ON EVIDENCE LOG", style = MonoTelemetrySmall, color = AntiqueBrass)
                    inquiry.evidenceLines.forEach { line ->
                        Text("• $line", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                    }
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = "Advisory: ${inquiry.recommendedAction}",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = HunterGreen
                    )

                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Official Ruling Notes (optional)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )

                    Spacer(Modifier.height(4.dp))
                    Button(
                        onClick = { onRule(InquiryStatus.UPHELD_DQ, 15_000L, 3, notes) },
                        colors = ButtonDefaults.buttonColors(containerColor = CrimsonFlag, contentColor = Color.White),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("ruling_uphold_dq_button")
                    ) {
                        Text("Uphold Objection · DQ ($15k Fine, 3d Susp.)", style = MaterialTheme.typography.labelLarge)
                    }
                    Button(
                        onClick = { onRule(InquiryStatus.FINED_ONLY, 7_500L, 1, notes) },
                        colors = ButtonDefaults.buttonColors(containerColor = HunterGreen, contentColor = Parchment),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("ruling_fine_only_button")
                    ) {
                        Text("Order Stands · Rider Fine ($7.5k, 1d Susp.)", style = MaterialTheme.typography.labelLarge)
                    }
                    OutlinedButton(
                        onClick = { onRule(InquiryStatus.DISMISSED, 0L, 0, notes) },
                        border = BorderStroke(1.dp, EmeraldClear),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("ruling_dismiss_button")
                    ) {
                        Text("Dismiss Objection · Result Stands", style = MaterialTheme.typography.labelLarge, color = EmeraldClear)
                    }
                }
            }
        }
    }
}
