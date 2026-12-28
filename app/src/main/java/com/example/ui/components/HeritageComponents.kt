package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.domain.Discipline
import com.example.domain.GoingCondition
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.ClaySoft
import com.example.ui.theme.CobaltInfo
import com.example.ui.theme.CobaltSoft
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.DarkSlate
import com.example.ui.theme.DirtClay
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldSoft
import com.example.ui.theme.HarnessIndigo
import com.example.ui.theme.HarnessSoft
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.IvoryCard
import com.example.ui.theme.JetBrainsMonoFamily
import com.example.ui.theme.MonoTelemetryMedium
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.SlateBorder
import com.example.ui.theme.SlateMuted
import com.example.ui.theme.SlateText
import com.example.ui.theme.TurfGreen
import com.example.ui.theme.VellumBorder
import java.text.NumberFormat
import java.util.Locale

fun formatCurrency(amount: Long): String {
    val nf = NumberFormat.getCurrencyInstance(Locale.US)
    nf.maximumFractionDigits = 0
    return nf.format(amount)
}

fun formatCompactCurrency(amount: Long): String = when {
    amount >= 1_000_000L -> String.format("$%.2fM", amount / 1_000_000.0)
    amount >= 1_000L -> String.format("$%.0fk", amount / 1_000.0)
    else -> "$$amount"
}

@Composable
fun ParchmentCard(
    modifier: Modifier = Modifier,
    borderColor: Color = VellumBorder,
    backgroundColor: Color = IvoryCard,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(14.dp)
    if (onClick != null) {
        Surface(
            onClick = onClick,
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            color = backgroundColor,
            shadowElevation = 2.dp,
            border = BorderStroke(1.dp, borderColor)
        ) {
            Column(modifier = Modifier.padding(14.dp), content = content)
        }
    } else {
        Surface(
            modifier = modifier.fillMaxWidth(),
            shape = shape,
            color = backgroundColor,
            shadowElevation = 2.dp,
            border = BorderStroke(1.dp, borderColor)
        ) {
            Column(modifier = Modifier.padding(14.dp), content = content)
        }
    }
}

@Composable
fun DarkSlatePanel(
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = DarkSlate,
        shadowElevation = 4.dp,
        border = BorderStroke(1.dp, SlateBorder)
    ) {
        Column(modifier = Modifier.padding(14.dp), content = content)
    }
}

@Composable
fun GoldRule(modifier: Modifier = Modifier) {
    HorizontalDivider(
        modifier = modifier,
        thickness = 1.dp,
        color = BurnishedGold.copy(alpha = 0.45f)
    )
}

@Composable
fun SectionMasthead(
    title: String,
    subtitle: String? = null,
    trailing: (@Composable () -> Unit)? = null
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .width(3.dp)
                        .height(16.dp)
                        .background(BurnishedGold, RoundedCornerShape(2.dp))
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = title,
                    style = MaterialTheme.typography.headlineMedium,
                    color = HunterGreen,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(start = 11.dp, top = 2.dp)
                )
            }
        }
        if (trailing != null) trailing()
    }
}

@Composable
fun DisciplinePill(discipline: Discipline, compact: Boolean = false) {
    val (bg, fg) = when (discipline) {
        Discipline.FLAT_TURF -> Color(0xFFE2EFE8) to TurfGreen
        Discipline.FLAT_DIRT -> ClaySoft to DirtClay
        Discipline.STEEPLECHASE, Discipline.HURDLE -> GoldSoft to AntiqueBrass
        Discipline.HARNESS_TROT, Discipline.HARNESS_PACE -> HarnessSoft to HarnessIndigo
        Discipline.QUARTER_HORSE -> CobaltSoft to CobaltInfo
    }
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(bg)
            .border(0.75.dp, fg.copy(alpha = 0.35f), RoundedCornerShape(6.dp))
            .padding(horizontal = if (compact) 6.dp else 8.dp, vertical = 3.dp)
    ) {
        Text(
            text = if (compact) discipline.shortCode else discipline.displayName,
            style = MonoTelemetrySmall.copy(
                fontWeight = FontWeight.Bold,
                fontSize = if (compact) 10.sp else 11.sp
            ),
            color = fg,
            maxLines = 1
        )
    }
}

@Composable
fun GoingPill(going: GoingCondition) {
    val (bg, fg) = when (going) {
        GoingCondition.FIRM -> Color(0xFFE4F0E9) to EmeraldClear
        GoingCondition.GOOD -> GoldSoft to AntiqueBrass
        GoingCondition.GOOD_TO_SOFT -> CobaltSoft to CobaltInfo
        GoingCondition.SOFT -> ClaySoft to DirtClay
        GoingCondition.HEAVY, GoingCondition.MUDDY -> CrimsonSoft to CrimsonFlag
    }
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(6.dp))
            .background(bg)
            .padding(horizontal = 7.dp, vertical = 3.dp)
    ) {
        Text(
            text = going.shortLabel,
            style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
            color = fg,
            maxLines = 1
        )
    }
}

@Composable
fun SilkClothBadge(
    postPosition: Int,
    colorHex: Long,
    size: Dp = 28.dp
) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(7.dp))
            .background(Color(colorHex))
            .border(1.dp, BurnishedGold.copy(alpha = 0.8f), RoundedCornerShape(7.dp)),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = postPosition.toString(),
            fontFamily = JetBrainsMonoFamily,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp,
            color = Parchment
        )
    }
}

@Composable
fun StatusDotPill(label: String, color: Color, background: Color) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(background)
            .padding(horizontal = 8.dp, vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(color)
        )
        Spacer(Modifier.width(5.dp))
        Text(
            text = label,
            style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
            color = color,
            maxLines = 1
        )
    }
}

@Composable
fun StatBarRow(label: String, value: Int, barColor: Color = TurfGreen) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.width(86.dp)
        )
        Box(
            modifier = Modifier
                .weight(1f)
                .height(8.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(MaterialTheme.colorScheme.outlineVariant)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(fraction = (value.coerceIn(0, 100) / 100f))
                    .height(8.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(barColor)
            )
        }
        Spacer(Modifier.width(10.dp))
        Text(
            text = value.toString(),
            style = MonoTelemetryMedium,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.width(26.dp)
        )
    }
}

@Composable
fun SlateTelemetryChip(label: String, value: String, valueColor: Color = SlateText, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(Color(0xFF253036))
            .border(1.dp, SlateBorder, RoundedCornerShape(8.dp))
            .padding(horizontal = 10.dp, vertical = 7.dp)
    ) {
        Text(
            text = label.uppercase(),
            style = MonoTelemetrySmall.copy(fontSize = 9.sp),
            color = SlateMuted,
            maxLines = 1
        )
        Spacer(Modifier.height(1.dp))
        Text(
            text = value,
            style = MonoTelemetryMedium.copy(fontSize = 14.sp),
            color = valueColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}
