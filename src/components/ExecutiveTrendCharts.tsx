/**
 * Turf & Track Commissioner — Executive Trend Charts (Recharts)
 * Multi-panel responsive executive telemetry grid featuring:
 *   1. Treasury & Net Reserve (AreaChart)
 *   2. Wagering Handle Mix — Pari-Mutuel vs Fixed-Odds (ComposedChart / stacked Bar)
 *   3. Public Trust, Equine Welfare & Board Confidence (LineChart with 70 threshold & toggles)
 * Supports 8W / 24W / Season / All timeframe filters and Heritage Turf Club styling.
 */

import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Coins, Layers, ShieldCheck } from 'lucide-react';
import type { WeeklyExecutiveSnapshot } from '../types/executiveInbox';

export type TrendTimeframeKey = '8W' | '24W' | 'SEASON' | 'ALL';

export interface ExecutiveTrendChartsProps {
  history: WeeklyExecutiveSnapshot[];
  currentSeasonYear: number;
}

type HealthSeriesKey = 'publicTrust' | 'horseWelfareRating' | 'boardConfidence';

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadEntry[];
  mode: 'currency' | 'mix' | 'score';
}

function formatUsdShort(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${Math.round(abs / 1_000)}K`;
  return `${sign}$${Math.round(abs)}`;
}

const SERIES_LABELS: Record<string, string> = {
  treasuryUsd: 'Treasury Balance',
  pariMutuelHandleUsd: 'Pari-Mutuel Handle',
  fixedOddsTurnoverUsd: 'Fixed-Odds Turnover',
  totalHandleUsd: 'Combined Handle',
  publicTrust: 'Public Trust',
  horseWelfareRating: 'Equine Welfare',
  boardConfidence: 'Board Confidence',
};

const ExecutiveChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  label,
  payload,
  mode,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl border border-[#c59b27] bg-[#0f291e] px-3.5 py-2.5 text-[#f8f5ee] shadow-xl">
      <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b] border-b border-[#2c5340] pb-1 mb-1.5">
        {label}
      </p>
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const numericVal = Number(entry.value ?? 0);
          const keyStr = String(entry.dataKey ?? entry.name ?? idx);
          const displayLabel = SERIES_LABELS[keyStr] ?? entry.name ?? keyStr;
          const formattedValue =
            mode === 'score' ? `${Math.round(numericVal)}/100` : formatUsdShort(numericVal);
          return (
            <div
              key={`${keyStr}-${idx}`}
              className="flex items-center justify-between gap-4 font-mono text-xs tabular-nums"
            >
              <span className="inline-flex items-center gap-1.5 text-[#e2dbcd]">
                <span
                  className="inline-block h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color ?? '#c59b27' }}
                />
                {displayLabel}
              </span>
              <span className="font-bold text-[#f8f5ee]">{formattedValue}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const TIMEFRAMES: { key: TrendTimeframeKey; label: string }[] = [
  { key: '8W', label: '8W' },
  { key: '24W', label: '24W' },
  { key: 'SEASON', label: 'Season' },
  { key: 'ALL', label: 'All' },
];

export const ExecutiveTrendCharts: React.FC<ExecutiveTrendChartsProps> = ({
  history,
  currentSeasonYear,
}) => {
  const [timeframe, setTimeframe] = useState<TrendTimeframeKey>('24W');
  const [visibleHealthSeries, setVisibleHealthSeries] = useState<
    Record<HealthSeriesKey, boolean>
  >({
    publicTrust: true,
    horseWelfareRating: true,
    boardConfidence: true,
  });

  const sortedHistory = useMemo(() => {
    return [...history].sort((a, b) => a.seasonYear - b.seasonYear || a.week - b.week);
  }, [history]);

  const filteredData = useMemo(() => {
    let slice = sortedHistory;
    if (timeframe === '8W') {
      slice = sortedHistory.slice(-8);
    } else if (timeframe === '24W') {
      slice = sortedHistory.slice(-24);
    } else if (timeframe === 'SEASON') {
      const seasonRows = sortedHistory.filter((row) => row.seasonYear === currentSeasonYear);
      slice = seasonRows.length > 0 ? seasonRows : sortedHistory.slice(-48);
    }
    return slice.map((row) => ({
      ...row,
      totalHandleUsd: Math.max(0, row.pariMutuelHandleUsd + row.fixedOddsTurnoverUsd),
    }));
  }, [sortedHistory, timeframe, currentSeasonYear]);

  const latest = filteredData[filteredData.length - 1] ?? null;
  const earliest = filteredData[0] ?? null;

  const treasuryDelta =
    latest && earliest ? latest.treasuryUsd - earliest.treasuryUsd : 0;
  const avgTotalHandle =
    filteredData.length > 0
      ? filteredData.reduce((sum, r) => sum + r.totalHandleUsd, 0) / filteredData.length
      : 0;
  const avgBoardConf =
    filteredData.length > 0
      ? Math.round(
          filteredData.reduce((sum, r) => sum + r.boardConfidence, 0) / filteredData.length
        )
      : 0;

  const toggleSeries = (key: HealthSeriesKey) => {
    setVisibleHealthSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.publicTrust && !next.horseWelfareRating && !next.boardConfidence) {
        return prev;
      }
      return next;
    });
  };

  return (
    <section
      className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] shadow-sm overflow-hidden"
      aria-label="Executive Trend Telemetry Charts"
    >
      {/* Header */}
      <div className="bg-[#0f291e] text-[#f8f5ee] px-5 py-4 border-b border-[#c59b27] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-[#1a4331] border border-[#c59b27] flex items-center justify-center shrink-0">
            <Activity className="h-4.5 w-4.5 text-[#c59b27]" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold tracking-tight">
              Executive Telemetry Trends
            </h2>
            <p className="text-xs text-[#d6cec0] mt-0.5">
              Rolling weekly treasury balance, wagering handle mix &amp; institutional confidence ({sortedHistory.length} week{sortedHistory.length === 1 ? '' : 's'} logged).
            </p>
          </div>
        </div>

        {/* Timeframe Selector */}
        <div
          className="inline-flex items-center rounded-xl bg-[#163628] border border-[#2d5743] p-1 self-start sm:self-auto"
          role="group"
          aria-label="Chart timeframe filter"
        >
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf.key;
            return (
              <button
                key={tf.key}
                type="button"
                onClick={() => setTimeframe(tf.key)}
                className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors ${
                  active
                    ? 'bg-[#c59b27] text-[#0f291e]'
                    : 'text-[#d6cec0] hover:text-[#f8f5ee]'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Panel 1: Treasury & Net Reserve */}
        <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14] inline-flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5" />
                Treasury &amp; Net Reserve
              </p>
              <p className="font-mono text-lg font-bold text-[#0f291e] tabular-nums mt-0.5">
                {latest ? formatUsdShort(latest.treasuryUsd) : '$0'}
              </p>
            </div>
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                treasuryDelta >= 0
                  ? 'bg-[#e4f0e9] text-[#1e6f4e]'
                  : 'bg-[#f7e4e7] text-[#8b2635]'
              }`}
            >
              {treasuryDelta >= 0 ? '+' : ''}
              {formatUsdShort(treasuryDelta)} window
            </span>
          </div>

          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={filteredData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="ttcTreasuryGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#c59b27" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#c59b27" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2dacb" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#575f5a', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: '#d5ccba' }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tickFormatter={formatUsdShort}
                  tick={{ fill: '#575f5a', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip content={<ExecutiveChartTooltip mode="currency" />} />
                <Area
                  type="monotone"
                  dataKey="treasuryUsd"
                  name="Treasury Balance"
                  stroke="#c59b27"
                  strokeWidth={2.5}
                  fill="url(#ttcTreasuryGrad)"
                  activeDot={{ r: 5, fill: '#0f291e', stroke: '#c59b27', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Panel 2: Wagering Handle Mix */}
        <div className="rounded-xl border border-[#d5ccba] bg-[#fffcf7] p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14] inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Wagering Handle Mix
              </p>
              <p className="font-mono text-lg font-bold text-[#0f291e] tabular-nums mt-0.5">
                {formatUsdShort(avgTotalHandle)} avg / wk
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-[#4f5752]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#0f291e]" />
                Tote
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#8b6f2f]" />
                Fixed-Odds
              </span>
            </div>
          </div>

          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={filteredData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2dacb" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#575f5a', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: '#d5ccba' }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  tickFormatter={formatUsdShort}
                  tick={{ fill: '#575f5a', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip content={<ExecutiveChartTooltip mode="mix" />} />
                <Bar
                  dataKey="pariMutuelHandleUsd"
                  stackId="handle"
                  fill="#0f291e"
                  name="Pari-Mutuel Handle"
                  radius={[0, 0, 2, 2]}
                />
                <Bar
                  dataKey="fixedOddsTurnoverUsd"
                  stackId="handle"
                  fill="#8b6f2f"
                  name="Fixed-Odds Turnover"
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="totalHandleUsd"
                  name="Combined Handle"
                  stroke="#c59b27"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: '#c59b27' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Panel 3: Public Trust, Equine Welfare & Board Confidence (full width on lg) */}
        <div className="lg:col-span-2 rounded-xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-4 shadow-md">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b] inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                Institutional Health Index (0–100)
              </p>
              <p className="font-mono text-sm text-[#c5cfd6] mt-0.5 tabular-nums">
                Window avg Board Confidence:{' '}
                <strong className="text-[#f8f5ee]">{avgBoardConf}/100</strong> · Dashed line marks 70 target threshold
              </p>
            </div>

            {/* Series Toggle Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'publicTrust', label: 'Public Trust', color: '#c59b27' },
                  { key: 'horseWelfareRating', label: 'Equine Welfare', color: '#4cb983' },
                  { key: 'boardConfidence', label: 'Board Confidence', color: '#7ea8d8' },
                ] as const
              ).map((chip) => {
                const enabled = visibleHealthSeries[chip.key];
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => toggleSeries(chip.key)}
                    aria-pressed={enabled}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all ${
                      enabled
                        ? 'bg-[#0f291e] text-[#f8f5ee] border-[#c59b27]'
                        : 'bg-[#141a1e] text-[#7c8992] border-[#36454e] opacity-65'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: enabled ? chip.color : '#4d5b64' }}
                    />
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={filteredData}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2f3c44" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#9aa7b0', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={{ stroke: '#36454e' }}
                  tickLine={false}
                  minTickGap={20}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 70, 100]}
                  tick={{ fill: '#9aa7b0', fontSize: 10, fontFamily: 'ui-monospace, monospace' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <ReferenceLine
                  y={70}
                  stroke="#ddb74b"
                  strokeDasharray="6 4"
                  label={{
                    value: 'TARGET 70',
                    position: 'insideTopRight',
                    fill: '#ddb74b',
                    fontSize: 10,
                    fontFamily: 'ui-monospace, monospace',
                  }}
                />
                <Tooltip content={<ExecutiveChartTooltip mode="score" />} />
                {visibleHealthSeries.publicTrust && (
                  <Line
                    type="monotone"
                    dataKey="publicTrust"
                    name="Public Trust"
                    stroke="#c59b27"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#c59b27' }}
                    activeDot={{ r: 5 }}
                  />
                )}
                {visibleHealthSeries.horseWelfareRating && (
                  <Line
                    type="monotone"
                    dataKey="horseWelfareRating"
                    name="Equine Welfare"
                    stroke="#4cb983"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#4cb983' }}
                    activeDot={{ r: 5 }}
                  />
                )}
                {visibleHealthSeries.boardConfidence && (
                  <Line
                    type="monotone"
                    dataKey="boardConfidence"
                    name="Board Confidence"
                    stroke="#7ea8d8"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#7ea8d8' }}
                    activeDot={{ r: 5 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {filteredData.length <= 1 && (
            <p className="mt-2 font-mono text-[10px] text-[#9aa7b0] text-center">
              Baseline Week 1 snapshot plotted — advance weeks to build rolling multi-season trend lines.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

export default ExecutiveTrendCharts;
