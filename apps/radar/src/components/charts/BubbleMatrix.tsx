import React from "react";
import { formatCurrency } from "../../engine/constants";

export interface BubblePoint {
  id: string;
  label: string;
  x: number; // Relationship score 0-100
  y: number; // ACV
  r: number; // Potenziale
  isRisk: boolean;
}

interface BubbleMatrixProps {
  points: BubblePoint[];
  onSelectAccount?: (id: string) => void;
}

export const BubbleMatrix: React.FC<BubbleMatrixProps> = ({ points, onSelectAccount }) => {
  const sortedPoints = [...points].sort(
    (a, b) => Math.max(b.y, b.r) - Math.max(a.y, a.r)
  );
  const isTruncated = sortedPoints.length > 60;
  const visiblePoints = isTruncated ? sortedPoints.slice(0, 60) : sortedPoints;

  const maxY = Math.max(100000, ...visiblePoints.map((p) => p.y));
  const maxR = Math.max(100000, ...visiblePoints.map((p) => p.r));

  return (
    <div className="chart-card min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Matrice Relazione vs ACV <span className="font-normal text-slate-500 dark:text-slate-400">(dim. = Potenziale)</span>
          </h3>
          {isTruncated && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Top 60 per ACV/Potenziale su {points.length.toLocaleString("it-IT")} — usa la ricerca per filtrare
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Sano
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Churn Risk
          </span>
        </div>
      </div>

      <div className="relative w-full h-56 sm:h-64 bg-slate-50 dark:bg-slate-950/60 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
        <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid meet" className="w-full h-full">
          {/* Grid lines */}
          <line x1="40" y1="20" x2="40" y2="190" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="40" y1="190" x2="380" y2="190" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="210" y1="20" x2="210" y2="190" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />
          <line x1="40" y1="105" x2="380" y2="105" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="4 4" />

          <text x="210" y="210" textAnchor="middle" className="fill-slate-400 text-[9px]">
            Score Relazione (0 → 100%)
          </text>

          {visiblePoints.map((pt, idx) => {
            const cx = 45 + (Math.min(100, Math.max(0, pt.x)) / 100) * 325;
            const cy = 185 - (Math.min(maxY, Math.max(0, pt.y)) / maxY) * 155;
            const radius = 6 + (Math.min(maxR, Math.max(0, pt.r)) / maxR) * 16;

            return (
              <g
                key={pt.id}
                className="cursor-pointer group"
                onClick={() => onSelectAccount?.(pt.id)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  className={
                    pt.isRisk
                      ? "fill-rose-500/70 stroke-rose-400 hover:fill-rose-500"
                      : "fill-sky-500/70 stroke-sky-400 hover:fill-sky-500"
                  }
                  strokeWidth="1.5"
                >
                  <title>{`${pt.label}\nACV: ${formatCurrency(pt.y)}\nPotenziale: ${formatCurrency(pt.r)}\nRelazione: ${pt.x}%`}</title>
                </circle>
                {idx < 6 && (
                  <text
                    x={cx}
                    y={cy - radius - 3}
                    textAnchor="middle"
                    className="fill-slate-600 dark:fill-slate-300 text-[8px] font-medium pointer-events-none"
                  >
                    {pt.label.split(" ")[0]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
