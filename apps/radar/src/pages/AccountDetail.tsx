import React, { useMemo, useState } from "react";
import {
  FileText,
  Mail,
  Clock,
  CheckCircle2,
  MessageSquare,
  Search,
  X,
  ShieldCheck,
  TrendingUp,
  BarChart3,
  Building2,
  Phone,
  Sparkles,
  Users,
  Award,
  ArrowUpRight
} from "lucide-react";
import { Account, ArchetypeBadgeColor, NeedCenterRow, SimilarityAxis } from "../types/domain";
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
import { findSimilarAccounts } from "../engine/similarity";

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
  interactions?: any[];
  onQuickSalesiaPrompt?: (accountId: string, prompt: string) => void;
}

const DIAG_BADGE_CLASSES: Record<string, string> = {
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60",
  emerald: "bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60",
  purple: "bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60",
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
};

const ARCHETYPE_BADGE_CLASSES: Record<ArchetypeBadgeColor, string> = {
  danger: "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60",
  purple: "bg-purple-100 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60",
  info: "bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60",
  slate: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
};

const AXIS_WEIGHT_LABELS: Record<SimilarityAxis, string> = {
  relazionale: "Relazionale (35%)",
  finanziario: "Finanziario (25%)",
  strutturale: "Strutturale (20%)",
  qualitativo: "Qualitativo (20%)"
};

const MAX_VISIBLE_ACCOUNTS = 80;

function formatCompactEuro(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B €`;
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M €`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}K €`;
  return `${Math.round(num).toLocaleString("it-IT")} €`;
}

function getCgsBadgeClass(score?: number | null, label?: string | null): string {
  if (score !== null && score !== undefined && !Number.isNaN(Number(score))) {
    const s = Number(score);
    if (s >= 65) {
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60";
    }
    if (s >= 45) {
      return "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60";
    }
    return "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60";
  }
  const low = (label || "").toLowerCase();
  if (low.includes("buon") || low.includes("ottim") || low.includes("elev")) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60";
  }
  if (low.includes("medi") || low.includes("discret") || low.includes("suff")) {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60";
  }
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700";
}

export const AccountDetail: React.FC<AccountDetailProps> = ({
  accounts,
  selectedAccountId,
  onSelectAccount,
  onUpdateNeedCenter,
  interactions = [],
  onQuickSalesiaPrompt
}) => {
  const [localSearch, setLocalSearch] = useState("");
  const account = accounts.find((a) => a.id === selectedAccountId) || accounts[0];

  const localFilteredAccounts = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => {
      return (
        a.accountName.toLowerCase().includes(q) ||
        (a.piva && a.piva.toLowerCase().includes(q)) ||
        (a.citta && a.citta.toLowerCase().includes(q)) ||
        a.kamOwner.toLowerCase().includes(q) ||
        (a.businessInfo?.gruppo && a.businessInfo.gruppo.toLowerCase().includes(q)) ||
        (a.businessInfo?.provincia && a.businessInfo.provincia.toLowerCase().includes(q)) ||
        (a.businessInfo?.atecoDesc && a.businessInfo.atecoDesc.toLowerCase().includes(q))
      );
    });
  }, [accounts, localSearch]);

  const visibleAccountList = useMemo(() => {
    const slice = localFilteredAccounts.slice(0, MAX_VISIBLE_ACCOUNTS);
    if (account && !slice.some((a) => a.id === account.id)) {
      return [account, ...slice.slice(0, MAX_VISIBLE_ACCOUNTS - 1)];
    }
    return slice;
  }, [localFilteredAccounts, account]);

  const similarityBundle = useMemo(
    () => (account ? findSimilarAccounts(account, accounts, 4) : null),
    [account, accounts]
  );

  if (!account) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Nessun account disponibile. Modifica la ricerca o crea un nuovo account dal menu.
      </div>
    );
  }

  const advisorPoints = generateStrategicAdvisorPoints(account);
  const sowPct =
    account.potenzialeStimato > 0
      ? ((account.acvAttuale / account.potenzialeStimato) * 100).toFixed(1)
      : "0.0";

  const accountTimeline = interactions
    .filter((it) => it && it.account_id === account.id)
    .slice()
    .sort((a, b) => {
      const ta = a?.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b?.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    });

  const handlePreCallBrief = () => {
    onQuickSalesiaPrompt?.(
      account.id,
      `Prepara un Pre-Call Brief executive per ${account.accountName} basato su Need Center aperti, rischi churn, sponsor e battlecard di settore.`
    );
  };

  const handleEmailExecutive = () => {
    onQuickSalesiaPrompt?.(
      account.id,
      `Scrivi un'email executive breve e incisiva per il C-Level / Decision Maker di ${account.accountName} focalizzata sui Need Center prioritari, valore strategico e prossima call.`
    );
  };

  const bi = account.businessInfo;
  const trendVal =
    bi?.trendFatturato !== null && bi?.trendFatturato !== undefined
      ? Number(bi.trendFatturato)
      : null;

  return (
    <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 items-start">
      {/* Desktop Split-View Account List */}
      <aside className="hidden lg:flex lg:w-72 shrink-0 flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden no-print">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Account ({localFilteredAccounts.length.toLocaleString("it-IT")})
            </h3>
            {localFilteredAccounts.length > MAX_VISIBLE_ACCOUNTS && (
              <span className="text-[10px] text-slate-400 dark:text-slate-500">
                Top {visibleAccountList.length}
              </span>
            )}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Filtra lista..."
              aria-label="Filtra lista account"
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch("")}
                aria-label="Cancella filtro lista"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[calc(100vh-14rem)] overflow-y-auto">
          {visibleAccountList.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400 dark:text-slate-500">
              Nessun risultato.
            </div>
          ) : (
            visibleAccountList.map((a) => {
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
            })
          )}
        </div>
      </aside>

      {/* Main Account Detail Panel */}
      <div className="flex-1 w-full min-w-0 space-y-4 sm:space-y-6">
        {/* Mobile Ergonomic Account Selector + Summary Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4">
          {/* Mobile Selector (< lg) */}
          <div className="lg:hidden space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Cerca nella lista account..."
                aria-label="Cerca nella lista account"
                className="w-full min-h-[40px] pl-8 pr-8 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => setLocalSearch("")}
                  aria-label="Cancella filtro lista"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Seleziona Account ({localFilteredAccounts.length.toLocaleString("it-IT")})
                </label>
                {localFilteredAccounts.length > MAX_VISIBLE_ACCOUNTS && (
                  <span className="text-[10px] text-slate-400">
                    Mostrati {visibleAccountList.length}
                  </span>
                )}
              </div>
              <select
                value={account.id}
                onChange={(e) => onSelectAccount(e.target.value)}
                className="w-full min-h-[44px] text-sm font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white px-3"
              >
                {visibleAccountList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.accountName} ({a.kamOwner})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {visibleAccountList.map((a) => {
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

            {onQuickSalesiaPrompt && (
              <div className="grid grid-cols-2 gap-2 pt-1 no-print">
                <button
                  type="button"
                  onClick={handlePreCallBrief}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  Pre-Call Brief
                </button>
                <button
                  type="button"
                  onClick={handleEmailExecutive}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  Email Executive
                </button>
              </div>
            )}
          </div>

          {/* Desktop Account Title */}
          <div className="hidden lg:flex items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {account.accountName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                KAM: {account.kamOwner} · {account.clusterAteco} · Fatturato: {account.fatturatoAzienda}
              </p>
            </div>
            {onQuickSalesiaPrompt && (
              <div className="flex items-center gap-2 shrink-0 no-print">
                <button
                  type="button"
                  onClick={handlePreCallBrief}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Pre-Call Brief
                </button>
                <button
                  type="button"
                  onClick={handleEmailExecutive}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Executive
                </button>
              </div>
            )}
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

        {/* Business Information Panel */}
        {bi && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Business Information
                </h3>
              </div>
              {account.piva && (
                <span className="text-[11px] font-mono-num font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  P.IVA {account.piva}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              {/* 1. Affidabilità (CGS) */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Affidabilità (CGS)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getCgsBadgeClass(
                      bi.cgsScore,
                      bi.cgsLabel
                    )}`}
                  >
                    {bi.cgsLabel || "N/D"}
                    {bi.cgsScore !== null && bi.cgsScore !== undefined
                      ? ` (${Math.round(Number(bi.cgsScore))}/100)`
                      : ""}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Eventi Negativi</span>
                  <span
                    className={`font-semibold ${
                      !bi.eventiNegativi || bi.eventiNegativi.toLowerCase() === "assenti"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {bi.eventiNegativi || "—"}
                  </span>
                </div>
              </div>

              {/* 2. Economico-Finanziari */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <TrendingUp className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    Economico-Finanziari
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase text-slate-400 font-semibold">
                      Fatturato
                    </span>
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {account.fatturatoAzienda}
                    </span>
                    {trendVal !== null && !Number.isNaN(trendVal) && (
                      <span
                        className={`font-mono-num font-bold px-1.5 py-0.5 rounded text-[11px] ${
                          trendVal >= 0
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                            : "bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300"
                        }`}
                      >
                        {trendVal >= 0 ? `+${trendVal.toFixed(1)}%` : `${trendVal.toFixed(1)}%`}
                      </span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">EBITDA</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {formatCompactEuro(bi.ebitda)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">PFN</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {formatCompactEuro(bi.pfn)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">DSCR</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.dscr !== null && bi.dscr !== undefined ? Number(bi.dscr).toFixed(2) : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">PFN / EBITDA</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.pfnEbitda !== null && bi.pfnEbitda !== undefined
                        ? Number(bi.pfnEbitda).toFixed(2)
                        : "—"}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <div className="text-[10px] uppercase text-slate-400">Patrimonio Netto</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {formatCompactEuro(bi.patrimonioNetto)}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Dimensione & Score */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <BarChart3 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  Dimensione &amp; Score
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Dipendenti</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {account.dipendenti !== undefined && account.dipendenti !== null
                        ? account.dipendenti.toLocaleString("it-IT")
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Innovation</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.innovationScore !== null && bi.innovationScore !== undefined
                        ? `${bi.innovationScore}/100`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">ESG Score</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.esgpScore !== null && bi.esgpScore !== undefined
                        ? Number(bi.esgpScore).toFixed(1)
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Mercati Esteri</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.mercatiEsteri !== null && bi.mercatiEsteri !== undefined
                        ? `${bi.mercatiEsteri}%`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Web Centrality</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.webCentrality !== null && bi.webCentrality !== undefined
                        ? `${bi.webCentrality}/100`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Certificazioni</div>
                    <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {bi.numCertificazioni !== null && bi.numCertificazioni !== undefined
                        ? bi.numCertificazioni
                        : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Anagrafica & Contatti */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Building2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Anagrafica &amp; Contatti
                </div>
                <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">ATECO</span>
                    <span className="text-right font-medium text-slate-800 dark:text-slate-200">
                      {bi.atecoCode ? `${bi.atecoCode} — ` : ""}
                      {bi.atecoDesc || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Gruppo</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {bi.gruppo || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Titolare Effettivo</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {bi.titolareEffettivo || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Anno Costituzione</span>
                    <span className="font-mono-num font-medium text-slate-800 dark:text-slate-200">
                      {bi.annoCostituzione || "—"}
                    </span>
                  </div>
                  {(bi.email || bi.telefono) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1.5">
                      {bi.email && (
                        <a
                          href={`mailto:${bi.email}`}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 font-medium transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[180px]">{bi.email}</span>
                        </a>
                      )}
                      {bi.telefono && (
                        <a
                          href={`tel:${bi.telefono.replace(/\s+/g, "")}`}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 font-mono-num font-medium transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" />
                          <span>{bi.telefono}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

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

        {/* Archetipo Strategico & Account Gemelli */}
        {similarityBundle && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 shadow-sm space-y-4">
            {/* Card Archetipo Strategico */}
            <div className="p-3.5 sm:p-4 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Archetipo Strategico
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      ARCHETYPE_BADGE_CLASSES[similarityBundle.archetype.badgeColor] ||
                      ARCHETYPE_BADGE_CLASSES.slate
                    }`}
                  >
                    {similarityBundle.archetype.label}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-num font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Confidence {Math.round(similarityBundle.archetype.confidence)}%
                  </span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {similarityBundle.archetype.strategySummary}
              </p>
            </div>

            {/* Lista Account Gemelli ("Perché è simile") */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    Account Gemelli — Perché è simile (Top {similarityBundle.matches.length})
                  </h4>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                  Calcolo live su {accounts.length.toLocaleString("it-IT")} account
                </span>
              </div>

              {similarityBundle.matches.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/50 text-xs text-slate-500 dark:text-slate-400">
                  Nessun account gemello disponibile nel portafoglio corrente.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {similarityBundle.matches.map((match) => (
                    <div
                      key={match.targetAccountId}
                      className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectAccount(match.targetAccountId)}
                            className="group text-left inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 hover:underline min-w-0"
                          >
                            <span className="truncate">{match.targetAccountName}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-70 group-hover:opacity-100" />
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono-num font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                              {Math.round(match.similarityPct)}%
                            </span>
                            {match.isSuccessModel && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                                <Award className="w-3 h-3 shrink-0" />
                                Modello L1/L2
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Driver esplicativi */}
                        <div className="space-y-1.5">
                          {match.topDrivers && match.topDrivers.length > 0
                            ? match.topDrivers.map((drv, idx) => (
                                <div
                                  key={`${match.targetAccountId}-drv-${idx}`}
                                  className="text-[11px] leading-snug text-slate-700 dark:text-slate-300 flex flex-col gap-0.5"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                                      {AXIS_WEIGHT_LABELS[drv.axis] || drv.label} · {Math.round(drv.scorePct)}%
                                    </span>
                                  </div>
                                  <span className="text-slate-600 dark:text-slate-300">
                                    {drv.explanation}
                                  </span>
                                </div>
                              ))
                            : match.drivers.map((drvText, idx) => (
                                <div
                                  key={`${match.targetAccountId}-d-${idx}`}
                                  className="text-[11px] leading-snug text-slate-600 dark:text-slate-300"
                                >
                                  • {drvText}
                                </div>
                              ))}
                        </div>
                      </div>

                      {match.winningPlaybook && (
                        <div className="p-2 rounded-lg bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] leading-snug text-emerald-900 dark:text-emerald-200">
                          <strong className="font-semibold">Playbook replicabile:</strong>{" "}
                          {match.winningPlaybook}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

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

        {/* Timeline & Note dal Campo */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Timeline &amp; Note dal Campo
              </h3>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {accountTimeline.length}
            </span>
          </div>

          {accountTimeline.length === 0 ? (
            <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Nessuna interazione registrata per questo account. Usa Salesia AI per dettare un verbatim o generare un brief.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {accountTimeline.map((item: any, idx: number) => {
                const ncMatch = account.needCenters.find((n) => n.id === item.need_center_id);
                const ncLabel = ncMatch?.name || item.encoded_patch?.need_center_name || "";
                const dateLabel = item.created_at
                  ? (() => {
                      const d = new Date(item.created_at);
                      return Number.isNaN(d.getTime())
                        ? String(item.created_at)
                        : d.toLocaleString("it-IT", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          });
                    })()
                  : "Adesso";
                const noteText =
                  item.verbatim_text || item.user_message || item.assistant_reply || "—";
                const isApplied = Boolean(item.applied);

                return (
                  <div key={item.id || idx} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                          {dateLabel}
                        </span>
                        {ncLabel && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/60 text-sky-700 dark:text-sky-300 text-[11px] font-semibold">
                            {ncLabel}
                          </span>
                        )}
                      </div>
                      {isApplied ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                          <CheckCircle2 className="w-3 h-3" />
                          Applicato
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          <MessageSquare className="w-3 h-3" />
                          Nota
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {noteText}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
