/**
 * Salesia AI Assistant Engine (B2B Verbatim Parser, New Account Detection & Strategic Q&A)
 * Connects to Supabase Edge Function `salesia-llm` (gemini-2.5-flash-lite)
 * with silent fallback to the local deterministic engine.
 */

import { NEED_CENTER_NAMES, formatCurrency, getTodayISO } from "./constants";
import { SUPABASE_CONFIG, getValidAccessToken } from "./supabaseClient";
import { computeRowDiagnosis } from "./diagnosis";
import {
  computeAccountSoW,
  computeDashboardKPIs,
  daysToRenewal,
  hasAccountSponsor
} from "./kpi";
import { findSimilarAccounts } from "./similarity";
import type {
  SupportTicket,
  TicketArea,
  TicketEvent,
  TicketSeverity,
  TicketStatus,
  TicketType
} from "../types/domain";

export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ["triaged", "in_progress", "wont_fix"],
  triaged: ["in_progress", "resolved", "wont_fix"],
  in_progress: ["resolved", "wont_fix"],
  resolved: [],
  wont_fix: []
};

export function transitionTicketStatus(
  ticket: SupportTicket,
  toStatus: TicketStatus,
  actor: string,
  note: string,
  l2Feedback?: string,
  resolutionAction?: string
): { ticket: SupportTicket; event: TicketEvent } {
  const allowed = TICKET_TRANSITIONS[ticket.status] || [];
  if (!allowed.includes(toStatus)) {
    throw new Error(`Invalid ticket status transition: ${ticket.status} -> ${toStatus}`);
  }
  const now = new Date().toISOString();
  const event: TicketEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ticketId: ticket.id,
    fromStatus: ticket.status,
    toStatus,
    actor: actor || "system",
    note: note || "",
    createdAt: now
  };
  const updatedTicket: SupportTicket = {
    ...ticket,
    status: toStatus,
    updatedAt: now,
    ...(l2Feedback !== undefined ? { l2Feedback } : {}),
    ...(resolutionAction !== undefined ? { resolutionAction } : {}),
    events: [...(ticket.events || []), event]
  };
  return { ticket: updatedTicket, event };
}

export const ALLOWED_TICKET_TYPES = new Set<TicketType>(["bug", "enhancement"]);
export const ALLOWED_TICKET_SEVERITIES = new Set<TicketSeverity>([
  "low",
  "medium",
  "high",
  "critical"
]);
export const ALLOWED_TICKET_AREAS = new Set<TicketArea>([
  "search",
  "ui_mobile",
  "salesia",
  "data_sync",
  "radar",
  "other"
]);

export const TICKET_AREA_LABELS: Record<TicketArea, string> = {
  search: "Ricerca e Filtri",
  ui_mobile: "Interfaccia e Mobile",
  salesia: "Assistente Salesia",
  data_sync: "Dati ed Esportazione",
  radar: "Radar e Matrice",
  other: "Generale"
};

export const TICKET_SEVERITY_LABELS: Record<TicketSeverity, string> = {
  low: "Bassa",
  medium: "Media",
  high: "Alta",
  critical: "Critica"
};

const SUPPORT_BUG_REGEX =
  /\b(non\s+riesco\s+a|bug|errore|non\s+funziona|si\s+blocca|crash|anomalia|rotto|sbagliato|segnalo)\b/i;

const SUPPORT_PROBLEM_PREP_REGEX = /\bproblema\s+(?:con|di|nel|nella|sul|sulla)\b/i;

const SUPPORT_ENHANCEMENT_REGEX =
  /\b(vorrei|aggiungere|miglioria|migliorare|funzionalit[àa]|esportare|nuova\s+feature|richiesta\s+di\s+modifica|sarebbe\s+utile)\b/i;

const EXPLICIT_EVOLUTIVA_COMMAND_REGEX = /^\s*evolutiva\s*[:\-]/i;

const META_SALESIA_ACTION_REGEX =
  /\bnon\s+hai\s+(?:generato|aperto|creato|classificato|rilevato|capito|risposto)\b/i;

const META_SALESIA_INTERROGATIVE_REGEX =
  /^\s*(?:come\s+mai|perch[eé]|spiegami|come\s+funziona|come\s+posso|come\s+si\s+fa|come\s+apro|come\s+si\s+apre)\b/i;

const META_SALESIA_SUBJECT_REGEX =
  /\b(?:evolutiv[ae]|ticket|segnalazion[ei]|salesia|assistente)\b/i;

const ACTIONABLE_BUG_SYMPTOM_REGEX =
  /\b(?:non\s+riesco\s+a|errore|non\s+funziona|si\s+blocca|crash|anomalia|rotto)\b/i;

const DEICTIC_ACCOUNT_REGEX =
  /\b(?:questo\s+account|questo\s+cliente|questa\s+azienda|scheda\s+aperta|account\s+selezionato|cliente\s+selezionato|brief\s+account\s+selezionato|account\s+corrente)\b/i;

const GENERIC_PORTFOLIO_REGEX =
  /\b(?:portafoglio|top\s*3|priorit[àa]|chi\s+chiamare|scadut[eio]?|to-do|cross-?sell|whitespace|churn|competitor|sponsor|pivot)\b/i;

export function isMetaSalesiaQuestion(text: string): boolean {
  const clean = (text || "").trim();
  if (!clean) return false;
  if (ACTIONABLE_BUG_SYMPTOM_REGEX.test(clean)) return false;
  if (EXPLICIT_EVOLUTIVA_COMMAND_REGEX.test(clean)) return false;
  if (META_SALESIA_ACTION_REGEX.test(clean)) return true;
  if (
    META_SALESIA_INTERROGATIVE_REGEX.test(clean) &&
    META_SALESIA_SUBJECT_REGEX.test(clean) &&
    !SUPPORT_ENHANCEMENT_REGEX.test(clean)
  ) {
    return true;
  }
  return false;
}

export function resolveEffectiveAccountId(
  text: string,
  accounts: any[] = [],
  selectedAccountId: string | null = null
): string | null {
  const clean = (text || "").trim();
  if (!clean) return null;
  if (isMetaSalesiaQuestion(clean) || detectSupportIntent(clean)) {
    return null;
  }

  const explicitMatch = findMatchingAccount(clean, accounts, null, false);
  if (explicitMatch.account) {
    return explicitMatch.account.id;
  }

  if (selectedAccountId) {
    if (DEICTIC_ACCOUNT_REGEX.test(clean)) {
      return selectedAccountId;
    }
    if (GENERIC_PORTFOLIO_REGEX.test(clean)) {
      return null;
    }
    return selectedAccountId;
  }

  return null;
}

export function detectSupportIntent(text: string): boolean {
  const clean = (text || "").trim();
  if (!clean) return false;
  if (isMetaSalesiaQuestion(clean)) return false;

  const isB2BVerbatim =
    /\b(ho parlato|meeting|call|incontrato|riferisce|usa cribis|usa d&b|cash\s*flow|cashflow|credit\s*risk|esg|aml)\b/i.test(
      clean
    ) &&
    !/\b(bug|errore|non\s+funziona|evolutiva|non\s+riesco\s+a\s+(?:cercare|ricercare|filtrare|salvare|esportare|aprire|vedere))\b/i.test(
      clean
    );
  if (isB2BVerbatim) return false;

  if (
    SUPPORT_BUG_REGEX.test(clean) ||
    SUPPORT_PROBLEM_PREP_REGEX.test(clean) ||
    SUPPORT_ENHANCEMENT_REGEX.test(clean) ||
    EXPLICIT_EVOLUTIVA_COMMAND_REGEX.test(clean)
  ) {
    return true;
  }

  // Standalone "evolutiva" only when not phrased as a question
  if (/\bevolutiva\b/i.test(clean) && !clean.endsWith("?")) {
    return true;
  }

  return false;
}

function detectTicketArea(textLower: string): TicketArea {
  if (/\b(cercare|ricerca|ricercare|partita\s*iva|p\.?\s*iva|filtro|filtrare|search)\b/i.test(textLower)) {
    return "search";
  }
  if (/\b(mobile|smartphone|schermo|responsive|layout|pulsante|bottone|tab|menu|ui|grafica)\b/i.test(textLower)) {
    return "ui_mobile";
  }
  if (/\b(salesia|chat|assistente|vocale|microfono|verbatim|ai)\b/i.test(textLower)) {
    return "salesia";
  }
  if (/\b(sync|sincronizz|supabase|salva|salvataggio|caricamento|dati|export|esportare|csv|excel|json)\b/i.test(textLower)) {
    return "data_sync";
  }
  if (/\b(radar|dashboard|kpi|matrice|archetipo|similarit|opportunità)\b/i.test(textLower)) {
    return "radar";
  }
  return "other";
}

export interface SupportTicketDraft {
  type: TicketType;
  severity: TicketSeverity;
  area: TicketArea;
  title: string;
  description: string;
  sourceMessage: string;
  topicTags: string[];
}

export function extractSupportTicket(text: string): SupportTicketDraft {
  const clean = (text || "").trim();
  const lower = clean.toLowerCase();

  const isBug = SUPPORT_BUG_REGEX.test(lower) || SUPPORT_PROBLEM_PREP_REGEX.test(lower);
  const type: TicketType = isBug ? "bug" : "enhancement";

  let severity: TicketSeverity = isBug ? "medium" : "low";
  if (/\b(bloccante|critico|impossibile|crash|non\s+si\s+apre|data\s+loss|pers[io])\b/i.test(lower)) {
    severity = "critical";
  } else if (/\b(non\s+riesco|non\s+funziona|errore|urgente)\b/i.test(lower)) {
    severity = "high";
  } else if (/\b(evolutiva|vorrei|miglioria|aggiungere|esportare)\b/i.test(lower)) {
    severity = "medium";
  }

  const area = detectTicketArea(lower);
  const normalized = clean.replace(/\s+/g, " ");
  const title = normalized.length > 72 ? `${normalized.slice(0, 69)}...` : normalized;

  const topicTags: string[] = [type, area];
  if (severity === "high" || severity === "critical") {
    topicTags.push(`severity:${severity}`);
  }

  return {
    type,
    severity,
    area,
    title: title || (type === "bug" ? "Segnalazione anomalia" : "Richiesta evolutiva"),
    description: clean,
    sourceMessage: clean,
    topicTags
  };
}

function buildSupportTicketReply(draft: SupportTicketDraft): string {
  const tipoLabel = draft.type === "bug" ? "Bug / Anomalia" : "Evolutiva / Miglioria";
  const areaLabel = TICKET_AREA_LABELS[draft.area] || "Generale";
  const severityLabel = TICKET_SEVERITY_LABELS[draft.severity] || "Media";
  return `Ho registrato e classificato la tua segnalazione come **${tipoLabel}** (ambito ${areaLabel}, priorità ${severityLabel}). La trovi subito nella sezione **Segnalazioni** per seguirne lo stato e il riscontro del team di supporto.`;
}

const GENERIC_LEGAL_TOKENS = new Set([
  "spa",
  "srl",
  "snc",
  "sas",
  "s.p.a.",
  "s.r.l.",
  "gruppo",
  "group",
  "italia",
  "azienda",
  "societa"
]);

/**
 * Extracts an explicitly mentioned company name (e.g. "Verdi Gioiello SpA")
 * from a verbatim note if present.
 */
export function extractMentionedCompanyName(text) {
  if (!text) return null;
  const legalPattern =
    /\b([A-ZÀ-Ü][A-Za-zÀ-ü0-9&'’.-]+(?:\s+[A-ZÀ-Ü][A-Za-zÀ-ü0-9&'’.-]+){0,3}\s+(?:S\.?p\.?A\.?|S\.?r\.?l\.?|S\.?n\.?c\.?|S\.?a\.?s\.?|Group|Gruppo))\b/;
  const m1 = text.match(legalPattern);
  if (m1 && m1[1]) {
    return m1[1].trim();
  }
  const prepPattern =
    /\b(?:di|con|su|cliente|azienda|account)\s+([A-ZÀ-Ü][A-Za-zÀ-ü0-9&'’.-]+(?:\s+[A-ZÀ-Ü][A-Za-zÀ-ü0-9&'’.-]+){1,3})(?=\s+(?:su|per|in|che|ha|usa|:|,|\.)|$)/;
  const m2 = text.match(prepPattern);
  if (m2 && m2[1]) {
    return m2[1].trim();
  }
  return null;
}

function findMatchingAccount(text, accounts, selectedAccountId, allowSelectedFallback = true) {
  if (!Array.isArray(accounts) || accounts.length === 0) {
    return { account: null, proposedAccountName: extractMentionedCompanyName(text) };
  }
  const textLower = (text || "").toLowerCase();

  // 1. Exact substring match on full accountName
  for (const acc of accounts) {
    const nameLower = (acc.accountName || "").toLowerCase();
    if (nameLower && textLower.includes(nameLower)) {
      return { account: acc, proposedAccountName: null };
    }
  }

  // 2. Check if an explicit company name was mentioned in the text
  const mentioned = extractMentionedCompanyName(text);
  if (mentioned) {
    const mentionedLower = mentioned.toLowerCase();
    const mentionedTokens = mentionedLower
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !GENERIC_LEGAL_TOKENS.has(t));

    // Match against accounts only if tokens overlap with the mentioned company
    for (const acc of accounts) {
      const accLower = (acc.accountName || "").toLowerCase();
      if (mentionedTokens.length > 0 && mentionedTokens.every((t) => accLower.includes(t))) {
        return { account: acc, proposedAccountName: null };
      }
    }

    // Explicit company name mentioned that is NOT in portfolio -> New Account candidate!
    return { account: null, proposedAccountName: mentioned };
  }

  // 3. Distinctive token match on text when no explicit new company phrase was found
  for (const acc of accounts) {
    const tokens = (acc.accountName || "")
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4 && !GENERIC_LEGAL_TOKENS.has(t));
    if (tokens.some((tok) => textLower.includes(tok))) {
      return { account: acc, proposedAccountName: null };
    }
  }

  // 4. Fallback to selectedAccountId only when no company was named
  if (allowSelectedFallback && selectedAccountId) {
    const sel = accounts.find((a) => a.id === selectedAccountId) || null;
    return { account: sel, proposedAccountName: null };
  }

  return { account: null, proposedAccountName: null };
}

function detectNeedCenterName(textLower) {
  if (
    /\b(collection|recupero|npl|cash\s*flow|cashflow|incassi|insolut[io]?|scadut[io]?|incagliat)\b/i.test(
      textLower
    )
  ) {
    return NEED_CENTER_NAMES[4]; // 5. Debt Collection & NPL
  }
  if (/\b(esg|csrd|filiera|sostenibilit|scope\s*3?)\b/i.test(textLower)) {
    return NEED_CENTER_NAMES[3]; // 4. ESG & Filiera
  }
  if (
    /\b(compliance|aml|antiriciclaggio|kyc|due\s*diligence|sanzioni|antimafia|white\s*list|titolar[ie]\s*effettiv)\b/i.test(
      textLower
    )
  ) {
    return NEED_CENTER_NAMES[2]; // 3. Compliance & AML
  }
  if (
    /\b(finanza\s*agevolata|pnrr|bandi|contributi|r&d|patent\s*box|transizione\s*5\.0)\b/i.test(
      textLower
    )
  ) {
    return NEED_CENTER_NAMES[5]; // 6. Finanza Agevolata
  }
  if (
    /\b(sales|marketing|lead|prospect|crm|crescita|export\s*dach|liste\s*profilate)\b/i.test(
      textLower
    )
  ) {
    return NEED_CENTER_NAMES[1]; // 2. Sales & Marketing Growth
  }
  if (
    /\b(credit|fido|fidi|rischio\s*credito|affidabilit|credit\s*manager)\b/i.test(
      textLower
    )
  ) {
    return NEED_CENTER_NAMES[0]; // 1. Credit & Risk
  }
  return null;
}

/**
 * Classifies user input into "verbatim" (field note / account update) vs "chat" (strategic Q&A).
 */
export function classifySalesiaIntent(inputText, accounts = [], selectedAccountId = null) {
  const text = (inputText || "").trim();
  const lower = text.toLowerCase();
  if (!text) return "chat";

  if (isMetaSalesiaQuestion(text)) {
    return "chat";
  }

  if (detectSupportIntent(text)) {
    return "support";
  }

  const isQuestion =
    /^\s*(quali|chi|come|quanti|quanto|dammi|mostra|elenca|riassumi|sintetizza|spiegami|cosa|priorit|perch[eé]|dove|posso|esiste|funziona)/i.test(
      lower
    ) ||
    (lower.endsWith("?") &&
      !/\b(ho parlato|meeting|call|riferisce|usa cribis|bloccato|sponsor|proposto)\b/i.test(
        lower
      ));

  if (isQuestion) {
    return "chat";
  }

  const hasVerbatimCue =
    /\b(ho parlato|meeting|call|incontrato|sentito|riferisce|usa cribis|usa d&b|usa dun|in-house|excel|bloccato|gatekeeper|sponsor|pivot|prossima azione|proposto|scadenza|rifiuto|no secco|esg|csrd|aml|npl|collection|cash\s*flow|cashflow|fidi)\b/i.test(
      lower
    );

  const matchRes = findMatchingAccount(text, accounts, selectedAccountId, false);
  if (hasVerbatimCue || matchRes.account || matchRes.proposedAccountName) {
    return "verbatim";
  }

  return "chat";
}

/**
 * Extracts structured NeedCenter update fields from a verbatim Italian B2B note.
 */
export function extractSalesiaUpdate(inputText, accounts = [], selectedAccountId = null) {
  const text = (inputText || "").trim();
  const lower = text.toLowerCase();

  const matchRes = findMatchingAccount(text, accounts, selectedAccountId, true);
  const matchedAccount = matchRes.account;
  const proposedAccountName = matchRes.proposedAccountName;
  const isNewAccountCandidate = Boolean(!matchedAccount && proposedAccountName);

  const account_id = matchedAccount ? matchedAccount.id : null;

  const ncName = detectNeedCenterName(lower);
  let need_center_id = null;
  const need_center_name = ncName;
  if (matchedAccount && ncName) {
    const ncObj = (matchedAccount.needCenters || []).find((n) => n.name === ncName);
    if (ncObj) {
      need_center_id = ncObj.id;
    }
  }

  // Ancoraggio (L1 / L2 / L3 / Rifiuto)
  let ancoraggio = null;
  if (/\b(rifiuto\s*diretto|no\s*secco|ha\s*detto\s*no|rifiutato)\b/i.test(lower)) {
    ancoraggio = "Vuoto - Rifiuto Diretto";
  } else if (
    /\b(c-level|cfo|ceo|dg|cro|amministratore\s*delegato|presidente|titolare)\b/i.test(
      lower
    )
  ) {
    ancoraggio = "L1 Attivo (C-Level)";
  } else if (
    /\b(decision\s*maker|direttore\s+vendite|direttore\s+commerciale|direttore|head\s+of\s+sales|head\s+of|responsabile)\b/i.test(
      lower
    )
  ) {
    ancoraggio = "L2 Attivo (Decision Maker)";
  } else if (/\b(bloccato|blocca|gatekeeper|filtra)\b/i.test(lower)) {
    ancoraggio = "Solo L3 - Bloccati dal contatto";
  }

  // Qualita Pivot
  let qualitaPivot = null;
  if (/\b(sponsor|pivot|alleato|referenza\s*interna|ci\s*introduce)\b/i.test(lower)) {
    qualitaPivot = "⭐ Sponsor / Pivot";
  } else if (/\b(ostile|sponsor\s*competitor)\b/i.test(lower)) {
    qualitaPivot = "Ostile / Sponsor Competitor";
  } else if (/\b(ricettivo|neutrale|disponibile|aperto)\b/i.test(lower)) {
    qualitaPivot = "Neutrale / Ricettivo";
  } else if (/\b(freddo|transazionale)\b/i.test(lower)) {
    qualitaPivot = "Transazionale / Freddo";
  }

  // Stato Need
  let statoNeed = null;
  if (/\b(urgenza|urgente|progetto\s*aperto|subito|immediat|obbligo)\b/i.test(lower)) {
    statoNeed = "1. Progetto Aperto / Urgenza";
  } else if (/\b(latente|valutando|interesse\s*futuro)\b/i.test(lower)) {
    statoNeed = "2. Pain Latente";
  } else if (/\b(need\s*assente|nessun\s*bisogno|non\s*serve)\b/i.test(lower)) {
    statoNeed = "3. Need Assente";
  }

  // Presidio Attuale
  let presidioAttuale = null;
  if (/\b(cribis|d&b|dun|competitor|concorren)\b/i.test(lower)) {
    presidioAttuale = "Competitor";
  } else if (/\b(excel|in-house|fatto\s*in\s*casa|internamente|manuale)\b/i.test(lower)) {
    presidioAttuale = "In-House / Excel";
  } else if (/\b(proprietario\s*avanzato|api\s*proprietari[ae]|integrat[oa]\s*avanzat[oa])\b/i.test(lower)) {
    presidioAttuale = "Proprietario - Avanzato";
  } else if (/\b(proprietario\s*base|proprietario\s*parziale|pacchetto\s*base)\b/i.test(lower)) {
    presidioAttuale = "Proprietario - Base/Parziale";
  }

  // Tipo Mossa
  let tipoMossa = null;
  if (/\b(difesa|salita|blindare|rinnovo)\b/i.test(lower)) {
    tipoMossa = "🛡️ DIFESA (Salita a L1/L2)";
  } else if (/\b(upsell|upgrade|api|modulo\s*premium)\b/i.test(lower)) {
    tipoMossa = "📈 UPSELLING (Upgrade/API)";
  } else if (/\b(cross-?sell|warm\s*intro|introdurre)\b/i.test(lower)) {
    tipoMossa = "🌉 CROSS-SELLING (Warm Intro da Pivot)";
  } else if (
    /\b(displacement|attacco|switch|sostituire\s*cribis|sostituire\s*competitor)\b/i.test(
      lower
    )
  ) {
    tipoMossa = "⚔️ DISPLACEMENT (Attacco Competitor)";
  }

  // Barriera / Leva
  let barrieraLeva = null;
  if (/\bcribis\b/i.test(lower)) {
    barrieraLeva = "Competitor Cribis attivo";
  } else if (/\bd&b\b/i.test(lower)) {
    barrieraLeva = "Competitor D&B attivo";
  } else if (
    ancoraggio === "L1 Attivo (C-Level)" ||
    ancoraggio === "L2 Attivo (Decision Maker)" ||
    ancoraggio === "Solo L3 - Bloccati dal contatto"
  ) {
    const roleMatch = text.match(
      /\b(Direttore\s+vendite|Direttore\s+commerciale|Head\s+of\s+\w+|CFO|CEO|DG|CRO|Dott\.?\s+[A-Z][a-z]+|Ing\.?\s+[A-Z][a-z]+)\b/i
    );
    if (roleMatch) {
      barrieraLeva = roleMatch[0];
    }
  }

  // Data Scadenza Azione
  let dataScadenzaAzione = null;
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    dataScadenzaAzione = isoMatch[1];
  } else {
    const daysMatch = text.match(/\btra\s+(\d{1,2})\s+giorn[io]\b/i);
    if (daysMatch) {
      const d = new Date(
        Date.parse(getTodayISO() + "T00:00:00") + Number(daysMatch[1]) * 86400000
      );
      dataScadenzaAzione = d.toISOString().slice(0, 10);
    }
  }

  // Prossima Azione
  let prossimaAzione = null;
  const actionMatch = text.match(
    /\b(?:prossima\s+azione|azione|proposto|proporre|inviare|fissare|organizzare|mandare|fare)\s*:?\s*([^.;]+)/i
  );
  if (actionMatch && actionMatch[0].length > 8) {
    prossimaAzione = actionMatch[0]
      .replace(/\b20\d{2}-\d{2}-\d{2}\b/, "")
      .trim();
  }

  // Pain Specifico
  let painSpecifico = null;
  if (
    /\b(pain|problemi?\s+di|problema|cash\s*flow|cashflow|criticità|ritardi|esigenza|richiedono|necessit|lenti|obbligo|rischio)\b/i.test(
      lower
    )
  ) {
    painSpecifico = text.length > 220 ? text.slice(0, 217) + "..." : text;
  }

  const operationalFields = [
    ancoraggio,
    qualitaPivot,
    statoNeed,
    painSpecifico,
    presidioAttuale,
    barrieraLeva,
    tipoMossa,
    prossimaAzione,
    dataScadenzaAzione
  ].filter((v) => v !== null);

  let confidence = 0;
  if (account_id || isNewAccountCandidate) confidence += 0.35;
  if (need_center_name) confidence += 0.3;
  if (operationalFields.length >= 1) confidence += 0.25;
  if (operationalFields.length >= 2) confidence += 0.1;
  confidence = Math.round(Math.max(0, Math.min(1, confidence)) * 100) / 100;

  return {
    detected_is_verbatim: true,
    isNewAccountCandidate,
    proposedAccountName,
    account_id,
    account_name: matchedAccount ? matchedAccount.accountName : null,
    need_center_id,
    need_center_name,
    ancoraggio,
    qualitaPivot,
    statoNeed,
    painSpecifico,
    presidioAttuale,
    barrieraLeva,
    tipoMossa,
    prossimaAzione,
    dataScadenzaAzione,
    confidence
  };
}

/**
 * Applies non-null extracted fields onto the target NeedCenter row (non-destructive merge).
 */
export function applySalesiaPatch(accounts, extraction) {
  if (!extraction || !extraction.account_id || !extraction.need_center_id) {
    return { updated: false, account: null, needCenter: null, changedFields: {} };
  }
  const acc = (accounts || []).find((a) => a.id === extraction.account_id);
  if (!acc) return { updated: false, account: null, needCenter: null, changedFields: {} };
  const nc = (acc.needCenters || []).find((n) => n.id === extraction.need_center_id);
  if (!nc) return { updated: false, account: acc, needCenter: null, changedFields: {} };

  const editableKeys = [
    "ancoraggio",
    "qualitaPivot",
    "statoNeed",
    "painSpecifico",
    "presidioAttuale",
    "barrieraLeva",
    "tipoMossa",
    "prossimaAzione",
    "dataScadenzaAzione"
  ];

  const changedFields = {};
  for (const key of editableKeys) {
    if (extraction[key] !== null && extraction[key] !== undefined && extraction[key] !== "") {
      nc[key] = extraction[key];
      changedFields[key] = extraction[key];
    }
  }

  return {
    updated: Object.keys(changedFields).length > 0,
    account: acc,
    needCenter: nc,
    changedFields
  };
}

function buildMetaSalesiaReply(text: string, chatHistory: any[] = []): string {
  const prevUserMsgs = Array.isArray(chatHistory)
    ? chatHistory
        .filter(
          (m) =>
            m &&
            m.role === "user" &&
            typeof (m.text || m.content) === "string" &&
            String(m.text || m.content).trim() !== text
        )
        .map((m) => String(m.text || m.content).trim())
    : [];
  const lastUserMsg = prevUserMsgs.length > 0 ? prevUserMsgs[prevUserMsgs.length - 1] : null;
  const snippet = lastUserMsg
    ? lastUserMsg.length > 90
      ? `${lastUserMsg.slice(0, 87)}...`
      : lastUserMsg
    : null;

  if (snippet) {
    return `Nel messaggio precedente ("${snippet}") non ho rilevato una richiesta specifica di miglioramento o un'anomalia operativa da registrare, quindi non ho aperto una segnalazione.\n\nPer generare subito un'evolutiva o un ticket di supporto, descrivimi in modo diretto cosa vorresti aggiungere o migliorare (ad esempio: "Vorrei esportare i KPI in Excel" oppure "Segnalo che non riesco a filtrare per P.IVA"): la registrerò automaticamente nella sezione **Segnalazioni**.`;
  }

  return `Non ho aperto una segnalazione perché la domanda chiede un chiarimento e non descrive un miglioramento o un'anomalia specifica.\n\nSe vuoi proporre un'evolutiva o segnalare un problema, scrivimi direttamente cosa vorresti migliorare o cosa non funziona (ad esempio: "Vorrei aggiungere il filtro per provincia"): aprirò subito la richiesta nella sezione **Segnalazioni**.`;
}

/**
 * Actionable Strategic Q&A response for chat mode.
 */
export function generateSalesiaChatReply(
  inputText,
  accounts = [],
  battlecards = {},
  selectedAccountId = null,
  chatHistory = []
) {
  const text = (inputText || "").trim();
  const lower = text.toLowerCase();

  if (isMetaSalesiaQuestion(text)) {
    return buildMetaSalesiaReply(text, chatHistory);
  }

  const kpis = computeDashboardKPIs(accounts);
  const today = getTodayISO();

  // Helper: collect all open/overdue actions across portfolio
  const allOpenActions = [];
  for (const acc of accounts || []) {
    for (const nc of acc.needCenters || []) {
      if (!nc.completata && nc.prossimaAzione) {
        const isOverdue = Boolean(nc.dataScadenzaAzione && nc.dataScadenzaAzione < today);
        allOpenActions.push({
          acc,
          nc,
          isOverdue,
          dueDate: nc.dataScadenzaAzione || "9999-12-31"
        });
      }
    }
  }
  allOpenActions.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdueActions = allOpenActions.filter((x) => x.isOverdue);

  // 1. Priorita / chi chiamare oggi
  if (/\b(priorit|oggi|chiamare|urgent|top\s*3)\b/i.test(lower)) {
    const scored = (accounts || [])
      .map((acc) => {
        const days = daysToRenewal(acc);
        const hasChurn = (acc.needCenters || []).some(
          (nc) => computeRowDiagnosis(nc, acc).code === "CHURN_RISK"
        );
        const accOverdue = overdueActions.filter((x) => x.acc.id === acc.id).length;
        const urgency =
          (hasChurn ? 100 : 0) +
          accOverdue * 25 +
          (days !== null && days <= 90 ? 60 : days !== null && days <= 180 ? 30 : 0) +
          Math.round((Number(acc.acvAttuale) || 0) / 5000);
        return { acc, days, hasChurn, accOverdue, urgency };
      })
      .sort((a, b) => b.urgency - a.urgency)
      .slice(0, 3);

    if (scored.length === 0) {
      return "Non ci sono account nel portafoglio corrente.";
    }
    const lines = scored.map(
      (s, i) =>
        `${i + 1}. ${s.acc.accountName} (${s.acc.kamOwner}) — ACV ${formatCurrency(s.acc.acvAttuale)}, rinnovo ${s.acc.dataScadenzaContratto}${s.hasChurn ? " [🚨 CHURN_RISK]" : ""}${s.accOverdue ? ` [${s.accOverdue} azioni scadute]` : ""}`
    );
    return `Top 3 priorità operative di oggi:\n${lines.join("\n")}`;
  }

  // 2. Azioni scadute / next actions
  if (/\b(scadut|azioni|task|to-do|da fare|prossima azione)\b/i.test(lower)) {
    if (allOpenActions.length === 0) {
      return "Nessuna azione aperta o scaduta rilevata nel portafoglio corrente.";
    }
    const targetList = overdueActions.length > 0 ? overdueActions : allOpenActions;
    const header =
      overdueActions.length > 0
        ? `Azioni scadute (${overdueActions.length} su ${allOpenActions.length} aperte):`
        : `Prossime azioni aperte (${allOpenActions.length}):`;
    const lines = targetList.slice(0, 6).map(
      (x) =>
        `• ${x.acc.accountName} → ${x.nc.name}: ${x.nc.prossimaAzione} (scad. ${x.nc.dataScadenzaAzione || "N/D"}, KAM ${x.acc.kamOwner})`
    );
    return `${header}\n${lines.join("\n")}`;
  }

  // 3. Cross-sell / Whitespace / Upsell
  if (/\b(cross-sell|cross sell|whitespace|espansione|upsell|opportunit)\b/i.test(lower)) {
    const opportunities = [];
    for (const acc of accounts || []) {
      const whitespace = Math.max(0, (Number(acc.potenzialeStimato) || 0) - (Number(acc.acvAttuale) || 0));
      for (const nc of acc.needCenters || []) {
        const diag = computeRowDiagnosis(nc, acc);
        if (
          diag.code === "CROSS_SELL" ||
          nc.presidioAttuale === "Whitespace / Nessuno" ||
          nc.statoNeed === "1. Progetto Aperto / Urgenza"
        ) {
          opportunities.push({ acc, nc, diag, whitespace });
        }
      }
    }
    opportunities.sort((a, b) => b.whitespace - a.whitespace);
    if (opportunities.length === 0) {
      return `Pipeline Whitespace totale: ${formatCurrency(kpis.whitespacePipeline)}. Nessuna riga specifica in stato CROSS_SELL o Whitespace rilevata.`;
    }
    const lines = opportunities.slice(0, 6).map(
      (o) =>
        `• ${o.acc.accountName} → ${o.nc.name} (${o.diag.label || o.nc.presidioAttuale || "Whitespace"}, gap ${formatCurrency(o.whitespace)})`
    );
    return `Opportunità Cross-Sell & Whitespace (Pipeline totale ${formatCurrency(kpis.whitespacePipeline)}):\n${lines.join("\n")}`;
  }

  // 4. Specific account brief if an account is named or explicitly referenced
  const hasDeictic = DEICTIC_ACCOUNT_REGEX.test(lower);
  const namedMatch = findMatchingAccount(
    text,
    accounts,
    hasDeictic ? selectedAccountId : null,
    hasDeictic
  );
  if (namedMatch.account) {
    const acc = namedMatch.account;
    const sow = computeAccountSoW(acc).toFixed(1);
    const churnAreas = (acc.needCenters || [])
      .filter((nc) => computeRowDiagnosis(nc, acc).code === "CHURN_RISK")
      .map((nc) => nc.name);
    const sponsors = (acc.needCenters || [])
      .filter((nc) => nc.qualitaPivot === "⭐ Sponsor / Pivot")
      .map((nc) => nc.name);
    const openActions = (acc.needCenters || [])
      .filter((nc) => !nc.completata && nc.prossimaAzione)
      .slice(0, 3)
      .map((nc) => `${nc.name}: ${nc.prossimaAzione}${nc.dataScadenzaAzione ? ` (${nc.dataScadenzaAzione})` : ""}`);

    return `Brief su ${acc.accountName} (${acc.clusterAteco}, KAM ${acc.kamOwner}):\n• ACV ${formatCurrency(acc.acvAttuale)} / Potenziale ${formatCurrency(acc.potenzialeStimato)} (SoW ${sow}%)\n• Scadenza contratto: ${acc.dataScadenzaContratto}\n• Rischi Churn: ${churnAreas.length ? churnAreas.join(", ") : "Nessuno"}\n• Sponsor interni: ${sponsors.length ? sponsors.join(", ") : "Nessuno mappato"}${openActions.length ? `\n• Prossime azioni: ${openActions.join(" | ")}` : ""}`;
  }

  // 5. Churn risk
  if (/\b(churn|rischio|pericolo)\b/i.test(lower)) {
    const atRisk = accounts.filter((acc) =>
      (acc.needCenters || []).some((nc) => computeRowDiagnosis(nc, acc).code === "CHURN_RISK")
    );
    if (atRisk.length === 0) {
      return "Al momento nessun account presenta righe in stato CHURN_RISK.";
    }
    const list = atRisk
      .map((a) => {
        const areas = (a.needCenters || [])
          .filter((nc) => computeRowDiagnosis(nc, a).code === "CHURN_RISK")
          .map((nc) => nc.name)
          .join(", ");
        return `• ${a.accountName} (${formatCurrency(a.acvAttuale)}, scad. ${a.dataScadenzaContratto}) — Aree: ${areas}`;
      })
      .join("\n");
    return `Ho rilevato ${atRisk.length} account con righe CHURN_RISK (Account Risk: ${formatCurrency(kpis.churnRiskValue)}, Line Risk: ${formatCurrency(kpis.lineRiskValue)}):\n${list}`;
  }

  // 6. Competitor analysis
  if (/\b(competitor|cribis|d&b|concorrenz|displacement)\b/i.test(lower)) {
    const compHits = [];
    for (const acc of accounts) {
      for (const nc of acc.needCenters || []) {
        if (nc.presidioAttuale === "Competitor") {
          compHits.push(
            `• ${acc.accountName} → ${nc.name} (${nc.barrieraLeva || "Competitor"}, scad. ${acc.dataScadenzaContratto})`
          );
        }
      }
    }
    if (compHits.length === 0) {
      return "Nessuna posizione Competitor attiva nel portafoglio filtrato.";
    }
    return `Posizioni Competitor da attaccare (${compHits.length}):\n${compHits.slice(0, 6).join("\n")}`;
  }

  // 7. Sponsor / Pivot
  if (/\b(sponsor|pivot)\b/i.test(lower)) {
    const withSponsor = accounts.filter(hasAccountSponsor);
    if (withSponsor.length === 0) {
      return "Nessuno Sponsor/Pivot mappato sugli account correnti.";
    }
    const list = withSponsor
      .map((a) => `• ${a.accountName} (KAM: ${a.kamOwner})`)
      .join("\n");
    return `Ci sono ${withSponsor.length} account con almeno uno ⭐ Sponsor / Pivot attivo:\n${list}`;
  }

  // 8. Pitch / Email / Battlecard
  if (/\b(pitch|script|email|bozza|battlecard)\b/i.test(lower)) {
    const matchedCluster = Object.keys(battlecards || {}).find((c) =>
      lower.includes(c.toLowerCase().split(" ")[0])
    );
    if (matchedCluster && battlecards[matchedCluster]) {
      const bc = battlecards[matchedCluster];
      return `Pitch validato per ${matchedCluster} (Decisore: ${bc.decisoreTipico}):\n"${bc.scriptValidato}"`;
    }
    const firstKey = Object.keys(battlecards || {})[0];
    if (firstKey) {
      return `Specifica uno dei 6 settori (es. Manifattura, Chimico, Agroalimentare, Logistica, Costruzioni, Servizi) per ottenere la bozza email/pitch dedicata.`;
    }
  }

  // 9. Data-driven portfolio synthesis fallback
  const renewalsSoon = (accounts || []).filter((a) => {
    const d = daysToRenewal(a);
    return d !== null && d <= 90;
  }).length;
  return `Sintesi portafoglio (${accounts.length} account):\n• ACV ${formatCurrency(kpis.totalACV)} / Potenziale ${formatCurrency(kpis.totalPotenziale)} (SoW ${kpis.avgSoW.toFixed(1)}%)\n• Pipeline Whitespace: ${formatCurrency(kpis.whitespacePipeline)} | Account Risk: ${formatCurrency(kpis.churnRiskValue)}\n• Azioni scadute: ${overdueActions.length} | Rinnovi <=90gg: ${renewalsSoon}\nChiedimi "chi chiamare oggi?", "azioni scadute", "cross-sell", "analisi competitor", il brief su un cliente o incolla un verbatim.`;
}

export const SALESIA_EDGE_FUNCTION_URL = `${SUPABASE_CONFIG.url}/functions/v1/salesia-llm`;

export function selectSmartAccountsForLlm(
  accounts: any[] = [],
  text = "",
  selectedAccountId: string | null = null
) {
  const list = Array.isArray(accounts) ? accounts : [];
  const picked = new Map<string, any>();

  // 1) Selected account
  if (selectedAccountId) {
    const sel = list.find((a) => a.id === selectedAccountId);
    if (sel) {
      picked.set(sel.id, sel);
    }
  }

  // 2) Accounts whose name (or distinctive token >= 4 chars) appears in message
  const textLower = (text || "").toLowerCase();
  if (textLower) {
    for (const acc of list) {
      if (picked.size >= 20) break;
      if (!acc || picked.has(acc.id)) continue;
      const nameLower = (acc.accountName || "").toLowerCase();
      if (nameLower && textLower.includes(nameLower)) {
        picked.set(acc.id, acc);
        continue;
      }
      const tokens = nameLower
        .split(/\s+/)
        .filter((t) => t.length >= 4 && !GENERIC_LEGAL_TOKENS.has(t));
      if (tokens.some((tok) => textLower.includes(tok))) {
        picked.set(acc.id, acc);
      }
    }
  }

  // 3) Top 15 accounts by acvAttuale / urgency
  const scored = [...list]
    .map((acc) => {
      const days = daysToRenewal(acc);
      const hasChurn = (acc.needCenters || []).some(
        (nc) => computeRowDiagnosis(nc, acc).code === "CHURN_RISK"
      );
      const urgencyScore =
        (Number(acc.acvAttuale) || 0) +
        (hasChurn ? 100000 : 0) +
        (days !== null && days <= 90 ? 50000 : days !== null && days <= 180 ? 20000 : 0) +
        (Number(acc.potenzialeStimato) || 0) * 0.1;
      return { acc, urgencyScore };
    })
    .sort((a, b) => b.urgencyScore - a.urgencyScore)
    .slice(0, 15);

  for (const { acc } of scored) {
    if (picked.size >= 20) break;
    if (acc && !picked.has(acc.id)) {
      picked.set(acc.id, acc);
    }
  }

  return Array.from(picked.values()).slice(0, 20);
}

async function callSalesiaEdgeFunction(
  text,
  accounts,
  selectedAccountId = null,
  battlecards = {},
  chatHistory = [],
  interactions = []
) {
  if (typeof fetch !== "function") {
    throw new Error("fetch_unavailable");
  }
  const kpis = computeDashboardKPIs(accounts || []);
  const smartSubset = selectSmartAccountsForLlm(accounts || [], text, selectedAccountId);
  const fullAccounts = smartSubset.map((a) => ({
    id: a.id,
    accountName: a.accountName,
    clusterAteco: a.clusterAteco,
    kamOwner: a.kamOwner,
    acvAttuale: a.acvAttuale,
    potenzialeStimato: a.potenzialeStimato,
    dataScadenzaContratto: a.dataScadenzaContratto,
    sowPct: Number(computeAccountSoW(a).toFixed(1)),
    daysToRenewal: daysToRenewal(a),
    hasSponsor: hasAccountSponsor(a),
    ...(a.businessInfo ? { businessInfo: a.businessInfo } : {}),
    needCenters: (a.needCenters || []).map((nc) => ({
      id: nc.id,
      name: nc.name,
      ancoraggio: nc.ancoraggio,
      qualitaPivot: nc.qualitaPivot,
      statoNeed: nc.statoNeed,
      painSpecifico: nc.painSpecifico,
      presidioAttuale: nc.presidioAttuale,
      barrieraLeva: nc.barrieraLeva,
      tipoMossa: nc.tipoMossa,
      prossimaAzione: nc.prossimaAzione,
      dataScadenzaAzione: nc.dataScadenzaAzione,
      completata: nc.completata,
      valoreStimato: nc.valoreStimato,
      referente: nc.referente,
      competitor: nc.competitor,
      diagnosis: computeRowDiagnosis(nc, a)
    }))
  }));

  const selectedAcc = selectedAccountId
    ? (accounts || []).find((a) => a.id === selectedAccountId) || null
    : null;
  let similarityContext = null;
  if (selectedAcc) {
    const simBundle = findSimilarAccounts(selectedAcc, accounts || [], 3);
    similarityContext = {
      accountId: selectedAcc.id,
      accountName: selectedAcc.accountName,
      archetype: simBundle.archetype,
      topMatches: simBundle.matches.map((m) => ({
        targetAccountId: m.targetAccountId,
        targetAccountName: m.targetAccountName,
        similarityPct: m.similarityPct,
        isSuccessModel: m.isSuccessModel,
        archetypeLabel: m.archetype?.label || null,
        drivers: m.drivers,
        topDrivers: m.topDrivers,
        winningPlaybook: m.winningPlaybook
      }))
    };
  }

  const recentHistory = Array.isArray(chatHistory) ? chatHistory.slice(-10) : [];
  const accNameById = new Map((accounts || []).map((a) => [a.id, a.accountName]));
  const recentInteractions = Array.isArray(interactions)
    ? [...interactions]
        .sort((a, b) =>
          String(b?.created_at || b?.createdAt || "").localeCompare(
            String(a?.created_at || a?.createdAt || "")
          )
        )
        .slice(0, 25)
        .map((it) => {
          const accId = it?.account_id || it?.accountId || null;
          return {
            accountId: accId,
            accountName: accId ? accNameById.get(accId) || accId : null,
            needCenterId: it?.need_center_id || it?.needCenterId || null,
            verbatimText: it?.verbatim_text || it?.verbatimText || "",
            detectedIsVerbatim: Boolean(
              it?.detected_is_verbatim ?? it?.detectedIsVerbatim
            ),
            applied: Boolean(it?.applied),
            encodedPatch: it?.encoded_patch || it?.encodedPatch || null,
            createdAt: it?.created_at || it?.createdAt || null
          };
        })
    : [];

  const accessToken = await getValidAccessToken();
  const res = await fetch(SALESIA_EDGE_FUNCTION_URL, {
    method: "POST",
    headers: {
      apikey: SUPABASE_CONFIG.publishableKey,
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: text,
      kpis,
      accounts: fullAccounts,
      battlecards: battlecards || {},
      selectedAccountId: selectedAccountId || null,
      similarityContext,
      recentInteractions,
      chatHistory: recentHistory
    })
  });

  if (!res.ok) {
    throw new Error(`Edge HTTP ${res.status}`);
  }
  return res.json();
}

function buildNaturalVerbatimReply(extraction) {
  if (extraction.isNewAccountCandidate && extraction.proposedAccountName) {
    return `Non ho trovato ${extraction.proposedAccountName} in portafoglio. Ho comunque preparato la codifica${
      extraction.need_center_name ? ` su ${extraction.need_center_name}` : ""
    }: puoi creare il nuovo account con 1 click qui sotto oppure collegarlo a un cliente esistente.`;
  }
  if (extraction.account_name) {
    return `Ho preparato l'aggiornamento per ${extraction.account_name}${
      extraction.need_center_name ? ` su ${extraction.need_center_name}` : ""
    }. Puoi rifinire i campi qui sotto e applicare sulla matrice.`;
  }
  return "Ho rilevato una nota operativa, ma non ho identificato l'account. Selezionalo dal menu qui sotto per applicare l'aggiornamento.";
}

/**
 * Processes a Salesia message via Supabase Edge Function (gemini-3.5-flash-lite),
 * falling back silently to the local deterministic engine if unavailable.
 */
export async function processSalesiaMessage(
  text,
  accounts = [],
  selectedAccountId = null,
  battlecards = {},
  chatHistory = [],
  interactions = []
) {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const getElapsedMs = () =>
    Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0)
    );

  const effectiveAccountId = resolveEffectiveAccountId(text, accounts, selectedAccountId);

  try {
    const llmJson = await callSalesiaEdgeFunction(
      text,
      accounts,
      effectiveAccountId,
      battlecards,
      chatHistory,
      interactions
    );
    const responseTimeMs = getElapsedMs();
    const modelUsed = llmJson?.model_used || "gemini-3.5-flash-lite";

    const isMetaQuestion = isMetaSalesiaQuestion(text);

    if (llmJson?.intent === "support" && !isMetaQuestion) {
      const fallbackDraft = extractSupportTicket(text);
      const validType: TicketType = ALLOWED_TICKET_TYPES.has(llmJson.ticket_type)
        ? llmJson.ticket_type
        : fallbackDraft.type;
      const validSeverity: TicketSeverity = ALLOWED_TICKET_SEVERITIES.has(llmJson.ticket_severity)
        ? llmJson.ticket_severity
        : fallbackDraft.severity;
      const validArea: TicketArea = ALLOWED_TICKET_AREAS.has(llmJson.ticket_area)
        ? llmJson.ticket_area
        : fallbackDraft.area;

      const ticketDraft: SupportTicketDraft = {
        type: validType,
        severity: validSeverity,
        area: validArea,
        title: llmJson.ticket_title || fallbackDraft.title,
        description: llmJson.ticket_description || fallbackDraft.description,
        sourceMessage: text,
        topicTags: Array.isArray(llmJson.topic_tags) && llmJson.topic_tags.length > 0
          ? llmJson.topic_tags.map((t: unknown) => String(t))
          : fallbackDraft.topicTags
      };
      return {
        engineUsed: modelUsed,
        fallbackUsed: false,
        intent: "support",
        effectiveAccountId: null,
        extraction: null,
        ticketDraft,
        reply: llmJson.reply || llmJson.assistant_reply || buildSupportTicketReply(ticketDraft),
        telemetry: {
          intent_type: "support",
          topic_tags: ticketDraft.topicTags,
          response_time_ms: responseTimeMs,
          model_used: modelUsed
        }
      };
    }

    const isVerbatim =
      !isMetaQuestion &&
      llmJson?.intent !== "chat" &&
      llmJson?.intent !== "support" &&
      Boolean(
        llmJson?.is_verbatim !== undefined
          ? llmJson.is_verbatim
          : llmJson?.detected_is_verbatim
      );

    if (isVerbatim) {
      const firstUpdate = Array.isArray(llmJson.updates)
        ? llmJson.updates[0] || {}
        : llmJson.extracted_patch || llmJson;
      const acc = (accounts || []).find((a) => a.id === firstUpdate.account_id) || null;
      const proposedName =
        !acc && (firstUpdate.proposed_account_name || llmJson.proposed_account_name)
          ? firstUpdate.proposed_account_name || llmJson.proposed_account_name
          : null;
      const ncName =
        firstUpdate.need_center_name ||
        detectNeedCenterName((text || "").toLowerCase());
      const nc = acc
        ? (acc.needCenters || []).find(
            (n) => n.id === firstUpdate.need_center_id || n.name === ncName
          )
        : null;

      const extraction = {
        detected_is_verbatim: true,
        isNewAccountCandidate: Boolean(!acc && proposedName),
        proposedAccountName: proposedName,
        account_id: acc ? acc.id : null,
        account_name: acc ? acc.accountName : null,
        need_center_id: nc ? nc.id : null,
        need_center_name: nc ? nc.name : ncName,
        ancoraggio: firstUpdate.ancoraggio || null,
        qualitaPivot: firstUpdate.qualitaPivot || null,
        statoNeed: firstUpdate.statoNeed || null,
        painSpecifico: firstUpdate.painSpecifico || null,
        presidioAttuale: firstUpdate.presidioAttuale || null,
        barrieraLeva: firstUpdate.barrieraLeva || null,
        tipoMossa: firstUpdate.tipoMossa || null,
        prossimaAzione: firstUpdate.prossimaAzione || null,
        dataScadenzaAzione: firstUpdate.dataScadenzaAzione || null,
        confidence: Number(llmJson.confidence) || 0.85
      };

      return {
        engineUsed: modelUsed,
        fallbackUsed: false,
        intent: "verbatim",
        effectiveAccountId: extraction.account_id,
        extraction,
        reply: llmJson.reply || llmJson.assistant_reply || buildNaturalVerbatimReply(extraction),
        telemetry: {
          intent_type: "verbatim",
          topic_tags: Array.isArray(llmJson.topic_tags)
            ? llmJson.topic_tags
            : extraction.need_center_name
              ? [extraction.need_center_name]
              : [],
          response_time_ms: responseTimeMs,
          model_used: modelUsed
        }
      };
    }

    const chatReply =
      llmJson?.intent === "chat" && (llmJson.reply || llmJson.assistant_reply)
        ? llmJson.reply || llmJson.assistant_reply
        : generateSalesiaChatReply(text, accounts, battlecards, effectiveAccountId, chatHistory);

    return {
      engineUsed: modelUsed,
      fallbackUsed: false,
      intent: "chat",
      effectiveAccountId: isMetaQuestion ? null : effectiveAccountId,
      extraction: null,
      reply: chatReply,
      telemetry: {
        intent_type: "chat",
        topic_tags: Array.isArray(llmJson.topic_tags) ? llmJson.topic_tags : [],
        response_time_ms: responseTimeMs,
        model_used: modelUsed
      }
    };
  } catch (_err) {
    const localRes = runLocalSalesia(
      text,
      accounts,
      effectiveAccountId,
      battlecards,
      getElapsedMs(),
      chatHistory
    );
    return {
      ...localRes,
      fallbackUsed: true
    };
  }
}

function runLocalSalesia(
  text,
  accounts,
  selectedAccountId,
  battlecards,
  responseTimeMs = 1,
  chatHistory = []
) {
  const effectiveAccountId = resolveEffectiveAccountId(text, accounts, selectedAccountId);
  const intent = classifySalesiaIntent(text, accounts, effectiveAccountId);
  if (intent === "support") {
    const ticketDraft = extractSupportTicket(text);
    return {
      engineUsed: "local",
      fallbackUsed: false,
      intent: "support",
      effectiveAccountId: null,
      extraction: null,
      ticketDraft,
      reply: buildSupportTicketReply(ticketDraft),
      telemetry: {
        intent_type: "support",
        topic_tags: ticketDraft.topicTags,
        response_time_ms: responseTimeMs,
        model_used: "local"
      }
    };
  }

  if (intent === "verbatim") {
    const extraction = extractSalesiaUpdate(text, accounts, effectiveAccountId);
    return {
      engineUsed: "local",
      fallbackUsed: false,
      intent: "verbatim",
      effectiveAccountId: extraction.account_id,
      extraction,
      reply: buildNaturalVerbatimReply(extraction),
      telemetry: {
        intent_type: "verbatim",
        topic_tags: extraction.need_center_name ? [extraction.need_center_name] : [],
        response_time_ms: responseTimeMs,
        model_used: "local"
      }
    };
  }

  return {
    engineUsed: "local",
    fallbackUsed: false,
    intent: "chat",
    effectiveAccountId: isMetaSalesiaQuestion(text) ? null : effectiveAccountId,
    extraction: null,
    reply: generateSalesiaChatReply(text, accounts, battlecards, effectiveAccountId, chatHistory),
    telemetry: {
      intent_type: "chat",
      topic_tags: [],
      response_time_ms: responseTimeMs,
      model_used: "local"
    }
  };
}
