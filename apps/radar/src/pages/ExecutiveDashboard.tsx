import React from "react";
import { Account, Snapshot } from "../types/domain";
import {
  computeDashboardKPIs,
  computeChartData,
  computeSnapshotDelta,
  computeAccountRelScore
} from "../engine/kpi";
import { formatCurrency } from "../engine/constants";
import { KpiCard } from "../components/common/KpiCard";
import { PresidioChart } from "../components/charts/PresidioChart";
import { BubbleMatrix } from "../components/charts/BubbleMatrix";

interface ExecutiveDashboardProps {
  accounts: Account[];
  snapshots: Snapshot[];
  onSelectAccount: (accountId: string) => void;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({
  accounts,
  snapshots,
  onSelectAccount
}) => {
  const kpi = computeDashboardKPIs(accounts);
  const chartData = computeChartData(accounts);
  const delta = computeSnapshotDelta(kpi, snapshots);

  const bubblePoints = accounts.map((acc) => {
    const relScore = computeAccountRelScore(acc);
    const hasRisk = acc.needCenters.some(
      (nc) =>
        (nc.presidioAttuale === "Proprietario - Avanzato" ||
          nc.presidioAttuale === "Proprietario - Base/Parziale") &&
        (nc.qualitaPivot === "Ostile" || nc.ancoraggio === "L3 - Tecnico / Operativo")
    );
    return {
      id: acc.id,
      label: acc.accountName,
      x: relScore,
      y: acc.acvAttuale,
      r: acc.potenzialeStimato,
      isRisk: hasRisk
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="ACV Attuale Portafoglio"
          value={formatCurrency(kpi.totalACV)}
          subtitle={`${accounts.length} account attivi`}
          delta={
            delta.hasSnapshot && delta.deltaACV !== undefined
              ? `${delta.deltaACV >= 0 ? "+" : ""}${formatCurrency(delta.deltaACV)}`
              : null
          }
          deltaPositive={!delta.hasSnapshot || (delta.deltaACV ?? 0) >= 0}
        />
        <KpiCard
          title="Potenziale & Whitespace"
          value={formatCurrency(kpi.whitespacePipeline)}
          subtitle={`Potenziale tot: ${formatCurrency(kpi.totalPotenziale)}`}
          accentClass="text-emerald-600 dark:text-emerald-400"
        />
        <KpiCard
          title="Share of Wallet (SoW)"
          value={`${kpi.avgSoW.toFixed(1)}%`}
          subtitle="Media ponderata portafoglio"
          delta={
            delta.hasSnapshot && delta.deltaSoW !== undefined
              ? `${delta.deltaSoW >= 0 ? "+" : ""}${delta.deltaSoW.toFixed(1)}pp`
              : null
          }
          deltaPositive={!delta.hasSnapshot || (delta.deltaSoW ?? 0) >= 0}
          accentClass="text-indigo-600 dark:text-indigo-400"
        />
        <KpiCard
          title="ACV a Rischio Churn"
          value={formatCurrency(kpi.churnRiskValue)}
          subtitle={`${kpi.churnRiskCount} account con alert`}
          accentClass="text-rose-600 dark:text-rose-400"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PresidioChart labels={chartData.presidio.labels} series={chartData.presidio.series} />
        <BubbleMatrix points={bubblePoints} onSelectAccount={onSelectAccount} />
      </div>

      <div className="print-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Portafoglio Account — Sintesi Esecutiva
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Clicca un account per aprire la matrice
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 uppercase font-semibold">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">KAM</th>
                <th className="px-4 py-3">Cluster</th>
                <th className="px-4 py-3 text-right">ACV Attuale</th>
                <th className="px-4 py-3 text-right">Potenziale</th>
                <th className="px-4 py-3 text-right">SoW %</th>
                <th className="px-4 py-3">Scadenza</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {accounts.map((acc) => {
                const sow =
                  acc.potenzialeStimato > 0
                    ? ((acc.acvAttuale / acc.potenzialeStimato) * 100).toFixed(1)
                    : "0.0";
                return (
                  <tr
                    key={acc.id}
                    onClick={() => onSelectAccount(acc.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {acc.accountName}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{acc.kamOwner}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{acc.clusterAteco}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-sky-600 dark:text-sky-400">
                      {formatCurrency(acc.acvAttuale)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num text-slate-600 dark:text-slate-300">
                      {formatCurrency(acc.potenzialeStimato)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold">{sow}%</td>
                    <td className="px-4 py-3 font-mono-num text-slate-500 dark:text-slate-400">
                      {acc.dataScadenzaContratto}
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
