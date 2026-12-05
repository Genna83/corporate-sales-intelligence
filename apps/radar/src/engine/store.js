/**
 * Application State, localStorage Persistence, Global Filters,
 * New Account Factory, JSON Export/Import, and Historical Snapshots (v2.7).
 */

import {
  STORAGE_KEYS,
  NEED_CENTER_NAMES,
  getTodayISO
} from "./constants.js";
import {
  fetchAllAccountsFromSupabase,
  upsertAccountsToSupabase,
  upsertNeedCentersToSupabase,
  fetchSnapshotsFromSupabase,
  fetchSalesiaInteractionsFromSupabase
} from "./supabaseClient.js";

export function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

export function validateImportedAccounts(parsed) {
  const candidate = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.accounts)
    ? parsed.accounts
    : null;

  if (!candidate || candidate.length === 0) {
    return {
      valid: false,
      error: "Il file JSON non contiene un array di account valido."
    };
  }

  const allValid = candidate.every(
    (a) =>
      a &&
      typeof a.id === "string" &&
      a.id.trim().length > 0 &&
      typeof a.accountName === "string" &&
      a.accountName.trim().length > 0 &&
      Array.isArray(a.needCenters) &&
      a.needCenters.length === 6
  );

  if (!allValid) {
    return {
      valid: false,
      error:
        "Uno o più account non rispettano lo schema richiesto (id, accountName, 6 needCenters)."
    };
  }

  return { valid: true, accounts: candidate };
}

export function loadAccounts(fallbackAccounts) {
  if (typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        const check = validateImportedAccounts(parsed);
        if (check.valid) {
          return check.accounts;
        }
      }
    } catch (_err) {
      // Corrupted storage falls back to demo dataset
    }
  }
  return cloneData(fallbackAccounts || []);
}

export function saveAccounts(accounts) {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
  }
}

export function resetAccounts(fallbackAccounts) {
  const fresh = cloneData(fallbackAccounts || []);
  saveAccounts(fresh);
  return fresh;
}

export function loadSnapshots() {
  if (typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SNAPSHOTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_err) {
      return [];
    }
  }
  return [];
}

export function createSnapshotObject(accounts, kpis, nowTs = Date.now()) {
  const d = new Date(nowTs);
  return {
    id: `snap_${nowTs}`,
    timestamp: d.toISOString(),
    dateISO: getTodayISO(),
    accountCount: Array.isArray(accounts) ? accounts.length : 0,
    totalACV: Number(kpis.totalACV) || 0,
    totalPotenziale: Number(kpis.totalPotenziale) || 0,
    avgSoW: Number((kpis.avgSoW || 0).toFixed(1)),
    churnRiskValue: Number(kpis.churnRiskValue) || 0,
    lineRiskValue: Number(kpis.lineRiskValue) || 0,
    whitespacePipeline: Number(kpis.whitespacePipeline) || 0,
    comfortZoneIndex: Number(kpis.comfortZoneIndex) || 0
  };
}

export function appendSnapshot(accounts, kpis, nowTs = Date.now()) {
  const snapshots = loadSnapshots();
  const snap = createSnapshotObject(accounts, kpis, nowTs);
  snapshots.push(snap);
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(snapshots));
  }
  return { snapshots, latest: snap };
}

export function loadTheme() {
  if (typeof localStorage !== "undefined") {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === "light") return "light";
  }
  return "dark";
}

export function saveTheme(theme) {
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(STORAGE_KEYS.THEME, theme === "light" ? "light" : "dark");
  }
}

export function filterAccounts(accounts, filters) {
  const list = Array.isArray(accounts) ? accounts : [];
  const f = filters || {};
  const q = (f.search || "").trim().toLowerCase();

  return list.filter((acc) => {
    if (q) {
      const matchName = (acc.accountName || "").toLowerCase().includes(q);
      const matchPiva = (acc.piva || "").toLowerCase().includes(q);
      const matchCity = (acc.citta || "").toLowerCase().includes(q);
      if (!matchName && !matchPiva && !matchCity) return false;
    }
    if (f.kam && f.kam !== "ALL" && acc.kamOwner !== f.kam) return false;
    if (f.panier && f.panier !== "ALL" && acc.panierType !== f.panier) return false;
    if (f.cluster && f.cluster !== "ALL" && acc.clusterAteco !== f.cluster) return false;
    return true;
  });
}

export function createNewAccountObject(formData, nowTs = Date.now()) {
  const id = `acc_${nowTs}`;
  const fatturatoStr =
    formData.fatturatoAzienda && formData.fatturatoAzienda.trim()
      ? formData.fatturatoAzienda.trim()
      : "50M €";
  const parsedMillions = parseFloat(fatturatoStr.replace(/[^\d.,]/g, "").replace(",", "."));
  const fatturatoNum = Number.isFinite(parsedMillions)
    ? Math.round(parsedMillions * 1_000_000)
    : 50_000_000;

  const dataScadenza =
    formData.dataScadenzaContratto && formData.dataScadenzaContratto.trim()
      ? formData.dataScadenzaContratto.trim()
      : "2027-01-31";

  const needCenters = NEED_CENTER_NAMES.map((ncName, idx) => {
    const ncId = `${id}_nc_${idx + 1}`;
    if (ncName === "1. Credit & Risk") {
      return {
        id: ncId,
        name: ncName,
        systemTrigger: "⚪ Standard",
        systemTriggerReason: "Presidio base esistente da consolidare",
        ancoraggio: "Solo L3 - Inesplorato sopra",
        qualitaPivot: "Transazionale / Freddo",
        statoNeed: "2. Pain Latente",
        painSpecifico: "",
        presidioAttuale: "Cerved - Base/Parziale",
        barrieraLeva: "",
        tipoMossa: "🛡️ DIFESA (Salita a L1/L2)",
        prossimaAzione: "Mappare CFO / Responsabile Crediti per salita a L1/L2",
        dataScadenzaAzione: dataScadenza,
        completata: false
      };
    }

    if (ncName === "4. ESG & Filiera") {
      return {
        id: ncId,
        name: ncName,
        systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)",
        systemTriggerReason: "Obbligo CSRD / Rendicontazione Filiera",
        ancoraggio: "Vuoto - Inesplorato",
        qualitaPivot: "N/A",
        statoNeed: "4. Ignoto",
        painSpecifico: "",
        presidioAttuale: "Scoperto",
        barrieraLeva: "",
        tipoMossa: "⏸️ In Pausa / Non prioritario",
        prossimaAzione: "",
        dataScadenzaAzione: "",
        completata: false
      };
    }

    return {
      id: ncId,
      name: ncName,
      systemTrigger: "⚪ Standard",
      systemTriggerReason: "Da qualificare in fase di mappatura",
      ancoraggio: "Vuoto - Inesplorato",
      qualitaPivot: "N/A",
      statoNeed: "4. Ignoto",
      painSpecifico: "",
      presidioAttuale: "Scoperto",
      barrieraLeva: "",
      tipoMossa: "⏸️ In Pausa / Non prioritario",
      prossimaAzione: "",
      dataScadenzaAzione: "",
      completata: false
    };
  });

  return {
    id,
    accountName: formData.accountName.trim(),
    piva: formData.piva.trim().toUpperCase(),
    kamOwner: formData.kamOwner,
    clusterAteco: formData.clusterAteco,
    panierType: formData.panierType,
    fatturatoAzienda: fatturatoStr,
    fatturatoNum,
    acvCervedAttuale: Number(formData.acvCervedAttuale) || 0,
    potenzialeStimatoCerved: Number(formData.potenzialeStimatoCerved) || 0,
    dataScadenzaContratto: dataScadenza,
    citta: formData.citta?.trim() || "Milano (MI)",
    dipendenti: Number(formData.dipendenti) || 150,
    noteStrategiche: formData.noteStrategiche?.trim() || "",
    needCenters
  };
}

export function buildExportPayload(accounts) {
  const dateStr = getTodayISO();
  return {
    filename: `Cerved_Account_Intelligence_${dateStr}.json`,
    data: {
      exportedAt: new Date().toISOString(),
      appVersion: "2.9",
      totalAccounts: Array.isArray(accounts) ? accounts.length : 0,
      accounts: accounts || []
    }
  };
}

/**
 * Synchronizes local mirror with Supabase Master DB.
 * - Seeds fallbackAccounts if Supabase accounts table is empty.
 * - Auto-repairs accounts that have 0 need_centers on Supabase using fallbackAccounts.
 * - Loads kpi_snapshots and salesia_interactions from Supabase Master.
 */
export async function syncWithSupabaseMaster(fallbackAccounts) {
  const res = await fetchAllAccountsFromSupabase();
  if (!res.ok) {
    return {
      status: "offline",
      accounts: null,
      snapshots: null,
      interactions: null,
      error: res.error
    };
  }

  let accounts = res.data || [];
  if (
    accounts.length === 0 &&
    Array.isArray(fallbackAccounts) &&
    fallbackAccounts.length > 0
  ) {
    const seedRes = await upsertAccountsToSupabase(fallbackAccounts);
    if (!seedRes.ok) {
      return {
        status: "offline",
        accounts: null,
        snapshots: null,
        interactions: null,
        error: seedRes.error
      };
    }
    accounts = cloneData(fallbackAccounts);
  } else {
    // Auto-repair accounts missing need_centers on Postgres
    let repaired = false;
    for (const acc of accounts) {
      if (!Array.isArray(acc.needCenters) || acc.needCenters.length === 0) {
        const fallbackAcc = (fallbackAccounts || []).find((f) => f.id === acc.id);
        if (fallbackAcc && Array.isArray(fallbackAcc.needCenters)) {
          await upsertNeedCentersToSupabase(acc.id, fallbackAcc.needCenters);
          acc.needCenters = cloneData(fallbackAcc.needCenters);
          repaired = true;
        }
      }
    }
    if (repaired) {
      accounts = accounts.filter((a) => a.needCenters && a.needCenters.length === 6);
    }
  }

  saveAccounts(accounts);

  const [snapRes, intRes] = await Promise.all([
    fetchSnapshotsFromSupabase(),
    fetchSalesiaInteractionsFromSupabase()
  ]);

  let snapshots = null;
  if (snapRes.ok && Array.isArray(snapRes.data)) {
    snapshots = snapRes.data;
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEYS.SNAPSHOTS, JSON.stringify(snapshots));
    }
  }

  let interactions = null;
  if (intRes.ok && Array.isArray(intRes.data)) {
    interactions = intRes.data;
  }

  return {
    status: "synced",
    accounts,
    snapshots,
    interactions,
    error: null
  };
}

if (typeof window !== "undefined") {
  window.CervedStore = {
    cloneData,
    validateImportedAccounts,
    loadAccounts,
    saveAccounts,
    resetAccounts,
    loadSnapshots,
    createSnapshotObject,
    appendSnapshot,
    loadTheme,
    saveTheme,
    filterAccounts,
    createNewAccountObject,
    buildExportPayload,
    syncWithSupabaseMaster
  };
}
