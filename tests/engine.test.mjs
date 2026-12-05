import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  STORAGE_KEYS,
  KAM_OWNERS,
  CLUSTER_ATECO,
  PANIER_TYPES,
  NEED_CENTER_NAMES,
  SYSTEM_TRIGGERS,
  ANCORAGGI,
  QUALITA_PIVOT,
  STATO_NEED,
  PRESIDIO_ATTUALE,
  TIPO_MOSSE
} from "../apps/radar/src/engine/constants.js";
import {
  computeRowDiagnosis,
  isMissingRefusalDetail,
  generateStrategicAdvisorPoints
} from "../apps/radar/src/engine/diagnosis.js";
import {
  computeAccountSoW,
  computeAccountRelScore,
  hasAccountSponsor,
  daysToRenewal,
  getRenewalBadgeInfo,
  computeDashboardKPIs,
  computeSnapshotDelta,
  computeSidebarCounts,
  computeChartData,
  computeRadarQuadrants,
  computeTodoList
} from "../apps/radar/src/engine/kpi.js";
import {
  filterAccounts,
  createNewAccountObject,
  validateImportedAccounts,
  createSnapshotObject
} from "../apps/radar/src/engine/store.js";
import { DEMO_ACCOUNTS } from "../apps/radar/src/data/demo_accounts.js";
import { BATTLECARDS } from "../apps/radar/src/data/battlecards.js";
import {
  classifySalesiaIntent,
  extractSalesiaUpdate,
  applySalesiaPatch,
  generateSalesiaChatReply,
  processSalesiaMessage
} from "../apps/radar/src/engine/salesia.js";
import {
  SUPABASE_CONFIG,
  mapAccountToDb,
  mapDbToAccount,
  mapNeedCenterToDb,
  mapDbToNeedCenter,
  mapSnapshotToDb,
  mapDbToSnapshot,
  mapSalesiaInteractionToDb
} from "../apps/radar/src/engine/supabaseClient.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function makeRow(overrides = {}) {
  return {
    id: "test_nc_1",
    name: "1. Credit & Risk",
    systemTrigger: "⚪ Standard",
    systemTriggerReason: "",
    ancoraggio: "L2 Attivo (Decision Maker)",
    qualitaPivot: "Neutrale / Ricettivo",
    statoNeed: "2. Pain Latente",
    painSpecifico: "",
    presidioAttuale: "Cerved - Avanzato",
    barrieraLeva: "",
    tipoMossa: "⏸️ In Pausa / Non prioritario",
    prossimaAzione: "",
    dataScadenzaAzione: "",
    completata: false,
    ...overrides
  };
}

function makeAccount(overrides = {}) {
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
    acvCervedAttuale: 30000,
    potenzialeStimatoCerved: 120000,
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
test("KPI: computeAccountSoW calculates ratio and handles zero potential", () => {
  assert.equal(computeAccountSoW({ acvCervedAttuale: 30000, potenzialeStimatoCerved: 120000 }), 25);
  assert.equal(computeAccountSoW({ acvCervedAttuale: 50000, potenzialeStimatoCerved: 0 }), 0);
  assert.equal(computeAccountSoW({ acvCervedAttuale: 50000, potenzialeStimatoCerved: -10 }), 0);
});

test("KPI: computeAccountRelScore applies bonuses/malus once per account and clamps [1,10]", () => {
  // Base 4, no L1/L2/Sponsor/Bloccati
  const baseAcc = makeAccount({
    needCenters: NEED_CENTER_NAMES.map((name, i) =>
      makeRow({ id: `r${i}`, name, ancoraggio: "Vuoto - Inesplorato", qualitaPivot: "N/A" })
    )
  });
  assert.equal(computeAccountRelScore(baseAcc), 4);

  // Multiple L1, L2, Sponsor rows still only add +3, +2, +2 once -> 4 + 3 + 2 + 2 = 11 -> clamped to 10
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
  assert.equal(computeAccountRelScore(maxAcc), 10);

  // Base 4 - 2 (Bloccati) = 2
  const blockedAcc = makeAccount({
    needCenters: [
      makeRow({ id: "r1", ancoraggio: "Solo L3 - Bloccati dal contatto" }),
      makeRow({ id: "r2", ancoraggio: "Solo L3 - Bloccati dal contatto" })
    ]
  });
  assert.equal(computeAccountRelScore(blockedAcc), 2);
});

test("KPI: computeDashboardKPIs computes ACV, SoW, Account vs Line Risk, bounded Whitespace, Comfort Zone", () => {
  // Empty fallback
  const empty = computeDashboardKPIs([]);
  assert.deepEqual(empty, {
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

  // acc1: has CHURN_RISK (a1) AND L1 (a3) -> Line Risk (protected by L1/L2)
  const acc1 = makeAccount({
    id: "acc_a",
    acvCervedAttuale: 60000,
    potenzialeStimatoCerved: 120000, // potPerNc = 20000, residual = 60000
    needCenters: [
      makeRow({ id: "a1", presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "Solo L3 - Inesplorato sopra" }),
      makeRow({ id: "a2", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", presidioAttuale: "Scoperto", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "a3", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", presidioAttuale: "Cerved - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
      makeRow({ id: "a4", ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "No budget" }),
      makeRow({ id: "a5", ancoraggio: "L2 Attivo (Decision Maker)" }),
      makeRow({ id: "a6", ancoraggio: "Vuoto - Inesplorato" })
    ]
  });

  // acc2: has CHURN_RISK (b2) and NO L1/L2 -> Account Risk (critical exposure)
  // Also tests Whitespace residual cap: pot=100000, acv=85000 -> residual=15000,
  // 2 eligible rows * round(100000/6)=33334 -> capped at 15000
  const acc2 = makeAccount({
    id: "acc_b",
    acvCervedAttuale: 85000,
    potenzialeStimatoCerved: 100000,
    needCenters: [
      makeRow({ id: "b1", presidioAttuale: "Competitor", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "b2", presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "Solo L3 - Bloccati dal contatto" }),
      makeRow({ id: "b3", presidioAttuale: "In-House / Excel", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "b4", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "b5", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "b6", ancoraggio: "Vuoto - Inesplorato" })
    ]
  });

  const kpis = computeDashboardKPIs([acc1, acc2]);
  assert.equal(kpis.totalACV, 145000);
  assert.equal(kpis.totalPotenziale, 220000);
  assert.equal(kpis.churnRiskCount, 1);
  assert.equal(kpis.churnRiskValue, 85000);
  assert.equal(kpis.lineRiskCount, 1);
  assert.equal(kpis.lineRiskValue, 60000);
  assert.equal(kpis.activeAlertsCount, 4);
  assert.equal(kpis.whitespacePipeline, 20000 + 15000);
  assert.ok(kpis.whitespacePipeline <= kpis.totalPotenziale - kpis.totalACV);
  assert.equal(kpis.unexploredCount, 7); // a2,a6 (2) + b1,b3,b4,b5,b6 (5)
  assert.equal(kpis.directRefusalCount, 1); // a4
  assert.equal(kpis.comfortZoneIndex, Math.round((7 / 8) * 100)); // 88
});

test("KPI: whitespacePipeline <= totalPotenziale - totalACV invariant holds on DEMO_ACCOUNTS", () => {
  const kpis = computeDashboardKPIs(DEMO_ACCOUNTS);
  assert.ok(
    kpis.whitespacePipeline <= kpis.totalPotenziale - kpis.totalACV,
    `Expected whitespacePipeline (${kpis.whitespacePipeline}) <= residual (${kpis.totalPotenziale - kpis.totalACV})`
  );
});

test("KPI: daysToRenewal and getRenewalBadgeInfo classify urgency buckets", () => {
  assert.equal(daysToRenewal({ dataScadenzaContratto: "2026-12-01" }, "2026-12-05"), -4);
  assert.equal(daysToRenewal({ dataScadenzaContratto: "2027-01-04" }, "2026-12-05"), 30);
  assert.equal(daysToRenewal({ dataScadenzaContratto: "2027-04-04" }, "2026-12-05"), 120);
  assert.equal(daysToRenewal({}, "2026-12-05"), null);

  assert.equal(getRenewalBadgeInfo(-4, "2026-12-01").status, "expired");
  assert.equal(getRenewalBadgeInfo(30, "2027-01-04").status, "critical");
  assert.equal(getRenewalBadgeInfo(120, "2027-04-04").status, "expiring");
  assert.equal(getRenewalBadgeInfo(250, "2027-08-12").status, "normal");
  assert.equal(getRenewalBadgeInfo(null, "").status, "unknown");
});

test("KPI: createSnapshotObject and computeSnapshotDelta compute accurate deltas", () => {
  const baseKpis = computeDashboardKPIs(DEMO_ACCOUNTS);
  assert.deepEqual(computeSnapshotDelta(baseKpis, []), { hasSnapshot: false });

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
  assert.equal(delta.hasSnapshot, true);
  assert.equal(delta.deltaACV, 10000);
  assert.equal(delta.deltaChurn, -5000);
  assert.equal(delta.deltaWhitespace, 3000);
  assert.equal(delta.deltaComfort, -4);
});

test("KPI: computeChartData and computeSidebarCounts produce expected structures", () => {
  const sidebar = computeSidebarCounts(DEMO_ACCOUNTS, DEMO_ACCOUNTS.slice(0, 2));
  assert.equal(sidebar.tab2Count, 2);
  assert.equal(
    sidebar.panierCounts.revenue + sidebar.panierCounts.scadenza6Mesi + sidebar.panierCounts.sleeping,
    DEMO_ACCOUNTS.length
  );

  const charts = computeChartData(DEMO_ACCOUNTS);
  assert.equal(charts.presidio.labels.length, 6);
  assert.equal(charts.bubbles.length, DEMO_ACCOUNTS.length);
  for (const b of charts.bubbles) {
    assert.ok(b.r >= 6 && b.r <= 22, `Bubble radius ${b.r} out of [6, 22]`);
    assert.ok(b.y >= 1 && b.y <= 10, `Bubble relScore ${b.y} out of [1, 10]`);
  }
  assert.deepEqual(charts.kamGaps.labels, KAM_OWNERS);
  assert.equal(charts.shadowShare.length, 4);
  const totalShadow = charts.shadowShare.reduce((a, b) => a + b, 0);
  assert.equal(totalShadow, DEMO_ACCOUNTS.length * 6);
});

// ============================================================================
// 2. computeRowDiagnosis — ALL 6 PRIORITIES (shared_state/rules/diagnosis_rules.md)
// ============================================================================
test("computeRowDiagnosis: Priority 1 CHURN_RISK (both L3 states, beats GATEKEEPER)", () => {
  const acc = makeAccount();
  const r1 = makeRow({ presidioAttuale: "Cerved - Avanzato", ancoraggio: "Solo L3 - Inesplorato sopra" });
  const r2 = makeRow({ presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "Solo L3 - Bloccati dal contatto" });

  const d1 = computeRowDiagnosis(r1, acc);
  const d2 = computeRowDiagnosis(r2, acc);
  assert.equal(d1.code, "CHURN_RISK");
  assert.equal(d1.level, "danger");
  assert.equal(d1.label, "🚨 ALLARME CHURN");
  assert.equal(d2.code, "CHURN_RISK");
});

test("computeRowDiagnosis: Priority 2 UPSELL_READY (only Base/Parziale + L1/L2)", () => {
  const acc = makeAccount();
  const dL1 = computeRowDiagnosis(
    makeRow({ presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "L1 Attivo (C-Level)" }),
    acc
  );
  const dL2 = computeRowDiagnosis(
    makeRow({ presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "L2 Attivo (Decision Maker)" }),
    acc
  );
  const dAdv = computeRowDiagnosis(
    makeRow({ presidioAttuale: "Cerved - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
    acc
  );

  assert.equal(dL1.code, "UPSELL_READY");
  assert.equal(dL1.level, "success");
  assert.equal(dL1.label, "📈 UPSELL VELOCE");
  assert.equal(dL2.code, "UPSELL_READY");
  assert.equal(dAdv.code, "STANDARD");
});

test("computeRowDiagnosis: Priority 3 WARM_CROSS_SELL (requires other row Sponsor/Pivot)", () => {
  const sponsorRow = makeRow({
    id: "nc_sponsor",
    name: "2. Sales & Marketing Growth",
    qualitaPivot: "⭐ Sponsor / Pivot"
  });
  const targetRow = makeRow({
    id: "nc_target",
    name: "4. ESG & Filiera",
    systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)",
    ancoraggio: "Vuoto - Inesplorato",
    presidioAttuale: "Scoperto"
  });

  const accWithSponsor = makeAccount({ needCenters: [sponsorRow, targetRow] });
  const dWarm = computeRowDiagnosis(targetRow, accWithSponsor);
  assert.equal(dWarm.code, "WARM_CROSS_SELL");
  assert.equal(dWarm.level, "emerald");
  assert.equal(dWarm.label, "🌉 WARM INTRO");
  assert.ok(dWarm.advice.includes("2. Sales & Marketing Growth"));

  // Without another sponsor row, falls back (here to STANDARD since presidio is Scoperto)
  const selfSponsor = makeRow({ ...targetRow, qualitaPivot: "⭐ Sponsor / Pivot" });
  const accNoOtherSponsor = makeAccount({ needCenters: [selfSponsor] });
  assert.equal(computeRowDiagnosis(selfSponsor, accNoOtherSponsor).code, "STANDARD");
});

test("computeRowDiagnosis: Priority 4 GATEKEEPER (non-Cerved + Solo L3 Bloccati, beats DISPLACEMENT)", () => {
  const acc = makeAccount();
  const rowCompBlocked = makeRow({
    presidioAttuale: "Competitor",
    ancoraggio: "Solo L3 - Bloccati dal contatto"
  });
  const d = computeRowDiagnosis(rowCompBlocked, acc);
  assert.equal(d.code, "GATEKEEPER");
  assert.equal(d.level, "warning");
  assert.equal(d.label, "⚠️ FALSO MURO L3");
});

test("computeRowDiagnosis: Priority 5 DISPLACEMENT (Competitor not L3-blocked)", () => {
  const acc = makeAccount();
  const rowComp = makeRow({
    presidioAttuale: "Competitor",
    ancoraggio: "Vuoto - Inesplorato"
  });
  const d = computeRowDiagnosis(rowComp, acc);
  assert.equal(d.code, "DISPLACEMENT");
  assert.equal(d.level, "purple");
  assert.equal(d.label, "⚔️ ATTACCO COMPETITOR");
});

test("computeRowDiagnosis: Priority 6 STANDARD fallback", () => {
  const acc = makeAccount();
  const rowStd = makeRow({
    presidioAttuale: "In-House / Excel",
    ancoraggio: "Vuoto - Inesplorato",
    systemTrigger: "⚪ Standard"
  });
  const d = computeRowDiagnosis(rowStd, acc);
  assert.equal(d.code, "STANDARD");
  assert.equal(d.level, "slate");
  assert.equal(d.label, "⚪ STANDARD");
});

// ============================================================================
// 3. generateStrategicAdvisorPoints — ALL 5 CONDITIONS
// ============================================================================
test("generateStrategicAdvisorPoints: evaluates all 5 conditions accurately", () => {
  // Condition 1 (danger) + Condition 2 (emerald) + Condition 3A (success) + Condition 4 (purple)
  const complexAcc = makeAccount({
    panierType: "Sleeping Giant",
    acvCervedAttuale: 15000,
    potenzialeStimatoCerved: 150000, // SoW = 10% < 20%
    dataScadenzaContratto: "2026-11-30",
    clusterAteco: "Chimico-Farmaceutico",
    needCenters: [
      makeRow({ id: "c1", name: "1. Credit & Risk", presidioAttuale: "Cerved - Base/Parziale", ancoraggio: "Solo L3 - Inesplorato sopra" }),
      makeRow({ id: "c2", name: "2. Sales & Marketing Growth", qualitaPivot: "⭐ Sponsor / Pivot" }),
      makeRow({ id: "c3", name: "3. Compliance & AML", presidioAttuale: "Competitor", ancoraggio: "Vuoto - Inesplorato" }),
      makeRow({ id: "c4", name: "4. ESG & Filiera", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", ancoraggio: "Vuoto - Inesplorato", presidioAttuale: "Scoperto" }),
      makeRow({ id: "c5", name: "5. Debt Collection & NPL" }),
      makeRow({ id: "c6", name: "6. Finanza Agevolata" })
    ]
  });

  const pts = generateStrategicAdvisorPoints(complexAcc);
  const types = pts.map((p) => p.type);
  assert.ok(types.includes("danger"), "Missing Condition 1 (danger)");
  assert.ok(types.includes("emerald"), "Missing Condition 2 (emerald)");
  assert.ok(types.includes("success"), "Missing Condition 3A (success)");
  assert.ok(types.includes("purple"), "Missing Condition 4 (purple)");
  assert.ok(!types.includes("slate"), "Fallback slate must not appear when other points exist");

  // Condition 3B (warning): no Sponsor, ALTO POTENZIALE + !Cerved
  const noSponsorAcc = makeAccount({
    panierType: "Top 10 Revenue",
    acvCervedAttuale: 60000,
    potenzialeStimatoCerved: 100000, // SoW = 60% >= 20%
    needCenters: [
      makeRow({ id: "n1", name: "1. Credit & Risk", presidioAttuale: "Cerved - Avanzato", ancoraggio: "L1 Attivo (C-Level)" }),
      makeRow({ id: "n2", name: "4. ESG & Filiera", systemTrigger: "🔥 ALTO POTENZIALE (Alert Cerved)", presidioAttuale: "In-House / Excel", ancoraggio: "L2 Attivo (Decision Maker)" })
    ]
  });
  const pts3B = generateStrategicAdvisorPoints(noSponsorAcc);
  assert.equal(pts3B.length, 1);
  assert.equal(pts3B[0].type, "warning");

  // Condition 5 (slate): regular account
  const regularAcc = makeAccount({
    panierType: "Top 10 Revenue",
    acvCervedAttuale: 80000,
    potenzialeStimatoCerved: 100000 // SoW = 80%
  });
  const pts5 = generateStrategicAdvisorPoints(regularAcc);
  assert.equal(pts5.length, 1);
  assert.equal(pts5[0].type, "slate");
});

// ============================================================================
// 4. "Chi ha detto no?" VALIDATION
// ============================================================================
test("Validation: isMissingRefusalDetail triggers only on Vuoto - Rifiuto Diretto without barrieraLeva", () => {
  assert.equal(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "" })), true);
  assert.equal(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "   " })), true);
  assert.equal(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: null })), true);
  assert.equal(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Rifiuto Diretto", barrieraLeva: "CFO contrario" })), false);
  assert.equal(isMissingRefusalDetail(makeRow({ ancoraggio: "Vuoto - Inesplorato", barrieraLeva: "" })), false);
});

// ============================================================================
// 5. SCHEMA VALIDATION OF 8 DEMO ACCOUNTS & 6 BATTLECARDS
// ============================================================================
test("Schema: all 8 DEMO_ACCOUNTS and 6 BATTLECARDS conform to shared_state/schemas/account_schema.json", () => {
  const schemaPath = path.join(ROOT_DIR, "shared_state", "schemas", "account_schema.json");
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));
  const defs = schema.$defs;

  assert.equal(DEMO_ACCOUNTS.length, 8, "Expected exactly 8 demo accounts");

  const accReq = defs.Account.required;
  const accProps = new Set(Object.keys(defs.Account.properties));
  const ncReq = defs.NeedCenter.required;
  const ncProps = new Set(Object.keys(defs.NeedCenter.properties));

  const idRegex = new RegExp(defs.Account.properties.id.pattern);
  const pivaRegex = new RegExp(defs.Account.properties.piva.pattern);
  const dateRegex = new RegExp(defs.Account.properties.dataScadenzaContratto.pattern);
  const actionDateRegex = new RegExp(defs.NeedCenter.properties.dataScadenzaAzione.pattern);

  for (const acc of DEMO_ACCOUNTS) {
    // Required fields & no additionalProperties
    for (const req of accReq) {
      assert.ok(req in acc, `Account ${acc.id} missing required field ${req}`);
    }
    for (const key of Object.keys(acc)) {
      assert.ok(accProps.has(key), `Account ${acc.id} has unexpected property ${key}`);
    }

    assert.match(acc.id, idRegex);
    assert.ok(typeof acc.accountName === "string" && acc.accountName.length >= 1);
    assert.match(acc.piva, pivaRegex);
    assert.ok(defs.KamOwner.enum.includes(acc.kamOwner), `Invalid kamOwner: ${acc.kamOwner}`);
    assert.ok(defs.ClusterAteco.enum.includes(acc.clusterAteco), `Invalid clusterAteco: ${acc.clusterAteco}`);
    assert.ok(defs.PanierType.enum.includes(acc.panierType), `Invalid panierType: ${acc.panierType}`);
    assert.ok(typeof acc.fatturatoNum === "number" && acc.fatturatoNum >= 0);
    assert.ok(typeof acc.acvCervedAttuale === "number" && acc.acvCervedAttuale >= 0);
    assert.ok(typeof acc.potenzialeStimatoCerved === "number" && acc.potenzialeStimatoCerved > 0);
    assert.match(acc.dataScadenzaContratto, dateRegex);
    assert.ok(Number.isInteger(acc.dipendenti) && acc.dipendenti >= 0);

    assert.equal(acc.needCenters.length, 6, `Account ${acc.id} must have 6 NeedCenters`);
    acc.needCenters.forEach((nc, idx) => {
      for (const req of ncReq) {
        assert.ok(req in nc, `NeedCenter ${nc.id} missing required field ${req}`);
      }
      for (const key of Object.keys(nc)) {
        assert.ok(ncProps.has(key), `NeedCenter ${nc.id} has unexpected property ${key}`);
      }
      assert.equal(nc.name, defs.NeedCenterName.enum[idx], `NeedCenter order mismatch in ${acc.id}`);
      assert.ok(defs.SystemTrigger.enum.includes(nc.systemTrigger));
      assert.ok(defs.Ancoraggio.enum.includes(nc.ancoraggio));
      assert.ok(defs.QualitaPivot.enum.includes(nc.qualitaPivot));
      assert.ok(defs.StatoNeed.enum.includes(nc.statoNeed));
      assert.ok(defs.PresidioAttuale.enum.includes(nc.presidioAttuale));
      assert.ok(defs.TipoMossa.enum.includes(nc.tipoMossa));
      assert.match(nc.dataScadenzaAzione, actionDateRegex);
      assert.equal(typeof nc.completata, "boolean");
    });
  }

  // Battlecards
  assert.equal(Object.keys(BATTLECARDS).length, 6);
  for (const cluster of defs.ClusterAteco.enum) {
    const bc = BATTLECARDS[cluster];
    assert.ok(bc, `Missing battlecard for ${cluster}`);
    for (const req of defs.Battlecard.required) {
      assert.ok(typeof bc[req] === "string" && bc[req].length >= 1, `Battlecard ${cluster} invalid ${req}`);
    }
  }
});

test("Store: createNewAccountObject and filterAccounts follow SSOT defaults", () => {
  const newAcc = createNewAccountObject(
    {
      accountName: "Nuova Azienda Srl",
      piva: "IT99999999999",
      kamOwner: "Laura Bianchi",
      clusterAteco: "Servizi & Tech B2B",
      panierType: "Sleeping Giant",
      acvCervedAttuale: 10000,
      potenzialeStimatoCerved: 90000
    },
    1700000000000
  );
  assert.equal(newAcc.id, "acc_1700000000000");
  assert.equal(newAcc.fatturatoAzienda, "50M €");
  assert.equal(newAcc.dataScadenzaContratto, "2027-01-31");
  assert.equal(newAcc.dipendenti, 150);
  assert.equal(newAcc.citta, "Milano (MI)");
  assert.equal(newAcc.needCenters.length, 6);
  assert.equal(newAcc.needCenters[0].presidioAttuale, "Cerved - Base/Parziale");
  assert.equal(newAcc.needCenters[0].ancoraggio, "Solo L3 - Inesplorato sopra");
  assert.equal(newAcc.needCenters[3].systemTrigger, "🔥 ALTO POTENZIALE (Alert Cerved)");

  const filtered = filterAccounts(DEMO_ACCOUNTS, { search: "rossi", kam: "ALL", panier: "ALL", cluster: "ALL" });
  assert.ok(filtered.length >= 1);

  // Import JSON validation
  assert.equal(validateImportedAccounts(DEMO_ACCOUNTS).valid, true);
  assert.equal(validateImportedAccounts({ accounts: DEMO_ACCOUNTS }).valid, true);
  assert.equal(validateImportedAccounts([]).valid, false);
  assert.equal(validateImportedAccounts({ accounts: [{ id: "x", accountName: "y", needCenters: [] }] }).valid, false);
  assert.equal(validateImportedAccounts(null).valid, false);
});

// ============================================================================
// 6. STANDALONE INTEGRITY OF apps/radar/dist/index.html
// ============================================================================
test("Standalone build: apps/radar/dist/index.html integrity & JS syntax", () => {
  const distPath = path.join(ROOT_DIR, "apps", "radar", "dist", "index.html");
  assert.ok(fs.existsSync(distPath), "dist/index.html must exist");

  const html = fs.readFileSync(distPath, "utf-8");
  assert.ok(html.length > 50000, "dist/index.html seems unexpectedly small");
  assert.match(html, /<html[^>]*class="[^"]*\bdark\b[^"]*"/, "Default dark class missing on <html>");
  assert.ok(html.includes("cdn.tailwindcss.com"), "Missing Tailwind CDN");
  assert.ok(html.includes("chart.js@4.4.1"), "Missing Chart.js 4.4.1 CDN");
  assert.ok(html.includes("lucide"), "Missing Lucide CDN");
  assert.ok(html.includes("JetBrains Mono"), "Missing JetBrains Mono font");
  assert.ok(html.includes("cerved_intelligence_accounts_v2"), "Missing accounts localStorage key");
  assert.ok(html.includes("cerved_intelligence_snapshots_v1"), "Missing snapshots localStorage key");
  assert.ok(html.includes("cerved_theme"), "Missing theme localStorage key");
  assert.ok(html.includes("Importa JSON"), "Missing Importa JSON button");
  assert.ok(html.includes("Salva Snapshot"), "Missing Salva Snapshot button");
  assert.ok(html.includes("v2.9"), "Missing v2.9 version badge");
  assert.ok(html.includes("Supabase Master"), "Missing Supabase Master badge");
  assert.ok(html.includes("Salesia AI"), "Missing Salesia AI drawer/button");
  assert.ok(html.includes("SALESIA_EDGE_FUNCTION_URL"), "Missing SALESIA_EDGE_FUNCTION_URL");
  assert.ok(html.includes("functions/v1/salesia-llm"), "Missing salesia-llm Edge Function URL");
  assert.ok(html.includes("Gemini Flash-Lite"), "Missing Gemini Flash-Lite header badge");
  assert.equal(html.includes("cerved_salesia_llm_config"), false, "cerved_salesia_llm_config must be removed");
  assert.equal(html.includes("salesia-llm-settings"), false, "#salesia-llm-settings UI must be removed");
  assert.ok(html.includes("processSalesiaMessage"), "Missing async processSalesiaMessage");
  assert.ok(html.includes("snapshot_date"), "Missing Postgres snapshot_date column");
  assert.ok(html.includes("verbatim_text"), "Missing Postgres verbatim_text column");
  assert.ok(html.includes("joozsepyztpjmibwgyyb.supabase.co"), "Missing Supabase URL");
  assert.ok(html.includes("salesia_interactions"), "Missing salesia_interactions table ref");
  assert.ok(html.includes("Chi ha detto no?"), "Missing refusal validation text");
  assert.ok(html.includes("@media print"), "Missing print stylesheet");

  // Ensure no local relative script/link tags remain
  const localScripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
  for (const src of localScripts) {
    assert.ok(/^https?:\/\//.test(src), `Non-CDN external script found: ${src}`);
  }
  const localLinks = [...html.matchAll(/<link[^>]+href="([^"]+)"/g)].map((m) => m[1]);
  for (const href of localLinks) {
    assert.ok(/^https?:\/\//.test(href), `Non-CDN external link found: ${href}`);
  }

  // Extract inline scripts (non-CDN) and verify valid JS syntax with vm.Script
  const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1]
  );
  assert.ok(inlineScripts.length >= 1, "Expected at least one inline <script> in dist/index.html");
  inlineScripts.forEach((code, idx) => {
    assert.doesNotThrow(
      () => new vm.Script(code, { filename: `dist_inline_${idx}.js` }),
      `Inline script #${idx} has JS syntax error`
    );
  });
});

// ============================================================================
// 7. SALESIA AI & SUPABASE MAPPERS (v2.8 / SSOT v1.2.0)
// ============================================================================
test("Salesia: classifySalesiaIntent distinguishes verbatim field notes from chat Q&A", () => {
  assert.equal(
    classifySalesiaIntent("Quali account sono a rischio churn?", DEMO_ACCOUNTS),
    "chat"
  );
  assert.equal(
    classifySalesiaIntent(
      "Ho parlato con il CFO di Rossi Meccanica su ESG & Filiera: urgenza CSRD, attualmente usano Excel.",
      DEMO_ACCOUNTS
    ),
    "verbatim"
  );
});

test("Salesia: extractSalesiaUpdate & applySalesiaPatch extract and merge fields accurately", () => {
  const cloned = JSON.parse(JSON.stringify(DEMO_ACCOUNTS));
  const msg =
    "Call con il CFO di Rossi Meccanica per ESG & Filiera: urgenza CSRD, usano In-House / Excel, è disponibile come sponsor.";
  const ext = extractSalesiaUpdate(msg, cloned);

  assert.equal(ext.detected_is_verbatim, true);
  assert.equal(ext.account_id, "acc_1");
  assert.equal(ext.need_center_name, "4. ESG & Filiera");
  assert.equal(ext.ancoraggio, "L1 Attivo (C-Level)");
  assert.equal(ext.presidioAttuale, "In-House / Excel");
  assert.equal(ext.statoNeed, "1. Progetto Aperto / Urgenza");
  assert.ok(ext.confidence >= 0.8, `Expected high confidence, got ${ext.confidence}`);

  const res = applySalesiaPatch(cloned, ext);
  assert.equal(res.updated, true);
  assert.equal(res.needCenter.ancoraggio, "L1 Attivo (C-Level)");
  assert.equal(res.needCenter.presidioAttuale, "In-House / Excel");
});

test("Salesia: generateSalesiaChatReply answers churn, sponsor, priorities, brief, and competitor queries", () => {
  const churnReply = generateSalesiaChatReply("Quali account hanno rischio churn?", DEMO_ACCOUNTS, BATTLECARDS);
  assert.ok(churnReply.includes("CHURN_RISK"));

  const sponsorReply = generateSalesiaChatReply("Chi ha uno sponsor attivo?", DEMO_ACCOUNTS, BATTLECARDS);
  assert.ok(sponsorReply.includes("Sponsor / Pivot"));

  const priorityReply = generateSalesiaChatReply("Chi devo chiamare oggi? Quali sono le priorità?", DEMO_ACCOUNTS, BATTLECARDS);
  assert.ok(priorityReply.length > 50 && !priorityReply.includes("Puoi chiedermi dei rischi churn"));

  const briefReply = generateSalesiaChatReply("Fammi un brief su Rossi Meccanica", DEMO_ACCOUNTS, BATTLECARDS);
  assert.ok(briefReply.includes("Rossi Meccanica SpA"));

  const compReply = generateSalesiaChatReply("Dove abbiamo competitor in portafoglio?", DEMO_ACCOUNTS, BATTLECARDS);
  assert.ok(compReply.toLowerCase().includes("competitor"));
});

test("Salesia: WBS-27 Verdi Gioiello SpA new account candidate, Collection & L2 extraction (no fallback to accounts[0])", () => {
  const msg =
    "Ho parlato con il Direttore vendite di Verdi Gioiello SpA su Collection: urgenza per problemi di cashflow, proposto demo e benchmark 2026-12-30.";
  const ext = extractSalesiaUpdate(msg, DEMO_ACCOUNTS, "acc_1");

  assert.equal(ext.detected_is_verbatim, true);
  assert.equal(ext.account_id, null, "Must NOT fall back to acc_1 when a new company is explicitly named");
  assert.equal(ext.isNewAccountCandidate, true);
  assert.equal(ext.proposedAccountName, "Verdi Gioiello SpA");
  assert.equal(ext.need_center_name, "5. Debt Collection & NPL");
  assert.equal(ext.ancoraggio, "L2 Attivo (Decision Maker)");
  assert.equal(ext.statoNeed, "1. Progetto Aperto / Urgenza");
  assert.equal(ext.dataScadenzaAzione, "2026-12-30");
  assert.ok(
    (ext.prossimaAzione || "").toLowerCase().includes("proposto demo e benchmark"),
    `Expected prossimaAzione to include 'proposto demo e benchmark', got: ${ext.prossimaAzione}`
  );
});

test("Salesia: processSalesiaMessage async falls back silently to local deterministic engine", async () => {
  const verbatimMsg =
    "Call con il CFO di Rossi Meccanica per ESG & Filiera: urgenza CSRD, usano Excel.";
  const res = await processSalesiaMessage(verbatimMsg, DEMO_ACCOUNTS, null, BATTLECARDS);
  assert.equal(res.intent, "verbatim");
  assert.equal(res.extraction.account_id, "acc_1");
  assert.equal(res.extraction.need_center_name, "4. ESG & Filiera");
});

test("Supabase mappers: camelCase <-> snake_case round-trips align with Postgres schema v2.9", () => {
  assert.ok(SUPABASE_CONFIG.anonJwt && SUPABASE_CONFIG.anonJwt.split(".").length === 3);
  assert.notEqual(SUPABASE_CONFIG.anonJwt, SUPABASE_CONFIG.publishableKey);

  const acc = DEMO_ACCOUNTS[0];
  const dbAcc = mapAccountToDb(acc);
  const dbNcs = acc.needCenters.map((nc, idx) => mapNeedCenterToDb(nc, acc.id, idx));

  // Verify position 1..6 and null handling for empty data_scadenza_azione
  assert.deepEqual(
    dbNcs.map((n) => n.position),
    [1, 2, 3, 4, 5, 6]
  );
  const emptyDateNc = mapNeedCenterToDb({ ...acc.needCenters[0], dataScadenzaAzione: "" }, acc.id, 0);
  assert.equal(emptyDateNc.data_scadenza_azione, null);

  // Shuffle dbNcs and verify mapDbToAccount restores 1..6 order by position
  const roundTripAcc = mapDbToAccount(dbAcc, [...dbNcs].reverse());
  assert.equal(roundTripAcc.id, acc.id);
  assert.equal(roundTripAcc.accountName, acc.accountName);
  assert.equal(roundTripAcc.needCenters.length, 6);
  assert.deepEqual(
    roundTripAcc.needCenters.map((n) => n.name),
    acc.needCenters.map((n) => n.name)
  );

  const ncRt = mapDbToNeedCenter(dbNcs[0]);
  assert.equal(ncRt.id, acc.needCenters[0].id);
  assert.equal(ncRt.position, 1);

  const snap = createSnapshotObject(DEMO_ACCOUNTS, computeDashboardKPIs(DEMO_ACCOUNTS), 1700000000000);
  const dbSnap = mapSnapshotToDb(snap);
  assert.equal("id" in dbSnap, false, "mapSnapshotToDb must omit identity id");
  assert.equal(dbSnap.snapshot_date, snap.dateISO);
  const rtSnap = mapDbToSnapshot({ ...dbSnap, id: 42 });
  assert.equal(rtSnap.id, "42");
  assert.equal(rtSnap.dateISO, snap.dateISO);
  assert.equal(rtSnap.totalACV, snap.totalACV);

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
  assert.equal("id" in dbInter, false, "mapSalesiaInteractionToDb must omit identity id");
  assert.equal(dbInter.verbatim_text, "Test verbatim");
  assert.equal(dbInter.detected_is_verbatim, true);
  assert.equal(dbInter.applied, true);
});
