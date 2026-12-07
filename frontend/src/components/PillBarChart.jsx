import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, TrendingUp } from 'lucide-react';
import { formatINR, formatCompactINR } from '../utils/formatters';

const MONTHS_DEFAULT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MIN_YEAR = 2024;
const MAX_YEAR = 2026;
const CURRENT_MONTH_INDEX_2026 = 10; // November (0-based)

const FALLBACK_ANNUAL_YEARS = [
  { label: '2021', value: 1852400, orders: 28 },
  { label: '2022', value: 2245800, orders: 33 },
  { label: '2023', value: 2684200, orders: 39 },
  { label: '2024', value: 3046100, orders: 44 },
  { label: '2025', value: 3471900, orders: 46 },
  { label: '2026', value: 3635097, orders: 48 },
];

const FALLBACK_MONTHLY_BY_YEAR = {
  '2024': [192400, 210800, 238500, 204200, 249600, 231400, 265200, 248900, 281400, 272800, 312500, 294200],
  '2025': [218500, 239400, 268200, 234900, 281300, 264800, 298500, 286200, 319400, 308700, 349600, 331800],
  '2026': [246124, 273461, 227513, 304416, 254970, 333266, 284347, 359948, 324420, 399636, 419640, 0],
};

export default function PillBarChart({
  title = 'Hospital Dispensing Volume',
  series = [],
  yearlyMonthlySeries = null,
  annualYearsSeries = null,
  timeframe = 'This Month',
  onTimeframeChange,
  footer = null,
  className = '',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [selectedYear, setSelectedYear] = useState(MAX_YEAR);
  const [weekOffset, setWeekOffset] = useState(0); // clamped [-4 .. 0]

  const isWeekly = timeframe === 'This Week';
  const isAnnual = timeframe === 'This Year';

  const canGoPrev = isAnnual ? false : isWeekly ? weekOffset > -4 : selectedYear > MIN_YEAR;
  const canGoNext = isAnnual ? false : isWeekly ? weekOffset < 0 : selectedYear < MAX_YEAR;

  const handlePrev = () => {
    if (!canGoPrev) return;
    if (isWeekly) {
      setSelectedIdx(null);
      setWeekOffset((w) => Math.max(-4, w - 1));
    } else {
      // Keep active month index consistent across year transitions
      setSelectedYear((y) => Math.max(MIN_YEAR, y - 1));
    }
  };

  const handleNext = () => {
    if (!canGoNext) return;
    if (isWeekly) {
      setSelectedIdx(null);
      setWeekOffset((w) => Math.min(0, w + 1));
    } else {
      setSelectedYear((y) => Math.min(MAX_YEAR, y + 1));
    }
  };

  const chartBars = useMemo(() => {
    if (isAnnual) {
      const apiYears = Array.isArray(annualYearsSeries) && annualYearsSeries.length > 0 ? annualYearsSeries : null;
      if (apiYears) {
        return apiYears.map((yr) => ({
          label: yr.month,
          fullLabel: `FY ${yr.month}`,
          value: Math.round(Number(yr.revenue || 0)),
          orders: yr.orders || 36,
        }));
      }
      return FALLBACK_ANNUAL_YEARS.map((yr) => ({
        label: yr.label,
        fullLabel: `FY ${yr.label}`,
        value: yr.value,
        orders: yr.orders,
      }));
    }

    if (isWeekly) {
      const baseMonthRev = Number(series[series.length - 1]?.revenue || 419640);
      const weights = [0.12, 0.16, 0.14, 0.18, 0.17, 0.13, 0.10];
      const weekScale = 1 + weekOffset * 0.05;
      return WEEK_DAYS.map((dayLabel, i) => {
        const w = weights[(i + Math.abs(weekOffset)) % 7];
        const val = Math.round(baseMonthRev * 0.25 * weekScale * (w / 0.14));
        return {
          label: dayLabel,
          fullLabel: weekOffset === 0 ? `${dayLabel} (This Wk)` : `${dayLabel} (${weekOffset}w)`,
          value: val,
          orders: Math.max(2, Math.round(val / 16000)),
        };
      });
    }

    // Monthly (12M): Fixed Jan..Dec for selectedYear (2024..2026)
    const yrStr = String(selectedYear);
    const apiMonths = yearlyMonthlySeries?.[yrStr];
    const fallbackArr = FALLBACK_MONTHLY_BY_YEAR[yrStr] || FALLBACK_MONTHLY_BY_YEAR['2026'];

    return MONTHS_DEFAULT.map((mName, idx) => {
      const apiPt = Array.isArray(apiMonths) ? apiMonths[idx] : null;
      const isUpcoming =
        Boolean(apiPt?.is_upcoming) ||
        (selectedYear === MAX_YEAR && idx > CURRENT_MONTH_INDEX_2026 && (!apiPt || Number(apiPt.revenue || 0) === 0));
      const val = isUpcoming
        ? 0
        : apiPt
        ? Math.round(Number(apiPt.revenue || 0))
        : fallbackArr[idx];
      const ord = isUpcoming
        ? 0
        : apiPt
        ? Number(apiPt.orders || 0)
        : val > 0
        ? Math.max(3, Math.round(val / 65000))
        : 0;
      return {
        label: mName,
        fullLabel: `${mName} ${yrStr}`,
        value: val,
        orders: ord,
        isUpcoming,
      };
    });
  }, [series, yearlyMonthlySeries, annualYearsSeries, isAnnual, isWeekly, selectedYear, weekOffset]);

  const maxValue = useMemo(() => {
    const rawMax = Math.max(...chartBars.map((b) => b.value), 50000);
    if (isAnnual) {
      return Math.ceil(rawMax / 500000) * 500000;
    }
    return Math.ceil(rawMax / 50000) * 50000;
  }, [chartBars, isAnnual]);

  const yTicks = useMemo(() => {
    return [1, 0.8, 0.6, 0.4, 0.2].map((r) => formatCompactINR(maxValue * r));
  }, [maxValue]);

  const defaultIdx = useMemo(() => {
    if (isAnnual) return chartBars.length - 1;
    if (isWeekly) return chartBars.length - 1;
    // Always default to index 10 (Nov) so switching years never jumps to Dec
    return CURRENT_MONTH_INDEX_2026;
  }, [isAnnual, isWeekly, chartBars.length]);

  const activeIndex =
    hoveredIdx !== null
      ? Math.min(hoveredIdx, chartBars.length - 1)
      : selectedIdx !== null
      ? Math.min(selectedIdx, chartBars.length - 1)
      : defaultIdx;

  const periodTag = isAnnual
    ? '2021 – 2026'
    : isWeekly
    ? weekOffset === 0
      ? 'Current Week'
      : `${Math.abs(weekOffset)}w Ago`
    : String(selectedYear);

  return (
    <div
      className={`bg-white dark:bg-[#121215] rounded-3xl border border-slate-200/70 dark:border-zinc-800/90 hover:border-slate-300/80 dark:hover:border-zinc-700 p-5 sm:p-6 shadow-[0_2px_16px_-4px_rgba(15,23,42,0.05)] transition-all duration-200 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
            {title}
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-[#18181C] text-slate-600 dark:text-zinc-300 border border-slate-200/70 dark:border-zinc-800">
            {periodTag}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative inline-flex items-center">
            <select
              value={timeframe}
              onChange={(e) => {
                setSelectedIdx(null);
                setHoveredIdx(null);
                onTimeframeChange?.(e.target.value);
              }}
              aria-label="Chart timeframe"
              className="appearance-none h-8 pl-3.5 pr-9 rounded-full text-xs font-medium bg-slate-100/80 dark:bg-[#18181C] border border-slate-200/80 dark:border-zinc-800 text-slate-700 dark:text-zinc-200 focus:outline-hidden focus:border-teal-600 dark:focus:border-emerald-500 cursor-pointer transition-colors"
            >
              <option value="This Month" className="bg-white dark:bg-[#121215]">Monthly (12M)</option>
              <option value="This Week" className="bg-white dark:bg-[#121215]">This Week</option>
              <option value="This Year" className="bg-white dark:bg-[#121215]">Annual View</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          </div>

          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev}
            className={`w-8 h-8 rounded-full border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center transition-colors ${
              canGoPrev
                ? 'text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer active:scale-[0.96]'
                : 'text-slate-400 dark:text-zinc-600 opacity-40 cursor-not-allowed'
            }`}
            aria-label="Previous period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            className={`w-8 h-8 rounded-full border border-slate-200/80 dark:border-zinc-800 flex items-center justify-center transition-colors ${
              canGoNext
                ? 'text-slate-600 dark:text-zinc-300 hover:text-teal-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer active:scale-[0.96]'
                : 'text-slate-400 dark:text-zinc-600 opacity-40 cursor-not-allowed'
            }`}
            aria-label="Next period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Zero-Overflow Grid Chart Canvas */}
      <div className="flex items-stretch gap-2.5 sm:gap-3">
        <div className="flex flex-col justify-between pt-12 pb-7 text-[11px] font-medium text-slate-400 dark:text-zinc-500 select-none shrink-0 w-12 text-right pr-1">
          {yTicks.map((tick, idx) => (
            <span key={idx}>{tick}</span>
          ))}
        </div>

        <div
          className={`flex-1 grid ${
            isAnnual ? 'grid-cols-6' : isWeekly ? 'grid-cols-7' : 'grid-cols-12'
          } gap-1.5 sm:gap-2.5 items-end h-[264px] pt-12`}
        >
          {chartBars.map((bar, idx) => {
            const pct =
              bar.value > 0
                ? Math.max(16, Math.min(96, Math.round((bar.value / maxValue) * 100)))
                : 6;
            const isActive = idx === activeIndex;
            const tooltipAlignClass =
              idx >= chartBars.length - 2
                ? 'right-0'
                : idx <= 1
                ? 'left-0'
                : 'left-1/2 -translate-x-1/2';

            return (
              <div
                key={`${bar.label}-${idx}`}
                className="flex flex-col items-center h-full group cursor-pointer relative min-w-0"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setSelectedIdx(idx)}
              >
                {isActive && (
                  <div
                    className={`absolute bottom-[calc(100%+6px)] ${tooltipAlignClass} z-20 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#18181C] border border-slate-200/90 dark:border-zinc-700/80 shadow-xl text-center whitespace-nowrap pointer-events-none animate-fade-in`}
                  >
                    {bar.isUpcoming ? (
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-zinc-300 leading-tight">
                        {bar.fullLabel} · Upcoming
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] font-bold tabular-nums text-slate-900 dark:text-zinc-50 leading-tight">
                          {formatINR(bar.value)}
                        </div>
                        <div className="text-[10px] font-semibold text-teal-600 dark:text-emerald-400 flex items-center justify-center gap-1 leading-tight">
                          <TrendingUp className="w-2.5 h-2.5" />
                          <span>
                            {bar.fullLabel} · {bar.orders} Rx
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div
                  className={`w-full ${
                    isAnnual ? 'max-w-[36px]' : 'max-w-[26px]'
                  } flex-1 rounded-full flex items-end p-0.5 overflow-hidden ${
                    bar.isUpcoming
                      ? 'bg-slate-100/50 dark:bg-[#18181C]/50 border border-dashed border-slate-300/80 dark:border-zinc-700/70'
                      : 'bg-slate-100/90 dark:bg-[#18181C]'
                  }`}
                >
                  {!bar.isUpcoming && (
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full rounded-full transition-all duration-500 ease-out ${
                        bar.value === 0
                          ? 'bg-slate-200/80 dark:bg-zinc-800/80'
                          : isActive
                          ? 'bar-stripes-emerald shadow-sm'
                          : 'bg-teal-600/85 dark:bg-emerald-500/35 group-hover:bg-teal-600 dark:group-hover:bg-emerald-500/55'
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`mt-2 text-[10px] sm:text-[11px] font-medium truncate max-w-full transition-colors ${
                    bar.isUpcoming
                      ? 'text-slate-300 dark:text-zinc-600 italic'
                      : isActive
                      ? 'text-teal-700 dark:text-emerald-400 font-semibold'
                      : 'text-slate-400 dark:text-zinc-500'
                  }`}
                >
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {footer && (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800/80">
          {footer}
        </div>
      )}
    </div>
  );
}
