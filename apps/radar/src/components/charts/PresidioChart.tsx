import React from "react";

interface PresidioChartProps {
  labels: string[];
  series: {
    proprietarioAvanzato: number[];
    proprietarioBase: number[];
    competitor: number[];
    inHouse: number[];
    scoperto: number[];
  };
}

export const PresidioChart: React.FC<PresidioChartProps> = ({ labels, series }) => {
  const legend = [
    { key: "proprietarioAvanzato", label: "Proprietario Avanzato", color: "bg-emerald-500" },
    { key: "proprietarioBase", label: "Proprietario Base", color: "bg-sky-500" },
    { key: "competitor", label: "Competitor", color: "bg-rose-500" },
    { key: "inHouse", label: "In-House / Excel", color: "bg-amber-500" },
    { key: "scoperto", label: "Scoperto", color: "bg-slate-400" }
  ] as const;

  return (
    <div className="chart-card min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Distribuzione Presidi per Centro di Bisogno
        </h3>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
          {legend.map((l) => (
            <span key={l.key} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${l.color}`} />
              {l.label}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {labels.map((label, idx) => {
          const av = series.proprietarioAvanzato[idx] || 0;
          const ba = series.proprietarioBase[idx] || 0;
          const co = series.competitor[idx] || 0;
          const ih = series.inHouse[idx] || 0;
          const sc = series.scoperto[idx] || 0;
          const total = Math.max(1, av + ba + co + ih + sc);

          return (
            <div key={label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300 truncate pr-2">
                  {label}
                </span>
                <span className="font-mono-num text-slate-500 dark:text-slate-400">
                  {av + ba}/{total} presidiati
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                {av > 0 && (
                  <div
                    style={{ width: `${(av / total) * 100}%` }}
                    className="bg-emerald-500 h-full"
                    title={`Proprietario Avanzato: ${av}`}
                  />
                )}
                {ba > 0 && (
                  <div
                    style={{ width: `${(ba / total) * 100}%` }}
                    className="bg-sky-500 h-full"
                    title={`Proprietario Base: ${ba}`}
                  />
                )}
                {co > 0 && (
                  <div
                    style={{ width: `${(co / total) * 100}%` }}
                    className="bg-rose-500 h-full"
                    title={`Competitor: ${co}`}
                  />
                )}
                {ih > 0 && (
                  <div
                    style={{ width: `${(ih / total) * 100}%` }}
                    className="bg-amber-500 h-full"
                    title={`In-House: ${ih}`}
                  />
                )}
                {sc > 0 && (
                  <div
                    style={{ width: `${(sc / total) * 100}%` }}
                    className="bg-slate-400 h-full"
                    title={`Scoperto: ${sc}`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
