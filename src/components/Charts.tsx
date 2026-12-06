import { useState } from 'react';
import type { CategoryBreakdownItem, DailySeriesItem } from '../types';
import { formatCompactVND, formatVND } from '../lib/api';

interface BarChartProps {
  data: DailySeriesItem[];
}

export function IncomeExpenseBarChart({ data }: BarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu giao dịch trong khoảng thời gian này.
      </div>
    );
  }

  const buckets =
    data.length <= 16
      ? data.map((d) => ({ label: d.label, fullDate: d.date, income: d.income, expense: d.expense }))
      : (() => {
          const step = Math.ceil(data.length / 12);
          const grouped: Array<{ label: string; fullDate: string; income: number; expense: number }> = [];
          for (let i = 0; i < data.length; i += step) {
            const slice = data.slice(i, i + step);
            grouped.push({
              label: slice[0].label,
              fullDate: `${slice[0].label} - ${slice[slice.length - 1].label}`,
              income: slice.reduce((acc, cur) => acc + cur.income, 0),
              expense: slice.reduce((acc, cur) => acc + cur.expense, 0),
            });
          }
          return grouped;
        })();

  const maxVal = Math.max(100000, ...buckets.map((b) => Math.max(b.income, b.expense)));
  const width = 640;
  const height = 240;
  const padLeft = 56;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const groupW = plotW / buckets.length;
  const barW = Math.min(18, Math.max(6, groupW * 0.32));

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Thu nhập
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-rose-600" />
            Chi tiêu
          </span>
        </div>
        {hoveredIdx !== null && buckets[hoveredIdx] && (
          <div className="font-mono-num text-xs text-slate-700 dark:text-slate-200">
            {buckets[hoveredIdx].fullDate}: Thu {formatVND(buckets[hoveredIdx].income)} · Chi{' '}
            {formatVND(buckets[hoveredIdx].expense)}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-60 w-full overflow-visible">
        {yTicks.map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const tickVal = maxVal * ratio;
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {formatCompactVND(tickVal)}
              </text>
            </g>
          );
        })}

        {buckets.map((b, idx) => {
          const cx = padLeft + idx * groupW + groupW / 2;
          const incH = (b.income / maxVal) * plotH;
          const expH = (b.expense / maxVal) * plotH;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={b.label + idx}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={cx - groupW / 2}
                y={padTop}
                width={groupW}
                height={plotH}
                className={isHovered ? 'fill-slate-100 dark:fill-slate-800/70' : 'fill-transparent'}
                rx={4}
              />
              <rect
                x={cx - barW - 1.5}
                y={padTop + plotH - incH}
                width={barW}
                height={Math.max(0, incH)}
                fill="#16A34A"
                rx={2}
              />
              <rect
                x={cx + 1.5}
                y={padTop + plotH - expH}
                width={barW}
                height={Math.max(0, expH)}
                fill="#E11D48"
                rx={2}
              />
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px]"
              >
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface DonutChartProps {
  items: Array<{ label: string; value: number; color: string; percent?: number }>;
  centerLabel?: string;
  centerValue?: string;
}

export function DonutBreakdownChart({ items, centerLabel, centerValue }: DonutChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = items.reduce((sum, i) => sum + i.value, 0);

  if (items.length === 0 || total <= 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu chi tiêu để hiển thị biểu đồ cơ cấu.
      </div>
    );
  }

  const size = 188;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 68;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={cx} cy={cy} r={radius} fill="none" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth={24} />
          {items.map((item, idx) => {
            const fraction = item.value / total;
            const dashLength = fraction * circumference;
            const dashArray = `${dashLength} ${circumference - dashLength}`;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += dashLength;
            const isHovered = activeIdx === idx;
            return (
              <circle
                key={item.label + idx}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={isHovered ? 28 : 24}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                className="cursor-pointer transition-all duration-150"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {activeIdx !== null ? items[activeIdx].label : centerLabel || 'Tổng cộng'}
          </span>
          <span className="font-mono-num mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {activeIdx !== null ? formatCompactVND(items[activeIdx].value) : centerValue || formatCompactVND(total)}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {items.slice(0, 6).map((item, idx) => {
          const pct = item.percent ?? Number(((item.value / total) * 100).toFixed(1));
          return (
            <div
              key={item.label + idx}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              className="flex items-center justify-between gap-3 rounded-md px-2 py-1 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ backgroundColor: item.color }} />
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">{item.label}</span>
              </div>
              <div className="font-mono-num shrink-0 text-slate-900 dark:text-slate-100">
                {formatVND(item.value)} <span className="text-slate-500 dark:text-slate-400">({pct}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ForecastLineChartProps {
  dailySeries: DailySeriesItem[];
  totalBudgetLimit: number;
  projectedTotal: number;
}

export function ForecastLineChart({ dailySeries, totalBudgetLimit, projectedTotal }: ForecastLineChartProps) {
  if (!dailySeries || dailySeries.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu chuỗi thời gian để vẽ đường dự báo.
      </div>
    );
  }

  const todayISO = new Date().toISOString().slice(0, 10);
  const actualPoints = dailySeries.filter((d) => d.date <= todayISO);
  const lastActual = actualPoints.length > 0 ? actualPoints[actualPoints.length - 1] : dailySeries[0];
  const lastActualIdx = Math.max(0, dailySeries.findIndex((d) => d.date === lastActual.date));

  const maxVal = Math.max(
    100000,
    totalBudgetLimit * 1.1,
    projectedTotal * 1.05,
    ...dailySeries.map((d) => d.cumulative_expense)
  );

  const width = 640;
  const height = 220;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    dailySeries.length <= 1 ? padLeft : padLeft + (idx / (dailySeries.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const actualPolyline = dailySeries
    .slice(0, lastActualIdx + 1)
    .map((d, i) => `${getX(i)},${getY(d.cumulative_expense)}`)
    .join(' ');

  const budgetY = getY(totalBudgetLimit);
  const yTicks = [0, 0.5, 1];

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-slate-900 dark:bg-slate-100" />
          Chi tiêu lũy kế thực tế
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-600" />
          Dự báo cuối kỳ ({formatVND(projectedTotal)})
        </span>
        {totalBudgetLimit > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-rose-600" />
            Tổng hạn mức ngân sách ({formatVND(totalBudgetLimit)})
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="h-56 w-full overflow-visible">
        {yTicks.map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {formatCompactVND(maxVal * ratio)}
              </text>
            </g>
          );
        })}

        {totalBudgetLimit > 0 && (
          <line
            x1={padLeft}
            y1={budgetY}
            x2={width - padRight}
            y2={budgetY}
            stroke="#DC2626"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}

        {actualPolyline && (
          <polyline
            fill="none"
            className="stroke-slate-900 dark:stroke-slate-100"
            strokeWidth={2.5}
            strokeLinejoin="round"
            points={actualPolyline}
          />
        )}

        {lastActualIdx < dailySeries.length - 1 && (
          <line
            x1={getX(lastActualIdx)}
            y1={getY(lastActual.cumulative_expense)}
            x2={getX(dailySeries.length - 1)}
            y2={getY(projectedTotal)}
            stroke="#D97706"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
        )}

        <circle
          cx={getX(lastActualIdx)}
          cy={getY(lastActual.cumulative_expense)}
          r={4}
          className="fill-slate-900 dark:fill-slate-100"
        />
        <circle cx={getX(dailySeries.length - 1)} cy={getY(projectedTotal)} r={4} fill="#D97706" />

        {[0, Math.floor((dailySeries.length - 1) / 2), dailySeries.length - 1]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((idx) => (
            <text
              key={idx}
              x={getX(idx)}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px]"
            >
              {dailySeries[idx]?.label}
            </text>
          ))}
      </svg>
    </div>
  );
}

export function getCategoryBreakdownChartItems(rows: CategoryBreakdownItem[]) {
  return rows.map((r) => ({
    label: r.category_name,
    value: r.total,
    color: r.color || '#0F766E',
    percent: r.share_percent,
  }));
}
