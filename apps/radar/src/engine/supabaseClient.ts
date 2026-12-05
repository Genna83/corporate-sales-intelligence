/**
 * Supabase Master DB Client & Bidirectional camelCase <-> snake_case Mappers
 * Aligned 100% with Postgres schema (App v2.9 / SSOT v1.3.0)
 */

export const SUPABASE_CONFIG = {
  url: "https://joozsepyztpjmibwgyyb.supabase.co",
  publishableKey: "sb_publishable_U4Xiu5KV9fTzzP97dsHQWg_rgkBI-Vj",
  anonJwt:
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impvb3pzZXB5enRwam1pYndneXliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MjE5MjMsImV4cCI6MjExMTk5NzkyM30.XzTg5Cxi5klDSvda6mEsMf0l9X0HR7HKkQIrG_dXJtY"
};

export function mapAccountToDb(acc) {
  return {
    id: acc.id,
    account_name: acc.accountName,
    piva: acc.piva,
    kam_owner: acc.kamOwner,
    cluster_ateco: acc.clusterAteco,
    panier_type: acc.panierType,
    fatturato_azienda: acc.fatturatoAzienda,
    fatturato_num: Number(acc.fatturatoNum) || 0,
    acv_cerved_attuale: Number(acc.acvAttuale) || 0,
    potenziale_stimato_cerved: Number(acc.potenzialeStimato) || 0,
    data_scadenza_contratto: acc.dataScadenzaContratto || null,
    citta: acc.citta || "",
    dipendenti: Number(acc.dipendenti) || 0,
    note_strategiche: acc.noteStrategiche || ""
  };
}

export function mapNeedCenterToDb(nc, accountId, idx = 0) {
  return {
    id: nc.id,
    account_id: accountId,
    position: Number(nc.position) || idx + 1,
    name: nc.name,
    system_trigger: nc.systemTrigger,
    system_trigger_reason: nc.systemTriggerReason || "",
    ancoraggio: nc.ancoraggio,
    qualita_pivot: nc.qualitaPivot,
    stato_need: nc.statoNeed,
    pain_specifico: nc.painSpecifico || "",
    presidio_attuale: nc.presidioAttuale,
    barriera_leva: nc.barrieraLeva || "",
    tipo_mossa: nc.tipoMossa,
    prossima_azione: nc.prossimaAzione || "",
    data_scadenza_azione:
      nc.dataScadenzaAzione && String(nc.dataScadenzaAzione).trim()
        ? String(nc.dataScadenzaAzione).trim()
        : null,
    completata: Boolean(nc.completata)
  };
}

export function mapDbToNeedCenter(row) {
  return {
    id: row.id,
    position: Number(row.position) || 0,
    name: row.name,
    systemTrigger: row.system_trigger,
    systemTriggerReason: row.system_trigger_reason || "",
    ancoraggio: row.ancoraggio,
    qualitaPivot: row.qualita_pivot,
    statoNeed: row.stato_need,
    painSpecifico: row.pain_specifico || "",
    presidioAttuale: row.presidio_attuale,
    barrieraLeva: row.barriera_leva || "",
    tipoMossa: row.tipo_mossa,
    prossimaAzione: row.prossima_azione || "",
    dataScadenzaAzione: row.data_scadenza_azione || "",
    completata: Boolean(row.completata)
  };
}

export function mapDbToAccount(row, needCenterRows = []) {
  const ncs = needCenterRows
    .filter((nc) => nc.account_id === row.id)
    .map(mapDbToNeedCenter)
    .sort((a, b) => {
      if (a.position && b.position && a.position !== b.position) {
        return a.position - b.position;
      }
      return (a.name || "").localeCompare(b.name || "");
    });

  return {
    id: row.id,
    accountName: row.account_name,
    piva: row.piva,
    kamOwner: row.kam_owner,
    clusterAteco: row.cluster_ateco,
    panierType: row.panier_type,
    fatturatoAzienda: row.fatturato_azienda,
    fatturatoNum: Number(row.fatturato_num) || 0,
    acvAttuale: Number(row.acv_cerved_attuale ?? row.acv_attuale) || 0,
    potenzialeStimato: Number(row.potenziale_stimato_cerved ?? row.potenziale_stimato) || 0,
    dataScadenzaContratto: row.data_scadenza_contratto || "",
    citta: row.citta || "",
    dipendenti: Number(row.dipendenti) || 0,
    noteStrategiche: row.note_strategiche || "",
    needCenters: ncs
  };
}

export function mapSnapshotToDb(snap) {
  return {
    snapshot_date: snap.dateISO,
    account_count: Number(snap.accountCount) || 0,
    total_acv: Number(snap.totalACV) || 0,
    total_potenziale: Number(snap.totalPotenziale) || 0,
    avg_sow: Number(snap.avgSoW) || 0,
    comfort_zone_index: Number(snap.comfortZoneIndex) || 0,
    churn_risk_value: Number(snap.churnRiskValue) || 0,
    line_risk_value: Number(snap.lineRiskValue) || 0,
    whitespace_pipeline: Number(snap.whitespacePipeline) || 0
  };
}

export function mapDbToSnapshot(row) {
  return {
    id: row.id !== undefined ? String(row.id) : `snap_${Date.now()}`,
    timestamp: row.created_at || new Date().toISOString(),
    dateISO: row.snapshot_date || row.date_iso || "",
    accountCount: Number(row.account_count) || 0,
    totalACV: Number(row.total_acv) || 0,
    totalPotenziale: Number(row.total_potenziale) || 0,
    avgSoW: Number(row.avg_sow) || 0,
    churnRiskValue: Number(row.churn_risk_value) || 0,
    lineRiskValue: Number(row.line_risk_value) || 0,
    whitespacePipeline: Number(row.whitespace_pipeline) || 0,
    comfortZoneIndex: Number(row.comfort_zone_index) || 0
  };
}

export function mapSalesiaInteractionToDb(interaction) {
  return {
    kam_name: interaction.kam_name || "KAM",
    verbatim_text: interaction.verbatim_text || interaction.user_message || "",
    detected_is_verbatim: Boolean(
      interaction.detected_is_verbatim !== undefined
        ? interaction.detected_is_verbatim
        : interaction.intent === "verbatim"
    ),
    account_id: interaction.account_id || null,
    need_center_id: interaction.need_center_id || null,
    encoded_patch: interaction.encoded_patch || interaction.extracted_payload || {},
    applied: Boolean(interaction.applied),
    confidence: Number(interaction.confidence) || 0,
    assistant_reply: interaction.assistant_reply || ""
  };
}

async function supabaseFetch(path: string, options: any = {}) {
  if (typeof fetch !== "function") {
    return { ok: false, data: null, error: "fetch_unavailable" };
  }
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${path}`;
  const headers = {
    apikey: SUPABASE_CONFIG.publishableKey,
    Authorization: `Bearer ${SUPABASE_CONFIG.anonJwt}`,
    "Content-Type": "application/json",
    ...(options.headers || {})
  };
  try {
    const res = await fetch(url, {
      ...options,
      headers
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return { ok: false, data: null, error: `HTTP ${res.status}: ${errText}` };
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    return { ok: true, data, error: null };
  } catch (err) {
    return { ok: false, data: null, error: err?.message || "network_error" };
  }
}

async function fetchAllPaginated(basePath: string, pageSize = 1000) {
  const allRows: any[] = [];
  let offset = 0;
  while (true) {
    const sep = basePath.includes("?") ? "&" : "?";
    const res = await supabaseFetch(`${basePath}${sep}limit=${pageSize}&offset=${offset}`);
    if (!res.ok) {
      return res;
    }
    const page = Array.isArray(res.data) ? res.data : [];
    allRows.push(...page);
    if (page.length < pageSize) {
      break;
    }
    offset += pageSize;
  }
  return { ok: true, data: allRows, error: null };
}

export async function fetchAllAccountsFromSupabase() {
  const [accRes, ncRes] = await Promise.all([
    fetchAllPaginated("accounts?select=*&order=id.asc"),
    fetchAllPaginated("need_centers?select=*&order=account_id.asc,position.asc,id.asc")
  ]);
  if (!accRes.ok || !ncRes.ok) {
    return { ok: false, data: null, error: accRes.error || ncRes.error };
  }
  const ncsByAccount = new Map<string, any[]>();
  for (const nc of ncRes.data || []) {
    const list = ncsByAccount.get(nc.account_id);
    if (list) {
      list.push(nc);
    } else {
      ncsByAccount.set(nc.account_id, [nc]);
    }
  }
  const accounts = (accRes.data || []).map((row) =>
    mapDbToAccount(row, ncsByAccount.get(row.id) || [])
  );
  return { ok: true, data: accounts, error: null };
}

export async function upsertAccountsToSupabase(accounts) {
  if (!Array.isArray(accounts) || accounts.length === 0) {
    return { ok: true, data: [], error: null };
  }
  const accountRows = accounts.map(mapAccountToDb);
  const ncRows = [];
  for (const acc of accounts) {
    (acc.needCenters || []).forEach((nc, idx) => {
      ncRows.push(mapNeedCenterToDb(nc, acc.id, idx));
    });
  }

  const accRes = await supabaseFetch("accounts?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(accountRows)
  });
  if (!accRes.ok) return accRes;

  if (ncRows.length === 0) return accRes;

  const ncRes = await supabaseFetch("need_centers?on_conflict=account_id,id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(ncRows)
  });
  return ncRes;
}

export async function upsertNeedCentersToSupabase(accountId, needCenters) {
  if (!Array.isArray(needCenters) || needCenters.length === 0) {
    return { ok: true, data: [], error: null };
  }
  const ncRows = needCenters.map((nc, idx) =>
    mapNeedCenterToDb(nc, accountId, idx)
  );
  return supabaseFetch("need_centers?on_conflict=account_id,id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(ncRows)
  });
}

export async function patchNeedCenterInSupabase(
  ncId,
  patchFields,
  fallbackAccountId = null,
  fallbackNeedCenter = null,
  fallbackIdx = 0
) {
  const dbPatch = {};
  const map = {
    ancoraggio: "ancoraggio",
    qualitaPivot: "qualita_pivot",
    statoNeed: "stato_need",
    painSpecifico: "pain_specifico",
    presidioAttuale: "presidio_attuale",
    barrieraLeva: "barriera_leva",
    tipoMossa: "tipo_mossa",
    prossimaAzione: "prossima_azione",
    dataScadenzaAzione: "data_scadenza_azione",
    completata: "completata"
  };
  for (const [k, v] of Object.entries(patchFields || {})) {
    if (!map[k] || v === undefined) continue;
    if (k === "dataScadenzaAzione") {
      dbPatch[map[k]] = v && String(v).trim() ? String(v).trim() : null;
    } else if (v !== null) {
      dbPatch[map[k]] = v;
    }
  }
  if (Object.keys(dbPatch).length === 0) {
    return { ok: true, data: null, error: null };
  }
  const patchPath = fallbackAccountId
    ? `need_centers?account_id=eq.${encodeURIComponent(fallbackAccountId)}&id=eq.${encodeURIComponent(ncId)}`
    : `need_centers?id=eq.${encodeURIComponent(ncId)}`;
  const patchRes = await supabaseFetch(
    patchPath,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(dbPatch)
    }
  );
  if (patchRes.ok && Array.isArray(patchRes.data) && patchRes.data.length > 0) {
    return patchRes;
  }
  if (fallbackAccountId && fallbackNeedCenter) {
    const row = mapNeedCenterToDb(
      fallbackNeedCenter,
      fallbackAccountId,
      fallbackIdx
    );
    return supabaseFetch("need_centers?on_conflict=account_id,id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify([row])
    });
  }
  return patchRes;
}

export async function insertSnapshotToSupabase(snap) {
  return supabaseFetch("kpi_snapshots", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(mapSnapshotToDb(snap))
  });
}

export async function fetchSnapshotsFromSupabase() {
  const res = await supabaseFetch("kpi_snapshots?select=*&order=id.asc");
  if (!res.ok) return res;
  return {
    ok: true,
    data: (res.data || []).map(mapDbToSnapshot),
    error: null
  };
}

export async function insertSalesiaInteractionToSupabase(interaction) {
  return supabaseFetch("salesia_interactions", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(mapSalesiaInteractionToDb(interaction))
  });
}

export async function fetchSalesiaInteractionsFromSupabase() {
  const res = await supabaseFetch("salesia_interactions?select=*&order=id.asc");
  if (!res.ok) return res;
  return {
    ok: true,
    data: res.data || [],
    error: null
  };
}

if (typeof window !== "undefined") {
  window.RadarSupabase = {
    SUPABASE_CONFIG,
    mapAccountToDb,
    mapNeedCenterToDb,
    mapDbToNeedCenter,
    mapDbToAccount,
    mapSnapshotToDb,
    mapDbToSnapshot,
    mapSalesiaInteractionToDb,
    fetchAllAccountsFromSupabase,
    upsertAccountsToSupabase,
    upsertNeedCentersToSupabase,
    patchNeedCenterInSupabase,
    insertSnapshotToSupabase,
    fetchSnapshotsFromSupabase,
    insertSalesiaInteractionToSupabase,
    fetchSalesiaInteractionsFromSupabase
  };
}
