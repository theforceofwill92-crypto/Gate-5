/**
 * Turf & Track Commissioner — Governing Charter Setup Wizard
 * Heritage Turf Club aesthetic: deep hunter green (#0f291e), ivory parchment (#f8f5ee),
 * burnished gold (#c59b27), dark slate telemetry accents.
 */

import React, { useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  HeartPulse,
  Scale,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { Discipline } from '../types/racing';
import { SCENARIO_CATALOG, getScenarioById } from '../engine/scenarioEngine';
import type { ScenarioId } from '../types/scenarios';

export type StartingEra =
  | 'CLASSIC_HERITAGE'
  | 'MODERN_REFORM'
  | 'GLOBAL_SUPER_CIRCUIT';

export type CommissionerArchetype =
  | 'TRADITIONALIST_STEWARD'
  | 'WELFARE_REFORMER'
  | 'HANDLE_MAXIMIZER';

export interface CharterSetupConfig {
  governingBodyName: string;
  enabledDisciplines: Discipline[];
  startingEra: StartingEra;
  archetype: CommissionerArchetype;
  scenarioId: ScenarioId;
}

export interface SetupWizardProps {
  onComplete: (config: CharterSetupConfig) => void;
  defaultGoverningBodyName?: string;
  onCancel?: () => void;
}

interface DisciplineOption {
  id: Discipline;
  label: string;
  shortTag: string;
  description: string;
}

interface EraOption {
  id: StartingEra;
  label: string;
  subtitle: string;
  modifiers: string[];
  startingTreasuryLabel: string;
}

interface ArchetypeOption {
  id: CommissionerArchetype;
  label: string;
  bonusBadge: string;
  description: string;
  statPreview: string;
  icon: 'scale' | 'welfare' | 'handle';
}

const PRESET_NAMES = [
  'International Turf & Track Authority',
  'Royal Jockey & Stewards Board',
  'Continental Racing Commission',
];

const DISCIPLINE_OPTIONS: DisciplineOption[] = [
  {
    id: 'FLAT_DIRT',
    label: 'Flat Dirt',
    shortTag: 'DIRT OVAL',
    description: 'Classic American oval racing anchored by high-handle Triple Crown fixtures.',
  },
  {
    id: 'FLAT_TURF',
    label: 'Flat Turf',
    shortTag: 'TURF COURSE',
    description: 'International grass championships balancing speed, stamina, and going shifts.',
  },
  {
    id: 'STEEPLECHASE',
    label: 'Steeplechase',
    shortTag: 'NATL HUNT',
    description: 'Endurance jumps over birch obstacles requiring strict safety oversight.',
  },
  {
    id: 'HARNESS',
    label: 'Harness',
    shortTag: 'TROT / PACE',
    description: 'Trotters and pacers on limestone miles with gait-break stewards enforcement.',
  },
  {
    id: 'QUARTER_HORSE',
    label: 'Quarter Horse',
    shortTag: 'SPRINT CHUTE',
    description: 'Explosive straightaway dashes decided by gate-break reaction fractions.',
  },
];

const ERA_OPTIONS: EraOption[] = [
  {
    id: 'CLASSIC_HERITAGE',
    label: 'Classic Heritage',
    subtitle: 'Traditional Jockey Club Rulebook',
    modifiers: ['Strict stewardship norms', 'Lower operating overhead', 'Traditional purse splits'],
    startingTreasuryLabel: '$12.0M Reserve',
  },
  {
    id: 'MODERN_REFORM',
    label: 'Modern Broadcast & Welfare Reform',
    subtitle: 'Contemporary Safety & Media Era',
    modifiers: ['Enhanced veterinary mandates', 'Stronger simulcast rights', 'High public scrutiny'],
    startingTreasuryLabel: '$14.5M Reserve',
  },
  {
    id: 'GLOBAL_SUPER_CIRCUIT',
    label: 'Global Super-Circuit',
    subtitle: 'International Flagship Championship',
    modifiers: ['Peak Group I purse pools', 'International TV syndication', 'Premium track upkeep'],
    startingTreasuryLabel: '$18.5M Reserve',
  },
];

const ARCHETYPE_OPTIONS: ArchetypeOption[] = [
  {
    id: 'TRADITIONALIST_STEWARD',
    label: 'Traditionalist Steward',
    bonusBadge: '+15% Public Trust',
    description:
      'Commands deep respect in the stewards’ stand, shielding integrity ratings during close inquiries and protests.',
    statPreview: 'Trust ×1.15 · Integrity Bonus',
    icon: 'scale',
  },
  {
    id: 'WELFARE_REFORMER',
    label: 'Welfare Reformer',
    bonusBadge: '+20% Soundness & Safety',
    description:
      'Prioritizes veterinary diagnostics, cushioned track surfaces, and long-term equine athletic durability.',
    statPreview: 'Welfare ×1.20 · Lower Injury Risk',
    icon: 'welfare',
  },
  {
    id: 'HANDLE_MAXIMIZER',
    label: 'Handle Maximizer',
    bonusBadge: '+20% Pari-Mutuel & Media',
    description:
      'Optimizes broadcast distribution, marquee field scheduling, and international simulcast liquidity.',
    statPreview: 'Revenue ×1.20 · Simulcast Boost',
    icon: 'handle',
  },
];

const STEPS = ['Charter', 'Disciplines', 'Rulebook', 'Mandate', 'Scenario'] as const;

export const SetupWizard: React.FC<SetupWizardProps> = ({
  onComplete,
  defaultGoverningBodyName = 'International Turf & Track Authority',
  onCancel,
}) => {
  const [step, setStep] = useState<number>(0);
  const [governingBodyName, setGoverningBodyName] = useState<string>(defaultGoverningBodyName);
  const [enabledDisciplines, setEnabledDisciplines] = useState<Discipline[]>([
    'FLAT_DIRT',
    'FLAT_TURF',
    'STEEPLECHASE',
    'HARNESS',
    'QUARTER_HORSE',
  ]);
  const [startingEra, setStartingEra] = useState<StartingEra>('MODERN_REFORM');
  const [archetype, setArchetype] = useState<CommissionerArchetype>('TRADITIONALIST_STEWARD');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('SANDBOX_STEWARD');

  const selectedEra = useMemo(
    () => ERA_OPTIONS.find((e) => e.id === startingEra) ?? ERA_OPTIONS[1],
    [startingEra]
  );
  const selectedScenario = useMemo(() => getScenarioById(scenarioId), [scenarioId]);

  const selectedArchetype = useMemo(
    () => ARCHETYPE_OPTIONS.find((a) => a.id === archetype) ?? ARCHETYPE_OPTIONS[0],
    [archetype]
  );

  const toggleDiscipline = (id: Discipline) => {
    setEnabledDisciplines((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== id);
      }
      return [...prev, id];
    });
  };

  const canProceed = step === 0 ? governingBodyName.trim().length >= 3 : enabledDisciplines.length >= 1;

  const handleConfirm = () => {
    onComplete({
      governingBodyName: governingBodyName.trim() || 'International Turf & Track Authority',
      enabledDisciplines,
      startingEra,
      archetype,
      scenarioId,
    });
  };

  const renderArchetypeIcon = (kind: ArchetypeOption['icon'], active: boolean) => {
    const className = `h-5 w-5 ${active ? 'text-[#0f291e]' : 'text-[#c59b27]'}`;
    if (kind === 'scale') return <Scale className={className} />;
    if (kind === 'welfare') return <HeartPulse className={className} />;
    return <TrendingUp className={className} />;
  };

  return (
    <div className="min-h-screen w-full bg-[#0f291e] text-[#f8f5ee] px-4 py-8 sm:py-12 flex items-center justify-center">
      <div className="w-full max-w-4xl">
        {/* Masthead Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#c59b27]/50 bg-[#1a4331]/70 px-3 py-1 mb-3">
              <Shield className="h-3.5 w-3.5 text-[#c59b27]" />
              <span className="font-mono text-[11px] font-semibold tracking-widest uppercase text-[#ddb74b]">
                Founding Charter · Stewards&apos; Stand
              </span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-[#f8f5ee]">
              Turf &amp; Track Commissioner
            </h1>
            <p className="text-sm text-[#f8f5ee]/75 mt-1">
              Establish your governing authority, sanctioned disciplines, rulebook era, and executive mandate.
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="self-start sm:self-auto rounded-lg border border-[#c59b27]/40 px-4 py-2 text-xs font-mono uppercase tracking-wider text-[#f8f5ee]/85 hover:bg-[#1a4331] transition-colors"
            >
              Return to Desk
            </button>
          )}
        </div>

        {/* Progress Stepper */}
        <div className="grid grid-cols-5 gap-2 mb-6">
          {STEPS.map((label, idx) => {
            const isCurrent = idx === step;
            const isDone = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-2 py-2.5 text-xs font-mono uppercase tracking-wider transition-all ${
                  isCurrent
                    ? 'border-[#c59b27] bg-[#c59b27] text-[#0f291e] font-bold shadow-md'
                    : isDone
                      ? 'border-[#c59b27]/60 bg-[#1a4331] text-[#ddb74b] cursor-pointer'
                      : 'border-[#f8f5ee]/15 bg-[#091b13]/60 text-[#f8f5ee]/45 cursor-default'
                }`}
              >
                {isDone ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                )}
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Parchment Card */}
        <div className="rounded-2xl border-2 border-[#c59b27]/70 bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f291e] via-[#c59b27] to-[#0f291e]" />

          <div className="p-6 sm:p-8 min-h-[360px] flex flex-col justify-between">
            {/* Step 0: Governing Body Name */}
            {step === 0 && (
              <div className="space-y-6">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                    Step 01 · Official Registry Seal
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-[#0f291e] mt-1">
                    Name Your Governing Body
                  </h2>
                  <p className="text-sm text-[#4f5752] mt-1">
                    This title appears on race cards, stewards&apos; rulings, simulcast licenses, and seasonal reports.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="governing-body-input"
                    className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#0f291e] mb-2"
                  >
                    Governing Body Name
                  </label>
                  <input
                    id="governing-body-input"
                    type="text"
                    value={governingBodyName}
                    onChange={(e) => setGoverningBodyName(e.target.value)}
                    placeholder="e.g., International Turf & Track Authority"
                    maxLength={72}
                    className="w-full rounded-xl border-2 border-[#d5ccba] bg-[#fffcf7] px-4 py-3 text-base font-medium text-[#0f291e] placeholder-[#707873] focus:border-[#0f291e] focus:outline-none focus:ring-2 focus:ring-[#c59b27]/40"
                  />
                  <div className="mt-2 flex items-center justify-between text-xs text-[#707873]">
                    <span>Minimum 3 characters required</span>
                    <span className="font-mono">{governingBodyName.length}/72</span>
                  </div>
                </div>

                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#8c6b14] mb-2">
                    Suggested Charter Titles
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {PRESET_NAMES.map((preset) => {
                      const active = governingBodyName === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setGoverningBodyName(preset)}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#0f291e] bg-[#0f291e] text-[#f8f5ee]'
                              : 'border-[#d5ccba] bg-[#ede8dc] text-[#0f291e] hover:border-[#c59b27]'
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Step 1: Enabled Disciplines */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                      Step 02 · Sanctioned Divisions
                    </span>
                    <h2 className="font-serif text-2xl font-bold text-[#0f291e] mt-1">
                      Select Active Disciplines
                    </h2>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-lg bg-[#1b2328] px-3 py-1.5 font-mono text-xs text-[#ddb74b]">
                    <Globe className="h-3.5 w-3.5" />
                    <span>{enabledDisciplines.length} / 5 SANCTIONED</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {DISCIPLINE_OPTIONS.map((opt) => {
                    const isSelected = enabledDisciplines.includes(opt.id);
                    const isLockedLast = isSelected && enabledDisciplines.length === 1;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleDiscipline(opt.id)}
                        disabled={isLockedLast}
                        className={`text-left rounded-xl border-2 p-4 transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-[#0f291e] bg-[#0f291e] text-[#f8f5ee] shadow-md'
                            : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e] hover:border-[#c59b27]'
                        } ${isLockedLast ? 'opacity-90 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-[#c59b27] text-[#0f291e]'
                                  : 'bg-[#ede8dc] text-[#8c6b14]'
                              }`}
                            >
                              {opt.shortTag}
                            </span>
                            <span
                              className={`h-5 w-5 rounded-full flex items-center justify-center border ${
                                isSelected
                                  ? 'border-[#c59b27] bg-[#c59b27] text-[#0f291e]'
                                  : 'border-[#d5ccba] bg-transparent'
                              }`}
                            >
                              {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </span>
                          </div>
                          <h3 className="font-serif text-lg font-bold">{opt.label}</h3>
                          <p
                            className={`text-xs mt-1 leading-relaxed ${
                              isSelected ? 'text-[#f8f5ee]/80' : 'text-[#4f5752]'
                            }`}
                          >
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[#707873]">
                  At least one discipline must remain sanctioned. Disabled divisions incur reduced stand-by maintenance.
                </p>
              </div>
            )}

            {/* Step 2: Starting Era / Rulebook */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                    Step 03 · Regulatory Framework
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-[#0f291e] mt-1">
                    Choose Starting Era &amp; Rulebook
                  </h2>
                  <p className="text-sm text-[#4f5752] mt-1">
                    Determines baseline reserves, broadcast rights maturity, and regulatory standards.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {ERA_OPTIONS.map((era) => {
                    const active = startingEra === era.id;
                    return (
                      <button
                        key={era.id}
                        type="button"
                        onClick={() => setStartingEra(era.id)}
                        className={`text-left rounded-xl border-2 p-4 transition-all flex flex-col justify-between ${
                          active
                            ? 'border-[#c59b27] bg-[#1b2328] text-[#f8f5ee] shadow-lg'
                            : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e] hover:border-[#0f291e]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span
                              className={`font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                                active
                                  ? 'bg-[#c59b27] text-[#0f291e]'
                                  : 'bg-[#f5ebd0] text-[#8c6b14]'
                              }`}
                            >
                              {era.startingTreasuryLabel}
                            </span>
                            {active && <Sparkles className="h-4 w-4 text-[#c59b27]" />}
                          </div>
                          <h3 className="font-serif text-lg font-bold leading-snug">{era.label}</h3>
                          <p
                            className={`text-xs mt-0.5 ${
                              active ? 'text-[#ddb74b]' : 'text-[#8c6b14]'
                            }`}
                          >
                            {era.subtitle}
                          </p>
                          <ul className="mt-3 space-y-1.5">
                            {era.modifiers.map((mod) => (
                              <li
                                key={mod}
                                className={`flex items-start gap-1.5 text-xs ${
                                  active ? 'text-[#e6ebf0]/85' : 'text-[#4f5752]'
                                }`}
                              >
                                <Check
                                  className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${
                                    active ? 'text-[#c59b27]' : 'text-[#1e6f4e]'
                                  }`}
                                />
                                <span>{mod}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 3: Commissioner Archetype + Final Charter Summary */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                    Step 04 · Executive Mandate
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-[#0f291e] mt-1">
                    Select Commissioner Archetype
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {ARCHETYPE_OPTIONS.map((arch) => {
                    const active = archetype === arch.id;
                    return (
                      <button
                        key={arch.id}
                        type="button"
                        onClick={() => setArchetype(arch.id)}
                        className={`text-left rounded-xl border-2 p-4 transition-all ${
                          active
                            ? 'border-[#0f291e] bg-[#0f291e] text-[#f8f5ee] shadow-md'
                            : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e] hover:border-[#c59b27]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div
                            className={`h-10 w-10 rounded-lg flex items-center justify-center ${
                              active ? 'bg-[#c59b27]' : 'bg-[#1b2328]'
                            }`}
                          >
                            {renderArchetypeIcon(arch.icon, active)}
                          </div>
                          <span
                            className={`font-mono text-[10px] font-bold px-2 py-1 rounded ${
                              active
                                ? 'bg-[#1a4331] text-[#ddb74b] border border-[#c59b27]/50'
                                : 'bg-[#f5ebd0] text-[#8c6b14]'
                            }`}
                          >
                            {arch.bonusBadge}
                          </span>
                        </div>
                        <h3 className="font-serif text-lg font-bold">{arch.label}</h3>
                        <p
                          className={`text-xs mt-1 leading-relaxed ${
                            active ? 'text-[#f8f5ee]/80' : 'text-[#4f5752]'
                          }`}
                        >
                          {arch.description}
                        </p>
                        <div
                          className={`mt-3 pt-2 border-t font-mono text-[11px] font-semibold ${
                            active
                              ? 'border-[#f8f5ee]/15 text-[#ddb74b]'
                              : 'border-[#ede8dc] text-[#1e6f4e]'
                          }`}
                        >
                          {arch.statPreview}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Charter Seal Summary */}
                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Award className="h-5 w-5 text-[#c59b27] shrink-0" />
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                          Charter Ready to Seal
                        </p>
                        <p className="font-serif text-base font-bold text-[#f8f5ee]">
                          {governingBodyName.trim() || 'International Turf & Track Authority'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                      <span className="rounded bg-[#253036] px-2 py-1 text-[#ddb74b]">
                        {enabledDisciplines.length} Disciplines
                      </span>
                      <span className="rounded bg-[#253036] px-2 py-1 text-[#e6ebf0]">
                        {selectedEra.label}
                      </span>
                      <span className="rounded bg-[#1a4331] px-2 py-1 text-[#7ad9a8]">
                        {selectedArchetype.bonusBadge}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Commissioner Scenario / Challenge Mode */}
            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#8c6b14]">
                    Step 05 · Career Challenge Mandate
                  </span>
                  <h2 className="font-serif text-2xl font-bold text-[#0f291e] mt-1">
                    Choose a Commissioner Scenario
                  </h2>
                  <p className="text-sm text-[#4f5752] mt-1">
                    Select an open-ended charter or a timed challenge mandate with custom starting reserves and tracked objectives.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {SCENARIO_CATALOG.map((sc) => {
                    const active = scenarioId === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setScenarioId(sc.id)}
                        className={`text-left rounded-xl border-2 p-4 transition-all flex flex-col justify-between ${
                          active
                            ? 'border-[#c59b27] bg-[#0f291e] text-[#f8f5ee] shadow-lg'
                            : 'border-[#d5ccba] bg-[#fffcf7] text-[#1c201e] hover:border-[#0f291e]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span
                              className={`font-mono text-[9px] font-bold uppercase px-2 py-0.5 rounded ${
                                active
                                  ? 'bg-[#c59b27] text-[#0f291e]'
                                  : sc.difficulty === 'EXPERT'
                                    ? 'bg-[#f7e4e7] text-[#8b2635]'
                                    : sc.difficulty === 'CHALLENGING'
                                      ? 'bg-[#f5ebd0] text-[#8c6b14]'
                                      : 'bg-[#e4f0e9] text-[#1e6f4e]'
                              }`}
                            >
                              {sc.difficulty} · {sc.targetSeasonEnd ? `By S${sc.targetSeasonEnd}` : 'Open'}
                            </span>
                            {active && <Check className="h-4 w-4 text-[#c59b27]" />}
                          </div>
                          <h3 className="font-serif text-base font-bold">{sc.title}</h3>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              active ? 'text-[#ddb74b]' : 'text-[#8c6b14]'
                            }`}
                          >
                            {sc.subtitle}
                          </p>
                          <p
                            className={`text-xs mt-1.5 leading-relaxed ${
                              active ? 'text-[#f8f5ee]/80' : 'text-[#4f5752]'
                            }`}
                          >
                            {sc.summary}
                          </p>
                        </div>
                        <div
                          className={`mt-3 pt-2 border-t font-mono text-[10px] ${
                            active ? 'border-[#f8f5ee]/15 text-[#7ad9a8]' : 'border-[#ede8dc] text-[#4f5752]'
                          }`}
                        >
                          Start: ${(sc.startingOverrides.treasuryUsd / 1_000_000).toFixed(1)}M · Trust{' '}
                          {sc.startingOverrides.publicTrust} · Welfare {sc.startingOverrides.horseWelfareRating}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-[#36454e] bg-[#1b2328] p-4 text-[#e6ebf0]">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Award className="h-5 w-5 text-[#c59b27] shrink-0" />
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-widest text-[#9aa7b0]">
                          Selected Charter &amp; Scenario
                        </p>
                        <p className="font-serif text-base font-bold text-[#f8f5ee]">
                          {selectedScenario.title} — {selectedScenario.rewardBadge}
                        </p>
                      </div>
                    </div>
                    <span className="rounded bg-[#253036] px-2.5 py-1 font-mono text-[10px] text-[#ddb74b]">
                      {selectedScenario.objectiveLabels.length} Objectives
                    </span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#36454e] flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded border border-[#c59b27]/50 bg-[#0f291e] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#ddb74b]">
                      Unlocked From Week 1
                    </span>
                    <span className="text-[#c9d4dc]">
                      Editable 48-Week Calendar · All 48 World Tracks &amp; Custom Licensing · Sim to Next Crown Race · Sim Entire Season
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="mt-8 pt-5 border-t border-[#e0d8c8] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  step === 0
                    ? 'border-[#e0d8c8] text-[#707873]/50 cursor-not-allowed'
                    : 'border-[#0f291e] text-[#0f291e] hover:bg-[#ede8dc]'
                }`}
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>

              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                  disabled={!canProceed}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm font-bold transition-all shadow-sm ${
                    canProceed
                      ? 'bg-[#0f291e] text-[#f8f5ee] hover:bg-[#1a4331]'
                      : 'bg-[#d5ccba] text-[#707873] cursor-not-allowed'
                  }`}
                >
                  Continue
                  <ChevronRight className="h-4 w-4 text-[#c59b27]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#c59b27] px-6 py-2.5 text-sm font-bold text-[#0f291e] hover:bg-[#ddb74b] transition-colors shadow-md"
                >
                  <Shield className="h-4 w-4" />
                  Ratify Charter &amp; Open Season
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SetupWizard;
