/**
 * View Renderers for Sidebar, Global Filter Bar, 4 Tabs, and New Account Modal
 * Conforms to shared_state/ui/ui_contract.md (v1.0.0)
 */

import {
  KAM_OWNERS,
  CLUSTER_ATECO,
  PANIER_TYPES,
  NEED_CENTER_NAMES,
  ANCORAGGI,
  QUALITA_PIVOT,
  STATO_NEED,
  PRESIDIO_ATTUALE,
  TIPO_MOSSE,
  formatCurrency,
  formatPercent,
  escapeHtml
} from "../engine/constants.js";
import {
  computeRowDiagnosis,
  isMissingRefusalDetail,
  generateStrategicAdvisorPoints
} from "../engine/diagnosis.js";
import {
  computeAccountSoW,
  hasAccountSponsor,
  computeDashboardKPIs,
  computeSnapshotDelta,
  computeSidebarCounts,
  computeRadarQuadrants,
  computeTodoList
} from "../engine/kpi.js";

function getPanierBadgeClass(panier) {
  switch (panier) {
    case "Top 10 Revenue":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30";
    case "Scadenza < 6 Mesi":
      return "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30";
    case "Sleeping Giant":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30";
    default:
      return "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30";
  }
}

function getDiagnosisBadgeClass(level) {
  switch (level) {
    case "danger":
      return "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/40";
    case "success":
      return "bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/40";
    case "emerald":
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/40";
    case "warning":
      return "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40";
    case "purple":
      return "bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/40";
    default:
      return "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30";
  }
}

function getAdvisorCardClass(type) {
  switch (type) {
    case "danger":
      return "border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100";
    case "emerald":
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100";
    case "success":
      return "border-sky-500/40 bg-sky-500/10 text-sky-900 dark:text-sky-100";
    case "warning":
      return "border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-100";
    case "purple":
      return "border-purple-500/40 bg-purple-500/10 text-purple-900 dark:text-purple-100";
    default:
      return "border-slate-400/30 bg-slate-500/10 text-slate-800 dark:text-slate-200";
  }
}

export function renderSidebar(state, filteredAccounts) {
  const counts = computeSidebarCounts(state.accounts, filteredAccounts);
  const isDark = state.theme !== "light";

  const navItems = [
    { id: "tab1", label: "1. Executive Radar & BI", icon: "bar-chart-3", badge: null },
    {
      id: "tab2",
      label: "2. Matrice Operativa KAM",
      icon: "table-2",
      badge: { text: counts.tab2Count, cls: "bg-sky-500/20 text-sky-400" }
    },
    {
      id: "tab3",
      label: "3. Radar Opportunità & Rischi",
      icon: "radar",
      badge: { text: counts.tab3AlertCount, cls: "bg-rose-500/20 text-rose-400" }
    },
    {
      id: "tab4",
      label: "4. To-Do List & Similarity",
      icon: "check-square",
      badge: { text: counts.tab4OpenTodoCount, cls: "bg-emerald-500/20 text-emerald-400" }
    }
  ];

  return `
    <aside class="w-64 lg:w-72 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between min-h-screen sticky top-0 h-screen print:hidden no-print">
      <div class="p-4 space-y-5 overflow-y-auto">
        <!-- Brand Header -->
        <div class="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center text-white font-extrabold text-lg shadow-lg shadow-sky-500/20">
            C
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-bold text-slate-900 dark:text-white text-sm truncate">Segmento Corporate</span>
              <span class="px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-500/30">Radar</span>
            </div>
            <p class="text-xs text-slate-500 dark:text-slate-400 truncate">Account Intelligence B2B</p>
          </div>
        </div>

        <!-- Widget Metodo 25 Top Account (10+10+5) -->
        <div class="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/70">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Metodo 25 Top Account (10+10+5)
          </div>
          <div class="grid grid-cols-3 gap-1.5 text-center">
            <div class="rounded-lg p-1.5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700">
              <div class="font-mono-num text-sm font-bold text-amber-500">${counts.panierCounts.revenue}</div>
              <div class="text-[10px] text-slate-500 dark:text-slate-400">Revenue</div>
            </div>
            <div class="rounded-lg p-1.5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700">
              <div class="font-mono-num text-sm font-bold text-rose-500">${counts.panierCounts.scadenza6Mesi}</div>
              <div class="text-[10px] text-slate-500 dark:text-slate-400">&lt;6 Mesi</div>
            </div>
            <div class="rounded-lg p-1.5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700">
              <div class="font-mono-num text-sm font-bold text-emerald-500">${counts.panierCounts.sleeping}</div>
              <div class="text-[10px] text-slate-500 dark:text-slate-400">Sleeping</div>
            </div>
          </div>
        </div>

        <!-- Navigation Menu -->
        <nav class="space-y-1.5" aria-label="Navigazione principale">
          ${navItems
            .map((item) => {
              const active = state.activeTab === item.id;
              return `
                <button
                  type="button"
                  data-nav-tab="${item.id}"
                  class="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-xs font-medium transition-all ${
                    active
                      ? "bg-sky-600 text-white shadow-md shadow-sky-600/20"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                  }"
                >
                  <span class="flex items-center gap-2.5 min-w-0">
                    <i data-lucide="${item.icon}" class="w-4 h-4 shrink-0"></i>
                    <span class="truncate">${item.label}</span>
                  </span>
                  ${
                    item.badge
                      ? `<span class="font-mono-num px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          active ? "bg-white/20 text-white" : item.badge.cls
                        }">${item.badge.text}</span>`
                      : ""
                  }
                </button>
              `;
            })
            .join("")}
        </nav>
      </div>

      <!-- Bottom Utility Area -->
      <div class="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
        <div class="flex items-center justify-between px-2 py-1 text-[11px]">
          ${
            state.syncStatus === "syncing"
              ? `<span class="flex items-center gap-1.5 font-medium text-sky-500">
                  <span class="w-2 h-2 rounded-full bg-sky-500 animate-ping"></span>
                  Supabase Master • Syncing...
                </span>`
              : state.syncStatus === "offline"
              ? `<span class="flex items-center gap-1.5 font-medium text-amber-500">
                  <span class="w-2 h-2 rounded-full bg-amber-500"></span>
                  Offline Mirror
                </span>`
              : `<span class="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Supabase Master • Synced
                </span>`
          }
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="manualSupabaseSync()" title="Risincronizza con Supabase Master" class="text-slate-400 hover:text-sky-500 transition">
              <i data-lucide="refresh-cw" class="w-3 h-3"></i>
            </button>
            <span class="font-mono-num text-slate-400">v2.9</span>
          </div>
        </div>

        <button
          type="button"
          onclick="toggleDarkMode()"
          class="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
        >
          <span class="flex items-center gap-2">
            <i data-lucide="${isDark ? "sun" : "moon"}" class="w-3.5 h-3.5"></i>
            <span>${isDark ? "Tema Chiaro" : "Tema Scuro"}</span>
          </span>
          <span class="text-[10px] uppercase tracking-wider opacity-75">${isDark ? "DARK" : "LIGHT"}</span>
        </button>

        <button
          type="button"
          onclick="saveSnapshot()"
          class="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 transition"
        >
          <i data-lucide="camera" class="w-3.5 h-3.5"></i>
          <span>Salva Snapshot</span>
        </button>

        <div class="grid grid-cols-2 gap-2">
          <button
            type="button"
            onclick="exportDataJSON()"
            class="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500/20 transition"
          >
            <i data-lucide="download" class="w-3.5 h-3.5"></i>
            <span>Esporta JSON</span>
          </button>
          <button
            type="button"
            onclick="importDataJSON()"
            class="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/20 transition"
          >
            <i data-lucide="upload" class="w-3.5 h-3.5"></i>
            <span>Importa JSON</span>
          </button>
        </div>

        <button
          type="button"
          onclick="confirmResetData()"
          class="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 transition"
        >
          <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
          <span>Ripristina Dati Demo</span>
        </button>
        <input type="file" id="import-json-input" accept=".json,application/json" class="hidden" />
      </div>
    </aside>
  `;
}

export function renderFilterBar(state) {
  const f = state.filters;
  return `
    <header id="global-filter-bar" class="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-5 py-3 print:hidden no-print">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div class="relative flex-1 min-w-[200px] max-w-xs">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input
              id="filter-search"
              type="text"
              value="${escapeHtml(f.search)}"
              placeholder="Cerca Ragione Sociale, P.IVA o Città..."
              class="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select id="filter-kam" class="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500">
            <option value="ALL" ${f.kam === "ALL" ? "selected" : ""}>Tutti i KAM</option>
            ${KAM_OWNERS.map((k) => `<option value="${escapeHtml(k)}" ${f.kam === k ? "selected" : ""}>${escapeHtml(k)}</option>`).join("")}
          </select>

          <select id="filter-panier" class="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500">
            <option value="ALL" ${f.panier === "ALL" ? "selected" : ""}>Tutti i Panieri</option>
            ${PANIER_TYPES.map((p) => `<option value="${escapeHtml(p)}" ${f.panier === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
          </select>

          <select id="filter-cluster" class="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500">
            <option value="ALL" ${f.cluster === "ALL" ? "selected" : ""}>Tutti i Settori</option>
            ${CLUSTER_ATECO.map((c) => `<option value="${escapeHtml(c)}" ${f.cluster === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
          </select>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onclick="toggleSalesiaDrawer()"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white shadow-sm transition"
          >
            <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
            <span>Salesia AI</span>
          </button>
          <button
            type="button"
            onclick="openNewAccountModal()"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-sm transition"
          >
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
            <span>Nuovo Account</span>
          </button>
          <button
            type="button"
            onclick="window.print()"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
            <span>Stampa / Salva PDF</span>
          </button>
        </div>
      </div>
    </header>
  `;
}

function renderDeltaBadge(val, isCurrency = true, invertGood = false) {
  const num = Number(val) || 0;
  const sign = num > 0 ? "+" : "";
  const formatted = isCurrency ? `${sign}${formatCurrency(num)}` : `${sign}${num}%`;
  let cls = "bg-slate-500/10 text-slate-500 dark:text-slate-400";
  if (num !== 0) {
    const isPositiveGood = invertGood ? num < 0 : num > 0;
    cls = isPositiveGood
      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
      : "bg-rose-500/15 text-rose-600 dark:text-rose-300";
  }
  return `<span class="font-mono-num px-1.5 py-0.5 rounded text-[10px] font-semibold ${cls}">Δ ${formatted}</span>`;
}

export function renderTab1(filteredAccounts, snapshots = []) {
  const kpi = computeDashboardKPIs(filteredAccounts);
  const delta = computeSnapshotDelta(kpi, snapshots);
  const sowWidth = Math.min(100, Math.max(0, kpi.avgSoW));

  return `
    <section class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 class="text-xl font-bold text-slate-900 dark:text-white">Executive Radar &amp; BI Dashboard</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">Analisi portafoglio filtrato (${filteredAccounts.length} account Corporate)${delta.hasSnapshot ? ` • Δ vs snapshot ${escapeHtml(delta.latestDateISO)}` : ""}</p>
        </div>
      </div>

      <!-- 4 KPI Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <!-- Card 1 -->
        <div class="kpi-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>ACV Gestito vs Potenziale</span>
            <i data-lucide="wallet" class="w-4 h-4 text-sky-500"></i>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              ${formatCurrency(kpi.totalACV)}
            </div>
            ${delta.hasSnapshot ? renderDeltaBadge(delta.deltaACV, true, false) : ""}
          </div>
          <div class="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
            su ${formatCurrency(kpi.totalPotenziale)} potenziali
          </div>
          <div class="mt-3">
            <div class="flex items-center justify-between text-[11px] mb-1">
              <span class="text-slate-500 dark:text-slate-400">Share of Wallet Medio</span>
              <span class="font-mono-num font-bold text-sky-500">${formatPercent(kpi.avgSoW)}</span>
            </div>
            <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div class="h-full bg-sky-500 rounded-full" style="width: ${sowWidth.toFixed(1)}%"></div>
            </div>
          </div>
        </div>

        <!-- Card 2: Account Risk vs Line Risk -->
        <div class="kpi-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Valore a Rischio Churn (€)</span>
            <i data-lucide="shield-alert" class="w-4 h-4 text-rose-500"></i>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="font-mono-num text-xl font-bold text-rose-600 dark:text-rose-400">
              ${formatCurrency(kpi.churnRiskValue)}
            </div>
            ${delta.hasSnapshot ? renderDeltaBadge(delta.deltaChurn, true, true) : ""}
          </div>
          <div class="mt-2 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30 font-mono-num">
              Account Risk: ${kpi.churnRiskCount} senza L1/L2
            </span>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span class="text-amber-600 dark:text-amber-400 font-medium">Line Risk (protetti L1/L2):</span>
            <span class="font-mono-num font-semibold text-slate-700 dark:text-slate-200">${formatCurrency(kpi.lineRiskValue)} (${kpi.lineRiskCount})</span>
          </div>
        </div>

        <!-- Card 3 -->
        <div class="kpi-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Pipeline Whitespace (€)</span>
            <i data-lucide="flame" class="w-4 h-4 text-emerald-500"></i>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="font-mono-num text-xl font-bold text-emerald-600 dark:text-emerald-400">
              ${formatCurrency(kpi.whitespacePipeline)}
            </div>
            ${delta.hasSnapshot ? renderDeltaBadge(delta.deltaWhitespace, true, false) : ""}
          </div>
          <div class="mt-3 flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 font-mono-num">
              🔥 ${kpi.activeAlertsCount} Alert Alto Potenziale
            </span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            Vincolata al residuo reale per account
          </p>
        </div>

        <!-- Card 4 -->
        <div class="kpi-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Indice di Comfort Zone</span>
            <i data-lucide="compass" class="w-4 h-4 text-amber-500"></i>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="font-mono-num text-xl font-bold text-amber-600 dark:text-amber-400">
              ${kpi.comfortZoneIndex}%
            </div>
            ${delta.hasSnapshot ? renderDeltaBadge(delta.deltaComfort, false, true) : ""}
          </div>
          <div class="mt-3 flex items-center justify-between text-xs">
            <span class="text-slate-600 dark:text-slate-300">Inesplorati: <strong class="font-mono-num text-amber-500">${kpi.unexploredCount}</strong></span>
            <span class="text-slate-600 dark:text-slate-300">Rifiuti Reali: <strong class="font-mono-num text-rose-500">${kpi.directRefusalCount}</strong></span>
          </div>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            Quota di vuoti non ancora affrontati sul totale vuoti
          </p>
        </div>
      </div>

      <!-- 4 Charts -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="chart-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white mb-3">1. Presidio dei 6 Centri di Bisogno</h2>
          <div class="h-72 relative">
            <canvas id="chart-presidio-nc"></canvas>
          </div>
        </div>

        <div class="chart-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <h2 class="text-sm font-semibold text-slate-900 dark:text-white">2. Matrice Share of Wallet vs Solidità Relazionale</h2>
            <span class="text-[11px] text-slate-500 dark:text-slate-400">Dimensione = ACV</span>
          </div>
          <div class="h-72 relative">
            <canvas id="chart-sow-matrix"></canvas>
          </div>
        </div>

        <div class="chart-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white mb-3">3. Analisi &ldquo;Spazi Vuoti&rdquo; per KAM</h2>
          <div class="h-72 relative">
            <canvas id="chart-kam-gaps"></canvas>
          </div>
        </div>

        <div class="chart-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white mb-3">4. Shadow Market Share</h2>
          <div class="h-72 relative">
            <canvas id="chart-shadow-share"></canvas>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderTab2(state, filteredAccounts) {
  if (filteredAccounts.length === 0) {
    return `
      <div class="rounded-xl p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <p class="text-sm text-slate-500 dark:text-slate-400">Nessun account corrisponde ai filtri selezionati.</p>
      </div>
    `;
  }

  let selected = filteredAccounts.find((a) => a.id === state.selectedAccountId);
  if (!selected) {
    selected = filteredAccounts[0];
  }

  const sowSelected = computeAccountSoW(selected);
  const advisorPoints = generateStrategicAdvisorPoints(selected);

  return `
    <section class="flex flex-col xl:flex-row gap-5 items-start">
      <!-- Colonna Sinistra: Selettore Account -->
      <div class="w-full xl:w-80 shrink-0 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden print:hidden no-print">
        <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 class="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Portafoglio (${filteredAccounts.length})</h2>
        </div>
        <div class="max-h-[75vh] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          ${filteredAccounts
            .map((acc) => {
              const isSelected = acc.id === selected.id;
              const sow = computeAccountSoW(acc);
              const sponsor = hasAccountSponsor(acc);
              return `
                <button
                  type="button"
                  onclick="selectAccount('${escapeHtml(acc.id)}')"
                  class="w-full text-left p-3.5 transition ${
                    isSelected
                      ? "bg-sky-500/10 border-l-4 border-sky-500"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60 border-l-4 border-transparent"
                  }"
                >
                  <div class="flex items-start justify-between gap-2">
                    <span class="font-semibold text-xs text-slate-900 dark:text-white leading-snug">
                      ${sponsor ? '<span title="Sponsor / Pivot attivo">⭐</span> ' : ""}${escapeHtml(acc.accountName)}
                    </span>
                    <span class="font-mono-num text-[11px] font-bold text-sky-600 dark:text-sky-400 shrink-0">${Math.round(sow)}%</span>
                  </div>
                  <div class="mt-1.5 flex items-center justify-between gap-2">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-medium border ${getPanierBadgeClass(acc.panierType)}">${escapeHtml(acc.panierType)}</span>
                    <span class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(acc.kamOwner)}</span>
                  </div>
                  <div class="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>ACV: <strong class="font-mono-num text-slate-700 dark:text-slate-200">${formatCurrency(acc.acvCervedAttuale)}</strong></span>
                  </div>
                  <div class="mt-1.5 w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div class="h-full bg-sky-500 rounded-full" style="width: ${Math.min(100, Math.max(0, sow)).toFixed(1)}%"></div>
                  </div>
                </button>
              `;
            })
            .join("")}
        </div>
      </div>

      <!-- Area Destra: Scheda Intelligente e Matrice -->
      <div class="flex-1 min-w-0 space-y-5 w-full">
        <!-- Header Account -->
        <div class="print-card rounded-xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h1 class="text-xl font-bold text-slate-900 dark:text-white">${escapeHtml(selected.accountName)}</h1>
                <span class="px-2 py-0.5 rounded-full text-xs font-medium border ${getPanierBadgeClass(selected.panierType)}">${escapeHtml(selected.panierType)}</span>
              </div>
              <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span class="font-mono-num">P.IVA: ${escapeHtml(selected.piva)}</span>
                <span>• ${escapeHtml(selected.clusterAteco)}</span>
                <span>• ${escapeHtml(selected.citta)} (${selected.dipendenti} dip.)</span>
                <span>• KAM: <strong class="text-slate-700 dark:text-slate-200">${escapeHtml(selected.kamOwner)}</strong></span>
              </div>
              ${
                selected.noteStrategiche
                  ? `<p class="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(selected.noteStrategiche)}</p>`
                  : ""
              }
            </div>

            <button
              type="button"
              onclick="explicitSaveChanges()"
              class="no-print print:hidden flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition shrink-0"
            >
              <i data-lucide="save" class="w-3.5 h-3.5"></i>
              <span>Salva Variazioni</span>
            </button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div class="rounded-lg p-2.5 bg-slate-50 dark:bg-slate-800/60">
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Fatturato</div>
              <div class="font-mono-num text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(selected.fatturatoAzienda)}</div>
            </div>
            <div class="rounded-lg p-2.5 bg-slate-50 dark:bg-slate-800/60">
              <div class="text-[11px] text-slate-500 dark:text-slate-400">ACV Cerved</div>
              <div class="font-mono-num text-sm font-bold text-sky-600 dark:text-sky-400">${formatCurrency(selected.acvCervedAttuale)}</div>
            </div>
            <div class="rounded-lg p-2.5 bg-slate-50 dark:bg-slate-800/60">
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Share of Wallet</div>
              <div class="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">${formatPercent(sowSelected)}</div>
            </div>
            <div class="rounded-lg p-2.5 bg-slate-50 dark:bg-slate-800/60">
              <div class="text-[11px] text-slate-500 dark:text-slate-400">Scadenza Contratto</div>
              <div class="font-mono-num text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(selected.dataScadenzaContratto)}</div>
            </div>
          </div>
        </div>

        <!-- AI Strategic Advisor -->
        <div class="print-card rounded-xl p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="flex items-center gap-2 mb-3">
            <i data-lucide="sparkles" class="w-4 h-4 text-sky-500"></i>
            <h2 class="text-sm font-bold text-slate-900 dark:text-white">AI Strategic Advisor</h2>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${advisorPoints
              .map(
                (pt) => `
                  <div class="advisor-card rounded-lg p-3 border ${getAdvisorCardClass(pt.type)}">
                    <div class="text-xs font-bold mb-1">${escapeHtml(pt.title)}</div>
                    <p class="text-xs leading-relaxed opacity-90">${escapeHtml(pt.text)}</p>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>

        <!-- Matrice 6 Centri di Bisogno (10 colonne) -->
        <div class="print-card rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 class="text-sm font-bold text-slate-900 dark:text-white">Matrice 6 Centri di Bisogno</h2>
            <span class="text-[11px] text-slate-500 dark:text-slate-400">Salvataggio automatico ad ogni modifica</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse text-xs">
              <thead>
                <tr class="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                  <th class="p-2.5 font-semibold min-w-[170px]">Centro di Bisogno &amp; Trigger</th>
                  <th class="p-2.5 font-semibold min-w-[170px]">1. Ancoraggio Relazionale</th>
                  <th class="p-2.5 font-semibold min-w-[155px]">2. Qualità / Pivot</th>
                  <th class="p-2.5 font-semibold min-w-[155px]">3. Stato Need</th>
                  <th class="p-2.5 font-semibold min-w-[190px]">4. Pain Specifico</th>
                  <th class="p-2.5 font-semibold min-w-[155px]">5. Presidio Attuale</th>
                  <th class="p-2.5 font-semibold min-w-[180px]">6. Barriera / Leva</th>
                  <th class="p-2.5 font-semibold min-w-[180px]">7A. Tipo Mossa</th>
                  <th class="p-2.5 font-semibold min-w-[200px]">7B. Prossima Azione</th>
                  <th class="p-2.5 font-semibold min-w-[155px]">Diagnosi Auto</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
                ${selected.needCenters
                  .map((nc) => {
                    const diag = computeRowDiagnosis(nc, selected);
                    const missingRefusal = isMissingRefusalDetail(nc);
                    const isHighPot = (nc.systemTrigger || "").includes("ALTO POTENZIALE");
                    return `
                      <tr class="align-top hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td class="p-2.5">
                          <div class="font-semibold text-slate-900 dark:text-white">${escapeHtml(nc.name)}</div>
                          <div class="mt-1">
                            <span class="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              isHighPot
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30"
                                : "bg-slate-500/10 text-slate-500 dark:text-slate-400"
                            }">
                              ${isHighPot ? "🔥 ALTO POTENZIALE" : "⚪ Standard"}
                            </span>
                          </div>
                          ${
                            nc.systemTriggerReason
                              ? `<div class="mt-1 text-[10px] text-slate-500 dark:text-slate-400 leading-tight">${escapeHtml(nc.systemTriggerReason)}</div>`
                              : ""
                          }
                        </td>

                        <td class="p-2.5">
                          <select
                            data-nc-field="ancoraggio"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          >
                            ${ANCORAGGI.map((opt) => `<option value="${escapeHtml(opt)}" ${nc.ancoraggio === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}
                          </select>
                          ${
                            missingRefusal
                              ? `<div class="mt-1 text-[11px] font-semibold text-amber-500">Chi ha detto no?</div>`
                              : ""
                          }
                        </td>

                        <td class="p-2.5">
                          <select
                            data-nc-field="qualitaPivot"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          >
                            ${QUALITA_PIVOT.map((opt) => `<option value="${escapeHtml(opt)}" ${nc.qualitaPivot === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}
                          </select>
                        </td>

                        <td class="p-2.5">
                          <select
                            data-nc-field="statoNeed"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          >
                            ${STATO_NEED.map((opt) => `<option value="${escapeHtml(opt)}" ${nc.statoNeed === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}
                          </select>
                        </td>

                        <td class="p-2.5">
                          <textarea
                            rows="2"
                            data-nc-field="painSpecifico"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 resize-y"
                            placeholder="Descrivi pain rilevato..."
                          >${escapeHtml(nc.painSpecifico)}</textarea>
                        </td>

                        <td class="p-2.5">
                          <select
                            data-nc-field="presidioAttuale"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          >
                            ${PRESIDIO_ATTUALE.map((opt) => `<option value="${escapeHtml(opt)}" ${nc.presidioAttuale === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}
                          </select>
                        </td>

                        <td class="p-2.5">
                          <input
                            type="text"
                            value="${escapeHtml(nc.barrieraLeva)}"
                            data-nc-field="barrieraLeva"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            placeholder="Referente / Competitor / Leva..."
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border ${
                              missingRefusal
                                ? "border-amber-500 ring-1 ring-amber-500"
                                : "border-slate-300 dark:border-slate-700"
                            } text-xs text-slate-900 dark:text-slate-100"
                          />
                        </td>

                        <td class="p-2.5">
                          <select
                            data-nc-field="tipoMossa"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          >
                            ${TIPO_MOSSE.map((opt) => `<option value="${escapeHtml(opt)}" ${nc.tipoMossa === opt ? "selected" : ""}>${escapeHtml(opt)}</option>`).join("")}
                          </select>
                        </td>

                        <td class="p-2.5 space-y-1.5">
                          <input
                            type="text"
                            value="${escapeHtml(nc.prossimaAzione)}"
                            data-nc-field="prossimaAzione"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            placeholder="Prossima azione..."
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="date"
                            value="${escapeHtml(nc.dataScadenzaAzione)}"
                            data-nc-field="dataScadenzaAzione"
                            data-account-id="${escapeHtml(selected.id)}"
                            data-nc-id="${escapeHtml(nc.id)}"
                            class="w-full p-1.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-mono-num text-slate-900 dark:text-slate-100"
                          />
                        </td>

                        <td class="p-2.5">
                          <span
                            title="${escapeHtml(diag.advice)}"
                            class="inline-block px-2 py-1 rounded-md border text-[11px] font-semibold cursor-help ${getDiagnosisBadgeClass(diag.level)}"
                          >
                            ${escapeHtml(diag.label)}
                          </span>
                          <p class="mt-1 text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                            ${escapeHtml(diag.advice)}
                          </p>
                        </td>
                      </tr>
                    `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderTab3(filteredAccounts) {
  const q = computeRadarQuadrants(filteredAccounts);

  const renderColumn = (title, items, headerCls, btnText, btnCls, bodyBuilder) => `
    <div class="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col max-h-[78vh] shadow-sm">
      <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between ${headerCls}">
        <h2 class="text-xs font-bold uppercase tracking-wider">${title}</h2>
        <span class="font-mono-num px-2 py-0.5 rounded-full text-xs font-bold bg-black/10 dark:bg-white/10">${items.length}</span>
      </div>
      <div class="p-3 space-y-3 overflow-y-auto flex-1">
        ${
          items.length === 0
            ? `<p class="text-xs text-slate-500 dark:text-slate-400 text-center py-6">Nessuna segnalazione attiva.</p>`
            : items
                .map(
                  (item) => `
                    <div class="rounded-lg p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                      <div class="flex items-start justify-between gap-2">
                        <div class="font-bold text-xs text-slate-900 dark:text-white">${escapeHtml(item.account.accountName)}</div>
                        <span class="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">${escapeHtml(item.account.kamOwner)}</span>
                      </div>
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] font-semibold text-sky-600 dark:text-sky-400 truncate">${escapeHtml(item.row.name)}</span>
                        <span class="font-mono-num px-1.5 py-0.5 rounded text-[10px] font-semibold border shrink-0 ${getDiagnosisBadgeClass(item.renewalBadge?.level || "slate")}">
                          ${escapeHtml(item.renewalBadge?.label || item.account.dataScadenzaContratto)}
                        </span>
                      </div>
                      ${bodyBuilder(item)}
                      <button
                        type="button"
                        onclick="jumpToAccount('${escapeHtml(item.account.id)}')"
                        class="w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition ${btnCls}"
                      >
                        ${btnText}
                      </button>
                    </div>
                  `
                )
                .join("")
        }
      </div>
    </div>
  `;

  return `
    <section class="space-y-4">
      <div>
        <h1 class="text-xl font-bold text-slate-900 dark:text-white">Radar Opportunità &amp; Minacce</h1>
        <p class="text-xs text-slate-500 dark:text-slate-400">I 4 quadranti azionabili estratti in tempo reale dal portafoglio filtrato</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        ${renderColumn(
          "1. Difesa / Churn Risk",
          q.defense,
          "text-rose-600 dark:text-rose-400 bg-rose-500/5",
          "Risolvi →",
          "bg-rose-600 hover:bg-rose-500 text-white",
          (item) => `
            <div class="text-[11px] text-slate-600 dark:text-slate-300">ACV: <strong class="font-mono-num">${formatCurrency(item.account.acvCervedAttuale)}</strong></div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.diagnosis.advice)}</p>
          `
        )}

        ${renderColumn(
          "2. Upsell Veloce",
          q.upsell,
          "text-sky-600 dark:text-sky-400 bg-sky-500/5",
          "Proponi Upgrade →",
          "bg-sky-600 hover:bg-sky-500 text-white",
          (item) => `
            <div class="text-[11px] text-slate-600 dark:text-slate-300">SoW: <strong class="font-mono-num">${item.sow}%</strong> • ${escapeHtml(item.row.presidioAttuale)}</div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.row.painSpecifico || item.diagnosis.advice)}</p>
          `
        )}

        ${renderColumn(
          "3. Warm Cross-Sell",
          q.crossSell,
          "text-emerald-600 dark:text-emerald-400 bg-emerald-500/5",
          "Apri Tavolo →",
          "bg-emerald-600 hover:bg-emerald-500 text-white",
          (item) => `
            <div class="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              ${item.sponsorName ? `⭐ Pivot: ${escapeHtml(item.sponsorName)}` : "🔥 Whitespace Alto Potenziale"}
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.row.systemTriggerReason || item.diagnosis.advice)}</p>
          `
        )}

        ${renderColumn(
          "4. Competitor Switch",
          q.displacement,
          "text-purple-600 dark:text-purple-400 bg-purple-500/5",
          "Attacca →",
          "bg-purple-600 hover:bg-purple-500 text-white",
          (item) => `
            <div class="text-[11px] text-slate-600 dark:text-slate-300">Scad. Contratto: <strong class="font-mono-num">${escapeHtml(item.account.dataScadenzaContratto)}</strong></div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(item.row.barrieraLeva || "Presidio competitor attivo")}</p>
          `
        )}
      </div>
    </section>
  `;
}

export function renderTab4(state, filteredAccounts, battlecards) {
  const tf = state.todoFilters;
  const todos = computeTodoList(filteredAccounts, tf.moveType, tf.showCompleted);
  const clusterKey = state.selectedBattlecardCluster || CLUSTER_ATECO[0];
  const card = (battlecards && battlecards[clusterKey]) || {};
  const clusterAccounts = state.accounts.filter((a) => a.clusterAteco === clusterKey);

  const realPains = [];
  for (const acc of clusterAccounts) {
    for (const nc of acc.needCenters || []) {
      if (nc.painSpecifico && nc.painSpecifico.trim() && realPains.length < 3) {
        realPains.push({ accountName: acc.accountName, pain: nc.painSpecifico.trim() });
      }
    }
  }

  return `
    <section class="space-y-8">
      <!-- Sezione A: To-Do List Operativa Trimestrale -->
      <div class="print-card rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white">Piano d&apos;Azione Operativo Trimestrale (To-Do List KAM)</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">Azioni ordinate cronologicamente per scadenza (${todos.length} visibili)</p>
          </div>

          <div class="flex flex-wrap items-center gap-2 no-print print:hidden">
            <select id="todo-move-filter" class="px-2.5 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">
              <option value="ALL" ${tf.moveType === "ALL" ? "selected" : ""}>Tutte le Mosse</option>
              <option value="DIFESA" ${tf.moveType === "DIFESA" ? "selected" : ""}>Solo Difesa</option>
              <option value="UPSELLING" ${tf.moveType === "UPSELLING" ? "selected" : ""}>Solo Upselling</option>
              <option value="CROSS-SELLING" ${tf.moveType === "CROSS-SELLING" ? "selected" : ""}>Solo Cross-Selling</option>
              <option value="DISPLACEMENT" ${tf.moveType === "DISPLACEMENT" ? "selected" : ""}>Solo Displacement</option>
            </select>

            <button
              type="button"
              onclick="toggleShowCompletedTodos()"
              class="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              ${tf.showCompleted ? "Mostra solo aperte" : "Mostra tutte (anche completate)"}
            </button>
          </div>
        </div>

        <div class="divide-y divide-slate-200 dark:divide-slate-800">
          ${
            todos.length === 0
              ? `<div class="p-8 text-center text-xs text-slate-500 dark:text-slate-400">Nessuna azione pianificata per i filtri correnti.</div>`
              : todos
                  .map(
                    (t) => `
                      <div class="p-4 flex flex-wrap items-center justify-between gap-4 transition ${
                        t.completata ? "opacity-50" : ""
                      }">
                        <div class="flex items-start gap-3 min-w-0 flex-1">
                          <input
                            type="checkbox"
                            ${t.completata ? "checked" : ""}
                            onchange="toggleTodoCompleted('${escapeHtml(t.accountId)}', '${escapeHtml(t.rowId)}', this.checked)"
                            class="mt-1 w-4 h-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                          />
                          <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                              <span class="font-bold text-xs text-slate-900 dark:text-white">${escapeHtml(t.accountName)}</span>
                              <span class="text-[11px] text-slate-500 dark:text-slate-400">• ${escapeHtml(t.needCenterName)}</span>
                              <span class="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">${escapeHtml(t.tipoMossa)}</span>
                              ${
                                t.isOverdue
                                  ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-500 border border-rose-500/40">Scaduto!</span>`
                                  : ""
                              }
                            </div>
                            <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">${escapeHtml(t.prossimaAzione || "Azione da definire")}</p>
                          </div>
                        </div>

                        <div class="flex items-center gap-3 shrink-0">
                          <div class="text-right">
                            <div class="font-mono-num text-xs font-semibold ${t.isOverdue ? "text-rose-500" : "text-slate-700 dark:text-slate-300"}">
                              ${escapeHtml(t.dataScadenzaAzione || "N/D")}
                            </div>
                            <div class="text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(t.kamOwner)}</div>
                          </div>
                          <button
                            type="button"
                            onclick="jumpToAccount('${escapeHtml(t.accountId)}')"
                            class="no-print print:hidden px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-300 border border-sky-500/30 hover:bg-sky-500/20 transition"
                          >
                            Apri Scheda →
                          </button>
                        </div>
                      </div>
                    `
                  )
                  .join("")
          }
        </div>
      </div>

      <!-- Sezione B: Similarity Engine & Sector Battlecard -->
      <div class="print-card rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white">Similarity Engine &amp; Battlecard di Settore</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">Replica i successi su account gemelli dello stesso cluster ATECO</p>
          </div>
          <div class="flex items-center gap-2">
            <label for="battlecard-cluster-select" class="text-xs font-medium text-slate-600 dark:text-slate-300">Cluster Focus:</label>
            <select id="battlecard-cluster-select" class="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-semibold">
              ${CLUSTER_ATECO.map((c) => `<option value="${escapeHtml(c)}" ${clusterKey === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
            </select>
          </div>
        </div>

        <!-- Header Battlecard -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="rounded-lg p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">Account nel Cluster</div>
            <div class="font-mono-num text-base font-bold text-slate-900 dark:text-white">${clusterAccounts.length} aziende</div>
          </div>
          <div class="rounded-lg p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">Share of Wallet Benchmark</div>
            <div class="font-mono-num text-base font-bold text-sky-600 dark:text-sky-400">${escapeHtml(card.sowBenchmark || "N/D")}</div>
          </div>
          <div class="rounded-lg p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
            <div class="text-[11px] text-slate-500 dark:text-slate-400">Decisore Tipico</div>
            <div class="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">${escapeHtml(card.decisoreTipico || "N/D")}</div>
          </div>
        </div>

        <!-- 3 Colonne Battlecard -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <!-- Colonna 1: Pain Critici -->
          <div class="rounded-xl p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70 space-y-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Pain Critici Rilevati sul Campo</h3>
            <p class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">${escapeHtml(card.painDominante || "")}</p>
            ${
              realPains.length > 0
                ? `<div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <div class="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-semibold">Evidenze reali dal portafoglio:</div>
                    ${realPains
                      .map(
                        (rp) => `
                          <div class="text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900/70 p-2 rounded border border-slate-200 dark:border-slate-700">
                            <strong class="text-slate-900 dark:text-white">${escapeHtml(rp.accountName)}:</strong> ${escapeHtml(rp.pain)}
                          </div>
                        `
                      )
                      .join("")}
                  </div>`
                : ""
            }
          </div>

          <!-- Colonna 2: Account Gemelli -->
          <div class="rounded-xl p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70 space-y-3">
            <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Account Gemelli su cui Replicare</h3>
            <div class="space-y-2">
              ${
                clusterAccounts.length === 0
                  ? `<p class="text-xs text-slate-500">Nessun account in questo cluster.</p>`
                  : clusterAccounts
                      .map((acc) => {
                        const sow = Math.round(computeAccountSoW(acc));
                        return `
                          <div class="p-2.5 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                            <div class="min-w-0">
                              <div class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(acc.accountName)}</div>
                              <div class="text-[11px] text-slate-500 dark:text-slate-400">
                                ${escapeHtml(acc.kamOwner)} • ${escapeHtml(acc.fatturatoAzienda)} • SoW <strong class="font-mono-num text-sky-500">${sow}%</strong>
                              </div>
                            </div>
                            <button
                              type="button"
                              onclick="jumpToAccount('${escapeHtml(acc.id)}')"
                              class="no-print print:hidden px-2 py-1 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-300 hover:bg-sky-500/20 shrink-0"
                            >
                              Apri Scheda →
                            </button>
                          </div>
                        `;
                      })
                      .join("")
              }
            </div>
          </div>

          <!-- Colonna 3: Script Telefonico / Email Validato -->
          <div class="rounded-xl p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70 flex flex-col justify-between space-y-3">
            <div class="space-y-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Script Telefonico / Email Validato</h3>
              <blockquote id="battlecard-pitch-text" class="text-xs text-slate-700 dark:text-slate-200 leading-relaxed italic bg-white dark:bg-slate-900/70 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                &ldquo;${escapeHtml(card.scriptValidato || "")}&rdquo;
              </blockquote>
            </div>
            <button
              type="button"
              onclick="copyBattlecardPitch()"
              class="no-print print:hidden w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition"
            >
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              <span>Copia Pitch</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderSalesiaDrawer(state) {
  if (!state.salesiaOpen) return "";

  const pending = state.salesiaPendingExtraction;
  const syncLabel =
    state.syncStatus === "offline"
      ? "Offline Mirror"
      : state.syncStatus === "syncing"
      ? "Syncing..."
      : "Supabase Master";

  const fieldLabels = {
    ancoraggio: "Ancoraggio",
    qualitaPivot: "Qualità / Pivot",
    statoNeed: "Stato Need",
    painSpecifico: "Pain",
    presidioAttuale: "Presidio",
    barrieraLeva: "Barriera / Leva",
    tipoMossa: "Tipo Mossa",
    prossimaAzione: "Prossima Azione",
    dataScadenzaAzione: "Scadenza"
  };

  return `
    <div id="salesia-drawer" class="fixed inset-y-0 right-0 z-40 w-96 max-w-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col no-print print:hidden">
      <!-- Header -->
      <div class="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-indigo-600/10 to-sky-600/10">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-600 flex items-center justify-center text-white shadow shrink-0">
            <i data-lucide="sparkles" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="text-sm font-bold text-slate-900 dark:text-white">Salesia AI</span>
              <span class="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-indigo-500/20 text-indigo-600 dark:text-indigo-300">Gemini Flash-Lite</span>
            </div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">Copilot • ${syncLabel}</div>
          </div>
        </div>
        <button type="button" onclick="toggleSalesiaDrawer()" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold px-1 shrink-0">&times;</button>
      </div>

      <!-- Feed Messaggi -->
      <div id="salesia-messages" class="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        ${
          state.salesiaMessages.length === 0
            ? `<div class="rounded-xl p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 space-y-2">
                <p class="font-semibold text-slate-900 dark:text-white">Ciao! Sono Salesia, il tuo Copilot B2B.</p>
                <p>Incolla il <strong>resoconto (verbatim)</strong> di una call o meeting per aggiornare automaticamente la Matrice e Supabase, oppure fammi una domanda strategica sul portafoglio.</p>
              </div>`
            : state.salesiaMessages
                .map(
                  (msg) => `
                    <div class="flex ${msg.role === "user" ? "justify-end" : "justify-start"}">
                      <div class="max-w-[88%] rounded-xl px-3.5 py-2.5 whitespace-pre-line leading-relaxed ${
                        msg.role === "user"
                          ? "bg-sky-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                      }">${escapeHtml(msg.text)}</div>
                    </div>
                  `
                )
                .join("")
        }

        ${
          pending
            ? `<div id="salesia-extraction-card" class="rounded-xl p-3.5 bg-indigo-500/10 border border-indigo-500/30 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    ${pending.isNewAccountCandidate ? "Nuovo Account Rilevato" : "Anteprima Aggiornamento"}
                  </span>
                </div>

                <div class="space-y-2 text-[11px]">
                  <div>
                    <label class="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Account</label>
                    <select id="salesia-edit-account" onchange="updatePendingSalesiaField('account_id', this.value)" class="w-full p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white">
                      <option value="" ${!pending.account_id ? "selected" : ""}>${
                        pending.isNewAccountCandidate
                          ? `-- Nuovo: ${escapeHtml(pending.proposedAccountName)} --`
                          : "-- Seleziona account --"
                      }</option>
                      ${(state.accounts || [])
                        .map(
                          (a) =>
                            `<option value="${escapeHtml(a.id)}" ${
                              pending.account_id === a.id ? "selected" : ""
                            }>${escapeHtml(a.accountName)}</option>`
                        )
                        .join("")}
                    </select>
                  </div>

                  <div>
                    <label class="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Centro di Bisogno</label>
                    <select id="salesia-edit-nc" onchange="updatePendingSalesiaField('need_center_name', this.value)" class="w-full p-1.5 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white">
                      <option value="" ${!pending.need_center_name ? "selected" : ""}>-- Seleziona Centro di Bisogno --</option>
                      ${NEED_CENTER_NAMES.map(
                        (ncName) =>
                          `<option value="${escapeHtml(ncName)}" ${
                            pending.need_center_name === ncName ? "selected" : ""
                          }>${escapeHtml(ncName)}</option>`
                      ).join("")}
                    </select>
                  </div>

                  <div class="grid grid-cols-2 gap-1.5">
                    <div>
                      <label class="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Ancoraggio</label>
                      <select id="salesia-edit-ancoraggio" onchange="updatePendingSalesiaField('ancoraggio', this.value)" class="w-full p-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] text-slate-900 dark:text-white">
                        <option value="" ${!pending.ancoraggio ? "selected" : ""}>-- Non rilevato --</option>
                        ${ANCORAGGI.map(
                          (opt) =>
                            `<option value="${escapeHtml(opt)}" ${
                              pending.ancoraggio === opt ? "selected" : ""
                            }>${escapeHtml(opt)}</option>`
                        ).join("")}
                      </select>
                    </div>
                    <div>
                      <label class="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">Stato Need</label>
                      <select id="salesia-edit-statoneed" onchange="updatePendingSalesiaField('statoNeed', this.value)" class="w-full p-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] text-slate-900 dark:text-white">
                        <option value="" ${!pending.statoNeed ? "selected" : ""}>-- Non rilevato --</option>
                        ${STATO_NEED.map(
                          (opt) =>
                            `<option value="${escapeHtml(opt)}" ${
                              pending.statoNeed === opt ? "selected" : ""
                            }>${escapeHtml(opt)}</option>`
                        ).join("")}
                      </select>
                    </div>
                  </div>
                </div>

                <div class="flex flex-wrap gap-1.5">
                  ${Object.entries(fieldLabels)
                    .filter(
                      ([k]) =>
                        k !== "ancoraggio" &&
                        k !== "statoNeed" &&
                        pending[k] !== null &&
                        pending[k] !== undefined &&
                        pending[k] !== ""
                    )
                    .map(
                      ([k, label]) =>
                        `<span class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-200"><strong>${label}:</strong> ${escapeHtml(String(pending[k]))}</span>`
                    )
                    .join("")}
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-1">
                  ${
                    pending.isNewAccountCandidate && pending.proposedAccountName && !pending.account_id
                      ? `<button type="button" onclick="createAndApplySalesiaAccount()" class="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">
                          + Crea &ldquo;${escapeHtml(pending.proposedAccountName)}&rdquo; e Applica
                        </button>`
                      : pending.account_id && pending.need_center_id
                      ? `<button type="button" onclick="applyPendingSalesiaUpdate()" class="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition">
                          Applica su Matrice &amp; Supabase
                        </button>`
                      : `<span class="text-[11px] text-amber-500 font-medium">Seleziona account e centro di bisogno.</span>`
                  }
                  ${
                    pending.account_id
                      ? `<button type="button" onclick="jumpToAccount('${escapeHtml(pending.account_id)}')" class="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-sky-500/15 text-sky-600 dark:text-sky-300 hover:bg-sky-500/25 transition">
                          Apri Scheda →
                        </button>`
                      : ""
                  }
                  <button type="button" onclick="dismissPendingSalesia()" class="py-1.5 px-2 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
                    Annulla
                  </button>
                </div>
              </div>`
            : ""
        }
      </div>

      <!-- Quick Examples & Input Bar -->
      <div class="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-slate-950/50">
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            onclick="fillSalesiaExample('verbatim')"
            class="px-2 py-1 rounded-md text-[10px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500 transition"
          >
            + Esempio Verbatim
          </button>
          <button
            type="button"
            onclick="fillSalesiaExample('chat')"
            class="px-2 py-1 rounded-md text-[10px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-500 transition"
          >
            ? Chiedi Churn Risk
          </button>
        </div>

        <form id="salesia-form" class="flex items-end gap-2">
          <textarea
            id="salesia-input"
            rows="2"
            placeholder="Scrivi un verbatim cliente o una domanda..."
            class="flex-1 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-sky-500"
          ></textarea>
          <button
            type="submit"
            class="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition shrink-0"
          >
            Invia
          </button>
        </form>
      </div>
    </div>
  `;
}

export function renderNewAccountModal() {
  return `
    <div id="new-account-modal" class="fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 no-print print:hidden">
      <div class="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 class="text-base font-bold text-slate-900 dark:text-white">Nuovo Account Corporate</h3>
          <button type="button" onclick="closeNewAccountModal()" class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold">&times;</button>
        </div>

        <form id="new-account-form" class="p-5 space-y-3.5 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="sm:col-span-2">
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Ragione Sociale *</label>
              <input name="accountName" type="text" required placeholder="es. Alfa Industriale SpA" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Partita IVA *</label>
              <input name="piva" type="text" required placeholder="IT01234567890" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">KAM Assegnato *</label>
              <select name="kamOwner" required class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                ${KAM_OWNERS.map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join("")}
              </select>
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Cluster Settore (ATECO) *</label>
              <select name="clusterAteco" required class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                ${CLUSTER_ATECO.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
              </select>
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Paniere Strategico *</label>
              <select name="panierType" required class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white">
                ${PANIER_TYPES.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("")}
              </select>
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">ACV Attuale Cerved (€) *</label>
              <input name="acvCervedAttuale" type="number" min="0" required placeholder="25000" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Potenziale Stimato Cerved (€) *</label>
              <input name="potenzialeStimatoCerved" type="number" min="1" required placeholder="90000" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Fatturato Azienda (opzionale)</label>
              <input name="fatturatoAzienda" type="text" placeholder="50M €" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Scadenza Contratto (opzionale)</label>
              <input name="dataScadenzaContratto" type="date" value="2027-01-31" class="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono-num text-slate-900 dark:text-white" />
            </div>
          </div>

          <div class="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onclick="closeNewAccountModal()" class="px-4 py-2 rounded-lg font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">
              Annulla
            </button>
            <button type="submit" class="px-4 py-2 rounded-lg font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-sm">
              Crea Account
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}
