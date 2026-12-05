import React, { useState } from "react";
import { BATTLECARDS } from "../data/battlecards";

export const BattlecardsView: React.FC = () => {
  const keys = Object.keys(BATTLECARDS);
  const [selected, setSelected] = useState<string>(keys[0] || "");
  const card = (BATTLECARDS as Record<string, any>)[selected];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSelected(k)}
            className={`shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold transition-colors ${
              selected === k
                ? "bg-sky-600 text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {card && (
        <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {card.clusterAteco}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Decisore Tipico: <strong className="text-slate-700 dark:text-slate-200">{card.decisoreTipico}</strong>
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-mono-num font-semibold">
              SoW Benchmark: {card.sowBenchmark}
            </span>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1.5">
              Pain Dominante
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {card.painDominante}
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-2">
              Script Validato (Cold / Executive Outreach)
            </h4>
            <p className="text-sm text-slate-800 dark:text-slate-200 italic leading-relaxed">
              “{card.scriptValidato}”
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
