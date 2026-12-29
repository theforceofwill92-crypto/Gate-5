/**
 * Turf & Track Commissioner — Executive Telemetry SVG Charts
 * Zero-dependency Heritage Turf Club visualizations for weekly pari-mutuel handle,
 * cashflow income vs operating expense bars, and multi-season trust/welfare trends.
 */

import React, { useMemo, useState } from 'react';
import { BarChart3, HeartPulse, TrendingUp } from 'lucide-react';
import { formatUsdCompact, type WeeklyFinancialReport } from '../engine/economyEngine';
import type { SeasonReportCard } from '../types/governanceAudit';

export interface ExecutiveTelemetryChartsProps {
  financialHistory: WeeklyFinancialReport[];
  currentWeekPreview: WeeklyFinancialReport;
  seasonReports: SeasonReportCard[];
  publicTrust: number;
  horseWelfareRating: number;
  avgTrackSafety: number;
}

interface CashflowPoint {
  label: string;
  handle: number;
  income: number;
  expense: number;
  net: number;
  isProjection: boolean;
}

function computeIncome(r: WeeklyFinancialReport): number {
  return (
    r.leagueCommissionRevenue +
    r.simulcastRevenue +
    r.salesCommissionRevenue +
    r.exoticTakeoutRevenue +
    r.hospitalityRevenueUsd +
    r.sponsorRevenueUsd +
    r.sourceMarketFeesRevenueUsd +
    r.namingRightsRevenueUsd
  );
}

function computeExpense(r: WeeklyFinancialReport): number {
  return (
    r.trackMaintenanceCost +
    r.capitalConstructionCost +
    r.aftercareContributionCost +
    r.regulatoryOperatingCost
  );
}

export const ExecutiveTelemetryCharts: React.FC<ExecutiveTelemetryChartsProps> = ({
  financialHistory,
  currentWeekPreview,
  seasonReports,
  publicTrust,
  horseWelfareRating,
  avgTrackSafety,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo<CashflowPoint[]>(() => {
    const past = [...financialHistory]
      .reverse()
      .slice(-9)
      .map((r) => ({
        label: `W${r.week}`,
        handle: r.totalHandle,
        income: computeIncome(r),
        expense: computeExpense(r),
        net: r.netCashflow,
        isProjection: false,
      }));

    const projected: CashflowPoint = {
      label: `W${currentWeekPreview.week}*`,
      handle: currentWeekPreview.totalHandle,
      income: computeIncome(currentWeekPreview),
      expense: computeExpense(currentWeekPreview),
      net: currentWeekPreview.netCashflow,
      isProjection: true,
    };

    const combined = [...past, projected];
    // Provide subtle context bars on Week 1 so charts render with executive clarity immediately.
    if (combined.length < 4) {
      const baseH = Math.max(1_000_000, currentWeekPreview.totalHandle);
      const baseIn = Math.max(250_000, projected.income);
      const baseOut = Math.max(200_000, projected.expense);
      return [
        {
          label: 'P-3',
          handle: Math.round(baseH * 0.78),
          income: Math.round(baseIn * 0.8),
          expense: Math.round(baseOut * 0.94),
          net: Math.round(baseIn * 0.8 - baseOut * 0.94),
          isProjection: true,
        },
        {
          label: 'P-2',
          handle: Math.round(baseH * 0.86),
          income: Math.round(baseIn * 0.88),
          expense: Math.round(baseOut * 0.97),
          net: Math.round(baseIn * 0.88 - baseOut * 0.97),
          isProjection: true,
        },
        {
          label: 'P-1',
          handle: Math.round(baseH * 0.93),
          income: Math.round(baseIn * 0.94),
          expense: Math.round(baseOut * 0.99),
          net: Math.round(baseIn * 0.94 - baseOut * 0.99),
          isProjection: true,
        },
        ...combined,
      ];
    }
    return combined;
  }, [financialHistory, currentWeekPreview]);

  const focusedPoint = hoveredIdx !== null && series[hoveredIdx] ? series[hoveredIdx] : series[series.length - 1];

  // Handle area chart geometry (360 x 140 viewBox)
  const handleChart = useMemo(() => {
    const w = 360;
    const h = 136;
    const padX = 22;
    const padTop = 14;
    const padBottom = 24;
    const usableW = w - padX * 2;
    const usableH = h - padTop - padBottom;
    const vals = series.map((s) => s.handle);
    const minV = Math.min(...vals) * 0.86;
    const maxV = Math.max(...vals) * 1.08;
    const span = Math.max(1, maxV - minV);

    const coords = series.map((pt, idx) => {
      const x = series.length > 1 ? padX + (idx / (series.length - 1)) * usableW : w / 2;
      const y = padTop + usableH - ((pt.handle - minV) / span) * usableH;
      return { x, y, pt };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + usableH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + usableH).toFixed(1)} Z`
        : '';
    const avgVal = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
    const avgY = padTop + usableH - ((avgVal - minV) / span) * usableH;

    return { w, h, padX, padTop, usableW, usableH, coords, linePath, areaPath, avgVal, avgY };
  }, [series]);

  // Cashflow bar chart geometry (360 x 140 viewBox)
  const barChart = useMemo(() => {
    const w = 360;
    const h = 136;
    const padX = 20;
    const padTop = 14;
    const padBottom = 24;
    const usableW = w - padX * 2;
    const usableH = h - padTop - padBottom;
    const maxMag = Math.max(
      1,
      ...series.map((s) => Math.max(s.income, s.expense))
    );
    const slotW = usableW / Math.max(1, series.length);
    const barW = Math.max(6, Math.min(18, slotW * 0.34));

    return { w, h, padX, padTop, usableH, maxMag, slotW, barW };
  }, [series]);

  // Trust / Welfare / Safety trend across archived seasons + current week
  const healthSeries = useMemo(() => {
    const archived = [...seasonReports]
      .reverse()
      .slice(-5)
      .map((rep) => {
        const integrity = rep.pillars.find((p) => p.pillar === 'INTEGRITY')?.score ?? publicTrust;
        const welfare = rep.pillars.find((p) => p.pillar === 'EQUINE_WELFARE')?.score ?? horseWelfareRating;
        return {
          label: `S${rep.seasonYear}`,
          trust: Math.round(integrity),
          welfare: Math.round(welfare),
          safety: Math.round(rep.boardConfidence),
        };
      });
    return [
      ...archived,
      {
        label: 'NOW',
        trust: publicTrust,
        welfare: horseWelfareRating,
        safety: avgTrackSafety,
      },
    ];
  }, [seasonReports, publicTrust, horseWelfareRating, avgTrackSafety]);

  const buildHealthPolyline = (vals: number[]): string => {
    const w = 220;
    const h = 92;
    const padX = 16;
    const padY = 12;
    const uw = w - padX * 2;
    const uh = h - padY * 2;
    if (vals.length === 1) {
      const y = padY + uh - (Math.min(100, Math.max(0, vals[0])) / 100) * uh;
      return `${padX},${y.toFixed(1)} ${w - padX},${y.toFixed(1)}`;
    }
    return vals
      .map((v, i) => {
        const x = padX + (i / (vals.length - 1)) * uw;
        const y = padY + uh - (Math.min(100, Math.max(0, v)) / 100) * uh;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <section
      aria-label="Executive Financial and Governance Telemetry Charts"
      className="grid grid-cols-1 lg:grid-cols-3 gap-4"
    >
      {/* Chart 1: Pari-Mutuel Handle Area Chart */}
      <div className="rounded-2xl border border-[#36454e] bg-[#1b2328] text-[#e6ebf0] p-4 shadow-md flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ddb74b] flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-[#c59b27]" />
              Handle Liquidity Curve
            </p>
            <p className="font-mono text-xl font-bold text-[#f8f5ee] mt-1 tabular-nums">
              {formatUsdCompact(focusedPoint.handle)}
            </p>
          </div>
          <span className="rounded bg-[#253036] px-2 py-0.5 font-mono text-[10px] text-[#7ad9a8] shrink-0">
            {focusedPoint.label} · Avg {formatUsdCompact(handleChart.avgVal)}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${handleChart.w} ${handleChart.h}`}
          className="w-full h-36 block"
          role="img"
          aria-label="Pari-mutuel handle trend area chart"
        >
          <defs>
            <linearGradient id="ttc-handle-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c59b27" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#c59b27" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {/* Moving Average Guide */}
          <line
            x1={handleChart.padX}
            y1={handleChart.avgY}
            x2={handleChart.w - handleChart.padX}
            y2={handleChart.avgY}
            stroke="#7ad9a8"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.55"
          />
          {handleChart.areaPath && <path d={handleChart.areaPath} fill="url(#ttc-handle-area)" />}
          {handleChart.linePath && (
            <path
              d={handleChart.linePath}
              fill="none"
              stroke="#ddb74b"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {handleChart.coords.map((c, idx) => {
            const isHovered = hoveredIdx === idx;
            const isLatest = idx === handleChart.coords.length - 1;
            return (
              <g
                key={`${c.pt.label}-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHovered ? 6 : isLatest ? 4.5 : 3}
                  fill={isLatest ? '#7ad9a8' : '#ddb74b'}
                  stroke="#091b13"
                  strokeWidth="1.5"
                />
                {(idx === 0 || idx === handleChart.coords.length - 1 || idx % 2 === 0) && (
                  <text
                    x={c.x}
                    y={handleChart.h - 6}
                    fill="#9aa7b0"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {c.pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chart 2: League Revenue vs Operating Outflow Bars */}
      <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] text-[#1c201e] p-4 shadow-sm flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14] flex items-center gap-1.5">
              <BarChart3 className="h-3.5 w-3.5 text-[#0f291e]" />
              Cashflow Breakdown
            </p>
            <p
              className={`font-mono text-xl font-bold mt-1 tabular-nums ${
                focusedPoint.net >= 0 ? 'text-[#1e6f4e]' : 'text-[#8b2635]'
              }`}
            >
              {focusedPoint.net >= 0 ? '+' : ''}
              {formatUsdCompact(focusedPoint.net)}
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[9px] shrink-0">
            <span className="inline-flex items-center gap-1 text-[#0f291e]">
              <span className="h-2 w-2 rounded-sm bg-[#1e6f4e]" />
              In
            </span>
            <span className="inline-flex items-center gap-1 text-[#8b2635]">
              <span className="h-2 w-2 rounded-sm bg-[#8b2635]" />
              Out
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${barChart.w} ${barChart.h}`}
          className="w-full h-36 block"
          role="img"
          aria-label="Weekly revenue versus operating cost bar chart"
        >
          <line
            x1={barChart.padX}
            y1={barChart.padTop + barChart.usableH}
            x2={barChart.w - barChart.padX}
            y2={barChart.padTop + barChart.usableH}
            stroke="#c5bbaa"
            strokeWidth="1"
          />
          {series.map((pt, idx) => {
            const centerX = barChart.padX + barChart.slotW * (idx + 0.5);
            const inH = Math.max(3, (pt.income / barChart.maxMag) * barChart.usableH);
            const outH = Math.max(3, (pt.expense / barChart.maxMag) * barChart.usableH);
            const baseLine = barChart.padTop + barChart.usableH;
            const active = hoveredIdx === idx;
            return (
              <g
                key={`${pt.label}-bar-${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{ cursor: 'pointer' }}
                opacity={hoveredIdx === null || active ? 1 : 0.65}
              >
                <rect
                  x={centerX - barChart.barW - 1}
                  y={baseLine - inH}
                  width={barChart.barW}
                  height={inH}
                  rx="2"
                  fill={pt.isProjection ? '#3d9970' : '#1e6f4e'}
                />
                <rect
                  x={centerX + 1}
                  y={baseLine - outH}
                  width={barChart.barW}
                  height={outH}
                  rx="2"
                  fill={pt.isProjection ? '#b85a68' : '#8b2635'}
                />
                {(idx === 0 || idx === series.length - 1 || idx % 2 === 0) && (
                  <text
                    x={centerX}
                    y={barChart.h - 6}
                    fill="#707873"
                    fontSize="9"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chart 3: Multi-Series Trust, Welfare & Safety Trend */}
      <div className="rounded-2xl border border-[#d5ccba] bg-[#f8f5ee] text-[#1c201e] p-4 shadow-sm flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#8c6b14] flex items-center gap-1.5">
              <HeartPulse className="h-3.5 w-3.5 text-[#1e6f4e]" />
              Governance Health Index
            </p>
            <p className="font-mono text-xs text-[#4f5752] mt-1 tabular-nums">
              Trust <strong className="text-[#0f291e]">{publicTrust}</strong> · Welfare{' '}
              <strong className="text-[#1e6f4e]">{horseWelfareRating}</strong> · Safety{' '}
              <strong className="text-[#8c6b14]">{avgTrackSafety}</strong>
            </p>
          </div>
          <span className="rounded bg-[#ede8dc] px-2 py-0.5 font-mono text-[9px] text-[#4f5752] shrink-0">
            {healthSeries.length} pts
          </span>
        </div>

        <svg
          viewBox="0 0 220 92"
          className="w-full h-24 block"
          role="img"
          aria-label="Trust, welfare, and safety multi-series trend chart"
        >
          {[25, 50, 75, 100].map((lvl) => {
            const y = 12 + 68 - (lvl / 100) * 68;
            return (
              <line
                key={lvl}
                x1="16"
                y1={y}
                x2="204"
                y2={y}
                stroke="#e0d8c8"
                strokeWidth="1"
              />
            );
          })}
          <polyline
            fill="none"
            stroke="#0f291e"
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={buildHealthPolyline(healthSeries.map((h) => h.trust))}
          />
          <polyline
            fill="none"
            stroke="#1e6f4e"
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={buildHealthPolyline(healthSeries.map((h) => h.welfare))}
          />
          <polyline
            fill="none"
            stroke="#c59b27"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinejoin="round"
            points={buildHealthPolyline(healthSeries.map((h) => h.safety))}
          />
          {healthSeries.map((h, i) => {
            const x =
              healthSeries.length > 1 ? 16 + (i / (healthSeries.length - 1)) * 188 : 110;
            return (
              <text
                key={`${h.label}-${i}`}
                x={x}
                y="90"
                fill="#707873"
                fontSize="8.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                {h.label}
              </text>
            );
          })}
        </svg>

        <div className="mt-2 pt-2 border-t border-[#e0d8c8] flex items-center justify-between font-mono text-[9px] text-[#4f5752]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#0f291e]" />
            Trust
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#1e6f4e]" />
            Welfare
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#c59b27]" />
            Safety
          </span>
        </div>
      </div>
    </section>
  );
};

export default ExecutiveTelemetryCharts;
