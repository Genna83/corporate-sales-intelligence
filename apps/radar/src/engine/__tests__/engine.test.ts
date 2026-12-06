import { describe, it, expect } from "vitest";
import accountSchema from "../../../../../shared_state/schemas/account_schema.json";

import {
  KAM_OWNERS,
  NEED_CENTER_NAMES,
  matchesAccountSearch
} from "../constants";
import {
  computeRowDiagnosis,
  isMissingRefusalDetail,
  generateStrategicAdvisorPoints
} from "../diagnosis";
import {
  computeAccountSoW,
  computeAccountRelScore,
  daysToRenewal,
  getRenewalBadgeInfo,
  computeDashboardKPIs,
  computeSnapshotDelta,
  computeSidebarCounts,
  computeChartData
} from "../kpi";
import {
  filterAccounts,
  createNewAccountObject,
  validateImportedAccounts,
  createSnapshotObject,
  enrichAccountsWithBusinessInfo,
  loadAccounts,
  saveAccounts
} from "../store";
import { DEMO_ACCOUNTS } from "../../data/demoAccounts";
import {
  REAL_WATCHLIST_ACCOUNTS,
  BUSINESS_INFO_BY_ID
} from "../../data/realWatchlist";
import { BATTLECARDS } from "../../data/battlecards";
import {
  classifySalesiaIntent,
  extractSalesiaUpdate,
  applySalesiaPatch,
  generateSalesiaChatReply,
  processSalesiaMessage,
  selectSmartAccountsForLlm,
  detectSupportIntent,
  extractSupportTicket,
  isMetaSalesiaQuestion,
  resolveEffectiveAccountId,
  ALLOWED_TICKET_TYPES,
  ALLOWED_TICKET_SEVERITIES,
  ALLOWED_TICKET_AREAS,
  transitionTicketStatus,
  TICKET_TRANSITIONS
} from "../salesia";
import {
  SUPABASE_CONFIG,
  AUTH_SESSION_STORAGE_KEY,
  signInWithPassword,
  signOut,
  getStoredAuthSession,
  getValidAccessToken,
  mapAccountToDb,
  mapDbToAccount,
  mapNeedCenterToDb,
  mapDbToNeedCenter,
  mapSnapshotToDb,
  mapDbToSnapshot,
  mapSalesiaInteractionToDb,
  fetchAllAccountsFromSupabase,
  fetchSupportTickets,
  upsertSupportTicket,
  insertTicketEvent,
  updateSalesiaInteractionFeedback
} from "../supabaseClient";
import {
  classifyArchetype,
  buildPortfolioScalingStats,
  extractAccountProfile,
  computePairSimilarity,
  findSimilarAccounts
} from "../similarity";

const SYNTHETIC_1428_ACCOUNTS = Array.from({ length: 1428 }, (_, idx) => {
  const base = DEMO_ACCOUNTS[idx % DEMO_ACCOUNTS.length];
  const id = `syn_${idx + 1}`;
  return {
    ...base,
    id,
    accountName: `${base.accountName} #${idx + 1}`,
    piva: `IT${String(10000000000 + idx)}`,
    acvAttuale: base.acvAttuale + (idx % 50) * 500,
    potenzialeStimato: base.potenzialeStimato + (idx % 50) * 1000,
    businessInfo: {
      cgsScore: 55 + (idx % 40),
      trendFatturato: (idx % 20) - 5,
      dscr: 1.1 + (idx % 10) * 0.15,
      pfnEbitda: 1.5 + (idx % 5) * 0.6,
      mercatiEsteri: idx % 8,
      innovationScore: 40 + (idx % 55),
      esgpScore: 45 + (idx % 50),
      numCertificazioni: idx % 4
    },
    needCenters: base.needCenters.map((nc, ncIdx) => ({
      ...nc,
      id: `${id}_nc_${ncIdx + 1}`
    }))
  };
});

function makeRow(overrides: Record<string, any> = {}) {
  return {
    id: "test_nc_1",
    name: "1. Credit & Risk",
    systemTrigger: "⚪ Standard",
    systemTriggerReason: "",
    ancoraggio: "L2 Attivo (Decision Maker)",
    qualitaPivot: "Neutrale / Ricettivo",
    statoNeed: "2. Pain Latente",
    painSpecifico: "",
    presidioAttuale: "Proprietario - Avanzato",
    barrieraLeva: "",
    tipoMossa: "⏸️ In Pausa / Non prioritario",
    prossimaAzione: "",
    dataScadenzaAzione: "",
    completata: false,
    ...overrides
  };
}

function makeAccount(overrides: Record<string, any> = {}) {
  const defaultRows = NEED_CENTER_NAMES.map((name, idx) =>
    makeRow({ id: `test_nc_${idx + 1}`, name })
  );
  return {
    id: "acc_test_1",
    accountName: "Test Corporate SpA",
    piva: "IT12345678901",
    kamOwner: "Marco Rossi",
    clusterAteco: "Manifattura Export",
    panierType: "Top 10 Revenue",
    fatturatoAzienda: "100M €",
    fatturatoNum: 100000000,
    acvAttuale: 30000,
    potenzialeStimato: 120000,
    dataScadenzaContratto: "2027-06-30",
    citta: "Milano (MI)",
    dipendenti: 250,
    noteStrategiche: "",
    needCenters: defaultRows,
    ...overrides
  };
}

// ============================================================================
// 1. KPI FORMULAS (shared_state/rules/kpi_formulas.md)
// ============================================================================
describe("KPI Engine", () => {
  it("computeAccountSoW calculates ratio and handles zero/negative potential", () => {
    expect(computeAccountSoW({ acvAttuale: 30000, potenzialeStimato: 120000 })).toBe(25);
    expect(computeAccountSoW({ acvAttuale: 50000, potenzialeStimato: 0 })).toBe(0);
    expect(computeAccountSoW({ acvAttuale: 50000, potenzialeStimato: -10 })).toBe(0);
  });

  it("computeAccountRelScore applies bonuses/malus once per account and clamps [1,10]", () => {
    const baseAcc = makeAccount({
      needCenters: NEED_CENTER_NAMES.map((name, i) =>
        makeRow({ id: `r${i}`, name, ancoraggio: "Vuoto - Inesplorato", qualitaPivot: "N/A" })
      )
    });
    expect(computeAccountRelScore(baseAcc)).toBe(4);

    const maxAcc = makeAccount({
      needCenters: [
        makeRow({ id: "r1", ancoraggio: "L1 Attivo (C-Level)", qualitaPivot: "⭐ Sponsor / Pivot" }),
        makeRow({ id: "r2", ancoraggio: "L1 Attivo (C-Level)", qualitaPivot: "⭐ Sponsor / Pivot" }),
        makeRow({ id: "r3", ancoraggio: "L2 Attivo (Decision Maker)" }),
        makeRow({ id: "r4", ancoraggio: "L2 Attivo (Decision Maker)" }),
        makeRow({ id: "r5", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "r6", ancoraggio: "Vuoto - Inesplorato" })
      ]
    });
    expect(computeAccountRelScore(maxAcc)).toBe(10);

    const blockedAcc = makeAccount({
      needCenters: [
        makeRow({ id: "r1", ancoraggio: "Solo L3 - Bloccati dal contatto" }),
        makeRow({ id: "r2", ancoraggio: "Solo L3 - Bloccati dal contatto" })
      ]
    });
    expect(computeAccountRelScore(blockedAcc)).toBe(2);
  });

  it("computeDashboardKPIs computes ACV, SoW, Account vs Line Risk, bounded Whitespace, Comfort Zone", () => {
    expect(computeDashboardKPIs([])).toEqual({
      totalACV: 0,
      totalPotenziale: 0,
      avgSoW: 0,
      churnRiskValue: 0,
      churnRiskCount: 0,
      lineRiskValue: 0,
      lineRiskCount: 0,
      whitespacePipeline: 0,
      activeAlertsCount: 0,
      unexploredCount: 0,
      directRefusalCount: 0,
      comfortZoneIndex: 0
    });

    const acc1 = makeAccount({
      id: "acc_a",
      acvAttuale: 60000,
      potenzialeStimato: 120000,
      needCenters: [
        makeRow({ id: "a1", presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "Solo L3 - Inesplorato sopra" }),
        makeRow({ id: "a2", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", presidioAttuale: "Scoperto", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "a3", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", presidioAttuale: "Proprietario - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
        makeRow({ id: "a4", ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "No budget" }),
        makeRow({ id: "a5", ancoraggio: "L2 Attivo (Decision Maker)" }),
        makeRow({ id: "a6", ancoraggio: "Vuoto - Inesplorato" })
      ]
    });

    const acc2 = makeAccount({
      id: "acc_b",
      acvAttuale: 85000,
      potenzialeStimato: 100000,
      needCenters: [
        makeRow({ id: "b1", presidioAttuale: "Competitor", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "b2", presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "Solo L3 - Bloccati dal contatto" }),
        makeRow({ id: "b3", presidioAttuale: "In-House / Excel", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "b4", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "b5", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "b6", ancoraggio: "Vuoto - Inesplorato" })
      ]
    });

    const kpis = computeDashboardKPIs([acc1, acc2]);
    expect(kpis.totalACV).toBe(145000);
    expect(kpis.totalPotenziale).toBe(220000);
    expect(kpis.churnRiskCount).toBe(1);
    expect(kpis.churnRiskValue).toBe(85000);
    expect(kpis.lineRiskCount).toBe(1);
    expect(kpis.lineRiskValue).toBe(60000);
    expect(kpis.activeAlertsCount).toBe(4);
    expect(kpis.whitespacePipeline).toBe(20000 + 15000);
    expect(kpis.whitespacePipeline).toBeLessThanOrEqual(kpis.totalPotenziale - kpis.totalACV);
    expect(kpis.unexploredCount).toBe(7);
    expect(kpis.directRefusalCount).toBe(1);
    expect(kpis.comfortZoneIndex).toBe(Math.round((7 / 8) * 100));
  });

  it("whitespacePipeline <= totalPotenziale - totalACV invariant holds on DEMO_ACCOUNTS", () => {
    const kpis = computeDashboardKPIs(DEMO_ACCOUNTS);
    expect(kpis.whitespacePipeline).toBeLessThanOrEqual(kpis.totalPotenziale - kpis.totalACV);
  });

  it("daysToRenewal and getRenewalBadgeInfo classify urgency buckets", () => {
    expect(daysToRenewal({ dataScadenzaContratto: "2026-12-01" }, "2026-12-05")).toBe(-4);
    expect(daysToRenewal({ dataScadenzaContratto: "2027-01-04" }, "2026-12-05")).toBe(30);
    expect(daysToRenewal({ dataScadenzaContratto: "2027-04-04" }, "2026-12-05")).toBe(120);
    expect(daysToRenewal({}, "2026-12-05")).toBeNull();

    expect(getRenewalBadgeInfo(-4, "2026-12-01").status).toBe("expired");
    expect(getRenewalBadgeInfo(30, "2027-01-04").status).toBe("critical");
    expect(getRenewalBadgeInfo(120, "2027-04-04").status).toBe("expiring");
    expect(getRenewalBadgeInfo(250, "2027-08-12").status).toBe("normal");
    expect(getRenewalBadgeInfo(null, "").status).toBe("unknown");
  });

  it("createSnapshotObject and computeSnapshotDelta compute accurate deltas", () => {
    const baseKpis = computeDashboardKPIs(DEMO_ACCOUNTS);
    expect(computeSnapshotDelta(baseKpis, [])).toEqual({ hasSnapshot: false });

    const snap = createSnapshotObject(DEMO_ACCOUNTS, baseKpis, 1700000000000);
    const updatedKpis = {
      ...baseKpis,
      totalACV: baseKpis.totalACV + 10000,
      avgSoW: baseKpis.avgSoW + 2.5,
      churnRiskValue: baseKpis.churnRiskValue - 5000,
      whitespacePipeline: baseKpis.whitespacePipeline + 3000,
      comfortZoneIndex: baseKpis.comfortZoneIndex - 4
    };

    const delta = computeSnapshotDelta(updatedKpis, [snap]);
    expect(delta.hasSnapshot).toBe(true);
    expect(delta.deltaACV).toBe(10000);
    expect(delta.deltaChurn).toBe(-5000);
    expect(delta.deltaWhitespace).toBe(3000);
    expect(delta.deltaComfort).toBe(-4);
  });

  it("computeSidebarCounts and computeChartData produce expected structures", () => {
    const sidebar = computeSidebarCounts(DEMO_ACCOUNTS, DEMO_ACCOUNTS.slice(0, 2));
    expect(sidebar.tab2Count).toBe(2);
    expect(
      sidebar.panierCounts.revenue + sidebar.panierCounts.scadenza6Mesi + sidebar.panierCounts.sleeping
    ).toBe(DEMO_ACCOUNTS.length);

    const charts = computeChartData(DEMO_ACCOUNTS);
    expect(charts.presidio.labels.length).toBe(6);
    expect(charts.bubbles.length).toBe(DEMO_ACCOUNTS.length);
    for (const b of charts.bubbles) {
      expect(b.r).toBeGreaterThanOrEqual(6);
      expect(b.r).toBeLessThanOrEqual(22);
      expect(b.y).toBeGreaterThanOrEqual(1);
      expect(b.y).toBeLessThanOrEqual(10);
    }
    expect(charts.kamGaps.labels).toEqual(KAM_OWNERS);
    expect(charts.shadowShare.length).toBe(4);
    expect(charts.shadowShare.reduce((a, b) => a + b, 0)).toBe(DEMO_ACCOUNTS.length * 6);
  });
});

// ============================================================================
// 2. DIAGNOSIS ENGINE (all 6 priorities + Strategic Advisor + Refusal)
// ============================================================================
describe("Diagnosis Engine", () => {
  it("Priority 1 CHURN_RISK (both L3 states, beats GATEKEEPER)", () => {
    const acc = makeAccount();
    const r1 = makeRow({ presidioAttuale: "Proprietario - Avanzato", ancoraggio: "Solo L3 - Inesplorato sopra" });
    const r2 = makeRow({ presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "Solo L3 - Bloccati dal contatto" });

    const d1 = computeRowDiagnosis(r1, acc);
    const d2 = computeRowDiagnosis(r2, acc);
    expect(d1.code).toBe("CHURN_RISK");
    expect(d1.level).toBe("danger");
    expect(d1.label).toBe("🚨 ALLARME CHURN");
    expect(d2.code).toBe("CHURN_RISK");
  });

  it("Priority 2 UPSELL_READY (only Base/Parziale + L1/L2)", () => {
    const acc = makeAccount();
    const dL1 = computeRowDiagnosis(
      makeRow({ presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "L1 Attivo (C-Level)" }),
      acc
    );
    const dL2 = computeRowDiagnosis(
      makeRow({ presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "L2 Attivo (Decision Maker)" }),
      acc
    );
    const dAdv = computeRowDiagnosis(
      makeRow({ presidioAttuale: "Proprietario - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
      acc
    );

    expect(dL1.code).toBe("UPSELL_READY");
    expect(dL1.level).toBe("success");
    expect(dL1.label).toBe("📈 UPSELL VELOCE");
    expect(dL2.code).toBe("UPSELL_READY");
    expect(dAdv.code).toBe("STANDARD");
  });

  it("Priority 3 WARM_CROSS_SELL (requires other row Sponsor/Pivot)", () => {
    const sponsorRow = makeRow({
      id: "nc_sponsor",
      name: "2. Sales & Marketing Growth",
      qualitaPivot: "⭐ Sponsor / Pivot"
    });
    const targetRow = makeRow({
      id: "nc_target",
      name: "4. ESG & Filiera",
      systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)",
      ancoraggio: "Vuoto - Inesplorato",
      presidioAttuale: "Scoperto"
    });

    const accWithSponsor = makeAccount({ needCenters: [sponsorRow, targetRow] });
    const dWarm = computeRowDiagnosis(targetRow, accWithSponsor);
    expect(dWarm.code).toBe("WARM_CROSS_SELL");
    expect(dWarm.level).toBe("emerald");
    expect(dWarm.label).toBe("🌉 WARM INTRO");
    expect(dWarm.advice).toContain("2. Sales & Marketing Growth");

    const selfSponsor = makeRow({ ...targetRow, qualitaPivot: "⭐ Sponsor / Pivot" });
    const accNoOtherSponsor = makeAccount({ needCenters: [selfSponsor] });
    expect(computeRowDiagnosis(selfSponsor, accNoOtherSponsor).code).toBe("STANDARD");
  });

  it("Priority 4 GATEKEEPER (non-Proprietario + Solo L3 Bloccati, beats DISPLACEMENT)", () => {
    const acc = makeAccount();
    const rowCompBlocked = makeRow({
      presidioAttuale: "Competitor",
      ancoraggio: "Solo L3 - Bloccati dal contatto"
    });
    const d = computeRowDiagnosis(rowCompBlocked, acc);
    expect(d.code).toBe("GATEKEEPER");
    expect(d.level).toBe("warning");
    expect(d.label).toBe("⚠️ FALSO MURO L3");
  });

  it("Priority 5 DISPLACEMENT (Competitor not L3-blocked)", () => {
    const acc = makeAccount();
    const rowComp = makeRow({
      presidioAttuale: "Competitor",
      ancoraggio: "Vuoto - Inesplorato"
    });
    const d = computeRowDiagnosis(rowComp, acc);
    expect(d.code).toBe("DISPLACEMENT");
    expect(d.level).toBe("purple");
    expect(d.label).toBe("⚔️ ATTACCO COMPETITOR");
  });

  it("Priority 6 STANDARD fallback", () => {
    const acc = makeAccount();
    const rowStd = makeRow({
      presidioAttuale: "In-House / Excel",
      ancoraggio: "Vuoto - Inesplorato",
      systemTrigger: "⚪ Standard"
    });
    const d = computeRowDiagnosis(rowStd, acc);
    expect(d.code).toBe("STANDARD");
    expect(d.level).toBe("slate");
    expect(d.label).toBe("⚪ STANDARD");
  });

  it("generateStrategicAdvisorPoints evaluates all 5 conditions accurately", () => {
    const complexAcc = makeAccount({
      panierType: "Sleeping Giant",
      acvAttuale: 15000,
      potenzialeStimato: 150000,
      dataScadenzaContratto: "2026-11-30",
      clusterAteco: "Chimico-Farmaceutico",
      needCenters: [
        makeRow({ id: "c1", name: "1. Credit & Risk", presidioAttuale: "Proprietario - Base/Parziale", ancoraggio: "Solo L3 - Inesplorato sopra" }),
        makeRow({ id: "c2", name: "2. Sales & Marketing Growth", qualitaPivot: "⭐ Sponsor / Pivot" }),
        makeRow({ id: "c3", name: "3. Compliance & AML", presidioAttuale: "Competitor", ancoraggio: "Vuoto - Inesplorato" }),
        makeRow({ id: "c4", name: "4. ESG & Filiera", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", ancoraggio: "Vuoto - Inesplorato", presidioAttuale: "Scoperto" }),
        makeRow({ id: "c5", name: "5. Debt Collection & NPL" }),
        makeRow({ id: "c6", name: "6. Finanza Agevolata" })
      ]
    });

    const pts = generateStrategicAdvisorPoints(complexAcc);
    const types = pts.map((p) => p.type);
    expect(types).toContain("danger");
    expect(types).toContain("emerald");
    expect(types).toContain("success");
    expect(types).toContain("purple");
    expect(types).not.toContain("slate");

    const noSponsorAcc = makeAccount({
      panierType: "Top 10 Revenue",
      acvAttuale: 60000,
      potenzialeStimato: 100000,
      needCenters: [
        makeRow({ id: "n1", name: "1. Credit & Risk", presidioAttuale: "Proprietario - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
        makeRow({ id: "n2", name: "4. ESG & Filiera", systemTrigger: "🔥 ALTO POTENZIALE (Alert Radar)", presidioAttuale: "In-House / Excel", ancoraggio: "L2 Attivo (Decision Maker)" })
      ]
    });
    const pts3B = generateStrategicAdvisorPoints(noSponsorAcc);
    expect(pts3B).toHaveLength(1);
    expect(pts3B[0].type).toBe("warning");

    const regularAcc = makeAccount({
      panierType: "Top 10 Revenue",
      acvAttuale: 80000,
      potenzialeStimato: 100000
    });
    const pts5 = generateStrategicAdvisorPoints(regularAcc);
    expect(pts5).toHaveLength(1);
    expect(pts5[0].type).toBe("slate");
  });

  it("isMissingRefusalDetail triggers only on Vuoto - Rifiuto Diretto without barrieraLeva", () => {
    expect(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "" }))).toBe(true);
    expect(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "   " }))).toBe(true);
    expect(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: null }))).toBe(true);
    expect(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "CFO contrario" }))).toBe(false);
    expect(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Inesplorato", barrieraLeva: "" }))).toBe(false);
  });
});

// ============================================================================
// 3. SCHEMA VALIDATION OF 8 DEMO ACCOUNTS & 6 BATTLECARDS
// ============================================================================
describe("SSOT Schema Conformity", () => {
  it("all 8 DEMO_ACCOUNTS and 6 BATTLECARDS conform to shared_state/schemas/account_schema.json", () => {
    const defs = accountSchema.$defs;

    expect(DEMO_ACCOUNTS.length).toBe(8);

    const accReq = defs.Account.required;
    const accProps = new Set(Object.keys(defs.Account.properties));
    const ncReq = defs.NeedCenter.required;
    const ncProps = new Set(Object.keys(defs.NeedCenter.properties));

    const idRegex = new RegExp(defs.Account.properties.id.pattern);
    const pivaRegex = new RegExp(defs.Account.properties.piva.pattern);
    const dateRegex = new RegExp(defs.Account.properties.dataScadenzaContratto.pattern);
    const actionDateRegex = new RegExp(defs.NeedCenter.properties.dataScadenzaAzione.pattern);

    for (const acc of DEMO_ACCOUNTS) {
      for (const req of accReq) {
        expect(req in acc).toBe(true);
      }
      for (const key of Object.keys(acc)) {
        expect(accProps.has(key)).toBe(true);
      }

      expect(acc.id).toMatch(idRegex);
      expect(typeof acc.accountName).toBe("string");
      expect(acc.accountName.length).toBeGreaterThanOrEqual(1);
      expect(acc.piva).toMatch(pivaRegex);
      expect(defs.KamOwner.enum).toContain(acc.kamOwner);
      expect(defs.ClusterAteco.enum).toContain(acc.clusterAteco);
      expect(defs.PanierType.enum).toContain(acc.panierType);
      expect(typeof acc.fatturatoNum).toBe("number");
      expect(acc.fatturatoNum).toBeGreaterThanOrEqual(0);
      expect(typeof acc.acvAttuale).toBe("number");
      expect(acc.acvAttuale).toBeGreaterThanOrEqual(0);
      expect(typeof acc.potenzialeStimato).toBe("number");
      expect(acc.potenzialeStimato).toBeGreaterThan(0);
      expect(acc.dataScadenzaContratto).toMatch(dateRegex);
      expect(Number.isInteger(acc.dipendenti)).toBe(true);
      expect(acc.dipendenti).toBeGreaterThanOrEqual(0);

      expect(acc.needCenters.length).toBe(6);
      acc.needCenters.forEach((nc, idx) => {
        for (const req of ncReq) {
          expect(req in nc).toBe(true);
        }
        for (const key of Object.keys(nc)) {
          expect(ncProps.has(key)).toBe(true);
        }
        expect(nc.name).toBe(defs.NeedCenterName.enum[idx]);
        expect(defs.SystemTrigger.enum).toContain(nc.systemTrigger);
        expect(defs.Ancoraggio.enum).toContain(nc.ancoraggio);
        expect(defs.QualitaPivot.enum).toContain(nc.qualitaPivot);
        expect(defs.StatoNeed.enum).toContain(nc.statoNeed);
        expect(defs.PresidioAttuale.enum).toContain(nc.presidioAttuale);
        expect(defs.TipoMossa.enum).toContain(nc.tipoMossa);
        expect(nc.dataScadenzaAzione).toMatch(actionDateRegex);
        expect(typeof nc.completata).toBe("boolean");
      });
    }

    expect(Object.keys(BATTLECARDS).length).toBe(6);
    for (const cluster of defs.ClusterAteco.enum) {
      const bc = (BATTLECARDS as Record<string, any>)[cluster];
      expect(bc).toBeDefined();
      for (const req of defs.Battlecard.required) {
        expect(typeof bc[req]).toBe("string");
        expect(bc[req].length).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

// ============================================================================
// 4. STORE (createNewAccountObject, filterAccounts, validateImportedAccounts)
// ============================================================================
describe("Store Engine", () => {
  it("createNewAccountObject, filterAccounts, and validateImportedAccounts follow SSOT defaults", () => {
    const newAcc = createNewAccountObject(
      {
        accountName: "Nuova Azienda Srl",
        piva: "IT99999999999",
        kamOwner: "Laura Bianchi",
        clusterAteco: "Servizi & Tech B2B",
        panierType: "Sleeping Giant",
        acvAttuale: 10000,
        potenzialeStimato: 90000
      },
      1700000000000
    );
    expect(newAcc.id).toBe("acc_1700000000000");
    expect(newAcc.fatturatoAzienda).toBe("50M €");
    expect(newAcc.dataScadenzaContratto).toBe("2027-01-31");
    expect(newAcc.dipendenti).toBe(150);
    expect(newAcc.citta).toBe("Milano (MI)");
    expect(newAcc.needCenters.length).toBe(6);
    expect(newAcc.needCenters[0].presidioAttuale).toBe("Proprietario - Base/Parziale");
    expect(newAcc.needCenters[0].ancoraggio).toBe("Solo L3 - Inesplorato sopra");
    expect(newAcc.needCenters[3].systemTrigger).toBe("🔥 ALTO POTENZIALE (Alert Radar)");

    const filtered = filterAccounts(DEMO_ACCOUNTS, { search: "rossi", kam: "ALL", panier: "ALL", cluster: "ALL" });
    expect(filtered.length).toBeGreaterThanOrEqual(1);

    expect(validateImportedAccounts(DEMO_ACCOUNTS).valid).toBe(true);
    expect(validateImportedAccounts({ accounts: DEMO_ACCOUNTS }).valid).toBe(true);
    expect(validateImportedAccounts([]).valid).toBe(false);
    expect(validateImportedAccounts({ accounts: [{ id: "x", accountName: "y", needCenters: [] }] }).valid).toBe(false);
    expect(validateImportedAccounts(null).valid).toBe(false);
  });
});

// ============================================================================
// 5. SALESIA AI ENGINE
// ============================================================================
describe("Salesia AI Engine", () => {
  it("classifySalesiaIntent distinguishes verbatim field notes from chat Q&A", () => {
    expect(classifySalesiaIntent("Quali account sono a rischio churn?", DEMO_ACCOUNTS)).toBe("chat");
    expect(
      classifySalesiaIntent(
        "Ho parlato con il CFO di Rossi Meccanica su ESG & Filiera: urgenza CSRD, attualmente usano Excel.",
        DEMO_ACCOUNTS
      )
    ).toBe("verbatim");
  });

  it("extractSalesiaUpdate & applySalesiaPatch extract and merge fields accurately", () => {
    const cloned = JSON.parse(JSON.stringify(DEMO_ACCOUNTS));
    const msg =
      "Call con il CFO di Rossi Meccanica per ESG & Filiera: urgenza CSRD, usano In-House / Excel, è disponibile come sponsor.";
    const ext = extractSalesiaUpdate(msg, cloned);

    expect(ext.detected_is_verbatim).toBe(true);
    expect(ext.account_id).toBe("acc_1");
    expect(ext.need_center_name).toBe("4. ESG & Filiera");
    expect(ext.ancoraggio).toBe("L1 Attivo (C-Level)");
    expect(ext.presidioAttuale).toBe("In-House / Excel");
    expect(ext.statoNeed).toBe("1. Progetto Aperto / Urgenza");
    expect(ext.confidence).toBeGreaterThanOrEqual(0.8);

    const res = applySalesiaPatch(cloned, ext);
    expect(res.updated).toBe(true);
    expect(res.needCenter.ancoraggio).toBe("L1 Attivo (C-Level)");
    expect(res.needCenter.presidioAttuale).toBe("In-House / Excel");
  });

  it("Verdi Gioiello SpA new account candidate, Collection & L2 extraction (no fallback to accounts[0])", () => {
    const msg =
      "Ho parlato con il Direttore vendite di Verdi Gioiello SpA su Collection: urgenza per problemi di cashflow, proposto demo e benchmark 2026-12-30.";
    const ext = extractSalesiaUpdate(msg, DEMO_ACCOUNTS, "acc_1");

    expect(ext.detected_is_verbatim).toBe(true);
    expect(ext.account_id).toBeNull();
    expect(ext.isNewAccountCandidate).toBe(true);
    expect(ext.proposedAccountName).toBe("Verdi Gioiello SpA");
    expect(ext.need_center_name).toBe("5. Debt Collection & NPL");
    expect(ext.ancoraggio).toBe("L2 Attivo (Decision Maker)");
    expect(ext.statoNeed).toBe("1. Progetto Aperto / Urgenza");
    expect(ext.dataScadenzaAzione).toBe("2026-12-30");
    expect((ext.prossimaAzione || "").toLowerCase()).toContain("proposto demo e benchmark");
  });

  it("generateSalesiaChatReply answers churn, sponsor, priorities, brief, and competitor queries", () => {
    const churnReply = generateSalesiaChatReply("Quali account hanno rischio churn?", DEMO_ACCOUNTS, BATTLECARDS);
    expect(churnReply).toContain("CHURN_RISK");

    const sponsorReply = generateSalesiaChatReply("Chi ha uno sponsor attivo?", DEMO_ACCOUNTS, BATTLECARDS);
    expect(sponsorReply).toContain("Sponsor / Pivot");

    const priorityReply = generateSalesiaChatReply("Chi devo chiamare oggi? Quali sono le priorità?", DEMO_ACCOUNTS, BATTLECARDS);
    expect(priorityReply.length).toBeGreaterThan(50);
    expect(priorityReply).not.toContain("Puoi chiedermi dei rischi churn");

    const briefReply = generateSalesiaChatReply("Fammi un brief su Rossi Meccanica", DEMO_ACCOUNTS, BATTLECARDS);
    expect(briefReply).toContain("Rossi Meccanica SpA");

    const compReply = generateSalesiaChatReply("Dove abbiamo competitor in portafoglio?", DEMO_ACCOUNTS, BATTLECARDS);
    expect(compReply.toLowerCase()).toContain("competitor");
  });

  it("processSalesiaMessage async falls back silently to local deterministic engine", async () => {
    const verbatimMsg = "Call con il CFO di Rossi Meccanica per ESG & Filiera: urgenza CSRD, usano Excel.";
    const res = await processSalesiaMessage(verbatimMsg, DEMO_ACCOUNTS, null, BATTLECARDS);
    expect(res.intent).toBe("verbatim");
    expect(res.extraction.account_id).toBe("acc_1");
    expect(res.extraction.need_center_name).toBe("4. ESG & Filiera");
  });
});

// ============================================================================
// 6. SUPABASE MAPPERS
// ============================================================================
describe("Supabase Mappers", () => {
  it("camelCase <-> snake_case round-trips align with Postgres schema", () => {
    expect(SUPABASE_CONFIG.anonJwt.split(".").length).toBe(3);
    expect(SUPABASE_CONFIG.anonJwt).not.toBe(SUPABASE_CONFIG.publishableKey);

    const acc = DEMO_ACCOUNTS[0];
    const accWithBi = {
      ...acc,
      businessInfo: { cgsScore: 78, atecoDesc: "Manifattura" }
    };
    const dbAcc = mapAccountToDb(accWithBi);
    expect(dbAcc.acv_cerved_attuale).toBe(acc.acvAttuale);
    expect(dbAcc.potenziale_stimato_cerved).toBe(acc.potenzialeStimato);
    expect(dbAcc.business_info).toEqual(accWithBi.businessInfo);
    const dbNcs = acc.needCenters.map((nc, idx) => mapNeedCenterToDb(nc, acc.id, idx));

    expect(dbNcs.map((n) => n.position)).toEqual([1, 2, 3, 4, 5, 6]);
    const emptyDateNc = mapNeedCenterToDb({ ...acc.needCenters[0], dataScadenzaAzione: "" }, acc.id, 0);
    expect(emptyDateNc.data_scadenza_azione).toBeNull();

    const roundTripAcc = mapDbToAccount(dbAcc, [...dbNcs].reverse());
    expect(roundTripAcc.id).toBe(acc.id);
    expect(roundTripAcc.accountName).toBe(acc.accountName);
    expect(roundTripAcc.acvAttuale).toBe(acc.acvAttuale);
    expect(roundTripAcc.potenzialeStimato).toBe(acc.potenzialeStimato);
    expect(roundTripAcc.businessInfo).toEqual(accWithBi.businessInfo);
    expect(roundTripAcc.needCenters.length).toBe(6);
    expect(roundTripAcc.needCenters.map((n) => n.name)).toEqual(acc.needCenters.map((n) => n.name));

    const ncRt = mapDbToNeedCenter(dbNcs[0]);
    expect(ncRt.id).toBe(acc.needCenters[0].id);
    expect(ncRt.position).toBe(1);

    const snap = createSnapshotObject(DEMO_ACCOUNTS, computeDashboardKPIs(DEMO_ACCOUNTS), 1700000000000);
    const dbSnap = mapSnapshotToDb(snap);
    expect("id" in dbSnap).toBe(false);
    expect(dbSnap.snapshot_date).toBe(snap.dateISO);
    const rtSnap = mapDbToSnapshot({ ...dbSnap, id: 42 });
    expect(rtSnap.id).toBe("42");
    expect(rtSnap.dateISO).toBe(snap.dateISO);
    expect(rtSnap.totalACV).toBe(snap.totalACV);

    const dbInter = mapSalesiaInteractionToDb({
      kam_name: "Marco Rossi",
      verbatim_text: "Test verbatim",
      detected_is_verbatim: true,
      account_id: "acc_1",
      need_center_id: "acc_1_nc_4",
      encoded_patch: { ancoraggio: "L1 Attivo (C-Level)" },
      confidence: 0.9,
      applied: true,
      assistant_reply: "Ok"
    });
    expect("id" in dbInter).toBe(false);
    expect(dbInter.verbatim_text).toBe("Test verbatim");
    expect(dbInter.detected_is_verbatim).toBe(true);
    expect(dbInter.applied).toBe(true);
  });
});

// ============================================================================
// 7. SEC-01 EMPTY BUNDLE, AUTH GATE, SUPABASE PAGINATION & SALESIA SUBSET
// ============================================================================
describe("SEC-01 Bundle Removal, Admin Auth & Supabase Pagination", () => {
  it("SEC-01: realWatchlist exports empty arrays/maps with zero real data in bundle", () => {
    expect(REAL_WATCHLIST_ACCOUNTS).toEqual([]);
    expect(BUSINESS_INFO_BY_ID).toEqual({});
    expect(SYNTHETIC_1428_ACCOUNTS.length).toBe(1428);
  });

  it("saveAccounts strips businessInfo and loadAccounts reloads without crashing", () => {
    const sample = SYNTHETIC_1428_ACCOUNTS.slice(0, 3);
    const storeMap = new Map<string, string>();
    const origLS = (globalThis as any).localStorage;
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };

    try {
      saveAccounts(sample);
      const rawSaved = Array.from(storeMap.values())[0];
      expect(rawSaved).toBeTruthy();
      const parsedSaved = JSON.parse(rawSaved);
      expect(parsedSaved[0].businessInfo).toBeUndefined();

      const reloaded = loadAccounts([]);
      expect(reloaded.length).toBe(3);
      expect(reloaded[0].id).toBe(sample[0].id);
    } finally {
      (globalThis as any).localStorage = origLS;
    }

    const enriched = enrichAccountsWithBusinessInfo([sample[0]]);
    expect(enriched[0].businessInfo).toEqual(sample[0].businessInfo);
  });

  it("Admin-only Auth: signInWithPassword rejects non-admin, accepts admin, and signOut clears storage", async () => {
    const origFetch = globalThis.fetch;
    const origLS = (globalThis as any).localStorage;
    const storeMap = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };

    try {
      // Unauthenticated fetchAllAccountsFromSupabase must fail with auth_required
      const unauthRes = await fetchAllAccountsFromSupabase();
      expect(unauthRes.ok).toBe(false);
      expect(unauthRes.error).toBe("auth_required");

      // Non-admin user rejected
      globalThis.fetch = (async () => ({
        ok: true,
        json: async () => ({
          access_token: "tok_user",
          refresh_token: "ref_user",
          expires_in: 3600,
          user: { id: "u1", email: "user@test.it", app_metadata: { role: "viewer" } }
        })
      })) as any;

      const nonAdminRes = await signInWithPassword("user@test.it", "secret");
      expect(nonAdminRes.ok).toBe(false);
      expect(nonAdminRes.error).toBe("Accesso riservato al ruolo Admin");
      expect(getStoredAuthSession()).toBeNull();

      // Admin user accepted
      globalThis.fetch = (async () => ({
        ok: true,
        json: async () => ({
          access_token: "tok_admin",
          refresh_token: "ref_admin",
          expires_in: 3600,
          user: { id: "a1", email: "admin@test.it", app_metadata: { role: "admin" } }
        })
      })) as any;

      const adminRes = await signInWithPassword("admin@test.it", "secret");
      expect(adminRes.ok).toBe(true);
      expect(adminRes.session?.access_token).toBe("tok_admin");
      expect(getStoredAuthSession()?.user?.email).toBe("admin@test.it");
      expect(await getValidAccessToken()).toBe("tok_admin");

      // Seed sensitive localStorage keys then signOut
      storeMap.set("radar_intelligence_accounts_v2", "[]");
      storeMap.set("radar_intelligence_snapshots_v1", "[]");
      storeMap.set("radar_support_tickets_v1", "[]");
      storeMap.set("radar_salesia_feedback_v1", "{}");

      await signOut();
      expect(storeMap.has(AUTH_SESSION_STORAGE_KEY)).toBe(false);
      expect(storeMap.has("radar_intelligence_accounts_v2")).toBe(false);
      expect(storeMap.has("radar_intelligence_snapshots_v1")).toBe(false);
      expect(storeMap.has("radar_support_tickets_v1")).toBe(false);
      expect(storeMap.has("radar_salesia_feedback_v1")).toBe(false);
    } finally {
      globalThis.fetch = origFetch;
      (globalThis as any).localStorage = origLS;
    }
  });

  it("fetchAllAccountsFromSupabase paginates beyond 1,000 rows for accounts and need_centers", async () => {
    const origFetch = globalThis.fetch;
    const origLS = (globalThis as any).localStorage;
    const storeMap = new Map<string, string>();
    storeMap.set(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        access_token: "valid_admin_jwt",
        refresh_token: "ref_tok",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "admin_1", email: "admin@test.it", app_metadata: { role: "admin" } }
      })
    );
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };

    const requestedUrls: string[] = [];

    const fakeAccountsPage1 = Array.from({ length: 1000 }, (_, i) => ({
      id: `wl_${i}`,
      account_name: `Company ${i}`,
      piva: "IT00000000000",
      kam_owner: "Marco Rossi",
      cluster_ateco: "Servizi & Tech B2B",
      panier_type: "Altro",
      fatturato_azienda: "10M €",
      fatturato_num: 10000000,
      acv_attuale: 0,
      potenziale_stimato: 15000,
      data_scadenza_contratto: "2027-12-31"
    }));
    const fakeAccountsPage2 = Array.from({ length: 428 }, (_, i) => ({
      id: `wl_${1000 + i}`,
      account_name: `Company ${1000 + i}`,
      piva: "IT00000000000",
      kam_owner: "Marco Rossi",
      cluster_ateco: "Servizi & Tech B2B",
      panier_type: "Altro",
      fatturato_azienda: "10M €",
      fatturato_num: 10000000,
      acv_attuale: 0,
      potenziale_stimato: 15000,
      data_scadenza_contratto: "2027-12-31"
    }));

    const makeNcRow = (accId: string, pos: number) => ({
      id: `${accId}_nc_${pos}`,
      account_id: accId,
      position: pos,
      name: NEED_CENTER_NAMES[pos - 1],
      system_trigger: "⚪ Standard",
      system_trigger_reason: "",
      ancoraggio: "Vuoto - Inesplorato",
      qualita_pivot: "N/A",
      stato_need: "4. Ignoto",
      pain_specifico: "",
      presidio_attuale: "Scoperto",
      barriera_leva: "",
      tipo_mossa: "⏸️ In Pausa / Non prioritario",
      prossima_azione: "",
      data_scadenza_azione: null,
      completata: false
    });

    const allNcRows: any[] = [];
    for (let i = 0; i < 1428; i++) {
      allNcRows.push(makeNcRow(`wl_${i}`, 1));
    }

    globalThis.fetch = (async (url: string) => {
      requestedUrls.push(url);
      const u = new URL(url);
      const limit = Number(u.searchParams.get("limit") || "1000");
      const offset = Number(u.searchParams.get("offset") || "0");
      let payload: any[] = [];
      if (url.includes("/accounts?")) {
        payload = offset === 0 ? fakeAccountsPage1 : fakeAccountsPage2;
      } else if (url.includes("/need_centers?")) {
        payload = allNcRows.slice(offset, offset + limit);
      }
      return {
        ok: true,
        text: async () => JSON.stringify(payload)
      } as any;
    }) as any;

    try {
      const res = await fetchAllAccountsFromSupabase();
      expect(res.ok).toBe(true);
      expect(res.data?.length).toBe(1428);
      expect(res.data?.[1427].needCenters.length).toBe(1);
      expect(requestedUrls.some((u) => u.includes("accounts?") && u.includes("offset=1000"))).toBe(true);
      expect(requestedUrls.some((u) => u.includes("need_centers?") && u.includes("offset=1000"))).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
      (globalThis as any).localStorage = origLS;
    }
  });

  it("selectSmartAccountsForLlm caps at <= 20 accounts and prioritizes selected + mentioned + top ACV", () => {
    const selected = SYNTHETIC_1428_ACCOUNTS[500];
    const mentioned = SYNTHETIC_1428_ACCOUNTS[10];
    const subset = selectSmartAccountsForLlm(
      SYNTHETIC_1428_ACCOUNTS,
      `Fammi un brief su ${mentioned.accountName}`,
      selected.id
    );
    expect(subset.length).toBeLessThanOrEqual(20);
    expect(subset.some((a) => a.id === selected.id)).toBe(true);
    expect(subset.some((a) => a.id === mentioned.id)).toBe(true);
  });
});

// ============================================================================
// 7. SIMILARITY & ARCHETYPE ENGINE (shared_state/rules/similarity_engine.md)
// ============================================================================
describe("Similarity & Archetype Engine", () => {
  it("classifyArchetype assigns all 6 canonical archetypes in strict priority order", () => {
    const refDate = "2026-06-01";

    // 1. GIANT_UNDER_SIEGE
    const giantUnderSiege = makeAccount({
      id: "arch_1",
      acvAttuale: 65000,
      potenzialeStimato: 120000,
      fatturatoNum: 150000000,
      panierType: "Top 10 Revenue",
      dataScadenzaContratto: "2026-09-01",
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `g_${idx}`,
          name,
          ancoraggio: "Solo L3 - Bloccati dal contatto",
          presidioAttuale: idx === 0 ? "Proprietario - Avanzato" : "Scoperto"
        })
      )
    });
    const r1 = classifyArchetype(giantUnderSiege, refDate);
    expect(r1.id).toBe("GIANT_UNDER_SIEGE");
    expect(r1.badgeColor).toBe("danger");
    expect(r1.confidence).toBeGreaterThanOrEqual(0.8);
    expect(r1.strategySummary.length).toBeGreaterThan(10);

    // 2. DISTRESSED_CREDIT_TARGET
    const distressed = makeAccount({
      id: "arch_2",
      acvAttuale: 20000,
      potenzialeStimato: 80000,
      fatturatoNum: 40000000,
      panierType: "Altro",
      businessInfo: {
        cgsScore: 38,
        dscr: 0.95,
        pfnEbitda: 5.2,
        eventiNegativi: "Protesto registrato Q1"
      }
    });
    const r2 = classifyArchetype(distressed, refDate);
    expect(r2.id).toBe("DISTRESSED_CREDIT_TARGET");
    expect(r2.badgeColor).toBe("warning");
    expect(r2.confidence).toBe(0.95);

    // 3. COMPETITOR_ENTRENCHED
    const compEntrenched = makeAccount({
      id: "arch_3",
      acvAttuale: 15000,
      potenzialeStimato: 100000,
      fatturatoNum: 50000000,
      panierType: "Altro",
      businessInfo: { cgsScore: 72 },
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `c_${idx}`,
          name,
          presidioAttuale: idx < 2 ? "Competitor" : "Scoperto",
          ancoraggio: "Vuoto - Inesplorato",
          qualitaPivot: idx === 0 ? "Ostile / Sponsor Competitor" : "N/A"
        })
      )
    });
    const r3 = classifyArchetype(compEntrenched, refDate);
    expect(r3.id).toBe("COMPETITOR_ENTRENCHED");
    expect(r3.badgeColor).toBe("purple");
    expect(r3.confidence).toBe(0.9);

    // 4. SLEEPING_GIANT_EXPORT
    const sleepingExport = makeAccount({
      id: "arch_4",
      acvAttuale: 10000,
      potenzialeStimato: 150000,
      fatturatoNum: 120000000,
      panierType: "Sleeping Giant",
      clusterAteco: "Manifattura Export",
      businessInfo: { cgsScore: 78, mercatiEsteri: 6 }
    });
    const r4 = classifyArchetype(sleepingExport, refDate);
    expect(r4.id).toBe("SLEEPING_GIANT_EXPORT");
    expect(r4.badgeColor).toBe("emerald");

    // 5. HIGH_GROWTH_INNOVATOR
    const innovator = makeAccount({
      id: "arch_5",
      acvAttuale: 40000,
      potenzialeStimato: 80000,
      fatturatoNum: 45000000,
      panierType: "Altro",
      clusterAteco: "Servizi & Tech B2B",
      businessInfo: {
        cgsScore: 82,
        trendFatturato: 14.5,
        innovationScore: 78,
        esgpScore: 72,
        numCertificazioni: 3
      }
    });
    const r5 = classifyArchetype(innovator, refDate);
    expect(r5.id).toBe("HIGH_GROWTH_INNOVATOR");
    expect(r5.badgeColor).toBe("info");
    expect(r5.confidence).toBe(0.9);

    // 6. GREENFIELD_COMFORT_ZONE (explicit & pure fallback)
    const greenfield = makeAccount({
      id: "arch_6",
      acvAttuale: 10000,
      potenzialeStimato: 100000,
      fatturatoNum: 30000000,
      panierType: "Altro",
      clusterAteco: "Servizi & Tech B2B",
      businessInfo: { cgsScore: 68, trendFatturato: 2 },
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `gf_${idx}`,
          name,
          ancoraggio: "Vuoto - Inesplorato",
          presidioAttuale: "In-House / Excel"
        })
      )
    });
    const r6 = classifyArchetype(greenfield, refDate);
    expect(r6.id).toBe("GREENFIELD_COMFORT_ZONE");
    expect(r6.badgeColor).toBe("slate");
    expect(r6.confidence).toBe(0.78);

    const pureFallback = makeAccount({
      id: "arch_6_fb",
      acvAttuale: 45000,
      potenzialeStimato: 90000,
      fatturatoNum: 30000000,
      panierType: "Altro",
      clusterAteco: "Servizi & Tech B2B",
      businessInfo: null
    });
    const r6Fallback = classifyArchetype(pureFallback, refDate);
    expect(r6Fallback.id).toBe("GREENFIELD_COMFORT_ZONE");
    expect(r6Fallback.confidence).toBe(0.65);
  });

  it("computePairSimilarity applies Success Story bonus (+10%) and generates winningPlaybook", () => {
    const source = makeAccount({
      id: "src_1",
      accountName: "Source SpA",
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `s_${idx}`,
          name,
          ancoraggio: "Solo L3 - Bloccati dal contatto",
          presidioAttuale: "Scoperto",
          qualitaPivot: "N/A"
        })
      )
    });
    const targetSuccess = makeAccount({
      id: "tgt_success",
      accountName: "Target Winner SpA",
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `t_${idx}`,
          name,
          ancoraggio: idx === 0 ? "L1 Attivo (C-Level)" : "L2 Attivo (Decision Maker)",
          presidioAttuale: "Proprietario - Avanzato",
          qualitaPivot: idx === 0 ? "⭐ Sponsor / Pivot" : "Neutrale / Ricettivo",
          barrieraLeva: "Integrazione ERP automatizzata",
          prossimaAzione: "Presentare ROI Credit & Risk al CFO"
        })
      )
    });
    const targetNoSuccess = makeAccount({
      id: "tgt_nosuccess",
      accountName: "Target Standard SpA",
      needCenters: NEED_CENTER_NAMES.map((name, idx) =>
        makeRow({
          id: `tn_${idx}`,
          name,
          ancoraggio: "Solo L3 - Inesplorato sopra",
          presidioAttuale: "Scoperto",
          qualitaPivot: "Neutrale / Ricettivo"
        })
      )
    });

    const stats = buildPortfolioScalingStats([source, targetSuccess, targetNoSuccess]);
    const pSrc = extractAccountProfile(source, stats);
    const pWin = extractAccountProfile(targetSuccess, stats);
    const pStd = extractAccountProfile(targetNoSuccess, stats);

    const mWin = computePairSimilarity(pSrc, pWin);
    const mStd = computePairSimilarity(pSrc, pStd);

    expect(mWin.isSuccessModel).toBe(true);
    expect(mWin.winningPlaybook).toBeTruthy();
    expect(mWin.winningPlaybook).toContain("Target Winner SpA");
    expect(mWin.drivers.length).toBeGreaterThanOrEqual(1);
    expect(mWin.drivers.length).toBeLessThanOrEqual(3);

    expect(mStd.isSuccessModel).toBe(false);
    expect(mStd.winningPlaybook).toBeNull();
  });

  it("findSimilarAccounts runs 1xN on 1,428 synthetic accounts in < 50ms with full explainability", () => {
    expect(SYNTHETIC_1428_ACCOUNTS.length).toBe(1428);

    const source = SYNTHETIC_1428_ACCOUNTS[0];
    // Warm up portfolio index once, then measure live delta 1xN latency
    findSimilarAccounts(SYNTHETIC_1428_ACCOUNTS[1], SYNTHETIC_1428_ACCOUNTS, 5);

    const t0 = performance.now();
    const bundle = findSimilarAccounts(source, SYNTHETIC_1428_ACCOUNTS, 5);
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(50);
    expect(bundle.archetype).toBeDefined();
    expect(bundle.archetype.id).toBeTruthy();
    expect(bundle.matches.length).toBe(5);

    for (const match of bundle.matches) {
      expect(match.targetAccountId).not.toBe(source.id);
      expect(match.similarityPct).toBeGreaterThanOrEqual(0);
      expect(match.similarityPct).toBeLessThanOrEqual(100);
      expect(match.drivers.length).toBeGreaterThanOrEqual(1);
      expect(match.drivers.length).toBeLessThanOrEqual(3);
      expect(match.topDrivers.length).toBeGreaterThanOrEqual(1);
      if (match.isSuccessModel) {
        expect(typeof match.winningPlaybook).toBe("string");
        expect((match.winningPlaybook || "").length).toBeGreaterThan(0);
      } else {
        expect(match.winningPlaybook).toBeNull();
      }
    }
  });
});

// ============================================================================
// 8. SUPPORT TICKET MANAGEMENT & SALESIA ANALYTICS
// ============================================================================
describe("Support Ticket Management & Salesia Analytics", () => {
  it("detectSupportIntent classifies bug/enhancement requests and avoids false positives on B2B verbatim/chat", () => {
    expect(detectSupportIntent("Non riesco a ricercare per partita iva nella barra in alto")).toBe(true);
    expect(detectSupportIntent("Segnalo un bug: il filtro su mobile non funziona")).toBe(true);
    expect(detectSupportIntent("Vorrei esportare la lista opportunità in Excel")).toBe(true);
    expect(detectSupportIntent("Evolutiva: aggiungere filtro per provincia")).toBe(true);

    // Non-support messages
    expect(detectSupportIntent("Quali account sono a rischio churn?")).toBe(false);
    expect(
      detectSupportIntent("Ho parlato con Rossi SpA, hanno problemi di cash flow e usano Cribis")
    ).toBe(false);
    expect(classifySalesiaIntent("Non riesco a salvare la nota, errore")).toBe("support");
  });

  it("extractSupportTicket extracts type, severity, area, title, and topicTags", () => {
    const bugTicket = extractSupportTicket("Non riesco a ricercare per partita iva nella search");
    expect(bugTicket.type).toBe("bug");
    expect(bugTicket.severity).toBe("high");
    expect(bugTicket.area).toBe("search");
    expect(bugTicket.title).toContain("Non riesco a ricercare");
    expect(bugTicket.topicTags).toContain("bug");
    expect(bugTicket.topicTags).toContain("search");

    const enhTicket = extractSupportTicket("Vorrei esportare i KPI dalla dashboard radar");
    expect(enhTicket.type).toBe("enhancement");
    expect(enhTicket.area).toBe("data_sync");
    expect(enhTicket.topicTags).toContain("enhancement");
  });

  it("transitionTicketStatus enforces TICKET_TRANSITIONS state machine and appends events", () => {
    expect(TICKET_TRANSITIONS.open).toContain("triaged");
    expect(TICKET_TRANSITIONS.resolved).toEqual([]);
    expect(TICKET_TRANSITIONS.wont_fix).toEqual([]);

    const baseTicket = {
      id: "tkt_1",
      ticketCode: "TKT-000001",
      type: "bug" as const,
      severity: "high" as const,
      area: "search" as const,
      title: "Ricerca P.IVA non funziona",
      description: "Non riesco a cercare per partita iva",
      sourceMessage: "Non riesco a cercare per partita iva",
      status: "open" as const,
      l2Feedback: null,
      resolutionAction: null,
      createdBy: "KAM",
      createdAt: "2026-12-05T10:00:00Z",
      updatedAt: "2026-12-05T10:00:00Z",
      events: []
    };

    const r1 = transitionTicketStatus(baseTicket, "triaged", "L2_support", "Preso in carico");
    expect(r1.ticket.status).toBe("triaged");
    expect(r1.ticket.events?.length).toBe(1);
    expect(r1.event.fromStatus).toBe("open");
    expect(r1.event.toStatus).toBe("triaged");

    const r2 = transitionTicketStatus(
      r1.ticket,
      "in_progress",
      "dev_team",
      "Fix in sviluppo"
    );
    expect(r2.ticket.status).toBe("in_progress");

    const r3 = transitionTicketStatus(
      r2.ticket,
      "resolved",
      "dev_team",
      "Rilasciato in prod",
      "Verificato su P.IVA 11 cifre",
      "Aggiunto campo piva al filtro Header"
    );
    expect(r3.ticket.status).toBe("resolved");
    expect(r3.ticket.l2Feedback).toBe("Verificato su P.IVA 11 cifre");
    expect(r3.ticket.resolutionAction).toBe("Aggiunto campo piva al filtro Header");
    expect(r3.ticket.events?.length).toBe(3);

    // Invalid transitions throw
    expect(() =>
      transitionTicketStatus(r3.ticket, "open", "KAM", "Riapertura non consentita")
    ).toThrow(/Invalid ticket status transition/);
  });

  it("processSalesiaMessage handles support intent offline with telemetry and mapSalesiaInteractionToDb preserves _telemetry", async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as any;

    try {
      const res: any = await processSalesiaMessage(
        "Non riesco a cercare per partita iva",
        [],
        null
      );
      expect(res.intent).toBe("support");
      expect(res.fallbackUsed).toBe(true);
      expect(res.ticketDraft).toBeDefined();
      expect(res.ticketDraft.type).toBe("bug");
      expect(res.telemetry.intent_type).toBe("support");
      expect(res.telemetry.response_time_ms).toBeGreaterThanOrEqual(1);
    } finally {
      globalThis.fetch = origFetch;
    }

    const dbPayload = mapSalesiaInteractionToDb({
      verbatim_text: "Non riesco a cercare",
      intent_type: "support",
      topic_tags: ["bug", "search"],
      response_time_ms: 42,
      model_used: "local",
      encoded_patch: { ticket_code: "TKT-123456" }
    });
    expect(dbPayload.encoded_patch._telemetry).toEqual({
      intent_type: "support",
      topic_tags: ["bug", "search"],
      response_time_ms: 42,
      model_used: "local"
    });
  });

  it("fetchSupportTickets, upsertSupportTicket, insertTicketEvent, updateSalesiaInteractionFeedback fall back transparently to localStorage", async () => {
    const storeMap = new Map<string, string>();
    const origLS = (globalThis as any).localStorage;
    const origFetch = globalThis.fetch;
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      }
    };
    globalThis.fetch = (async () => ({
      ok: false,
      status: 404,
      text: async () => "Not Found"
    })) as any;

    try {
      const ticket = {
        id: "tkt_ls_1",
        ticketCode: "TKT-999001",
        type: "enhancement" as const,
        severity: "medium" as const,
        area: "radar" as const,
        title: "Vorrei filtro per cluster",
        description: "Vorrei filtro per cluster nella vista Radar",
        sourceMessage: "Vorrei filtro per cluster",
        status: "open" as const,
        createdBy: "KAM",
        createdAt: "2026-12-05T12:00:00Z",
        updatedAt: "2026-12-05T12:00:00Z",
        events: []
      };

      const upRes = await upsertSupportTicket(ticket);
      expect(upRes.ok).toBe(true);
      expect(upRes.source).toBe("localStorage");

      const evRes = await insertTicketEvent({
        id: "evt_ls_1",
        ticketId: "tkt_ls_1",
        fromStatus: null,
        toStatus: "open",
        actor: "salesia_ai",
        note: "Creato",
        createdAt: "2026-12-05T12:00:00Z"
      });
      expect(evRes.ok).toBe(true);

      const listRes = await fetchSupportTickets();
      expect(listRes.ok).toBe(true);
      expect(listRes.source).toBe("localStorage");
      expect(listRes.data.length).toBe(1);
      expect(listRes.data[0].events?.length).toBe(1);

      const fbRes = await updateSalesiaInteractionFeedback("msg_1", 1);
      expect(fbRes.ok).toBe(true);
      expect(fbRes.source).toBe("localStorage");
      expect(fbRes.data.rating).toBe(1);
    } finally {
      (globalThis as any).localStorage = origLS;
      globalThis.fetch = origFetch;
    }
  });

  it("TKT-244258: meta-question 'Come mai non hai generato un'evolutiva?' stays chat with extraction=null, no account_id, no raw ticket, clear business Italian", async () => {
    const metaPrompt = "Come mai non hai generato un'evolutiva?";
    expect(isMetaSalesiaQuestion(metaPrompt)).toBe(true);
    expect(detectSupportIntent(metaPrompt)).toBe(false);
    expect(classifySalesiaIntent(metaPrompt, DEMO_ACCOUNTS, DEMO_ACCOUNTS[0].id)).toBe("chat");
    expect(classifySalesiaIntent(metaPrompt, DEMO_ACCOUNTS, null)).toBe("chat");

    const origFetch = globalThis.fetch;
    try {
      // 1) Offline fallback WITHOUT selectedAccountId and WITHOUT chatHistory
      globalThis.fetch = (async () => {
        throw new Error("offline");
      }) as any;

      const resNoCtx: any = await processSalesiaMessage(metaPrompt, DEMO_ACCOUNTS, null, {}, []);
      expect(resNoCtx.intent).toBe("chat");
      expect(resNoCtx.extraction).toBeNull();
      expect(resNoCtx.ticketDraft).toBeUndefined();
      expect(resNoCtx.telemetry.intent_type).toBe("chat");
      expect(resNoCtx.reply).not.toMatch(/\b(regex|prompt|ui_mobile|data_sync|account_id)\b/i);
      expect(resNoCtx.reply.toLowerCase()).toContain("segnalazion");

      // 2) Offline fallback WITH selectedAccountId and WITH chatHistory
      const history = [
        { role: "user", text: "Quali account hanno un rischio alto?" },
        { role: "assistant", text: "Ecco gli account principali..." }
      ];
      const resWithCtx: any = await processSalesiaMessage(
        metaPrompt,
        DEMO_ACCOUNTS,
        DEMO_ACCOUNTS[0].id,
        {},
        history
      );
      expect(resWithCtx.intent).toBe("chat");
      expect(resWithCtx.extraction).toBeNull();
      expect(resWithCtx.ticketDraft).toBeUndefined();
      expect(resWithCtx.reply).toContain("Quali account hanno un rischio alto?");
      expect(resWithCtx.reply).not.toMatch(/\b(regex|prompt|ui_mobile|data_sync)\b/i);

      // 3) Guard even if simulated LLM wrongly returns intent:"verbatim" + detected_is_verbatim:true + account_id
      const storeMap = new Map<string, string>();
      storeMap.set(
        AUTH_SESSION_STORAGE_KEY,
        JSON.stringify({
          access_token: "tok_admin",
          refresh_token: "ref_admin",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: "a1", email: "admin@test.it", app_metadata: { role: "admin" } }
        })
      );
      const origLS = (globalThis as any).localStorage;
      (globalThis as any).localStorage = {
        getItem: (k: string) => storeMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storeMap.set(k, v);
        },
        removeItem: (k: string) => {
          storeMap.delete(k);
        }
      };

      globalThis.fetch = (async () => ({
        ok: true,
        json: async () => ({
          intent: "verbatim",
          detected_is_verbatim: true,
          is_verbatim: true,
          account_id: DEMO_ACCOUNTS[0].id,
          model_used: "gemini-3.5-flash-lite"
        })
      })) as any;

      try {
        const resGuarded: any = await processSalesiaMessage(
          metaPrompt,
          DEMO_ACCOUNTS,
          DEMO_ACCOUNTS[0].id,
          {},
          history
        );
        expect(resGuarded.fallbackUsed).toBe(false);
        expect(resGuarded.intent).toBe("chat");
        expect(resGuarded.extraction).toBeNull();
        expect(resGuarded.ticketDraft).toBeUndefined();
        expect(resGuarded.reply).toContain("Quali account hanno un rischio alto?");
      } finally {
        (globalThis as any).localStorage = origLS;
      }
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("TKT-244258 / TKT-734027: actionable enhancement request creates support ticket with valid allowlist fields and no technical enum codes in reply", async () => {
    const enhPrompt = "Vorrei rimuovere il termine tecnico Supabase dal pulsante di Salesia";
    expect(isMetaSalesiaQuestion(enhPrompt)).toBe(false);
    expect(detectSupportIntent(enhPrompt)).toBe(true);
    expect(classifySalesiaIntent(enhPrompt, DEMO_ACCOUNTS, DEMO_ACCOUNTS[0].id)).toBe("support");

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as any;

    try {
      const res: any = await processSalesiaMessage(
        enhPrompt,
        DEMO_ACCOUNTS,
        DEMO_ACCOUNTS[0].id
      );
      expect(res.intent).toBe("support");
      expect(res.extraction).toBeNull();
      expect(res.ticketDraft).toBeDefined();
      expect(res.ticketDraft.type).toBe("enhancement");
      expect(ALLOWED_TICKET_TYPES.has(res.ticketDraft.type)).toBe(true);
      expect(ALLOWED_TICKET_SEVERITIES.has(res.ticketDraft.severity)).toBe(true);
      expect(ALLOWED_TICKET_AREAS.has(res.ticketDraft.area)).toBe(true);
      expect(res.reply).not.toMatch(/\b(ui_mobile|data_sync)\b/);
      expect(res.reply).toContain("Evolutiva / Miglioria");
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it("TKT-244258: processSalesiaMessage validates ticket_type, ticket_severity, ticket_area against allowlists on anomalous LLM payload", async () => {
    const enhPrompt = "Vorrei esportare i KPI della matrice in Excel";
    const storeMap = new Map<string, string>();
    storeMap.set(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        access_token: "tok_admin",
        refresh_token: "ref_admin",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "a1", email: "admin@test.it", app_metadata: { role: "admin" } }
      })
    );
    const origLS = (globalThis as any).localStorage;
    const origFetch = globalThis.fetch;
    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({
        intent: "support",
        ticket_type: "arbitrary_sql_injection",
        ticket_severity: "ultra_mega_critical",
        ticket_area: "internal_db_table",
        ticket_title: "Export KPI matrice in Excel",
        ticket_description: "Esportazione KPI in formato Excel dalla vista Matrice.",
        model_used: "gemini-3.5-flash-lite"
      })
    })) as any;

    try {
      const res: any = await processSalesiaMessage(enhPrompt, DEMO_ACCOUNTS, null);
      expect(res.intent).toBe("support");
      expect(res.fallbackUsed).toBe(false);
      expect(res.ticketDraft).toBeDefined();
      expect(ALLOWED_TICKET_TYPES.has(res.ticketDraft.type)).toBe(true);
      expect(ALLOWED_TICKET_SEVERITIES.has(res.ticketDraft.severity)).toBe(true);
      expect(ALLOWED_TICKET_AREAS.has(res.ticketDraft.area)).toBe(true);
      expect(res.ticketDraft.type).toBe("enhancement");
      expect(res.ticketDraft.area).toBe("data_sync");
      expect(res.reply).not.toMatch(/\b(ui_mobile|data_sync|arbitrary_sql_injection|ultra_mega_critical|internal_db_table)\b/);
    } finally {
      (globalThis as any).localStorage = origLS;
      globalThis.fetch = origFetch;
    }
  });
});

// ============================================================================
// 9. TKT-319406 (PORTFOLIO MODE VS ACCOUNT-SCOPED) & TKT-182432 (UNIFIED SEARCH)
// ============================================================================
describe("TKT-319406 Portfolio Mode & TKT-182432 Unified Search", () => {
  it("TKT-319406: generic chat in Portfolio Mode (selectedAccountId: null) or generic portfolio query does not attach account_id or similarityContext", async () => {
    expect(
      resolveEffectiveAccountId("Quali clienti hanno il potenziale più alto?", DEMO_ACCOUNTS, null)
    ).toBeNull();
    expect(resolveEffectiveAccountId("Dammi un pitch commerciale", DEMO_ACCOUNTS, null)).toBeNull();
    expect(
      resolveEffectiveAccountId(
        "Quali account sono a rischio churn?",
        DEMO_ACCOUNTS,
        DEMO_ACCOUNTS[0].id
      )
    ).toBeNull();
    expect(
      resolveEffectiveAccountId(
        "Quali sono le priorità del portafoglio?",
        DEMO_ACCOUNTS,
        DEMO_ACCOUNTS[0].id
      )
    ).toBeNull();

    const pitchReply = generateSalesiaChatReply(
      "Dammi un pitch commerciale",
      DEMO_ACCOUNTS,
      BATTLECARDS,
      null
    );
    expect(pitchReply).not.toContain(DEMO_ACCOUNTS[0].accountName);
    expect(pitchReply.toLowerCase()).toContain("specifica");

    const storeMap = new Map<string, string>();
    storeMap.set(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        access_token: "tok_admin",
        refresh_token: "ref_admin",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "a1", email: "admin@test.it", app_metadata: { role: "admin" } }
      })
    );
    const origLS = (globalThis as any).localStorage;
    const origFetch = globalThis.fetch;
    const capturedBodies: any[] = [];

    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      if (init?.body) {
        capturedBodies.push(JSON.parse(String(init.body)));
      }
      return {
        ok: true,
        json: async () => ({
          intent: "chat",
          reply: "Risposta di portafoglio",
          model_used: "gemini-3.5-flash-lite"
        })
      };
    }) as any;

    try {
      const res1: any = await processSalesiaMessage(
        "Quali clienti hanno il potenziale più alto?",
        DEMO_ACCOUNTS,
        null,
        BATTLECARDS
      );
      expect(res1.intent).toBe("chat");
      expect(res1.effectiveAccountId).toBeNull();
      expect(capturedBodies[0].selectedAccountId).toBeNull();
      expect(capturedBodies[0].similarityContext).toBeNull();

      const res2: any = await processSalesiaMessage(
        "Quali account sono a rischio churn?",
        DEMO_ACCOUNTS,
        DEMO_ACCOUNTS[0].id,
        BATTLECARDS
      );
      expect(res2.intent).toBe("chat");
      expect(res2.effectiveAccountId).toBeNull();
      expect(capturedBodies[1].selectedAccountId).toBeNull();
      expect(capturedBodies[1].similarityContext).toBeNull();
    } finally {
      (globalThis as any).localStorage = origLS;
      globalThis.fetch = origFetch;
    }
  });

  it("TKT-319406: explicit client name or deictic reference attaches effectiveAccountId and sends similarityContext", async () => {
    const targetAcc = DEMO_ACCOUNTS[0];
    expect(
      resolveEffectiveAccountId(
        "Prepara un brief per questo account",
        DEMO_ACCOUNTS,
        targetAcc.id
      )
    ).toBe(targetAcc.id);
    expect(
      resolveEffectiveAccountId("Fammi un brief su Rossi Meccanica", DEMO_ACCOUNTS, null)
    ).toBe(targetAcc.id);

    const storeMap = new Map<string, string>();
    storeMap.set(
      AUTH_SESSION_STORAGE_KEY,
      JSON.stringify({
        access_token: "tok_admin",
        refresh_token: "ref_admin",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "a1", email: "admin@test.it", app_metadata: { role: "admin" } }
      })
    );
    const origLS = (globalThis as any).localStorage;
    const origFetch = globalThis.fetch;
    const capturedBodies: any[] = [];

    (globalThis as any).localStorage = {
      getItem: (k: string) => storeMap.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storeMap.set(k, v);
      },
      removeItem: (k: string) => {
        storeMap.delete(k);
      }
    };
    globalThis.fetch = (async (_url: string, init?: RequestInit) => {
      if (init?.body) {
        capturedBodies.push(JSON.parse(String(init.body)));
      }
      return {
        ok: true,
        json: async () => ({
          intent: "chat",
          reply: `Brief mirato per ${targetAcc.accountName}`,
          model_used: "gemini-3.5-flash-lite"
        })
      };
    }) as any;

    try {
      const resOnline: any = await processSalesiaMessage(
        "Prepara un brief per questo account",
        DEMO_ACCOUNTS,
        targetAcc.id,
        BATTLECARDS
      );
      expect(resOnline.intent).toBe("chat");
      expect(resOnline.effectiveAccountId).toBe(targetAcc.id);
      expect(capturedBodies[0].selectedAccountId).toBe(targetAcc.id);
      expect(capturedBodies[0].similarityContext).not.toBeNull();
      expect(capturedBodies[0].similarityContext.accountId).toBe(targetAcc.id);

      // Offline fallback still produces targeted brief
      globalThis.fetch = (async () => {
        throw new Error("offline");
      }) as any;

      const resOffline: any = await processSalesiaMessage(
        "Prepara un brief per questo account",
        DEMO_ACCOUNTS,
        targetAcc.id,
        BATTLECARDS
      );
      expect(resOffline.fallbackUsed).toBe(true);
      expect(resOffline.effectiveAccountId).toBe(targetAcc.id);
      expect(resOffline.reply).toContain(targetAcc.accountName);
    } finally {
      (globalThis as any).localStorage = origLS;
      globalThis.fetch = origFetch;
    }
  });

  it("TKT-182432: matchesAccountSearch matches all 8 fields case-insensitively and returns true on empty query", () => {
    const acc = makeAccount({
      accountName: "Alfa Meccanica Precision S.p.A.",
      piva: "IT09876543210",
      citta: "Torino",
      clusterAteco: "Manifattura Export",
      kamOwner: "Laura Bianchi",
      businessInfo: {
        provincia: "TO",
        atecoDesc: "Fabbricazione di macchine industriali",
        gruppo: "Gruppo Alfa Holding"
      }
    });

    expect(matchesAccountSearch(acc, "")).toBe(true);
    expect(matchesAccountSearch(acc, "   ")).toBe(true);
    expect(matchesAccountSearch(null, "alfa")).toBe(false);

    // 8 canonical fields (case-insensitive)
    expect(matchesAccountSearch(acc, "ALFA MECCANICA")).toBe(true);
    expect(matchesAccountSearch(acc, "it0987654")).toBe(true);
    expect(matchesAccountSearch(acc, "torino")).toBe(true);
    expect(matchesAccountSearch(acc, "to")).toBe(true);
    expect(matchesAccountSearch(acc, "manifattura export")).toBe(true);
    expect(matchesAccountSearch(acc, "MACCHINE INDUSTRIALI")).toBe(true);
    expect(matchesAccountSearch(acc, "alfa holding")).toBe(true);
    expect(matchesAccountSearch(acc, "laura bianchi")).toBe(true);

    // Non-matching query
    expect(matchesAccountSearch(acc, "Zeta Costruzioni Non Esistente")).toBe(false);
  });
});


