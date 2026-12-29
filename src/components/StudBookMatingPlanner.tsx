/**
 * Turf & Track Commissioner — Interactive Stud Book Mating Planner
 * Lets the Commissioner pair any registered Sire & Dam, inspect live Golden Nick
 * synergies and S–G projected aptitude ranges, and mint a new 2YO prospect.
 */

import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Heart, Sparkles } from 'lucide-react';
import { useCommissioner } from '../context/CommissionerContext';
import { formatUsd, formatUsdCompact } from '../engine/economyEngine';
import {
  previewMatingOutcome,
  type AptitudeRangePreview,
} from '../engine/pedigreeInheritanceEngine';
import {
  formatRaceDistanceLabel,
  type AptitudeGrade,
} from '../types/aptitudesAndTracks';
import type { Horse } from '../types/racing';

const NAME_PREFIXES = [
  'Charter', 'Sovereign', 'Gilded', 'Emerald', 'Velvet', 'Vellum',
  'Wexford', 'Monarch', 'Beacon', 'Thistle', 'Bluegrass', 'Alderney',
];
const NAME_SUFFIXES = [
  'Crown', 'Legacy', 'Stride', 'Compass', 'Banner', 'Verdict',
  'Anthem', 'Oath', 'Ribbon', 'Lance', 'Horizon', 'Spark',
];

function gradePillCls(grade: AptitudeGrade): string {
  if (grade === 'S') return 'bg-[#c59b27] text-[#0f291e]';
  if (grade === 'A') return 'bg-[#1e6f4e] text-[#f8f5ee]';
  if (grade === 'B' || grade === 'C') return 'bg-[#ede8dc] text-[#0f291e]';
  return 'bg-[#f2e2e0] text-[#7a3931]';
}

const RangeRow: React.FC<{ row: AptitudeRangePreview }> = ({ row }) => (
  <tr className="border-b border-[#e8e0cf] last:border-b-0">
    <td className="py-1.5 pr-2 font-mono text-[11px] font-semibold text-[#0f291e]">
      {row.label}
      {row.sharedElite && (
        <span className="ml-1.5 rounded bg-[#c59b27]/25 px-1 py-0.5 text-[9px] font-bold text-[#8c6b14]">
          +1 NICK
        </span>
      )}
    </td>
    <td className="py-1.5 px-2 text-center">
      <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${gradePillCls(row.sireGrade)}`}>
        {row.sireGrade}
      </span>
    </td>
    <td className="py-1.5 px-2 text-center">
      <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${gradePillCls(row.damGrade)}`}>
        {row.damGrade}
      </span>
    </td>
    <td className="py-1.5 pl-2 text-right font-mono text-[10px] font-bold">
      <span className={`inline-block rounded px-1.5 py-0.5 ${gradePillCls(row.minGrade)}`}>
        {row.minGrade}
      </span>
      <span className="mx-1 text-[#707873]">–</span>
      <span className={`inline-block rounded px-1.5 py-0.5 ${gradePillCls(row.maxGrade)}`}>
        {row.maxGrade}
      </span>
    </td>
  </tr>
);

export const StudBookMatingPlanner: React.FC = () => {
  const { horses, tripleCrownLedger, treasury, registerStudMating } = useCommissioner();

  const sires = useMemo(
    () =>
      horses
        .filter((h) => h.sex === 'STALLION' || h.sex === 'COLT')
        .sort((a, b) => (b.isRetired ? 1 : 0) - (a.isRetired ? 1 : 0) || b.earnings - a.earnings),
    [horses]
  );

  const dams = useMemo(
    () =>
      horses
        .filter((h) => h.sex === 'MARE' || h.sex === 'FILLY')
        .sort((a, b) => (b.isRetired ? 1 : 0) - (a.isRetired ? 1 : 0) || b.earnings - a.earnings),
    [horses]
  );

  const [sireId, setSireId] = useState<string>(sires[0]?.id ?? '');
  const [damId, setDamId] = useState<string>(dams[0]?.id ?? '');
  const [foalName, setFoalName] = useState<string>('Gilded Compass');
  const [sex, setSex] = useState<'COLT' | 'FILLY'>('COLT');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const selectedSire: Horse | null = sires.find((h) => h.id === sireId) ?? sires[0] ?? null;
  const selectedDam: Horse | null = dams.find((h) => h.id === damId) ?? dams[0] ?? null;

  const tcNames = useMemo(
    () => new Set(tripleCrownLedger.map((e) => e.horseName)),
    [tripleCrownLedger]
  );

  const preview = useMemo(() => {
    if (!selectedSire || !selectedDam) return null;
    const tcBonus = tcNames.has(selectedSire.name) || tcNames.has(selectedDam.name);
    return previewMatingOutcome(selectedSire, selectedDam, tcBonus);
  }, [selectedSire, selectedDam, tcNames]);

  const recentHomebreds = useMemo(
    () => horses.filter((h) => Boolean(h.nickRating && h.inheritanceSummary)).slice(0, 6),
    [horses]
  );

  const handleRandomName = () => {
    const p = NAME_PREFIXES[Math.floor(Math.random() * NAME_PREFIXES.length)];
    const s = NAME_SUFFIXES[Math.floor(Math.random() * NAME_SUFFIXES.length)];
    setFoalName(`${p} ${s}`);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSire || !selectedDam) return;
    const res = registerStudMating({
      sireId: selectedSire.id,
      damId: selectedDam.id,
      foalName,
      sex,
    });
    if (!res.ok) {
      setNotice({ kind: 'err', text: res.error ?? 'Could not register mating.' });
      return;
    }
    setNotice({
      kind: 'ok',
      text: `Registered 2YO ${res.horse?.sex} "${res.horse?.name}" (${res.horse?.nickRating?.replace('_', ' ')} · ${res.horse?.inheritanceSummary}).`,
    });
    handleRandomName();
  };

  return (
    <section className="space-y-5">
      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium flex items-center gap-2 ${
            notice.kind === 'err'
              ? 'border-[#8b2635] bg-[#f7e4e7] text-[#8b2635]'
              : 'border-[#1e6f4e] bg-[#e4f0e9] text-[#0f291e]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Selector Form */}
        <form
          onSubmit={handleRegister}
          className="lg:col-span-5 rounded-2xl border-2 border-[#c59b27] bg-[#f8f5ee] overflow-hidden shadow-sm"
        >
          <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-3.5 border-b border-[#c59b27]/60">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddb74b]">
              Interactive Stud Book
            </p>
            <h2 className="font-serif text-xl font-bold flex items-center gap-2 mt-0.5">
              <Heart className="h-5 w-5 text-[#c59b27]" />
              Mating Planner
            </h2>
          </div>

          <div className="p-5 space-y-4">
            <label className="block">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#707873]">
                Sire (Stallion / Colt)
              </span>
              <select
                value={selectedSire?.id ?? ''}
                onChange={(e) => {
                  setSireId(e.target.value);
                  setNotice(null);
                }}
                className="mt-1 w-full rounded-xl border border-[#c9bfa7] bg-white px-3 py-2 text-sm font-serif text-[#0f291e]"
              >
                {sires.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.discipline.replace('_', ' ')} · {s.isRetired ? 'Stud' : 'Active'} ·{' '}
                    {formatUsdCompact(s.studFee || 25_000)})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#707873]">
                Dam (Mare / Filly)
              </span>
              <select
                value={selectedDam?.id ?? ''}
                onChange={(e) => {
                  setDamId(e.target.value);
                  setNotice(null);
                }}
                className="mt-1 w-full rounded-xl border border-[#c9bfa7] bg-white px-3 py-2 text-sm font-serif text-[#0f291e]"
              >
                {dams.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.discipline.replace('_', ' ')} · {d.isRetired ? 'Broodmare' : 'Active'})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block sm:col-span-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#707873]">
                  Foal Name
                </span>
                <div className="mt-1 flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={foalName}
                    onChange={(e) => setFoalName(e.target.value)}
                    className="w-full rounded-xl border border-[#c9bfa7] bg-white px-3 py-2 text-sm font-serif text-[#0f291e]"
                  />
                  <button
                    type="button"
                    onClick={handleRandomName}
                    className="rounded-xl border border-[#c59b27] bg-[#f5ebd0] px-2.5 font-mono text-[10px] font-bold text-[#0f291e] hover:bg-[#e8d5a2]"
                    title="Random Name"
                  >
                    Dice
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#707873]">
                  Sex
                </span>
                <select
                  value={sex}
                  onChange={(e) => setSex(e.target.value as 'COLT' | 'FILLY')}
                  className="mt-1 w-full rounded-xl border border-[#c9bfa7] bg-white px-3 py-2 font-mono text-xs text-[#0f291e]"
                >
                  <option value="COLT">Colt</option>
                  <option value="FILLY">Filly</option>
                </select>
              </label>
            </div>

            {preview && (
              <div className="rounded-xl border border-[#36454e] bg-[#1b2328] px-4 py-3 flex items-center justify-between font-mono text-xs text-[#f8f5ee]">
                <div>
                  <span className="text-[10px] text-[#9aa7b0] uppercase block">Stud Fee</span>
                  <span className="font-bold text-[#ddb74b]">
                    {formatUsd(preview.registrationFeeUsd)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[#9aa7b0] uppercase block">Treasury</span>
                  <span className="font-bold text-emerald-300">
                    {formatUsdCompact(treasury)}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedSire || !selectedDam}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f291e] border border-[#c59b27] px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#ddb74b] hover:bg-[#1a4331] disabled:opacity-50 transition shadow"
            >
              <Sparkles className="h-4 w-4" />
              Register Mating &amp; Mint 2YO Prospect
            </button>
          </div>
        </form>

        {/* Live Nick Preview Panel */}
        <div className="lg:col-span-7 space-y-4">
          {preview && selectedSire && selectedDam ? (
            <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#707873]">
                    Live Cross Projection
                  </p>
                  <h3 className="font-serif text-xl font-bold text-[#0f291e]">
                    {selectedSire.name} × {selectedDam.name}
                  </h3>
                  <p className="font-mono text-xs text-[#8c6b14] mt-0.5">
                    {preview.projectedSummary} · Opt{' '}
                    {formatRaceDistanceLabel(preview.optimalDistanceFurlongs, selectedSire.discipline)}
                  </p>
                </div>

                <span
                  className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                    preview.nickRating === 'GOLD_NICK'
                      ? 'bg-[#c59b27] text-[#0f291e] border-[#ddb74b]'
                      : preview.nickRating === 'SOLID_CROSS'
                        ? 'bg-[#1e6f4e] text-[#f8f5ee] border-[#1e6f4e]'
                        : 'bg-[#ede8dc] text-[#4f5752] border-[#c9bfa7]'
                  }`}
                >
                  {preview.nickRating.replace('_', ' ')}
                </span>
              </div>

              {preview.sharedEliteHighlights.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {preview.sharedEliteHighlights.map((hl) => (
                    <span
                      key={hl}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c59b27] bg-[#f5ebd0] px-2.5 py-1 font-mono text-[10px] font-bold text-[#5e460d]"
                    >
                      <Award className="h-3 w-3" />
                      {hl}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 font-mono text-xs">
                <div className="rounded-xl border border-[#e0d8c8] bg-white p-3">
                  <span className="text-[10px] uppercase text-[#707873]">Expected Speed Band</span>
                  <p className="text-base font-bold text-[#0f291e] mt-0.5 tabular-nums">
                    {preview.projectedStatBand.minSpeed}–{preview.projectedStatBand.maxSpeed}
                  </p>
                </div>
                <div className="rounded-xl border border-[#e0d8c8] bg-white p-3">
                  <span className="text-[10px] uppercase text-[#707873]">Expected Stamina Band</span>
                  <p className="text-base font-bold text-[#0f291e] mt-0.5 tabular-nums">
                    {preview.projectedStatBand.minStamina}–{preview.projectedStatBand.maxStamina}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#e0d8c8] bg-white p-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mb-1.5">
                    Surface &amp; Distance Grades
                  </p>
                  <table className="w-full">
                    <thead>
                      <tr className="font-mono text-[9px] uppercase text-[#707873] border-b border-[#d5ccba]">
                        <th className="py-1 text-left">Trait</th>
                        <th className="py-1 text-center">Sire</th>
                        <th className="py-1 text-center">Dam</th>
                        <th className="py-1 text-right">Foal Range</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.surfaceRows.map((row) => (
                        <RangeRow key={row.key} row={row} />
                      ))}
                      {preview.distanceRows.map((row) => (
                        <RangeRow key={row.key} row={row} />
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl border border-[#e0d8c8] bg-white p-3">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#8c6b14] mb-1.5">
                    Running Style Grades
                  </p>
                  <table className="w-full">
                    <thead>
                      <tr className="font-mono text-[9px] uppercase text-[#707873] border-b border-[#d5ccba]">
                        <th className="py-1 text-left">Style</th>
                        <th className="py-1 text-center">Sire</th>
                        <th className="py-1 text-center">Dam</th>
                        <th className="py-1 text-right">Foal Range</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.styleRows.map((row) => (
                        <RangeRow key={row.key} row={row} />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] p-8 text-center text-sm text-[#707873]">
              Select both a sire and a dam to preview aptitude inheritance.
            </div>
          )}

          {/* Recent Nicked Homebreds */}
          {recentHomebreds.length > 0 && (
            <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#f8f5ee] p-4 space-y-2.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b]">
                Recent Pedigree-Tagged Prospects ({recentHomebreds.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {recentHomebreds.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-[#36454e] bg-[#12181c] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-serif text-sm font-bold text-[#f8f5ee] truncate">
                        {h.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#9aa7b0] truncate">
                        {h.inheritanceSummary}
                      </p>
                    </div>
                    {h.nickRating && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold shrink-0 ${
                          h.nickRating === 'GOLD_NICK'
                            ? 'bg-[#c59b27] text-[#0f291e]'
                            : h.nickRating === 'SOLID_CROSS'
                              ? 'bg-[#1e6f4e] text-[#f8f5ee]'
                              : 'bg-[#36454e] text-[#cbd5e1]'
                        }`}
                      >
                        {h.nickRating === 'GOLD_NICK' ? 'GOLD' : h.nickRating === 'SOLID_CROSS' ? 'SOLID' : 'OUT'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default StudBookMatingPlanner;
