import React, { useMemo, useState } from "react";
import { Account, NeedCenterRow } from "../types/domain";
import { computeRadarQuadrants, computeTodoList } from "../engine/kpi";
import { formatCurrency } from "../engine/constants";
import { ArrowRight, CheckCircle2, Circle, AlertTriangle, Calendar, Filter } from "lucide-react";

interface OpportunityRadarProps {
  accounts: Account[];
  onSelectAccount: (accountId: string) => void;
  onUpdateNeedCenter: (
    accountId: string,
    ncId: string,
    field: keyof NeedCenterRow,
    value: string | boolean
  ) => void;
}

type MoveFilter = "ALL" | "DIFESA" | "UPSELLING" | "CROSS-SELLING" | "DISPLACEMENT";

const RENEWAL_BADGE_STYLES: Record<string, string> = {
  danger:
    "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60",
  slate:
    "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
};

const MOVE_FILTERS: { id: MoveFilter; label: string }[] = [
  { id: "ALL", label: "Tutte le Mosse" },
  { id: "DIFESA", label: "🛡️ Difesa" },
  { id: "UPSELLING", label: "📈 Upselling" },
  { id: "CROSS-SELLING", label: "🌉 Cross-Selling" },
  { id: "DISPLACEMENT", label: "⚔️ Displacement" }
];

export const OpportunityRadar: React.FC<OpportunityRadarProps> = ({
  accounts,
  onSelectAccount,
  onUpdateNeedCenter
}) => {
  const [moveFilter, setMoveFilter] = useState<MoveFilter>("ALL");
  const [showCompleted, setShowCompleted] = useState(false);

  const quadrants = useMemo(() => computeRadarQuadrants(accounts), [accounts]);

  const todoItems = useMemo(() => {
    const raw = computeTodoList(accounts, moveFilter, showCompleted);
    return raw.filter((item: any) => Boolean(item.prossimaAzione && item.prossimaAzione.trim()));
  }, [accounts, moveFilter, showCompleted]);

  const quadrantConfigs = [
    {
      key: "defense",
      title: "🛡️ Difesa / Churn Risk",
      subtitle: "CHURN_RISK + GATEKEEPER (priorità urgenza rinnovo)",
      items: quadrants.defense,
      headerBg: "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60",
      titleCls: "text-rose-700 dark:text-rose-300",
      countCls: "bg-rose-600 text-white",
      cardBorder: "hover:border-rose-300 dark:hover:border-rose-700",
      btnCls:
        "bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:hover:bg-rose-900/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
    },
    {
      key: "upsell",
      title: "📈 Upsell Veloce",
      subtitle: "UPSELL_READY — L1/L2 attivi su pacchetto Base",
      items: quadrants.upsell,
      headerBg: "bg-sky-50/80 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/60",
      titleCls: "text-sky-700 dark:text-sky-300",
      countCls: "bg-sky-600 text-white",
      cardBorder: "hover:border-sky-300 dark:hover:border-sky-700",
      btnCls:
        "bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:hover:bg-sky-900/70 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60"
    },
    {
      key: "crossSell",
      title: "🌉 Warm Cross-Sell",
      subtitle: "WARM_CROSS_SELL — Alto Potenziale + Sponsor interno",
      items: quadrants.crossSell,
      headerBg:
        "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60",
      titleCls: "text-emerald-700 dark:text-emerald-300",
      countCls: "bg-emerald-600 text-white",
      cardBorder: "hover:border-emerald-300 dark:hover:border-emerald-700",
      btnCls:
        "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
    },
    {
      key: "displacement",
      title: "⚔️ Competitor Switch",
      subtitle: "DISPLACEMENT — Presidio concorrenza da attaccare",
      items: quadrants.displacement,
      headerBg:
        "bg-purple-50/80 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900/60",
      titleCls: "text-purple-700 dark:text-purple-300",
      countCls: "bg-purple-600 text-white",
      cardBorder: "hover:border-purple-300 dark:hover:border-purple-700",
      btnCls:
        "bg-purple-50 hover:bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:hover:bg-purple-900/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60"
    }
  ];

  const QUADRANT_DISPLAY_LIMIT = 40;
  const TODO_DISPLAY_LIMIT = 40;
  const visibleTodoItems = todoItems.slice(0, TODO_DISPLAY_LIMIT);

  return (
    <div className="space-y-6">
      {/* Sezione 1 — Radar Opportunità & Minacce (4 Quadranti Azionabili) */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Radar Opportunità &amp; Minacce
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              4 quadranti azionabili ordinati per urgenza di rinnovo contrattuale
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          {quadrantConfigs.map((q) => {
            const visibleItems = q.items.slice(0, QUADRANT_DISPLAY_LIMIT);
            return (
              <div
                key={q.key}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col"
              >
                <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${q.headerBg}`}>
                  <div className="min-w-0">
                    <h3 className={`text-sm font-bold truncate ${q.titleCls}`}>{q.title}</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {q.subtitle}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 min-w-[26px] h-6 px-2 rounded-full text-xs font-mono-num font-bold flex items-center justify-center ${q.countCls}`}
                  >
                    {q.items.length}
                  </span>
                </div>

                <div className="p-3 space-y-2.5 max-h-[380px] overflow-y-auto">
                  {q.items.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
                      Nessuna posizione attiva in questo quadrante.
                    </div>
                  ) : (
                    <>
                      {visibleItems.map((item: any, idx: number) => {
                        const badgeStyle =
                          RENEWAL_BADGE_STYLES[item.renewalBadge?.level || "slate"] ||
                          RENEWAL_BADGE_STYLES.slate;
                        return (
                          <div
                            key={`${item.account.id}_${item.row.id}_${idx}`}
                            className={`p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 transition-colors space-y-2 ${q.cardBorder}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {item.account.accountName}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {item.row.name} · {item.account.kamOwner}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono-num font-semibold ${badgeStyle}`}
                              >
                                {item.renewalBadge?.label || "Scadenza N/D"}
                              </span>
                            </div>

                            {item.sponsorName && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                                ⭐ Pivot disponibile: {item.sponsorName}
                              </div>
                            )}
                            {item.row.barrieraLeva && (
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                                {item.row.barrieraLeva}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-3 text-[11px]">
                                <span>
                                  <span className="text-slate-400">ACV: </span>
                                  <span className="font-mono-num font-semibold text-sky-600 dark:text-sky-400">
                                    {formatCurrency(item.account.acvAttuale)}
                                  </span>
                                </span>
                                <span>
                                  <span className="text-slate-400">Pot: </span>
                                  <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                                    {formatCurrency(item.account.potenzialeStimato)}
                                  </span>
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => onSelectAccount(item.account.id)}
                                className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors shrink-0 ${q.btnCls}`}
                              >
                                <span>Apri</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {q.items.length > QUADRANT_DISPLAY_LIMIT && (
                        <div className="py-2 text-center text-[11px] text-slate-500 dark:text-slate-400">
                          Mostrati i primi {QUADRANT_DISPLAY_LIMIT} di{" "}
                          {q.items.length.toLocaleString("it-IT")} — usa la ricerca globale per filtrare
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sezione 2 — To-Do List Operativa */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              To-Do List Operativa ({todoItems.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Azioni pianificate in ordine cronologico con completamento rapido
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={moveFilter}
                onChange={(e) => setMoveFilter(e.target.value as MoveFilter)}
                aria-label="Filtra per tipologia di mossa"
                className="min-h-[38px] text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2.5 py-1.5"
              >
                {MOVE_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowCompleted((prev) => !prev)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                showCompleted
                  ? "border-sky-500/50 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300"
                  : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {showCompleted ? "Nascondi completate" : "Mostra completate"}
            </button>
          </div>
        </div>

        {todoItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Nessuna azione operativa trovata per i filtri selezionati.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {visibleTodoItems.map((item: any) => (
              <div
                key={`${item.accountId}_${item.rowId}`}
                className={`p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  item.completata
                    ? "opacity-55 bg-slate-50/50 dark:bg-slate-950/30"
                    : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNeedCenter(
                        item.accountId,
                        item.rowId,
                        "completata",
                        !item.completata
                      )
                    }
                    aria-label={
                      item.completata ? "Segna come da fare" : "Segna come completata"
                    }
                    className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0"
                  >
                    {item.completata ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.accountName}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.needCenterName}
                      </span>
                      {item.tipoMossa && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {item.tipoMossa}
                        </span>
                      )}
                      {item.isOverdue && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                          <AlertTriangle className="w-3 h-3" />
                          Scaduto!
                        </span>
                      )}
                    </div>

                    <p
                      className={`text-xs text-slate-700 dark:text-slate-200 ${
                        item.completata ? "line-through" : ""
                      }`}
                    >
                      {item.prossimaAzione}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-9 sm:pl-0 shrink-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{item.dataScadenzaAzione || "Senza data"}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectAccount(item.accountId)}
                    className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                  >
                    <span>Apri</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {todoItems.length > TODO_DISPLAY_LIMIT && (
              <div className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/30">
                Mostrate le prime {TODO_DISPLAY_LIMIT} di {todoItems.length.toLocaleString("it-IT")}{" "}
                azioni — usa i filtri o la ricerca globale per restringere
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
