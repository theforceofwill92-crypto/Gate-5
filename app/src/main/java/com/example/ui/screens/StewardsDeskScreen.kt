package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.FastForward
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.domain.GameState
import com.example.domain.InquiryStatus
import com.example.domain.RaceStatus
import com.example.ui.components.DarkSlatePanel
import com.example.ui.components.DisciplinePill
import com.example.ui.components.GoldRule
import com.example.ui.components.ParchmentCard
import com.example.ui.components.SectionMasthead
import com.example.ui.components.SlateTelemetryChip
import com.example.ui.components.StatusDotPill
import com.example.ui.components.formatCompactCurrency
import com.example.ui.theme.AmberCaution
import com.example.ui.theme.AmberSoft
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.GoldSoft
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.HunterGreenDeep
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.SlateMuted
import com.example.ui.theme.SlateText

@Composable
fun StewardsDeskScreen(
    state: GameState,
    onRunFullCard: () -> Unit,
    onAdvanceDay: () -> Unit,
    onOpenRaceCard: () -> Unit,
    onOpenInquiry: (String) -> Unit,
    onOpenRace: (String) -> Unit
) {
    val pendingInquiries = state.inquiries.filter { it.status == InquiryStatus.PENDING }
    val scheduledCount = state.raceCard.count { it.status == RaceStatus.SCHEDULED }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 680.dp),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Heritage Hero Masthead Card
            item {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    shadowElevation = 5.dp,
                    border = BorderStroke(1.5.dp, BurnishedGold.copy(alpha = 0.7f)),
                    color = HunterGreenDeep,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(modifier = Modifier.fillMaxWidth().height(212.dp)) {
                        Image(
                            painter = painterResource(id = R.drawable.img_turf_hero),
                            contentDescription = stringResource(R.string.cd_hero_banner),
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(
                                    Brush.verticalGradient(
                                        colors = listOf(
                                            HunterGreenDeep.copy(alpha = 0.50f),
                                            HunterGreenDeep.copy(alpha = 0.72f),
                                            HunterGreenDeep.copy(alpha = 0.94f)
                                        )
                                    )
                                )
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(HunterGreen.copy(alpha = 0.88f))
                                        .border(1.dp, BurnishedGold.copy(alpha = 0.7f), RoundedCornerShape(999.dp))
                                        .padding(horizontal = 10.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        Icons.Filled.Shield,
                                        contentDescription = null,
                                        tint = GoldHighlight,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Spacer(Modifier.width(5.dp))
                                    Text(
                                        text = "SEASON ${state.season} · DAY ${state.day}",
                                        style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                        color = GoldHighlight
                                    )
                                }
                                Text(
                                    text = state.commissionerName,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = Parchment.copy(alpha = 0.92f),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            Column {
                                Text(
                                    text = stringResource(R.string.brand_full_title),
                                    style = MaterialTheme.typography.displayMedium.copy(fontSize = 25.sp),
                                    color = Parchment
                                )
                                Text(
                                    text = "Multi-Discipline Regulatory & Racing Control",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = GoldHighlight.copy(alpha = 0.92f)
                                )
                                Spacer(Modifier.height(10.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    SlateTelemetryChip(
                                        label = "Treasury",
                                        value = formatCompactCurrency(state.treasury),
                                        valueColor = GoldHighlight,
                                        modifier = Modifier.weight(1f)
                                    )
                                    SlateTelemetryChip(
                                        label = "Integrity",
                                        value = "${state.integrityIndex}%",
                                        valueColor = if (state.integrityIndex >= 80) Color(0xFF7AD9A8) else Color(0xFFF5C469),
                                        modifier = Modifier.weight(1f)
                                    )
                                    SlateTelemetryChip(
                                        label = "Inquiries",
                                        value = pendingInquiries.size.toString(),
                                        valueColor = if (pendingInquiries.isEmpty()) SlateText else Color(0xFFF28B97),
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Primary Executive Controls
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = if (scheduledCount > 0) onRunFullCard else onOpenRaceCard,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = HunterGreen,
                            contentColor = Parchment
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("run_card_button")
                    ) {
                        Icon(
                            if (scheduledCount > 0) Icons.Filled.PlayArrow else Icons.Filled.Flag,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp),
                            tint = GoldHighlight
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (scheduledCount > 0) "Run Card ($scheduledCount)" else "View Results",
                            style = MaterialTheme.typography.labelLarge,
                            maxLines = 1
                        )
                    }
                    OutlinedButton(
                        onClick = onAdvanceDay,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.2.dp, BurnishedGold),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = HunterGreen),
                        modifier = Modifier
                            .weight(1f)
                            .height(48.dp)
                            .testTag("advance_day_button")
                    ) {
                        Icon(
                            Icons.Filled.FastForward,
                            contentDescription = null,
                            modifier = Modifier.size(18.dp),
                            tint = AntiqueBrass
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "Advance Day",
                            style = MaterialTheme.typography.labelLarge,
                            maxLines = 1
                        )
                    }
                }
            }

            // Pending Stewards' Inquiries Section
            if (pendingInquiries.isNotEmpty()) {
                item {
                    SectionMasthead(
                        title = "Stewards' Objections",
                        subtitle = "${pendingInquiries.size} incident(s) require formal commissioner ruling"
                    )
                }
                items(pendingInquiries, key = { it.id }) { inquiry ->
                    ParchmentCard(
                        borderColor = CrimsonFlag.copy(alpha = 0.7f),
                        backgroundColor = CrimsonSoft.copy(alpha = 0.65f),
                        onClick = { onOpenInquiry(inquiry.id) },
                        modifier = Modifier.testTag("inquiry_card_${inquiry.id}")
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            StatusDotPill(
                                label = "ACTION REQUIRED",
                                color = CrimsonFlag,
                                background = Color.White.copy(alpha = 0.75f)
                            )
                            Text(
                                text = "Day ${inquiry.day}",
                                style = MonoTelemetrySmall,
                                color = CrimsonFlag
                            )
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = inquiry.reason.displayName,
                            style = MaterialTheme.typography.titleLarge,
                            color = HunterGreenDeep
                        )
                        Text(
                            text = "${inquiry.raceName} · ${inquiry.courseName}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = inquiry.summary,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Filled.Gavel,
                                contentDescription = null,
                                tint = CrimsonFlag,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "Convene Stewards' Review",
                                style = MaterialTheme.typography.labelLarge,
                                color = CrimsonFlag
                            )
                        }
                    }
                }
            }

            // Dark Slate Telemetry Card Overview
            item {
                DarkSlatePanel {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                text = "DAY ${state.day} RACE BOARD",
                                style = MonoTelemetryMedium.copy(color = GoldHighlight)
                            )
                            Text(
                                text = "Flat · National Hunt · Harness · Quarter Horse",
                                style = MonoTelemetrySmall,
                                color = SlateMuted
                            )
                        }
                        Surface(
                            onClick = onOpenRaceCard,
                            color = HunterGreen,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, BurnishedGold.copy(alpha = 0.6f))
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Full Card",
                                    style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                    color = GoldHighlight
                                )
                                Spacer(Modifier.width(4.dp))
                                Icon(
                                    Icons.AutoMirrored.Filled.ArrowForward,
                                    contentDescription = null,
                                    tint = GoldHighlight,
                                    modifier = Modifier.size(13.dp)
                                )
                            }
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    state.raceCard.forEachIndexed { idx, race ->
                        if (idx > 0) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(1.dp)
                                    .background(Color(0xFF33414A))
                            )
                        }
                        Surface(
                            onClick = { onOpenRace(race.id) },
                            color = Color.Transparent,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "R${race.cardNumber}",
                                    style = MonoTelemetryMedium,
                                    color = GoldHighlight,
                                    modifier = Modifier.width(30.dp)
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = race.name,
                                        style = MaterialTheme.typography.titleSmall,
                                        color = SlateText,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = "${race.distanceFurlongs}f · ${race.going.shortLabel} · ${formatCompactCurrency(race.purseAmount)}",
                                            style = MonoTelemetrySmall,
                                            color = SlateMuted
                                        )
                                    }
                                }
                                DisciplinePill(discipline = race.discipline, compact = true)
                                Spacer(Modifier.width(8.dp))
                                Text(
                                    text = if (race.status == RaceStatus.COMPLETED) {
                                        if (race.result?.isPhotoFinish == true) "PHOTO" else "DONE"
                                    } else "POST",
                                    style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                    color = when {
                                        race.result?.hasStewardsInquiry == true -> Color(0xFFF28B97)
                                        race.status == RaceStatus.COMPLETED -> Color(0xFF7AD9A8)
                                        else -> GoldHighlight
                                    }
                                )
                            }
                        }
                    }
                }
            }

            // Club Metrics Row
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ParchmentCard(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "REPUTATION",
                            style = MonoTelemetrySmall,
                            color = AntiqueBrass
                        )
                        Text(
                            text = "${state.reputation} / 100",
                            style = MonoTelemetryMedium.copy(fontSize = 18.sp),
                            color = HunterGreen
                        )
                        Text(
                            text = "Syndicate trust",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    ParchmentCard(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "ATTENDANCE",
                            style = MonoTelemetrySmall,
                            color = AntiqueBrass
                        )
                        Text(
                            text = "${state.fanAttendanceIndex}%",
                            style = MonoTelemetryMedium.copy(fontSize = 18.sp),
                            color = EmeraldClear
                        )
                        Text(
                            text = "Grandstand gate",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Stewards Notices & Dispatches
            item {
                SectionMasthead(
                    title = "Commissioner Dispatches",
                    subtitle = "Recent advisories, track inspections, and rulings"
                )
            }
            items(state.notices.take(5), key = { it.id }) { notice ->
                ParchmentCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Icon(
                                imageVector = if (notice.severity >= 2) Icons.Filled.Warning else Icons.Filled.Shield,
                                contentDescription = null,
                                tint = when (notice.severity) {
                                    3 -> CrimsonFlag
                                    2 -> AmberCaution
                                    else -> EmeraldClear
                                },
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(7.dp))
                            Text(
                                text = notice.title,
                                style = MaterialTheme.typography.titleSmall,
                                color = HunterGreen,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Text(
                            text = "D${notice.day}",
                            style = MonoTelemetrySmall,
                            color = AntiqueBrass
                        )
                    }
                    GoldRule(modifier = Modifier.padding(vertical = 6.dp))
                    Text(
                        text = notice.body,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}
