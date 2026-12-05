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
