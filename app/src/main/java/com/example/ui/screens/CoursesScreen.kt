package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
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
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.WaterDrop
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.domain.GameState
import com.example.domain.RaceSimulationEngine
import com.example.domain.SurfaceType
import com.example.domain.TrackGeometry
import com.example.ui.components.GoingPill
import com.example.ui.components.GoldRule
import com.example.ui.components.ParchmentCard
import com.example.ui.components.SectionMasthead
import com.example.ui.components.StatBarRow
import com.example.ui.components.StatusDotPill
import com.example.ui.components.formatCompactCurrency
import com.example.ui.theme.AntiqueBrass
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CobaltInfo
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.CrimsonSoft
import com.example.ui.theme.EmeraldClear
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.HunterGreenDeep
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.TurfGreen

@Composable
fun CoursesScreen(
    state: GameState,
    onMaintainCourse: (courseId: String, action: String) -> Unit
) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = 680.dp),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, BurnishedGold.copy(alpha = 0.6f)),
                        modifier = Modifier
                            .weight(1f)
                            .height(104.dp)
                    ) {
                        Box(modifier = Modifier.fillMaxSize()) {
                            Image(
                                painter = painterResource(id = R.drawable.img_steeplechase),
                                contentDescription = stringResource(R.string.cd_steeplechase_banner),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(Color.Transparent, HunterGreenDeep.copy(alpha = 0.86f))
                                        )
                                    )
                            )
                            Text(
                                text = "National Hunt & Turf",
                                style = MaterialTheme.typography.titleSmall,
                                color = Parchment,
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(10.dp)
                            )
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, BurnishedGold.copy(alpha = 0.6f)),
                        modifier = Modifier
                            .weight(1f)
                            .height(104.dp)
                    ) {
                        Box(modifier = Modifier.fillMaxSize()) {
                            Image(
                                painter = painterResource(id = R.drawable.img_harness_oval),
                                contentDescription = stringResource(R.string.cd_harness_banner),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.fillMaxSize()
                            )
                            Box(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(Color.Transparent, HunterGreenDeep.copy(alpha = 0.86f))
                                        )
                                    )
                            )
                            Text(
                                text = "Harness & Dirt Ovals",
                                style = MaterialTheme.typography.titleSmall,
                                color = Parchment,
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(10.dp)
                            )
                        }
                    }
                }
            }

            item {
                SectionMasthead(
                    title = "Licensed Racecourses",
                    subtitle = "Treasury: ${formatCompactCurrency(state.treasury)} · Regulate going, drainage & safety"
                )
            }

            items(state.courses, key = { it.id }) { course ->
                ParchmentCard(
                    borderColor = if (course.licenseActive) MaterialTheme.colorScheme.outline else CrimsonFlag.copy(alpha = 0.7f)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Top
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = course.name,
                                style = MaterialTheme.typography.headlineMedium,
                                color = HunterGreen
                            )
                            Text(
                                text = "${course.location} · ${course.geometry.displayName} · ${course.surface.displayName}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (course.licenseActive) {
                            StatusDotPill(
                                label = "LICENSED",
                                color = EmeraldClear,
                                background = Color(0xFFE3EFE8)
                            )
                        } else {
                            StatusDotPill(
                                label = "SUSPENDED",
                                color = CrimsonFlag,
                                background = CrimsonSoft
                            )
                        }
                    }

                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        GoingPill(going = course.currentGoing)
                        Text(
                            text = course.weather.displayName,
                            style = MonoTelemetrySmall,
                            color = AntiqueBrass
                        )
                        Text(
                            text = "· ${course.lengthFurlongs}f · Rec ${RaceSimulationEngine.formatRaceClock(course.trackRecordSeconds)}",
                            style = MonoTelemetrySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    GoldRule(modifier = Modifier.padding(vertical = 8.dp))

                    StatBarRow("Drainage", course.drainageRating, CobaltInfo)
                    StatBarRow("Rail Safety", course.safetyScore, TurfGreen)

                    Spacer(Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Button(
                            onClick = { onMaintainCourse(course.id, "water") },
                            colors = ButtonDefaults.buttonColors(containerColor = HunterGreen, contentColor = Parchment),
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("course_water_${course.id}")
                        ) {
                            Icon(Icons.Filled.WaterDrop, contentDescription = null, modifier = Modifier.size(14.dp), tint = GoldHighlight)
                            Spacer(Modifier.width(4.dp))
                            Text("Going $22k", style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold), maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = { onMaintainCourse(course.id, "drainage") },
                            border = BorderStroke(1.dp, CobaltInfo),
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("course_drain_${course.id}")
                        ) {
                            Icon(Icons.Filled.Build, contentDescription = null, modifier = Modifier.size(14.dp), tint = CobaltInfo)
                            Spacer(Modifier.width(4.dp))
                            Text("Drain $95k", style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold), color = CobaltInfo, maxLines = 1)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        OutlinedButton(
                            onClick = { onMaintainCourse(course.id, "safety") },
                            border = BorderStroke(1.dp, BurnishedGold),
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("course_safety_${course.id}")
                        ) {
                            Icon(Icons.Filled.Shield, contentDescription = null, modifier = Modifier.size(14.dp), tint = AntiqueBrass)
                            Spacer(Modifier.width(4.dp))
                            Text("Audit $75k", style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold), color = AntiqueBrass, maxLines = 1)
                        }
                        OutlinedButton(
                            onClick = { onMaintainCourse(course.id, "license") },
                            border = BorderStroke(1.dp, if (course.licenseActive) CrimsonFlag else EmeraldClear),
                            shape = RoundedCornerShape(8.dp),
                            contentPadding = PaddingValues(horizontal = 8.dp),
                            modifier = Modifier
                                .weight(1f)
                                .height(48.dp)
                                .testTag("course_license_${course.id}")
                        ) {
                            Text(
                                text = if (course.licenseActive) "Suspend" else "Reinstate",
                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                color = if (course.licenseActive) CrimsonFlag else EmeraldClear,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}
