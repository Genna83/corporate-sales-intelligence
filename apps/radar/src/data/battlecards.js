/**
 * Sector Battlecards per i 6 Cluster ATECO
 * Conforme a shared_state/schemas/account_schema.json (App v2.6)
 */

export const BATTLECARDS = {
  "Manifattura Export": {
    clusterAteco: "Manifattura Export",
    decisoreTipico: "CFO / Direttore Commerciale Export / Head of Procurement",
    sowBenchmark: "42% (Top Performer: 55%+)",
    painDominante:
      "Valutazione rapida dell'affidabilità di distributori esteri (DACH/USA) e pressione dei grandi OEM europei su compliance ESG di filiera (Scope 3 e CSRD).",
    scriptValidato:
      "Buongiorno [Nome], lavoriamo già con primari gruppi della meccanica e del tessile export per ridurre da giorni a pochi secondi il deliberato fidi sui nuovi clienti esteri e automatizzare i questionari ESG richiesti dai vostri committenti tedeschi. Possiamo confrontarci 15 minuti su come integrare questi trigger direttamente nel vostro flusso ERP/CRM?"
  },
  "Chimico-Farmaceutico": {
    clusterAteco: "Chimico-Farmaceutico",
    decisoreTipico: "CFO / General Counsel / Quality & Sustainability Director",
    sowBenchmark: "45% (Top Performer: 60%+)",
    painDominante:
      "Due diligence rigorosa su fornitori di principi attivi extra-UE (REACH, sanzioni, titolari effettivi), rating ESG per gare Big Pharma e accesso a bandi R&D / Patent Box.",
    scriptValidato:
      "Buongiorno [Nome], supportiamo i principali operatori CDMO e chimici italiani nel monitoraggio continuo dei fornitori extra-UE e nella raccolta certificata dei dati ESG di filiera, oltre all'individuazione dei bandi R&D e Transizione 5.0. Le andrebbe un briefing di 15 minuti con il nostro team specialistico per confrontare la copertura attuale?"
  },
  "Agroalimentare GDO": {
    clusterAteco: "Agroalimentare GDO",
    decisoreTipico: "Direttore Amministrazione & Finanza / Head of Legal / Export Director",
    sowBenchmark: "34% (Top Performer: 48%+)",
    painDominante:
      "Esposizione finanziaria verso insegne GDO e importatori esteri, verifiche antimafia/regolarità sui conferitori agricoli e requisiti di sostenibilità imposti dai buyer europei.",
    scriptValidato:
      "Buongiorno [Nome], affianchiamo diverse aziende agroalimentari esportatrici nel monitoraggio in tempo reale dei rischi su GDO e distributori esteri e nella qualifica ESG e compliance della filiera agricola. Ha senso dedicare 15 minuti per un benchmark gratuito rispetto al vostro presidio attuale?"
  },
  "Logistica & Trasporti": {
    clusterAteco: "Logistica & Trasporti",
    decisoreTipico: "Amministratore Delegato / CFO / Responsabile Qualità & Subvezione",
    sowBenchmark: "22% (Top Performer: 38%+)",
    painDominante:
      "Rischio di responsabilità solidale nella catena di subvezione (DURC e regolarità padroncini), rendicontazione emissioni flotta (CSRD) e incentivi per rinnovo mezzi.",
    scriptValidato:
      "Buongiorno [Nome], aiutiamo i grandi gruppi logistici italiani ad automatizzare via API la verifica continua di subvettori e padroncini riducendo il rischio solidale, e a mappare le opportunità di finanza agevolata per il rinnovo flotta. Possiamo fissare una call conoscitiva di 15 minuti questa settimana?"
  },
  "Costruzioni & Real Estate": {
    clusterAteco: "Costruzioni & Real Estate",
    decisoreTipico: "Titolare / Direttore Tecnico / Responsabile Amministrativo",
    sowBenchmark: "28% (Top Performer: 42%+)",
    painDominante:
      "Default improvvisi dei subappaltatori nei cantieri PNRR, verifiche White List/antimafia obbligatorie per i SAL e recupero rapido dei crediti incagliati.",
    scriptValidato:
      "Buongiorno [Nome], in un contesto di cantieri PNRR con catene di subappalto complesse, aiutiamo i general contractor a intercettare con anticipo i segnali di crisi dei subappaltatori e ad automatizzare i controlli antimafia e DURC prima dell'emissione dei SAL. Le va di vedere un esempio pratico in 15 minuti?"
  },
  "Servizi & Tech B2B": {
    clusterAteco: "Servizi & Tech B2B",
    decisoreTipico: "VP Sales / Head of Legal & Gare PA / CFO",
    sowBenchmark: "25% (Top Performer: 45%+)",
    painDominante:
      "Scarsa copertura delle PMI italiane nei tool esteri di Sales Intelligence, velocità nelle verifiche per gare PA/RTI e valorizzazione fiscale degli investimenti in software e AI.",
    scriptValidato:
      "Buongiorno [Nome], a differenza delle piattaforme estere, integriamo nei CRM dei principali system integrator italiani dati ufficiali su bilanci, legami societari e trigger di crescita delle PMI, oltre al supporto su gare PA e crediti d'imposta R&D. Possiamo fare un test su 50 vostri target in 15 minuti?"
  }
};

if (typeof window !== "undefined") {
  window.BATTLECARDS = BATTLECARDS;
}

export default BATTLECARDS;
