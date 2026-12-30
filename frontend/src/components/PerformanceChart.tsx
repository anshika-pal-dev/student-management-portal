import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { ExamTimelinePoint } from '../types/portal';

interface PerformanceChartProps {
  timeline: ExamTimelinePoint[];
}

export function PerformanceChart({ timeline }: PerformanceChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (timeline.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          No exam marks recorded yet to display a performance trend.
        </p>
      </div>
    );
  }

  const width = 660;
  const height = 240;
  const padLeft = 54;
  const padRight = 40;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = timeline.map((pt, idx) => {
    const x =
      timeline.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (timeline.length - 1)) * plotW;
    const clampedPct = Math.max(0, Math.min(100, pt.percentage));
    const y = padTop + plotH - (clampedPct / 100) * plotH;
    return { ...pt, x, y };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const firstPct = timeline[0]?.percentage ?? 0;
  const lastPct = timeline[timeline.length - 1]?.percentage ?? 0;
  const delta = Number((lastPct - firstPct).toFixed(1));

  return (
    <section
      aria-label="Performance over time chart"
      className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp size={18} className="text-sky-500" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Performance Over Time
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Percentage progression across scheduled exams
            </p>
          </div>
        </div>

        {timeline.length >= 2 && (
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              delta >= 0
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
            }`}
          >
            {delta >= 0 ? `+${delta}%` : `${delta}%`} since {timeline[0].exam_name}
          </span>
        )}
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full min-w-[440px] select-none"
          role="img"
          aria-label="Student exam percentage line chart"
        >
          <defs>
            <linearGradient id="perfAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padTop + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[11px] font-medium"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {points.length > 1 && <path d={areaPath} fill="url(#perfAreaGrad)" />}
          {points.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#0284c7"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {points.map((pt, idx) => {
            const isActive = hoveredIdx === idx;
            return (
              <g
                key={pt.exam_id}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 7 : 5}
                  className="fill-sky-600 stroke-white stroke-2 dark:fill-sky-400 dark:stroke-slate-900"
                />
                <text
                  x={pt.x}
                  y={pt.y - 12}
                  textAnchor="middle"
                  className="fill-slate-800 text-[11px] font-bold dark:fill-slate-100"
                >
                  {pt.percentage.toFixed(1)}%
                </text>
                <text
                  x={pt.x}
                  y={height - 18}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px] font-semibold dark:fill-slate-300"
                >
                  {pt.exam_name}
                </text>
                <text
                  x={pt.x}
                  y={height - 5}
                  textAnchor="middle"
                  className="fill-slate-400 text-[10px]"
                >
                  {pt.exam_date}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
