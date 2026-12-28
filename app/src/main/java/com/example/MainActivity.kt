package com.example

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.Gavel
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.outlined.AccountBalance
import androidx.compose.material.icons.outlined.EmojiEvents
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.Gavel
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.domain.InquiryStatus
import com.example.ui.GameViewModel
import com.example.ui.NavTab
import com.example.ui.components.formatCompactCurrency
import com.example.ui.screens.CoursesScreen
import com.example.ui.screens.HorseDetailDialog
import com.example.ui.screens.InquiryReviewDialog
import com.example.ui.screens.LedgerVaultScreen
import com.example.ui.screens.RaceCardScreen
import com.example.ui.screens.RaceReplayOverlay
import com.example.ui.screens.RegistryScreen
import com.example.ui.screens.StewardsDeskScreen
import com.example.ui.theme.AgedVellum
import com.example.ui.theme.BurnishedGold
import com.example.ui.theme.CrimsonFlag
import com.example.ui.theme.GoldHighlight
import com.example.ui.theme.HunterGreen
import com.example.ui.theme.HunterGreenDeep
import com.example.ui.theme.MonoTelemetrySmall
import com.example.ui.theme.Parchment
import com.example.ui.theme.TurfTrackTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.parseColor("#0F291E")),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.parseColor("#0F291E"))
        )
        setContent {
            TurfTrackTheme {
                TurfTrackApp()
            }
        }
    }
}

@Composable
fun TurfTrackApp(vm: GameViewModel = viewModel()) {
    val context = LocalContext.current
    val state by vm.gameState.collectAsStateWithLifecycle()
    val slots by vm.slots.collectAsStateWithLifecycle()
    val activeTab by vm.activeTab.collectAsStateWithLifecycle()
    val replayState by vm.replayState.collectAsStateWithLifecycle()
    val selectedHorseId by vm.selectedHorseId.collectAsStateWithLifecycle()
    val selectedInquiryId by vm.selectedInquiryId.collectAsStateWithLifecycle()
    val disciplineFilter by vm.selectedDisciplineFilter.collectAsStateWithLifecycle()
    val statusMessage by vm.statusMessage.collectAsStateWithLifecycle()

    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(statusMessage) {
        statusMessage?.let { msg ->
            snackbarHostState.showSnackbar(msg)
            vm.clearStatusMessage()
        }
    }

    // Back button returns to Stewards Desk when on secondary tabs
    if (activeTab != NavTab.DESK && replayState == null && selectedHorseId == null && selectedInquiryId == null) {
        BackHandler { vm.selectTab(NavTab.DESK) }
    }

    // SAF JSON Export Launcher
    val exportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openOutputStream(uri)?.use { out ->
                    out.write(vm.exportCurrentJson().toByteArray(Charsets.UTF_8))
                }
            }.onSuccess {
                vm.saveToSlot(1, state.saveName)
            }
        }
    }

    // SAF JSON Import Launcher
    val importLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.onSuccess { raw ->
                if (!raw.isNullOrBlank()) vm.importJson(raw)
            }
        }
    }

    val pendingInquiries = state.inquiries.count { it.status == InquiryStatus.PENDING }

    Box(modifier = Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = AgedVellum,
            snackbarHost = {
                SnackbarHost(snackbarHostState) { data ->
                    Snackbar(
                        snackbarData = data,
                        containerColor = HunterGreenDeep,
                        contentColor = Parchment,
                        actionColor = GoldHighlight
                    )
                }
            },
            topBar = {
                Surface(
                    color = HunterGreen,
                    shadowElevation = 4.dp,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .statusBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Image(
                                painter = painterResource(id = R.drawable.ic_turf_emblem),
                                contentDescription = stringResource(R.string.cd_app_emblem),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(8.dp))
                                    .border(1.dp, BurnishedGold, RoundedCornerShape(8.dp))
                            )
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(
                                    text = stringResource(R.string.app_name),
                                    style = MaterialTheme.typography.titleLarge,
                                    color = Parchment
                                )
                                Text(
                                    text = "S${state.season} · DAY ${state.day} · ${state.saveName}",
                                    style = MonoTelemetrySmall,
                                    color = GoldHighlight
                                )
                            }
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(HunterGreenDeep)
                                .border(1.dp, BurnishedGold.copy(alpha = 0.65f), RoundedCornerShape(8.dp))
                                .padding(horizontal = 10.dp, vertical = 5.dp)
                        ) {
                            Text(
                                text = formatCompactCurrency(state.treasury),
                                style = MonoTelemetrySmall.copy(fontWeight = FontWeight.Bold),
                                color = GoldHighlight
                            )
                        }
                    }
                }
            },
            bottomBar = {
                NavigationBar(
                    containerColor = HunterGreen,
                    contentColor = Parchment,
                    tonalElevation = 0.dp
                ) {
                    NavTab.entries.forEach { tab ->
                        val selected = activeTab == tab
                        val icon = when (tab) {
                            NavTab.DESK -> if (selected) Icons.Filled.Gavel else Icons.Outlined.Gavel
                            NavTab.RACE_CARD -> if (selected) Icons.Filled.Flag else Icons.Outlined.Flag
                            NavTab.REGISTRY -> if (selected) Icons.Filled.EmojiEvents else Icons.Outlined.EmojiEvents
                            NavTab.COURSES -> if (selected) Icons.Filled.Map else Icons.Outlined.Map
                            NavTab.LEDGER -> if (selected) Icons.Filled.AccountBalance else Icons.Outlined.AccountBalance
                        }
                        NavigationBarItem(
                            selected = selected,
                            onClick = { vm.selectTab(tab) },
                            modifier = Modifier.testTag("nav_${tab.route}"),
                            icon = {
                                if (tab == NavTab.DESK && pendingInquiries > 0) {
                                    BadgedBox(
                                        badge = {
                                            Badge(containerColor = CrimsonFlag, contentColor = Color.White) {
                                                Text(pendingInquiries.toString())
                                            }
                                        }
                                    ) {
                                        Icon(icon, contentDescription = tab.label)
                                    }
                                } else {
                                    Icon(icon, contentDescription = tab.label)
                                }
                            },
                            label = {
                                Text(
                                    text = tab.label,
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal
                                    ),
                                    maxLines = 1
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = HunterGreenDeep,
                                selectedTextColor = GoldHighlight,
                                unselectedIconColor = Parchment.copy(alpha = 0.7f),
                                unselectedTextColor = Parchment.copy(alpha = 0.7f),
                                indicatorColor = BurnishedGold
                            )
                        )
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                when (activeTab) {
                    NavTab.DESK -> StewardsDeskScreen(
                        state = state,
                        onRunFullCard = { vm.runAllRemainingRaces() },
                        onAdvanceDay = { vm.advanceRaceDay() },
                        onOpenRaceCard = { vm.selectTab(NavTab.RACE_CARD) },
                        onOpenInquiry = { vm.openInquiryDetail(it) },
                        onOpenRace = { vm.runRace(it) }
                    )

                    NavTab.RACE_CARD -> RaceCardScreen(
                        state = state,
                        onRunRace = { vm.runRace(it) },
                        onRunAllRemaining = { vm.runAllRemainingRaces() },
                        onOpenHorse = { vm.openHorseDetail(it) }
                    )

                    NavTab.REGISTRY -> RegistryScreen(
                        state = state,
                        selectedDiscipline = disciplineFilter,
                        onSelectDiscipline = { vm.setDisciplineFilter(it) },
                        onOpenHorse = { vm.openHorseDetail(it) }
                    )

                    NavTab.COURSES -> CoursesScreen(
                        state = state,
                        onMaintainCourse = { cid, action -> vm.inspectAndMaintainCourse(cid, action) }
                    )

                    NavTab.LEDGER -> LedgerVaultScreen(
                        state = state,
                        slots = slots,
                        onSaveSlot = { slot, name -> vm.saveToSlot(slot, name) },
                        onLoadSlot = { slot -> vm.loadFromSlot(slot) },
                        onDeleteSlot = { slot -> vm.deleteSlot(slot) },
                        onExportJson = {
                            exportLauncher.launch("turf_track_s${state.season}_d${state.day}.json")
                        },
                        onShareJson = {
                            val sendIntent = Intent().apply {
                                action = Intent.ACTION_SEND
                                putExtra(Intent.EXTRA_SUBJECT, "Turf & Track Save — S${state.season} D${state.day}")
                                putExtra(Intent.EXTRA_TEXT, vm.exportCurrentJson())
                                type = "application/json"
                            }
                            context.startActivity(Intent.createChooser(sendIntent, "Share Charter JSON"))
                        },
                        onImportJson = {
                            importLauncher.launch(arrayOf("application/json", "text/plain"))
                        },
                        onNewCharter = { comm, name -> vm.newCharter(comm, name) },
                        onOpenCompletedRace = { raceId ->
                            val race = state.completedRaces.firstOrNull { it.id == raceId }
                            if (race != null) vm.openReplay(race, autoPlay = false, jumpToEnd = true)
                        }
                    )
                }
            }
        }

        // Full-screen animated Race Simulation / Replay Overlay
        AnimatedVisibility(
            visible = replayState != null,
            enter = slideInVertically { it / 2 } + fadeIn(),
            exit = slideOutVertically { it / 2 } + fadeOut()
        ) {
            replayState?.let { rep ->
                val courseName = state.courses.firstOrNull { it.id == rep.race.courseId }?.name ?: "Licensed Track"
                RaceReplayOverlay(
                    replay = rep,
                    courseName = courseName,
                    onClose = { vm.closeReplay() },
                    onTogglePlayPause = { vm.toggleReplayPlayPause() },
                    onCycleSpeed = { vm.cycleReplaySpeed() },
                    onScrub = { vm.scrubReplayTick(it) },
                    onJumpToEnd = { vm.jumpReplayToEnd() },
                    onOpenInquiry = { inqId -> vm.openInquiryDetail(inqId) }
                )
            }
        }

        // Horse Pedigree & Soundness Dialog
        selectedHorseId?.let { hId ->
            val horse = state.horses.firstOrNull { it.id == hId }
            if (horse != null) {
                HorseDetailDialog(
                    horse = horse,
                    trainer = state.trainers.firstOrNull { it.id == horse.trainerId },
                    owner = state.owners.firstOrNull { it.id == horse.ownerId },
                    onDismiss = { vm.openHorseDetail(null) },
                    onVetCheck = { vm.vetClearHorse(it) }
                )
            }
        }

        // Stewards' Inquiry Formal Review Dialog
        selectedInquiryId?.let { iId ->
            val inq = state.inquiries.firstOrNull { it.id == iId }
            if (inq != null) {
                InquiryReviewDialog(
                    inquiry = inq,
                    onDismiss = { vm.openInquiryDetail(null) },
                    onRule = { decision, fine, susp, notes ->
                        vm.resolveInquiry(inq.id, decision, fine, susp, notes)
                    }
                )
            }
        }
    }
}
