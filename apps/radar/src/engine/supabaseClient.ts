/**
 * Supabase Master DB Client & Bidirectional camelCase <-> snake_case Mappers
 * Aligned 100% with Postgres schema (App v2.9 / SSOT v1.3.0)
 */
import type { SupportTicket, TicketEvent } from "../types/domain";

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
    note_strategiche: acc.noteStrategiche || "",
    business_info: acc.businessInfo ?? null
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
    businessInfo: row.business_info || null,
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
  const basePatch =
    interaction.encoded_patch && typeof interaction.encoded_patch === "object"
      ? { ...interaction.encoded_patch }
      : interaction.extracted_payload && typeof interaction.extracted_payload === "object"
        ? { ...interaction.extracted_payload }
        : {};

  const telemetry: Record<string, any> = {
    ...(basePatch._telemetry || {})
  };
  if (interaction.intent_type !== undefined) {
    telemetry.intent_type = interaction.intent_type;
  } else if (interaction.intent !== undefined) {
    telemetry.intent_type = interaction.intent;
  }
  if (interaction.topic_tags !== undefined) {
    telemetry.topic_tags = interaction.topic_tags;
  }
  if (interaction.response_time_ms !== undefined) {
    telemetry.response_time_ms = interaction.response_time_ms;
  }
  if (interaction.model_used !== undefined) {
    telemetry.model_used = interaction.model_used;
  }
  if (Object.keys(telemetry).length > 0) {
    basePatch._telemetry = telemetry;
  }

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
    encoded_patch: basePatch,
    applied: Boolean(interaction.applied),
    confidence: Number(interaction.confidence) || 0,
    assistant_reply: interaction.assistant_reply || ""
  };
}

export const AUTH_SESSION_STORAGE_KEY = "radar_auth_session_v1";

const AUTH_CLEAR_STORAGE_KEYS = [
  AUTH_SESSION_STORAGE_KEY,
  "radar_intelligence_accounts_v2",
  "radar_intelligence_snapshots_v1",
  "radar_support_tickets_v1",
  "radar_salesia_feedback_v1"
];

export interface AuthUser {
  id: string;
  email?: string;
  app_metadata?: {
    role?: string;
    [key: string]: any;
  };
  user_metadata?: Record<string, any>;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  expires_in?: number;
  token_type?: string;
  user: AuthUser;
}

let inflightRefresh: Promise<AuthSession | null> | null = null;

function isAdminUser(user: AuthUser | null | undefined): boolean {
  return user?.app_metadata?.role === "admin";
}

function saveAuthSession(session: AuthSession): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota errors
  }
}

export function clearAuthAndAppStorage(): void {
  if (typeof localStorage === "undefined") return;
  for (const key of AUTH_CLEAR_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

export function getStoredAuthSession(): AuthSession | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (
      !parsed ||
      typeof parsed.access_token !== "string" ||
      !parsed.access_token ||
      !isAdminUser(parsed.user)
    ) {
      localStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function fetchAuthUser(accessToken: string): Promise<AuthUser | null> {
  if (typeof fetch !== "function" || !accessToken) return null;
  try {
    const res = await fetch(`${SUPABASE_CONFIG.url}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Authorization: `Bearer ${accessToken}`
      }
    });
    if (!res.ok) return null;
    return (await res.json()) as AuthUser;
  } catch {
    return null;
  }
}

function normalizeSessionPayload(data: any, fallbackUser?: AuthUser | null): AuthSession | null {
  if (!data || typeof data.access_token !== "string" || !data.access_token) {
    return null;
  }
  const user: AuthUser | null = data.user || fallbackUser || null;
  if (!user) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof data.expires_at === "number" && Number.isFinite(data.expires_at)
      ? data.expires_at
      : nowSec + (Number(data.expires_in) || 3600);
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token || "",
    expires_at: expiresAt,
    expires_in: Number(data.expires_in) || 3600,
    token_type: data.token_type || "bearer",
    user
  };
}

export async function signInWithPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; session: AuthSession | null; error: string | null }> {
  if (typeof fetch !== "function") {
    return { ok: false, session: null, error: "fetch_unavailable" };
  }
  const cleanEmail = (email || "").trim();
  if (!cleanEmail || !password) {
    return { ok: false, session: null, error: "Inserisci email e password." };
  }

  try {
    const res = await fetch(`${SUPABASE_CONFIG.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email: cleanEmail, password })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        data?.error_description ||
        data?.msg ||
        data?.message ||
        data?.error ||
        `Errore autenticazione (HTTP ${res.status})`;
      return { ok: false, session: null, error: String(msg) };
    }

    const user: AuthUser | null =
      data?.user || (data?.access_token ? await fetchAuthUser(data.access_token) : null);

    if (!isAdminUser(user)) {
      if (data?.access_token) {
        fetch(`${SUPABASE_CONFIG.url}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_CONFIG.publishableKey,
            Authorization: `Bearer ${data.access_token}`
          }
        }).catch(() => {});
      }
      clearAuthAndAppStorage();
      return {
        ok: false,
        session: null,
        error: "Accesso riservato al ruolo Admin"
      };
    }

    const session = normalizeSessionPayload(data, user);
    if (!session) {
      return { ok: false, session: null, error: "Sessione non valida." };
    }

    saveAuthSession(session);
    return { ok: true, session, error: null };
  } catch (err: any) {
    return {
      ok: false,
      session: null,
      error: err?.message || "Errore di rete durante il login"
    };
  }
}

async function refreshAuthSession(session: AuthSession): Promise<AuthSession | null> {
  if (typeof fetch !== "function" || !session.refresh_token) {
    return null;
  }
  if (inflightRefresh) {
    return inflightRefresh;
  }

  inflightRefresh = (async () => {
    try {
      const res = await fetch(
        `${SUPABASE_CONFIG.url}/auth/v1/token?grant_type=refresh_token`,
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_CONFIG.publishableKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ refresh_token: session.refresh_token })
        }
      );
      if (!res.ok) {
        clearAuthAndAppStorage();
        return null;
      }
      const data = await res.json().catch(() => null);
      const user: AuthUser | null =
        data?.user ||
        (data?.access_token ? await fetchAuthUser(data.access_token) : null) ||
        session.user;

      if (!isAdminUser(user)) {
        clearAuthAndAppStorage();
        return null;
      }

      const nextSession = normalizeSessionPayload(data, user);
      if (!nextSession) {
        clearAuthAndAppStorage();
        return null;
      }

      saveAuthSession(nextSession);
      return nextSession;
    } catch {
      return null;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

export async function getValidAccessToken(): Promise<string> {
  const session = getStoredAuthSession();
  if (!session) {
    throw new Error("auth_required");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expires_at && nowSec < session.expires_at - 60) {
    return session.access_token;
  }
  const refreshed = await refreshAuthSession(session);
  if (!refreshed || !refreshed.access_token) {
    throw new Error("auth_required");
  }
  return refreshed.access_token;
}

export async function signOut(): Promise<void> {
  const session = getStoredAuthSession();
  if (session?.access_token && typeof fetch === "function") {
    try {
      await fetch(`${SUPABASE_CONFIG.url}/auth/v1/logout`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_CONFIG.publishableKey,
          Authorization: `Bearer ${session.access_token}`
        }
      });
    } catch {
      // always clear local storage even if network logout fails
    }
  }
  clearAuthAndAppStorage();
}

async function supabaseFetch(path: string, options: any = {}) {
  if (typeof fetch !== "function") {
    return { ok: false, data: null, error: "fetch_unavailable" };
  }
  let accessToken: string;
  try {
    accessToken = await getValidAccessToken();
  } catch {
    return { ok: false, data: null, error: "auth_required" };
  }
  const url = `${SUPABASE_CONFIG.url}/rest/v1/${path}`;
  const headers = {
    apikey: SUPABASE_CONFIG.publishableKey,
    Authorization: `Bearer ${accessToken}`,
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

export const SUPPORT_TICKETS_STORAGE_KEY = "radar_support_tickets_v1";
const SALESIA_FEEDBACK_STORAGE_KEY = "radar_salesia_feedback_v1";

function loadLocalSupportTickets(): SupportTicket[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(SUPPORT_TICKETS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalSupportTickets(tickets: SupportTicket[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(SUPPORT_TICKETS_STORAGE_KEY, JSON.stringify(tickets));
  } catch {
    // ignore quota errors
  }
}

export function mapSupportTicketToDb(ticket: SupportTicket) {
  return {
    id: ticket.id,
    ticket_code: ticket.ticketCode,
    type: ticket.type,
    severity: ticket.severity,
    area: ticket.area || "other",
    title: ticket.title,
    description: ticket.description,
    source_message: ticket.sourceMessage,
    status: ticket.status,
    l2_feedback: ticket.l2Feedback ?? null,
    resolution_action: ticket.resolutionAction ?? null,
    created_by: ticket.createdBy || "KAM",
    created_at: ticket.createdAt,
    updated_at: ticket.updatedAt
  };
}

export function mapTicketEventToDb(event: TicketEvent) {
  return {
    id: event.id,
    ticket_id: event.ticketId,
    from_status: event.fromStatus ?? null,
    to_status: event.toStatus,
    actor: event.actor,
    note: event.note || "",
    created_at: event.createdAt
  };
}

export function mapDbToTicketEvent(row: any): TicketEvent {
  return {
    id: String(row.id),
    ticketId: String(row.ticket_id),
    fromStatus: row.from_status ?? null,
    toStatus: row.to_status,
    actor: row.actor || "system",
    note: row.note || "",
    createdAt: row.created_at || new Date().toISOString()
  };
}

export function mapDbToSupportTicket(row: any, events: TicketEvent[] = []): SupportTicket {
  return {
    id: String(row.id),
    ticketCode: row.ticket_code || `TKT-${String(row.id).slice(-6)}`,
    type: row.type === "enhancement" ? "enhancement" : "bug",
    severity: row.severity || "medium",
    area: row.area || "other",
    title: row.title || "",
    description: row.description || "",
    sourceMessage: row.source_message || "",
    status: row.status || "open",
    l2Feedback: row.l2_feedback ?? null,
    resolutionAction: row.resolution_action ?? null,
    createdBy: row.created_by || "KAM",
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
    events
  };
}

export async function fetchSupportTickets(): Promise<{
  ok: boolean;
  data: SupportTicket[];
  source: "supabase" | "localStorage";
  error: string | null;
}> {
  const [ticketsRes, eventsRes] = await Promise.all([
    supabaseFetch("support_tickets?select=*&order=created_at.desc"),
    supabaseFetch("support_ticket_events?select=*&order=created_at.asc")
  ]);

  if (!ticketsRes.ok) {
    const localTickets = loadLocalSupportTickets();
    return {
      ok: true,
      data: localTickets,
      source: "localStorage",
      error: ticketsRes.error
    };
  }

  const eventsByTicket = new Map<string, TicketEvent[]>();
  if (eventsRes.ok && Array.isArray(eventsRes.data)) {
    for (const row of eventsRes.data) {
      const ev = mapDbToTicketEvent(row);
      const list = eventsByTicket.get(ev.ticketId);
      if (list) list.push(ev);
      else eventsByTicket.set(ev.ticketId, [ev]);
    }
  }

  const dbTickets: SupportTicket[] = (Array.isArray(ticketsRes.data) ? ticketsRes.data : []).map(
    (row) => mapDbToSupportTicket(row, eventsByTicket.get(String(row.id)) || [])
  );

  // Merge any local-only tickets not yet synced to Postgres
  const localTickets = loadLocalSupportTickets();
  const dbIds = new Set(dbTickets.map((t) => t.id));
  const merged = [...dbTickets, ...localTickets.filter((lt) => !dbIds.has(lt.id))];
  merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  saveLocalSupportTickets(merged);

  return {
    ok: true,
    data: merged,
    source: "supabase",
    error: null
  };
}

export async function upsertSupportTicket(ticket: SupportTicket): Promise<{
  ok: boolean;
  data: SupportTicket;
  source: "supabase" | "localStorage";
  error: string | null;
}> {
  const current = loadLocalSupportTickets();
  const idx = current.findIndex((t) => t.id === ticket.id);
  const existingEvents = idx >= 0 ? current[idx].events || [] : [];
  const nextTicket: SupportTicket = {
    ...ticket,
    events: ticket.events && ticket.events.length > 0 ? ticket.events : existingEvents
  };
  if (idx >= 0) {
    current[idx] = nextTicket;
  } else {
    current.unshift(nextTicket);
  }
  saveLocalSupportTickets(current);

  const res = await supabaseFetch("support_tickets?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify([mapSupportTicketToDb(nextTicket)])
  });

  return {
    ok: true,
    data: nextTicket,
    source: res.ok ? "supabase" : "localStorage",
    error: res.ok ? null : res.error
  };
}

export async function insertTicketEvent(event: TicketEvent): Promise<{
  ok: boolean;
  data: TicketEvent;
  source: "supabase" | "localStorage";
  error: string | null;
}> {
  const current = loadLocalSupportTickets();
  const idx = current.findIndex((t) => t.id === event.ticketId);
  if (idx >= 0) {
    const existing = current[idx].events || [];
    if (!existing.some((e) => e.id === event.id)) {
      current[idx] = {
        ...current[idx],
        events: [...existing, event]
      };
      saveLocalSupportTickets(current);
    }
  }

  const res = await supabaseFetch("support_ticket_events?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify([mapTicketEventToDb(event)])
  });

  return {
    ok: true,
    data: event,
    source: res.ok ? "supabase" : "localStorage",
    error: res.ok ? null : res.error
  };
}

export async function updateSalesiaInteractionFeedback(
  id: string | number,
  rating: 1 | -1
): Promise<{
  ok: boolean;
  data: { id: string | number; rating: 1 | -1 };
  source: "supabase" | "localStorage";
  error: string | null;
}> {
  if (typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(SALESIA_FEEDBACK_STORAGE_KEY);
      const map = raw ? JSON.parse(raw) : {};
      map[String(id)] = { rating, updatedAt: new Date().toISOString() };
      localStorage.setItem(SALESIA_FEEDBACK_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // ignore storage errors
    }
  }

  const res = await supabaseFetch(
    `salesia_interactions?id=eq.${encodeURIComponent(String(id))}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ feedback_rating: rating })
    }
  );

  return {
    ok: true,
    data: { id, rating },
    source: res.ok ? "supabase" : "localStorage",
    error: res.ok ? null : res.error
  };
}
