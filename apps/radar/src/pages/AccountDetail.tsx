import React from "react";
import { Account, NeedCenterRow } from "../types/domain";
import {
  PRESIDIO_ATTUALE,
  ANCORAGGI,
  QUALITA_PIVOT,
  SYSTEM_TRIGGERS,
  formatCurrency
} from "../engine/constants";
import {
  computeRowDiagnosis,
  generateStrategicAdvisorPoints,
  isMissingRefusalDetail
} from "../engine/diagnosis";

interface AccountDetailProps {
  accounts: Account[];
  selectedAccountId: string;
  onSelectAccount: (id: string) => void;
  onUpdateNeedCenter: (
    accountId: string,
    ncId: string,
    field: keyof NeedCenterRow,
    value: string | boolean
  ) => void;
}

const DIAG_BADGE_CLASSES: Record<string, string> = {
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60",
  emerald: "bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60",
  purple: "bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60",
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
};

export const AccountDetail: React.FC<AccountDetailProps> = ({
  accounts,
  selectedAccountId,
  onSelectAccount,
  onUpdateNeedCenter
}) => {
  const account = accounts.find((a) => a.id === selectedAccountId) || accounts[0];
  if (!account) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Nessun account disponibile. Crea un nuovo account dal menu.
      </div>
    );
  }

  const advisorPoints = generateStrategicAdvisorPoints(account);
  const sowPct =
    account.potenzialeStimato > 0
      ? ((account.acvAttuale / account.potenzialeStimato) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 items-start">
      {/* Desktop Split-View Account List */}
      <aside className="hidden lg:flex lg:w-72 shrink-0 flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden no-print">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Account ({accounts.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[calc(100vh-12rem)] overflow-y-auto">
          {accounts.map((a) => {
            const active = a.id === account.id;
            const aSow =
              a.potenzialeStimato > 0
                ? ((a.acvAttuale / a.potenzialeStimato) * 100).toFixed(0)
                : "0";
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onSelectAccount(a.id)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  active
                    ? "bg-sky-50 dark:bg-sky-950/50 border-l-2 border-sky-600"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold truncate ${
                      active ? "text-sky-700 dark:text-sky-400" : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {a.accountName}
                  </span>
                  <span className="text-[10px] font-mono-num font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    {aSow}%
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{a.kamOwner}</span>
                  <span className="font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                    {formatCurrency(a.acvAttuale)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Account Detail Panel */}
      <div className="flex-1 w-full min-w-0 space-y-4 sm:space-y-6">
        {/* Mobile Ergonomic Account Selector + Summary Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4">
          {/* Mobile Selector (< lg) */}
          <div className="lg:hidden space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                Seleziona Account
              </label>
              <select
                value={account.id}
                onChange={(e) => onSelectAccount(e.target.value)}
                className="w-full min-h-[44px] text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white px-3"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.accountName} ({a.kamOwner})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {accounts.map((a) => {
                const active = a.id === account.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onSelectAccount(a.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      active
                        ? "bg-sky-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {a.accountName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Account Title */}
          <div className="hidden lg:flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {account.accountName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                KAM: {account.kamOwner} · {account.clusterAteco} · Fatturato: {account.fatturatoAzienda}
              </p>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">ACV Attuale</div>
              <div className="font-mono-num text-sm font-bold text-sky-600 dark:text-sky-400 mt-0.5">
                {formatCurrency(account.acvAttuale)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Potenziale</div>
              <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatCurrency(account.potenzialeStimato)}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">SoW</div>
              <div className="font-mono-num text-sm font-bold mt-0.5">{sowPct}%</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Scadenza</div>
              <div className="font-mono-num text-sm font-semibold mt-0.5">
                {account.dataScadenzaContratto}
              </div>
            </div>
          </div>
        </div>

        {/* AI Strategic Advisor */}
        <div className="advisor-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              AI Strategic Advisor
            </h3>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
              Analisi Attiva
            </span>
          </div>
          <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            {advisorPoints.map((pt: any, i: number) => (
              <li key={i} className="leading-relaxed">
                <strong className="text-slate-900 dark:text-white">{pt.title || pt.type}:</strong>{" "}
                {pt.text}
              </li>
            ))}
          </ul>
        </div>

        {/* Matrice 6 Centri di Bisogno */}
        <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Matrice 6 Centri di Bisogno
            </h3>
          </div>

          {/* Mobile Cards (< md) */}
          <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
            {account.needCenters.map((nc) => {
              const diag = computeRowDiagnosis(nc, account);
              const badgeCls = DIAG_BADGE_CLASSES[diag.level] || DIAG_BADGE_CLASSES.slate;
              const missingRefusal = isMissingRefusalDetail(nc);
              return (
                <div key={nc.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {nc.name}
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full font-semibold text-[11px] ${badgeCls}`}
                      title={diag.advice}
                    >
                      {diag.label}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        System Trigger
                      </label>
                      <select
                        value={nc.systemTrigger}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "systemTrigger", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        {SYSTEM_TRIGGERS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Ancoraggio
                      </label>
                      <select
                        value={nc.ancoraggio}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "ancoraggio", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        {ANCORAGGI.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                      {missingRefusal && (
                        <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                          ⚠️ Chi ha detto no? Specifica referente/motivo
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Qualità Pivot
                      </label>
                      <select
                        value={nc.qualitaPivot}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "qualitaPivot", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        {QUALITA_PIVOT.map((q) => (
                          <option key={q} value={q}>
                            {q}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Presidio Attuale
                      </label>
                      <select
                        value={nc.presidioAttuale}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "presidioAttuale", e.target.value)
                        }
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        {PRESIDIO_ATTUALE.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Barriera / Leva
                      </label>
                      <input
                        type="text"
                        value={nc.barrieraLeva || ""}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "barrieraLeva", e.target.value)
                        }
                        placeholder="Referente, motivo o leva..."
                        className={`w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border text-xs text-slate-900 dark:text-white ${
                          missingRefusal
                            ? "border-amber-500 ring-1 ring-amber-400/50"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Next Action
                      </label>
                      <input
                        type="text"
                        value={nc.prossimaAzione ?? nc.nextAction ?? ""}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "prossimaAzione", e.target.value)
                        }
                        placeholder="Azione..."
                        className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (md:) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase font-semibold">
                <tr>
                  <th className="px-3 py-3">Centro di Bisogno</th>
                  <th className="px-3 py-3">Trigger</th>
                  <th className="px-3 py-3">Ancoraggio</th>
                  <th className="px-3 py-3">Pivot</th>
                  <th className="px-3 py-3">Presidio Attuale</th>
                  <th className="px-3 py-3">Barriera / Leva</th>
                  <th className="px-3 py-3">Diagnosi</th>
                  <th className="px-3 py-3">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {account.needCenters.map((nc) => {
                  const diag = computeRowDiagnosis(nc, account);
                  const badgeCls = DIAG_BADGE_CLASSES[diag.level] || DIAG_BADGE_CLASSES.slate;
                  const missingRefusal = isMissingRefusalDetail(nc);
                  return (
                    <tr key={nc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                        {nc.name}
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={nc.systemTrigger}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "systemTrigger", e.target.value)
                          }
                          className="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          {SYSTEM_TRIGGERS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={nc.ancoraggio}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "ancoraggio", e.target.value)
                          }
                          className="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          {ANCORAGGI.map((a) => (
                            <option key={a} value={a}>
                              {a}
                            </option>
                          ))}
                        </select>
                        {missingRefusal && (
                          <div className="mt-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                            ⚠️ Chi ha detto no? Specifica referente/motivo
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={nc.qualitaPivot}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "qualitaPivot", e.target.value)
                          }
                          className="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          {QUALITA_PIVOT.map((q) => (
                            <option key={q} value={q}>
                              {q}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          value={nc.presidioAttuale}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "presidioAttuale", e.target.value)
                          }
                          className="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          {PRESIDIO_ATTUALE.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={nc.barrieraLeva || ""}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "barrieraLeva", e.target.value)
                          }
                          placeholder="Referente/motivo..."
                          className={`w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border text-[11px] ${
                            missingRefusal
                              ? "border-amber-500 ring-1 ring-amber-400/50"
                              : "border-slate-200 dark:border-slate-700"
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${badgeCls}`}
                          title={diag.advice}
                        >
                          {diag.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={nc.prossimaAzione ?? nc.nextAction ?? ""}
                          onChange={(e) =>
                            onUpdateNeedCenter(account.id, nc.id, "prossimaAzione", e.target.value)
                          }
                          placeholder="Azione..."
                          className="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
