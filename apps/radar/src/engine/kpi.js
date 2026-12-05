/**
 * KPI calculations, Chart.js datasets, Radar Quadrants, To-Do List,
 * Renewal Urgency & Snapshot Delta engine (App v2.7 / SSOT v1.1.0)
 */

import { KAM_OWNERS, NEED_CENTER_NAMES, getTodayISO } from "./constants.js";
import { computeRowDiagnosis } from "./diagnosis.js";

export function computeAccountSoW(account) {
  const acv = Number(account?.acvAttuale) || 0;
  const pot = Number(account?.potenzialeStimato) || 0;
  return pot > 0 ? (acv / pot) * 100 : 0;
}

export function computeAccountRelScore(account) {
  const ncs = Array.isArray(account?.needCenters) ? account.needCenters : [];
  let score = 4;
  if (ncs.some((nc) => (nc.ancoraggio || "").startsWith("L1"))) score += 3;
  if (ncs.some((nc) => (nc.ancoraggio || "").startsWith("L2"))) score += 2;
  if (ncs.some((nc) => nc.qualitaPivot === "⭐ Sponsor / Pivot")) score += 2;
  if (ncs.some((nc) => (nc.ancoraggio || "").includes("Bloccati"))) score -= 2;
  return Math.max(1, Math.min(10, score));
}

export function hasAccountSponsor(account) {
  const ncs = Array.isArray(account?.needCenters) ? account.needCenters : [];
  return ncs.some((nc) => nc.qualitaPivot === "⭐ Sponsor / Pivot");
}

export function daysToRenewal(account, todayISO = getTodayISO()) {
  if (!account || !account.dataScadenzaContratto) return null;
  const targetMs = Date.parse(account.dataScadenzaContratto + "T00:00:00");
  const todayMs = Date.parse(todayISO + "T00:00:00");
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) return null;
  return Math.round((targetMs - todayMs) / 86400000);
}

export function getRenewalBadgeInfo(days, dataScadenzaContratto) {
  if (days === null || days === undefined) {
    return {
      status: "unknown",
      label: dataScadenzaContratto ? `Rinnovo: ${dataScadenzaContratto}` : "Scadenza N/D",
      level: "slate"
    };
  }
  if (days < 0) {
    return {
      status: "expired",
      label: `Scaduto da ${Math.abs(days)}g`,
      level: "danger"
    };
  }
  if (days <= 90) {
    return {
      status: "critical",
      label: `Scade tra ${days}g`,
      level: "danger"
    };
  }
  if (days <= 180) {
    return {
      status: "expiring",
      label: `Scade tra ${days}g`,
      level: "warning"
    };
  }
  return {
    status: "normal",
    label: `Rinnovo: ${dataScadenzaContratto}`,
    level: "slate"
  };
}

export function computeDashboardKPIs(filteredAccounts) {
  const accounts = Array.isArray(filteredAccounts) ? filteredAccounts : [];

  const totalACV = accounts.reduce(
    (sum, acc) => sum + (Number(acc.acvAttuale) || 0),
    0
  );
  const totalPotenziale = accounts.reduce(
    (sum, acc) => sum + (Number(acc.potenzialeStimato) || 0),
    0
  );
  const avgSoW = totalPotenziale > 0 ? (totalACV / totalPotenziale) * 100 : 0;

  // Card 2: Account Risk (no L1/L2) vs Line Risk (protected by L1/L2 elsewhere)
  const hasL1orL2 = (acc) =>
    (acc.needCenters || []).some(
      (nc) =>
        (nc.ancoraggio || "").startsWith("L1") ||
        (nc.ancoraggio || "").startsWith("L2")
    );
  const hasChurnRow = (acc) =>
    (acc.needCenters || []).some(
      (nc) => computeRowDiagnosis(nc, acc).code === "CHURN_RISK"
    );

  const churnRiskAccounts = accounts.filter(
    (acc) => hasChurnRow(acc) && !hasL1orL2(acc)
  );
  const churnRiskValue = churnRiskAccounts.reduce(
    (sum, acc) => sum + (Number(acc.acvAttuale) || 0),
    0
  );
  const churnRiskCount = churnRiskAccounts.length;

  const lineRiskAccounts = accounts.filter(
    (acc) => hasChurnRow(acc) && hasL1orL2(acc)
  );
  const lineRiskValue = lineRiskAccounts.reduce(
    (sum, acc) => sum + (Number(acc.acvAttuale) || 0),
    0
  );
  const lineRiskCount = lineRiskAccounts.length;

  // Card 3: Pipeline Whitespace bounded by account real residual
  let whitespacePipeline = 0;
  let activeAlertsCount = 0;
  let unexploredCount = 0;
  let directRefusalCount = 0;

  for (const acc of accounts) {
    const pot = Number(acc.potenzialeStimato) || 0;
    const acv = Number(acc.acvAttuale) || 0;
    const accountResidual = Math.max(0, pot - acv);
    const potPerNc = Math.round(pot / 6);
    let eligibleCount = 0;

    for (const nc of acc.needCenters || []) {
      const isHighPot = (nc.systemTrigger || "").includes("ALTO POTENZIALE");
      const isProprietario = (nc.presidioAttuale || "").startsWith("Proprietario");
      if (isHighPot) {
        activeAlertsCount += 1;
        if (!isProprietario) {
          eligibleCount += 1;
        }
      }
      if (nc.ancoraggio === "Vuoto - Inesplorato") {
        unexploredCount += 1;
      } else if (nc.ancoraggio === "Vuoto - Rifiuto Diretto") {
        directRefusalCount += 1;
      }
    }

    const rawAccountWhitespace = eligibleCount * potPerNc;
    whitespacePipeline += Math.min(accountResidual, rawAccountWhitespace);
  }

  const denom = unexploredCount + directRefusalCount;
  const comfortZoneIndex =
    denom > 0 ? Math.round((unexploredCount / denom) * 100) : 0;

  return {
    totalACV,
    totalPotenziale,
    avgSoW,
    churnRiskValue,
    churnRiskCount,
    lineRiskValue,
    lineRiskCount,
    whitespacePipeline,
    activeAlertsCount,
    unexploredCount,
    directRefusalCount,
    comfortZoneIndex
  };
}

export function computeSnapshotDelta(currentKpis, snapshots) {
  if (!Array.isArray(snapshots) || snapshots.length === 0) {
    return { hasSnapshot: false };
  }
  const latest = snapshots[snapshots.length - 1];
  return {
    hasSnapshot: true,
    latestDateISO: latest.dateISO || "",
    deltaACV: currentKpis.totalACV - (Number(latest.totalACV) || 0),
    deltaSoW: Number(
      (currentKpis.avgSoW - (Number(latest.avgSoW) || 0)).toFixed(1)
    ),
    deltaChurn: currentKpis.churnRiskValue - (Number(latest.churnRiskValue) || 0),
    deltaWhitespace:
      currentKpis.whitespacePipeline - (Number(latest.whitespacePipeline) || 0),
    deltaComfort:
      currentKpis.comfortZoneIndex - (Number(latest.comfortZoneIndex) || 0)
  };
}

export function computeSidebarCounts(allAccounts, filteredAccounts) {
  const all = Array.isArray(allAccounts) ? allAccounts : [];
  const filtered = Array.isArray(filteredAccounts) ? filteredAccounts : [];

  const panierCounts = {
    revenue: all.filter((a) => a.panierType === "Top 10 Revenue").length,
    scadenza6Mesi: all.filter((a) => a.panierType === "Scadenza < 6 Mesi").length,
    sleeping: all.filter((a) => a.panierType === "Sleeping Giant").length
  };

  let tab3AlertCount = 0;
  let tab4OpenTodoCount = 0;

  for (const acc of filtered) {
    for (const nc of acc.needCenters || []) {
      const diag = computeRowDiagnosis(nc, acc);
      if (diag.code === "CHURN_RISK" || diag.code === "GATEKEEPER") {
        tab3AlertCount += 1;
      }
      if (
        nc.tipoMossa !== "⏸️ In Pausa / Non prioritario" &&
        !nc.completata
      ) {
        tab4OpenTodoCount += 1;
      }
    }
  }

  return {
    panierCounts,
    tab2Count: filtered.length,
    tab3AlertCount,
    tab4OpenTodoCount
  };
}

export function computeChartData(filteredAccounts) {
  const accounts = Array.isArray(filteredAccounts) ? filteredAccounts : [];

  const ncLabels = NEED_CENTER_NAMES.map((n) => n.replace(/^\d+\.\s*/, ""));
  const presidioSeries = {
    proprietarioAvanzato: new Array(6).fill(0),
    proprietarioBase: new Array(6).fill(0),
    competitor: new Array(6).fill(0),
    inHouse: new Array(6).fill(0),
    scoperto: new Array(6).fill(0)
  };

  for (const acc of accounts) {
    for (const nc of acc.needCenters || []) {
      const idx = NEED_CENTER_NAMES.indexOf(nc.name);
      if (idx === -1) continue;
      switch (nc.presidioAttuale) {
        case "Proprietario - Avanzato":
          presidioSeries.proprietarioAvanzato[idx] += 1;
          break;
        case "Proprietario - Base/Parziale":
          presidioSeries.proprietarioBase[idx] += 1;
          break;
        case "Competitor":
          presidioSeries.competitor[idx] += 1;
          break;
        case "In-House / Excel":
          presidioSeries.inHouse[idx] += 1;
          break;
        default:
          presidioSeries.scoperto[idx] += 1;
          break;
      }
    }
  }

  const bubbles = accounts.map((acc) => {
    const sow = Math.round(computeAccountSoW(acc));
    const relScore = computeAccountRelScore(acc);
    const acv = Number(acc.acvAttuale) || 0;
    const r = Math.max(6, Math.min(22, Math.round(acv / 4000)));

    let colorKey = "blue";
    if (acc.panierType === "Sleeping Giant") {
      colorKey = "emerald";
    } else if (relScore <= 4 && acv > 30000) {
      colorKey = "danger";
    } else if (acc.panierType === "Top 10 Revenue") {
      colorKey = "amber";
    }

    return {
      x: sow,
      y: relScore,
      r,
      accountId: acc.id,
      accountName: acc.accountName,
      panierType: acc.panierType,
      acv,
      colorKey
    };
  });

  const kamSeries = {
    labels: [...KAM_OWNERS],
    inesplorati: new Array(KAM_OWNERS.length).fill(0),
    bloccatiL3: new Array(KAM_OWNERS.length).fill(0),
    copertiL1L2: new Array(KAM_OWNERS.length).fill(0)
  };

  for (const acc of accounts) {
    const kamIdx = KAM_OWNERS.indexOf(acc.kamOwner);
    if (kamIdx === -1) continue;
    for (const nc of acc.needCenters || []) {
      if (nc.ancoraggio === "Vuoto - Inesplorato") {
        kamSeries.inesplorati[kamIdx] += 1;
      } else if (
        nc.ancoraggio === "Solo L3 - Inesplorato sopra" ||
        nc.ancoraggio === "Solo L3 - Bloccati dal contatto"
      ) {
        kamSeries.bloccatiL3[kamIdx] += 1;
      } else if (
        nc.ancoraggio === "L1 Attivo (C-Level)" ||
        nc.ancoraggio === "L2 Attivo (Decision Maker)"
      ) {
        kamSeries.copertiL1L2[kamIdx] += 1;
      }
    }
  }

  let shadowInHouse = 0;
  let shadowCompetitor = 0;
  let shadowScoperto = 0;
  let shadowProprietario = 0;

  for (const acc of accounts) {
    for (const nc of acc.needCenters || []) {
      if (nc.presidioAttuale === "In-House / Excel") {
        shadowInHouse += 1;
      } else if (nc.presidioAttuale === "Competitor") {
        shadowCompetitor += 1;
      } else if (
        nc.presidioAttuale === "Proprietario - Avanzato" ||
        nc.presidioAttuale === "Proprietario - Base/Parziale"
      ) {
        shadowProprietario += 1;
      } else {
        shadowScoperto += 1;
      }
    }
  }

  return {
    presidio: { labels: ncLabels, series: presidioSeries },
    bubbles,
    kamGaps: kamSeries,
    shadowShare: [shadowInHouse, shadowCompetitor, shadowScoperto, shadowProprietario]
  };
}

export function computeRadarQuadrants(
  filteredAccounts,
  todayISO = getTodayISO()
) {
  const accounts = Array.isArray(filteredAccounts) ? filteredAccounts : [];
  const defense = [];
  const upsell = [];
  const crossSell = [];
  const displacement = [];

  for (const acc of accounts) {
    const sow = Math.round(computeAccountSoW(acc));
    const days = daysToRenewal(acc, todayISO);
    const renewalBadge = getRenewalBadgeInfo(days, acc.dataScadenzaContratto);
    const sponsor = (acc.needCenters || []).find(
      (nc) => nc.qualitaPivot === "⭐ Sponsor / Pivot"
    );

    for (const nc of acc.needCenters || []) {
      const diag = computeRowDiagnosis(nc, acc);

      if (diag.code === "CHURN_RISK" || diag.code === "GATEKEEPER") {
        defense.push({
          account: acc,
          row: nc,
          diagnosis: diag,
          sow,
          daysToRenewal: days,
          renewalBadge
        });
      }
      if (
        diag.code === "UPSELL_READY" ||
        (nc.tipoMossa || "").includes("UPSELLING")
      ) {
        upsell.push({
          account: acc,
          row: nc,
          diagnosis: diag,
          sow,
          daysToRenewal: days,
          renewalBadge
        });
      }
      if (
        diag.code === "WARM_CROSS_SELL" ||
        ((nc.systemTrigger || "").includes("ALTO POTENZIALE") &&
          (nc.ancoraggio || "").startsWith("Vuoto"))
      ) {
        crossSell.push({
          account: acc,
          row: nc,
          diagnosis: diag,
          sow,
          daysToRenewal: days,
          renewalBadge,
          sponsorName: sponsor ? sponsor.name : null
        });
      }
      if (
        diag.code === "DISPLACEMENT" ||
        nc.presidioAttuale === "Competitor"
      ) {
        displacement.push({
          account: acc,
          row: nc,
          diagnosis: diag,
          sow,
          daysToRenewal: days,
          renewalBadge
        });
      }
    }
  }

  const sortByUrgency = (a, b) => {
    if (a.daysToRenewal === null && b.daysToRenewal === null) return 0;
    if (a.daysToRenewal === null) return 1;
    if (b.daysToRenewal === null) return -1;
    return a.daysToRenewal - b.daysToRenewal;
  };

  defense.sort(sortByUrgency);
  upsell.sort(sortByUrgency);
  crossSell.sort(sortByUrgency);
  displacement.sort(sortByUrgency);

  return { defense, upsell, crossSell, displacement };
}

export function computeTodoList(
  filteredAccounts,
  moveFilter = "ALL",
  showCompleted = false,
  todayISO = getTodayISO()
) {
  const accounts = Array.isArray(filteredAccounts) ? filteredAccounts : [];
  const items = [];

  for (const acc of accounts) {
    for (const nc of acc.needCenters || []) {
      if (nc.tipoMossa === "⏸️ In Pausa / Non prioritario") continue;
      if (!showCompleted && nc.completata) continue;

      if (moveFilter !== "ALL") {
        if (moveFilter === "DIFESA" && !nc.tipoMossa.includes("DIFESA")) continue;
        if (moveFilter === "UPSELLING" && !nc.tipoMossa.includes("UPSELLING")) continue;
        if (moveFilter === "CROSS-SELLING" && !nc.tipoMossa.includes("CROSS-SELLING")) continue;
        if (moveFilter === "DISPLACEMENT" && !nc.tipoMossa.includes("DISPLACEMENT")) continue;
      }

      const isOverdue =
        !nc.completata &&
        Boolean(nc.dataScadenzaAzione) &&
        nc.dataScadenzaAzione < todayISO;

      items.push({
        accountId: acc.id,
        accountName: acc.accountName,
        kamOwner: acc.kamOwner,
        rowId: nc.id,
        needCenterName: nc.name,
        tipoMossa: nc.tipoMossa,
        prossimaAzione: nc.prossimaAzione,
        dataScadenzaAzione: nc.dataScadenzaAzione || "",
        completata: Boolean(nc.completata),
        isOverdue
      });
    }
  }

  items.sort((a, b) => {
    if (!a.dataScadenzaAzione && !b.dataScadenzaAzione) return 0;
    if (!a.dataScadenzaAzione) return 1;
    if (!b.dataScadenzaAzione) return -1;
    return a.dataScadenzaAzione.localeCompare(b.dataScadenzaAzione);
  });

  return items;
}

if (typeof window !== "undefined") {
  window.RadarKPI = {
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
  };
}
