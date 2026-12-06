import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

export function useCountUp(target, duration = 650) {
  const numeric = Number(target) || 0;
  const [value, setValue] = useState(numeric);

  useEffect(() => {
    let rafId;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(numeric * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numeric, duration]);

  return value;
}

const ICON_TONES = {
  orange: 'from-orange-500 to-rose-500 text-white shadow-orange-500/30',
  emerald: 'from-emerald-500 to-teal-500 text-white shadow-emerald-500/30',
  blue: 'from-sky-500 to-indigo-500 text-white shadow-sky-500/30',
  amber: 'from-amber-400 to-orange-500 text-white shadow-amber-500/30',
  rose: 'from-rose-500 to-pink-600 text-white shadow-rose-500/30',
};

export function AdminStatCard({
  label,
  rawValue = 0,
  formatter = (v) => String(v),
  growth,
  positive = true,
  icon: Icon,
  tone = 'orange',
  subtitle,
  delayMs = 0,
}) {
  const animated = useCountUp(rawValue);

  return (
    <div
      style={{ animationDelay: `${delayMs}ms` }}
      className="admin-glass admin-glass-hover admin-page-enter p-5 flex flex-col justify-between gap-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-2 font-heading text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white truncate">
            {formatter(animated)}
          </p>
        </div>
        {Icon && (
          <div
            className={`h-11 w-11 rounded-2xl bg-gradient-to-br ${
              ICON_TONES[tone] || ICON_TONES.orange
            } shadow-lg flex items-center justify-center shrink-0`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-xs">
        {growth ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
              positive
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {positive ? (
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {growth}
          </span>
        ) : (
          <span />
        )}
        {subtitle && (
          <span className="text-slate-500 dark:text-slate-400 truncate">{subtitle}</span>
        )}
      </div>
    </div>
  );
}

export function AdminGlassCard({ title, subtitle, actions, children, className = '' }) {
  return (
    <section className={`admin-glass overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/60 dark:border-slate-700/50">
          <div>
            {title && (
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{title}</h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-6">{children}</div>
    </section>
  );
}

export function AdminAnimatedAreaChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  if (!data || data.length === 0) return null;

  const width = 540;
  const height = 210;
  const padX = 24;
  const padY = 20;
  const maxVal = Math.max(...data.map((d) => d.salesRupees), 1);

  const points = data.map((d, idx) => {
    const x = padX + (idx / Math.max(1, data.length - 1)) * (width - padX * 2);
    const y = height - padY - (d.salesRupees / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-52 overflow-visible">
        <defs>
          <linearGradient id="adminSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#E11D48" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="adminSalesLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F97316" />
            <stop offset="100%" stopColor="#E11D48" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = padY + ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-700/60"
              strokeDasharray="4 4"
            />
          );
        })}

        <path d={areaPath} fill="url(#adminSalesAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#adminSalesLineGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="admin-chart-draw"
        />

        {points.map((p, idx) => (
          <g key={p.label}>
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === idx ? 7 : 4.5}
              className="fill-white stroke-orange-500 transition-all cursor-pointer"
              strokeWidth="3"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            />
            <text
              x={p.x}
              y={height - 2}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-medium"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>

      {hoverIdx !== null && points[hoverIdx] && (
        <div className="mt-2 flex items-center justify-between rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-3.5 py-2 text-xs font-semibold shadow-lg">
          <span>{points[hoverIdx].label}</span>
          <span>
            ₹{points[hoverIdx].salesRupees.toLocaleString('en-IN')} • {points[hoverIdx].orders} orders
          </span>
        </div>
      )}
    </div>
  );
}

export function AdminDonutChart({ data = [] }) {
  const total = data.reduce((sum, d) => sum + Number(d.count || 0), 0) || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          {data.map((slice) => {
            const pct = slice.count / total;
            const dash = pct * circumference;
            const offset = -cumulative * circumference;
            cumulative += pct;
            return (
              <circle
                key={slice.name}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="18"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                className="transition-all duration-500"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-black text-slate-900 dark:text-white">{total}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Orders
          </span>
        </div>
      </div>

      <ul className="flex-1 w-full space-y-2 text-xs">
        {data.map((slice) => {
          const pct = Math.round((slice.count / total) * 100);
          return (
            <li key={slice.name} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {slice.name}
                </span>
              </div>
              <span className="font-bold text-slate-900 dark:text-white">
                {slice.count} ({pct}%)
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AdminWeeklyBarChart({ data = [] }) {
  const maxVal = Math.max(...data.map((d) => d.amount), 1);

  return (
    <div className="space-y-3">
      <div className="h-44 flex items-end justify-between gap-3 pt-4">
        {data.map((bar) => {
          const hPct = Math.max(12, Math.round((bar.amount / maxVal) * 100));
          return (
            <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                ₹{Math.round(bar.amount / 1000)}k
              </span>
              <div
                style={{ height: `${hPct}%` }}
                className="w-full max-w-[44px] rounded-t-xl bg-gradient-to-t from-orange-500 to-rose-500 shadow-md group-hover:brightness-110 transition-all"
                title={`${bar.label}: ₹${bar.amount.toLocaleString('en-IN')}`}
              />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {bar.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="admin-glass p-5 h-32">
          <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700 mb-4" />
          <div className="h-8 w-32 rounded bg-slate-200 dark:bg-slate-700" />
        </div>
      ))}
    </div>
  );
}
