import React from "react";

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  delta?: string | null;
  deltaPositive?: boolean;
  accentClass?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  delta,
  deltaPositive = true,
  accentClass = "text-sky-600 dark:text-sky-400"
}) => {
  return (
    <div className="kpi-card min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
      <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
        {title}
      </div>
      <div className={`mt-1 sm:mt-1.5 text-xl sm:text-2xl font-bold font-mono-num truncate ${accentClass}`}>
        {value}
      </div>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        {subtitle && <span>{subtitle}</span>}
        {delta && (
          <span
            className={`font-mono-num font-semibold px-1.5 py-0.5 rounded ${
              deltaPositive
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                : "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
            }`}
          >
            {delta}
          </span>
        )}
      </div>
    </div>
  );
};
