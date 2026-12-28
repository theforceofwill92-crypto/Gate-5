/**
 * Turf & Track Commissioner — Interactive Crisis Decision Modal
 * Heritage Turf Club regulatory modal rendering any CommissionerCrisis with
 * 3 actionable choices displaying exact treasury, publicTrust, and welfare trade-offs.
 */

import React from 'react';
import {
  AlertTriangle,
  CloudRain,
  Coins,
  HeartPulse,
  Shield,
  X,
} from 'lucide-react';
import {
  useCommissioner,
  type CommissionerCrisis,
  type CrisisChoice,
} from '../context/CommissionerContext';
import { formatUsdCompact } from '../engine/economyEngine';

export interface CrisisModalProps {
  /** Optional explicit crisis; defaults to activeCrisis from CommissionerContext. */
  crisis?: CommissionerCrisis | null;
  onSelectChoice?: (choiceId: string) => void;
  onDismiss?: () => void;
}

const SEVERITY_BADGE: Record<CommissionerCrisis['severity'], string> = {
  MODERATE: 'bg-[#f5ebd0] text-[#8c6b14] border border-[#c59b27]',
  HIGH: 'bg-[#f2e6da] text-[#7d5332] border border-[#9c4a22]',
  CRITICAL: 'bg-[#8b2635] text-white border border-[#8b2635]',
};

const CategoryIcon: React.FC<{ category: CommissionerCrisis['category'] }> = ({ category }) => {
  const cls = 'h-5 w-5 text-[#c59b27]';
  switch (category) {
    case 'WEATHER':
      return <CloudRain className={cls} />;
    case 'WELFARE':
      return <HeartPulse className={cls} />;
    case 'FINANCE':
      return <Coins className={cls} />;
    default:
      return <Shield className={cls} />;
  }
};

function deltaChipClass(val: number): string {
  if (val > 0) return 'bg-[#e4f0e9] text-[#1e6f4e] border border-[#1e6f4e]/30';
  if (val < 0) return 'bg-[#f7e4e7] text-[#8b2635] border border-[#8b2635]/30';
  return 'bg-[#ede8dc] text-[#4f5752] border border-[#d5ccba]';
}

export const CrisisModal: React.FC<CrisisModalProps> = ({
  crisis: crisisProp,
  onSelectChoice,
  onDismiss,
}) => {
  const { activeCrisis, resolveCrisis, treasury, publicTrust, horseWelfareRating } =
    useCommissioner();

  const crisis = crisisProp !== undefined ? crisisProp : activeCrisis;
  if (!crisis) return null;

  const handleChoose = (choice: CrisisChoice) => {
    if (onSelectChoice) {
      onSelectChoice(choice.id);
    } else {
      resolveCrisis(choice.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crisis-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] text-[#1c201e] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Deep Hunter Green Header */}
        <div className="bg-[#0f291e] text-[#f8f5ee] px-6 py-4 border-b border-[#c59b27] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#c59b27] bg-[#1a4331] flex items-center justify-center shrink-0 mt-0.5">
              <CategoryIcon category={crisis.category} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded ${SEVERITY_BADGE[crisis.severity]}`}>
                  {crisis.severity} · {crisis.category}
                </span>
                <span className="font-mono text-[10px] text-[#ddb74b]">
                  Week {crisis.weekTriggered}
                </span>
              </div>
              <h2 id="crisis-modal-title" className="font-serif text-xl sm:text-2xl font-bold leading-snug">
                {crisis.title}
              </h2>
            </div>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close crisis briefing"
              className="rounded-lg border border-[#f8f5ee]/25 p-1.5 text-[#f8f5ee]/80 hover:bg-[#1a4331]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#8b2635] shrink-0 mt-0.5" />
            <p className="text-sm text-[#1c201e] leading-relaxed">{crisis.description}</p>
          </div>

          {/* Current League Snapshot */}
          <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#1b2328] px-4 py-3 font-mono text-xs text-[#e6ebf0]">
            <div>
              <p className="text-[9px] text-[#9aa7b0] uppercase">Treasury</p>
              <p className="font-bold text-[#ddb74b]">{formatUsdCompact(treasury)}</p>
            </div>
            <div>
              <p className="text-[9px] text-[#9aa7b0] uppercase">Public Trust</p>
              <p className="font-bold text-[#f8f5ee]">{publicTrust} / 100</p>
            </div>
            <div>
              <p className="text-[9px] text-[#9aa7b0] uppercase">Horse Welfare</p>
              <p className="font-bold text-[#7ad9a8]">{horseWelfareRating} / 100</p>
            </div>
          </div>

          {/* 3 Commissioner Choices */}
          <div className="space-y-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14]">
              Select Commissioner Ruling ({crisis.choices.length} Options)
            </p>
            {crisis.choices.map((choice, idx) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChoose(choice)}
                className="w-full text-left rounded-xl border-2 border-[#d5ccba] bg-[#fffcf7] p-4 hover:border-[#0f291e] hover:bg-[#f5ebd0]/35 transition-all group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-[#8c6b14] uppercase">
                      Directive 0{idx + 1}
                    </span>
                    <h3 className="font-serif text-base font-bold text-[#0f291e] group-hover:text-[#091b13]">
                      {choice.label}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-[#4f5752] mt-1">{choice.description}</p>
                <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] font-bold">
                  <span className={`rounded px-2 py-0.5 ${deltaChipClass(choice.treasuryDelta)}`}>
                    Treasury {choice.treasuryDelta >= 0 ? '+' : ''}
                    {formatUsdCompact(choice.treasuryDelta)}
                  </span>
                  <span className={`rounded px-2 py-0.5 ${deltaChipClass(choice.publicTrustDelta)}`}>
                    Trust {choice.publicTrustDelta >= 0 ? '+' : ''}
                    {choice.publicTrustDelta}
                  </span>
                  <span className={`rounded px-2 py-0.5 ${deltaChipClass(choice.welfareDelta)}`}>
                    Welfare {choice.welfareDelta >= 0 ? '+' : ''}
                    {choice.welfareDelta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CrisisModal;
