package com.example.ui.theme

import android.app.Activity
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

private val HeritageLightColorScheme = lightColorScheme(
    primary = HunterGreen,
    onPrimary = Parchment,
    primaryContainer = TurfGreen,
    onPrimaryContainer = GoldSoft,
    secondary = BurnishedGold,
    onSecondary = HunterGreenDeep,
    secondaryContainer = GoldSoft,
    onSecondaryContainer = AntiqueBrass,
    tertiary = DarkSlate,
    onTertiary = SlateText,
    tertiaryContainer = SlateSurface,
    onTertiaryContainer = SlateText,
    background = AgedVellum,
    onBackground = InkCharcoal,
    surface = Parchment,
    onSurface = InkCharcoal,
    surfaceVariant = IvoryCard,
    onSurfaceVariant = InkSecondary,
    outline = VellumBorder,
    outlineVariant = VellumLine,
    error = CrimsonFlag,
    onError = Color.White,
    errorContainer = CrimsonSoft,
    onErrorContainer = CrimsonFlag
)

private val HeritageDarkColorScheme = darkColorScheme(
    primary = BurnishedGold,
    onPrimary = HunterGreenDeep,
    primaryContainer = TurfGreen,
    onPrimaryContainer = Parchment,
    secondary = EmeraldClear,
    onSecondary = Parchment,
    background = HunterGreenDeep,
    onBackground = Parchment,
    surface = HunterGreen,
    onSurface = Parchment,
    surfaceVariant = DarkSlate,
    onSurfaceVariant = SlateText,
    outline = SlateBorder,
    error = CrimsonFlag,
    onError = Color.White
)

val TurfShapes = Shapes(
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(22.dp)
)

@Composable
fun TurfTrackTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) HeritageDarkColorScheme else HeritageLightColorScheme
    val view = LocalView.current
    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = false
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = TurfTypography,
        shapes = TurfShapes,
        content = content
    )
}
