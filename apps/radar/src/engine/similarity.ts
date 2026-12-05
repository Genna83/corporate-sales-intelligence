/**
 * Similarity & Archetype Engine (SSOT v1.0.0)
 * Conforms to shared_state/rules/similarity_engine.md
 *
 * - Deterministic 6-Archetype Classification (Priority 1 -> 6)
 * - Portfolio Robust Scaling (Median / IQR) + Domain TF-IDF
 * - Hybrid 4-Axis Similarity (35% Rel, 25% Fin, 20% Str, 20% Qual)
 * - +10% Success Story Bonus (L1/L2 Proprietario or ⭐ Sponsor / Pivot)
 * - Mandatory Explainability (topDrivers max 3 + winningPlaybook)
 * - Delta Live 1 x N (< 5ms on 1,428 accounts)
 */

import {
  Account,
  AccountSimilarityBundle,
  ArchetypeId,
  ArchetypeResult,
  NeedCenterRow,
  SimilarityAxis,
  SimilarityDriver,
  SimilarityMatch
} from "../types/domain";
import { getTodayISO } from "./constants";
import { computeRowDiagnosis } from "./diagnosis";
import {
  computeAccountRelScore,
  computeAccountSoW,
  daysToRenewal,
  hasAccountSponsor
} from "./kpi";

const EPSILON = 1e-6;

// ============================================================================
// 1. CANONICAL ARCHETYPES (Priority 1 -> 6)
// ============================================================================

const ARCHETYPE_META: Record<
  ArchetypeId,
  Omit<ArchetypeResult, "confidence">
> = {
  GIANT_UNDER_SIEGE: {
    id: "GIANT_UNDER_SIEGE",
    label: "Gigante Sotto Assedio",
    badge: "🛡️ Gigante Sotto Assedio",
    badgeColor: "danger",
    strategySummary:
      "Difesa immediata del rinnovo: attivare manovra Top-Down verso L1/L2 entro 15 giorni con supporto Management per neutralizzare i gatekeeper L3 e blindare l'ACV."
  },
  DISTRESSED_CREDIT_TARGET: {
    id: "DISTRESSED_CREDIT_TARGET",
    label: "Target Rischio & Ristrutturazione",
    badge: "⚠️ Rischio Credito & NPL",
    badgeColor: "warning",
    strategySummary:
      "Approccio consulenziale su Credit & Risk, Compliance/AML e Debt Collection/NPL: proporre monitoraggio continuo controparti, early warning e recupero crediti assistito."
  },
  COMPETITOR_ENTRENCHED: {
    id: "COMPETITOR_ENTRENCHED",
    label: "Fortezza Competitor",
    badge: "⚔️ Fortezza Competitor",
    badgeColor: "purple",
    strategySummary:
      "Displacement mirato: mappare le scadenze contrattuali dei competitor, usare eventuali Sponsor in altri Need Center come cuneo laterale e applicare la Battlecard di Settore."
  },
  SLEEPING_GIANT_EXPORT: {
    id: "SLEEPING_GIANT_EXPORT",
    label: "Sleeping Giant Export",
    badge: "🌍 Sleeping Giant Export",
    badgeColor: "emerald",
    strategySummary:
      "Espansione orizzontale su filiera internazionale: proporre Credit & Risk estero, ESG Supply Chain e Sales Intelligence per mercati target tramite Sponsor L1/L2."
  },
  HIGH_GROWTH_INNOVATOR: {
    id: "HIGH_GROWTH_INNOVATOR",
    label: "Innovatore Ad Alta Crescita",
    badge: "🚀 Innovatore High-Growth",
    badgeColor: "info",
    strategySummary:
      "Upselling tecnologico ad alto valore: proporre integrazioni API, Analytics avanzati, ESG & Filiera e Finanza Agevolata per scalare insieme alla crescita."
  },
  GREENFIELD_COMFORT_ZONE: {
    id: "GREENFIELD_COMFORT_ZONE",
    label: "Greenfield / Comfort Zone",
    badge: "🧭 Greenfield / Comfort Zone",
    badgeColor: "slate",
    strategySummary:
      "Rompere la comfort zone operativa: pianificare discovery strutturata sui Centri di Bisogno inesplorati o gestiti in-house/Excel, partendo dai trigger 🔥 ALTO POTENZIALE."
  }
};

function toIsoDateString(referenceDate?: string | Date): string {
  if (!referenceDate) return getTodayISO();
  if (referenceDate instanceof Date) {
    const yyyy = referenceDate.getFullYear();
    const mm = String(referenceDate.getMonth() + 1).padStart(2, "0");
    const dd = String(referenceDate.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  return referenceDate;
}

function toFiniteOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function classifyArchetype(
  account: Account,
  referenceDate?: string | Date
): ArchetypeResult {
  const refISO = toIsoDateString(referenceDate);
  const acvAttuale = Number(account?.acvAttuale) || 0;
  const fatturatoNum = Number(account?.fatturatoNum) || 0;
  const sowPct = computeAccountSoW(account);
  const relScore = computeAccountRelScore(account);
  const days = daysToRenewal(account, refISO);
  const ncs = Array.isArray(account?.needCenters) ? account.needCenters : [];
  const bi = account?.businessInfo || null;

  const hasL1 = ncs.some((nc) => (nc.ancoraggio || "").startsWith("L1"));
  const hasChurnRiskRow = ncs.some(
    (nc) => computeRowDiagnosis(nc, account).code === "CHURN_RISK"
  );

  // Rule 1: GIANT_UNDER_SIEGE
  const isGiant =
    acvAttuale >= 50000 ||
    fatturatoNum >= 100000000 ||
    account?.panierType === "Top 10 Revenue";
  const siegeSignals = [
    hasChurnRiskRow,
    relScore <= 4,
    days !== null && days <= 180 && !hasL1
  ];
  const siegeTrueCount = siegeSignals.filter(Boolean).length;
  if (isGiant && siegeTrueCount >= 1) {
    const giantSignals = [
      acvAttuale >= 50000,
      fatturatoNum >= 100000000,
      account?.panierType === "Top 10 Revenue"
    ].filter(Boolean).length;
    const extra = Math.max(0, siegeTrueCount - 1) + Math.max(0, giantSignals - 1);
    return {
      ...ARCHETYPE_META.GIANT_UNDER_SIEGE,
      confidence: Number(Math.min(0.98, 0.8 + 0.05 * extra).toFixed(2))
    };
  }

  // Rule 2: DISTRESSED_CREDIT_TARGET
  const cgsScore = toFiniteOrNull(bi?.cgsScore);
  const dscr = toFiniteOrNull(bi?.dscr);
  const pfnEbitda = toFiniteOrNull(bi?.pfnEbitda);
  const eventiNegativi =
    typeof bi?.eventiNegativi === "string" ? bi.eventiNegativi.trim() : "";

  const distressedSignals = [
    cgsScore !== null && cgsScore < 45,
    dscr !== null && dscr < 1.1,
    pfnEbitda !== null && pfnEbitda > 4.5,
    eventiNegativi !== "" &&
      eventiNegativi !== "Assenti" &&
      eventiNegativi !== "Sconosciuti"
  ];
  const distressedCount = distressedSignals.filter(Boolean).length;
  if (distressedCount >= 1) {
    return {
      ...ARCHETYPE_META.DISTRESSED_CREDIT_TARGET,
      confidence: Number(
        Math.min(0.98, 0.8 + 0.05 * (distressedCount - 1)).toFixed(2)
      )
    };
  }

  // Rule 3: COMPETITOR_ENTRENCHED
  const competitorRowsCount = ncs.filter(
    (nc) => nc.presidioAttuale === "Competitor"
  ).length;
  const hasHostilePivot = ncs.some(
    (nc) => nc.qualitaPivot === "Ostile / Sponsor Competitor"
  );
  const competitorSignals = [
    competitorRowsCount >= 2,
    competitorRowsCount >= 1 && sowPct < 30,
    hasHostilePivot
  ];
  const competitorCount = competitorSignals.filter(Boolean).length;
  if (competitorCount >= 1) {
    return {
      ...ARCHETYPE_META.COMPETITOR_ENTRENCHED,
      confidence: Number(
        Math.min(0.98, 0.8 + 0.05 * (competitorCount - 1)).toFixed(2)
      )
    };
  }

  // Rule 4: SLEEPING_GIANT_EXPORT
  const mercatiEsteri = toFiniteOrNull(bi?.mercatiEsteri) ?? 0;
  const clusterAteco = account?.clusterAteco || "";
  const isSleepingGiant =
    account?.panierType === "Sleeping Giant" ||
    account?.panierType === "Top 5 Sleeping Giants" ||
    (fatturatoNum >= 80000000 && sowPct < 20);
  const isExportOriented =
    mercatiEsteri >= 3 ||
    clusterAteco.includes("Export") ||
    clusterAteco.includes("Manifattur");
  if (isSleepingGiant && isExportOriented) {
    const extraSignals = [
      account?.panierType === "Sleeping Giant" ||
        account?.panierType === "Top 5 Sleeping Giants",
      fatturatoNum >= 80000000 && sowPct < 20,
      mercatiEsteri >= 3,
      clusterAteco.includes("Export") || clusterAteco.includes("Manifattur")
    ].filter(Boolean).length;
    const extra = Math.max(0, extraSignals - 2);
    return {
      ...ARCHETYPE_META.SLEEPING_GIANT_EXPORT,
      confidence: Number(Math.min(0.98, 0.8 + 0.05 * extra).toFixed(2))
    };
  }

  // Rule 5: HIGH_GROWTH_INNOVATOR
  const trendFatturato = toFiniteOrNull(bi?.trendFatturato) ?? 0;
  const innovationScore = toFiniteOrNull(bi?.innovationScore) ?? 0;
  const esgpScore = toFiniteOrNull(bi?.esgpScore) ?? 0;
  const numCertificazioni = toFiniteOrNull(bi?.numCertificazioni) ?? 0;

  const innovatorSignals = [
    trendFatturato >= 8,
    innovationScore >= 65,
    esgpScore >= 65 && numCertificazioni >= 2
  ];
  const innovatorCount = innovatorSignals.filter(Boolean).length;
  if (innovatorCount >= 1) {
    return {
      ...ARCHETYPE_META.HIGH_GROWTH_INNOVATOR,
      confidence: Number(
        Math.min(0.98, 0.8 + 0.05 * (innovatorCount - 1)).toFixed(2)
      )
    };
  }

  // Rule 6: GREENFIELD_COMFORT_ZONE (explicit or fallback)
  const unexploredRowsCount = ncs.filter((nc) =>
    (nc.ancoraggio || "").startsWith("Vuoto")
  ).length;
  const inHouseRowsCount = ncs.filter(
    (nc) =>
      nc.presidioAttuale === "In-House / Excel" ||
      nc.ancoraggio === "In-House / Excel"
  ).length;
  const isExplicitGreenfield =
    unexploredRowsCount >= 3 || inHouseRowsCount >= 2 || sowPct < 25;

  return {
    ...ARCHETYPE_META.GREENFIELD_COMFORT_ZONE,
    confidence: isExplicitGreenfield ? 0.78 : 0.65
  };
}

// ============================================================================
// 2. PORTFOLIO ROBUST SCALING & DOMAIN TF-IDF STATS
// ============================================================================

export type NumericFeatureKey =
  | "log10Fatturato"
  | "cgsScore"
  | "trendFatturato"
  | "pfnEbitda"
  | "esgpScore"
  | "innovationScore"
  | "mercatiEsteri"
  | "sowPct"
  | "daysToRenewal"
  | "relScore"
  | "log1pAcv"
  | "log1pPotenziale"
  | "ebitda"
  | "dscr"
  | "ebitOneri"
  | "log1pDipendenti"
  | "numCertificazioni";

const NUMERIC_KEYS: NumericFeatureKey[] = [
  "log10Fatturato",
  "cgsScore",
  "trendFatturato",
  "pfnEbitda",
  "esgpScore",
  "innovationScore",
  "mercatiEsteri",
  "sowPct",
  "daysToRenewal",
  "relScore",
  "log1pAcv",
  "log1pPotenziale",
  "ebitda",
  "dscr",
  "ebitOneri",
  "log1pDipendenti",
  "numCertificazioni"
];

export interface FeatureRobustStat {
  median: number;
  iqr: number;
  min: number;
  max: number;
  range: number;
}

export interface PortfolioScalingStats {
  accountCount: number;
  referenceDate: string;
  numeric: Record<NumericFeatureKey, FeatureRobustStat>;
  idf: Map<string, number>;
}

const ITALIAN_STOPWORDS = new Set([
  "di",
  "a",
  "da",
  "in",
  "con",
  "su",
  "per",
  "tra",
  "fra",
  "il",
  "lo",
  "la",
  "i",
  "gli",
  "le",
  "un",
  "uno",
  "una",
  "e",
  "ed",
  "o",
  "ma",
  "che",
  "cui",
  "non",
  "si",
  "no",
  "del",
  "dello",
  "della",
  "dei",
  "degli",
  "delle",
  "al",
  "allo",
  "alla",
  "ai",
  "agli",
  "alle",
  "dal",
  "dallo",
  "dalla",
  "nel",
  "nello",
  "nella",
  "nei",
  "negli",
  "nelle",
  "sul",
  "sullo",
  "sulla",
  "sui",
  "sugli",
  "sulle",
  "come",
  "piu",
  "molto",
  "poco",
  "tutto",
  "tutti",
  "tutte",
  "essere",
  "avere",
  "fare",
  "stato",
  "sono",
  "ha",
  "hanno",
  "puo",
  "solo",
  "anche",
  "gia",
  "ancora",
  "verso",
  "entro",
  "dopo",
  "prima",
  "sopra",
  "sotto",
  "azienda",
  "cliente",
  "account"
]);

const DOMAIN_BIGRAMS = [
  "credit risk",
  "debt collection",
  "supply chain",
  "due diligence",
  "finanza agevolata",
  "alto potenziale",
  "decision maker",
  "rifiuto diretto",
  "falso muro",
  "sponsor competitor"
];

export function tokenizeDomainText(text: string): string[] {
  if (!text) return [];
  const clean = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .trim();
  if (!clean) return [];

  const words = clean
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !ITALIAN_STOPWORDS.has(w));
  if (words.length === 0) return [];

  const tokens = [...words];
  for (let i = 0; i < words.length - 1; i++) {
    const bg = `${words[i]} ${words[i + 1]}`;
    if (DOMAIN_BIGRAMS.includes(bg)) {
      tokens.push(bg);
    }
  }
  return tokens;
}

function collectAccountQualText(account: Account): string {
  const parts: string[] = [];
  if (account.noteStrategiche) parts.push(account.noteStrategiche);
  const ncs = Array.isArray(account.needCenters) ? account.needCenters : [];
  for (let i = 0; i < ncs.length; i++) {
    const nc = ncs[i];
    if (nc.painSpecifico) parts.push(nc.painSpecifico);
    if (nc.barrieraLeva) parts.push(nc.barrieraLeva);
    if (nc.systemTriggerReason) parts.push(nc.systemTriggerReason);
    if (nc.competitorNome) parts.push(nc.competitorNome);
  }
  return parts.join(" ");
}

function extractRawNumeric(
  account: Account,
  refISO: string
): Record<NumericFeatureKey, number | null> {
  const bi = account.businessInfo || null;
  const fatt = toFiniteOrNull(account.fatturatoNum);
  const acv = toFiniteOrNull(account.acvAttuale);
  const pot = toFiniteOrNull(account.potenzialeStimato);
  const dip = toFiniteOrNull(account.dipendenti);

  return {
    log10Fatturato: fatt !== null ? Math.log10(1 + Math.max(0, fatt)) : null,
    cgsScore: toFiniteOrNull(bi?.cgsScore),
    trendFatturato: toFiniteOrNull(bi?.trendFatturato),
    pfnEbitda: toFiniteOrNull(bi?.pfnEbitda),
    esgpScore: toFiniteOrNull(bi?.esgpScore),
    innovationScore: toFiniteOrNull(bi?.innovationScore),
    mercatiEsteri: toFiniteOrNull(bi?.mercatiEsteri),
    sowPct: computeAccountSoW(account),
    daysToRenewal: daysToRenewal(account, refISO),
    relScore: computeAccountRelScore(account),
    log1pAcv: acv !== null ? Math.log1p(Math.max(0, acv)) : null,
    log1pPotenziale: pot !== null ? Math.log1p(Math.max(0, pot)) : null,
    ebitda: toFiniteOrNull(bi?.ebitda),
    dscr: toFiniteOrNull(bi?.dscr),
    ebitOneri: toFiniteOrNull(bi?.ebitOneri),
    log1pDipendenti: dip !== null ? Math.log1p(Math.max(0, dip)) : null,
    numCertificazioni: toFiniteOrNull(bi?.numCertificazioni)
  };
}

function computeQuantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (base + 1 < sorted.length) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function buildPortfolioScalingStats(
  accounts: Account[],
  referenceDate?: string | Date
): PortfolioScalingStats {
  const refISO = toIsoDateString(referenceDate);
  const list = Array.isArray(accounts) ? accounts : [];

  const buckets: Record<NumericFeatureKey, number[]> = {
    log10Fatturato: [],
    cgsScore: [],
    trendFatturato: [],
    pfnEbitda: [],
    esgpScore: [],
    innovationScore: [],
    mercatiEsteri: [],
    sowPct: [],
    daysToRenewal: [],
    relScore: [],
    log1pAcv: [],
    log1pPotenziale: [],
    ebitda: [],
    dscr: [],
    ebitOneri: [],
    log1pDipendenti: [],
    numCertificazioni: []
  };

  const docFreq = new Map<string, number>();

  for (let i = 0; i < list.length; i++) {
    const acc = list[i];
    const raw = extractRawNumeric(acc, refISO);
    for (let k = 0; k < NUMERIC_KEYS.length; k++) {
      const key = NUMERIC_KEYS[k];
      const v = raw[key];
      if (v !== null) buckets[key].push(v);
    }

    const tokens = tokenizeDomainText(collectAccountQualText(acc));
    if (tokens.length > 0) {
      const seen = new Set<string>(tokens);
      seen.forEach((tok) => {
        docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
      });
    }
  }

  const numeric = {} as Record<NumericFeatureKey, FeatureRobustStat>;
  for (let k = 0; k < NUMERIC_KEYS.length; k++) {
    const key = NUMERIC_KEYS[k];
    const arr = buckets[key];
    if (arr.length === 0) {
      numeric[key] = { median: 0, iqr: 1, min: 0, max: 1, range: 1 };
      continue;
    }
    arr.sort((a, b) => a - b);
    const median = computeQuantile(arr, 0.5);
    const q1 = computeQuantile(arr, 0.25);
    const q3 = computeQuantile(arr, 0.75);
    const iqr = q3 - q1;
    const min = arr[0];
    const max = arr[arr.length - 1];
    numeric[key] = {
      median,
      iqr: iqr > EPSILON ? iqr : 1,
      min,
      max,
      range: max - min > EPSILON ? max - min : 1
    };
  }

  const N = Math.max(1, list.length);
  const idf = new Map<string, number>();
  docFreq.forEach((df, tok) => {
    idf.set(tok, Math.log((N + 1) / (df + 1)) + 1);
  });

  return {
    accountCount: list.length,
    referenceDate: refISO,
    numeric,
    idf
  };
}

// ============================================================================
// 3. ACCOUNT PROFILE EXTRACTION
// ============================================================================

export interface AccountProfile {
  account: Account;
  id: string;
  name: string;
  archetype: ArchetypeResult;
  raw: Record<NumericFeatureKey, number | null>;
  // Scaled vectors [-3, +3] for Cosine
  relVec: Float64Array;
  relNorm: number;
  finVec: Float64Array;
  finNorm: number;
  strVec: Float64Array;
  strNorm: number;
  // Gower [0, 1] scaled values + presence flags
  relGowerVals: Float64Array;
  relGowerPresent: Uint8Array;
  finGowerVals: Float64Array;
  finGowerPresent: Uint8Array;
  strGowerVals: Float64Array;
  strGowerPresent: Uint8Array;
  // Categorical & relational structure
  panierType: string;
  hasSponsor: boolean;
  ancCounts: [number, number, number, number]; // L1, L2, L3, Vuoto
  presidioCounts: [number, number, number, number]; // Prop, Comp, InHouse, Scoperto
  cgsLabel: string;
  hasEventiNegativi: boolean;
  clusterAteco: string;
  ateco2Digit: string;
  provincia: string;
  // Qualitative TF-IDF sparse vector + High-Potential Trigger bitmask
  tfidf: Map<string, number>;
  tfidfNorm: number;
  triggerMask: number; // bitmask of NeedCenters with ALTO POTENZIALE or urgent/latent
  // Success Story & Explainability metadata
  isSuccessModel: boolean;
  strongNcIndices: number[]; // indices of NeedCenters with L1/L2 Proprietario or ⭐ Sponsor
  blockedOrUncoveredNcMask: number; // bitmask of NeedCenters where account is blocked/uncovered
  l3BlockedNcNames: string[];
  highPotentialNcNames: string[];
}

function robustScale(val: number | null, stat: FeatureRobustStat): number {
  if (val === null) return 0;
  const z = (val - stat.median) / Math.max(stat.iqr, EPSILON);
  return Math.max(-3, Math.min(3, z));
}

function minMaxScale(val: number | null, stat: FeatureRobustStat): number {
  if (val === null) return 0;
  const s = (val - stat.min) / Math.max(stat.range, EPSILON);
  return Math.max(0, Math.min(1, s));
}

function vecNorm(v: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    sum += v[i] * v[i];
  }
  return Math.sqrt(sum);
}

const REL_KEYS: NumericFeatureKey[] = [
  "relScore",
  "sowPct",
  "log1pAcv",
  "log1pPotenziale",
  "daysToRenewal"
];

const FIN_KEYS: NumericFeatureKey[] = [
  "cgsScore",
  "trendFatturato",
  "ebitda",
  "pfnEbitda",
  "dscr",
  "ebitOneri"
];

const STR_KEYS: NumericFeatureKey[] = [
  "log10Fatturato",
  "log1pDipendenti",
  "mercatiEsteri",
  "innovationScore",
  "esgpScore",
  "numCertificazioni"
];

export function extractAccountProfile(
  account: Account,
  stats: PortfolioScalingStats,
  referenceDate?: string | Date
): AccountProfile {
  const refISO = referenceDate ? toIsoDateString(referenceDate) : stats.referenceDate;
  const archetype = classifyArchetype(account, refISO);
  const raw = extractRawNumeric(account, refISO);
  const ncs = Array.isArray(account.needCenters) ? account.needCenters : [];

  // Need center distributions
  let ancL1 = 0,
    ancL2 = 0,
    ancL3 = 0,
    ancVuoto = 0;
  let presProp = 0,
    presComp = 0,
    presInHouse = 0,
    presScoperto = 0;

  let triggerMask = 0;
  let blockedOrUncoveredNcMask = 0;
  const strongNcIndices: number[] = [];
  const l3BlockedNcNames: string[] = [];
  const highPotentialNcNames: string[] = [];

  for (let i = 0; i < ncs.length; i++) {
    const nc = ncs[i];
    const anc = nc.ancoraggio || "";
    const pres = nc.presidioAttuale || "";
    const trig = nc.systemTrigger || "";
    const stato = nc.statoNeed || "";

    if (anc.startsWith("L1")) ancL1++;
    else if (anc.startsWith("L2")) ancL2++;
    else if (anc.startsWith("Solo L3")) ancL3++;
    else if (anc.startsWith("Vuoto")) ancVuoto++;

    if (anc === "Solo L3 - Bloccati dal contatto") {
      l3BlockedNcNames.push(nc.name);
    }

    if (pres.startsWith("Proprietario")) presProp++;
    else if (pres === "Competitor") presComp++;
    else if (pres === "In-House / Excel") presInHouse++;
    else if (pres === "Scoperto") presScoperto++;

    if (
      trig.includes("ALTO POTENZIALE") ||
      stato.includes("Urgenza") ||
      stato.includes("Latente")
    ) {
      triggerMask |= 1 << (i % 30);
    }
    if (trig.includes("ALTO POTENZIALE")) {
      highPotentialNcNames.push(nc.name);
    }

    const isStrong =
      ((anc.startsWith("L1") || anc.startsWith("L2")) &&
        pres.startsWith("Proprietario")) ||
      nc.qualitaPivot === "⭐ Sponsor / Pivot";
    if (isStrong) {
      strongNcIndices.push(i);
    }

    const isBlockedOrUncovered =
      anc.startsWith("Vuoto") ||
      anc.startsWith("Solo L3") ||
      pres === "Scoperto" ||
      pres === "Competitor" ||
      pres === "In-House / Excel";
    if (isBlockedOrUncovered) {
      blockedOrUncoveredNcMask |= 1 << (i % 30);
    }
  }

  // Relational vector (5 numeric + 4 anc ratios + 4 pres ratios = 13 dims)
  const ncLen = Math.max(1, ncs.length);
  const relVec = new Float64Array(REL_KEYS.length + 8);
  const relGowerVals = new Float64Array(REL_KEYS.length);
  const relGowerPresent = new Uint8Array(REL_KEYS.length);
  for (let i = 0; i < REL_KEYS.length; i++) {
    const k = REL_KEYS[i];
    const v = raw[k];
    relVec[i] = robustScale(v, stats.numeric[k]);
    if (v !== null) {
      relGowerVals[i] = minMaxScale(v, stats.numeric[k]);
      relGowerPresent[i] = 1;
    }
  }
  relVec[5] = ancL1 / ncLen;
  relVec[6] = ancL2 / ncLen;
  relVec[7] = ancL3 / ncLen;
  relVec[8] = ancVuoto / ncLen;
  relVec[9] = presProp / ncLen;
  relVec[10] = presComp / ncLen;
  relVec[11] = presInHouse / ncLen;
  relVec[12] = presScoperto / ncLen;

  // Financial vector
  const finVec = new Float64Array(FIN_KEYS.length);
  const finGowerVals = new Float64Array(FIN_KEYS.length);
  const finGowerPresent = new Uint8Array(FIN_KEYS.length);
  for (let i = 0; i < FIN_KEYS.length; i++) {
    const k = FIN_KEYS[i];
    const v = raw[k];
    finVec[i] = robustScale(v, stats.numeric[k]);
    if (v !== null) {
      finGowerVals[i] = minMaxScale(v, stats.numeric[k]);
      finGowerPresent[i] = 1;
    }
  }

  // Structural vector
  const strVec = new Float64Array(STR_KEYS.length);
  const strGowerVals = new Float64Array(STR_KEYS.length);
  const strGowerPresent = new Uint8Array(STR_KEYS.length);
  for (let i = 0; i < STR_KEYS.length; i++) {
    const k = STR_KEYS[i];
    const v = raw[k];
    strVec[i] = robustScale(v, stats.numeric[k]);
    if (v !== null) {
      strGowerVals[i] = minMaxScale(v, stats.numeric[k]);
      strGowerPresent[i] = 1;
    }
  }

  // Qualitative TF-IDF vector
  const tokens = tokenizeDomainText(collectAccountQualText(account));
  const tf = new Map<string, number>();
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    tf.set(tok, (tf.get(tok) || 0) + 1);
  }
  const tfidf = new Map<string, number>();
  let tfidfSq = 0;
  tf.forEach((count, tok) => {
    const w = (1 + Math.log(count)) * (stats.idf.get(tok) ?? 1.0);
    tfidf.set(tok, w);
    tfidfSq += w * w;
  });

  const bi = account.businessInfo || null;
  const atecoRaw = (bi?.atecoCode || "").trim();
  const ateco2Digit = atecoRaw.length >= 2 ? atecoRaw.slice(0, 2) : "";
  const provincia = (bi?.provincia || "").trim() || extractProvinceFromCity(account.citta);
  const eventiStr =
    typeof bi?.eventiNegativi === "string" ? bi.eventiNegativi.trim() : "";

  return {
    account,
    id: account.id,
    name: account.accountName,
    archetype,
    raw,
    relVec,
    relNorm: vecNorm(relVec),
    finVec,
    finNorm: vecNorm(finVec),
    strVec,
    strNorm: vecNorm(strVec),
    relGowerVals,
    relGowerPresent,
    finGowerVals,
    finGowerPresent,
    strGowerVals,
    strGowerPresent,
    panierType: account.panierType || "",
    hasSponsor: hasAccountSponsor(account),
    ancCounts: [ancL1, ancL2, ancL3, ancVuoto],
    presidioCounts: [presProp, presComp, presInHouse, presScoperto],
    cgsLabel: (bi?.cgsLabel || "").trim(),
    hasEventiNegativi: eventiStr !== "",
    clusterAteco: (account.clusterAteco || "").trim(),
    ateco2Digit,
    provincia,
    tfidf,
    tfidfNorm: Math.sqrt(tfidfSq),
    triggerMask,
    isSuccessModel: strongNcIndices.length > 0,
    strongNcIndices,
    blockedOrUncoveredNcMask,
    l3BlockedNcNames,
    highPotentialNcNames
  };
}

function extractProvinceFromCity(citta?: string): string {
  if (!citta) return "";
  const match = citta.match(/\(([A-Z]{2})\)/);
  return match ? match[1] : "";
}

// ============================================================================
// 4. PAIRWISE HYBRID SIMILARITY & EXPLAINABILITY
// ============================================================================

function cosineSimNormalized(
  a: Float64Array,
  normA: number,
  b: Float64Array,
  normB: number
): number {
  if (normA <= EPSILON || normB <= EPSILON) return 0.5;
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  const cos = Math.max(-1, Math.min(1, dot / (normA * normB)));
  return (1 + cos) / 2;
}

function gowerNumericPart(
  valsA: Float64Array,
  presA: Uint8Array,
  valsB: Float64Array,
  presB: Uint8Array
): { sum: number; weight: number } {
  let sum = 0;
  let weight = 0;
  for (let i = 0; i < valsA.length; i++) {
    if (presA[i] && presB[i]) {
      sum += 1 - Math.abs(valsA[i] - valsB[i]);
      weight += 1;
    }
  }
  return { sum, weight };
}

function sparseCosineSim(
  mapA: Map<string, number>,
  normA: number,
  mapB: Map<string, number>,
  normB: number
): number {
  if (normA <= EPSILON || normB <= EPSILON) return 0.5;
  let dot = 0;
  // Iterate over smaller map
  const [small, large] = mapA.size <= mapB.size ? [mapA, mapB] : [mapB, mapA];
  small.forEach((val, key) => {
    const other = large.get(key);
    if (other !== undefined) {
      dot += val * other;
    }
  });
  return Math.max(0, Math.min(1, dot / (normA * normB)));
}

function jaccardBitmask(maskA: number, maskB: number): number {
  if (maskA === 0 && maskB === 0) return 0.5;
  const inter = popCount(maskA & maskB);
  const union = popCount(maskA | maskB);
  return union > 0 ? inter / union : 0;
}

function popCount(n: number): number {
  let v = n;
  let c = 0;
  while (v) {
    v &= v - 1;
    c++;
  }
  return c;
}

interface RawPairScore {
  sRel: number;
  sFin: number;
  sStr: number;
  sQual: number;
  sBase: number;
  isSuccessModel: boolean;
  hasTargetedSuccess: boolean;
  sFinal: number;
  similarityPct: number;
}

function computeRawPairScore(
  src: AccountProfile,
  tgt: AccountProfile
): RawPairScore {
  // 1. Relational (35%)
  const cosRel = cosineSimNormalized(
    src.relVec,
    src.relNorm,
    tgt.relVec,
    tgt.relNorm
  );
  const gRelNum = gowerNumericPart(
    src.relGowerVals,
    src.relGowerPresent,
    tgt.relGowerVals,
    tgt.relGowerPresent
  );
  let gRelSum = gRelNum.sum;
  let gRelW = gRelNum.weight;
  if (src.panierType && tgt.panierType) {
    gRelSum += src.panierType === tgt.panierType ? 1 : 0;
    gRelW += 1;
  }
  gRelSum += src.hasSponsor === tgt.hasSponsor ? 1 : 0;
  gRelW += 1;
  const gowerRel = gRelW > EPSILON ? gRelSum / gRelW : 0.5;
  const sRel = 0.55 * cosRel + 0.45 * gowerRel;

  // 2. Financial (25%)
  const cosFin = cosineSimNormalized(
    src.finVec,
    src.finNorm,
    tgt.finVec,
    tgt.finNorm
  );
  const gFinNum = gowerNumericPart(
    src.finGowerVals,
    src.finGowerPresent,
    tgt.finGowerVals,
    tgt.finGowerPresent
  );
  let gFinSum = gFinNum.sum;
  let gFinW = gFinNum.weight;
  if (src.cgsLabel && tgt.cgsLabel) {
    gFinSum += src.cgsLabel === tgt.cgsLabel ? 1 : 0;
    gFinW += 1;
  }
  gFinSum += src.hasEventiNegativi === tgt.hasEventiNegativi ? 1 : 0;
  gFinW += 1;
  const gowerFin = gFinW > EPSILON ? gFinSum / gFinW : 0.5;
  const sFin = 0.7 * cosFin + 0.3 * gowerFin;

  // 3. Structural (20%)
  const cosStr = cosineSimNormalized(
    src.strVec,
    src.strNorm,
    tgt.strVec,
    tgt.strNorm
  );
  const gStrNum = gowerNumericPart(
    src.strGowerVals,
    src.strGowerPresent,
    tgt.strGowerVals,
    tgt.strGowerPresent
  );
  let gStrSum = gStrNum.sum;
  let gStrW = gStrNum.weight;
  if (src.ateco2Digit && tgt.ateco2Digit) {
    const matchVal =
      src.ateco2Digit === tgt.ateco2Digit
        ? 1.0
        : src.clusterAteco && src.clusterAteco === tgt.clusterAteco
        ? 0.6
        : 0.0;
    gStrSum += matchVal * 2;
    gStrW += 2;
  } else if (src.clusterAteco && tgt.clusterAteco) {
    gStrSum += (src.clusterAteco === tgt.clusterAteco ? 1.0 : 0.0) * 2;
    gStrW += 2;
  }
  if (src.provincia && tgt.provincia) {
    gStrSum += src.provincia === tgt.provincia ? 1 : 0;
    gStrW += 1;
  }
  const gowerStr = gStrW > EPSILON ? gStrSum / gStrW : 0.5;
  const sStr = 0.45 * cosStr + 0.55 * gowerStr;

  // 4. Qualitative (20%)
  const simTfidf = sparseCosineSim(
    src.tfidf,
    src.tfidfNorm,
    tgt.tfidf,
    tgt.tfidfNorm
  );
  const simTrigger = jaccardBitmask(src.triggerMask, tgt.triggerMask);
  const sQual = 0.6 * simTfidf + 0.4 * simTrigger;

  const sBase = 0.35 * sRel + 0.25 * sFin + 0.2 * sStr + 0.2 * sQual;

  // Success Story Bonus (+10%)
  const isSuccessModel = tgt.isSuccessModel;
  let hasTargetedSuccess = false;
  if (isSuccessModel) {
    for (let i = 0; i < tgt.strongNcIndices.length; i++) {
      const idx = tgt.strongNcIndices[i];
      if ((src.blockedOrUncoveredNcMask & (1 << (idx % 30))) !== 0) {
        hasTargetedSuccess = true;
        break;
      }
    }
  }

  const sFinal = isSuccessModel ? Math.min(1.0, sBase + 0.1) : sBase;
  const similarityPct = Math.max(0, Math.min(100, Math.round(sFinal * 100)));

  return {
    sRel,
    sFin,
    sStr,
    sQual,
    sBase,
    isSuccessModel,
    hasTargetedSuccess,
    sFinal,
    similarityPct
  };
}

function buildRelationalDriver(
  src: AccountProfile,
  tgt: AccountProfile,
  scorePct: number
): SimilarityDriver {
  const sharedL3 = src.l3BlockedNcNames.filter((n) =>
    tgt.l3BlockedNcNames.includes(n)
  );
  if (sharedL3.length > 0) {
    return {
      axis: "relazionale",
      scorePct,
      label: "Postura Relazionale L3",
      explanation: `Postura simile: entrambi con blocco L3 su ${sharedL3[0]}`
    };
  }
  const srcRel = src.raw.relScore ?? 4;
  const tgtRel = tgt.raw.relScore ?? 4;
  const srcSow = Math.round(src.raw.sowPct ?? 0);
  const tgtSow = Math.round(tgt.raw.sowPct ?? 0);
  return {
    axis: "relazionale",
    scorePct,
    label: "SoW & Relazione L1/L2",
    explanation: `Solidità relazionale allineata (relScore ${srcRel} vs ${tgtRel}, SoW ${srcSow}% vs ${tgtSow}%)`
  };
}

function buildFinancialDriver(
  src: AccountProfile,
  tgt: AccountProfile,
  scorePct: number
): SimilarityDriver {
  const srcCgs = src.raw.cgsScore;
  const tgtCgs = tgt.raw.cgsScore;
  const srcExp = src.raw.mercatiEsteri;
  const tgtExp = tgt.raw.mercatiEsteri;

  if (srcCgs !== null && tgtCgs !== null) {
    const minC = Math.round(Math.min(srcCgs, tgtCgs));
    const maxC = Math.round(Math.max(srcCgs, tgtCgs));
    const exportNote =
      srcExp !== null && tgtExp !== null && srcExp > 0 && tgtExp > 0
        ? ` e ${Math.round(tgtExp)} mercati esteri`
        : "";
    return {
      axis: "finanziario",
      scorePct,
      label: "Salute Finanziaria & CGS",
      explanation: `Profilo finanziario affine: CGS ${minC}–${maxC}${exportNote}`
    };
  }
  if (src.cgsLabel && src.cgsLabel === tgt.cgsLabel) {
    return {
      axis: "finanziario",
      scorePct,
      label: "Classe Rischio CGS",
      explanation: `Profilo di rischio condiviso: classe CGS ${src.cgsLabel}`
    };
  }
  return {
    axis: "finanziario",
    scorePct,
    label: "Equilibrio Finanziario",
    explanation: "Profilo economico-finanziario e rischio credito comparabili"
  };
}

function buildStructuralDriver(
  src: AccountProfile,
  tgt: AccountProfile,
  scorePct: number
): SimilarityDriver {
  if (src.archetype.id === tgt.archetype.id && src.clusterAteco === tgt.clusterAteco) {
    return {
      axis: "strutturale",
      scorePct,
      label: "Archetipo & Settore",
      explanation: `Stesso archetipo (${tgt.archetype.label}) e cluster ${tgt.clusterAteco || "settoriale"}`
    };
  }
  if (src.clusterAteco && src.clusterAteco === tgt.clusterAteco) {
    return {
      axis: "strutturale",
      scorePct,
      label: "Cluster ATECO Condiviso",
      explanation: `Cluster condiviso: ${tgt.clusterAteco}`
    };
  }
  if (src.archetype.id === tgt.archetype.id) {
    return {
      axis: "strutturale",
      scorePct,
      label: "Archetipo & Dimensione",
      explanation: `Stesso archetipo strategico (${tgt.archetype.label}) e fascia dimensionale`
    };
  }
  return {
    axis: "strutturale",
    scorePct,
    label: "Struttura Aziendale",
    explanation: `Fascia dimensionale affine (${tgt.account.fatturatoAzienda || "Mid-Corporate"})`
  };
}

function buildQualitativeDriver(
  src: AccountProfile,
  tgt: AccountProfile,
  scorePct: number
): SimilarityDriver {
  const sharedTriggers = src.highPotentialNcNames.filter((n) =>
    tgt.highPotentialNcNames.includes(n)
  );
  if (sharedTriggers.length > 0) {
    return {
      axis: "qualitativo",
      scorePct,
      label: "Trigger Need Center",
      explanation: `Trigger comune 🔥 ALTO POTENZIALE su ${sharedTriggers[0]}`
    };
  }

  // Find shared high-weight domain token
  let bestTok = "";
  let bestScore = 0;
  src.tfidf.forEach((w, tok) => {
    const tw = tgt.tfidf.get(tok);
    if (tw !== undefined && w * tw > bestScore) {
      bestScore = w * tw;
      bestTok = tok;
    }
  });
  if (bestTok) {
    return {
      axis: "qualitativo",
      scorePct,
      label: "Segnali dal Campo",
      explanation: `Segnali qualitativi affini sul tema "${bestTok}"`
    };
  }
  return {
    axis: "qualitativo",
    scorePct,
    label: "Segnali Qualitativi",
    explanation: "Need Center e priorità operative allineate"
  };
}

function buildWinningPlaybook(
  src: AccountProfile,
  tgt: AccountProfile
): string | null {
  if (!tgt.isSuccessModel) return null;
  const ncs = Array.isArray(tgt.account.needCenters) ? tgt.account.needCenters : [];
  if (ncs.length === 0) return null;

  // Prefer a NeedCenter where target is strong and source is blocked/uncovered
  let chosenIdx = tgt.strongNcIndices[0];
  for (let i = 0; i < tgt.strongNcIndices.length; i++) {
    const idx = tgt.strongNcIndices[i];
    if ((src.blockedOrUncoveredNcMask & (1 << (idx % 30))) !== 0) {
      chosenIdx = idx;
      break;
    }
  }
  const nc: NeedCenterRow | undefined = ncs[chosenIdx];
  if (!nc) return null;

  const anchorBadge =
    nc.qualitaPivot === "⭐ Sponsor / Pivot"
      ? "⭐ Sponsor / Pivot"
      : nc.ancoraggio;
  const leverPart = nc.barrieraLeva?.trim()
    ? ` Leva chiave: ${nc.barrieraLeva.trim()}.`
    : "";
  const actionPart = nc.prossimaAzione?.trim()
    ? ` Azione replicabile: ${nc.prossimaAzione.trim()}.`
    : tgt.account.noteStrategiche?.trim()
    ? ` Nota strategica: ${tgt.account.noteStrategiche.trim().slice(0, 120)}.`
    : " Replicare l'approccio Top-Down usando lo Sponsor interno per sbloccare i Need Center scoperti.";

  return `Su ${tgt.name}, presidio ${nc.presidioAttuale} con ${anchorBadge} su "${nc.name}".${leverPart}${actionPart}`;
}

function buildMatchResult(
  src: AccountProfile,
  tgt: AccountProfile,
  raw: RawPairScore,
  rank: number
): SimilarityMatch {
  const candidates: SimilarityDriver[] = [
    buildRelationalDriver(src, tgt, Math.round(raw.sRel * 100)),
    buildFinancialDriver(src, tgt, Math.round(raw.sFin * 100)),
    buildStructuralDriver(src, tgt, Math.round(raw.sStr * 100)),
    buildQualitativeDriver(src, tgt, Math.round(raw.sQual * 100))
  ];
  candidates.sort((a, b) => b.scorePct - a.scorePct);
  const topDrivers = candidates.slice(0, 3);
  const drivers = topDrivers.map((d) => d.explanation);

  return {
    sourceAccountId: src.id,
    targetAccountId: tgt.id,
    targetAccountName: tgt.name,
    rank,
    similarityPct: raw.similarityPct,
    archetype: tgt.archetype,
    isSuccessModel: raw.isSuccessModel,
    drivers,
    topDrivers,
    winningPlaybook: buildWinningPlaybook(src, tgt),
    axisScores: {
      relazionale: Math.round(raw.sRel * 100),
      finanziario: Math.round(raw.sFin * 100),
      strutturale: Math.round(raw.sStr * 100),
      qualitativo: Math.round(raw.sQual * 100)
    }
  };
}

export function computePairSimilarity(
  sourceProfile: AccountProfile,
  targetProfile: AccountProfile
): SimilarityMatch {
  const raw = computeRawPairScore(sourceProfile, targetProfile);
  return buildMatchResult(sourceProfile, targetProfile, raw, 1);
}

// ============================================================================
// 5. DELTA LIVE 1 x N ENGINE (< 5ms on 1,428 accounts)
// ============================================================================

interface CachedPortfolioIndex {
  len: number;
  refDate: string;
  stats: PortfolioScalingStats;
  profiles: AccountProfile[];
  byId: Map<string, AccountProfile>;
}

const portfolioIndexCache = new WeakMap<Account[], CachedPortfolioIndex>();

function getOrBuildPortfolioIndex(
  allAccounts: Account[],
  refISO: string
): CachedPortfolioIndex {
  const cached = portfolioIndexCache.get(allAccounts);
  if (
    cached &&
    cached.len === allAccounts.length &&
    cached.refDate === refISO
  ) {
    return cached;
  }
  const stats = buildPortfolioScalingStats(allAccounts, refISO);
  const profiles: AccountProfile[] = new Array(allAccounts.length);
  const byId = new Map<string, AccountProfile>();
  for (let i = 0; i < allAccounts.length; i++) {
    const p = extractAccountProfile(allAccounts[i], stats, refISO);
    profiles[i] = p;
    byId.set(p.id, p);
  }
  const entry: CachedPortfolioIndex = {
    len: allAccounts.length,
    refDate: refISO,
    stats,
    profiles,
    byId
  };
  portfolioIndexCache.set(allAccounts, entry);
  return entry;
}

export function findSimilarAccounts(
  sourceAccount: Account,
  allAccounts: Account[],
  topK = 5,
  referenceDate?: string | Date
): AccountSimilarityBundle {
  const refISO = toIsoDateString(referenceDate);
  const list = Array.isArray(allAccounts) ? allAccounts : [];

  if (list.length === 0) {
    return {
      archetype: classifyArchetype(sourceAccount, refISO),
      matches: [],
      computedAt: new Date().toISOString()
    };
  }

  const index = getOrBuildPortfolioIndex(list, refISO);
  const existing = index.byId.get(sourceAccount.id);
  const sourceProfile =
    existing && existing.account === sourceAccount
      ? existing
      : extractAccountProfile(sourceAccount, index.stats, refISO);

  const k = Math.max(0, topK);
  if (k === 0) {
    return {
      archetype: sourceProfile.archetype,
      matches: [],
      computedAt: new Date().toISOString()
    };
  }

  // Maintain top-K candidates in a small sorted array to avoid sorting 1,428 items + explainability strings
  const topCandidates: Array<{ profile: AccountProfile; raw: RawPairScore }> = [];

  for (let i = 0; i < index.profiles.length; i++) {
    const tgt = index.profiles[i];
    if (tgt.id === sourceProfile.id) continue;

    const raw = computeRawPairScore(sourceProfile, tgt);

    if (topCandidates.length < k) {
      topCandidates.push({ profile: tgt, raw });
      if (topCandidates.length === k) {
        topCandidates.sort((a, b) => b.raw.sFinal - a.raw.sFinal);
      }
    } else if (raw.sFinal > topCandidates[k - 1].raw.sFinal) {
      topCandidates[k - 1] = { profile: tgt, raw };
      // Insertion bubble-up in O(K)
      for (let j = k - 1; j > 0; j--) {
        if (topCandidates[j].raw.sFinal > topCandidates[j - 1].raw.sFinal) {
          const tmp = topCandidates[j - 1];
          topCandidates[j - 1] = topCandidates[j];
          topCandidates[j] = tmp;
        } else {
          break;
        }
      }
    }
  }

  if (topCandidates.length < k) {
    topCandidates.sort((a, b) => b.raw.sFinal - a.raw.sFinal);
  }

  const matches: SimilarityMatch[] = topCandidates.map((item, idx) =>
    buildMatchResult(sourceProfile, item.profile, item.raw, idx + 1)
  );

  return {
    archetype: sourceProfile.archetype,
    matches,
    computedAt: new Date().toISOString()
  };
}
