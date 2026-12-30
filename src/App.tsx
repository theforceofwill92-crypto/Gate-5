/**
 * Turf & Track Commissioner — Root Application Shell
 * Combines SetupWizard, DashboardView, RaceDayView, CalendarView, RegistryView,
 * LegacyArchive, CrisisModal, and CommandPaletteModal inside a responsive Heritage
 * Turf Club navigation shell featuring 4 grouped executive dropdowns, a compact
 * mobile bottom bar with slide-over drawer, multi-slot LocalStorage save vault,
 * JSON export/import, keyboard shortcuts, and persistent Web Audio foley controls.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './index.css';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Briefcase,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Crown,
  Download,
  FastForward,
  Flag,
  FlaskConical,
  Gavel,
  Globe,
  GraduationCap,
  Heart,
  LayoutDashboard,
  Menu,
  Mic,
  RotateCcw,
  Save,
  Scale,
  Search,
  Shield,
  Trash2,
  Trophy,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CommissionerProvider,
  useCommissioner,
  type SaveSlotId,
} from './context/CommissionerContext';
import { formatUsd, formatUsdCompact } from './engine/economyEngine';
import { getScenarioById, isValidScenarioId } from './engine/scenarioEngine';
import { findNextCrownRace } from './engine/seasonSimEngine';
import type { ScenarioId } from './types/scenarios';
import {
  isSoundMuted,
  playSaveChime,
  playStewardGavel,
  playUiTap,
  toggleSoundMuted,
  unlockAudio,
} from './engine/soundEngine';
import { AcademyAndCapitalView } from './components/AcademyAndCapitalView';
import { AftercareAndAlmanacView } from './components/AftercareAndAlmanacView';
import { AuctionAndPromoterView } from './components/AuctionAndPromoterView';
import { BroadcastIntegrityView } from './components/BroadcastIntegrityView';
import { CalendarView } from './components/CalendarView';
import {
  CommandPaletteModal,
  type CommandPaletteNavOption,
} from './components/CommandPaletteModal';
import { CrisisModal } from './components/CrisisModal';
import { DashboardView } from './components/DashboardView';
import { FilmRoomAndWeatherView } from './components/FilmRoomAndWeatherView';
import { HospitalityAndLabView } from './components/HospitalityAndLabView';
import { LaborAndFixedOddsView } from './components/LaborAndFixedOddsView';
import { LegacyArchive } from './components/LegacyArchive';
import { OperationsView } from './components/OperationsView';
import { PrepAndAgentsView } from './components/PrepAndAgentsView';
import { RaceDayView } from './components/RaceDayView';
import { ReciprocityAndExoticsView } from './components/ReciprocityAndExoticsView';
import { RegistryView, type RegistryTab } from './components/RegistryView';
import { RulebookReportView } from './components/RulebookReportView';
import { SetupWizard, type CharterSetupConfig } from './components/SetupWizard';
import { SimulateSeasonModal } from './components/SimulateSeasonModal';
import { SummitAndPressView } from './components/SummitAndPressView';
import { WorldCupAndNamingView } from './components/WorldCupAndNamingView';

type AppRoute =
  | 'DASHBOARD'
  | 'RACE_DAY'
  | 'PREP_AGENTS'
  | 'SALES_MATCH'
  | 'ACADEMY_WORKS'
  | 'AFTERCARE_ALMANAC'
  | 'OPERATIONS'
  | 'HOSPITALITY_LAB'
  | 'LABOR_BOOKIES'
  | 'FILM_WEATHER'
  | 'RECIPROCITY_POOLS'
  | 'MEDIA_INTEGRITY'
  | 'CALENDAR'
  | 'REGISTRY'
  | 'ARCHIVE'
  | 'WORLD_CUP_NAMING'
  | 'SUMMIT_PRESS'
  | 'GOVERNANCE';

type NavGroupId = 'RACING' | 'INTEGRITY_LAW' | 'ECONOMY_MEDIA' | 'LEGACY_GOVERNANCE';

interface NavRouteDef {
  id: AppRoute;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroupDef {
  id: NavGroupId;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavRouteDef[];
}

const CHARTER_META_KEY = 'ttc_charter_meta_v1';

interface CharterMeta {
  governingBodyName: string;
  archetype: CharterSetupConfig['archetype'];
  startingEra: CharterSetupConfig['startingEra'];
  scenarioId?: ScenarioId;
  initialized: boolean;
}

function readCharterMeta(): CharterMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CHARTER_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CharterMeta;
  } catch {
    return null;
  }
}

function writeCharterMeta(meta: CharterMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHARTER_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

const NAV_GROUPS: NavGroupDef[] = [
  {
    id: 'RACING',
    label: 'Racing',
    subtitle: 'Card Desk, Live Meets & Championship Series',
    icon: Flag,
    items: [
      {
        id: 'DASHBOARD',
        label: 'Executive Desk',
        shortLabel: 'Desk',
        description: 'Weekly briefing, treasury snapshot, trust & directives',
        icon: LayoutDashboard,
      },
      {
        id: 'RACE_DAY',
        label: 'Race Day Stand',
        shortLabel: 'Race Day',
        description: 'Live furlong simulation, tote board & stewards desk',
        icon: Flag,
      },
      {
        id: 'PREP_AGENTS',
        label: 'Prep & Agents',
        shortLabel: 'Prep',
        description: 'Workouts, rider bookings, weights & agent tenders',
        icon: Compass,
      },
      {
        id: 'CALENDAR',
        label: 'Stakes Calendar',
        shortLabel: 'Calendar',
        description: 'Full season graded stakes schedule & regional fixtures',
        icon: Calendar,
      },
      {
        id: 'WORLD_CUP_NAMING',
        label: 'World Cup & Naming',
        shortLabel: 'Cup',
        description: 'Regional championship points & naming-rights auctions',
        icon: Trophy,
      },
    ],
  },
  {
    id: 'INTEGRITY_LAW',
    label: 'Integrity & Law',
    subtitle: 'Hearings, Forensics, Labor & Summit Rulings',
    icon: Scale,
    items: [
      {
        id: 'FILM_WEATHER',
        label: 'Film Room & Weather',
        shortLabel: 'Film',
        description: 'Replay inquiry hearings, protests & track conditions',
        icon: Video,
      },
      {
        id: 'HOSPITALITY_LAB',
        label: 'Anti-Doping Lab & Suites',
        shortLabel: 'Lab',
        description: 'Split-B lab forensics, gate attendance & turf suites',
        icon: FlaskConical,
      },
      {
        id: 'LABOR_BOOKIES',
        label: 'Labor & Fixed-Odds',
        shortLabel: 'Labor',
        description: 'Backstretch guilds, CBAs & bookmaker licensing',
        icon: Briefcase,
      },
      {
        id: 'SUMMIT_PRESS',
        label: 'Summit & Press Room',
        shortLabel: 'Summit',
        description: 'Global stewards resolutions & press briefings',
        icon: Mic,
      },
    ],
  },
  {
    id: 'ECONOMY_MEDIA',
    label: 'Economy & Media',
    subtitle: 'Sales Rings, Operations, Pools & Broadcast',
    icon: Gavel,
    items: [
      {
        id: 'SALES_MATCH',
        label: 'Sales & Match Races',
        shortLabel: 'Sales',
        description: 'Yearling auctions, vet scopes & promoter match races',
        icon: Gavel,
      },
      {
        id: 'OPERATIONS',
        label: 'Regional Operations',
        shortLabel: 'Ops',
        description: 'Facility upkeep, charter flights & shipping logistics',
        icon: Globe,
      },
      {
        id: 'RECIPROCITY_POOLS',
        label: 'Reciprocity & Pools',
        shortLabel: 'Pools',
        description: 'Cross-border licenses, treaties & commingled exotics',
        icon: ArrowLeftRight,
      },
      {
        id: 'MEDIA_INTEGRITY',
        label: 'Media & Broadcast',
        shortLabel: 'Media',
        description: 'Broadcast rights deals, telemetry & integrity alerts',
        icon: Scale,
      },
    ],
  },
  {
    id: 'LEGACY_GOVERNANCE',
    label: 'Legacy & Governance',
    subtitle: 'Academy, Welfare, Registry & Rulebook',
    icon: Crown,
    items: [
      {
        id: 'ACADEMY_WORKS',
        label: 'Academy & Capital',
        shortLabel: 'Academy',
        description: 'Apprentice riders, bug tiers & track capital works',
        icon: GraduationCap,
      },
      {
        id: 'AFTERCARE_ALMANAC',
        label: 'Aftercare & Almanac',
        shortLabel: 'Almanac',
        description: 'Accredited sanctuaries, grants & track records',
        icon: Heart,
      },
      {
        id: 'REGISTRY',
        label: 'Official Registry',
        shortLabel: 'Registry',
        description: 'Active horses, racecourses, syndicates & licensees',
        icon: BookOpen,
      },
      {
        id: 'ARCHIVE',
        label: 'Legacy Archive',
        shortLabel: 'Legacy',
        description: 'Hall of Fame, past champions & seasonal history',
        icon: Crown,
      },
      {
        id: 'GOVERNANCE',
        label: 'Rulebook & Audit',
        shortLabel: 'Gov',
        description: 'Statutory governance, ledger audits & report cards',
        icon: ClipboardCheck,
      },
    ],
  },
];

const ALL_NAV_ITEMS: NavRouteDef[] = NAV_GROUPS.flatMap((group) => group.items);
const VALID_ROUTES = new Set<AppRoute>(ALL_NAV_ITEMS.map((item) => item.id));

const MOBILE_PRIMARY_IDS: AppRoute[] = [
  'DASHBOARD',
  'RACE_DAY',
  'SUMMIT_PRESS',
  'WORLD_CUP_NAMING',
];

const MOBILE_PRIMARY_ITEMS: NavRouteDef[] = MOBILE_PRIMARY_IDS.map(
  (id) => ALL_NAV_ITEMS.find((item) => item.id === id) as NavRouteDef,
);

function findGroupForRoute(route: AppRoute): NavGroupDef {
  return (
    NAV_GROUPS.find((group) => group.items.some((item) => item.id === route)) ??
    NAV_GROUPS[0]
  );
}

function findItemForRoute(route: AppRoute): NavRouteDef {
  return ALL_NAV_ITEMS.find((item) => item.id === route) ?? ALL_NAV_ITEMS[0];
}

const AppShell: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    schedule,
    racecourses,
    activeSlot,
    storageError,
    clearStorageError,
    simulateFullSeason,
    simulateNextCrownRace,
    lastCrownJumpDigest,
    dismissCrownJumpDigest,
    saveToSlot,
    loadFromSlot,
    deleteSlot,
    listSaveSlots,
    exportSaveJson,
    importSaveJson,
    resetNewSeason,
    pushNewsItem,
  } = useCommissioner();

  const [charterMeta, setCharterMeta] = useState<CharterMeta | null>(() => readCharterMeta());
  const [showWizard, setShowWizard] = useState<boolean>(false);
  const [route, setRoute] = useState<AppRoute>('DASHBOARD');
  const [focusedRaceId, setFocusedRaceId] = useState<string | null>(null);
  const [registryInitialTab, setRegistryInitialTab] = useState<RegistryTab | undefined>(undefined);
  const [licenseModalSignal, setLicenseModalSignal] = useState<number>(0);
  const [shellSimModalOpen, setShellSimModalOpen] = useState<boolean>(false);
  const [vaultOpen, setVaultOpen] = useState<boolean>(false);
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [openGroupId, setOpenGroupId] = useState<NavGroupId | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [toast, setToast] = useState<string | null>(null);
  const [, setVaultVersion] = useState<number>(0);

  const nextCrownTarget = useMemo(
    () => findNextCrownRace(schedule, currentWeek, racecourses),
    [schedule, currentWeek, racecourses]
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const navGroupsRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const commandPaletteOptions = useMemo<CommandPaletteNavOption[]>(
    () =>
      NAV_GROUPS.flatMap((group) =>
        group.items.map((item) => ({
          routeId: item.id,
          label: item.label,
          groupLabel: group.label,
          description: item.description,
        })),
      ),
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Lazily unlock Web Audio API on the user's first gesture.
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudio();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  // Close desktop dropdown menus on outside pointer click.
  useEffect(() => {
    if (!openGroupId) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        navGroupsRef.current &&
        event.target instanceof Node &&
        !navGroupsRef.current.contains(event.target)
      ) {
        setOpenGroupId(null);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    return () => window.removeEventListener('mousedown', handlePointerDown);
  }, [openGroupId]);

  // Global keyboard shortcuts: Cmd/Ctrl+K opens Command Palette; Esc closes overlays.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === 'k') {
        event.preventDefault();
        unlockAudio();
        playUiTap();
        setOpenGroupId(null);
        setDrawerOpen(false);
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (event.key === 'Escape') {
        if (paletteOpen) {
          event.preventDefault();
          setPaletteOpen(false);
        } else if (vaultOpen) {
          event.preventDefault();
          setVaultOpen(false);
        } else if (drawerOpen) {
          event.preventDefault();
          setDrawerOpen(false);
        } else if (openGroupId) {
          event.preventDefault();
          setOpenGroupId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen, openGroupId, paletteOpen, vaultOpen]);

  const handleNavigate = useCallback((nextRoute: AppRoute, raceId?: string) => {
    unlockAudio();
    playUiTap();
    if (raceId) setFocusedRaceId(raceId);
    setRoute(nextRoute);
    setOpenGroupId(null);
    setDrawerOpen(false);
  }, []);

  const handleOpenLicenseTrack = useCallback(() => {
    unlockAudio();
    playUiTap();
    setRegistryInitialTab('RACECOURSES');
    setLicenseModalSignal((n) => n + 1);
    setRoute('REGISTRY');
    setOpenGroupId(null);
    setDrawerOpen(false);
  }, []);

  const handleHeaderCrownJump = useCallback(() => {
    unlockAudio();
    const res = simulateNextCrownRace('STOP_ON_CRITICAL_BLOCKER');
    if (res.noUpcomingCrownFound) {
      showToast('No remaining Crown or G1 race this season.');
    } else if (res.stoppedEarly) {
      showToast(`Paused at Week ${res.stoppedAtWeek} for steward ruling.`);
    } else if (res.targetRace) {
      showToast(`Arrived at ${res.targetRace.name} (W${res.targetRace.week}).`);
    }
  }, [simulateNextCrownRace, showToast]);

  const handlePaletteNavigate = useCallback(
    (routeId: string) => {
      if (VALID_ROUTES.has(routeId as AppRoute)) {
        handleNavigate(routeId as AppRoute);
      }
    },
    [handleNavigate],
  );

  const handleToggleMute = () => {
    const nextMuted = toggleSoundMuted();
    setMuted(nextMuted);
    if (!nextMuted) {
      unlockAudio();
      playUiTap();
    }
    showToast(nextMuted ? 'Audio cues muted.' : 'Audio cues enabled.');
  };

  const handleCompleteSetup = (config: CharterSetupConfig) => {
    const scenario = getScenarioById(config.scenarioId);
    const meta: CharterMeta = {
      governingBodyName: config.governingBodyName,
      archetype: config.archetype,
      startingEra: config.startingEra,
      scenarioId: scenario.id,
      initialized: true,
    };
    writeCharterMeta(meta);
    setCharterMeta(meta);
    setShowWizard(false);

    // Atomically reset season with scenario starting overrides and selected disciplines.
    resetNewSeason({
      treasuryUsd: scenario.startingOverrides.treasuryUsd,
      publicTrust: scenario.startingOverrides.publicTrust,
      horseWelfareRating: scenario.startingOverrides.horseWelfareRating,
      barnRaidIntensity: scenario.startingOverrides.barnRaidIntensity,
      enabledDisciplines: config.enabledDisciplines,
    });
    pushNewsItem({
      category: 'HERITAGE',
      headline: `${config.governingBodyName} Ratified (${scenario.title})`,
      body: `Era: ${config.startingEra} · Mandate: ${config.archetype} · ${config.enabledDisciplines.length} sanctioned disciplines · Scenario: ${scenario.difficulty}.`,
    });
    unlockAudio();
    playStewardGavel();
    showToast(`Charter ratified: ${scenario.title}`);
  };

  const handleDownloadExport = () => {
    const raw = exportSaveJson();
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `turf_track_s${seasonYear}_w${currentWeek}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playSaveChime();
    showToast('Exported JSON charter snapshot.');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = importSaveJson(content);
      if (result.ok) {
        playSaveChime();
        showToast('Imported charter save successfully.');
        setVaultOpen(false);
      } else {
        showToast(result.error ?? 'Invalid JSON save file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!charterMeta?.initialized || showWizard) {
    return (
      <SetupWizard
        defaultGoverningBodyName={charterMeta?.governingBodyName}
        onComplete={handleCompleteSetup}
        onCancel={charterMeta?.initialized ? () => setShowWizard(false) : undefined}
      />
    );
  }

  const governingName = charterMeta.governingBodyName;
  const slots = listSaveSlots();
  const activeGroup = findGroupForRoute(route);
  const activeItem = findItemForRoute(route);
  const isMoreMobileRoute = !MOBILE_PRIMARY_IDS.includes(route);

  return (
    <div className="min-h-screen bg-[#ede8dc] flex flex-col">
      {/* Persistent Top Heritage Navigation Bar */}
      <header className="sticky top-0 z-40 shadow-md">
        <nav
          aria-label="Primary Commissioner Navigation"
          className="bg-[#091b13] text-[#f8f5ee] border-b border-[#c59b27]/60"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
            {/* Brand Mark */}
            <button
              type="button"
              onClick={() => handleNavigate('DASHBOARD')}
              className="flex items-center gap-2 shrink-0 text-left group"
            >
              <div className="h-8 w-8 rounded-lg border border-[#c59b27] bg-[#0f291e] flex items-center justify-center group-hover:bg-[#1a4331] transition-colors">
                <Shield className="h-4 w-4 text-[#c59b27]" />
              </div>
              <div className="leading-tight whitespace-nowrap">
                <p className="font-serif text-sm font-bold text-[#f8f5ee]">Turf &amp; Track</p>
                <p className="font-mono text-[9px] text-[#ddb74b] uppercase tabular-nums">
                  S{seasonYear} · W{currentWeek}
                </p>
              </div>
            </button>

            {/* Desktop Grouped Executive Dropdowns */}
            <div ref={navGroupsRef} className="hidden md:flex items-center gap-1.5">
              {NAV_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openGroupId === group.id;
                const isGroupActive = activeGroup.id === group.id;
                return (
                  <div key={group.id} className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={isOpen}
                      onClick={() => {
                        unlockAudio();
                        playUiTap();
                        setOpenGroupId((prev) => (prev === group.id ? null : group.id));
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-mono text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                        isGroupActive
                          ? 'bg-[#c59b27] text-[#0f291e] border-[#ddb74b]'
                          : isOpen
                          ? 'bg-[#1a4331] text-[#f8f5ee] border-[#c59b27]/60'
                          : 'bg-transparent text-[#f8f5ee]/85 border-transparent hover:bg-[#1a4331] hover:text-[#f8f5ee]'
                      }`}
                    >
                      <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{group.label}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div
                        role="menu"
                        aria-label={`${group.label} navigation menu`}
                        className="absolute left-0 top-full mt-2 w-80 rounded-xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1b2328] shadow-2xl overflow-hidden z-50"
                      >
                        <div className="bg-[#0f291e] px-4 py-2.5 border-b border-[#c59b27]/60">
                          <p className="font-serif text-sm font-bold text-[#f8f5ee]">
                            {group.label}
                          </p>
                          <p className="font-mono text-[10px] text-[#ddb74b] uppercase tracking-wide">
                            {group.subtitle}
                          </p>
                        </div>
                        <div className="p-1.5 space-y-0.5">
                          {group.items.map((item) => {
                            const ItemIcon = item.icon;
                            const isActive = route === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="menuitem"
                                onClick={() => handleNavigate(item.id)}
                                className={`w-full flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                                  isActive
                                    ? 'bg-[#0f291e] text-[#f8f5ee]'
                                    : 'text-[#1b2328] hover:bg-[#e8e1d1]'
                                }`}
                              >
                                <span
                                  className={`mt-0.5 rounded-md p-1.5 shrink-0 border ${
                                    isActive
                                      ? 'border-[#c59b27] bg-[#1a4331] text-[#ddb74b]'
                                      : 'border-[#d5ccba] bg-[#fffcf7] text-[#0f291e]'
                                  }`}
                                >
                                  <ItemIcon className="h-3.5 w-3.5" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center justify-between gap-2">
                                    <span className="font-serif text-sm font-bold truncate">
                                      {item.label}
                                    </span>
                                    {isActive && (
                                      <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#c59b27] text-[#0f291e] font-bold shrink-0">
                                        Active
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className={`block text-[11px] leading-snug mt-0.5 ${
                                      isActive ? 'text-[#f8f5ee]/75' : 'text-[#4f5752]'
                                    }`}
                                  >
                                    {item.description}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right Utility Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  playUiTap();
                  setOpenGroupId(null);
                  setDrawerOpen(false);
                  setPaletteOpen(true);
                }}
                aria-label="Open quick jump command palette"
                title="Quick Jump (Cmd/Ctrl + K)"
                className="inline-flex items-center gap-2 rounded-lg border border-[#c59b27]/50 bg-[#1b2328] px-2.5 sm:px-3 py-1.5 font-mono text-[11px] text-[#f8f5ee]/90 hover:border-[#ddb74b] hover:bg-[#1a4331] transition-colors whitespace-nowrap"
              >
                <Search className="h-3.5 w-3.5 text-[#ddb74b] shrink-0" />
                <span className="hidden lg:inline text-[#f8f5ee]/75">Jump…</span>
                <kbd className="hidden sm:inline-block rounded border border-[#c59b27]/40 bg-[#091b13] px-1.5 py-0.5 text-[9px] font-bold text-[#ddb74b]">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
                aria-pressed={!muted}
                title={muted ? 'Audio muted (click to unmute)' : 'Audio enabled (click to mute)'}
                className={`rounded-lg border p-2 transition-colors ${
                  muted
                    ? 'border-[#8b2635]/60 bg-[#2b1418] text-[#f0a3ad] hover:bg-[#3d1c22]'
                    : 'border-[#f8f5ee]/20 bg-[#0f291e] text-[#ddb74b] hover:bg-[#1a4331]'
                }`}
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  playUiTap();
                  setOpenGroupId(null);
                  setVaultOpen(true);
                }}
                aria-label={`Open Save Vault (Active Slot ${activeSlot})`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27]/70 bg-[#0f291e] px-2.5 sm:px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331] whitespace-nowrap transition-colors"
              >
                <Save className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline tabular-nums">Slot {activeSlot}</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Slim Telemetry Breadcrumb & Keyboard Shortcut Hint Strip (Desktop) */}
        <div className="hidden md:block bg-[#1b2328] text-[#f8f5ee]/85 border-b border-[#c59b27]/35">
          <div className="max-w-7xl mx-auto px-6 h-7 flex items-center justify-between gap-4 font-mono text-[10px]">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="text-[#ddb74b] uppercase tracking-wider shrink-0">
                {governingName}
              </span>
              <span className="text-[#f8f5ee]/35">/</span>
              <span className="text-[#f8f5ee]/70 shrink-0">{activeGroup.label}</span>
              <span className="text-[#f8f5ee]/35">/</span>
              <span className="text-[#f8f5ee] font-bold truncate">{activeItem.label}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0 text-[#f8f5ee]/65">
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#c59b27]/40 bg-[#091b13] px-1 py-px text-[9px] text-[#ddb74b]">
                  ⌘/Ctrl+K
                </kbd>
                <span>Jump</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#c59b27]/40 bg-[#091b13] px-1 py-px text-[9px] text-[#ddb74b]">
                  Space
                </kbd>
                <span>Race Play/Pause</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="rounded border border-[#c59b27]/40 bg-[#091b13] px-1 py-px text-[9px] text-[#ddb74b]">
                  Esc
                </kbd>
                <span>Close</span>
              </span>
            </div>
          </div>
        </div>

        {/* Persistent Week-1 Quick-Action Strip */}
        <div className="bg-[#091b13] border-b border-[#c59b27]/40 px-3 sm:px-6 py-1.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]/90">
              Quick Actions · Week {currentWeek} / 48 · {racecourses.length} Courses
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleNavigate('CALENDAR')}
                className="inline-flex items-center gap-1 rounded-md border border-[#f8f5ee]/25 bg-[#0f291e] px-2.5 py-1 font-mono text-[10px] font-bold text-[#f8f5ee] hover:border-[#c59b27] transition-colors"
              >
                <Calendar className="h-3 w-3 text-[#ddb74b]" />
                Edit Calendar
              </button>
              <button
                type="button"
                onClick={handleOpenLicenseTrack}
                className="inline-flex items-center gap-1 rounded-md border border-[#f8f5ee]/25 bg-[#0f291e] px-2.5 py-1 font-mono text-[10px] font-bold text-[#f8f5ee] hover:border-[#c59b27] transition-colors"
              >
                <Globe className="h-3 w-3 text-[#ddb74b]" />
                License New Track
              </button>
              <button
                type="button"
                onClick={handleHeaderCrownJump}
                disabled={!nextCrownTarget}
                title={
                  nextCrownTarget
                    ? `Jump to ${nextCrownTarget.name} (Week ${nextCrownTarget.week})`
                    : 'No remaining Crown or G1 races'
                }
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                  nextCrownTarget
                    ? 'border-[#c59b27]/70 bg-[#1a4331] text-[#ddb74b] hover:bg-[#c59b27] hover:text-[#0f291e]'
                    : 'cursor-not-allowed border-[#f8f5ee]/10 bg-[#0f291e]/50 text-[#f8f5ee]/35'
                }`}
              >
                <Crown className="h-3 w-3" />
                Sim to Next Crown Race
              </button>
              <button
                type="button"
                onClick={() => setShellSimModalOpen(true)}
                className="inline-flex items-center gap-1 rounded-md bg-[#c59b27] px-2.5 py-1 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#ddb74b] transition-colors"
              >
                <FastForward className="h-3 w-3" />
                Sim Entire Season
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Global Crown Jump Digest Banner */}
      {lastCrownJumpDigest && (
        <div
          role="region"
          aria-label="Crown Jump Digest"
          className={`border-b-2 px-4 py-3 shadow-md ${
            lastCrownJumpDigest.stoppedEarly
              ? 'border-[#c59b27] bg-[#5f1621] text-[#f8f5ee]'
              : 'border-[#c59b27] bg-[#1b2328] text-[#f8f5ee]'
          }`}
        >
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                <span className="inline-flex items-center gap-1 rounded bg-[#c59b27] px-2 py-0.5 font-bold text-[#0f291e]">
                  <Crown className="h-3 w-3" />
                  {lastCrownJumpDigest.noUpcomingCrownFound
                    ? 'Season Crown Complete'
                    : lastCrownJumpDigest.stoppedEarly
                      ? `Paused at W${lastCrownJumpDigest.stoppedAtWeek}`
                      : `Arrived at W${lastCrownJumpDigest.targetRace?.week ?? currentWeek}`}
                </span>
                <span className="text-[#ddb74b] font-bold">
                  {lastCrownJumpDigest.noUpcomingCrownFound
                    ? 'No upcoming Triple Crown or G1 races left after current week.'
                    : lastCrownJumpDigest.stoppedEarly
                      ? lastCrownJumpDigest.blockerReason ?? 'Critical steward blocker requires ruling.'
                      : lastCrownJumpDigest.targetRace
                        ? `${lastCrownJumpDigest.targetRace.name} · ${lastCrownJumpDigest.targetRace.racecourseName}${lastCrownJumpDigest.targetRace.isFallbackG1 ? ' (G1 Fallback)' : ' (Triple Crown)'}`
                        : 'Jump complete'}
                </span>
              </div>
              {!lastCrownJumpDigest.noUpcomingCrownFound && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#e6ebf0]">
                  <span>+{lastCrownJumpDigest.weeksAdvanced} wk</span>
                  <span>·</span>
                  <span>{lastCrownJumpDigest.racesRun} race(s)</span>
                  <span>·</span>
                  <span
                    className={
                      lastCrownJumpDigest.netTreasuryDeltaUsd >= 0
                        ? 'text-[#7ad9a8]'
                        : 'text-[#f0a3ad]'
                    }
                  >
                    Treasury {lastCrownJumpDigest.netTreasuryDeltaUsd >= 0 ? '+' : ''}
                    {formatUsd(lastCrownJumpDigest.netTreasuryDeltaUsd)}
                  </span>
                  {lastCrownJumpDigest.maintenanceCompletedCount > 0 && (
                    <>
                      <span>·</span>
                      <span>{lastCrownJumpDigest.maintenanceCompletedCount} maint done</span>
                    </>
                  )}
                  {lastCrownJumpDigest.tracksVisited.length > 0 && (
                    <>
                      <span>·</span>
                      <span className="truncate max-w-md">
                        Visited: {lastCrownJumpDigest.tracksVisited.slice(0, 5).join(', ')}
                        {lastCrownJumpDigest.tracksVisited.length > 5
                          ? ` +${lastCrownJumpDigest.tracksVisited.length - 5} more`
                          : ''}
                      </span>
                    </>
                  )}
                </div>
              )}
              {lastCrownJumpDigest.winners.length > 0 && (
                <p className="font-mono text-[10px] text-[#c9d4dc] truncate">
                  Recent Winners:{' '}
                  {lastCrownJumpDigest.winners
                    .slice(-3)
                    .map((w) => `W${w.week} ${w.raceName}: ${w.winnerHorseName}`)
                    .join(' · ')}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {lastCrownJumpDigest.stoppedEarly && lastCrownJumpDigest.blockerItem && (
                <button
                  type="button"
                  onClick={() => {
                    const targetRoute = lastCrownJumpDigest.blockerItem?.targetViewTab;
                    if (targetRoute && VALID_ROUTES.has(targetRoute as AppRoute)) {
                      handleNavigate(
                        targetRoute as AppRoute,
                        targetRoute === 'RACE_DAY'
                          ? lastCrownJumpDigest.blockerItem?.targetEntityId ?? undefined
                          : undefined
                      );
                    } else {
                      handleNavigate('DASHBOARD');
                    }
                  }}
                  className="rounded-lg bg-[#c59b27] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#ddb74b]"
                >
                  Resolve Blocker
                </button>
              )}
              {!lastCrownJumpDigest.stoppedEarly && lastCrownJumpDigest.targetRace && (
                <button
                  type="button"
                  onClick={() => {
                    const raceId = lastCrownJumpDigest.targetRace?.raceId;
                    dismissCrownJumpDigest();
                    handleNavigate('RACE_DAY', raceId);
                  }}
                  className="rounded-lg bg-[#c59b27] px-3 py-1.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#ddb74b]"
                >
                  Inspect Crown Card
                </button>
              )}
              <button
                type="button"
                onClick={dismissCrownJumpDigest}
                aria-label="Dismiss Crown Jump Digest"
                className="rounded-lg border border-[#f8f5ee]/25 p-1.5 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Storage / Serialization Error Banner */}
      {storageError && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-[#5f1621] text-[#f8f5ee] border-b-2 border-[#c59b27] px-4 py-2.5 shadow-md"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="h-4 w-4 text-[#ddb74b] shrink-0" />
              <p className="font-mono text-[11px] font-bold leading-snug">
                {storageError}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadExport}
                className="rounded-md border border-[#ddb74b]/70 bg-[#0f291e] px-2.5 py-1 font-mono text-[10px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
              >
                Export JSON
              </button>
              <button
                type="button"
                onClick={clearStorageError}
                aria-label="Dismiss storage error banner"
                className="rounded-md border border-[#f8f5ee]/25 p-1 hover:bg-[#7d2130]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 pb-20 md:pb-0">
        {route === 'DASHBOARD' && (
          <DashboardView
            governingBodyName={governingName}
            scenarioId={
              isValidScenarioId(charterMeta.scenarioId)
                ? charterMeta.scenarioId
                : 'SANDBOX_STEWARD'
            }
            onNavigateToRace={(raceId) => handleNavigate('RACE_DAY', raceId)}
            onNavigateRoute={(target) => handleNavigate(target.routeId, target.raceId)}
            onNavigateToInboxTarget={(tab, entityId) => {
              if (VALID_ROUTES.has(tab as AppRoute)) {
                handleNavigate(
                  tab as AppRoute,
                  tab === 'RACE_DAY' ? entityId ?? undefined : undefined
                );
              }
            }}
            onOpenInquiries={() => handleNavigate('RACE_DAY')}
            onOpenCourses={() => handleNavigate('REGISTRY')}
            onOpenCalendar={() => handleNavigate('CALENDAR')}
            onOpenLicenseTrack={handleOpenLicenseTrack}
            onChangeScenario={() => setShowWizard(true)}
          />
        )}
        {route === 'RACE_DAY' && (
          <RaceDayView
            initialRaceId={focusedRaceId}
            onBackToDashboard={() => handleNavigate('DASHBOARD')}
          />
        )}
        {route === 'PREP_AGENTS' && <PrepAndAgentsView />}
        {route === 'SALES_MATCH' && (
          <AuctionAndPromoterView
            onOpenRace={(raceId) => handleNavigate('RACE_DAY', raceId)}
          />
        )}
        {route === 'ACADEMY_WORKS' && <AcademyAndCapitalView />}
        {route === 'AFTERCARE_ALMANAC' && <AftercareAndAlmanacView />}
        {route === 'OPERATIONS' && <OperationsView />}
        {route === 'HOSPITALITY_LAB' && <HospitalityAndLabView />}
        {route === 'LABOR_BOOKIES' && <LaborAndFixedOddsView />}
        {route === 'FILM_WEATHER' && <FilmRoomAndWeatherView />}
        {route === 'RECIPROCITY_POOLS' && <ReciprocityAndExoticsView />}
        {route === 'MEDIA_INTEGRITY' && <BroadcastIntegrityView />}
        {route === 'CALENDAR' && (
          <CalendarView onSelectRace={(raceId) => handleNavigate('RACE_DAY', raceId)} />
        )}
        {route === 'REGISTRY' && (
          <RegistryView
            initialTab={registryInitialTab}
            openLicenseModalSignal={licenseModalSignal}
          />
        )}
        {route === 'ARCHIVE' && <LegacyArchive />}
        {route === 'WORLD_CUP_NAMING' && <WorldCupAndNamingView />}
        {route === 'SUMMIT_PRESS' && <SummitAndPressView />}
        {route === 'GOVERNANCE' && <RulebookReportView />}
      </main>

      {/* Compact Mobile Sticky Bottom Bar (4 Primary Anchors + More Drawer) */}
      <nav
        aria-label="Mobile Quick Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#091b13] border-t border-[#c59b27]/60 grid grid-cols-5 items-center py-1.5 px-1 shadow-lg"
      >
        {MOBILE_PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 font-mono text-[10px] min-h-[48px] transition-colors ${
                active ? 'text-[#ddb74b] font-bold bg-[#0f291e]' : 'text-[#f8f5ee]/70'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => {
            unlockAudio();
            playUiTap();
            setDrawerOpen(true);
          }}
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav-drawer"
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 font-mono text-[10px] min-h-[48px] transition-colors ${
            drawerOpen || isMoreMobileRoute
              ? 'text-[#ddb74b] font-bold bg-[#0f291e]'
              : 'text-[#f8f5ee]/70'
          }`}
        >
          <Menu className="h-4 w-4 shrink-0" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Slide-Over Grouped Navigation Drawer */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 flex justify-end bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Commissioner Directory Drawer"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            id="mobile-nav-drawer"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs h-full bg-[#f8f5ee] text-[#1b2328] border-l-2 border-[#c59b27] shadow-2xl flex flex-col"
          >
            <div className="bg-[#0f291e] text-[#f8f5ee] px-4 py-4 border-b border-[#c59b27] flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b] truncate">
                  {governingName}
                </p>
                <h2 className="font-serif text-lg font-bold">Executive Directory</h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close directory drawer"
                className="rounded-lg border border-[#f8f5ee]/25 p-2 hover:bg-[#1a4331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 bg-[#1b2328] border-b border-[#c59b27]/40 flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setPaletteOpen(true);
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-[#c59b27]/60 bg-[#091b13] px-3 py-2 font-mono text-xs font-bold text-[#ddb74b]"
              >
                <Search className="h-3.5 w-3.5" />
                Quick Jump
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-xs font-bold ${
                  muted
                    ? 'border-[#8b2635]/60 bg-[#2b1418] text-[#f0a3ad]'
                    : 'border-[#c59b27]/40 bg-[#0f291e] text-[#ddb74b]'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {muted ? 'Muted' : 'Audio'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {NAV_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                return (
                  <section key={group.id} aria-label={group.label}>
                    <div className="flex items-center gap-2 px-1 pb-1.5 mb-1 border-b border-[#d5ccba]">
                      <GroupIcon className="h-3.5 w-3.5 text-[#8c6b14]" />
                      <h3 className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#0f291e]">
                        {group.label}
                      </h3>
                    </div>
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const ItemIcon = item.icon;
                        const isActive = route === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleNavigate(item.id)}
                            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors min-h-[48px] ${
                              isActive
                                ? 'bg-[#0f291e] text-[#f8f5ee] border border-[#c59b27]'
                                : 'bg-[#fffcf7] text-[#1b2328] border border-[#e0d8c8] hover:bg-[#e8e1d1]'
                            }`}
                          >
                            <ItemIcon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-[#ddb74b]' : 'text-[#0f291e]'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-serif text-sm font-bold truncate">
                                {item.label}
                              </p>
                              <p
                                className={`text-[10px] truncate ${
                                  isActive ? 'text-[#f8f5ee]/70' : 'text-[#4f5752]'
                                }`}
                              >
                                {item.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Save-Slot Vault Modal */}
      {vaultOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Save-Slot Vault"
          onClick={() => setVaultOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden"
          >
            <div className="bg-[#0f291e] px-5 py-4 border-b border-[#c59b27] flex items-center justify-between text-[#f8f5ee]">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#ddb74b]">
                  LocalStorage &amp; JSON Portability
                </p>
                <h2 className="font-serif text-xl font-bold">Commissioner Save Vault</h2>
              </div>
              <button
                type="button"
                onClick={() => setVaultOpen(false)}
                aria-label="Close save vault"
                className="rounded-lg border border-[#f8f5ee]/25 p-1.5 hover:bg-[#1a4331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-2.5">
                {slots.map((slot) => (
                  <div
                    key={slot.slot}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                      slot.slot === activeSlot
                        ? 'border-[#c59b27] bg-[#f5ebd0]/50'
                        : 'border-[#d5ccba] bg-[#fffcf7]'
                    }`}
                  >
                    <div>
                      <p className="font-serif font-bold text-[#0f291e]">
                        Slot {slot.slot}{' '}
                        {slot.slot === activeSlot && (
                          <span className="font-mono text-[10px] text-[#8c6b14]">(ACTIVE)</span>
                        )}
                      </p>
                      <p className="font-mono text-[11px] text-[#4f5752] tabular-nums">
                        {slot.exists
                          ? `S${slot.seasonYear} W${slot.currentWeek} · ${formatUsdCompact(slot.treasury)} · Trust ${slot.publicTrust}`
                          : 'Empty Slot'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const res = saveToSlot(slot.slot as SaveSlotId);
                          if (res.ok) {
                            playSaveChime();
                            showToast(`Saved to Slot ${slot.slot}.`);
                          } else {
                            showToast(res.error ?? `Failed to save Slot ${slot.slot}.`);
                          }
                          setVaultVersion((v) => v + 1);
                        }}
                        className="rounded-lg bg-[#0f291e] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#ddb74b]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        disabled={!slot.exists}
                        onClick={() => {
                          if (loadFromSlot(slot.slot as SaveSlotId)) {
                            playSaveChime();
                            showToast(`Loaded Slot ${slot.slot}.`);
                            setVaultOpen(false);
                          }
                        }}
                        className="rounded-lg border border-[#c59b27] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#8c6b14] disabled:opacity-40"
                      >
                        Load
                      </button>
                      {slot.exists && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteSlot(slot.slot as SaveSlotId);
                            playUiTap();
                            setVaultVersion((v) => v + 1);
                            showToast(`Cleared Slot ${slot.slot}.`);
                          }}
                          className="rounded-lg border border-[#8b2635]/40 p-1.5 text-[#8b2635] hover:bg-[#f7e4e7]"
                          aria-label={`Delete slot ${slot.slot}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#e0d8c8]">
                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0f291e] px-4 py-2.5 text-xs font-bold text-[#f8f5ee] hover:bg-[#1a4331]"
                >
                  <Download className="h-4 w-4 text-[#c59b27]" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0f291e] px-4 py-2.5 text-xs font-bold text-[#0f291e] hover:bg-[#ede8dc]"
                >
                  <Upload className="h-4 w-4" />
                  Import JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileImport}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  setVaultOpen(false);
                  setShowWizard(true);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#8b2635]/50 px-4 py-2.5 text-xs font-bold text-[#8b2635] hover:bg-[#f7e4e7]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Launch Setup Wizard (New Charter)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cmd/Ctrl+K Command Palette Modal */}
      <CommandPaletteModal
        isOpen={paletteOpen}
        navOptions={commandPaletteOptions}
        onClose={() => setPaletteOpen(false)}
        onNavigate={handlePaletteNavigate}
      />

      {/* Global Active Crisis Modal */}
      <CrisisModal />

      {/* Shell-Level Simulate Entire Season Modal */}
      <SimulateSeasonModal
        open={shellSimModalOpen}
        seasonYear={seasonYear}
        currentWeek={currentWeek}
        onClose={() => setShellSimModalOpen(false)}
        onRunSimulation={simulateFullSeason}
        onJumpToView={(targetTab, entityId) => {
          if (VALID_ROUTES.has(targetTab as AppRoute)) {
            handleNavigate(
              targetTab as AppRoute,
              targetTab === 'RACE_DAY' ? entityId ?? undefined : undefined
            );
          }
        }}
      />

      {/* Transient Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-xl border border-[#c59b27] bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <CommissionerProvider>
    <AppShell />
  </CommissionerProvider>
);

export default App;
