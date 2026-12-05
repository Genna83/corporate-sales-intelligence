/**
 * Diagnosis engine, Strategic Advisor, and Real-time Validations
 * Conforms strictly to shared_state/rules/diagnosis_rules.md (v1.0.0)
 */

import { formatCurrency } from "./constants.js";

/**
 * Evaluates a single NeedCenter row against its parent account strictly in
 * priority order 1 -> 6 with early return.
 */
export function computeRowDiagnosis(row, account) {
  const presidio = row?.presidioAttuale || "";
  const ancoraggio = row?.ancoraggio || "";
  const trigger = row?.systemTrigger || "";
  const needCenters = Array.isArray(account?.needCenters) ? account.needCenters : [];

  // 1. CHURN_RISK (danger)
  if (
    presidio.startsWith("Cerved") &&
    (ancoraggio === "Solo L3 - Inesplorato sopra" ||
      ancoraggio === "Solo L3 - Bloccati dal contatto")
  ) {
    return {
      code: "CHURN_RISK",
      level: "danger",
      label: "🚨 ALLARME CHURN",
      advice:
        "Attivare manovra di salita a L1/L2 entro 15 giorni con supporto del Management Cerved per blindare il rinnovo."
    };
  }

  // 2. UPSELL_READY (success)
  if (
    presidio === "Cerved - Base/Parziale" &&
    (ancoraggio === "L1 Attivo (C-Level)" ||
      ancoraggio === "L2 Attivo (Decision Maker)")
  ) {
    return {
      code: "UPSELL_READY",
      level: "success",
      label: "📈 UPSELL VELOCE",
      advice:
        "Relazione L1/L2 solida su pacchetto Base: proporre upgrade avanzato (API automatizzate, integrazione ERP o modulo Premium)."
    };
  }

  // 3. WARM_CROSS_SELL (emerald)
  if (
    trigger.includes("ALTO POTENZIALE") &&
    ancoraggio === "Vuoto - Inesplorato"
  ) {
    const sponsorRow = needCenters.find(
      (nc) => nc.id !== row.id && nc.qualitaPivot === "⭐ Sponsor / Pivot"
    );
    if (sponsorRow) {
      return {
        code: "WARM_CROSS_SELL",
        level: "emerald",
        label: "🌉 WARM INTRO",
        advice: `Sfruttare lo Sponsor/Pivot presente in "${sponsorRow.name}" per ottenere una warm introduction.`
      };
    }
  }

  // 4. GATEKEEPER (warning)
  if (ancoraggio === "Solo L3 - Bloccati dal contatto") {
    return {
      code: "GATEKEEPER",
      level: "warning",
      label: "⚠️ FALSO MURO L3",
      advice:
        "Contatto L3 bloccante: bypassare il gatekeeper con manovra Top-Down diretta verso C-Level / Decision Maker."
    };
  }

  // 5. DISPLACEMENT (purple)
  if (presidio === "Competitor") {
    return {
      code: "DISPLACEMENT",
      level: "purple",
      label: "⚔️ ATTACCO COMPETITOR",
      advice:
        "Mappare la scadenza della concorrenza e preparare un'offerta di switch mirata sui pain emersi."
    };
  }

  // 6. STANDARD (slate)
  return {
    code: "STANDARD",
    level: "slate",
    label: "⚪ STANDARD",
    advice:
      "Presidio regolare o area non prioritaria. Monitorare eventuali nuovi trigger Cerved."
  };
}

/**
 * Real-time validation for direct refusal without barrier/lever details.
 */
export function isMissingRefusalDetail(row) {
  return (
    row?.ancoraggio === "Vuoto - Rifiuto Diretto" &&
    (!row.barrieraLeva || row.barrieraLeva.trim() === "")
  );
}

/**
 * Generates executive strategic advisor cards for an account (Tab 2).
 * Evaluates the 5 conditions defined in diagnosis_rules.md §2.
 */
export function generateStrategicAdvisorPoints(account) {
  if (!account || !Array.isArray(account.needCenters)) {
    return [];
  }

  const points = [];
  const needCenters = account.needCenters;
  const acv = Number(account.acvCervedAttuale) || 0;
  const pot = Number(account.potenzialeStimatoCerved) || 0;
  const sowPct = pot > 0 ? (acv / pot) * 100 : 0;

  // 1. Rischio Churn Immediato
  const churnRows = needCenters.filter(
    (nc) => computeRowDiagnosis(nc, account).code === "CHURN_RISK"
  );
  if (churnRows.length > 0) {
    const areas = churnRows.map((r) => r.name).join(", ");
    points.push({
      type: "danger",
      title: "Rischio Churn Immediato",
      text: `ACV a rischio: ${formatCurrency(acv)} (scadenza ${account.dataScadenzaContratto}). Presidio Cerved limitato a L3 su: ${areas}. Attivare salita a L1/L2.`
    });
  }

  // 2. Sleeping Giant / Basso SoW
  if (account.panierType === "Sleeping Giant" || sowPct < 20) {
    points.push({
      type: "emerald",
      title: "Sleeping Giant / Basso SoW",
      text: `Fatturato ${account.fatturatoAzienda} e potenziale Cerved ${formatCurrency(pot)}, ma ACV attuale fermo a ${formatCurrency(acv)} (SoW ${sowPct.toFixed(1)}%). Ampio margine di espansione.`
    });
  }

  // 3. Sinergia Cross-Selling / Whitespace Prioritario
  const sponsorRows = needCenters.filter(
    (nc) => nc.qualitaPivot === "⭐ Sponsor / Pivot"
  );
  const unexploredHighPot = needCenters.filter(
    (nc) =>
      nc.systemTrigger.includes("ALTO POTENZIALE") &&
      nc.ancoraggio === "Vuoto - Inesplorato"
  );

  if (sponsorRows.length > 0 && unexploredHighPot.length > 0) {
    const fromNames = sponsorRows.map((r) => r.name).join(", ");
    const toNames = unexploredHighPot.map((r) => r.name).join(", ");
    points.push({
      type: "success",
      title: "Sinergia Cross-Selling (Warm Intro)",
      text: `Sponsor interno attivo in ${fromNames}: attivare warm introduction verso le aree ad Alto Potenziale inesplorate (${toNames}).`
    });
  } else if (sponsorRows.length === 0) {
    const uncoveredHighPot = needCenters.filter(
      (nc) =>
        nc.systemTrigger.includes("ALTO POTENZIALE") &&
        !nc.presidioAttuale.startsWith("Cerved")
    );
    if (uncoveredHighPot.length > 0) {
      const targetNames = uncoveredHighPot.map((r) => r.name).join(", ");
      points.push({
        type: "warning",
        title: "Whitespace Prioritario non Presidiato",
        text: `Nessuno Sponsor/Pivot mappato al momento, ma presenti trigger ad Alto Potenziale scoperti su: ${targetNames}.`
      });
    }
  }

  // 4. Posizioni Competitor da Attaccare
  const competitorRows = needCenters.filter(
    (nc) => nc.presidioAttuale === "Competitor"
  );
  if (competitorRows.length > 0) {
    const compNames = competitorRows.map((r) => r.name).join(", ");
    points.push({
      type: "purple",
      title: "Posizioni Competitor da Attaccare",
      text: `Concorrenza attiva su: ${compNames}. Consultare la Battlecard di settore "${account.clusterAteco}" per preparare la manovra di displacement.`
    });
  }

  // 5. Stato Regolare (fallback)
  if (points.length === 0) {
    points.push({
      type: "slate",
      title: "Stato Regolare",
      text: "Presidio Cerved equilibrato e relazioni L1/L2 attive sulle aree principali. Continuare il monitoraggio periodico dei trigger."
    });
  }

  return points;
}

if (typeof window !== "undefined") {
  window.computeRowDiagnosis = computeRowDiagnosis;
  window.isMissingRefusalDetail = isMissingRefusalDetail;
  window.generateStrategicAdvisorPoints = generateStrategicAdvisorPoints;
}
