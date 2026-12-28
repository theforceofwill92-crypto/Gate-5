/**
 * Turf & Track Commissioner — Root Application Shell
 * Combines SetupWizard, DashboardView, RaceDayView, CalendarView, RegistryView,
 * LegacyArchive, and CrisisModal inside a responsive Heritage Turf Club navigation
 * shell with multi-slot LocalStorage save management, JSON export/import, and
 * synthesized Web Audio cues.
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  Compass,
  Crown,
  Download,
  Flag,
  Gavel,
  Globe,
  GraduationCap,
  Heart,
  LayoutDashboard,
  RotateCcw,
  Save,
  Scale,
  Shield,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CommissionerProvider,
  useCommissioner,
  type SaveSlotId,
} from './context/CommissionerContext';
import { formatUsdCompact } from './engine/economyEngine';
import { AcademyAndCapitalView } from './components/AcademyAndCapitalView';
import { AftercareAndAlmanacView } from './components/AftercareAndAlmanacView';
import { AuctionAndPromoterView } from './components/AuctionAndPromoterView';
import { BroadcastIntegrityView } from './components/BroadcastIntegrityView';
import { CalendarView } from './components/CalendarView';
import { CrisisModal } from './components/CrisisModal';
import { DashboardView } from './components/DashboardView';
import { LegacyArchive } from './components/LegacyArchive';
import { OperationsView } from './components/OperationsView';
import { PrepAndAgentsView } from './components/PrepAndAgentsView';
import { RaceDayView } from './components/RaceDayView';
import { RegistryView } from './components/RegistryView';
import { RulebookReportView } from './components/RulebookReportView';
import { SetupWizard, type CharterSetupConfig } from './components/SetupWizard';

type AppRoute =
  | 'DASHBOARD'
  | 'RACE_DAY'
  | 'PREP_AGENTS'
  | 'SALES_MATCH'
  | 'ACADEMY_WORKS'
  | 'AFTERCARE_ALMANAC'
  | 'OPERATIONS'
  | 'MEDIA_INTEGRITY'
  | 'CALENDAR'
  | 'REGISTRY'
  | 'ARCHIVE'
  | 'GOVERNANCE';

const CHARTER_META_KEY = 'ttc_charter_meta_v1';

interface CharterMeta {
  governingBodyName: string;
  archetype: CharterSetupConfig['archetype'];
  startingEra: CharterSetupConfig['startingEra'];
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

/** Synthesizes delicate Heritage brass/chime UI cues via Web Audio API with zero asset downloads. */
function playTurfCue(enabled: boolean, kind: 'tap' | 'save' | 'gavel'): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;

    if (kind === 'save') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'gavel') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(196, now);
      osc.frequency.exponentialRampToValueAtTime(98, now + 0.12);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.18);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  } catch {
    // Gracefully skip if browser autoplay policy blocks audio.
  }
}

const NAV_ITEMS: { id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'DASHBOARD', label: 'Desk', icon: LayoutDashboard },
  { id: 'RACE_DAY', label: 'Race Day', icon: Flag },
  { id: 'PREP_AGENTS', label: 'Prep', icon: Compass },
  { id: 'SALES_MATCH', label: 'Sales', icon: Gavel },
  { id: 'ACADEMY_WORKS', label: 'Academy', icon: GraduationCap },
  { id: 'AFTERCARE_ALMANAC', label: 'Almanac', icon: Heart },
  { id: 'OPERATIONS', label: 'Ops', icon: Globe },
  { id: 'MEDIA_INTEGRITY', label: 'Media', icon: Scale },
  { id: 'CALENDAR', label: 'Calendar', icon: Calendar },
  { id: 'REGISTRY', label: 'Registry', icon: BookOpen },
  { id: 'ARCHIVE', label: 'Legacy', icon: Crown },
  { id: 'GOVERNANCE', label: 'Gov', icon: ClipboardCheck },
];

const AppShell: React.FC = () => {
  const {
    seasonYear,
    currentWeek,
    activeSlot,
    saveToSlot,
    loadFromSlot,
    deleteSlot,
    listSaveSlots,
    exportSaveJson,
    importSaveJson,
    resetNewSeason,
    toggleDiscipline,
    activeDisciplines,
    pushNewsItem,
  } = useCommissioner();

  const [charterMeta, setCharterMeta] = useState<CharterMeta | null>(() => readCharterMeta());
  const [showWizard, setShowWizard] = useState<boolean>(false);
  const [route, setRoute] = useState<AppRoute>('DASHBOARD');
  const [focusedRaceId, setFocusedRaceId] = useState<string | null>(null);
  const [vaultOpen, setVaultOpen] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const handleNavigate = (nextRoute: AppRoute, raceId?: string) => {
    playTurfCue(soundEnabled, 'tap');
    if (raceId) setFocusedRaceId(raceId);
    setRoute(nextRoute);
  };

  const handleCompleteSetup = (config: CharterSetupConfig) => {
    const meta: CharterMeta = {
      governingBodyName: config.governingBodyName,
      archetype: config.archetype,
      startingEra: config.startingEra,
      initialized: true,
    };
    writeCharterMeta(meta);
    setCharterMeta(meta);
    setShowWizard(false);

    // Sync enabled disciplines into CommissionerContext.
    resetNewSeason();
    const desired = new Set(config.enabledDisciplines);
    for (const d of [...activeDisciplines]) {
      if (!desired.has(d)) toggleDiscipline(d);
    }
    pushNewsItem({
      category: 'HERITAGE',
      headline: `${config.governingBodyName} Ratified`,
      body: `Era: ${config.startingEra} · Mandate: ${config.archetype} · ${config.enabledDisciplines.length} sanctioned disciplines.`,
    });
    playTurfCue(soundEnabled, 'gavel');
    showToast(`Charter ratified: ${config.governingBodyName}`);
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
    playTurfCue(soundEnabled, 'save');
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
        playTurfCue(soundEnabled, 'save');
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

  return (
    <div className="min-h-screen bg-[#ede8dc] flex flex-col">
      {/* Persistent Top Heritage Navigation Bar */}
      <nav className="sticky top-0 z-40 bg-[#091b13] text-[#f8f5ee] border-b border-[#c59b27]/60 shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNavigate('DASHBOARD')}
            className="flex items-center gap-2 shrink-0 text-left"
          >
            <div className="h-8 w-8 rounded-lg border border-[#c59b27] bg-[#0f291e] flex items-center justify-center">
              <Shield className="h-4 w-4 text-[#c59b27]" />
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="font-serif text-sm font-bold text-[#f8f5ee]">Turf &amp; Track</p>
              <p className="font-mono text-[9px] text-[#ddb74b] uppercase">
                S{seasonYear} · W{currentWeek}
              </p>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <div className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-mono text-xs font-bold transition-colors ${
                    active
                      ? 'bg-[#c59b27] text-[#0f291e]'
                      : 'text-[#f8f5ee]/80 hover:bg-[#1a4331] hover:text-[#f8f5ee]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label="Toggle audio cues"
              className="rounded-lg border border-[#f8f5ee]/20 p-2 text-[#ddb74b] hover:bg-[#1a4331]"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c59b27]/70 bg-[#0f291e] px-3 py-1.5 font-mono text-[11px] font-bold text-[#ddb74b] hover:bg-[#1a4331]"
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Slot {activeSlot}</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 pb-16 md:pb-0">
        {route === 'DASHBOARD' && (
          <DashboardView
            governingBodyName={governingName}
            onNavigateToRace={(raceId) => handleNavigate('RACE_DAY', raceId)}
            onOpenInquiries={() => handleNavigate('RACE_DAY')}
            onOpenCourses={() => handleNavigate('REGISTRY')}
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
        {route === 'MEDIA_INTEGRITY' && <BroadcastIntegrityView />}
        {route === 'CALENDAR' && (
          <CalendarView onSelectRace={(raceId) => handleNavigate('RACE_DAY', raceId)} />
        )}
        {route === 'REGISTRY' && <RegistryView />}
        {route === 'ARCHIVE' && <LegacyArchive />}
        {route === 'GOVERNANCE' && <RulebookReportView />}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#091b13] border-t border-[#c59b27]/60 flex items-center justify-between overflow-x-auto py-1.5 px-1 gap-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 text-[10px] font-mono shrink-0 whitespace-nowrap ${
                active ? 'text-[#c59b27] font-bold' : 'text-[#f8f5ee]/65'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Save-Slot Vault Modal */}
      {vaultOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Save-Slot Vault"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden">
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
                      <p className="font-mono text-[11px] text-[#4f5752]">
                        {slot.exists
                          ? `S${slot.seasonYear} W${slot.currentWeek} · ${formatUsdCompact(slot.treasury)} · Trust ${slot.publicTrust}`
                          : 'Empty Slot'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          saveToSlot(slot.slot as SaveSlotId);
                          playTurfCue(soundEnabled, 'save');
                          showToast(`Saved to Slot ${slot.slot}.`);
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
                            playTurfCue(soundEnabled, 'save');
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

      {/* Global Active Crisis Modal */}
      <CrisisModal />

      {/* Transient Status Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-xl border border-[#c59b27] bg-[#0f291e] px-4 py-2.5 font-mono text-xs font-bold text-[#ddb74b] shadow-xl">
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
