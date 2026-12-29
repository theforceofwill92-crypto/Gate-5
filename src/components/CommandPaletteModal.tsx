/**
 * Turf & Track Commissioner — Cmd/Ctrl + K Quick-Jump Command Palette
 * Searchable Heritage Turf Club overlay jumping directly to any navigation view,
 * active Horse, Racecourse, SyndicateFaction, IntegrityCase, or SummitResolution
 * with live status badges and monospace telemetry ratings or purses.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Landmark,
  MapPin,
  Scale,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsdCompact } from '../engine/economyEngine';
import { RESOLUTION_CATEGORY_LABELS } from '../engine/summitPressEngine';

export interface CommandPaletteNavOption {
  routeId: string;
  label: string;
  groupLabel: string;
  description: string;
}

export interface CommandPaletteModalProps {
  isOpen: boolean;
  navOptions: CommandPaletteNavOption[];
  onClose: () => void;
  onNavigate: (routeId: string) => void;
}

type PaletteEntryKind =
  | 'VIEW'
  | 'HORSE'
  | 'RACECOURSE'
  | 'SYNDICATE'
  | 'INTEGRITY'
  | 'SUMMIT';

interface PaletteEntry {
  id: string;
  kind: PaletteEntryKind;
  title: string;
  subtitle: string;
  badge: string;
  metric: string;
  targetRouteId: string;
  keywords: string;
}

const KIND_STYLE: Record<PaletteEntryKind, string> = {
  VIEW: 'bg-[#0f291e] text-[#ddb74b] border-[#c59b27]/60',
  HORSE: 'bg-[#1e6f4e]/15 text-[#1e6f4e] border-[#1e6f4e]/40',
  RACECOURSE: 'bg-[#1d4e89]/15 text-[#1d4e89] border-[#1d4e89]/40',
  SYNDICATE: 'bg-[#c59b27]/20 text-[#8c6b14] border-[#c59b27]/60',
  INTEGRITY: 'bg-[#8b2635]/15 text-[#8b2635] border-[#8b2635]/40',
  SUMMIT: 'bg-[#253036] text-[#ddb74b] border-[#c59b27]/50',
};

function renderKindIcon(kind: PaletteEntryKind): React.ReactNode {
  switch (kind) {
    case 'VIEW':
      return <Compass className="h-4 w-4 text-[#8c6b14]" />;
    case 'HORSE':
      return <Sparkles className="h-4 w-4 text-[#1e6f4e]" />;
    case 'RACECOURSE':
      return <MapPin className="h-4 w-4 text-[#1d4e89]" />;
    case 'SYNDICATE':
      return <Users className="h-4 w-4 text-[#8c6b14]" />;
    case 'INTEGRITY':
      return <Scale className="h-4 w-4 text-[#8b2635]" />;
    case 'SUMMIT':
      return <Landmark className="h-4 w-4 text-[#0f291e]" />;
  }
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  navOptions,
  onClose,
  onNavigate,
}) => {
  const {
    horses,
    racecourses,
    syndicates,
    integrityCases,
    summitResolutions,
  } = useCommissioner();

  const [query, setQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const allEntries = useMemo<PaletteEntry[]>(() => {
    const viewItems: PaletteEntry[] = navOptions.map((opt) => ({
      id: `view_${opt.routeId}`,
      kind: 'VIEW',
      title: opt.label,
      subtitle: `${opt.groupLabel} · ${opt.description}`,
      badge: 'VIEW',
      metric: opt.groupLabel,
      targetRouteId: opt.routeId,
      keywords: `${opt.label} ${opt.groupLabel} ${opt.description} ${opt.routeId}`.toLowerCase(),
    }));

    const horseItems: PaletteEntry[] = horses
      .filter((h) => !h.isRetired)
      .slice(0, 40)
      .map((h) => {
        const avgRating = Math.round(
          (h.stats.speed + h.stats.stamina + h.stats.acceleration) / 3
        );
        return {
          id: `horse_${h.id}`,
          kind: 'HORSE',
          title: h.name,
          subtitle: `${h.discipline.replace(/_/g, ' ')} · ${h.homeRegion.replace(/_/g, ' ')} · ${h.wins}W/${h.careerStarts}S`,
          badge: `${h.age}YO ${h.sex}`,
          metric: `RTG ${avgRating} · ${formatUsdCompact(h.earnings)}`,
          targetRouteId: 'REGISTRY',
          keywords: `${h.name} ${h.sire} ${h.discipline} ${h.homeRegion} horse`.toLowerCase(),
        };
      });

    const courseItems: PaletteEntry[] = racecourses.map((c) => ({
      id: `course_${c.id}`,
      kind: 'RACECOURSE',
      title: c.name,
      subtitle: `${c.country} · ${c.surface} · ${c.currentGoing}`,
      badge: c.discipline.replace(/_/g, ' '),
      metric: `Purse ${formatUsdCompact(c.pursePool)}`,
      targetRouteId: 'REGISTRY',
      keywords: `${c.name} ${c.country} ${c.surface} ${c.homeRegion} track course`.toLowerCase(),
    }));

    const syndicateItems: PaletteEntry[] = syndicates.map((syn) => ({
      id: `syn_${syn.id}`,
      kind: 'SYNDICATE',
      title: syn.name,
      subtitle: `Agenda: ${syn.agenda.replace(/_/g, ' ')}`,
      badge: syn.satisfaction >= 65 ? 'ALIGNED' : syn.satisfaction >= 45 ? 'WATCH' : 'RESTIVE',
      metric: `SAT ${syn.satisfaction}%`,
      targetRouteId: 'OPERATIONS',
      keywords: `${syn.name} ${syn.agenda} syndicate owner`.toLowerCase(),
    }));

    const integrityItems: PaletteEntry[] = integrityCases.slice(0, 20).map((ic) => ({
      id: `ic_${ic.id}`,
      kind: 'INTEGRITY',
      title: `${ic.chargeType.replace(/_/g, ' ')} (${ic.targetRole})`,
      subtitle: `Case ${ic.id} · Opened W${ic.openedWeek}`,
      badge: ic.status,
      metric: `EVD ${ic.evidenceScore}/100`,
      targetRouteId: 'MEDIA_INTEGRITY',
      keywords: `${ic.chargeType} ${ic.status} ${ic.targetRole} ${ic.id} integrity case`.toLowerCase(),
    }));

    const summitItems: PaletteEntry[] = summitResolutions.slice(0, 12).map((res) => ({
      id: `sum_${res.id}`,
      kind: 'SUMMIT',
      title: res.title,
      subtitle: `${RESOLUTION_CATEGORY_LABELS[res.category]} · S${res.seasonYear}`,
      badge: res.status,
      metric: `REQ ${res.supermajorityRequiredPct}%`,
      targetRouteId: 'SUMMIT_PRESS',
      keywords: `${res.title} ${res.category} ${res.status} summit resolution treaty`.toLowerCase(),
    }));

    return [
      ...viewItems,
      ...summitItems,
      ...integrityItems,
      ...syndicateItems,
      ...courseItems,
      ...horseItems,
    ];
  }, [navOptions, horses, racecourses, syndicates, integrityCases, summitResolutions]);

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return allEntries.slice(0, 22);
    }
    return allEntries
      .filter((entry) => entry.keywords.includes(trimmed))
      .slice(0, 24);
  }, [allEntries, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleSelect = (entry: PaletteEntry) => {
    onNavigate(entry.targetRouteId);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-[10vh] px-4 pb-6"
      role="dialog"
      aria-modal="true"
      aria-label="Quick-Jump Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden flex flex-col max-h-[76vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hunter Green Search Header */}
        <div className="bg-[#0f291e] px-4 py-3.5 border-b border-[#c59b27]/60 flex items-center gap-3">
          <Search className="h-4 w-4 text-[#c59b27] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to view, horse, racecourse, syndicate, integrity case, or summit bill..."
            className="flex-1 bg-transparent text-sm text-[#f8f5ee] placeholder-[#f8f5ee]/50 focus:outline-none font-sans"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg border border-[#f8f5ee]/25 p-1 text-[#f8f5ee]/80 hover:bg-[#1a4331]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results List */}
        <div className="overflow-y-auto divide-y divide-[#e0d8c8] flex-1">
          {filtered.length === 0 ? (
            <div className="p-8 text-center font-mono text-xs text-[#707873]">
              No matching views, horses, tracks, syndicates, cases, or summit bills for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((entry, idx) => {
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(entry)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-[#f5ebd0]/75' : 'hover:bg-[#f5ebd0]/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-8 w-8 rounded-lg border border-[#d5ccba] bg-[#fffcf7] flex items-center justify-center shrink-0">
                      {renderKindIcon(entry.kind)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-serif text-sm font-bold text-[#0f291e] truncate">
                          {entry.title}
                        </p>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold shrink-0 ${KIND_STYLE[entry.kind]}`}
                        >
                          {entry.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4f5752] truncate">
                        {entry.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline rounded bg-[#1b2328] px-2 py-1 font-mono text-[10px] font-bold text-[#ddb74b]">
                      {entry.metric}
                    </span>
                    <ArrowRight
                      className={`h-3.5 w-3.5 ${
                        isSelected ? 'text-[#0f291e]' : 'text-[#9aa7b0]'
                      }`}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Hints */}
        <div className="bg-[#1b2328] text-[#9aa7b0] px-4 py-2 border-t border-[#36454e] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span>
            <kbd className="rounded bg-[#253036] px-1.5 py-0.5 text-[#ddb74b]">↑↓</kbd> Navigate ·{' '}
            <kbd className="rounded bg-[#253036] px-1.5 py-0.5 text-[#ddb74b]">Enter</kbd> Jump ·{' '}
            <kbd className="rounded bg-[#253036] px-1.5 py-0.5 text-[#ddb74b]">Esc</kbd> Close
          </span>
          <span className="text-[#7ad9a8]">{filtered.length} result(s)</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPaletteModal;
