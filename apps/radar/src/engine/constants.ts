/**
 * Canonical constants, enums, and formatting helpers for
 * Corporate Account Intelligence & Whitespace Radar (v2.6)
 */

export const STORAGE_KEYS = {
  ACCOUNTS: "radar_intelligence_accounts_v2",
  SNAPSHOTS: "radar_intelligence_snapshots_v1",
  THEME: "radar_theme"
};

export const KAM_OWNERS = [
  "Marco Rossi",
  "Laura Bianchi",
  "Giuseppe Verdi"
];

export const CLUSTER_ATECO = [
  "Manifattura Export",
  "Chimico-Farmaceutico",
  "Agroalimentare GDO",
  "Logistica & Trasporti",
  "Costruzioni & Real Estate",
  "Servizi & Tech B2B"
];

export const PANIER_TYPES = [
  "Top 10 Revenue",
  "Scadenza < 6 Mesi",
  "Sleeping Giant"
];

export const NEED_CENTER_NAMES = [
  "1. Credit & Risk",
  "2. Sales & Marketing Growth",
  "3. Compliance & AML",
  "4. ESG & Filiera",
  "5. Debt Collection & NPL",
  "6. Finanza Agevolata"
];

export const SYSTEM_TRIGGERS = [
  "🔥 ALTO POTENZIALE (Alert Radar)",
  "⚪ Standard"
];

export const ANCORAGGI = [
  "L1 Attivo (C-Level)",
  "L2 Attivo (Decision Maker)",
  "Solo L3 - Inesplorato sopra",
  "Solo L3 - Bloccati dal contatto",
  "Vuoto - Inesplorato",
  "Vuoto - Rifiuto Diretto"
];

export const QUALITA_PIVOT = [
  "⭐ Sponsor / Pivot",
  "Neutrale / Ricettivo",
  "Transazionale / Freddo",
  "Ostile / Sponsor Competitor",
  "N/A"
];

export const STATO_NEED = [
  "1. Progetto Aperto / Urgenza",
  "2. Pain Latente",
  "3. Need Assente",
  "4. Ignoto"
];

export const PRESIDIO_ATTUALE = [
  "Proprietario - Avanzato",
  "Proprietario - Base/Parziale",
  "Competitor",
  "In-House / Excel",
  "Scoperto",
  "Ignoto"
];

export const TIPO_MOSSE = [
  "🛡️ DIFESA (Salita a L1/L2)",
  "📈 UPSELLING (Upgrade/API)",
  "🌉 CROSS-SELLING (Warm Intro da Pivot)",
  "⚔️ DISPLACEMENT (Attacco Competitor)",
  "⏸️ In Pausa / Non prioritario"
];

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return `${Math.round(num).toLocaleString("it-IT")} €`;
}

export function formatPercent(value, decimals = 1) {
  const num = Number(value) || 0;
  return `${num.toFixed(decimals)}%`;
}

export function getTodayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function matchesAccountSearch(account: any, query: string): boolean {
  const q = (query || "").trim().toLowerCase();
  if (!q) return true;
  if (!account) return false;
  return (
    (account.accountName || "").toLowerCase().includes(q) ||
    (account.piva || "").toLowerCase().includes(q) ||
    (account.citta || "").toLowerCase().includes(q) ||
    (account.businessInfo?.provincia || "").toLowerCase().includes(q) ||
    (account.clusterAteco || "").toLowerCase().includes(q) ||
    (account.businessInfo?.atecoDesc || "").toLowerCase().includes(q) ||
    (account.businessInfo?.gruppo || "").toLowerCase().includes(q) ||
    (account.kamOwner || "").toLowerCase().includes(q)
  );
}

