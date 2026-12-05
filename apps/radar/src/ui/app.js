/**
 * Main Application Bootstrapper & Event Controller
 * Connects data, engine, Chart.js, and UI views.
 */

import { DEMO_ACCOUNTS } from "../data/demo_accounts.js";
import { BATTLECARDS } from "../data/battlecards.js";
import { CLUSTER_ATECO, KAM_OWNERS, PANIER_TYPES } from "../engine/constants.js";
import {
  loadAccounts,
  saveAccounts,
  resetAccounts,
  validateImportedAccounts,
  loadSnapshots,
  appendSnapshot,
  loadTheme,
  saveTheme,
  filterAccounts,
  createNewAccountObject,
  buildExportPayload,
  syncWithSupabaseMaster
} from "../engine/store.js";
import {
  upsertAccountsToSupabase,
  patchNeedCenterInSupabase,
  insertSnapshotToSupabase,
  insertSalesiaInteractionToSupabase
} from "../engine/supabaseClient.js";
import {
  applySalesiaPatch,
  processSalesiaMessage
} from "../engine/salesia.js";
import { computeDashboardKPIs } from "../engine/kpi.js";
import { showToast } from "./toast.js";
import { renderAllCharts } from "./charts.js";
import {
  renderSidebar,
  renderFilterBar,
  renderTab1,
  renderTab2,
  renderTab3,
  renderTab4,
  renderSalesiaDrawer,
  renderNewAccountModal
} from "./views.js";

const appState = {
  accounts: [],
  snapshots: [],
  activeTab: "tab1",
  selectedAccountId: null,
  filters: {
    search: "",
    kam: "ALL",
    panier: "ALL",
    cluster: "ALL"
  },
  todoFilters: {
    moveType: "ALL",
    showCompleted: false
  },
  selectedBattlecardCluster: CLUSTER_ATECO[0],
  theme: "dark",
  syncStatus: "syncing",
  salesiaOpen: false,
  salesiaMessages: [],
  salesiaPendingExtraction: null
};

function applyThemeClass() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (appState.theme === "light") {
    html.classList.remove("dark");
  } else {
    html.classList.add("dark");
  }
}

function renderApp() {
  if (typeof document === "undefined") return;
  const root = document.getElementById("app-root");
  if (!root) return;

  const filtered = filterAccounts(appState.accounts, appState.filters);
  if (
    filtered.length > 0 &&
    !filtered.some((a) => a.id === appState.selectedAccountId)
  ) {
    appState.selectedAccountId = filtered[0].id;
  }

  let tabContent = "";
  if (appState.activeTab === "tab1") {
    tabContent = renderTab1(filtered, appState.snapshots);
  } else if (appState.activeTab === "tab2") {
    tabContent = renderTab2(appState, filtered);
  } else if (appState.activeTab === "tab3") {
    tabContent = renderTab3(filtered);
  } else if (appState.activeTab === "tab4") {
    tabContent = renderTab4(appState, filtered, BATTLECARDS);
  }

  root.innerHTML = `
    <div id="main-shell" class="flex min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      ${renderSidebar(appState, filtered)}
      <div id="main-content" class="flex-1 min-w-0 flex flex-col">
        ${renderFilterBar(appState)}
        <main class="p-5 flex-1">
          ${tabContent}
        </main>
      </div>
    </div>
    ${renderSalesiaDrawer(appState)}
    ${renderNewAccountModal()}
  `;

  bindDynamicListeners();

  if (appState.activeTab === "tab1") {
    renderAllCharts(filtered, appState.theme !== "light");
  }

  if (typeof window !== "undefined" && window.lucide) {
    window.lucide.createIcons();
  }
}

function bindDynamicListeners() {
  document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.activeTab = btn.getAttribute("data-nav-tab");
      renderApp();
    });
  });

  const searchEl = document.getElementById("filter-search");
  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      appState.filters.search = e.target.value;
      const cursorPos = e.target.selectionStart;
      renderApp();
      const nextSearch = document.getElementById("filter-search");
      if (nextSearch) {
        nextSearch.focus();
        nextSearch.setSelectionRange(cursorPos, cursorPos);
      }
    });
  }

  const kamEl = document.getElementById("filter-kam");
  if (kamEl) {
    kamEl.addEventListener("change", (e) => {
      appState.filters.kam = e.target.value;
      renderApp();
    });
  }

  const panierEl = document.getElementById("filter-panier");
  if (panierEl) {
    panierEl.addEventListener("change", (e) => {
      appState.filters.panier = e.target.value;
      renderApp();
    });
  }

  const clusterEl = document.getElementById("filter-cluster");
  if (clusterEl) {
    clusterEl.addEventListener("change", (e) => {
      appState.filters.cluster = e.target.value;
      renderApp();
    });
  }

  // NeedCenter matrix inline edits
  document.querySelectorAll("[data-nc-field]").forEach((el) => {
    el.addEventListener("change", (e) => {
      const accountId = e.target.getAttribute("data-account-id");
      const ncId = e.target.getAttribute("data-nc-id");
      const field = e.target.getAttribute("data-nc-field");
      const acc = appState.accounts.find((a) => a.id === accountId);
      if (!acc) return;
      const ncIdx = (acc.needCenters || []).findIndex((n) => n.id === ncId);
      const nc = ncIdx >= 0 ? acc.needCenters[ncIdx] : null;
      if (!nc) return;
      nc[field] = e.target.value;
      saveAccounts(appState.accounts);
      renderApp();
      patchNeedCenterInSupabase(
        nc.id,
        { [field]: e.target.value },
        acc.id,
        nc,
        ncIdx
      ).then((res) => {
        appState.syncStatus = res.ok ? "synced" : "offline";
        renderApp();
      });
    });
  });

  // Tab 4 filters
  const todoMoveEl = document.getElementById("todo-move-filter");
  if (todoMoveEl) {
    todoMoveEl.addEventListener("change", (e) => {
      appState.todoFilters.moveType = e.target.value;
      renderApp();
    });
  }

  const bcSelectEl = document.getElementById("battlecard-cluster-select");
  if (bcSelectEl) {
    bcSelectEl.addEventListener("change", (e) => {
      appState.selectedBattlecardCluster = e.target.value;
      renderApp();
    });
  }

  // Import JSON file input
  const importInput = document.getElementById("import-json-input");
  if (importInput) {
    importInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          const check = validateImportedAccounts(parsed);
          if (!check.valid) {
            showToast(check.error, "error");
            return;
          }
          appState.accounts = check.accounts;
          saveAccounts(appState.accounts);
          appState.selectedAccountId = appState.accounts[0]?.id || null;
          renderApp();
          showToast(`Importati ${appState.accounts.length} account con successo.`, "success");
        } catch (_err) {
          showToast("File JSON non valido o corrotto.", "error");
        }
      };
      reader.readAsText(file, "utf-8");
      e.target.value = "";
    });
  }

  // Salesia AI form
  const salesiaForm = document.getElementById("salesia-form");
  const salesiaInput = document.getElementById("salesia-input");
  if (salesiaInput) {
    salesiaInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        salesiaForm?.requestSubmit();
      }
    });
  }
  if (salesiaForm) {
    salesiaForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = (salesiaInput?.value || "").trim();
      if (!text) return;
      handleSalesiaSubmit(text);
    });
  }

  // New Account form
  const modalForm = document.getElementById("new-account-form");
  if (modalForm) {
    modalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(modalForm);
      const data = Object.fromEntries(fd.entries());
      const newAcc = createNewAccountObject(data);
      appState.accounts.unshift(newAcc);
      saveAccounts(appState.accounts);
      appState.selectedAccountId = newAcc.id;
      appState.activeTab = "tab2";
      closeNewAccountModal();
      renderApp();
      showToast(`Account "${newAcc.accountName}" creato e salvato.`, "success");
      upsertAccountsToSupabase([newAcc]).then((res) => {
        appState.syncStatus = res.ok ? "synced" : "offline";
      });
    });
  }
}

export function jumpToAccount(accountId) {
  appState.selectedAccountId = accountId;
  appState.activeTab = "tab2";
  renderApp();
}

export function selectAccount(accountId) {
  appState.selectedAccountId = accountId;
  renderApp();
}

export function toggleDarkMode() {
  appState.theme = appState.theme === "light" ? "dark" : "light";
  saveTheme(appState.theme);
  applyThemeClass();
  renderApp();
  showToast(
    appState.theme === "light" ? "Tema Chiaro attivato" : "Tema Scuro attivato",
    "info"
  );
}

export function confirmResetData() {
  if (
    typeof window !== "undefined" &&
    !window.confirm(
      "Ripristinare il dataset demo iniziale (8 account)? Le modifiche locali non esportate andranno perse."
    )
  ) {
    return;
  }
  appState.accounts = resetAccounts(DEMO_ACCOUNTS);
  appState.selectedAccountId = appState.accounts[0]?.id || null;
  renderApp();
  showToast("Dati demo ripristinati con successo.", "info");
}

export function exportDataJSON() {
  const { filename, data } = buildExportPayload(appState.accounts);
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json;charset=utf-8"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast(`Esportato ${filename}`, "success");
}

export function importDataJSON() {
  const input = document.getElementById("import-json-input");
  if (input) {
    input.click();
  }
}

export function saveSnapshot() {
  const filtered = filterAccounts(appState.accounts, appState.filters);
  const kpis = computeDashboardKPIs(filtered);
  const { snapshots, latest } = appendSnapshot(filtered, kpis);
  appState.snapshots = snapshots;
  renderApp();
  showToast(`Snapshot salvato (${latest.dateISO}).`, "success");
  insertSnapshotToSupabase(latest).then((res) => {
    appState.syncStatus = res.ok ? "synced" : "offline";
  });
}

export function toggleSalesiaDrawer() {
  appState.salesiaOpen = !appState.salesiaOpen;
  renderApp();
}

export function fillSalesiaExample(kind) {
  const input = document.getElementById("salesia-input");
  if (!input) return;
  if (kind === "verbatim") {
    input.value =
      "Ho parlato con il CFO di Rossi Meccanica SpA su ESG e CSRD: urgenza per obbligo CSRD, usano Excel internamente, prossima azione inviare proposta workshop ESG entro 2026-12-30.";
  } else {
    input.value = "Quali account sono a rischio churn?";
  }
  input.focus();
}

async function handleSalesiaSubmit(text) {
  appState.salesiaMessages.push({ role: "user", text });
  renderApp();

  const result = await processSalesiaMessage(
    text,
    appState.accounts,
    appState.selectedAccountId,
    BATTLECARDS
  );

  if (result.intent === "verbatim" && result.extraction) {
    appState.salesiaPendingExtraction = result.extraction;
    appState.salesiaMessages.push({ role: "assistant", text: result.reply });
    renderApp();
    insertSalesiaInteractionToSupabase({
      kam_name:
        appState.accounts.find((a) => a.id === result.extraction.account_id)
          ?.kamOwner || "KAM",
      verbatim_text: text,
      detected_is_verbatim: true,
      account_id: result.extraction.account_id,
      need_center_id: result.extraction.need_center_id,
      encoded_patch: result.extraction,
      confidence: result.extraction.confidence,
      applied: false,
      assistant_reply: result.reply
    });
  } else {
    appState.salesiaPendingExtraction = null;
    appState.salesiaMessages.push({ role: "assistant", text: result.reply });
    renderApp();
    insertSalesiaInteractionToSupabase({
      kam_name: "KAM",
      verbatim_text: text,
      detected_is_verbatim: false,
      account_id: null,
      need_center_id: null,
      encoded_patch: {},
      confidence: 1,
      applied: false,
      assistant_reply: result.reply
    });
  }

  const msgBox = document.getElementById("salesia-messages");
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;
}

export async function applyPendingSalesiaUpdate() {
  const extraction = appState.salesiaPendingExtraction;
  if (!extraction) return;
  const result = applySalesiaPatch(appState.accounts, extraction);
  if (!result.updated) {
    showToast("Nessun campo da aggiornare.", "info");
    return;
  }
  saveAccounts(appState.accounts);
  appState.selectedAccountId = result.account.id;
  appState.salesiaPendingExtraction = null;
  appState.syncStatus = "syncing";
  renderApp();

  const ncIdx = (result.account.needCenters || []).findIndex(
    (n) => n.id === result.needCenter.id
  );
  const patchRes = await patchNeedCenterInSupabase(
    result.needCenter.id,
    result.changedFields,
    result.account.id,
    result.needCenter,
    ncIdx >= 0 ? ncIdx : 0
  );

  appState.syncStatus = patchRes.ok ? "synced" : "offline";
  appState.salesiaMessages.push({
    role: "assistant",
    text: patchRes.ok
      ? `Aggiornamento applicato su ${result.account.accountName} → ${result.needCenter.name} e salvato su Supabase Master.`
      : `Aggiornamento applicato localmente su ${result.account.accountName} → ${result.needCenter.name} (Offline Mirror).`
  });
  renderApp();
  showToast(
    patchRes.ok
      ? "Matrice aggiornata su Supabase Master!"
      : "Salvato in Offline Mirror (Supabase non raggiungibile).",
    patchRes.ok ? "success" : "info"
  );

  await insertSalesiaInteractionToSupabase({
    kam_name: result.account.kamOwner || "KAM",
    verbatim_text: "[applied_patch]",
    detected_is_verbatim: true,
    account_id: result.account.id,
    need_center_id: result.needCenter.id,
    encoded_patch: result.changedFields,
    confidence: extraction.confidence,
    applied: true,
    assistant_reply: "Patch applicato"
  });
}

export function updatePendingSalesiaField(field, value) {
  const pending = appState.salesiaPendingExtraction;
  if (!pending) return;

  if (field === "account_id") {
    const acc = appState.accounts.find((a) => a.id === value) || null;
    pending.account_id = acc ? acc.id : null;
    pending.account_name = acc ? acc.accountName : null;
    if (acc && pending.need_center_name) {
      const nc = (acc.needCenters || []).find(
        (n) => n.name === pending.need_center_name
      );
      pending.need_center_id = nc ? nc.id : null;
    } else {
      pending.need_center_id = null;
    }
  } else if (field === "need_center_name") {
    pending.need_center_name = value || null;
    if (pending.account_id && value) {
      const acc = appState.accounts.find((a) => a.id === pending.account_id);
      const nc = acc
        ? (acc.needCenters || []).find((n) => n.name === value)
        : null;
      pending.need_center_id = nc ? nc.id : null;
    } else {
      pending.need_center_id = null;
    }
  } else {
    pending[field] = value || null;
  }
  renderApp();
}

export async function createAndApplySalesiaAccount() {
  const pending = appState.salesiaPendingExtraction;
  if (!pending || !pending.proposedAccountName) return;

  const newAcc = createNewAccountObject({
    accountName: pending.proposedAccountName,
    piva: "IT00000000000",
    kamOwner: KAM_OWNERS[0],
    clusterAteco: CLUSTER_ATECO[0],
    panierType: PANIER_TYPES[2],
    acvCervedAttuale: 0,
    potenzialeStimatoCerved: 80000
  });

  appState.accounts.unshift(newAcc);
  pending.account_id = newAcc.id;
  pending.account_name = newAcc.accountName;
  pending.isNewAccountCandidate = false;

  if (pending.need_center_name) {
    const nc = (newAcc.needCenters || []).find(
      (n) => n.name === pending.need_center_name
    );
    if (nc) {
      pending.need_center_id = nc.id;
    }
  }

  const patchResult = applySalesiaPatch(appState.accounts, pending);
  saveAccounts(appState.accounts);
  appState.selectedAccountId = newAcc.id;
  appState.activeTab = "tab2";
  appState.salesiaPendingExtraction = null;
  appState.syncStatus = "syncing";
  renderApp();

  const upRes = await upsertAccountsToSupabase([newAcc]);
  appState.syncStatus = upRes.ok ? "synced" : "offline";
  appState.salesiaMessages.push({
    role: "assistant",
    text: `Creato "${newAcc.accountName}"${
      patchResult.updated ? ` e aggiornato ${patchResult.needCenter.name}` : ""
    }${upRes.ok ? " su Supabase Master." : " (Offline Mirror)."}`
  });
  renderApp();
  showToast(
    `Account "${newAcc.accountName}" creato${upRes.ok ? " su Supabase Master!" : " localmente."}`,
    "success"
  );
}

export function dismissPendingSalesia() {
  appState.salesiaPendingExtraction = null;
  renderApp();
}

export async function manualSupabaseSync() {
  appState.syncStatus = "syncing";
  renderApp();
  const res = await syncWithSupabaseMaster(DEMO_ACCOUNTS);
  appState.syncStatus = res.status;
  if (res.status === "synced" && Array.isArray(res.accounts)) {
    appState.accounts = res.accounts;
    if (Array.isArray(res.snapshots)) {
      appState.snapshots = res.snapshots;
    }
    showToast("Sincronizzato con Supabase Master.", "success");
  } else {
    showToast("Supabase non raggiungibile: attivo Offline Mirror.", "info");
  }
  renderApp();
}

export function explicitSaveChanges() {
  saveAccounts(appState.accounts);
  showToast("Variazioni salvate in LocalStorage.", "success");
}

export function toggleShowCompletedTodos() {
  appState.todoFilters.showCompleted = !appState.todoFilters.showCompleted;
  renderApp();
}

export function toggleTodoCompleted(accountId, rowId, checked) {
  const acc = appState.accounts.find((a) => a.id === accountId);
  if (!acc) return;
  const nc = (acc.needCenters || []).find((n) => n.id === rowId);
  if (!nc) return;
  nc.completata = Boolean(checked);
  saveAccounts(appState.accounts);
  renderApp();
  showToast(
    checked ? "Azione segnata come completata." : "Azione riaperta.",
    "success"
  );
}

export function openNewAccountModal() {
  const modal = document.getElementById("new-account-modal");
  if (modal) {
    modal.classList.remove("hidden");
    modal.classList.add("flex");
  }
}

export function closeNewAccountModal() {
  const modal = document.getElementById("new-account-modal");
  if (modal) {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }
}

export function copyBattlecardPitch() {
  const clusterKey = appState.selectedBattlecardCluster || CLUSTER_ATECO[0];
  const pitch = BATTLECARDS[clusterKey]?.scriptValidato || "";
  if (!pitch) return;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(pitch)
      .then(() => showToast("Pitch copiato negli appunti!", "success"))
      .catch(() => fallbackCopyText(pitch));
  } else {
    fallbackCopyText(pitch);
  }
}

function fallbackCopyText(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("Pitch copiato negli appunti!", "success");
  } catch (_err) {
    showToast("Impossibile copiare automaticamente.", "error");
  }
  ta.remove();
}

function initApp() {
  appState.theme = loadTheme();
  applyThemeClass();
  appState.accounts = loadAccounts(DEMO_ACCOUNTS);
  appState.snapshots = loadSnapshots();
  appState.selectedAccountId = appState.accounts[0]?.id || null;
  appState.syncStatus = "syncing";
  renderApp();

  syncWithSupabaseMaster(DEMO_ACCOUNTS).then((res) => {
    appState.syncStatus = res.status;
    if (res.status === "synced" && Array.isArray(res.accounts)) {
      appState.accounts = res.accounts;
      if (Array.isArray(res.snapshots)) {
        appState.snapshots = res.snapshots;
      }
      if (!appState.accounts.some((a) => a.id === appState.selectedAccountId)) {
        appState.selectedAccountId = appState.accounts[0]?.id || null;
      }
    }
    renderApp();
  });
}

if (typeof window !== "undefined") {
  window.jumpToAccount = jumpToAccount;
  window.selectAccount = selectAccount;
  window.toggleDarkMode = toggleDarkMode;
  window.confirmResetData = confirmResetData;
  window.exportDataJSON = exportDataJSON;
  window.importDataJSON = importDataJSON;
  window.saveSnapshot = saveSnapshot;
  window.toggleSalesiaDrawer = toggleSalesiaDrawer;
  window.fillSalesiaExample = fillSalesiaExample;
  window.applyPendingSalesiaUpdate = applyPendingSalesiaUpdate;
  window.updatePendingSalesiaField = updatePendingSalesiaField;
  window.createAndApplySalesiaAccount = createAndApplySalesiaAccount;
  window.dismissPendingSalesia = dismissPendingSalesia;
  window.manualSupabaseSync = manualSupabaseSync;
  window.explicitSaveChanges = explicitSaveChanges;
  window.toggleShowCompletedTodos = toggleShowCompletedTodos;
  window.toggleTodoCompleted = toggleTodoCompleted;
  window.openNewAccountModal = openNewAccountModal;
  window.closeNewAccountModal = closeNewAccountModal;
  window.copyBattlecardPitch = copyBattlecardPitch;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
}
