import React from "react";
import { Account, NeedCenterRow } from "../types/domain";
import {
  PRESIDIO_ATTUALE,
  ANCORAGGI,
  QUALITA_PIVOT,
  SYSTEM_TRIGGERS,
  formatCurrency
} from "../engine/constants";
import { computeRowDiagnosis, generateStrategicAdvisorPoints } from "../engine/diagnosis";

interface AccountDetailProps {
  accounts: Account[];
  selectedAccountId: string;
  onSelectAccount: (id: string) => void;
  onUpdateNeedCenter: (
    accountId: string,
    ncId: string,
    field: keyof NeedCenterRow,
    value: string
  ) => void;
}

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
        Nessun account disponibile. Crea un nuovo account dalla sidebar.
      </div>
    );
  }

  const advisorPoints = generateStrategicAdvisorPoints(account);
  const sowPct =
    account.potenzialeStimato > 0
      ? ((account.acvAttuale / account.potenzialeStimato) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Account:
          </label>
          <select
            value={account.id}
            onChange={(e) => onSelectAccount(e.target.value)}
            className="text-sm font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white px-3 py-1.5"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.accountName} ({a.kamOwner})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">ACV Attuale</div>
            <div className="font-mono-num text-sm font-bold text-sky-600 dark:text-sky-400">
              {formatCurrency(account.acvAttuale)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Potenziale</div>
            <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(account.potenzialeStimato)}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">SoW</div>
            <div className="font-mono-num text-sm font-bold">{sowPct}%</div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Scadenza</div>
            <div className="font-mono-num text-sm font-semibold">{account.dataScadenzaContratto}</div>
          </div>
        </div>
      </div>

      <div className="advisor-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            AI Strategic Advisor
          </h3>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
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

      <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Matrice 6 Centri di Bisogno
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase font-semibold">
              <tr>
                <th className="px-3 py-3">Centro di Bisogno</th>
                <th className="px-3 py-3">Trigger</th>
                <th className="px-3 py-3">Ancoraggio</th>
                <th className="px-3 py-3">Pivot</th>
                <th className="px-3 py-3">Presidio Attuale</th>
                <th className="px-3 py-3">Diagnosi</th>
                <th className="px-3 py-3">Next Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {account.needCenters.map((nc) => {
                const diag = computeRowDiagnosis(nc, account);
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
                      <span
                        className="inline-block px-2 py-0.5 rounded font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        title={diag.advice}
                      >
                        {diag.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={nc.nextAction || ""}
                        onChange={(e) =>
                          onUpdateNeedCenter(account.id, nc.id, "nextAction", e.target.value)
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
  );
};
