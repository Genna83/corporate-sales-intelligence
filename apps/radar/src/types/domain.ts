export type PresidioAttuale =
  | "Proprietario - Avanzato"
  | "Proprietario - Base/Parziale"
  | "Competitor"
  | "In-House / Excel"
  | "Scoperto"
  | "Non Applicabile";

export type Ancoraggio =
  | "L1 Attivo (C-Level)"
  | "L2 Attivo (Decision Maker)"
  | "Solo L3 - Inesplorato sopra"
  | "Solo L3 - Bloccati dal contatto"
  | "Vuoto - Inesplorato"
  | "Vuoto - Rifiuto Diretto";

export type QualitaPivot =
  | "⭐ Sponsor / Pivot"
  | "Neutrale / Ricettivo"
  | "Transazionale / Freddo"
  | "Ostile / Sponsor Competitor"
  | "N/A";

export type SystemTrigger = "🔥 ALTO POTENZIALE (Alert Sistema)" | "⚪ Standard";

export type ClusterAteco =
  | "Manifatturiero & Meccanica"
  | "Energia & Utilities"
  | "GDO & Retail"
  | "Logistica & Trasporti"
  | "Servizi & Consulenza"
  | "Costruzioni & Immobiliare"
  | "Tech & Telecom"
  | "Finance & Insurance"
  | "Altro";

export type NeedCenterId =
  | "credit_risk"
  | "compliance_aml"
  | "esg_supply"
  | "market_intel"
  | "supply_chain"
  | "analytics_api";

export interface NeedCenterRow {
  id: NeedCenterId | string;
  position?: number;
  name: string;
  systemTrigger: SystemTrigger | string;
  systemTriggerReason: string;
  ancoraggio: Ancoraggio | string;
  qualitaPivot: QualitaPivot | string;
  statoNeed?: string;
  painSpecifico?: string;
  presidioAttuale: PresidioAttuale | string;
  barrieraLeva?: string;
  tipoMossa?: string;
  prossimaAzione?: string;
  dataScadenzaAzione?: string;
  completata?: boolean;
  competitorNome?: string;
  nextAction?: string;
  actionDueDate?: string;
  actionOwner?: string;
}

export interface BusinessInfo {
  cgsLabel?: string | null;
  cgsScore?: number | null;
  atecoCode?: string | null;
  atecoDesc?: string | null;
  sedeLegale?: string | null;
  provincia?: string | null;
  trendFatturato?: number | null;
  ebitda?: number | null;
  pfn?: number | null;
  dscr?: number | null;
  pfnEbitda?: number | null;
  patrimonioNetto?: number | null;
  capitaleSociale?: number | null;
  ccn?: number | null;
  ebitOneri?: number | null;
  innovationScore?: number | null;
  esgpScore?: number | null;
  mercatiEsteri?: number | null;
  numCertificazioni?: number | null;
  webCentrality?: number | null;
  eventiNegativi?: string | null;
  naturaGiuridica?: string | null;
  statoAttivita?: string | null;
  annoCostituzione?: string | null;
  gruppo?: string | null;
  titolareEffettivo?: string | null;
  email?: string | null;
  telefono?: string | null;
}

export interface Account {
  id: string;
  accountName: string;
  piva?: string;
  kamOwner: string;
  clusterAteco: string;
  panierType?: string;
  fatturatoAzienda: string;
  fatturatoNum?: number;
  acvAttuale: number;
  potenzialeStimato: number;
  dataScadenzaContratto: string;
  citta?: string;
  dipendenti?: number;
  noteStrategiche?: string;
  businessInfo?: BusinessInfo | null;
  needCenters: NeedCenterRow[];
}

export interface Snapshot {
  id: string;
  date: string;
  label: string;
  totalAcv: number;
  totalPotenziale: number;
  sowPct: number;
  churnRiskAcv: number;
  whitespaceValue: number;
  accountCount: number;
}

export interface Battlecard {
  competitor: string;
  positioning: string;
  weaknesses: string[];
  winThemes: string[];
  killQuestions: string[];
  landmines: string[];
}

export type SeverityLevel = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "OK";

export interface RowDiagnosis {
  tag: string;
  severity: SeverityLevel;
  badgeClass: string;
  recommendation: string;
}

export interface AccountDiagnosis {
  status: string;
  badgeClass: string;
  summary: string;
  priorities: string[];
}

export interface SalesiaMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  source?: "llm" | "local";
}

export interface SalesiaLlmConfig {
  endpointUrl: string;
  apiKey?: string;
  model?: string;
  enabled: boolean;
}

export type ArchetypeId =
  | "GIANT_UNDER_SIEGE"
  | "SLEEPING_GIANT_EXPORT"
  | "DISTRESSED_CREDIT_TARGET"
  | "HIGH_GROWTH_INNOVATOR"
  | "COMPETITOR_ENTRENCHED"
  | "GREENFIELD_COMFORT_ZONE";

export type ArchetypeBadgeColor =
  | "danger"
  | "warning"
  | "purple"
  | "emerald"
  | "info"
  | "slate";

export interface ArchetypeResult {
  id: ArchetypeId;
  label: string;
  badge: string;
  badgeColor: ArchetypeBadgeColor;
  confidence: number;
  strategySummary: string;
}

export type SimilarityAxis =
  | "relazionale"
  | "finanziario"
  | "strutturale"
  | "qualitativo";

export interface SimilarityDriver {
  axis: SimilarityAxis;
  scorePct: number;
  label: string;
  explanation: string;
}

export interface SimilarityMatch {
  sourceAccountId: string;
  targetAccountId: string;
  targetAccountName: string;
  rank: number;
  similarityPct: number;
  archetype: ArchetypeResult;
  isSuccessModel: boolean;
  drivers: string[];
  topDrivers: SimilarityDriver[];
  winningPlaybook: string | null;
  axisScores?: Record<SimilarityAxis, number>;
}

export interface AccountSimilarityBundle {
  archetype: ArchetypeResult;
  matches: SimilarityMatch[];
  computedAt?: string;
}

export type TicketType = "bug" | "enhancement";

export type TicketSeverity = "low" | "medium" | "high" | "critical";

export type TicketStatus =
  | "open"
  | "triaged"
  | "in_progress"
  | "resolved"
  | "wont_fix";

export type TicketArea =
  | "search"
  | "ui_mobile"
  | "salesia"
  | "data_sync"
  | "radar"
  | "other";

export interface TicketEvent {
  id: string;
  ticketId: string;
  fromStatus: TicketStatus | null;
  toStatus: TicketStatus;
  actor: string;
  note: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  type: TicketType;
  severity: TicketSeverity;
  area: TicketArea | string;
  title: string;
  description: string;
  sourceMessage: string;
  status: TicketStatus;
  l2Feedback?: string | null;
  resolutionAction?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  events?: TicketEvent[];
}
